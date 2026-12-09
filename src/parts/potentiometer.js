import * as THREE from 'three';
import { addBox } from './helpers.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'potentiometer',
  label: '10kΩ Trim Potentiometer',
  defaultName: '10kΩ Trim Pot',
  defaultMount: 'base',
  dims: { w: 9.5, d: 9.5, h: 10.5, wiper: 0.5 },
};

export function build({ dims, group: g, addPort }) {
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const wiper = Math.max(0, Math.min(1, dims.wiper ?? 0.5));
  const baseY = 4.0;
  const pitch = 2.54;
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const pointerMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

  addBox(g, 9.5, 4.8, 9.5, 0x1d4ed8, 0, baseY + 2.4, 0, { roughness: 0.42 });

  const rotorGrp = new THREE.Group();
  rotorGrp.position.set(0, baseY + 5.0, 0);
  rotorGrp.rotation.y = (0.5 - wiper) * THREE.MathUtils.degToRad(270);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.0, 22), rotorMat);
  rotorGrp.add(dial);

  const s1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 0.7), slotMat);
  s1.position.set(0, 0.45, 0);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 3.8), slotMat);
  s2.position.set(0, 0.45, 0);
  const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 1.6), pointerMat);
  ptr.position.set(0, 0.48, -2.1);
  rotorGrp.add(s1, s2, ptr);

  g.add(rotorGrp);
  g.userData.potRotor = rotorGrp;

  const pinH = 4.4 + lift;
  const pinCenterY = (4.4 - lift) * 0.5;
  const pinColors = [
    { idx: -1, color: getSignalPinColor('VCC_5V') },
    { idx: 0, color: getSignalPinColor('ANALOG_IN') },
    { idx: 1, color: getSignalPinColor('GND') },
  ];

  pinColors.forEach(({ idx, color }) => {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.6, pinH, 0.45), createPinMaterial(color));
    pin.position.set(idx * pitch, pinCenterY, 0);
    g.add(pin);
  });

  addPort('pot_1', 'Pin 1 (End A)', 0xef4444, [-pitch, baseY + 0.5, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'POT_END_A' },
  });
  addPort('pot_w', 'Wiper (Out)', 0xfacc15, [0, baseY + 0.5, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'POT_WIPER' },
  });
  addPort('pot_3', 'Pin 3 (End B)', 0x2563eb, [pitch, baseY + 0.5, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'POT_END_B' },
  });
}