import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { createRiiK06Textures } from './textures/keyboardTextures.js';

export const meta = {
  type: 'keyboard',
  label: 'Rii Mini K06 Keyboard',
  defaultName: 'Rii K06 KB',
  defaultMount: 'base',
  dims: { w: 149.9, d: 58.4, h: 10.2 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const r = Math.max(2.0, Math.min(5.5, w * 0.04, d * 0.12));
  const silverH = Math.min(2.2, h * 0.22);
  const bodyH = Math.max(2.0, h - 0.6);

  const trimGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: h * 0.2,
    yMax: h * 0.2 + silverH,
    radius: r,
    curveSegments: 10,
  });
  g.add(
    new THREE.Mesh(
      trimGeo,
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.45, roughness: 0.35 })
    )
  );

  const bodyGeo = buildRoundedPlateWithHoles({
    width: w - 0.8,
    depth: d - 0.8,
    yMin: 0,
    yMax: bodyH,
    radius: Math.max(1.5, r - 0.4),
    curveSegments: 10,
  });
  g.add(
    new THREE.Mesh(
      bodyGeo,
      new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.6, metalness: 0.08 })
    )
  );

  const { colorTex, bumpTex } = createRiiK06Textures();
  const topGeo = new THREE.PlaneGeometry(w - 2.2, d - 2.2);
  topGeo.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topGeo,
    new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.75,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  topFace.position.set(0, bodyH + 0.04, 0);
  g.add(topFace);

  addBox(g, 8.5, 3.0, 2.0, 0x94a3b8, 0, h * 0.45, -d / 2 + 0.4, { metalness: 0.75 });

  addPort('usbc_chg', 'USB-C Charge', 0xef4444, [0, h * 0.5, -d / 2], [0, 0, -1]);
}