import * as THREE from 'three';
import { createChamferedBoxGeometry, normalizeExtrudeUVs, pushGeoToBucket } from './helpers.js';
import { getEffectivePinColor, createPinMaterial, isColoredPinsEnabled } from './pinColors.js';
import { createLaserDecalTexture } from './materials/pbrTextures.js';

function makeRoundedRectShape(w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rr = Math.min(r, hw * 0.92, hh * 0.92);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function makeRoundedRectPath(w, h, r, cx = 0, cy = 0) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rr = Math.min(r, hw * 0.92, hh * 0.92);
  const q = new THREE.Path();
  q.moveTo(cx - hw + rr, cy - hh);
  q.quadraticCurveTo(cx - hw, cy - hh, cx - hw, cy - hh + rr);
  q.lineTo(cx - hw, cy + hh - rr);
  q.quadraticCurveTo(cx - hw, cy + hh, cx - hw + rr, cy + hh);
  q.lineTo(cx + hw - rr, cy + hh);
  q.quadraticCurveTo(cx + hw, cy + hh, cx + hw, cy + hh - rr);
  q.lineTo(cx + hw, cy - hh + rr);
  q.quadraticCurveTo(cx + hw, cy - hh, cx + hw - rr, cy - hh);
  q.closePath();
  return q;
}

function makeMicroHdmiOuterShape(w, h) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const inset = w * 0.14;
  const s = new THREE.Shape();
  s.moveTo(-hw + 0.35, hh);
  s.lineTo(hw - 0.35, hh);
  s.quadraticCurveTo(hw, hh, hw, hh - 0.35);
  s.lineTo(hw, 0.05);
  s.lineTo(hw - inset, -hh + 0.25);
  s.quadraticCurveTo(hw - inset, -hh, hw - inset - 0.3, -hh);
  s.lineTo(-hw + inset + 0.3, -hh);
  s.quadraticCurveTo(-hw + inset, -hh, -hw + inset, -hh + 0.25);
  s.lineTo(-hw, 0.05);
  s.lineTo(-hw, hh - 0.35);
  s.quadraticCurveTo(-hw, hh, -hw + 0.35, hh);
  return s;
}

function makeMicroHdmiInnerHole(w, h) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const inset = w * 0.14;
  const p = new THREE.Path();
  p.moveTo(-hw + 0.25, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - 0.25);
  p.lineTo(-hw, 0.05);
  p.lineTo(-hw + inset, -hh + 0.2);
  p.quadraticCurveTo(-hw + inset, -hh, -hw + inset + 0.25, -hh);
  p.lineTo(hw - inset - 0.25, -hh);
  p.quadraticCurveTo(hw - inset, -hh, hw - inset, -hh + 0.2);
  p.lineTo(hw, 0.05);
  p.lineTo(hw, hh - 0.25);
  p.quadraticCurveTo(hw, hh, hw - 0.25, hh);
  p.closePath();
  return p;
}

export function addHollowUsbC(buckets, { x, y, z, w = 8.95, h = 3.2, d = 7.4 }) {
  const wallT = 0.28;
  const cy = y + h * 0.5;

  const outer = makeRoundedRectShape(w, h, h * 0.48);
  outer.holes.push(makeRoundedRectPath(w - wallT * 2, h - wallT * 2, (h - wallT * 2) * 0.46));
  const shroud = new THREE.ExtrudeGeometry(outer, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 12,
  });
  shroud.translate(0, 0, -d * 0.5);
  normalizeExtrudeUVs(shroud, 0.09);
  shroud.computeVertexNormals();
  pushGeoToBucket(buckets, 'steelBrushed', shroud, x, cy, z);

  // Recessed metallic rear plug seated cleanly INSIDE shroud back (nothing pokes out back!)
  const backShape = makeRoundedRectShape(w - wallT * 1.1, h - wallT * 1.1, (h - wallT * 1.1) * 0.46);
  const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: 0.35, bevelEnabled: false, curveSegments: 10 });
  normalizeExtrudeUVs(backGeo, 0.09);
  pushGeoToBucket(buckets, 'steelInner', backGeo, x, cy, z - d * 0.5 + 0.02);

  const darkBack = new THREE.BoxGeometry(w - wallT * 2.2, h - wallT * 2.2, 0.35);
  pushGeoToBucket(buckets, 'darkCavity', darkBack, x, cy, z - d * 0.4);

  const tongue = createChamferedBoxGeometry(w * 0.72, 0.68, d * 0.66, 0.08);
  pushGeoToBucket(buckets, 'pbtBlack', tongue, x, cy, z + 0.45);

  for (let i = -5; i <= 5; i++) {
    const px = x + i * 0.52;
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.24, 0.08, d * 0.45), px, cy + 0.35, z + 0.68);
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.24, 0.08, d * 0.45), px, cy - 0.35, z + 0.68);
  }

  [-1.95, 1.95].forEach((tx) => {
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(1.4, 0.04, 0.16), x + tx, y + h + 0.08, z + 0.9);
    pushGeoToBucket(buckets, 'steelInner', new THREE.BoxGeometry(1.25, 0.05, 1.5), x + tx, y + h + 0.085, z + 0.1);
  });

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.42, 0.9, 1.2), x + side * (w * 0.5 + 0.09), y + 0.25, z - 1.4);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.42, 0.9, 1.2), x + side * (w * 0.5 + 0.09), y + 0.25, z + 1.4);
  });
}

