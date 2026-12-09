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
  const cylH = 5.1;

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.92,
    roughness: 0.16,
  });
  const goldWireMat = new THREE.MeshStandardMaterial({
    color: 0xf0c954,
    metalness: 0.95,
    roughness: 0.18,
  });
  const posMat = createPinMaterial(getSignalPinColor('VCC_5V'));
  const negMat = createPinMaterial(getSignalPinColor('GND'));

  // Cathode (+X flat-side) leadframe stem & reflector cup
  const anvilStem = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.25, 0.55), metalMat);
  anvilStem.position.set(0.68, bodyY + 1.15, 0);
  g.add(anvilStem);

  const cupOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.44, 0.72, 16),
    metalMat
  );
  cupOuter.position.set(0.68, bodyY + 2.48, 0);
  g.add(cupOuter);

  // Anode (-X) leadframe post
  const anodePost = new THREE.Mesh(new THREE.BoxGeometry(0.44, 2.75, 0.48), metalMat);
  anodePost.position.set(-0.68, bodyY + 1.38, 0);
  g.add(anodePost);

  // Tiny square semiconductor die inside reflector cup
  const dieMat = new THREE.MeshStandardMaterial({
    color: colHex,
    emissive: colHex,
    emissiveIntensity: 0.12,
    roughness: 0.18,
  });
  const die = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), dieMat);
  die.position.set(0.68, bodyY + 2.84, 0);
  g.add(die);

  // Fine gold bond wire arching from anode post to die
  const bondCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.66, bodyY + 2.72, 0),
    new THREE.Vector3(-0.05, bodyY + 3.45, 0),
    new THREE.Vector3(0.66, bodyY + 2.94, 0),
  ]);
  const bondWire = new THREE.Mesh(
    new THREE.TubeGeometry(bondCurve, 12, 0.045, 6, false),
    goldWireMat
  );
  g.add(bondWire);

  // Internal blackened soot core shown inside epoxy when LED burns out
  const charMat = new THREE.MeshStandardMaterial({
    color: 0x151210,
    roughness: 0.96,
    metalness: 0.02,
    transparent: true,
    opacity: 0.88,
  });
  const charCore = new THREE.Mesh(new THREE.SphereGeometry(1.12, 14, 12), charMat);
  charCore.position.set(0.15, bodyY + 2.9, 0);
  charCore.scale.set(1.05, 1.35, 1.0);
  charCore.visible = false;
  charCore.raycast = () => {};
  g.add(charCore);

  // Realistic clear-tinted 5mm epoxy lens
  const epoxyMat = new THREE.MeshPhysicalMaterial({
    color: colHex,
    emissive: colHex,
    emissiveIntensity: 0.02,
    transparent: true,
    opacity: 0.7,
    roughness: 0.07,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.52,
    reflectivity: 0.9,
    depthWrite: false,
  });

  // Base flange with flat cathode side (+X) & subtle chamfer
  const flangeShape = new THREE.Shape();
  const rFlange = 2.84;
  const flatAngle = Math.acos(2.5 / rFlange);
  flangeShape.absarc(0, 0, rFlange, flatAngle, Math.PI * 2 - flatAngle, false);
  flangeShape.closePath();
  const rimGeo = new THREE.ExtrudeGeometry(flangeShape, {
    depth: 0.88,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 28,
  });
  rimGeo.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, epoxyMat);
  rim.position.set(0, bodyY + 0.12, 0);
  g.add(rim);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rBody, rBody, cylH, 28), epoxyMat);
  barrel.position.set(0, bodyY + 1.0 + cylH / 2, 0);
  g.add(barrel);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(rBody, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    epoxyMat
  );
  dome.position.set(0, bodyY + 1.0 + cylH, 0);
  g.add(dome);

  // Real physical PointLight source driven by forward current / resistance up to burnout
  const ledLight = new THREE.PointLight(colHex, 0, 110, 1.35);
  ledLight.position.set(0, bodyY + 4.3, 0);
  ledLight.castShadow = false;
  ledLight.visible = false;
  g.add(ledLight);

  g.userData.ledDieMat = dieMat;
  g.userData.ledEpoxyMat = epoxyMat;
  g.userData.ledCharCore = charCore;
  g.userData.ledLight = ledLight;

  const half = span / 2;
  const leftPts = [
    [-0.68, bodyY + 0.4, 0],
    [-0.68, bodyY - 0.6, 0],
    [-half, 3.8, 0],
    [-half, 0.0, 0],
  ];
  if (lift > 0.05) leftPts.push([-half, -lift, 0]);
  g.add(buildBentLead(leftPts, 0.25, posMat));

  const rightPts = [
    [0.68, bodyY + 0.4, 0],
    [0.68, bodyY - 0.6, 0],
    [half, 3.8, 0],
    [half, 0.0, 0],
  ];
  if (lift > 0.05) rightPts.push([half, -lift, 0]);
  g.add(buildBentLead(rightPts, 0.25, negMat));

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