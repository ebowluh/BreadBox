import * as THREE from 'three';
import { addBox } from './helpers.js';
import {
  createFlowCoreShaderMaterial,
  configureXrayFlowMesh,
  applyFlowStateToShader,
  voltsToFlowSpeed,
} from '../core/circuitSim.js';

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

  const netSpans = new Map();
  holes.forEach((hole) => {
    let span = netSpans.get(hole.netId);
    if (!span) {
      span = {
        netId: hole.netId,
        kind: hole.kind,
        axis: hole.kind === 'rail' ? 'x' : 'z',
        minX: hole.x,
        maxX: hole.x,
        minZ: hole.z,
        maxZ: hole.z,
      };
      netSpans.set(hole.netId, span);
    } else {
      span.minX = Math.min(span.minX, hole.x);
      span.maxX = Math.max(span.maxX, hole.x);
      span.minZ = Math.min(span.minZ, hole.z);
      span.maxZ = Math.max(span.maxZ, hole.z);
    }
  });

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
    netSpans,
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

function buildInternalCopperRails(group, layout, baseH) {
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xcc7b46,
    metalness: 0.88,
    roughness: 0.26,
  });

  const mainSpans = [];
  const railSpans = [];
  layout.netSpans.forEach((sp) => {
    if (sp.kind === 'rail') railSpans.push(sp);
    else mainSpans.push(sp);
  });

  const stripY = baseH + 0.92;
  const dummy = new THREE.Object3D();

  if (mainSpans.length > 0) {
    const first = mainSpans[0];
    const lenZ = Math.max(2.0, first.maxZ - first.minZ + 1.45);
    const mainBarGeo = new THREE.BoxGeometry(1.18, 0.55, lenZ);
    const mainInst = new THREE.InstancedMesh(mainBarGeo, copperMat, mainSpans.length);
    mainInst.raycast = () => {};
    mainSpans.forEach((sp, idx) => {
      dummy.position.set(sp.minX, stripY, (sp.minZ + sp.maxZ) * 0.5);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mainInst.setMatrixAt(idx, dummy.matrix);
    });
    mainInst.instanceMatrix.needsUpdate = true;
    group.add(mainInst);
  }

  if (railSpans.length > 0) {
    const unitRailGeo = new THREE.BoxGeometry(1.0, 0.55, 1.24);
    const railInst = new THREE.InstancedMesh(unitRailGeo, copperMat, railSpans.length);
    railInst.raycast = () => {};
    railSpans.forEach((sp, idx) => {
      const lenX = Math.max(4.0, sp.maxX - sp.minX + 1.8);
      dummy.position.set((sp.minX + sp.maxX) * 0.5, stripY, sp.minZ);
      dummy.scale.set(lenX, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      railInst.setMatrixAt(idx, dummy.matrix);
    });
    railInst.instanceMatrix.needsUpdate = true;
    group.add(railInst);
  }

  return stripY + 0.42;
}

function buildInstancedHoleWellsAndClips(group, layout) {
  const { holes, h } = layout;
  const count = holes.length;
  if (count === 0) return { wellInst: null, wellMat: null };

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
    color: 0xd48e5d,
    metalness: 0.86,
    roughness: 0.26,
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
  return { wellInst, wellMat };
}

function disposeCopperFlowGroup(flowGroup) {
  while (flowGroup.children.length > 0) {
    const ch = flowGroup.children[0];
    flowGroup.remove(ch);
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) ch.material.dispose();
  }
}