export function addHollowMicroHdmi(buckets, { x, y, z, w = 6.6, h = 2.9, d = 7.2 }) {
  const wallT = 0.26;
  const cy = y + h * 0.5;

  const outer = makeMicroHdmiOuterShape(w, h);
  outer.holes.push(makeMicroHdmiInnerHole(w - wallT * 2, h - wallT * 2));
  const shroud = new THREE.ExtrudeGeometry(outer, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  shroud.translate(0, 0, -d * 0.5);
  normalizeExtrudeUVs(shroud, 0.11);
  shroud.computeVertexNormals();
  pushGeoToBucket(buckets, 'steelBrushed', shroud, x, cy, z);

  // Recessed rear cap cleanly inside the shroud (zero protrusion out rear)
  const rear = new THREE.ExtrudeGeometry(makeMicroHdmiOuterShape(w - wallT * 1.1, h - wallT * 1.1), {
    depth: 0.35,
    bevelEnabled: false,
    curveSegments: 6,
  });
  normalizeExtrudeUVs(rear, 0.11);
  pushGeoToBucket(buckets, 'steelInner', rear, x, cy, z - d * 0.5 + 0.02);

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(w - 0.9, h - 0.9, 0.35), x, cy, z - d * 0.4);

  const tongue = createChamferedBoxGeometry(w * 0.68, 0.6, d * 0.66, 0.07);
  pushGeoToBucket(buckets, 'pbtBlack', tongue, x, cy + 0.08, z + 0.42);

  for (let i = -4; i <= 4; i++) {
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.22, 0.08, d * 0.44), x + i * 0.46, cy + 0.39, z + 0.6);
  }

  [-1.4, 1.4].forEach((tx) => {
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(1.1, 0.04, 0.14), x + tx, y + h + 0.08, z + 0.8);
    pushGeoToBucket(buckets, 'steelInner', new THREE.BoxGeometry(0.95, 0.05, 1.3), x + tx, y + h + 0.085, z + 0.1);
  });

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.4, 0.85, 1.2), x + side * (w * 0.5 + 0.08), y + 0.22, z - 0.8);
  });
}

