import * as THREE from 'three';
import { addBox } from './helpers.js';

export const meta = {
  type: 'tactswitch',
  label: '6×6mm Tactile Push Button',
  defaultName: 'Tactile Button',
  defaultMount: 'base',
  dims: { w: 6.2, d: 7.8, h: 9.2, latched: false },
};

export function build({ dims, group: g, addPort }) {
  const lift = Math.max(0, dims?.pinLift ?? dims?.bbMount?.liftY ?? 0);
  const isPressed = Boolean(dims?.pressed || dims?.latched);
  const baseY = 4.0;
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.55 });
  const plungerMat = new THREE.MeshStandardMaterial({
    color: isPressed ? 0x22c55e : 0x16181d,
    emissive: isPressed ? 0x166534 : 0x000000,
    emissiveIntensity: isPressed ? 0.35 : 0,
    roughness: 0.45,
  });

  addBox(g, 6.0, 3.2, 6.0, 0x181a1f, 0, baseY + 1.6, 0, { roughness: 0.5 });
  addBox(g, 6.1, 0.5, 6.1, 0xd4d4d8, 0, baseY + 3.25, 0, { metalness: 0.85, roughness: 0.24 });

  [-2.2, 2.2].forEach((rx) => {
    [-2.2, 2.2].forEach((rz) => {
      const riv = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 10), darkMat);
      riv.position.set(rx, baseY + 3.3, rz);
      g.add(riv);
    });
  });

  // Round plunger actuator (depresses -0.65mm when pressed/latched)
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.0, 20), plungerMat);
  plunger.position.set(0, baseY + (isPressed ? 3.65 : 4.3), 0);
  plunger.userData.isInteractiveTact = true;
  g.add(plunger);

  const legX = 2.54;
  const legZ = 3.81;
  const pinH = 4.5 + lift;
  const pinCenterY = 4.5 - pinH * 0.5;
  [-legX, legX].forEach((lx) => {
    [-legZ, legZ].forEach((lz) => {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 1.5), metalMat);
      upper.position.set(lx, baseY + 0.55, lz > 0 ? lz - 0.55 : lz + 0.55);
      g.add(upper);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.58, pinH, 0.42), metalMat);
      pin.position.set(lx, pinCenterY, lz);
      g.add(pin);
    });
  });

  addPort('sw_1a', 'Pin 1A (Side A)', 0x94a3b8, [-legX, baseY + 0.6, -legZ], [0, 1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'SWITCH', internalNet: 'side_a' },
  });
  addPort('sw_1b', 'Pin 1B (Side A)', 0x94a3b8, [legX, baseY + 0.6, -legZ], [0, 1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'SWITCH', internalNet: 'side_a' },
  });
  addPort('sw_2a', 'Pin 2A (Side B)', 0x94a3b8, [-legX, baseY + 0.6, legZ], [0, 1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'SWITCH', internalNet: 'side_b' },
  });
  addPort('sw_2b', 'Pin 2B (Side B)', 0x94a3b8, [legX, baseY + 0.6, legZ], [0, 1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'SWITCH', internalNet: 'side_b' },
  });
}