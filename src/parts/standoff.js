import * as THREE from 'three';

export const meta = {
  type: 'standoff',
  label: 'Hex Standoff (M3)',
  defaultName: 'Standoff',
  defaultMount: 'base',
  dims: { w: 6.0, d: 6.0, h: 35.0 },
};

export function build({ dims, group: g }) {
  const { w, d, h } = dims;
  const r = Math.max(2.2, Math.min(w, d) / 2);
  const hexMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.45 });
  const hexBody = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), hexMat);
  hexBody.position.set(0, h / 2, 0);
  g.add(hexBody);

  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.5 });
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.2, 12), capMat);
  hole.position.set(0, h - 0.05, 0);
  g.add(hole);
}