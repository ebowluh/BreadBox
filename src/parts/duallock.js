import * as THREE from 'three';

export const meta = {
  type: 'duallock',
  label: '3M Dual Lock Strip',
  defaultName: '3M Dual Lock',
  defaultMount: 'base',
  dims: { w: 30.0, d: 20.0, h: 5.7 },
};

export function build({ dims, group: g }) {
  const { w, d, h } = dims;
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.5,
    roughness: 0.35,
    depthWrite: false,
  });
  const pad = new THREE.Mesh(geo, mat);
  pad.position.set(0, h / 2, 0);
  g.add(pad);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.8 })
  );
  edges.position.set(0, h / 2, 0);
  edges.raycast = () => {};
  g.add(edges);

  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.96, 0.5, d * 0.96),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
  );
  seam.position.set(0, h / 2, 0);
  g.add(seam);
}