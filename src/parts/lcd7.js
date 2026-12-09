import * as THREE from 'three';
import { addBox, buildMountingEarGeometry } from './helpers.js';
import { createKaliScreenTexture } from './textures/lcd5Textures.js';

export const meta = {
  type: 'lcd7',
  label: '7.0" IPS HDMI Touchscreen',
  defaultName: '7" IPS LCD',
  defaultMount: 'lid',
  dims: { w: 165.0, d: 121.0, h: 7.8 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const panelD = d * 0.825;
  const pcbH = 1.8;
  const earD = Math.max(4, (d - panelD) / 2);
  const earW = 13.0;
  const earMat = new THREE.MeshStandardMaterial({ color: 0x074888, roughness: 0.42, metalness: 0.18 });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 });

  addBox(g, w, pcbH, panelD, 0x074888, 0, pcbH / 2, 0, { roughness: 0.42 });

  [
    { x: -w / 2 + earW * 0.6, z: -panelD / 2, front: false },
    { x: w / 2 - earW * 0.6, z: -panelD / 2, front: false },
    { x: -w / 2 + earW * 0.6, z: panelD / 2, front: true },
    { x: w / 2 - earW * 0.6, z: panelD / 2, front: true },
  ].forEach((es) => {
    const { geo, holeZ } = buildMountingEarGeometry(earW, earD, pcbH, 1.9, es.front);
    const ear = new THREE.Mesh(geo, earMat);
    ear.position.set(es.x, 0, es.z);
    g.add(ear);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.4, 16), screwMat);
    head.position.set(es.x, pcbH + 0.7, es.z + holeZ);
    g.add(head);
  });

  const glassH = Math.max(2.5, h - pcbH);
  addBox(g, w, glassH, panelD, 0x0f1115, 0, pcbH + glassH / 2, 0, { roughness: 0.22 });

  const kaliTex = createKaliScreenTexture();
  const screenGeo = new THREE.PlaneGeometry(w - 11.0, panelD - 11.0);
  screenGeo.rotateX(-Math.PI / 2);
  const screenMat = new THREE.MeshStandardMaterial({
    map: kaliTex,
    emissiveMap: kaliTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.16,
  });
  screenMat.userData.nominalEmissive = 0.45;
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, pcbH + glassH + 0.05, 0);
  g.add(screenMesh);
  g.userData.screenMat = screenMat;

  const portY = -1.6;
  addBox(g, 12.0, 4.4, 15.5, 0xcbd5e1, w / 2 - 4.5, portY, -panelD * 0.24, { metalness: 0.85 });
  addBox(g, 8.0, 2.8, 8.2, 0xd4d4d8, w / 2 - 2.8, portY + 0.4, 0, { metalness: 0.85 });
  addBox(g, 8.0, 2.8, 8.2, 0xd4d4d8, w / 2 - 2.8, portY + 0.4, panelD * 0.16, { metalness: 0.85 });
  addBox(g, 11.0, 4.2, 6.4, 0x16a34a, w / 2 - 4.4, portY, panelD * 0.34);

  addPort('hdmi_in', 'HDMI In', 0x38bdf8, [w / 2 + 1.8, portY, -panelD * 0.24], [1, 0, 0]);
  addPort('usb_touch', 'Micro-USB Touch', 0x60a5fa, [w / 2 + 1.2, portY + 0.4, 0], [1, 0, 0]);
  addPort('usb_pwr', 'Micro-USB Power', 0xef4444, [w / 2 + 1.2, portY + 0.4, panelD * 0.16], [1, 0, 0]);
  addPort('audio_out', '3.5mm Audio Jack', 0xa855f7, [w / 2 + 2.2, portY, panelD * 0.34], [1, 0, 0]);
}