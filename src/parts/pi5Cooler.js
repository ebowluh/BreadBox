// src/parts/pi5Cooler.js
import * as THREE from 'three';
import {
  createChamferedBoxGeometry,
  createGeoBucketStore,
  pushGeoToBucket,
  flushGeoBuckets,
  normalizeExtrudeUVs,
} from './helpers.js';
import {
  getSharedPartMaterials,
  createBrushedMetalMaps,
  createMicroGranularRoughnessMaps,
} from './materials/pbrTextures.js';

export const meta = {
  type: 'pi5_cooler',
  label: 'GeeekPi Low-Profile Plus Cooler',
  defaultName: 'Pi 5 Low-Profile Plus Cooler',
  defaultMount: 'base',
  dims: { w: 85.0, d: 56.0, h: 60.0, includeArmorBase: true, fanEnabled: true },
};

let cachedCoolerMats = null;

function getCoolerMaterials() {
  if (cachedCoolerMats) return cachedCoolerMats;

  const shared = getSharedPartMaterials();
  const markShared = (mat) => {
    mat.userData.shared = true;
    return mat;
  };

  const armorMaps = createBrushedMetalMaps({
    baseHex: '#1f2228',
    roughBase: 88,
    streakStrength: 18,
    repeatX: 2,
    repeatY: 2,
    shared: true,
  });

  const aluFinMaps = createBrushedMetalMaps({
    baseHex: '#dee5ed',
    roughBase: 62,
    streakStrength: 28,
    repeatX: 2,
    repeatY: 2,
    shared: true,
  });

  const copperMaps = createBrushedMetalMaps({
    baseHex: '#d57c47',
    roughBase: 48,
    streakStrength: 22,
    repeatX: 2,
    repeatY: 2,
    shared: true,
  });

  const brassMaps = createBrushedMetalMaps({
    baseHex: '#ddb048',
    roughBase: 58,
    streakStrength: 22,
    shared: true,
  });

  const fanPlasticMaps = createMicroGranularRoughnessMaps({
    roughMin: 132,
    roughMax: 172,
    normalStrength: 0.5,
    shared: true,
  });

  cachedCoolerMats = {
    ...shared,
    armorAnodized: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: armorMaps.map,
        roughnessMap: armorMaps.roughnessMap,
        normalMap: armorMaps.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        metalness: 0.72,
        roughness: 1.0,
      })
    ),
    aluBrushed: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: aluFinMaps.map,
        roughnessMap: aluFinMaps.roughnessMap,
        normalMap: aluFinMaps.normalMap,
        normalScale: new THREE.Vector2(0.36, 0.36),
        metalness: 0.9,
        roughness: 1.0,
      })
    ),
    copperBrushed: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: copperMaps.map,
        roughnessMap: copperMaps.roughnessMap,
        normalMap: copperMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        metalness: 0.92,
        roughness: 1.0,
      })
    ),
    brassBrushed: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: brassMaps.map,
        roughnessMap: brassMaps.roughnessMap,
        normalMap: brassMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        metalness: 0.91,
        roughness: 1.0,
      })
    ),
    fanMatte: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x16181d,
        roughnessMap: fanPlasticMaps.roughnessMap,
        normalMap: fanPlasticMaps.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        metalness: 0.04,
        roughness: 1.0,
      })
    ),
    bluePad: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xaad0fb,
        roughness: 0.85,
        metalness: 0.02,
      })
    ),
    pinkPad: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xf4a8c4,
        roughness: 0.86,
        metalness: 0.02,
      })
    ),
    screwDark: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x121418,
        metalness: 0.78,
        roughness: 0.3,
      })
    ),
  };

  return cachedCoolerMats;
}

function makeRoundedRectShape(w, d, r) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rr = Math.min(r, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rr, -hd);
  shape.lineTo(hw - rr, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + rr);
  shape.lineTo(hw, hd - rr);
  shape.quadraticCurveTo(hw, hd, hw - rr, hd);
  shape.lineTo(-hw + rr, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - rr);
  shape.lineTo(-hw, -hd + rr);
  shape.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
  return shape;
}

function buildNotchedThermalPadGeo(padW, padD, padH, notchW, notchD) {
  const hw = padW * 0.5;
  const hd = padD * 0.5;
  const nhd = notchD * 0.5;
  const shape = new THREE.Shape();

  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.lineTo(-hw, nhd);
  shape.lineTo(-hw + notchW, nhd);
  shape.lineTo(-hw + notchW, -nhd);
  shape.lineTo(-hw, -nhd);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: padH,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildKnurledGripGeo(radius, height, teeth = 28, grooveDepth = 0.16) {
  const shape = new THREE.Shape();
  const steps = teeth * 2;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius - grooveDepth;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const innerH = Math.max(0.2, height - 0.24);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.12, 0);
  normalizeExtrudeUVs(geo, 1 / (radius * 2));
  return geo;
}

function pushConstantWidthBracket(buckets, matKey, pts, width, height, yBottom, padRadius) {
  const cy = yBottom + height * 0.5;

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    const segGeo = new THREE.BoxGeometry(len, height, width);
    const angle = Math.atan2(-dz, dx);
    pushGeoToBucket(buckets, matKey, segGeo, (x0 + x1) * 0.5, cy, (z0 + z1) * 0.5, 0, angle, 0);
  }

  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i];
    const isEnd = i === 0 || i === pts.length - 1;
    const r = isEnd ? padRadius : width * 0.5;
    const cornerGeo = new THREE.CylinderGeometry(r, r, height, 20);
    pushGeoToBucket(buckets, matKey, cornerGeo, px, cy, pz);
  }
}