export function addHollowUsbAStack(
  buckets,
  parentGroup,
  { x, y, z, w = 17.0, h = 15.3, d = 13.5, isUsb3 = false, topLabel = null }
) {
  const wallT = 0.28;
  const frontX = x + w * 0.5;
  const cy = y + h * 0.5;
  const bezelDepth = 4.8;
  const bevelS = 0.1;

  const outer = makeRoundedRectShape(d, h, 0.55);
  const slotW = d - wallT * 2.4;
  const slotH = (h - wallT * 3.4) * 0.5;
  const slotOffY = slotH * 0.5 + wallT * 0.55;
  outer.holes.push(makeRoundedRectPath(slotW, slotH, 0.25, 0, slotOffY));
  outer.holes.push(makeRoundedRectPath(slotW, slotH, 0.25, 0, -slotOffY));

  const frontShroud = new THREE.ExtrudeGeometry(outer, {
    depth: bezelDepth,
    bevelEnabled: true,
    bevelThickness: bevelS,
    bevelSize: bevelS,
    bevelSegments: 2,
    curveSegments: 8,
  });
  frontShroud.rotateY(Math.PI / 2);
  normalizeExtrudeUVs(frontShroud, 0.07, true);
  frontShroud.computeVertexNormals();
  pushGeoToBucket(buckets, 'steelBrushed', frontShroud, frontX - bezelDepth, cy, z);

  const rearW = w - bezelDepth - bevelS;
  const rearBody = createChamferedBoxGeometry(rearW, h + bevelS * 2, d + bevelS * 2, 0.18);
  pushGeoToBucket(buckets, 'steelBrushed', rearBody, frontX - bezelDepth - bevelS - rearW * 0.5, cy, z);

  pushGeoToBucket(
    buckets,
    'darkCavity',
    new THREE.BoxGeometry(0.45, h - wallT * 2.4, d - wallT * 2.4),
    frontX - bezelDepth + 0.25,
    cy,
    z
  );

  const topFaceY = y + h + bevelS;
  [-3.1, 3.1].forEach((dz) => {
    const fx = frontX - 2.3;
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(2.8, 0.04, 0.24), fx, topFaceY + 0.02, z + dz - 0.95);
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(2.8, 0.04, 0.24), fx, topFaceY + 0.02, z + dz + 0.95);
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.24, 0.04, 2.14), fx + 1.28, topFaceY + 0.02, z + dz);
    pushGeoToBucket(buckets, 'steelInner', new THREE.BoxGeometry(2.3, 0.06, 1.5), fx - 0.1, topFaceY + 0.03, z + dz, 0, 0, -0.05);
  });

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.4, 1.0, 0.45), x + 0.5, y - 0.1, z + side * (d * 0.5 + 0.08));
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.4, 1.0, 0.45), x - 4.8, y - 0.1, z + side * (d * 0.5 + 0.08));
  });

  const tongueMatKey = isUsb3 ? 'usb3Blue' : 'usb2Black';
  [-slotOffY, slotOffY].forEach((sy) => {
    const ty = cy + sy + 0.85;
    const tongue = createChamferedBoxGeometry(4.2, 1.4, d * 0.78, 0.12);
    pushGeoToBucket(buckets, tongueMatKey, tongue, frontX - 1.95, ty, z);

    for (let p = -1.5; p <= 1.5; p += 1) {
      pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(3.4, 0.2, 0.78), frontX - 1.85, ty - 0.7, z + p * 2.15);
    }
    if (isUsb3) {
      for (let p = -2; p <= 2; p += 1) {
        pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(1.0, 0.18, 0.52), frontX - 0.55, ty - 0.72, z + p * 1.55);
      }
    }
  });

  if (topLabel && parentGroup) {
    const tex = createLaserDecalTexture({
      width: 256,
      height: 192,
      textHex: 'rgba(34, 40, 48, 0.8)',
      lines: Array.isArray(topLabel) ? topLabel : [topLabel],
      rotateDeg: -90,
    });
    const plate = new THREE.PlaneGeometry(w * 0.42, d * 0.65);
    plate.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      plate,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        metalness: 0.35,
        roughness: 0.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.position.set(x - 4.0, topFaceY + 0.02, z);
    parentGroup.add(m);
  }
}

