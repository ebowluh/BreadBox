import * as THREE from 'three';
import { addBox } from './helpers.js';

export const meta = {
  type: 'dongle',
  label: 'Rii 2.4G USB Dongle',
  defaultName: 'KB USB Dongle',
  defaultMount: 'base',
  dims: { w: 19.0, d: 14.5, h: 6.5, connector: 'usba' },
};

function makeRoundedRectShape(xMin, xMax, zMin, zMax, rFront, rBack) {
  const s = new THREE.Shape();
  s.moveTo(xMin + rFront, zMin);
  s.lineTo(xMax - rBack, zMin);
  s.quadraticCurveTo(xMax, zMin, xMax, zMin + rBack);
  s.lineTo(xMax, zMax - rBack);
  s.quadraticCurveTo(xMax, zMax, xMax - rBack, zMax);
  s.lineTo(xMin + rFront, zMax);
  s.quadraticCurveTo(xMin, zMax, xMin, zMax - rFront);
  s.lineTo(xMin, zMin + rFront);
  s.quadraticCurveTo(xMin, zMin, xMin + rFront, zMin);
  return s;
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const isUsbC = dims.connector === 'usbc';

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.88,
    roughness: 0.22,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.48,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.6,
    metalness: 0.1,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.9,
    roughness: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.4,
    metalness: 0.35,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  // 1. Sculpted, beveled plastic grip cap (+X side)
  const capW = Math.max(7.2, w * (isUsbC ? 0.42 : 0.41));
  const capFrontX = w / 2 - capW;
  const capBackX = w / 2;
  const bevel = Math.min(0.4, h * 0.12);

  const capShape = makeRoundedRectShape(
    capFrontX + bevel,
    capBackX - bevel,
    -d / 2 + bevel,
    d / 2 - bevel,
    0.7,
    2.2
  );
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: Math.max(0.5, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  capGeo.rotateX(-Math.PI / 2);
  capGeo.translate(0, bevel, 0);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  g.add(capMesh);

  // Front stepped collar where metal connector exits
  addBox(g, 1.1, h * 0.86, d * 0.88, 0x0d0f14, capFrontX + 0.45, h / 2, 0, {
    roughness: 0.55,
  });

  // Top & bottom molded tactile grip ridges
  for (let i = 0; i < 3; i++) {
    const gx = capFrontX + capW * 0.36 + i * 1.45;
    addBox(g, 0.7, 0.28, d * 0.62, 0x0d0f14, gx, h + 0.04, 0, { roughness: 0.65 });
    addBox(g, 0.7, 0.28, d * 0.62, 0x0d0f14, gx, -0.04, 0, { roughness: 0.65 });
  }

  // Subtle Rii top badge accent & RF status LED
  const badgeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, d * 0.46), accentMat);
  badgeMesh.position.set(capBackX - 1.9, h + 0.04, 0);
  g.add(badgeMesh);

  const ledMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 10), ledMat);
  ledMesh.position.set(capBackX - 1.9, h + 0.06, d * 0.32);
  g.add(ledMesh);

  // 2. Metal Plug (-X side)
  const plugLen = Math.max(4.0, w - capW);
  const cy = h / 2;

  if (isUsbC) {
    // Compact stepped USB-C neck + pill-shaped brushed-steel Type-C plug
    const tipLen = Math.min(6.8, plugLen * 0.64);
    const neckLen = Math.max(0.8, plugLen - tipLen);
    const neckCx = capFrontX - neckLen / 2;
    const tipCx = -w / 2 + tipLen / 2;

    if (neckLen > 0.5) {
      const neckW = Math.min(d * 0.72, 10.4);
      const neckH = Math.min(h * 0.72, 4.6);
      const neckCore = new THREE.Mesh(
        new THREE.BoxGeometry(neckLen + 0.4, neckH, neckW - neckH),
        darkMat
      );
      neckCore.position.set(neckCx, cy, 0);
      g.add(neckCore);

      [-(neckW - neckH) / 2, (neckW - neckH) / 2].forEach((sz) => {
        const edge = new THREE.Mesh(
          new THREE.CylinderGeometry(neckH / 2, neckH / 2, neckLen + 0.4, 12),
          darkMat
        );
        edge.rotation.z = Math.PI / 2;
        edge.position.set(neckCx, cy, sz);
        g.add(edge);
      });
    }

    const cH = 2.55;
    const cW = 8.25;
    const cCoreD = cW - cH;

    const tipCore = new THREE.Mesh(new THREE.BoxGeometry(tipLen, cH, cCoreD), metalMat);
    tipCore.position.set(tipCx, cy, 0);
    g.add(tipCore);

    [-cCoreD / 2, cCoreD / 2].forEach((sz) => {
      const edge = new THREE.Mesh(
        new THREE.CylinderGeometry(cH / 2, cH / 2, tipLen, 14),
        metalMat
      );
      edge.rotation.z = Math.PI / 2;
      edge.position.set(tipCx, cy, sz);
      g.add(edge);
    });

    // Dark recessed Type-C throat, tongue & gold contacts
    const throat = new THREE.Mesh(new THREE.BoxGeometry(0.6, cH * 0.62, cW * 0.78), darkMat);
    throat.position.set(-w / 2 + 0.25, cy, 0);
    g.add(throat);

    const cTongue = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, cW * 0.62), tongueMat);
    cTongue.position.set(-w / 2 + 1.5, cy, 0);
    g.add(cTongue);

    const cPins = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.62, cW * 0.5), goldMat);
    cPins.position.set(-w / 2 + 1.7, cy, 0);
    g.add(cPins);

    addPort('usb_plug', 'USB-C 2.4G Plug', 0x38bdf8, [-w / 2, cy, 0], [-1, 0, 0]);
  } else {
    // Realistic hollow brushed-steel USB-A plug with cutout windows, tongue & gold contacts
    const pH = Math.min(4.5, h * 0.72);
    const pD = Math.min(12.0, d * 0.84);
    const wallT = 0.42;
    const plugCx = -w / 2 + plugLen / 2;

    // Top & bottom shroud plates
    [-1, 1].forEach((dirY) => {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(plugLen + 0.3, wallT, pD),
        metalMat
      );
      plate.position.set(plugCx + 0.15, cy + dirY * (pH / 2 - wallT / 2), 0);
      g.add(plate);

      // Pair of square retention cutouts on top & bottom
      [-pD * 0.24, pD * 0.24].forEach((wz) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.1), darkMat);
        win.position.set(-w / 2 + plugLen * 0.36, cy + dirY * (pH / 2 - 0.04), wz);
        g.add(win);
      });
    });

    // Left & right shroud side walls
    [-1, 1].forEach((dirZ) => {
      const side = new THREE.Mesh(
        new THREE.BoxGeometry(plugLen + 0.3, pH, wallT),
        metalMat
      );
      side.position.set(plugCx + 0.15, cy, dirZ * (pD / 2 - wallT / 2));
      g.add(side);
    });

    // Dark recessed interior backing
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(plugLen * 0.55, pH - wallT * 2, pD - wallT * 2),
      darkMat
    );
    cavity.position.set(capFrontX - plugLen * 0.275, cy, 0);
    g.add(cavity);

    // Internal plastic tongue & 4 gold USB contact strips
    const tongueLen = plugLen * 0.78;
    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(tongueLen, 1.35, pD - 2.1),
      tongueMat
    );
    tongue.position.set(-w / 2 + tongueLen / 2 + 0.45, cy - 0.55, 0);
    g.add(tongue);

    [-3.1, -1.05, 1.05, 3.1].forEach((pz) => {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(tongueLen * 0.62, 0.16, 0.9), goldMat);
      pin.position.set(-w / 2 + tongueLen * 0.45 + 0.5, cy + 0.14, pz);
      g.add(pin);
    });

    addPort('usb_plug', 'USB 2.4G Plug', 0x3b82f6, [-w / 2, cy, 0], [-1, 0, 0]);
  }
}