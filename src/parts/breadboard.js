import * as THREE from 'three';
import { addBox } from './helpers.js';

export const meta = {
  type: 'breadboard400',
  label: '400-Tie Solderless Breadboard',
  defaultName: 'Breadboard 400',
  defaultMount: 'base',
  dims: { w: 82.5, d: 54.6, h: 9.5 },
};

const PITCH = 2.54;
const ROW_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

export function getBreadboardLayout(type, dims) {
  const { w, d, h } = dims;
  const is830 = type === 'breadboard830';
  const is170 = type === 'breadboard170';

  const numCols = is830 ? 63 : is170 ? 17 : 30;
  const hasRails = !is170;

  const mainRowZ = [];
  for (let r = 0; r < 5; r++) {
    mainRowZ.push((-5.5 + r) * PITCH);
  }
  for (let r = 0; r < 5; r++) {
    mainRowZ.push((1.5 + r) * PITCH);
  }

  const startX = -((numCols - 1) * PITCH) / 2;
  const holes = [];

  for (let c = 0; c < numCols; c++) {
    const x = startX + c * PITCH;
    for (let r = 0; r < 10; r++) {
      const z = mainRowZ[r];
      const letter = ROW_LETTERS[r];
      const stripGroup = r < 5 ? 'top' : 'bot';
      holes.push({
        id: `${c + 1}${letter}`,
        label: `Row ${c + 1} · Col ${letter}`,
        kind: 'main',
        netId: `main_${c + 1}_${stripGroup}`,
        colIdx: c,
        rowIdx: r,
        x,
        y: h,
        z,
      });
    }
  }

  if (hasRails) {
    const topMinusZ = -8.5 * PITCH;
    const topPlusZ = -9.5 * PITCH;
    const botPlusZ = 8.5 * PITCH;
    const botMinusZ = 9.5 * PITCH;
    const railGroups = is830 ? 10 : 5;
    const railSpan = (railGroups * 5 + (railGroups - 1)) * PITCH;
    const railStartX = -railSpan / 2 + PITCH * 0.5;

    let railIdx = 0;
    for (let grp = 0; grp < railGroups; grp++) {
      for (let k = 0; k < 5; k++) {
        const rx = railStartX + (grp * 6 + k) * PITCH;
        const splitHalf = is830 && grp >= 5 ? 'R' : 'L';
        railIdx++;
        [
          { id: `t_plus_${railIdx}`, label: `Top + Rail (${railIdx})`, net: `rail_tp_${splitHalf}`, z: topPlusZ },
          { id: `t_minus_${railIdx}`, label: `Top - Rail (${railIdx})`, net: `rail_tm_${splitHalf}`, z: topMinusZ },
          { id: `b_plus_${railIdx}`, label: `Bot + Rail (${railIdx})`, net: `rail_bp_${splitHalf}`, z: botPlusZ },
          { id: `b_minus_${railIdx}`, label: `Bot - Rail (${railIdx})`, net: `rail_bm_${splitHalf}`, z: botMinusZ },
        ].forEach((rp) => {
          holes.push({
            id: rp.id,
            label: rp.label,
            kind: 'rail',
            netId: rp.net,
            colIdx: null,
            rowIdx: null,
            x: rx,
            y: h,
            z: rp.z,
          });
        });
      }
    }
  }

  return {
    type,
    w,
    d,
    h,
    pitch: PITCH,
    numCols,
    hasRails,
    mainRowZ,
    startX,
    holes,
  };
}