// Parallel-Transport Frame pipe builder (100% twist-free & outward-wound across 3D U-bends)
function buildParallelTransportPipeGeo(points, radius, radialSegs = 24) {
  const nPts = points.length;
  const tangents = new Array(nPts);
  for (let i = 0; i < nPts; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(nPts - 1, i + 1)];
    tangents[i] = new THREE.Vector3().subVectors(next, prev).normalize();
  }

  const normals = new Array(nPts);
  const binormals = new Array(nPts);

  let N0 = new THREE.Vector3(0, 1, 0);
  if (Math.abs(tangents[0].dot(N0)) > 0.9) N0 = new THREE.Vector3(0, 0, 1);
  N0.sub(tangents[0].clone().multiplyScalar(tangents[0].dot(N0))).normalize();
  normals[0] = N0;
  binormals[0] = new THREE.Vector3().crossVectors(tangents[0], N0).normalize();

  const q = new THREE.Quaternion();
  for (let i = 1; i < nPts; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.sub(tangents[i].clone().multiplyScalar(tangents[i].dot(n))).normalize();
    normals[i] = n;
    binormals[i] = new THREE.Vector3().crossVectors(tangents[i], n).normalize();
  }

  const cumLen = new Float32Array(nPts);
  for (let i = 1; i < nPts; i++) {
    cumLen[i] = cumLen[i - 1] + points[i].distanceTo(points[i - 1]);
  }
  const totalLen = cumLen[nPts - 1] || 1.0;
  const uvSpan = Math.max(1.0, totalLen / 32.0);

  const ringStride = radialSegs + 1;
  const positions = new Float32Array(nPts * ringStride * 3);
  const vertNormals = new Float32Array(nPts * ringStride * 3);
  const uvs = new Float32Array(nPts * ringStride * 2);
  const indices = [];

  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const N = normals[i];
    const B = binormals[i];
    const uCoord = (cumLen[i] / totalLen) * uvSpan;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      const nx = N.x * cosA + B.x * sinA;
      const ny = N.y * cosA + B.y * sinA;
      const nz = N.z * cosA + B.z * sinA;

      const idx = i * ringStride + j;
      positions[idx * 3] = p.x + nx * radius;
      positions[idx * 3 + 1] = p.y + ny * radius;
      positions[idx * 3 + 2] = p.z + nz * radius;

      vertNormals[idx * 3] = nx;
      vertNormals[idx * 3 + 1] = ny;
      vertNormals[idx * 3 + 2] = nz;

      uvs[idx * 2] = uCoord;
      uvs[idx * 2 + 1] = j / radialSegs;
    }
  }

  // Outward CCW winding: (d - a) x (b - a) = (+B) x (+T) = +N
  for (let i = 0; i < nPts - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(vertNormals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Smooth rounded-elbow path builder for continuous spring-steel fan clips
function buildRoundedPolyline(corners, filletR, segsPerCorner = 6) {
  const out = [corners[0].clone()];
  for (let i = 1; i < corners.length - 1; i++) {
    const prev = corners[i - 1];
    const curr = corners[i];
    const next = corners[i + 1];

    const vIn = new THREE.Vector3().subVectors(curr, prev);
    const vOut = new THREE.Vector3().subVectors(next, curr);
    const lenIn = vIn.length();
    const lenOut = vOut.length();
    if (lenIn < 0.05 || lenOut < 0.05) {
      out.push(curr.clone());
      continue;
    }

    const r = Math.min(filletR, lenIn * 0.42, lenOut * 0.42);
    const dIn = vIn.divideScalar(lenIn);
    const dOut = vOut.divideScalar(lenOut);

    const pStart = curr.clone().addScaledVector(dIn, -r);
    const pEnd = curr.clone().addScaledVector(dOut, r);

    for (let s = 0; s <= segsPerCorner; s++) {
      const t = s / segsPerCorner;
      const omt = 1 - t;
      const pt = new THREE.Vector3()
        .addScaledVector(pStart, omt * omt)
        .addScaledVector(curr, 2 * omt * t)
        .addScaledVector(pEnd, t * t);
      out.push(pt);
    }
  }
  out.push(corners[corners.length - 1].clone());
  return out;
}

// Thickens an open 2D polyline into a closed THREE.Shape of uniform perpendicular width
function buildWallStripShape(pts, thickness) {
  const n = pts.length;
  const halfT = thickness * 0.5;
  const left = new Array(n);
  const right = new Array(n);

  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;

    const nx = -ty;
    const ny = tx;
    let miter = 1.0;
    if (i > 0 && i < n - 1) {
      let ax = pts[i][0] - pPrev[0];
      let ay = pts[i][1] - pPrev[1];
      const aLen = Math.hypot(ax, ay) || 1;
      ax /= aLen;
      ay /= aLen;
      const segNx = -ay;
      const segNy = ax;
      const dot = nx * segNx + ny * segNy;
      if (dot > 0.45) miter = Math.min(1.45, 1.0 / dot);
    }

    left[i] = [pts[i][0] + nx * halfT * miter, pts[i][1] + ny * halfT * miter];
    right[i] = [pts[i][0] - nx * halfT * miter, pts[i][1] - ny * halfT * miter];
  }

  const shape = new THREE.Shape();
  shape.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) shape.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) shape.lineTo(right[i][0], right[i][1]);
  shape.closePath();
  return shape;
}

