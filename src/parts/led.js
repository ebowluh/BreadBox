import * as THREE from 'three';
import { buildBentLead } from './bbLeadHelper.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'led',
  label: '5mm Through-Hole LED',
  defaultName: '5mm LED',
  defaultMount: 'base',
  dims: { w: 6.2, d: 6.2, h: 14.5, color: '#ef4444', leadSpan: 2.54 },
};

export function build({ dims, group: g, addPort }) {
  const span = Math.max(2.0, Math.min(24.0, dims.leadSpan ?? 2.54));
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const colHex = dims.color || '#ef4444';
  const bodyY = 5.5;
  const rBody = 2.5;
  const cylH = 5.2;

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.9,
    roughness: 0.18,
  });
  const posMat = createPinMaterial(getSignalPinColor('VCC_5V'));
  const negMat = createPinMaterial(getSignalPinColor('GND'));

  const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.7), metalMat);
  anvil.position.set(0.7, bodyY + 1.8, 0);
  g.add(anvil);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 0.5), metalMat);
  post.position.set(-0.7, bodyY + 1.6, 0);
  g.add(post);

  const dieMat = new THREE.MeshStandardMaterial({
    color: colHex,
    emissive: colHex,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });
  const die = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), dieMat);
  die.position.set(0.45, bodyY + 2.8, 0);
  g.add(die);

  const epoxyMat = new THREE.MeshPhysicalMaterial({
    color: colHex,
    emissive: colHex,
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.72,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const flangeShape = new THREE.Shape();
  const rFlange = 2.95;
  const flatAngle = Math.acos(2.5 / rFlange);
  flangeShape.absarc(0, 0, rFlange, flatAngle, Math.PI * 2 - flatAngle, false);
  flangeShape.closePath();
  const rimGeo = new THREE.ExtrudeGeometry(flangeShape, { depth: 1.0, bevelEnabled: false, curveSegments: 24 });
  rimGeo.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, epoxyMat);
  rim.position.set(0, bodyY, 0);
  g.add(rim);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rBody, rBody, cylH, 24), epoxyMat);
  barrel.position.set(0, bodyY + 1.0 + cylH / 2, 0);
  g.add(barrel);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(rBody, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    epoxyMat
  );
  dome.position.set(0, bodyY + 1.0 + cylH, 0);
  g.add(dome);

  const half = span / 2;
  const leftPts = [
    [-1.27, bodyY + 0.4, 0],
    [-1.27, bodyY - 0.6, 0],
    [-half, 3.8, 0],
    [-half, 0.0, 0],
  ];
  if (lift > 0.05) leftPts.push([-half, -lift, 0]);
  g.add(buildBentLead(leftPts, 0.26, posMat));

  const rightPts = [
    [1.27, bodyY + 0.4, 0],
    [1.27, bodyY - 0.6, 0],
    [half, 3.8, 0],
    [half, 0.0, 0],
  ];
  if (lift > 0.05) rightPts.push([half, -lift, 0]);
  g.add(buildBentLead(rightPts, 0.26, negMat));

  addPort('anode', 'Anode (+)', 0xef4444, [-half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'LED_ANODE', polarity: '+' },
  });
  addPort('cathode', 'Cathode (-)', 0x2563eb, [half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'LED_CATHODE', polarity: '-' },
  });
}