export function addHollowRj45Jack(
  buckets,
  parentGroup,
  { x, y, z, w = 21.0, h = 13.6, d = 16.0, topLines = null }
) {
  const wallT = 0.34;
  const frontX = x + w * 0.5;
  const cy = y + h * 0.5;
  const recess = 5.6;
  const bevelS = 0.1;

  const outer = makeRoundedRectShape(d, h, 0.65);
  outer.holes.push(makeRoundedRectPath(d - wallT * 2.2, h - wallT * 2.2, 0.3));
  const frontShroud = new THREE.ExtrudeGeometry(outer, {
    depth: recess,
    bevelEnabled: true,
    bevelThickness: bevelS,
    bevelSize: bevelS,
    bevelSegments: 2,
    curveSegments: 8,
  });
  frontShroud.rotateY(Math.PI / 2);
  normalizeExtrudeUVs(frontShroud, 0.06, true);
  frontShroud.computeVertexNormals();
  pushGeoToBucket(buckets, 'steelBrushed', frontShroud, frontX - recess, cy, z);

  const rearW = w - recess - bevelS;
  const rearBox = createChamferedBoxGeometry(rearW, h + bevelS * 2, d + bevelS * 2, 0.2);
  pushGeoToBucket(buckets, 'steelBrushed', rearBox, frontX - recess - bevelS - rearW * 0.5, cy, z);

  const keyD = d - wallT * 2.4;
  const keyH = h - wallT * 2.4;
  const insertOuter = makeRoundedRectShape(keyD, keyH, 0.2);
  const tHole = new THREE.Path();
  const cw = 11.4;
  const ch = 6.6;
  const nw = 5.4;
  const nh = 3.0;
  const baseY = -1.1;
  tHole.moveTo(-cw * 0.5, baseY - ch * 0.5);
  tHole.lineTo(-cw * 0.5, baseY + ch * 0.5);
  tHole.lineTo(-nw * 0.5, baseY + ch * 0.5);
  tHole.lineTo(-nw * 0.5, baseY + ch * 0.5 + nh);
  tHole.lineTo(nw * 0.5, baseY + ch * 0.5 + nh);
  tHole.lineTo(nw * 0.5, baseY + ch * 0.5);
  tHole.lineTo(cw * 0.5, baseY + ch * 0.5);
  tHole.lineTo(cw * 0.5, baseY - ch * 0.5);
  tHole.closePath();
  insertOuter.holes.push(tHole);

  const insertGeo = new THREE.ExtrudeGeometry(insertOuter, {
    depth: 4.5,
    bevelEnabled: false,
    curveSegments: 4,
  });
  insertGeo.rotateY(Math.PI / 2);
  insertGeo.computeVertexNormals();
  pushGeoToBucket(buckets, 'pbtBlack', insertGeo, frontX - 5.2, cy, z);

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.4, keyH, keyD), frontX - 5.4, cy, z);

  for (let p = -3.5; p <= 3.5; p += 1) {
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(3.8, 0.22, 0.42), frontX - 3.2, cy - 3.2, z + p * 1.05, 0, 0, 0.28);
  }

  const topFaceY = y + h + bevelS;
  [-4.0, 4.0].forEach((dz) => {
    const fx = frontX - 2.6;
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(2.6, 0.04, 0.24), fx, topFaceY + 0.02, z + dz - 0.95);
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(2.6, 0.04, 0.24), fx, topFaceY + 0.02, z + dz + 0.95);
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.24, 0.04, 2.14), fx + 1.18, topFaceY + 0.02, z + dz);
    pushGeoToBucket(buckets, 'steelInner', new THREE.BoxGeometry(2.1, 0.06, 1.5), fx - 0.1, topFaceY + 0.03, z + dz, 0, 0, -0.05);
  });

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.6, 1.0, 0.45), x + 2.0, y - 0.1, z + side * (d * 0.5 + 0.08));
  });

  if (parentGroup) {
    const addLedWindow = (lz, hex) => {
      const m = new THREE.Mesh(
        createChamferedBoxGeometry(0.6, 1.5, 2.1, 0.08),
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.32,
          roughness: 0.18,
          transparent: true,
          opacity: 0.88,
        })
      );
      m.position.set(frontX - 0.45, y + 1.9, z + lz);
      parentGroup.add(m);
    };
    addLedWindow(-d * 0.36, 0x22c55e);
    addLedWindow(d * 0.36, 0xf59e0b);

    if (topLines && topLines.length > 0) {
      const tex = createLaserDecalTexture({
        width: 320,
        height: 256,
        textHex: 'rgba(26, 30, 36, 0.86)',
        lines: topLines,
        rotateDeg: -90,
      });
      const plate = new THREE.PlaneGeometry(w * 0.62, d * 0.78);
      plate.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(
        plate,
        new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          metalness: 0.35,
          roughness: 0.45,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      m.position.set(x - 2.0, topFaceY + 0.02, z);
      parentGroup.add(m);
    }
  }
}