function createBreadboardFaceplateTextures(layout) {
  const { w, d, numCols, hasRails, holes } = layout;
  const pxPerMm = 16;
  const W = Math.round(w * pxPerMm);
  const H = Math.round(d * pxPerMm);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  const toPxX = (mmX) => (mmX + w / 2) * pxPerMm;
  const toPxY = (mmZ) => (mmZ + d / 2) * pxPerMm;

  // Muted matte warm-ivory ABS faceplate (avoids harsh glare)
  ctx.fillStyle = '#c4bfb2';
  ctx.fillRect(0, 0, W, H);
  btx.fillStyle = '#d4d4d4';
  btx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(0,0,0,0.02)';
  for (let i = 0; i < 1800; i++) {
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  if (hasRails) {
    const lineLen = (w - 9.5) * pxPerMm;
    const lx = 4.75 * pxPerMm;
    [
      { z: -10.18 * PITCH, col: '#b91c1c' },
      { z: -7.82 * PITCH, col: '#1d4ed8' },
      { z: 7.82 * PITCH, col: '#b91c1c' },
      { z: 10.18 * PITCH, col: '#1d4ed8' },
    ].forEach((ln) => {
      ctx.fillStyle = ln.col;
      ctx.fillRect(lx, toPxY(ln.z) - 2.2, lineLen, 4.4);
    });

    ctx.font = '700 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [toPxX(-w / 2 + 2.5), toPxX(w / 2 - 2.5)].forEach((sx) => {
      ctx.fillStyle = '#b91c1c';
      ctx.fillText('+', sx, toPxY(-9.5 * PITCH));
      ctx.fillText('+', sx, toPxY(8.5 * PITCH));
      ctx.fillStyle = '#1d4ed8';
      ctx.fillText('−', sx, toPxY(-8.5 * PITCH));
      ctx.fillText('−', sx, toPxY(9.5 * PITCH));
    });
  }

  ctx.fillStyle = '#18181b';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const leftLblX = toPxX(layout.startX - 2.35);
  const rightLblX = toPxX(layout.startX + (numCols - 1) * PITCH + 2.35);
  for (let r = 0; r < 10; r++) {
    const py = toPxY(layout.mainRowZ[r]);
    ctx.fillText(ROW_LETTERS[r], leftLblX, py);
    ctx.fillText(ROW_LETTERS[r], rightLblX, py);
  }

  ctx.font = '700 15px monospace';
  for (let c = 0; c < numCols; c++) {
    const n = c + 1;
    if (n === 1 || n % 5 === 0) {
      const px = toPxX(layout.startX + c * PITCH);
      ctx.fillText(String(n), px, toPxY(-6.52 * PITCH));
      ctx.fillText(String(n), px, toPxY(6.52 * PITCH));
    }
  }

  const holePx = Math.round(1.16 * pxPerMm);
  const bevPx = Math.round(1.68 * pxPerMm);

  holes.forEach((h) => {
    const px = Math.round(toPxX(h.x));
    const py = Math.round(toPxY(h.z));

    const grad = ctx.createRadialGradient(px, py, holePx * 0.45, px, py, bevPx * 0.72);
    grad.addColorStop(0, '#9c978a');
    grad.addColorStop(0.65, '#b2ada0');
    grad.addColorStop(1, '#c4bfb2');
    ctx.fillStyle = grad;
    ctx.fillRect(px - bevPx / 2, py - bevPx / 2, bevPx, bevPx);

    btx.fillStyle = '#808080';
    btx.fillRect(px - bevPx / 2, py - bevPx / 2, bevPx, bevPx);

    ctx.clearRect(px - holePx / 2, py - holePx / 2, holePx, holePx);
  });

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;

  return { colorTex, bumpTex };
}

