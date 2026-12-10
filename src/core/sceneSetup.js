// START OF FILE src/core/sceneSetup.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { appState } from './state.js';
import { getSettings } from './settings.js';

export function resizeViewport() {
  const { container, camera, renderer } = appState;
  if (!container || !camera || !renderer) return;
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (w <= 0 || h <= 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function makeRoundedRectShape(width, depth, radius) {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw, hd);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

function createRoundedPlaneGeometry(width, depth, radius) {
  const geo = new THREE.ShapeGeometry(makeRoundedRectShape(width, depth, radius), 20);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / width + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / depth + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function normalizeBoxPlanarUVs(geo, width, depth) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / width + 0.5, pos.getY(i) / depth + 0.5);
  }
  uv.needsUpdate = true;
}

function createWalnutWoodTextures(maxAniso) {
  const w = 1024;
  const h = 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#332419';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const plankCount = 7;
  const plankH = h / plankCount;
  const tones = ['#38281c', '#312217', '#3c2b1e', '#2e2016', '#3a291d', '#332419', '#3e2d20'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    cCtx.fillStyle = tones[p % tones.length];
    cCtx.fillRect(0, y0, w, plankH);

    const grad = cCtx.createLinearGradient(0, y0, w, y0 + plankH);
    grad.addColorStop(0, 'rgba(0,0,0,0.08)');
    grad.addColorStop(0.5, 'rgba(255,235,210,0.03)');
    grad.addColorStop(1, 'rgba(0,0,0,0.1)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, y0, w, plankH);

    for (let i = 0; i < 42; i++) {
      const gy = y0 + ((i * 8.7 + p * 17) % (plankH - 4)) + 2;
      const alpha = 0.045 + ((i * 11) % 5) * 0.014;
      const isDark = i % 2 === 0;
      cCtx.strokeStyle = isDark
        ? `rgba(18, 10, 5, ${alpha})`
        : `rgba(116, 84, 58, ${alpha * 0.65})`;
      cCtx.lineWidth = 0.9 + (i % 3) * 0.55;

      bCtx.strokeStyle = isDark ? 'rgba(40,40,40,0.22)' : 'rgba(205,205,205,0.14)';
      bCtx.lineWidth = cCtx.lineWidth;

      cCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(0, gy);
      bCtx.moveTo(0, gy);
      for (let x = 32; x <= w; x += 32) {
        const wave =
          Math.sin(x * 0.008 + i * 1.1 + p * 2.3) * 2.4 +
          Math.sin(x * 0.022 - i * 0.5) * 0.9;
        cCtx.lineTo(x, gy + wave);
        bCtx.lineTo(x, gy + wave);
      }
      cCtx.stroke();
      bCtx.stroke();
    }

    cCtx.fillStyle = 'rgba(14, 8, 4, 0.52)';
    cCtx.fillRect(0, y0, w, 1.5);
    bCtx.fillStyle = 'rgba(20, 20, 20, 0.75)';
    bCtx.fillRect(0, y0, w, 2);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.3, 1.3);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.3, 1.3);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createWorkMatTexture(withGrid, maxAniso) {
  const size = 2048;
  const matMm = 540;
  const pxPerMm = size / matMm;
  const half = size / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Clean dark-theme charcoal-graphite matte silicone
  const bgGrad = ctx.createRadialGradient(half, half, 40, half, half, size * 0.72);
  bgGrad.addColorStop(0, '#1b1b19');
  bgGrad.addColorStop(1, '#151513');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  const outerPad = 12 * pxPerMm;
  ctx.strokeStyle = 'rgba(154, 150, 140, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(outerPad, outerPad, size - outerPad * 2, size - outerPad * 2);

  const gridMin = -250;
  const gridMax = 250;
  const gStart = half + gridMin * pxPerMm;
  const gEnd = half + gridMax * pxPerMm;

  if (withGrid) {
    ctx.strokeStyle = 'rgba(154, 150, 140, 0.08)';
    ctx.lineWidth = 1.25;
    for (let mm = gridMin; mm <= gridMax; mm += 10) {
      if (mm % 50 === 0) continue;
      const p = half + mm * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(p, gStart);
      ctx.lineTo(p, gEnd);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gStart, p);
      ctx.lineTo(gEnd, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(154, 150, 140, 0.18)';
    ctx.lineWidth = 1.8;
    for (let mm = gridMin; mm <= gridMax; mm += 50) {
      if (mm % 100 === 0) continue;
      const p = half + mm * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(p, gStart);
      ctx.lineTo(p, gEnd);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gStart, p);
      ctx.lineTo(gEnd, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(216, 196, 138, 0.24)';
    ctx.lineWidth = 2.2;
    for (let mm = gridMin; mm <= gridMax; mm += 100) {
      const p = half + mm * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(p, gStart);
      ctx.lineTo(p, gEnd);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gStart, p);
      ctx.lineTo(gEnd, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(154, 150, 140, 0.28)';
    ctx.lineWidth = 1.4;
    for (let mm = gridMin; mm <= gridMax; mm += 5) {
      const p = half + mm * pxPerMm;
      const tick = mm % 50 === 0 ? 5.2 * pxPerMm : mm % 10 === 0 ? 3.2 * pxPerMm : 1.7 * pxPerMm;
      ctx.beginPath();
      ctx.moveTo(p, gEnd);
      ctx.lineTo(p, gEnd + tick);
      ctx.moveTo(gStart, p);
      ctx.lineTo(gStart - tick, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(216, 196, 138, 0.56)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(half - 16 * pxPerMm, half);
    ctx.lineTo(half + 16 * pxPerMm, half);
    ctx.moveTo(half, half - 16 * pxPerMm);
    ctx.lineTo(half, half + 16 * pxPerMm);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(216, 196, 138, 0.32)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(half, half, 7 * pxPerMm, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(182, 178, 168, 0.45)';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let mm = gridMin; mm <= gridMax; mm += 50) {
      const p = half + mm * pxPerMm;
      ctx.fillText(String(mm), p, gEnd + 10.5 * pxPerMm);
      ctx.fillText(String(mm), gStart - 11.5 * pxPerMm, p);
    }
  } else {
    ctx.strokeStyle = 'rgba(154, 150, 140, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(gStart, gStart, gEnd - gStart, gEnd - gStart);
  }

  ctx.fillStyle = 'rgba(154, 150, 140, 0.34)';
  ctx.font = '700 19px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('ESD ANTI-STATIC WORK MAT · 500×500 MM', size - 18 * pxPerMm, size - 16 * pxPerMm);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSolderWireTextures(maxAniso) {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const strands = 36;
  const strandH = h / strands;
  for (let i = 0; i < strands; i++) {
    const y0 = i * strandH;
    const grad = cCtx.createLinearGradient(0, y0, 0, y0 + strandH);
    grad.addColorStop(0, '#6a7076');
    grad.addColorStop(0.28, '#b5bcc2');
    grad.addColorStop(0.52, '#d3d9df');
    grad.addColorStop(0.82, '#8b9299');
    grad.addColorStop(1, '#585e64');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, y0, w, strandH + 0.5);

    const bGrad = bCtx.createLinearGradient(0, y0, 0, y0 + strandH);
    bGrad.addColorStop(0, '#222222');
    bGrad.addColorStop(0.5, '#f2f2f2');
    bGrad.addColorStop(1, '#222222');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, y0, w, strandH + 0.5);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createSpoolLabelTexture(maxAniso) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = '#242320';
  ctx.beginPath();
  ctx.arc(cx, cy, 205, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d8c48a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 195, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(216, 196, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 132, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#edece8';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('63/37 ROSIN CORE', cx, cy - 160);

  ctx.fillStyle = '#d8c48a';
  ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillText('0.8 MM · 250 G', cx, cy + 162);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGridGroup() {
  const gridGroup = new THREE.Group();
  const grid10mm = new THREE.GridHelper(500, 50, 0x36342f, 0x201f1c);
  const grid100mm = new THREE.GridHelper(500, 5, 0x4e4b43, 0x36342f);
  grid100mm.position.y = 0.05;
  [grid10mm.material, grid100mm.material].forEach((m) => {
    m.transparent = true;
    m.opacity = 1;
  });
  gridGroup.add(grid10mm, grid100mm);
  return gridGroup;
}

export function createDeskEnvironment(maxAniso = 4) {
  const deskGroup = new THREE.Group();

  // --- 1. REALISTIC BEVELED WALNUT WORKBENCH DESK (NO REAR LIP) ---
  const { map: woodMap, bumpMap: woodBump } = createWalnutWoodTextures(maxAniso);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodMap,
    bumpMap: woodBump,
    bumpScale: 0.38,
    roughness: 0.56,
    metalness: 0.04,
  });

  const deskGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(1260, 780, 12), {
    depth: 32,
    bevelEnabled: true,
    bevelThickness: 2.2,
    bevelSize: 2.2,
    bevelSegments: 3,
    curveSegments: 8,
  });
  normalizeBoxPlanarUVs(deskGeo, 1260, 780);
  const deskTop = new THREE.Mesh(deskGeo, woodMat);
  deskTop.rotation.x = Math.PI / 2;
  deskTop.position.set(0, -5.4, -30);
  deskTop.receiveShadow = true;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);

  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c1a,
    roughness: 0.45,
    metalness: 0.65,
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(1210, 26, 730), steelFrameMat);
  apron.position.set(0, -52, -30);
  deskGroup.add(apron);

  // --- 2. CLEAN DARK-THEME ESD SILICONE WORK MAT ---
  const matRubberMat = new THREE.MeshStandardMaterial({
    color: 0x131311,
    roughness: 0.9,
    metalness: 0.02,
  });
  const matBodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(542, 542, 12), {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.6,
    bevelSize: 0.8,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const matSlab = new THREE.Mesh(matBodyGeo, matRubberMat);
  matSlab.rotation.x = Math.PI / 2;
  matSlab.position.set(0, -0.76, 0);
  matSlab.receiveShadow = true;
  matSlab.castShadow = true;
  deskGroup.add(matSlab);

  const matGridTex = createWorkMatTexture(true, maxAniso);
  const matPlainTex = createWorkMatTexture(false, maxAniso);

  const matSurfaceMat = new THREE.MeshStandardMaterial({
    map: matGridTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const matSurface = new THREE.Mesh(createRoundedPlaneGeometry(540, 540, 11), matSurfaceMat);
  matSurface.rotation.x = -Math.PI / 2;
  matSurface.position.set(0, -0.14, 0);
  matSurface.receiveShadow = true;
  deskGroup.add(matSurface);

  // Brass ESD snap + grounded cord leading off back edge of mat
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89652, roughness: 0.3, metalness: 0.86 });
  const cordRubberMat = new THREE.MeshStandardMaterial({ color: 0x191918, roughness: 0.72, metalness: 0.06 });

  const snapBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.0, 24), brassMat);
  snapBase.position.set(-252, 0.35, -252);
  snapBase.castShadow = true;
  deskGroup.add(snapBase);

  const snapCap = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 1.8, 24), cordRubberMat);
  snapCap.position.set(-252, 1.4, -252);
  snapCap.castShadow = true;
  deskGroup.add(snapCap);

  const snapStud = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.7, 16), brassMat);
  snapStud.position.set(-252, 2.45, -252);
  deskGroup.add(snapStud);

  const cordPts = [
    new THREE.Vector3(-252, 1.4, -252),
    new THREE.Vector3(-264, 1.4, -264),
    new THREE.Vector3(-278, -0.8, -288),
    new THREE.Vector3(-296, -1.7, -335),
    new THREE.Vector3(-320, -1.7, -415),
  ];
  const cordGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 24, 1.25, 10, false);
  const esdCord = new THREE.Mesh(cordGeo, cordRubberMat);
  esdCord.castShadow = true;
  esdCord.receiveShadow = true;
  deskGroup.add(esdCord);

  // --- 3. REALISTIC SOLDER WIRE SPOOL ---
  const spoolGroup = new THREE.Group();
  spoolGroup.position.set(-430, -3.2, -235);
  const spoolPlastic = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.52, metalness: 0.12 });
  const spoolDark = new THREE.MeshStandardMaterial({ color: 0x131416, roughness: 0.62, metalness: 0.08 });

  const flangeProfile = [
    new THREE.Vector2(9.5, 0),
    new THREE.Vector2(33, 0),
    new THREE.Vector2(34, 1.0),
    new THREE.Vector2(34, 3.2),
    new THREE.Vector2(32.5, 4.0),
    new THREE.Vector2(14, 4.0),
    new THREE.Vector2(10.5, 1.8),
    new THREE.Vector2(9.5, 0),
  ];
  const flangeGeo = new THREE.LatheGeometry(flangeProfile, 36);

  const flangeBot = new THREE.Mesh(flangeGeo, spoolPlastic);
  flangeBot.castShadow = true;
  flangeBot.receiveShadow = true;
  spoolGroup.add(flangeBot);

  const flangeTop = new THREE.Mesh(flangeGeo, spoolPlastic);
  flangeTop.rotation.x = Math.PI;
  flangeTop.position.y = 48;
  flangeTop.castShadow = true;
  flangeTop.receiveShadow = true;
  spoolGroup.add(flangeTop);

  const arborSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(11.5, 11.5, 48, 24, 1, true),
    spoolDark
  );
  arborSleeve.position.y = 24;
  spoolGroup.add(arborSleeve);

  const labelTex = createSpoolLabelTexture(maxAniso);
  const labelDisc = new THREE.Mesh(
    new THREE.RingGeometry(11.6, 31.8, 36),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.58, metalness: 0.04 })
  );
  labelDisc.rotation.x = -Math.PI / 2;
  labelDisc.position.y = 48.08;
  spoolGroup.add(labelDisc);

  const { map: solderMap, bumpMap: solderBump } = createSolderWireTextures(maxAniso);
  const solderCoreMat = new THREE.MeshStandardMaterial({
    map: solderMap,
    bumpMap: solderBump,
    bumpScale: 0.55,
    roughness: 0.28,
    metalness: 0.88,
  });
  const solderCore = new THREE.Mesh(new THREE.CylinderGeometry(26.5, 26.5, 40, 36), solderCoreMat);
  solderCore.position.y = 24;
  solderCore.castShadow = true;
  solderCore.receiveShadow = true;
  spoolGroup.add(solderCore);
  deskGroup.add(spoolGroup);

  // --- 4. REALISTIC MACHINED TOOL STAND + PRECISION SCREWDRIVERS ---
  const rackGroup = new THREE.Group();
  rackGroup.position.set(420, -3.2, -225);
  rackGroup.rotation.y = -0.28;

  const anodizedMat = new THREE.MeshStandardMaterial({
    color: 0x222325,
    roughness: 0.42,
    metalness: 0.58,
  });
  const rubberBaseMat = new THREE.MeshStandardMaterial({
    color: 0x141413,
    roughness: 0.9,
    metalness: 0.02,
  });

  const standPad = new THREE.Mesh(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(102, 42, 6), { depth: 2, bevelEnabled: false }),
    rubberBaseMat
  );
  standPad.rotation.x = Math.PI / 2;
  standPad.position.y = 2;
  standPad.receiveShadow = true;
  rackGroup.add(standPad);

  const standBody = new THREE.Mesh(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(96, 36, 5), {
      depth: 16,
      bevelEnabled: true,
      bevelThickness: 1.5,
      bevelSize: 1.5,
      bevelSegments: 2,
    }),
    anodizedMat
  );
  standBody.rotation.x = Math.PI / 2;
  standBody.position.y = 19.5;
  standBody.castShadow = true;
  standBody.receiveShadow = true;
  rackGroup.add(standBody);

  const handlePts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(3.6, 0),
    new THREE.Vector2(4.4, 3),
    new THREE.Vector2(4.2, 11),
    new THREE.Vector2(5.6, 17),
    new THREE.Vector2(6.0, 32),
    new THREE.Vector2(5.4, 48),
    new THREE.Vector2(5.9, 55),
    new THREE.Vector2(5.8, 60),
    new THREE.Vector2(4.8, 62),
    new THREE.Vector2(0.01, 62.5),
  ];
  const handleGeo = new THREE.LatheGeometry(handlePts, 20);

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.2, metalness: 0.92 });
  const tipDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.35, metalness: 0.85 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1b, roughness: 0.72, metalness: 0.08 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x383a3e, roughness: 0.36, metalness: 0.72 });

  const driverSpecs = [
    { dx: -28, ringColor: 0x9ec4a6, tipType: 'phillips' },
    { dx: 0, ringColor: 0xdfa88e, tipType: 'flat' },
    { dx: 28, ringColor: 0xd8c48a, tipType: 'torx' },
  ];

  driverSpecs.forEach(({ dx, ringColor, tipType }) => {
    const drv = new THREE.Group();
    drv.position.set(dx, 20, 0);

    const socketCollar = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 3.2, 20), collarMat);
    socketCollar.position.y = 1.6;
    socketCollar.castShadow = true;
    drv.add(socketCollar);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 34, 14), chromeMat);
    shaft.position.y = 18;
    shaft.castShadow = true;
    drv.add(shaft);

    const tip = new THREE.Mesh(
      tipType === 'flat'
        ? new THREE.BoxGeometry(2.2, 5.5, 0.7)
        : new THREE.CylinderGeometry(0.65, 1.25, 6, tipType === 'torx' ? 6 : 4),
      tipDarkMat
    );
    tip.position.y = 4.2;
    drv.add(tip);

    const handle = new THREE.Mesh(handleGeo, gripMat);
    handle.position.y = 35;
    handle.castShadow = true;
    drv.add(handle);

    const ringMat = new THREE.MeshStandardMaterial({
      color: ringColor,
      roughness: 0.34,
      metalness: 0.55,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(5.65, 5.65, 4.8, 20), ringMat);
    band.position.y = 85.5;
    band.castShadow = true;
    drv.add(band);

    const swivelSeam = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 1.0, 20), collarMat);
    swivelSeam.position.y = 90.2;
    drv.add(swivelSeam);

    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.6, 5.2, 20), ringMat);
    endCap.position.y = 93.3;
    endCap.castShadow = true;
    drv.add(endCap);

    rackGroup.add(drv);
  });
  deskGroup.add(rackGroup);

  deskGroup.traverse((obj) => {
    obj.userData.isEnvironment = true;
  });

  return { deskGroup, matSurfaceMat, matGridTex, matPlainTex };
}

