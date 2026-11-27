import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox, buildRoundedSquareFaceWithHole } from './helpers.js';

export const meta = {
  type: 'minispeaker',
  label: 'XMSJSIY Mini Speaker',
  defaultName: 'Mini Speaker',
  defaultMount: 'lid',
  dims: { w: 46.0, d: 46.0, h: 28.0 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const footH = Math.min(2.6, h * 0.1);
  const stepY = Math.min(11.0, h * 0.4);
  const baseW = w * 0.8;
  const baseD = d * 0.8;
  const darkPlastic = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.58, metalness: 0.08 });
  const topPlastic = new THREE.MeshStandardMaterial({ color: 0x1e2127, roughness: 0.46, metalness: 0.1 });

  addBox(g, baseW, footH, baseD * 0.7, 0x14161a, 0, footH / 2, 0, { roughness: 0.65 });
  addBox(g, baseW * 0.7, footH, baseD, 0x14161a, 0, footH / 2, 0, { roughness: 0.65 });

  const midGeo = buildRoundedPlateWithHoles({
    width: baseW,
    depth: baseD,
    yMin: footH,
    yMax: stepY,
    radius: Math.min(2.2, baseW * 0.07),
    curveSegments: 8,
  });
  g.add(new THREE.Mesh(midGeo, darkPlastic));

  const topThickness = Math.min(2.2, (h - stepY) * 0.2);
  const bodyGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: stepY,
    yMax: h - topThickness,
    radius: Math.min(3.2, w * 0.08, d * 0.08),
    curveSegments: 10,
  });
  g.add(new THREE.Mesh(bodyGeo, topPlastic));

  const holeR = Math.min(w, d) * 0.38;
  const faceGeo = buildRoundedSquareFaceWithHole(
    w,
    d,
    Math.min(3.2, w * 0.08, d * 0.08),
    holeR,
    topThickness
  );
  const faceMesh = new THREE.Mesh(faceGeo, topPlastic);
  faceMesh.position.set(0, h - topThickness, 0);
  g.add(faceMesh);

  const wellFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(holeR, holeR, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.7 })
  );
  wellFloor.position.set(0, h - topThickness + 0.1, 0);
  g.add(wellFloor);

  const surroundGeo = new THREE.TorusGeometry(holeR * 0.81, holeR * 0.125, 14, 36);
  surroundGeo.rotateX(Math.PI / 2);
  surroundGeo.scale(1, 0.72, 1);
  const surround = new THREE.Mesh(
    surroundGeo,
    new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.36, metalness: 0.12 })
  );
  surround.position.set(0, h - topThickness * 0.55, 0);
  g.add(surround);

  const rimGeo = new THREE.TorusGeometry(holeR, 0.55, 10, 36);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(
    rimGeo,
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.42 })
  );
  rim.position.set(0, h - 0.1, 0);
  g.add(rim);

  const domeGeo = new THREE.SphereGeometry(holeR * 0.53, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  domeGeo.scale(1, 0.56, 1);
  const dome = new THREE.Mesh(
    domeGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x040507,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  dome.position.set(0, h - topThickness * 0.75, 0);
  g.add(dome);

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.65 });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.7 - i * 0.2, 1.7 - i * 0.2, 1.0, 12), bootMat);
    ring.rotation.z = Math.PI / 2;
    ring.position.set(baseW / 2 + 0.8 + i * 1.3, stepY * 0.78, 0);
    g.add(ring);
  }

  addPort('wire_out', 'Speaker Cable', 0x94a3b8, [baseW / 2 + 4.4, stepY * 0.78, 0], [1, 0, 0]);
}