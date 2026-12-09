import * as THREE from 'three';
import { addBox, createChamferedBoxGeometry } from './helpers.js';

export const meta = {
  type: 'switch',
  label: 'Panel Rocker Power Switch',
  defaultName: 'Power Switch',
  defaultMount: 'base',
  dims: { w: 26.0, d: 16.0, h: 16.0, poweredOn: true },
};

function createRockerLabelTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;

  // "I" on left (ON)
  ctx.beginPath();
  ctx.moveTo(58, 38);
  ctx.lineTo(58, 90);
  ctx.stroke();

  // "O" on right (OFF)
  ctx.beginPath();
  ctx.arc(198, 64, 22, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const sx = w / 26.0;
  const sz = d / 16.0;
  const sy = h / 16.0;
  const isOn = dims.poweredOn !== false;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.56, metalness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.88, roughness: 0.24 });

  // Lower housing + recessed body
  const bodyH = 10.6 * sy;
  const bodyGeo = createChamferedBoxGeometry(w * 0.84, bodyH, d * 0.84, 0.35);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.set(0, bodyH * 0.5, 0);
  g.add(bodyMesh);

  // Panel mounting collar bezel
  const bezelH = 2.0 * sy;
  const bezelGeo = createChamferedBoxGeometry(w, bezelH, d, 0.45);
  const bezel = new THREE.Mesh(bezelGeo, bodyMat);
  bezel.position.set(0, bodyH + bezelH * 0.5 - 0.3 * sy, 0);
  g.add(bezel);

  // Dark inner well
  addBox(g, w * 0.74, 1.2 * sy, d * 0.72, 0x0b0c10, 0, bodyH + bezelH * 0.45, 0, { roughness: 0.8 });

  // Snap-in retention wings on left/right
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1 * sx, 4.8 * sy, d * 0.45), bodyMat);
    wing.position.set(side * (w * 0.44), bodyH * 0.62, 0);
    wing.rotation.z = side * -0.18;
    g.add(wing);
  });

  // Pivoting translucent red rocker paddle
  const rockerGrp = new THREE.Group();
  rockerGrp.position.set(0, bodyH + bezelH * 0.65, 0);
  rockerGrp.rotation.z = isOn ? 0.22 : -0.22;

  const rockerMat = new THREE.MeshStandardMaterial({
    map: createRockerLabelTexture(),
    color: 0xffffff,
    emissive: isOn ? 0xef4444 : 0x000000,
    emissiveIntensity: isOn ? 0.42 : 0.0,
    roughness: 0.28,
    metalness: 0.06,
  });

  const paddle = new THREE.Mesh(
    createChamferedBoxGeometry(w * 0.68, 3.8 * sy, d * 0.64, 0.3),
    rockerMat
  );
  paddle.position.set(0, 1.3 * sy, 0);
  paddle.userData.isInteractiveSwitch = true;
  rockerGrp.add(paddle);

  // Concave rocker cap contour strip
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.64, 0.45 * sy, d * 0.6),
    rockerMat
  );
  cap.position.set(0, 3.15 * sy, 0);
  cap.userData.isInteractiveSwitch = true;
  rockerGrp.add(cap);

  g.add(rockerGrp);

  // Brass spade terminals on left (-X) and right (+X)
  [-1, 1].forEach((side) => {
    const lug = new THREE.Mesh(new THREE.BoxGeometry(4.4 * sx, 2.2 * sy, 4.8 * sz), brassMat);
    lug.position.set(side * (w * 0.48), bodyH * 0.36, 0);
    g.add(lug);

    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * sz, 0.75 * sz, 2.5 * sy, 10), darkMat);
    hole.position.set(side * (w * 0.52), bodyH * 0.36, 0);
    g.add(hole);
  });

  addPort('pwr_in', 'Power In', 0xef4444, [-w * 0.52, bodyH * 0.36, 0], [-1, 0, 0], {
    kind: 'dupont',
    sphereRadius: 1.5,
    pinMeta: { signal: 'SWITCH_A' },
  });
  addPort('pwr_out', 'Power Out', 0xef4444, [w * 0.52, bodyH * 0.36, 0], [1, 0, 0], {
    kind: 'dupont',
    sphereRadius: 1.5,
    pinMeta: { signal: 'SWITCH_B' },
  });
}