export function createLightingRig(scene) {
  const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0x3b3832, 0.85);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffcf5, 1.4);
  dirLight.position.set(160, 300, 200);
  dirLight.castShadow = false;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.left = -360;
  dirLight.shadow.camera.right = 360;
  dirLight.shadow.camera.top = 360;
  dirLight.shadow.camera.bottom = -360;
  dirLight.shadow.camera.near = 20;
  dirLight.shadow.camera.far = 900;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0xe6dccb, 0.52);
  rimLight.position.set(-200, 120, -180);
  scene.add(rimLight);

  const sourceLight = new THREE.SpotLight(0xfff3de, 5.3, 0, Math.PI / 4.2, 0.65, 0);
  sourceLight.castShadow = true;
  sourceLight.shadow.mapSize.set(2048, 2048);
  sourceLight.shadow.camera.near = 40;
  sourceLight.shadow.camera.far = 950;
  sourceLight.shadow.bias = -0.0004;
  sourceLight.shadow.normalBias = 0.5;
  sourceLight.target.position.set(0, 25, 0);
  sourceLight.visible = false;
  scene.add(sourceLight);
  scene.add(sourceLight.target);

  return { hemiLight, dirLight, rimLight, sourceLight };
}

export function syncShadowsOnVisualRoots(roots, needShadows) {
  if (!needShadows) return;
  roots.forEach((root) => {
    if (!root) return;
    root.traverse((obj) => {
      if (!obj.isMesh || obj.userData?.isPort || obj.userData?.portId) return;
      const mat = obj.material;
      const isTransparent = Array.isArray(mat)
        ? mat.some((m) => m?.transparent && (m.opacity ?? 1) < 0.78)
        : Boolean(mat?.transparent && (mat.opacity ?? 1) < 0.78);
      obj.castShadow = !isTransparent;
      obj.receiveShadow = true;
    });
  });
}

