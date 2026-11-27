import * as THREE from 'three';
import { buildCornerWallArc } from '../cutoutGeometry.js';

export function sampleRoundedRectPerimeter(width, depth, radius, cornerSegments = 10) {
  const halfW = width / 2;
  const halfD = depth / 2;
  const r = Math.max(0.5, Math.min(radius, halfW - 0.1, halfD - 0.1));
  const fw = halfW - r;
  const fd = halfD - r;
  const pts = [];

  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([fw + r * Math.sin(t), fd + r * Math.cos(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([fw + r * Math.cos(t), -fd - r * Math.sin(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([-fw - r * Math.sin(t), -fd - r * Math.cos(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([-fw - r * Math.cos(t), fd + r * Math.sin(t)]);
  }
  return pts;
}

export function buildRoundedProfileStack(
  tiers,
  { capBottom = false, capTop = false, cornerSegments = 10 } = {}
) {
  const outerRings = tiers.map((t) =>
    sampleRoundedRectPerimeter(t.outW, t.outD, t.rOut, cornerSegments)
  );
  const innerRings = tiers.map((t) =>
    sampleRoundedRectPerimeter(t.inW, t.inD, t.rIn, cornerSegments)
  );
  const n = outerRings[0].length;
  const m = tiers.length;

  const positions = [];
  const indices = [];
  const pushTri = (a, b, c) => indices.push(a, b, c);

  const outStart = positions.length / 3;
  for (let k = 0; k < m; k++) {
    const ring = outerRings[k];
    const y = tiers[k].y;
    for (let i = 0; i < n; i++) {
      positions.push(ring[i][0], y, ring[i][1]);
    }
  }
  for (let k = 0; k < m - 1; k++) {
    const row0 = outStart + k * n;
    const row1 = outStart + (k + 1) * n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(row0 + i, row0 + j, row1 + j);
      pushTri(row0 + i, row1 + j, row1 + i);
    }
  }

  const inStart = positions.length / 3;
  for (let k = 0; k < m; k++) {
    const ring = innerRings[k];
    const y = tiers[k].y;
    for (let i = 0; i < n; i++) {
      positions.push(ring[i][0], y, ring[i][1]);
    }
  }
  for (let k = 0; k < m - 1; k++) {
    const row0 = inStart + k * n;
    const row1 = inStart + (k + 1) * n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(row0 + i, row1 + j, row0 + j);
      pushTri(row0 + i, row1 + i, row1 + j);
    }
  }

  if (capBottom) {
    const botStart = positions.length / 3;
    const y = tiers[0].y;
    for (let i = 0; i < n; i++) positions.push(outerRings[0][i][0], y, outerRings[0][i][1]);
    for (let i = 0; i < n; i++) positions.push(innerRings[0][i][0], y, innerRings[0][i][1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(botStart + i, botStart + n + j, botStart + j);
      pushTri(botStart + i, botStart + n + i, botStart + n + j);
    }
  }

  if (capTop) {
    const topStart = positions.length / 3;
    const last = m - 1;
    const y = tiers[last].y;
    for (let i = 0; i < n; i++) positions.push(outerRings[last][i][0], y, outerRings[last][i][1]);
    for (let i = 0; i < n; i++) positions.push(innerRings[last][i][0], y, innerRings[last][i][1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(topStart + i, topStart + j, topStart + n + j);
      pushTri(topStart + i, topStart + n + j, topStart + n + i);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildRoundedWireEnvelope(tiers, cornerSegments = 10) {
  const vertices = [];
  const tierPts = tiers.map((tier) =>
    sampleRoundedRectPerimeter(tier.width, tier.depth, tier.radius, cornerSegments)
  );

  tiers.forEach((tier, tIdx) => {
    const pts = tierPts[tIdx];
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      vertices.push(pts[i][0], tier.y, pts[i][1]);
      vertices.push(pts[j][0], tier.y, pts[j][1]);
    }
  });

  const stride = cornerSegments + 1;
  const guideIndices = [
    0, stride - 1, stride, stride * 2 - 1,
    stride * 2, stride * 3 - 1, stride * 3, stride * 4 - 1,
  ];
  for (let tIdx = 0; tIdx < tiers.length - 1; tIdx++) {
    const p0 = tierPts[tIdx];
    const p1 = tierPts[tIdx + 1];
    const y0 = tiers[tIdx].y;
    const y1 = tiers[tIdx + 1].y;
    guideIndices.forEach((idx) => {
      vertices.push(p0[idx][0], y0, p0[idx][1]);
      vertices.push(p1[idx][0], y1, p1[idx][1]);
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

export function buildWallRingCorners(
  rIn,
  rOut,
  flatHalfW,
  flatHalfD,
  yMin,
  yMax,
  targetParent,
  addFn
) {
  const corners = [
    { cx: flatHalfW, cz: flatHalfD, a0: 0, a1: Math.PI * 0.5 },
    { cx: -flatHalfW, cz: flatHalfD, a0: Math.PI * 0.5, a1: Math.PI },
    { cx: -flatHalfW, cz: -flatHalfD, a0: Math.PI, a1: Math.PI * 1.5 },
    { cx: flatHalfW, cz: -flatHalfD, a0: Math.PI * 1.5, a1: Math.PI * 2 },
  ];
  corners.forEach((c) => {
    const geo = buildCornerWallArc({
      cx: c.cx,
      cz: c.cz,
      rIn,
      rOut,
      yMin,
      yMax,
      angleStart: c.a0,
      angleEnd: c.a1,
    });
    if (targetParent) addFn(geo, targetParent);
    else addFn(geo);
  });
}

export function buildLidCrownRib(rx, outD, lidSkirtH, lidH, wall, crownInset) {
  const halfD = outD / 2;
  const topY = lidH + wall;
  const shoulderH = topY - lidSkirtH;
  const arcSteps = 5;

  const shape = new THREE.Shape();
  for (let i = 0; i <= arcSteps; i++) {
    const a = (i / arcSteps) * (Math.PI * 0.5);
    const z = halfD - crownInset * (1 - Math.cos(a));
    const y = lidSkirtH + shoulderH * Math.sin(a);
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const a = (i / arcSteps) * (Math.PI * 0.5);
    const z = -(halfD - crownInset * (1 - Math.cos(a)));
    const y = lidSkirtH + shoulderH * Math.sin(a);
    shape.lineTo(z, y);
  }

  const backOutOff = 2.4;
  const topOutOff = 1.0;
  for (let i = 0; i <= arcSteps; i++) {
    const a = (i / arcSteps) * (Math.PI * 0.5);
    const z = -(halfD + backOutOff - (crownInset + backOutOff - 0.8) * (1 - Math.cos(a)));
    const y = lidSkirtH + (shoulderH + topOutOff) * Math.sin(a);
    shape.lineTo(z, y);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const a = (i / arcSteps) * (Math.PI * 0.5);
    const z = halfD + backOutOff - (crownInset + backOutOff - 0.8) * (1 - Math.cos(a));
    const y = lidSkirtH + (shoulderH + topOutOff) * Math.sin(a);
    shape.lineTo(z, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 4.4,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.25,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(rx - 2.2, 0, 0);
  return geo;
}

export function buildFrontTwistLatch(caseObj, lidShellGroup, outD, splitY) {
  const zFront = outD / 2;

  const latchPlateGeo = new THREE.BoxGeometry(58, 20, 6.0);
  caseObj._addShellMesh(latchPlateGeo, lidShellGroup, [0, -3.5, zFront + 3.0], 0, null, true);

  const guardGeo = new THREE.BoxGeometry(4.5, 21, 9.5);
  [-29, 29].forEach((gx) => {
    caseObj._addShellMesh(guardGeo.clone(), lidShellGroup, [gx, -3.5, zFront + 4.75], 0, null, true);
  });
  guardGeo.dispose();

  const collarGeo = new THREE.CylinderGeometry(13.5, 14.5, 7.5, 28, 1, true);
  collarGeo.rotateX(Math.PI / 2);
  caseObj._addShellMesh(collarGeo, lidShellGroup, [0, -4.5, zFront + 7.0], 0, null, true);

  const dialBaseGeo = new THREE.CylinderGeometry(11.8, 12.2, 5.2, 28);
  dialBaseGeo.rotateX(Math.PI / 2);
  const dialBase = new THREE.Mesh(dialBaseGeo, caseObj.gasketMaterial);
  dialBase.position.set(0, -4.5, zFront + 8.6);
  lidShellGroup.add(dialBase);
  caseObj.extraSolidMeshes.push(dialBase);

  const knobHubGeo = new THREE.CylinderGeometry(6.0, 6.4, 2.6, 20);
  knobHubGeo.rotateX(Math.PI / 2);
  const knobHub = new THREE.Mesh(knobHubGeo, caseObj.gasketMaterial);
  knobHub.position.set(0, -4.5, zFront + 11.8);
  lidShellGroup.add(knobHub);
  caseObj.extraSolidMeshes.push(knobHub);

  const twistBarGeo = new THREE.BoxGeometry(19, 3.8, 2.6);
  const twistBar = new THREE.Mesh(twistBarGeo, caseObj.gasketMaterial);
  twistBar.position.set(0, -4.5, zFront + 12.0);
  lidShellGroup.add(twistBar);
  caseObj.extraSolidMeshes.push(twistBar);

  const valvePinGeo = new THREE.CylinderGeometry(1.8, 1.8, 1.8, 14);
  valvePinGeo.rotateX(Math.PI / 2);
  const valvePin = new THREE.Mesh(valvePinGeo, caseObj.hardwareMaterial);
  valvePin.position.set(0, -4.5, zFront + 13.2);
  lidShellGroup.add(valvePin);
  caseObj.extraSolidMeshes.push(valvePin);

  const catchGeo = new THREE.BoxGeometry(28, 7, 3.8);
  caseObj._addShellMesh(catchGeo, caseObj.baseGroup, [0, splitY - 10.5, zFront + 1.9], 0, null, true);

  const padlockBossGeo = new THREE.BoxGeometry(9.5, 6.0, 4.2);
  caseObj._addShellMesh(padlockBossGeo, caseObj.baseGroup, [-18, splitY - 8.5, zFront + 2.1], 0, null, true);

  const wingGuardGeo = new THREE.BoxGeometry(34, 4.5, 4.5);
  [-50.5, 50.5].forEach((wx) => {
    caseObj._addShellMesh(wingGuardGeo.clone(), caseObj.baseGroup, [wx, splitY - 6.0, zFront + 4.5], 0, null, true);
  });
  wingGuardGeo.dispose();
}

export function buildDualFrontLatches(caseObj, lidShellGroup, outW, outD, splitY) {
  const zFront = outD / 2;
  const latchOffset = Math.max(36, outW * 0.28);

  const latchBodyGeo = new THREE.BoxGeometry(34, 22, 5.5);
  const latchClipGeo = new THREE.BoxGeometry(26, 7, 3.2);
  const guardRailGeo = new THREE.BoxGeometry(4.5, 22, 8.0);

  [-latchOffset, latchOffset].forEach((lx) => {
    const latchMesh = new THREE.Mesh(latchBodyGeo, caseObj.gasketMaterial);
    latchMesh.position.set(lx, -4.0, zFront + 3.2);
    lidShellGroup.add(latchMesh);
    caseObj.extraSolidMeshes.push(latchMesh);

    const clipMesh = new THREE.Mesh(latchClipGeo, caseObj.hardwareMaterial);
    clipMesh.position.set(lx, -12.5, zFront + 4.5);
    lidShellGroup.add(clipMesh);
    caseObj.extraSolidMeshes.push(clipMesh);

    [-19, 19].forEach((gx) => {
      caseObj._addShellMesh(
        guardRailGeo.clone(),
        caseObj.baseGroup,
        [lx + gx, splitY - 8.0, zFront + 3.8],
        0,
        null,
        true
      );
    });
  });

  // Molded front carry handle between dual latches
  const handlePostGeo = new THREE.BoxGeometry(8, 12, 10);
  const handleBarGeo = new THREE.BoxGeometry(Math.max(44, latchOffset * 0.8), 10, 8);
  [-24, 24].forEach((hx) => {
    const post = new THREE.Mesh(handlePostGeo, caseObj.gasketMaterial);
    post.position.set(hx, splitY - 12, zFront + 5.0);
    caseObj.baseGroup.add(post);
    caseObj.extraSolidMeshes.push(post);
  });
  const bar = new THREE.Mesh(handleBarGeo, caseObj.gasketMaterial);
  bar.position.set(0, splitY - 12, zFront + 11.5);
  caseObj.baseGroup.add(bar);
  caseObj.extraSolidMeshes.push(bar);

  latchBodyGeo.dispose();
  latchClipGeo.dispose();
  guardRailGeo.dispose();
  handlePostGeo.dispose();
  handleBarGeo.dispose();
}

export function buildSideCarryLoops(caseObj, outW, splitY) {
  const armGeo = new THREE.BoxGeometry(6.5, 9.5, 4.5);
  const barGeo = new THREE.BoxGeometry(4.0, 9.5, 44.0);
  [-1, 1].forEach((dir) => {
    const xBase = dir * (outW / 2 + 3.0);
    [-19.5, 19.5].forEach((zPos) => {
      caseObj._addShellMesh(
        armGeo.clone(),
        caseObj.baseGroup,
        [xBase + dir * 3.0, splitY - 7.0, zPos],
        0,
        null,
        true
      );
    });
    caseObj._addShellMesh(
      barGeo.clone(),
      caseObj.baseGroup,
      [xBase + dir * 6.2, splitY - 7.0, 0],
      0,
      null,
      true
    );
  });
  armGeo.dispose();
  barGeo.dispose();
}