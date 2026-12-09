import * as THREE from 'three';
import { buildBentLead } from './bbLeadHelper.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'resistor',
  label: '1/4W Axial Resistor',
  defaultName: '220Ω Resistor',
  defaultMount: 'base',
  dims: { w: 11.0, d: 3.0, h: 7.2, ohms: '220', leadSpan: 10.16 },
};

export const RESISTOR_VALUES = {
  '10': { label: '10 Ω (Brn-Blk-Blk-Gold)', bands: [0x78350f, 0x111317, 0x111317, 0xeab308] },
  '47': { label: '47 Ω (Yel-Vio-Blk-Gold)', bands: [0xfacc15, 0x7e22ce, 0x111317, 0xeab308] },
  '100': { label: '100 Ω (Brn-Blk-Brn-Gold)', bands: [0x78350f, 0x111317, 0x78350f, 0xeab308] },
  '220': { label: '220 Ω (Red-Red-Brn-Gold)', bands: [0xdc2626, 0xdc2626, 0x78350f, 0xeab308] },
  '330': { label: '330 Ω (Org-Org-Brn-Gold)', bands: [0xf97316, 0xf97316, 0x78350f, 0xeab308] },
  '470': { label: '470 Ω (Yel-Vio-Brn-Gold)', bands: [0xfacc15, 0x7e22ce, 0x78350f, 0xeab308] },
  '1k': { label: '1 kΩ (Brn-Blk-Red-Gold)', bands: [0x78350f, 0x111317, 0xdc2626, 0xeab308] },
  '2.2k': { label: '2.2 kΩ (Red-Red-Red-Gold)', bands: [0xdc2626, 0xdc2626, 0xdc2626, 0xeab308] },
  '4.7k': { label: '4.7 kΩ (Yel-Vio-Red-Gold)', bands: [0xfacc15, 0x7e22ce, 0xdc2626, 0xeab308] },
  '10k': { label: '10 kΩ (Brn-Blk-Org-Gold)', bands: [0x78350f, 0x111317, 0xf97316, 0xeab308] },
  '100k': { label: '100 kΩ (Brn-Blk-Yel-Gold)', bands: [0x78350f, 0x111317, 0xfacc15, 0xeab308] },
};

export function build({ dims, group: g, addPort }) {
  const span = Math.max(7.0, Math.min(36.0, dims.leadSpan ?? 10.16));
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const ohmKey = dims.ohms || '220';
  const spec = RESISTOR_VALUES[ohmKey] || RESISTOR_VALUES['220'];
  const bodyY = 5.4;

  const lathePts = [
    new THREE.Vector2(0.01, -3.15),
    new THREE.Vector2(1.05, -3.1),
    new THREE.Vector2(1.22, -2.5),
    new THREE.Vector2(1.18, -1.6),
    new THREE.Vector2(0.96, -0.7),
    new THREE.Vector2(0.95, 0.7),
    new THREE.Vector2(1.18, 1.6),
    new THREE.Vector2(1.22, 2.5),
    new THREE.Vector2(1.05, 3.1),
    new THREE.Vector2(0.01, 3.15),
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePts, 24);
  bodyGeo.rotateZ(-Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.48, metalness: 0.04 });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.set(0, bodyY, 0);
  g.add(bodyMesh);
  g.userData.resistorBodyMat = bodyMat;

  const bandPositions = [
    { x: -2.0, r: 1.23, w: 0.55 },
    { x: -0.9, r: 1.03, w: 0.45 },
    { x: 0.1, r: 0.97, w: 0.45 },
    { x: 1.9, r: 1.22, w: 0.48 },
  ];
  bandPositions.forEach((bp, idx) => {
    const bandMat = new THREE.MeshStandardMaterial({
      color: spec.bands[idx],
      roughness: idx === 3 ? 0.25 : 0.45,
      metalness: idx === 3 ? 0.8 : 0.05,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bp.r, bp.r, bp.w, 22), bandMat);
    band.rotation.z = Math.PI / 2;
    band.position.set(bp.x, bodyY, 0);
    g.add(band);
  });

  const leadMat = createPinMaterial(getSignalPinColor('PASSIVE'));
  const half = span / 2;

  const leftPts = [
    [-3.0, bodyY, 0],
    [-(3.0 + half) * 0.5, bodyY, 0],
    [-half + 0.4, bodyY, 0],
    [-half, bodyY - 0.6, 0],
    [-half, 0.0, 0],
  ];
  if (lift > 0.05) leftPts.push([-half, -lift, 0]);
  g.add(buildBentLead(leftPts, 0.26, leadMat));

  const rightPts = [
    [3.0, bodyY, 0],
    [(3.0 + half) * 0.5, bodyY, 0],
    [half - 0.4, bodyY, 0],
    [half, bodyY - 0.6, 0],
    [half, 0.0, 0],
  ];
  if (lift > 0.05) rightPts.push([half, -lift, 0]);
  g.add(buildBentLead(rightPts, 0.26, leadMat));

  addPort('lead_a', 'Lead A', 0xeab308, [-half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'PASSIVE', ohms: ohmKey },
  });
  addPort('lead_b', 'Lead B', 0xeab308, [half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'PASSIVE', ohms: ohmKey },
  });
}