export function applyLightingToRig(rig, scene, settings) {
  const k = Math.max(0.1, Math.min(2.5, Number(settings.lightIntensity) || 1.0));
  const isSource = settings.lightMode === 'source';

  if (isSource) {
    rig.hemiLight.intensity = 0.28 * k;
    rig.dirLight.visible = false;
    rig.rimLight.visible = false;
    rig.sourceLight.visible = true;
    rig.sourceLight.intensity = 5.3 * k;
    scene.environmentIntensity = 0.16 * k;
  } else {
    rig.hemiLight.intensity = 0.85 * k;
    rig.dirLight.visible = true;
    rig.dirLight.intensity = 1.4 * k;
    rig.dirLight.castShadow = settings.envMode === 'desk';
    rig.rimLight.visible = true;
    rig.rimLight.intensity = 0.52 * k;
    rig.sourceLight.visible = false;
    scene.environmentIntensity = 1.0 * k;
  }

  const R = 360;
  const tilt = THREE.MathUtils.degToRad(Math.max(0, Math.min(72, settings.lightSourceTilt ?? 24)));
  const az = THREE.MathUtils.degToRad(settings.lightSourceAzimuth ?? 38);
  const horiz = Math.sin(tilt) * R;
  rig.sourceLight.position.set(
    Math.sin(az) * horiz,
    25 + Math.cos(tilt) * R,
    Math.cos(az) * horiz
  );
}

