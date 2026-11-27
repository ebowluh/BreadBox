import * as THREE from 'three';

export function buildBentLead(points, radius = 0.28, material = null) {
  const mat =
    material ||
    new THREE.MeshStandardMaterial({
      color: 0xd8dee6,
      metalness: 0.9,
      roughness: 0.18,
    });
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.25);
  const geo = new THREE.TubeGeometry(curve, 20, radius, 8, false);
  return new THREE.Mesh(geo, mat);
}