export function addAudioJack35(buckets, { x, y, z, w = 6.8, h = 5.5, d = 11.4 }) {
  const cy = y + h * 0.5;
  const body = createChamferedBoxGeometry(w, h, d, 0.24);
  pushGeoToBucket(buckets, 'pbtBlack', body, x, cy, z);

  const strap = createChamferedBoxGeometry(w + 0.35, 0.45, 3.6, 0.08);
  pushGeoToBucket(buckets, 'steelBrushed', strap, x, y + h + 0.06, z + 1.2);
  // Subtle stamped saddle strap slots on top
  [-1.6, 1.6].forEach((sx) => {
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.95, 0.05, 1.4), x + sx, y + h + 0.28, z + 1.2);
  });

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'steelBrushed', new THREE.BoxGeometry(0.32, h * 0.72, 3.4), x + side * (w * 0.5 + 0.04), y + h * 0.62, z + 1.2);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.6, 0.22, 1.4), x + side * (w * 0.5 + 0.2), y + 0.11, z + 1.2);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.6, 0.22, 1.4), x + side * (w * 0.5 + 0.2), y + 0.11, z - 3.4);
  });

  const barrelZ = z + d * 0.5 + 1.2;
  const barrel = new THREE.CylinderGeometry(2.5, 2.7, 2.6, 24);
  pushGeoToBucket(buckets, 'pbtBlack', barrel, x, cy, barrelZ, Math.PI / 2, 0, 0);

  const sleeveShape = new THREE.Shape();
  sleeveShape.absarc(0, 0, 2.05, 0, Math.PI * 2, false);
  const sleeveHole = new THREE.Path();
  sleeveHole.absarc(0, 0, 1.72, 0, Math.PI * 2, true);
  sleeveShape.holes.push(sleeveHole);
  const sleeveGeo = new THREE.ExtrudeGeometry(sleeveShape, { depth: 0.9, bevelEnabled: false, curveSegments: 20 });
  pushGeoToBucket(buckets, 'steelInner', sleeveGeo, x, cy, barrelZ + 0.45);

  const bore = new THREE.CylinderGeometry(1.7, 1.7, 3.4, 20);
  pushGeoToBucket(buckets, 'darkCavity', bore, x, cy, barrelZ - 0.15, Math.PI / 2, 0, 0);
}

export function addFpcRibbonSocket(
  buckets,
  { x, y, z, length = 21.4, width = 2.9, height = 4.0, latchSide = -1, pinCount = 15 }
) {
  const cy = y + height * 0.5;
  const body = createChamferedBoxGeometry(width, height, length, 0.14);
  pushGeoToBucket(buckets, 'fpcCream', body, x, cy, z);

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.85, 1.1, length * 0.8), x - latchSide * 0.15, y + height - 0.4, z);

  const latchX = x + latchSide * (width * 0.46);
  const latch = createChamferedBoxGeometry(1.35, 1.65, length + 1.2, 0.12);
  pushGeoToBucket(buckets, 'fpcLatch', latch, latchX, y + height - 0.55, z);

  [-1, 1].forEach((end) => {
    const tab = createChamferedBoxGeometry(1.7, 1.1, 1.2, 0.1);
    pushGeoToBucket(buckets, 'fpcLatch', tab, latchX + latchSide * 0.25, y + height - 0.45, z + end * (length * 0.5 + 0.3));

    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(width + 0.4, 2.0, 0.75), x, y + 1.0, z + end * (length * 0.5 + 0.2));
  });

  const span = length * 0.68;
  const pitch = pinCount > 1 ? span / (pinCount - 1) : 1.0;
  for (let i = 0; i < pinCount; i++) {
    const pz = z - span * 0.5 + i * pitch;
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.85, 0.22, 0.36), x - latchSide * (width * 0.5 + 0.28), y + 0.11, pz);
  }
}