export function initSceneSetup() {
  const container = document.getElementById('viewport');
  const initW = container.clientWidth || window.innerWidth || 1280;
  const initH = container.clientHeight || window.innerHeight || 720;
  const initSettings = getSettings();

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: true,
  });
  renderer.setPixelRatio(Math.max(0.75, Math.min(2.5, Number(initSettings.renderScale) || 1.5)));
  renderer.setSize(initW, initH);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = Boolean(initSettings.shadowsEnabled);
  renderer.shadowMap.type =
    initSettings.shadowQuality === 'standard' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const voidBgColor = new THREE.Color(0x111110);
  const deskBgColor = new THREE.Color(0x171513);
  const deskFog = new THREE.FogExp2(0x171513, 0);
  scene.background = voidBgColor.clone();

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.5, 3000);
  camera.position.set(220, 210, 260);

  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.07;
  orbitControls.target.set(0, 50, 0);

  const transformControls = new TransformControls(camera, renderer.domElement);
  transformControls.setSize(0.75);
  transformControls.setSpace('local');
  transformControls.setTranslationSnap(1);
  transformControls.setRotationSnap(THREE.MathUtils.degToRad(15));
  scene.add(transformControls.getHelper());

  const freeMountGroup = new THREE.Group();
  scene.add(freeMountGroup);

  const rig = createLightingRig(scene);
  const gridGroup = createGridGroup();
  scene.add(gridGroup);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let deskAssets = null;
  let deskFadeEntries = [];

  function ensureDeskBuilt() {
    if (deskAssets) return deskAssets;
    deskAssets = createDeskEnvironment(maxAniso);
    deskAssets.deskGroup.visible = false;
    scene.add(deskAssets.deskGroup);

    deskFadeEntries = [];
    const seenDeskMats = new Set();
    deskAssets.deskGroup.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || seenDeskMats.has(mat)) return;
        seenDeskMats.add(mat);
        deskFadeEntries.push({
          mat,
          origTransparent: Boolean(mat.transparent),
          origOpacity: mat.opacity ?? 1,
          origDepthWrite: mat.depthWrite !== false,
        });
      });
    });
    return deskAssets;
  }

  const gridLines = gridGroup.children.filter((c) => c.material);

  function setDeskFadeAlpha(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    const settled = a >= 0.999;
    deskFadeEntries.forEach((e) => {
      const nextTransparent = settled ? e.origTransparent : true;
      if (e.mat.transparent !== nextTransparent) {
        e.mat.transparent = nextTransparent;
        e.mat.needsUpdate = true;
      }
      e.mat.opacity = settled ? e.origOpacity : e.origOpacity * a;
      e.mat.depthWrite = e.origDepthWrite;
    });
  }

  function setGridFadeAlpha(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    gridLines.forEach((line) => {
      line.material.transparent = true;
      line.material.opacity = a;
    });
  }

  const targetLight = {
    hemi: 0.85,
    dir: 1.4,
    rim: 0.52,
    source: 0,
    env: 1.0,
    sourcePos: new THREE.Vector3(135, 309, 175),
  };

  let displayedEnv = 'void';
  let targetEnvMode = 'void';
  let envPhase = 'idle'; // 'idle' | 'fadeOut' | 'fadeIn'
  let envFade = 1.0;
  let gridFade = 1.0;
  let targetGridFade = 1.0;
  let lightAnimActive = false;

  function syncSceneShadows() {
    const shadowsEnabled = Boolean(getSettings().shadowsEnabled);
    const needShadows = shadowsEnabled && (appState.lightMode === 'source' || appState.envMode === 'desk');
    syncShadowsOnVisualRoots(
      appState.placedParts.map((p) => p?.visualGroup),
      needShadows
    );
    appState.renderDirty = true;
  }

  function applyGraphicsSettings() {
    const s = getSettings();
    const scale = Math.max(0.75, Math.min(2.5, Number(s.renderScale) || 1.5));
    renderer.setPixelRatio(scale);
    renderer.shadowMap.enabled = Boolean(s.shadowsEnabled);
    renderer.shadowMap.type = s.shadowQuality === 'standard' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    const shadowRes = s.shadowQuality === 'standard' ? 1024 : 2048;
    if (rig.dirLight.shadow.mapSize.x !== shadowRes) {
      rig.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
      rig.dirLight.shadow.map?.dispose();
      rig.dirLight.shadow.map = null;
    }
    if (rig.sourceLight.shadow.mapSize.x !== shadowRes) {
      rig.sourceLight.shadow.mapSize.set(shadowRes, shadowRes);
      rig.sourceLight.shadow.map?.dispose();
      rig.sourceLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
    resizeViewport();
    applyLightingState(true);
    appState.renderDirty = true;
  }

  function applyLightingState(immediate = false) {
    const k = Math.max(0.1, Math.min(2.5, Number(appState.lightIntensity) || 1.0));
    const isSource = appState.lightMode === 'source';
    const shadowsOn = Boolean(getSettings().shadowsEnabled);

    if (isSource) {
      targetLight.hemi = 0.28 * k;
      targetLight.dir = 0;
      targetLight.rim = 0;
      targetLight.source = 5.3 * k;
      targetLight.env = 0.16 * k;
    } else {
      targetLight.hemi = 0.85 * k;
      targetLight.dir = 1.4 * k;
      targetLight.rim = 0.52 * k;
      targetLight.source = 0;
      targetLight.env = 1.0 * k;
    }
    rig.dirLight.castShadow = shadowsOn && !isSource && appState.envMode === 'desk';
    rig.sourceLight.castShadow = shadowsOn;

    const R = 360;
    const tilt = THREE.MathUtils.degToRad(Math.max(0, Math.min(72, appState.lightSourceTilt ?? 24)));
    const az = THREE.MathUtils.degToRad(appState.lightSourceAzimuth ?? 38);
    const horiz = Math.sin(tilt) * R;
    targetLight.sourcePos.set(
      Math.sin(az) * horiz,
      25 + Math.cos(tilt) * R,
      Math.cos(az) * horiz
    );

    if (immediate) {
      rig.hemiLight.intensity = targetLight.hemi;
      rig.dirLight.intensity = targetLight.dir;
      rig.dirLight.visible = targetLight.dir > 0.01;
      rig.rimLight.intensity = targetLight.rim;
      rig.rimLight.visible = targetLight.rim > 0.01;
      rig.sourceLight.intensity = targetLight.source;
      rig.sourceLight.visible = targetLight.source > 0.01;
      rig.sourceLight.position.copy(targetLight.sourcePos);
      scene.environmentIntensity = targetLight.env;
      lightAnimActive = false;
    } else {
      if (targetLight.dir > 0.01) rig.dirLight.visible = true;
      if (targetLight.rim > 0.01) rig.rimLight.visible = true;
      if (targetLight.source > 0.01) rig.sourceLight.visible = true;
      lightAnimActive = true;
    }

    syncSceneShadows();
    appState.renderDirty = true;
  }

  function applyEnvironmentState(immediate = false) {
    const nextEnv = appState.envMode === 'desk' ? 'desk' : 'void';
    const showGrid = Boolean(appState.gridVisible);

    if (nextEnv === 'desk' || deskAssets) {
      const da = ensureDeskBuilt();
      da.matSurfaceMat.map = showGrid ? da.matGridTex : da.matPlainTex;
      da.matSurfaceMat.needsUpdate = true;
    }
    targetEnvMode = nextEnv;
    targetGridFade = showGrid ? 1 : 0;

    if (immediate) {
      displayedEnv = nextEnv;
      envPhase = 'idle';
      envFade = 1.0;
      gridFade = targetGridFade;

      const isDesk = displayedEnv === 'desk';
      if (isDesk) {
        const da = ensureDeskBuilt();
        da.deskGroup.visible = true;
        da.deskGroup.position.y = 0;
        setDeskFadeAlpha(1.0);
      } else if (deskAssets) {
        deskAssets.deskGroup.visible = false;
      }

      gridGroup.visible = !isDesk && showGrid;
      gridGroup.position.y = 0;
      setGridFadeAlpha(gridFade);

      scene.background.copy(isDesk ? deskBgColor : voidBgColor);
      deskFog.density = isDesk ? 0.00052 : 0;
      scene.fog = isDesk ? deskFog : null;
    } else {
      if (nextEnv !== displayedEnv) {
        if (nextEnv === 'desk') ensureDeskBuilt();
        envPhase = 'fadeOut';
      } else if (nextEnv === 'void') {
        if (showGrid) gridGroup.visible = true;
      }
    }

    applyLightingState(immediate);
    appState.renderDirty = true;
  }

  function updateSceneAnimations(dt) {
    let anyAnimating = false;
    if (lightAnimActive) {
      anyAnimating = true;
      const a = 1 - Math.exp(-10 * dt);
      let moving = false;

      const stepVal = (curr, target) => {
        const diff = target - curr;
        if (Math.abs(diff) < 0.002) return target;
        moving = true;
        return curr + diff * a;
      };

      rig.hemiLight.intensity = stepVal(rig.hemiLight.intensity, targetLight.hemi);
      rig.dirLight.intensity = stepVal(rig.dirLight.intensity, targetLight.dir);
      rig.rimLight.intensity = stepVal(rig.rimLight.intensity, targetLight.rim);
      rig.sourceLight.intensity = stepVal(rig.sourceLight.intensity, targetLight.source);
      scene.environmentIntensity = stepVal(scene.environmentIntensity, targetLight.env);

      rig.dirLight.visible = rig.dirLight.intensity > 0.01;
      rig.rimLight.visible = rig.rimLight.intensity > 0.01;
      rig.sourceLight.visible = rig.sourceLight.intensity > 0.01;

      if (rig.sourceLight.position.distanceToSquared(targetLight.sourcePos) > 0.05) {
        rig.sourceLight.position.lerp(targetLight.sourcePos, a);
        moving = true;
      } else {
        rig.sourceLight.position.copy(targetLight.sourcePos);
      }

      lightAnimActive = moving;
    }

    if (envPhase === 'fadeOut') {
      anyAnimating = true;
      envFade = Math.max(0, envFade - dt / 0.17);
      const eased = envFade * envFade * (3 - 2 * envFade);

      if (displayedEnv === 'desk' && deskAssets) {
        setDeskFadeAlpha(eased);
        deskFog.density = 0.00052 * eased;
      } else {
        setGridFadeAlpha(eased * gridFade);
      }

      const targetBg = targetEnvMode === 'desk' ? deskBgColor : voidBgColor;
      scene.background.lerp(targetBg, 1 - Math.exp(-6 * dt));

      if (envFade <= 0.001) {
        envFade = 0;
        displayedEnv = targetEnvMode;
        const isDesk = displayedEnv === 'desk';

        if (isDesk) {
          const da = ensureDeskBuilt();
          da.deskGroup.visible = true;
          da.deskGroup.position.y = 0;
          setDeskFadeAlpha(0);
          deskFog.density = 0;
          scene.fog = deskFog;
        } else {
          if (deskAssets) deskAssets.deskGroup.visible = false;
          setGridFadeAlpha(0);
          scene.fog = null;
        }

        gridGroup.visible = !isDesk && appState.gridVisible;
        gridGroup.position.y = 0;
        gridFade = appState.gridVisible ? 1 : 0;

        envPhase = 'fadeIn';
      }
    } else if (envPhase === 'fadeIn') {
      anyAnimating = true;
      envFade = Math.min(1, envFade + dt / 0.22);
      const eased = envFade * envFade * (3 - 2 * envFade);
      const isDesk = displayedEnv === 'desk';

      if (isDesk && deskAssets) {
        setDeskFadeAlpha(eased);
        deskFog.density = 0.00052 * eased;
      } else {
        setGridFadeAlpha(eased * gridFade);
      }

      const targetBg = isDesk ? deskBgColor : voidBgColor;
      scene.background.lerp(targetBg, 1 - Math.exp(-12 * dt));

      if (envFade >= 0.999) {
        envFade = 1.0;
        if (isDesk && deskAssets) {
          setDeskFadeAlpha(1.0);
          deskFog.density = 0.00052;
        } else {
          setGridFadeAlpha(gridFade);
        }
        scene.background.copy(targetBg);
        envPhase = 'idle';
      }
    } else if (displayedEnv === 'void' && Math.abs(gridFade - targetGridFade) > 0.002) {
      anyAnimating = true;
      const step = dt / 0.16;
      if (gridFade < targetGridFade) {
        gridFade = Math.min(targetGridFade, gridFade + step);
      } else {
        gridFade = Math.max(targetGridFade, gridFade - step);
      }
      setGridFadeAlpha(gridFade);
      if (gridFade <= 0.002 && targetGridFade === 0) {
        gridGroup.visible = false;
      }
    }
    return anyAnimating;
  }

  function setEnvironmentMode(mode) {
    appState.envMode = mode === 'desk' ? 'desk' : 'void';
    applyEnvironmentState(false);
  }

  function setLightingMode(mode) {
    appState.lightMode = mode === 'source' ? 'source' : 'full';
    applyLightingState(false);
  }

  function setLightIntensity(val) {
    appState.lightIntensity = Math.max(0.1, Math.min(2.5, Number(val) || 1.0));
    applyLightingState(false);
  }

  function setLightSourceAngles(tiltDeg, azimuthDeg = appState.lightSourceAzimuth) {
    appState.lightSourceTilt = Math.max(0, Math.min(72, Number(tiltDeg) || 0));
    if (azimuthDeg !== undefined && azimuthDeg !== null) {
      appState.lightSourceAzimuth = ((Number(azimuthDeg) % 360) + 360) % 360;
    }
    applyLightingState(false);
  }

  function setGridVisible(visible) {
    appState.gridVisible = Boolean(visible);
    applyEnvironmentState(false);
  }

  function requestRender() {
    appState.renderDirty = true;
  }

  orbitControls.addEventListener('change', requestRender);
  transformControls.addEventListener('change', requestRender);
  transformControls.addEventListener('objectChange', requestRender);

  let resizeRaf = 0;
  function scheduleViewportResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      resizeViewport();
      appState.renderDirty = true;
    });
  }

  window.addEventListener('resize', scheduleViewportResize);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(scheduleViewportResize);
    ro.observe(container);
  }

  appState.container = container;
  appState.renderer = renderer;
  appState.scene = scene;
  appState.camera = camera;
  appState.orbitControls = orbitControls;
  appState.transformControls = transformControls;
  appState.gridGroup = gridGroup;
  appState.freeMountGroup = freeMountGroup;

  Object.assign(appState.actions, {
    resizeViewport: () => {
      resizeViewport();
      appState.renderDirty = true;
    },
    requestRender,
    setEnvironmentMode,
    setLightingMode,
    setLightIntensity,
    setLightSourceAngles,
    setGridVisible,
    syncSceneShadows,
    applyGraphicsSettings,
    updateSceneAnimations,
  });

  applyEnvironmentState(true);
}