export function buildBreadboardMesh(type, { dims, group: g }) {
  const layout = getBreadboardLayout(type, dims);
  const { w, d, h, hasRails } = layout;

  const absMat = new THREE.MeshStandardMaterial({ color: 0xc4bfb2, roughness: 0.68, metalness: 0.02 });
  const baseBodyMat = new THREE.MeshStandardMaterial({ color: 0xbcb7aa, roughness: 0.72, metalness: 0.02 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x9e998c, roughness: 0.75 });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.88 });
  const darkFloorMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.9 });

  const cavityDepth = 2.4;
  const baseH = h - cavityDepth;
  const opaqueShellMeshes = [];

  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), baseBodyMat);
  baseMesh.position.set(0, baseH / 2, 0);
  g.add(baseMesh);
  opaqueShellMeshes.push(baseMesh);

  const foamPad = new THREE.Mesh(new THREE.BoxGeometry(w - 2.0, 0.45, d - 2.0), backingMat);
  foamPad.position.set(0, 0.225, 0);
  g.add(foamPad);
  opaqueShellMeshes.push(foamPad);

  const cavityBacking = new THREE.Mesh(new THREE.BoxGeometry(w - 2.2, 0.2, d - 2.2), darkFloorMat);
  cavityBacking.position.set(0, baseH + 0.05, 0);
  g.add(cavityBacking);
  opaqueShellMeshes.push(cavityBacking);

  const rimT = 1.6;
  const shellMeshes = [
    addBox(g, w, cavityDepth, rimT, 0xc4bfb2, 0, baseH + cavityDepth / 2, -d / 2 + rimT / 2, { roughness: 0.68 }),
    addBox(g, w, cavityDepth, rimT, 0xc4bfb2, 0, baseH + cavityDepth / 2, d / 2 - rimT / 2, { roughness: 0.68 }),
    addBox(g, rimT, cavityDepth, d - rimT * 2, 0xc4bfb2, -w / 2 + rimT / 2, baseH + cavityDepth / 2, 0, { roughness: 0.68 }),
    addBox(g, rimT, cavityDepth, d - rimT * 2, 0xc4bfb2, w / 2 - rimT / 2, baseH + cavityDepth / 2, 0, { roughness: 0.68 }),
  ];

  const trenchW = 4.0;
  const trenchDepth = 1.65;
  const trenchMesh = addBox(g, w - 5.2, cavityDepth - trenchDepth, trenchW, 0xb5b0a3, 0, baseH + (cavityDepth - trenchDepth) / 2, 0, {
    roughness: 0.72,
  });
  shellMeshes.push(trenchMesh);

  [-trenchW / 2 - 0.55, trenchW / 2 + 0.55].forEach((tz) => {
    shellMeshes.push(addBox(g, w - 4.0, cavityDepth, 1.1, 0xc4bfb2, 0, baseH + cavityDepth / 2, tz, { roughness: 0.68 }));
  });
  shellMeshes.push(addBox(g, 3.0, cavityDepth, trenchW + 2.0, 0xc4bfb2, -w / 2 + 1.5, baseH + cavityDepth / 2, 0, { roughness: 0.68 }));
  shellMeshes.push(addBox(g, 3.0, cavityDepth, trenchW + 2.0, 0xc4bfb2, w / 2 - 1.5, baseH + cavityDepth / 2, 0, { roughness: 0.68 }));
  opaqueShellMeshes.push(...shellMeshes);

  if (hasRails) {
    [-7.0 * PITCH, 7.0 * PITCH].forEach((gz) => {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, cavityDepth - 0.45, 0.9), grooveMat);
      divider.position.set(0, baseH + (cavityDepth - 0.45) / 2, gz);
      g.add(divider);
      opaqueShellMeshes.push(divider);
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
    opaqueShellMeshes.push(tab, neck);
  }
  const endTab = new THREE.Mesh(tabGeo, absMat);
  endTab.position.set(w / 2 + 0.75, h * 0.46, 0);
  g.add(endTab);
  const endNeck = new THREE.Mesh(new THREE.BoxGeometry(1.0, h * 0.78, 1.6), absMat);
  endNeck.position.set(w / 2 + 0.3, h * 0.46, 0);
  g.add(endNeck);
  opaqueShellMeshes.push(endTab, endNeck);

  const flowY = buildInternalCopperRails(g, layout, baseH);

  const { wellInst, wellMat } = buildInstancedHoleWellsAndClips(g, layout);
  if (wellInst) opaqueShellMeshes.push(wellInst);

  const { colorTex, bumpTex } = createBreadboardFaceplateTextures(layout);
  const halfSideD = (d - trenchW) / 2;
  const sideV = halfSideD / d;

  const faceMat = new THREE.MeshStandardMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.4,
    alphaTest: 0.45,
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
  opaqueShellMeshes.push(topN, topS);

  const opaqueShellMats = Array.from(
    new Set(
      [
        faceMat,
        absMat,
        baseBodyMat,
        grooveMat,
        backingMat,
        darkFloorMat,
        wellMat,
        ...shellMeshes.map((sm) => sm.material),
      ].filter(Boolean)
    )
  );

  // Copper Rail X-Ray Flow Group (visible through opaque shell via stencil without making shell transparent)
  const copperFlowGroup = new THREE.Group();
  copperFlowGroup.renderOrder = 9;
  g.add(copperFlowGroup);

  let lastXrayMode = null;
  let lastTopoSig = '';
  let flowEntries = [];

  const syncShellXray = (xrayOn) => {
    if (lastXrayMode === xrayOn) return;
    lastXrayMode = xrayOn;

    opaqueShellMats.forEach((m) => {
      m.stencilWrite = xrayOn;
      m.stencilRef = 2;
      m.stencilFunc = THREE.AlwaysStencilFunc;
      m.stencilFail = THREE.KeepStencilOp;
      m.stencilZFail = THREE.KeepStencilOp;
      m.stencilZPass = xrayOn ? THREE.ReplaceStencilOp : THREE.KeepStencilOp;
    });
    opaqueShellMeshes.forEach((sm) => {
      sm.renderOrder = xrayOn ? 4 : 0;
    });
    copperFlowGroup.visible = xrayOn;
  };

  g.userData.updateCopperFlow = (bbSim, xrayOn, _timeSec, dt) => {
    syncShellXray(Boolean(xrayOn));
    if (!xrayOn || !bbSim?.nets) {
      if (flowEntries.length > 0) {
        disposeCopperFlowGroup(copperFlowGroup);
        flowEntries = [];
        lastTopoSig = '';
      }
      return;
    }

    const segSpecs = [];
    const sigParts = [];

    bbSim.nets.forEach((netInfo) => {
      const span = layout.netSpans.get(netInfo.netId);
      if (!span) return;
      const isX = span.axis === 'x';
      const fixedVal = isX ? span.minZ : span.minX;

      if (netInfo.taps.length >= 2 && netInfo.maxAmps >= 0.00001) {
        const buckets = new Map();
        netInfo.taps.forEach((tap) => {
          const coord = isX ? tap.x : tap.z;
          const key = coord.toFixed(2);
          if (!buckets.has(key)) buckets.set(key, { coord, amps: 0 });
          buckets.get(key).amps += tap.amps;
        });
        const sorted = [...buckets.values()].sort((a, b) => a.coord - b.coord);

        let runningAmps = 0;
        for (let i = 0; i < sorted.length - 1; i++) {
          runningAmps += sorted[i].amps;
          const absI = Math.abs(runningAmps);
          if (absI < 0.00001) continue;
          const c0 = sorted[i].coord;
          const c1 = sorted[i + 1].coord;
          if (Math.abs(c1 - c0) < 0.3) continue;

          const dir = (runningAmps >= 0 ? 1 : -1) * (netInfo.directionSign || 1);
          const watts = netInfo.volts * absI;
          const p0 = isX ? new THREE.Vector3(c0, flowY, fixedVal) : new THREE.Vector3(fixedVal, flowY, c0);
          const p1 = isX ? new THREE.Vector3(c1, flowY, fixedVal) : new THREE.Vector3(fixedVal, flowY, c1);

          const key = `${netInfo.netId}:${c0.toFixed(1)}->${c1.toFixed(1)}`;
          sigParts.push(key);
          segSpecs.push({
            key,
            p0,
            p1,
            lengthMm: Math.abs(c1 - c0),
            volts: netInfo.volts,
            currentAmps: absI,
            watts,
            energized: true,
            fault: netInfo.fault || absI > 4.2,
            direction: dir,
          });
        }
      } else if (netInfo.energized) {
        const c0 = isX ? span.minX - 0.5 : span.minZ - 0.5;
        const c1 = isX ? span.maxX + 0.5 : span.maxZ + 0.5;
        const p0 = isX ? new THREE.Vector3(c0, flowY, fixedVal) : new THREE.Vector3(fixedVal, flowY, c0);
        const p1 = isX ? new THREE.Vector3(c1, flowY, fixedVal) : new THREE.Vector3(fixedVal, flowY, c1);
        const key = `${netInfo.netId}:static`;
        sigParts.push(key);
        segSpecs.push({
          key,
          p0,
          p1,
          lengthMm: Math.abs(c1 - c0),
          volts: netInfo.volts,
          currentAmps: 0,
          watts: 0,
          energized: true,
          fault: false,
          direction: 1,
        });
      }
    });

    const sig = sigParts.sort().join('|');
    if (sig !== lastTopoSig) {
      lastTopoSig = sig;
      disposeCopperFlowGroup(copperFlowGroup);
      flowEntries = segSpecs.map((seg) => {
        const curve = new THREE.LineCurve3(seg.p0, seg.p1);
        const geo = new THREE.TubeGeometry(curve, Math.max(4, Math.round(seg.lengthMm * 0.45)), 0.34, 6, false);
        const mat = createFlowCoreShaderMaterial({
          lengthMm: seg.lengthMm,
          opacityScale: 0.98,
          depthTest: false,
          stencilRef: 2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        configureXrayFlowMesh(mesh, 2);
        copperFlowGroup.add(mesh);
        return {
          key: seg.key,
          mat,
          phase: 0,
          lengthMm: seg.lengthMm,
        };
      });
    }

    for (let i = 0; i < flowEntries.length; i++) {
      const entry = flowEntries[i];
      const spec = segSpecs.find((s) => s.key === entry.key);
      if (!spec) continue;
      const speed =
        spec.currentAmps >= 0.00001
          ? voltsToFlowSpeed(spec.volts, spec.currentAmps)
          : 0;
      entry.phase = (entry.phase + speed * dt) % 620.0;
      applyFlowStateToShader(entry.mat, spec, entry.phase);
    }
  };

  g.userData.breadboardLayout = layout;
}

export function build(ctx) {
  buildBreadboardMesh('breadboard400', ctx);
}