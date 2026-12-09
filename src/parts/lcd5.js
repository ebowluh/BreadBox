import * as THREE from 'three';
import { addBox, buildMountingEarGeometry } from './helpers.js';
import { createKaliScreenTexture, createLcdBackPcbTexture } from './textures/lcd5Textures.js';

export const meta = {
  type: 'lcd5',
  label: 'Hosyond 5" IPS LCD',
  defaultName: '5" IPS LCD',
  defaultMount: 'lid',
  dims: { w: 121.2, d: 95.3, h: 7.1 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const panelD = d * 0.815;
  const pcbH = Math.min(1.8, h * 0.26);
  const earD = Math.max(4, (d - panelD) / 2);
  const earW = Math.min(11.5, w * 0.1);
  const earMat = new THREE.MeshStandardMaterial({ color: 0x074888, roughness: 0.42, metalness: 0.18 });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 });
  const screwSlotMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });

  addBox(g, w, pcbH, panelD, 0x074888, 0, pcbH / 2, 0, { roughness: 0.42, metalness: 0.15 });

  const pcbBackTex = createLcdBackPcbTexture();
  const pcbBackPlane = new THREE.PlaneGeometry(w - 0.6, panelD - 0.6);
  pcbBackPlane.rotateX(Math.PI / 2);
  pcbBackPlane.rotateY(Math.PI);
  const pcbBackMesh = new THREE.Mesh(
    pcbBackPlane,
    new THREE.MeshStandardMaterial({ map: pcbBackTex, roughness: 0.45, metalness: 0.1 })
  );
  pcbBackMesh.position.set(0, -0.04, 0);
  g.add(pcbBackMesh);

  const earSpecs = [
    { x: -w / 2 + earW * 0.52, z: -panelD / 2, front: false },
    { x: w / 2 - earW * 0.52, z: -panelD / 2, front: false },
    { x: -w / 2 + earW * 0.52, z: panelD / 2, front: true },
    { x: w / 2 - earW * 0.52, z: panelD / 2, front: true },
  ];
  earSpecs.forEach((es) => {
    const { geo, holeZ } = buildMountingEarGeometry(earW, earD, pcbH, 1.85, es.front);
    const ear = new THREE.Mesh(geo, earMat);
    ear.position.set(es.x, 0, es.z);
    g.add(ear);

    const sx = es.x;
    const sz = es.z + holeZ;

    const washer = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.4, 16), screwMat);
    washer.position.set(sx, pcbH + 0.2, sz);
    g.add(washer);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 1.5, 16), screwMat);
    head.position.set(sx, pcbH + 1.15, sz);
    g.add(head);

    const recess = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 6), screwSlotMat);
    recess.position.set(sx, pcbH + 1.85, sz);
    g.add(recess);

    const shaftLen = pcbH + 4.8;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, shaftLen, 12), screwMat);
    shaft.position.set(sx, pcbH - shaftLen / 2, sz);
    g.add(shaft);
  });

  const glassH = Math.max(2.2, h - pcbH);
  addBox(g, w, glassH, panelD, 0x0f1115, 0, pcbH + glassH / 2, 0, { roughness: 0.25, metalness: 0.1 });

  const screenW = Math.max(10, w - 9.0);
  const screenD = Math.max(10, panelD - 9.5);
  const kaliTex = createKaliScreenTexture();
  const screenGeo = new THREE.PlaneGeometry(screenW, screenD);
  screenGeo.rotateX(-Math.PI / 2);
  const screenMat = new THREE.MeshStandardMaterial({
    map: kaliTex,
    emissiveMap: kaliTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.05,
  });
  screenMat.userData.nominalEmissive = 0.45;
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, pcbH + glassH + 0.05, -0.4);
  g.add(screenMesh);
  g.userData.screenMat = screenMat;

  const portBaseY = -1.6;
  addBox(g, 11.5, 4.2, 15.2, 0xcbd5e1, w / 2 - 4.2, portBaseY, -panelD * 0.22, { metalness: 0.85, roughness: 0.25 });
  addBox(g, 1.6, 2.6, 12.2, 0x09090b, w / 2 + 1.0, portBaseY, -panelD * 0.22);

  addBox(g, 7.5, 2.6, 7.8, 0xd4d4d8, w / 2 - 2.6, portBaseY + 0.5, panelD * 0.02, { metalness: 0.85 });
  addBox(g, 7.5, 2.6, 7.8, 0xd4d4d8, w / 2 - 2.6, portBaseY + 0.5, panelD * 0.14, { metalness: 0.85 });

  addBox(g, 12.0, 4.5, 6.4, 0x16a34a, w / 2 - 4.6, portBaseY, panelD * 0.34, { roughness: 0.45 });
  const jackRing = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 1.6, 14),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85 })
  );
  jackRing.rotation.z = Math.PI / 2;
  jackRing.position.set(w / 2 + 1.6, portBaseY, panelD * 0.34);
  g.add(jackRing);

  for (let i = 0; i < 5; i++) {
    const bz = -panelD * 0.24 + i * (panelD * 0.125);
    addBox(g, 4.4, 1.6, 4.6, 0xd4d4d8, -w / 2 + 4.2, -0.8, bz, { metalness: 0.7 });
    addBox(g, 2.4, 2.0, 2.4, 0xfacc15, -w / 2 + 3.6, -1.0, bz, { roughness: 0.4 });
  }

  addPort('hdmi_in', 'HDMI In', 0x38bdf8, [w / 2 + 1.8, portBaseY, -panelD * 0.22], [1, 0, 0]);
  addPort('usb_touch', 'Micro-USB Touch', 0x60a5fa, [w / 2 + 1.2, portBaseY + 0.5, panelD * 0.02], [1, 0, 0]);
  addPort('usb_pwr', 'Micro-USB Power', 0xef4444, [w / 2 + 1.2, portBaseY + 0.5, panelD * 0.14], [1, 0, 0]);
  addPort('audio_out', '3.5mm Audio Jack', 0xa855f7, [w / 2 + 2.4, portBaseY, panelD * 0.34], [1, 0, 0]);
}