import * as THREE from 'three';

export const meta = {
  type: 'volpod',
  label: 'Speaker Volume Pod',
  defaultName: 'Volume Adjuster',
  defaultMount: 'lid',
  dims: { w: 50.0, d: 20.0, h: 14.0 },
};

function createVolPodDotTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2b2e35';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#090a0d';
  const rows = 4;
  const cols = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dist = Math.abs(r - (rows - 1) / 2) / 1.5 + Math.abs(c - (cols - 1) / 2) / 3.2;
      if (dist > 1.35) continue;
      const x = 44 + c * 28;
      const y = 30 + r * 22;
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.48, metalness: 0.1 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.65 });

  const podGeo = new THREE.SphereGeometry(1, 28, 18);
  podGeo.scale(w * 0.38, h * 0.48, d * 0.46);
  const podMesh = new THREE.Mesh(podGeo, bodyMat);
  podMesh.position.set(0, h / 2, 0);
  g.add(podMesh);

  const dotTex = createVolPodDotTexture();
  const topPlateGeo = new THREE.CylinderGeometry(1, 1, 1.2, 24);
  topPlateGeo.scale(w * 0.24, 1, d * 0.3);
  const topPlate = new THREE.Mesh(
    topPlateGeo,
    new THREE.MeshStandardMaterial({ map: dotTex, roughness: 0.55, metalness: 0.05 })
  );
  topPlate.position.set(0, h * 0.9, 0);
  g.add(topPlate);

  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.6, 2.2, 22),
    new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.5, metalness: 0.15 })
  );
  wheel.position.set(0, h * 0.5, d * 0.43);
  g.add(wheel);

  [-1, 1].forEach((side) => {
    for (let i = 0; i < 4; i++) {
      const r = 3.2 - i * 0.4;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 1.1, 14), bootMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(side * (w * 0.35 + i * 1.7), h / 2, 0);
      g.add(ring);
    }
  });

  addPort('spk_in_l', 'Speaker L In', 0x94a3b8, [-w * 0.49, h / 2, -2.0], [-1, 0, 0]);
  addPort('spk_in_r', 'Speaker R In', 0x94a3b8, [-w * 0.49, h / 2, 2.0], [-1, 0, 0]);
  addPort('aux_out', '3.5mm Aux Out', 0xa855f7, [w * 0.49, h / 2, -2.0], [1, 0, 0]);
  addPort('usb_out', 'USB-A Power Out', 0x3b82f6, [w * 0.49, h / 2, 2.0], [1, 0, 0]);
}