function buildFlangedFinCollarGeo(innerR, outerR, depth) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 1,
    curveSegments: 22,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function build({ dims, group: g, addPort }) {
  const includeArmorBase = dims.includeArmorBase !== false;
  const nominalH = includeArmorBase ? 60.0 : 54.0;
  const { w, d, h } = dims;
  const sx = w / 85.0;
  const sz = d / 56.0;
  const sy = h / nominalH;
  const rMinScale = Math.min(sx, sz);

  const toX = (mm) => -w * 0.5 + mm * sx;
  const toZ = (mm) => -d * 0.5 + mm * sz;

  const mats = getCoolerMaterials();
  const buckets = createGeoBucketStore();

  // Pi 5 M2.5 mounting hole coordinates
  const holes = [
    [toX(3.5), toZ(3.5)],
    [toX(61.5), toZ(3.5)],
    [toX(3.5), toZ(52.5)],
    [toX(61.5), toZ(52.5)],
  ];

  // Vertical stackup coordinates
  const pcbBottomY = (includeArmorBase ? 5.8 : 0.6) * sy;
  const pcbTopY = pcbBottomY + 1.5 * sy;

  // --- 1. OPTIONAL ARMOR BOTTOM CASE + 42x53x2MM NOTCHED BLUE THERMAL PAD ---
  if (includeArmorBase) {
    const plateH = 4.4 * sy;
    const plateShape = makeRoundedRectShape(w, d, Math.min(3.0, w * 0.05, d * 0.08));
    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: plateH - 0.3,
      bevelEnabled: true,
      bevelThickness: 0.15,
      bevelSize: 0.15,
      bevelSegments: 2,
      curveSegments: 14,
    });
    plateGeo.rotateX(-Math.PI / 2);
    plateGeo.translate(0, 0.15, 0);
    normalizeExtrudeUVs(plateGeo, 1 / w);
    pushGeoToBucket(buckets, 'armorAnodized', plateGeo, 0, 0, 0);

    const toothCountX = 24;
    for (let i = 0; i < toothCountX; i++) {
      const tx = -w * 0.46 + (i / (toothCountX - 1)) * (w * 0.92);
      pushGeoToBucket(buckets, 'armorAnodized', new THREE.BoxGeometry(1.7 * sx, 1.5 * sy, 1.2 * sz), tx, 0.75 * sy, d * 0.5 - 0.35 * sz);
      pushGeoToBucket(buckets, 'armorAnodized', new THREE.BoxGeometry(1.7 * sx, 1.5 * sy, 1.2 * sz), tx, 0.75 * sy, -d * 0.5 + 0.35 * sz);
    }

    holes.forEach(([hx, hz]) => {
      pushGeoToBucket(
        buckets,
        'armorAnodized',
        new THREE.CylinderGeometry(2.55 * rMinScale, 2.75 * rMinScale, 1.4 * sy, 16),
        hx,
        plateH + 0.7 * sy,
        hz
      );
      pushGeoToBucket(
        buckets,
        'screwDark',
        new THREE.CylinderGeometry(2.05 * rMinScale, 2.05 * rMinScale, 0.7 * sy, 16),
        hx,
        0.35 * sy,
        hz
      );
    });

    const bluePadGeo = buildNotchedThermalPadGeo(53.0 * sx, 42.0 * sz, 1.45 * sy, 10.5 * sx, 16.0 * sz);
    pushGeoToBucket(buckets, 'bluePad', bluePadGeo, toX(38.0), plateH, 0);
  }

  // --- 2. PINK THERMAL PADS ON SoC (17x17) & LPDDR4X RAM (15x12) ---
  const socX = toX(31.0);
  const socZ = toZ(31.8);
  const ramX = toX(32.5);
  const ramZ = toZ(17.6);

  const socPadH = 1.2 * sy;
  pushGeoToBucket(
    buckets,
    'pinkPad',
    createChamferedBoxGeometry(17.0 * sx, socPadH, 17.0 * sz, 0.08),
    socX,
    pcbTopY + 2.04 * sy + socPadH * 0.5,
    socZ
  );

  const ramPadH = 1.95 * sy;
  pushGeoToBucket(
    buckets,
    'pinkPad',
    createChamferedBoxGeometry(15.0 * sx, ramPadH, 12.0 * sz, 0.08),
    ramX,
    pcbTopY + 1.28 * sy + ramPadH * 0.5,
    ramZ
  );

  // --- 3. 4x BRASS PILLARS, CONSTANT-WIDTH STEEL BRACKETS A/B & KNURLED THUMB NUTS ---
  const pillarH = 6.8 * sy;
  const bracketY = pcbTopY + pillarH;
  const bracketH = 1.35 * sy;

  holes.forEach(([hx, hz]) => {
    pushGeoToBucket(
      buckets,
      'brassBrushed',
      new THREE.CylinderGeometry(2.55 * rMinScale, 2.65 * rMinScale, 0.55 * sy, 16),
      hx,
      pcbTopY + 0.275 * sy,
      hz
    );

    pushGeoToBucket(
      buckets,
      'brassBrushed',
      new THREE.CylinderGeometry(2.2 * rMinScale, 2.2 * rMinScale, pillarH, 6),
      hx,
      pcbTopY + pillarH * 0.5,
      hz
    );

    if (!includeArmorBase) {
      pushGeoToBucket(
        buckets,
        'brassBrushed',
        new THREE.CylinderGeometry(1.25 * rMinScale, 1.25 * rMinScale, 0.6 * sy, 12),
        hx,
        0.3 * sy,
        hz
      );
    }

    const nutBaseY = bracketY + bracketH;
    const knurlR = 2.48 * rMinScale;

    pushGeoToBucket(
      buckets,
      'brassBrushed',
      buildKnurledGripGeo(knurlR, 2.05 * sy, 28, 0.15 * rMinScale),
      hx,
      nutBaseY,
      hz
    );

    pushGeoToBucket(
      buckets,
      'brassBrushed',
      new THREE.CylinderGeometry(1.62 * rMinScale, 1.62 * rMinScale, 1.6 * sy, 18),
      hx,
      nutBaseY + 2.8 * sy,
      hz
    );

    pushGeoToBucket(
      buckets,
      'brassBrushed',
      buildKnurledGripGeo(knurlR, 2.25 * sy, 28, 0.15 * rMinScale),
      hx,
      nutBaseY + 3.55 * sy,
      hz
    );

    pushGeoToBucket(
      buckets,
      'darkCavity',
      new THREE.CylinderGeometry(0.88 * rMinScale, 0.88 * rMinScale, 0.45 * sy, 12),
      hx,
      nutBaseY + 5.65 * sy,
      hz
    );
  });

  const bracketAPts = [
    [toX(3.5), toZ(52.5)],
    [toX(3.5), toZ(41.0)],
    [toX(53.0), toZ(41.0)],
    [toX(53.0), toZ(52.5)],
    [toX(61.5), toZ(52.5)],
  ];
  pushConstantWidthBracket(
    buckets,
    'steelBrushed',
    bracketAPts,
    3.5 * rMinScale,
    bracketH,
    bracketY,
    2.8 * rMinScale
  );

  const bracketBPts = [
    [toX(3.5), toZ(3.5)],
    [toX(3.5), toZ(11.0)],
    [toX(60.7), toZ(11.0)],
    [toX(60.7), toZ(3.5)],
    [toX(61.5), toZ(3.5)],
  ];
  pushConstantWidthBracket(
    buckets,
    'steelBrushed',
    bracketBPts,
    3.5 * rMinScale,
    bracketH,
    bracketY,
    2.8 * rMinScale
  );

  // --- 4. MACHINED BRUSHED ALUMINUM COLDPLATE BLOCK + CLAMPING SCREWS ---
  const coldBottomY = pcbTopY + 3.25 * sy;
  const coldH = 6.8 * sy;
  const coldCenterX = toX(31.5);
  const coldCenterZ = toZ(25.5);
  const coldW = 24.5 * sx;
  const coldD = 25.0 * sz;

  pushGeoToBucket(
    buckets,
    'steelBrushed',
    createChamferedBoxGeometry(coldW, coldH, coldD, 0.24),
    coldCenterX,
    coldBottomY + coldH * 0.5,
    coldCenterZ
  );

  [toZ(41.0), toZ(11.0)].forEach((earZ) => {
    const bridgeZ = (coldCenterZ + earZ) * 0.5;
    const bridgeD = Math.abs(earZ - coldCenterZ) + 2.8 * sz;
    pushGeoToBucket(
      buckets,
      'steelBrushed',
      createChamferedBoxGeometry(12.0 * sx, 1.45 * sy, bridgeD, 0.12),
      coldCenterX,
      bracketY - 0.72 * sy,
      bridgeZ
    );
    pushGeoToBucket(
      buckets,
      'steelBrushed',
      new THREE.CylinderGeometry(1.55 * rMinScale, 1.55 * rMinScale, 0.75 * sy, 14),
      coldCenterX,
      bracketY + bracketH + 0.375 * sy,
      earZ
    );
    pushGeoToBucket(
      buckets,
      'darkCavity',
      new THREE.BoxGeometry(1.45 * rMinScale, 0.22 * sy, 0.42 * rMinScale),
      coldCenterX,
      bracketY + bracketH + 0.7 * sy,
      earZ
    );
  });

  // --- 5. BRUSHED ALUMINUM ZIPPER FIN STACK (50 x 48 x 20mm) ---
  const finBottomY = pcbTopY + 20.4 * sy;
  const finH = 20.0 * sy;
  const finCenterX = -10.0 * sx;
  const finCenterZ = 2.5 * sz;
  const finW = 50.0 * sx;
  const finD = 48.0 * sz;
  const finMidY = finBottomY + finH * 0.5;

  const finCount = 29;
  const finThick = 0.36 * sx;
  const finPitch = finW / (finCount - 1);

  for (let i = 0; i < finCount; i++) {
    const fx = finCenterX - finW * 0.5 + i * finPitch;
    const isEndPlate = i === 0 || i === finCount - 1;

    if (isEndPlate) {
      pushGeoToBucket(
        buckets,
        'aluBrushed',
        createChamferedBoxGeometry(0.95 * sx, finH, finD, 0.12),
        fx,
        finMidY,
        finCenterZ
      );
    } else {
      pushGeoToBucket(
        buckets,
        'aluBrushed',
        new THREE.BoxGeometry(finThick, finH, finD),
        fx,
        finMidY,
        finCenterZ
      );

      // Interlocking zipper-fin spacer tabs along front & back edges
      [-1, 1].forEach((szSide) => {
        [-0.33, 0.33].forEach((yFrac) => {
          pushGeoToBucket(
            buckets,
            'aluBrushed',
            new THREE.BoxGeometry(finPitch * 0.94, 2.0 * sy, 0.85 * sz),
            fx + finPitch * 0.45,
            finMidY + yFrac * finH,
            finCenterZ + szSide * (finD * 0.5 - 0.28 * sz)
          );
        });
      });
    }
  }

  // Folded top/bottom end-plate stiffening flanges
  [-1, 1].forEach((yDir) => {
    pushGeoToBucket(
      buckets,
      'aluBrushed',
      new THREE.BoxGeometry(2.2 * sx, 0.68 * sy, finD),
      finCenterX + finW * 0.5 - 1.0 * sx,
      finMidY + yDir * (finH * 0.5 - 0.34 * sy),
      finCenterZ
    );
    pushGeoToBucket(
      buckets,
      'aluBrushed',
      new THREE.BoxGeometry(2.0 * sx, 0.68 * sy, finD),
      finCenterX - finW * 0.5 + 0.95 * sx,
      finMidY + yDir * (finH * 0.5 - 0.34 * sy),
      finCenterZ
    );
  });

  // --- 6. 4x 5MM COPPER HEATPIPES (C1 SMOOTH SINGLE-TUBE U-BEND + OUTWARD-WOUND GEOMETRY) ---
  const coldZOffsets = [-10.0, -4.8, 0.4, 5.6].map((v) => v * sz);
  const finZOffsets = [-14.0, -3.0, 8.0, 19.0].map((v) => v * sz);
  const pipeR = 2.45 * Math.min(sx, sy, sz);
  const pipeLowY = coldBottomY + 1.9 * sy;

  const coldStartX = coldCenterX + coldW * 0.5 + 2.8 * sx;
  const coldExitX = coldCenterX - coldW * 0.5 - 0.4 * sx;
  const finEntryX = finCenterX - finW * 0.5 - 0.4 * sx;
  const finTipX = finCenterX + finW * 0.5 + 2.8 * sx;

  for (let idx = 0; idx < 4; idx++) {
    const cz = coldZOffsets[idx];
    const fz = finZOffsets[idx];
    const apexX = (-39.6 - (idx === 1 || idx === 2 ? 0.6 : 0)) * sx;
    const midY = (pipeLowY + finMidY) * 0.5;
    const ry = (finMidY - pipeLowY) * 0.5;

    const pipePts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pipePts.push(new THREE.Vector3(THREE.MathUtils.lerp(coldStartX, coldExitX, t), pipeLowY, cz));
    }

    const bendSteps = 40;
    for (let k = 1; k <= bendSteps; k++) {
      const u = k / bendSteps;
      const theta = -Math.PI * 0.5 + u * Math.PI;
      const py = midY + ry * Math.sin(theta);

      let px;
      if (u <= 0.5) {
        const s = u * 2.0;
        px = THREE.MathUtils.lerp(coldExitX, apexX, Math.sin(s * Math.PI * 0.5));
      } else {
        const s = (u - 0.5) * 2.0;
        px = THREE.MathUtils.lerp(apexX, finEntryX, 1.0 - Math.cos(s * Math.PI * 0.5));
      }

      const zEase = 0.5 - 0.5 * Math.cos(u * Math.PI);
      const pz = THREE.MathUtils.lerp(cz, fz, zEase);
      pipePts.push(new THREE.Vector3(px, py, pz));
    }

    for (let k = 1; k <= 14; k++) {
      const t = k / 14;
      pipePts.push(new THREE.Vector3(THREE.MathUtils.lerp(finEntryX, finTipX, t), finMidY, fz));
    }

    pushGeoToBucket(buckets, 'copperBrushed', buildParallelTransportPipeGeo(pipePts, pipeR, 24));

    const noseLen = 1.75 * sx;
    const tipR = pipeR * 0.52;
    const noseCone = new THREE.CylinderGeometry(tipR, pipeR, noseLen, 24);
    noseCone.rotateZ(-Math.PI / 2);
    pushGeoToBucket(buckets, 'copperBrushed', noseCone, finTipX + noseLen * 0.5, finMidY, fz);

    pushGeoToBucket(
      buckets,
      'copperBrushed',
      new THREE.SphereGeometry(tipR, 16, 12),
      finTipX + noseLen,
      finMidY,
      fz
    );

    const collarGeo = buildFlangedFinCollarGeo(pipeR * 0.99, pipeR * 1.24, 1.0 * sx);
    pushGeoToBucket(
      buckets,
      'aluBrushed',
      collarGeo,
      finCenterX + finW * 0.5 + 0.35 * sx,
      finMidY,
      fz
    );

    const backCollarGeo = buildFlangedFinCollarGeo(pipeR * 0.99, pipeR * 1.2, 0.7 * sx);
    pushGeoToBucket(
      buckets,
      'aluBrushed',
      backCollarGeo,
      finCenterX - finW * 0.5 - 1.0 * sx,
      finMidY,
      fz
    );

    pushGeoToBucket(
      buckets,
      'darkCavity',
      new THREE.BoxGeometry(0.45 * sx, 0.75 * sy, 3.0 * sz),
      finCenterX + finW * 0.5 + 0.38 * sx,
      finMidY + pipeR * 1.38,
      fz
    );
    pushGeoToBucket(
      buckets,
      'aluBrushed',
      new THREE.BoxGeometry(0.75 * sx, 0.38 * sy, 1.7 * sz),
      finCenterX + finW * 0.5 + 0.55 * sx,
      finMidY + pipeR * 1.22,
      fz
    );

    const tailLen = 1.45 * sx;
    const tailTipR = pipeR * 0.54;
    const tailCone = new THREE.CylinderGeometry(tailTipR, pipeR, tailLen, 20);
    tailCone.rotateZ(-Math.PI / 2);
    pushGeoToBucket(buckets, 'copperBrushed', tailCone, coldStartX + tailLen * 0.5, pipeLowY, cz);
    pushGeoToBucket(
      buckets,
      'copperBrushed',
      new THREE.SphereGeometry(tailTipR, 14, 10),
      coldStartX + tailLen,
      pipeLowY,
      cz
    );
  }

  // --- 7. 50x50x11MM PWM FAN (BOTTOM RIM + CIRCULAR SHROUD + ROUNDED-SQUARE WALL + WIRE BAY) ---
  const fanBottomY = finBottomY + finH;
  const fanH = 11.0 * sy;
  const fanTopY = fanBottomY + fanH;
  const fanMidY = fanBottomY + fanH * 0.5;
  const fanSize = 49.6 * rMinScale;
  const fanHalf = fanSize * 0.5;
  const fanBoreR = 20.8 * rMinScale;
  const fanRingOuterR = 22.8 * rMinScale;
  const cornerHoleOff = 20.0 * rMinScale;
  const cornerHoleR = 1.85 * rMinScale;
  const cornerTubeOuterR = 3.15 * rMinScale;

  // 7a. Slim bottom flange panel (seals bottom corners onto fin stack while keeping top open)
  const botFlangeH = 1.65 * sy;
  const botFlangeShape = makeRoundedRectShape(fanSize, fanSize, 3.8 * rMinScale);
  const botBoreHole = new THREE.Path();
  botBoreHole.absarc(0, 0, fanBoreR, 0, Math.PI * 2, true);
  botFlangeShape.holes.push(botBoreHole);

  const cornerSigns = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  cornerSigns.forEach(([sxSign, szSign]) => {
    const cHole = new THREE.Path();
    cHole.absarc(sxSign * cornerHoleOff, szSign * cornerHoleOff, cornerHoleR, 0, Math.PI * 2, true);
    botFlangeShape.holes.push(cHole);
  });

  const botFlangeGeo = new THREE.ExtrudeGeometry(botFlangeShape, {
    depth: botFlangeH - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 32,
  });
  botFlangeGeo.rotateX(-Math.PI / 2);
  botFlangeGeo.translate(0, 0.08, 0);
  normalizeExtrudeUVs(botFlangeGeo, 1 / fanSize);
  pushGeoToBucket(buckets, 'fanMatte', botFlangeGeo, finCenterX, fanBottomY, finCenterZ);

  // 7b. Full-height inner circular ring around fan blades (no flat top plate!)
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, fanRingOuterR, 0, Math.PI * 2, false);
  const ringHole = new THREE.Path();
  ringHole.absarc(0, 0, fanBoreR, 0, Math.PI * 2, true);
  ringShape.holes.push(ringHole);

  const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: fanH - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 40,
  });
  ringGeo.rotateX(-Math.PI / 2);
  ringGeo.translate(0, 0.1, 0);
  normalizeExtrudeUVs(ringGeo, 1 / fanSize);
  pushGeoToBucket(buckets, 'fanMatte', ringGeo, finCenterX, fanBottomY, finCenterZ);

  // 7c. Full-height outer rounded-square wall curving smoothly inward on the +X / -Z wire-exit half
  const wallT = 1.75 * rMinScale;
  const wallMid = fanHalf - wallT * 0.5;
  const wallCornerR = 3.2 * rMinScale;
  const ringBlendR = fanRingOuterR - wallT * 0.4;
  const wallPts = [];

  const blendStartAng = (21 * Math.PI) / 180;
  const p0 = [ringBlendR * Math.cos(blendStartAng), ringBlendR * Math.sin(blendStartAng)];
  const p1 = [p0[0] + Math.sin(blendStartAng) * 4.4 * rMinScale, p0[1] - Math.cos(blendStartAng) * 4.4 * rMinScale];
  const p2 = [wallMid, 0.2 * rMinScale];
  const p3 = [wallMid, -4.6 * rMinScale];
  const blendSegs = 12;
  for (let i = 0; i <= blendSegs; i++) {
    const t = i / blendSegs;
    const omt = 1 - t;
    const bx = omt * omt * omt * p0[0] + 3 * omt * omt * t * p1[0] + 3 * omt * t * t * p2[0] + t * t * t * p3[0];
    const by = omt * omt * omt * p0[1] + 3 * omt * omt * t * p1[1] + 3 * omt * t * t * p2[1] + t * t * t * p3[1];
    wallPts.push([bx, by]);
  }

  const pushArc = (cx, cy, r, aStart, aEnd, segs = 8) => {
    for (let i = 1; i <= segs; i++) {
      const a = aStart + (aEnd - aStart) * (i / segs);
      wallPts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };

  const cOff = wallMid - wallCornerR;
  pushArc(cOff, -cOff, wallCornerR, 0, -Math.PI * 0.5, 8);
  pushArc(-cOff, -cOff, wallCornerR, -Math.PI * 0.5, -Math.PI, 8);
  pushArc(-cOff, cOff, wallCornerR, -Math.PI, -Math.PI * 1.5, 8);
  pushArc(cOff, cOff, wallCornerR, Math.PI * 0.5, 0, 8);

  wallPts.push([wallMid, cornerHoleOff - 1.2 * rMinScale]);
  wallPts.push([cornerHoleOff + 1.4 * rMinScale, cornerHoleOff - 2.3 * rMinScale]);

  const outerWallShape = buildWallStripShape(wallPts, wallT);
  const outerWallGeo = new THREE.ExtrudeGeometry(outerWallShape, {
    depth: fanH - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 12,
  });
  outerWallGeo.rotateX(-Math.PI / 2);
  outerWallGeo.translate(0, 0.1, 0);
  normalizeExtrudeUVs(outerWallGeo, 1 / fanSize);
  pushGeoToBucket(buckets, 'fanMatte', outerWallGeo, finCenterX, fanBottomY, finCenterZ);

  // 7d. 4 full-height cylindrical corner mounting tubes + slim structural ribs (open top pockets)
  const tubeShape = new THREE.Shape();
  tubeShape.absarc(0, 0, cornerTubeOuterR, 0, Math.PI * 2, false);
  const tubeInner = new THREE.Path();
  tubeInner.absarc(0, 0, cornerHoleR, 0, Math.PI * 2, true);
  tubeShape.holes.push(tubeInner);
  const tubeGeo = new THREE.ExtrudeGeometry(tubeShape, {
    depth: fanH - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 1,
    curveSegments: 20,
  });
  tubeGeo.rotateX(-Math.PI / 2);
  tubeGeo.translate(0, 0.1, 0);
  normalizeExtrudeUVs(tubeGeo, 1 / fanSize);

  const ribH = fanH - botFlangeH - 0.3 * sy;
  const ribMidY = fanBottomY + botFlangeH + ribH * 0.5;

  cornerSigns.forEach(([sxSign, szSign]) => {
    const cx = finCenterX + sxSign * cornerHoleOff;
    const cz = finCenterZ + szSign * cornerHoleOff;
    pushGeoToBucket(buckets, 'fanMatte', tubeGeo.clone(), cx, fanBottomY, cz);

    const distCorner = Math.hypot(cornerHoleOff, cornerHoleOff);
    const bridgeSpan = distCorner - fanRingOuterR - cornerTubeOuterR + 1.8 * rMinScale;
    const midDist = (fanRingOuterR + distCorner - cornerTubeOuterR) * 0.5;
    const dirX = sxSign * Math.SQRT1_2;
    const dirZ = szSign * Math.SQRT1_2;
    const bridgeAng = Math.atan2(-dirZ, dirX);

    pushGeoToBucket(
      buckets,
      'fanMatte',
      new THREE.BoxGeometry(Math.max(1.2, bridgeSpan), ribH, 1.9 * rMinScale),
      finCenterX + dirX * midDist,
      ribMidY,
      finCenterZ + dirZ * midDist,
      0,
      bridgeAng,
      0
    );

    const linkZGap = Math.max(0.8, fanHalf - cornerHoleOff - cornerTubeOuterR + 0.9 * rMinScale);
    pushGeoToBucket(
      buckets,
      'fanMatte',
      new THREE.BoxGeometry(1.9 * rMinScale, ribH, linkZGap),
      cx,
      ribMidY,
      finCenterZ + szSign * (fanHalf - wallT * 0.5 - linkZGap * 0.35)
    );

    if (!(sxSign > 0 && szSign < 0)) {
      pushGeoToBucket(
        buckets,
        'fanMatte',
        new THREE.BoxGeometry(linkZGap, ribH, 1.9 * rMinScale),
        finCenterX + sxSign * (fanHalf - wallT * 0.5 - linkZGap * 0.35),
        ribMidY,
        cz
      );
    }
  });
  tubeGeo.dispose();

  // Molded wire-exit collar cleanly above the bottom flange inside the +X / -Z inlet bay
  const wireExitAngle = -0.49; // ~ -28 deg (+X, -Z quadrant)
  const wireExitX = finCenterX + (fanRingOuterR + 0.1 * rMinScale) * Math.cos(wireExitAngle);
  const wireExitY = fanBottomY + botFlangeH + 1.45 * sy;
  const wireExitZ = finCenterZ + (fanRingOuterR + 0.1 * rMinScale) * Math.sin(wireExitAngle);
  pushGeoToBucket(
    buckets,
    'darkCavity',
    new THREE.BoxGeometry(2.6 * rMinScale, 2.3 * sy, 4.4 * rMinScale),
    wireExitX - 0.55 * sx,
    wireExitY,
    wireExitZ,
    0,
    -wireExitAngle,
    0
  );

  // 7e. 4 thin rear stator struts ONLY (no solid disc covering fins)
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
    pushGeoToBucket(
      buckets,
      'fanMatte',
      new THREE.BoxGeometry(fanBoreR * 1.98, 0.9 * sy, 1.35 * rMinScale),
      finCenterX,
      fanBottomY + 0.85 * sy,
      finCenterZ,
      0,
      ang,
      0
    );
  }

  // Central stator hub underneath impeller (r = 9.5mm)
  const hubR = 9.5 * rMinScale;
  pushGeoToBucket(
    buckets,
    'fanMatte',
    new THREE.CylinderGeometry(hubR * 0.88, hubR * 0.92, 1.4 * sy, 24),
    finCenterX,
    fanBottomY + 1.0 * sy,
    finCenterZ
  );

  // Rotating Impeller Group (chamfered hub cap + 7 swept blades)
  const impellerGrp = new THREE.Group();
  impellerGrp.position.set(finCenterX, fanMidY + 0.55 * sy, finCenterZ);
  impellerGrp.rotation.y = Number(dims._fanAngle) || 0;

  const hubCap = new THREE.Mesh(
    new THREE.CylinderGeometry(hubR * 0.95, hubR * 1.02, fanH * 0.54, 28),
    mats.fanMatte
  );
  impellerGrp.add(hubCap);

  const hubBevel = new THREE.Mesh(
    new THREE.CylinderGeometry(hubR * 0.86, hubR * 0.95, 0.5 * sy, 28),
    mats.fanMatte
  );
  hubBevel.position.y = fanH * 0.27 + 0.22 * sy;
  impellerGrp.add(hubBevel);

  const hubGrooveGeo = new THREE.RingGeometry(hubR * 0.72, hubR * 0.78, 28);
  hubGrooveGeo.rotateX(-Math.PI / 2);
  const hubGroove = new THREE.Mesh(hubGrooveGeo, mats.darkCavity);
  hubGroove.position.y = fanH * 0.27 + 0.48 * sy;
  impellerGrp.add(hubGroove);

  const bladeSpan = fanBoreR - hubR - 0.5 * rMinScale;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(bladeSpan * 0.55, 2.8 * rMinScale, bladeSpan, 1.2 * rMinScale);
  bladeShape.lineTo(bladeSpan - 0.4 * rMinScale, -5.6 * rMinScale);
  bladeShape.quadraticCurveTo(bladeSpan * 0.42, -4.3 * rMinScale, 0, -3.5 * rMinScale);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.85 * sy,
    bevelEnabled: false,
    curveSegments: 12,
  });
  bladeGeo.rotateX(Math.PI / 2);

  for (let b = 0; b < 7; b++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (b / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, mats.fanMatte);
    blade.position.set(hubR - 0.8 * rMinScale, 0.45 * sy, 1.7 * rMinScale);
    blade.rotation.x = 0.46;
    pivot.add(blade);
    impellerGrp.add(pivot);
  }
  g.add(impellerGrp);
  g.userData.coolerImpeller = impellerGrp;

  // 7f. 2x Continuous Rounded-Elbow Spring-Steel Wire Clips hooking into corner tubes & under bottom fin
  const clipR = 0.42 * rMinScale;
  [-1, 1].forEach((zSide) => {
    const zInHole = finCenterZ + zSide * cornerHoleOff;
    const zOuter = finCenterZ + zSide * (fanHalf + 0.65 * sz);
    const zUnderFin = finCenterZ + zSide * (finD * 0.5 - 2.4 * sz);
    const topHoleY = fanTopY - 1.5 * sy;
    const topLipY = fanTopY + 0.32 * sy;
    const botHookY = finBottomY - 0.38 * sy;

    [-1, 1].forEach((xSide) => {
      const cx = finCenterX + xSide * cornerHoleOff;
      const xInward = cx - xSide * 2.4 * sx;

      const corners = [
        new THREE.Vector3(cx, topHoleY, zInHole),
        new THREE.Vector3(cx, topLipY, zInHole),
        new THREE.Vector3(cx, topLipY, zOuter),
        new THREE.Vector3(cx, botHookY, zOuter),
        new THREE.Vector3(cx, botHookY, zUnderFin),
        new THREE.Vector3(xInward, botHookY, zUnderFin),
      ];
      const clipPts = buildRoundedPolyline(corners, 0.85 * rMinScale, 6);
      pushGeoToBucket(buckets, 'steelBrushed', buildParallelTransportPipeGeo(clipPts, clipR, 10));
    });
  });

  // --- 8. FLUSH ALL BATCHED BUCKETS ---
  flushGeoBuckets(g, buckets, mats);

  // --- 9. CAPTIVE 4-WIRE PWM FAN EXIT PORT (ABOVE BOTTOM RIM, ARCHING OVER FIN EDGE) ---
  addPort(
    'fan_pwm',
    '4-Pin PWM Fan Lead',
    0xfacc15,
    [wireExitX + 0.45 * sx, wireExitY, wireExitZ],
    [0.93, 0.14, -0.34],
    {
      kind: 'pwm',
      noIdleSphere: true,
      sphereRadius: 1.25,
      pinMeta: { solderedLead: true },
    }
  );
}