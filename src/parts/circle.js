import * as THREE from 'three';

export const meta = {
  type: 'circle',
  label: 'Circle / Disc Part',
  defaultName: 'Circle Part',
  defaultMount: 'base',
  dims: { w: 24.0, d: 24.0, h: 4.0, color: '#38bdf8' },
};

export function build({ dims, group: g }) {
  const { w, d, h } = dims;
  const colorVal = dims.color || '#38bdf8';
  const geo = new THREE.CylinderGeometry(0.5, 0.5, h, 36);
  geo.scale(w, 1, d);
  const mat = new THREE.MeshStandardMaterial({
    color: colorVal,
    roughness: 0.45,
    metalness: 0.15,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.position.set(0, h / 2, 0);
  g.add(disc);
}