function buildInstancedHoleWellsAndClips(group, layout) {
  const { holes, h } = layout;
  const count = holes.length;
  if (count === 0) return;

  const holeSize = 1.16;
  const wellDepth = 2.25;

  const sleevePositions = [];
  const sleeveNormals = [];
  const hs = holeSize * 0.5;
  const yTop = 0;
  const yBot = -wellDepth;

  const pushInnerQuad = (p0, p1, p2, p3, nx, ny, nz) => {
    sleevePositions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    for (let i = 0; i < 6; i++) sleeveNormals.push(nx, ny, nz);
  };
  pushInnerQuad([-hs, yBot, hs], [hs, yBot, hs], [hs, yTop, hs], [-hs, yTop, hs], 0, 0, -1);
  pushInnerQuad([hs, yBot, -hs], [-hs, yBot, -hs], [-hs, yTop, -hs], [hs, yTop, -hs], 0, 0, 1);
  pushInnerQuad([hs, yBot, hs], [hs, yBot, -hs], [hs, yTop, -hs], [hs, yTop, hs], -1, 0, 0);
  pushInnerQuad([-hs, yBot, -hs], [-hs, yBot, hs], [-hs, yTop, hs], [-hs, yTop, -hs], 1, 0, 0);
  pushInnerQuad([-hs, yBot, -hs], [hs, yBot, -hs], [hs, yBot, hs], [-hs, yBot, hs], 0, 1, 0);

  const sleeveGeo = new THREE.BufferGeometry();
  sleeveGeo.setAttribute('position', new THREE.Float32BufferAttribute(sleevePositions, 3));
  sleeveGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sleeveNormals, 3));

  const wellMat = new THREE.MeshStandardMaterial({
    color: 0x9b968a,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const wellInst = new THREE.InstancedMesh(sleeveGeo, wellMat, count);

  const clipGeo = new THREE.BoxGeometry(0.24, 1.35, 0.78);
  const clipMat = new THREE.MeshStandardMaterial({
    color: 0xb4bac4,
    metalness: 0.85,
    roughness: 0.28,
  });
  const clipInst = new THREE.InstancedMesh(clipGeo, clipMat, count * 2);

  const dummy = new THREE.Object3D();
  holes.forEach((hole, idx) => {
    dummy.position.set(hole.x, h - 0.02, hole.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    wellInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(hole.x - 0.28, h - 1.18, hole.z);
    dummy.rotation.set(0, 0, -0.14);
    dummy.updateMatrix();
    clipInst.setMatrixAt(idx * 2, dummy.matrix);

    dummy.position.set(hole.x + 0.28, h - 1.18, hole.z);
    dummy.rotation.set(0, 0, 0.14);
    dummy.updateMatrix();
    clipInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });

  wellInst.instanceMatrix.needsUpdate = true;
  clipInst.instanceMatrix.needsUpdate = true;

  group.add(wellInst, clipInst);
}

export function buildBreadboardMesh(type, { dims, group: g }) {
  const layout = getBreadboardLayout(type, dims);
  const { w, d, h, hasRails } = layout;
  const absMat = new THREE.MeshStandardMaterial({ color: 0xc4bfb2, roughness: 0.68, metalness: 0.02 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x9e998c, roughness: 0.75 });

  const cavityDepth = 2.4;
  const baseH = h - cavityDepth;

  addBox(g, w, baseH, d, 0xbcb7aa, 0, baseH / 2, 0, { roughness: 0.72, metalness: 0.02 });
  addBox(g, w - 2.0, 0.45, d - 2.0, 0xa1a1aa, 0, 0.225, 0, { roughness: 0.88 });
  addBox(g, w - 2.2, 0.2, d - 2.2, 0x16181e, 0, baseH + 0.05, 0, { roughness: 0.9 });

  const rimT = 1.6;
  addBox(g, w, cavityDepth, rimT, 0xc4bfb2, 0, baseH + cavityDepth / 2, -d / 2 + rimT / 2, { roughness: 0.68 });
  addBox(g, w, cavityDepth, rimT, 0xc4bfb2, 0, baseH + cavityDepth / 2, d / 2 - rimT / 2, { roughness: 0.68 });
  addBox(g, rimT, cavityDepth, d - rimT * 2, 0xc4bfb2, -w / 2 + rimT / 2, baseH + cavityDepth / 2, 0, { roughness: 0.68 });
  addBox(g, rimT, cavityDepth, d - rimT * 2, 0xc4bfb2, w / 2 - rimT / 2, baseH + cavityDepth / 2, 0, { roughness: 0.68 });

  const trenchW = 4.0;
  const trenchDepth = 1.65;
  addBox(g, w - 5.2, cavityDepth - trenchDepth, trenchW, 0xb5b0a3, 0, baseH + (cavityDepth - trenchDepth) / 2, 0, {
    roughness: 0.72,
  });
  [-trenchW / 2 - 0.55, trenchW / 2 + 0.55].forEach((tz) => {
    addBox(g, w - 4.0, cavityDepth, 1.1, 0xc4bfb2, 0, baseH + cavityDepth / 2, tz, { roughness: 0.68 });
  });
  addBox(g, 3.0, cavityDepth, trenchW + 2.0, 0xc4bfb2, -w / 2 + 1.5, baseH + cavityDepth / 2, 0, { roughness: 0.68 });
  addBox(g, 3.0, cavityDepth, trenchW + 2.0, 0xc4bfb2, w / 2 - 1.5, baseH + cavityDepth / 2, 0, { roughness: 0.68 });

  if (hasRails) {
    [-7.0 * PITCH, 7.0 * PITCH].forEach((gz) => {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, cavityDepth - 0.45, 0.9), grooveMat);
      divider.position.set(0, baseH + (cavityDepth - 0.45) / 2, gz);
      g.add(divider);
    });
  }

  const tabCount = type === 'breadboard830' ? 3 : 2;
  const tabGeo = new THREE.CylinderGeometry(1.15, 1.15, h * 0.78, 12);
  for (let i = 0; i < tabCount; i++) {
    const tx = -w * 0.28 + (i * (w * 0.56)) / Math.max(1, tabCount - 1);
    const tab = new THREE.Mesh(tabGeo, absMat);
    tab.position.set(tx, h * 0.46, d / 2 + 0.75);
    g.add(tab);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(1.6, h * 0.78, 1.0), absMat);
    neck.position.set(tx, h * 0.46, d / 2 + 0.3);
    g.add(neck);
  }
  const endTab = new THREE.Mesh(tabGeo, absMat);
  endTab.position.set(w / 2 + 0.75, h * 0.46, 0);
  g.add(endTab);
  const endNeck = new THREE.Mesh(new THREE.BoxGeometry(1.0, h * 0.78, 1.6), absMat);
  endNeck.position.set(w / 2 + 0.3, h * 0.46, 0);
  g.add(endNeck);

  buildInstancedHoleWellsAndClips(g, layout);

  const { colorTex, bumpTex } = createBreadboardFaceplateTextures(layout);
  const halfSideD = (d - trenchW) / 2;
  const sideV = halfSideD / d;

  const faceMat = new THREE.MeshStandardMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.4,
    alphaTest: 0.5,
    transparent: false,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const topStripGeoN = new THREE.PlaneGeometry(w, halfSideD);
  topStripGeoN.rotateX(-Math.PI / 2);
  const uvN = topStripGeoN.attributes.uv;
  for (let i = 0; i < uvN.count; i++) {
    uvN.setY(i, 1 - sideV + uvN.getY(i) * sideV);
  }
  const topN = new THREE.Mesh(topStripGeoN, faceMat);
  topN.position.set(0, h, -(trenchW / 2 + halfSideD / 2));
  g.add(topN);

  const topStripGeoS = new THREE.PlaneGeometry(w, halfSideD);
  topStripGeoS.rotateX(-Math.PI / 2);
  const uvS = topStripGeoS.attributes.uv;
  for (let i = 0; i < uvS.count; i++) {
    uvS.setY(i, uvS.getY(i) * sideV);
  }
  const topS = new THREE.Mesh(topStripGeoS, faceMat);
  topS.position.set(0, h, trenchW / 2 + halfSideD / 2);
  g.add(topS);

  g.userData.breadboardLayout = layout;
}

export function build(ctx) {
  buildBreadboardMesh('breadboard400', ctx);
}