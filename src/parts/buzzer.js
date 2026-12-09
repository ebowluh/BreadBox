import * as THREE from 'three';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'buzzer',
  label: '5V Active Piezo Buzzer',
  defaultName: 'Piezo Buzzer',
  defaultMount: 'base',
  dims: { w: 12.0, d: 12.0, h: 13.5 },
};

export function build({ dims, group: g, addPort }) {
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const baseY = 4.0;
  const r = 6.0;
  const bodyH = 9.5;
  const pinSpan = 7.62;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.46, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.25 });
  const posMat = createPinMaterial(getSignalPinColor('VCC_5V'));
  const negMat = createPinMaterial(getSignalPinColor('GND'));
  const markMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });

  const bodyGrp = new THREE.Group();
  g.add(bodyGrp);
  g.userData.buzzerBodyGroup = bodyGrp;

  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 1.8, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const shellGeo = new THREE.ExtrudeGeometry(shape, { depth: bodyH - 1.2, bevelEnabled: false, curveSegments: 28 });
  shellGeo.rotateX(-Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, bodyMat);
  shell.position.set(0, baseY + 1.2, 0);
  bodyGrp.add(shell);

  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.2, 28), darkMat);
  baseDisc.position.set(0, baseY + 0.6, 0);
  bodyGrp.add(baseDisc);

  const piezo = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.3, 20), brassMat);
  piezo.position.set(0, baseY + bodyH - 2.2, 0);
  bodyGrp.add(piezo);

  const pH = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 0.4), markMat);
  pH.position.set(-3.4, baseY + bodyH + 0.05, 0);
  const pV = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 1.6), markMat);
  pV.position.set(-3.4, baseY + bodyH + 0.05, 0);
  bodyGrp.add(pH, pV);

  // Visual acoustic pulse rings when powered
  const ringGeo = new THREE.RingGeometry(2.1, 2.55, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const buzzerRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xd8c48a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.position.set(0, baseY + bodyH + 0.3, 0);
    ring.visible = false;
    ring.raycast = () => {};
    g.add(ring);
    buzzerRings.push(ring);
  }
  g.userData.buzzerRings = buzzerRings;

  const pinH = 4.2 + lift;
  const pinCenterY = (4.2 - lift) * 0.5;
  [-pinSpan / 2, pinSpan / 2].forEach((px, idx) => {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, pinH, 10),
      idx === 0 ? posMat : negMat
    );
    pin.position.set(px, pinCenterY, 0);
    g.add(pin);
  });

  addPort('buz_pos', 'Positive (+)', 0xef4444, [-pinSpan / 2, baseY + 0.4, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'BUZZER_POS', polarity: '+' },
  });
  addPort('buz_neg', 'Negative (-)', 0x2563eb, [pinSpan / 2, baseY + 0.4, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'BUZZER_NEG', polarity: '-' },
  });
}