export function addMicroSdSlot(buckets, { x, y, z, w = 13.4, h = 1.55, d = 14.0 }) {
  const cy = y - h * 0.5;
  const wallT = 0.22;

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(w - 1.2, h - 0.35, d - 1.4), x + 0.4, cy + 0.12, z);

  pushGeoToBucket(buckets, 'steelBrushed', new THREE.BoxGeometry(w * 0.35, wallT, d), x + w * 0.32, y - h + wallT * 0.5, z);
  pushGeoToBucket(buckets, 'steelBrushed', new THREE.BoxGeometry(w * 0.26, wallT, d), x - w * 0.08, y - h + wallT * 0.5, z);
  pushGeoToBucket(buckets, 'steelBrushed', new THREE.BoxGeometry(w * 0.2, wallT, d), x - w * 0.4, y - h + wallT * 0.5, z);

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'steelBrushed', new THREE.BoxGeometry(w, h, 1.35), x, cy, z + side * (d * 0.5 - 0.675));
    [-w * 0.32, w * 0.28].forEach((sx) => {
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.6, 0.35, 0.6), x + sx, y - 0.18, z + side * (d * 0.5 + 0.2));
    });
  });

  for (let i = -3.5; i <= 3.5; i += 1) {
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(2.6, 0.16, 0.45), x + 1.8, y - 0.55, z + i * 1.15);
  }
}

export function addPinHeaderStrip({
  buckets,
  parentGroup,
  addPort,
  centerX,
  baseY,
  centerZ,
  cols = 20,
  rows = 2,
  pitch = 2.54,
  pinHeight = 8.4,
  skirtHeight = 2.5,
  pinDefs = null,
}) {
  const coloredPins = isColoredPinsEnabled();
  const pinMatCache = new Map();
  const getMat = (hex) => {
    const eff = getEffectivePinColor(hex);
    if (!pinMatCache.has(eff)) pinMatCache.set(eff, createPinMaterial(hex));
    return pinMatCache.get(eff);
  };

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const px = centerX + (c - (cols - 1) * 0.5) * pitch;
      const pz = centerZ + (r - (rows - 1) * 0.5) * pitch;

      const cell = createChamferedBoxGeometry(pitch * 0.94, skirtHeight, pitch * 0.94, 0.18);
      pushGeoToBucket(buckets, 'pbtBlack', cell, px, baseY + skirtHeight * 0.5, pz);

      const pinNum = c * rows + r + 1;
      const def = Array.isArray(pinDefs)
        ? pinDefs.find((d) => d.pin === pinNum) || pinDefs[pinNum - 1]
        : null;
      const sigColor = def?.color ?? 0xdde3eb;

      const shaftH = pinHeight - 0.65;
      const tipH = 0.65;
      const shaftGeo = new THREE.BoxGeometry(0.64, shaftH, 0.64);
      const tipGeo = new THREE.ConeGeometry(0.45, tipH, 4);

      if (!coloredPins) {
        pushGeoToBucket(buckets, 'pinSilver', shaftGeo, px, baseY + skirtHeight + shaftH * 0.5 - 0.1, pz);
        pushGeoToBucket(buckets, 'pinSilver', tipGeo, px, baseY + skirtHeight + shaftH + tipH * 0.5 - 0.1, pz, 0, Math.PI / 4, 0);
      } else if (parentGroup) {
        const pMat = getMat(sigColor);
        const shaftMesh = new THREE.Mesh(shaftGeo, pMat);
        shaftMesh.position.set(px, baseY + skirtHeight + shaftH * 0.5 - 0.1, pz);
        const tipMesh = new THREE.Mesh(tipGeo, pMat);
        tipMesh.rotation.y = Math.PI / 4;
        tipMesh.position.set(px, baseY + skirtHeight + shaftH + tipH * 0.5 - 0.1, pz);
        parentGroup.add(shaftMesh, tipMesh);
      }

      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.62, 1.15, 0.62), px, -0.55, pz);
      pushGeoToBucket(buckets, 'solderHasl', new THREE.CylinderGeometry(0.45, 0.72, 0.36, 8), px, -0.18, pz);

      if (addPort && def) {
        const portId = def.legacyId || `gpio_pin_${def.pin}`;
        addPort(portId, `Pin ${def.pin}: ${def.name}`, def.color, [px, baseY + skirtHeight + pinHeight - 0.3, pz], [0, 1, 0], {
          kind: 'dupont',
          noIdleSphere: true,
          sphereRadius: 0.92,
          hitRadius: 0.95,
          pinMeta: {
            pinNumber: def.pin,
            name: def.name,
            signal: def.signal,
            gpio: def.gpio ?? null,
            voltage: def.voltage,
          },
        });
      }
    }
  }
}