import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';

export const meta = {
  type: 'acrylic',
  label: 'Clear Acrylic Pane',
  defaultName: 'Acrylic Pane',
  defaultMount: 'base',
  dims: { w: 190.0, d: 88.0, h: 3.0, r: 8.0, holes: [] },
};

export function build({ id, name, dims, group: g, setCuttableMesh }) {
  const { w, d, h } = dims;
  const r = Math.max(0, Math.min(dims.r ?? 0, w / 2 - 0.2, d / 2 - 0.2));
  const holes = Array.isArray(dims.holes) ? dims.holes : [];
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const geo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: 0,
    yMax: h,
    radius: r,
    holes,
    curveSegments: 14,
  });

  const pane = new THREE.Mesh(geo, mat);
  pane.userData.cutSurface = {
    kind: 'acrylic',
    partId: id,
    label: name,
    axis: 'y',
    uMin: -w / 2,
    uMax: w / 2,
    vMin: -d / 2,
    vMax: d / 2,
    tMin: 0,
    tMax: h,
  };
  setCuttableMesh(pane);
  g.add(pane);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo, 24),
    new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.85 })
  );
  edges.raycast = () => {};
  g.add(edges);
}