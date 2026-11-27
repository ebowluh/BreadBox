import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'nrf24_socket',
  label: 'nRF24L01+ 3.3V Socket Adapter',
  defaultName: 'nRF24 Socket Breakout',
  defaultMount: 'base',
  dims: { w: 26.0, d: 18.5, h: 12.2 },
};

export const SOCKET_JUMPER_PINS = [
  { id: 'ce', label: 'CE', signal: 'GPIO', voltage: 3.3, col: 0, row: 0 },
  { id: 'csn', label: 'CSN', signal: 'SPI_CS', voltage: 3.3, col: 0, row: 1 },
  { id: 'sck', label: 'SCK', signal: 'SPI_SCK', voltage: 3.3, col: 1, row: 0 },
  { id: 'mosi', label: 'MOSI', signal: 'SPI_MOSI', voltage: 3.3, col: 1, row: 1 },
  { id: 'miso', label: 'MISO', signal: 'SPI_MISO', voltage: 3.3, col: 2, row: 0 },
  { id: 'irq', label: 'IRQ', signal: 'GPIO_IN', voltage: 3.3, col: 2, row: 1 },
  { id: 'gnd', label: 'GND', signal: 'GND', voltage: 0, col: 3, row: 0 },
  { id: 'vcc', label: 'VCC (5V In)', signal: 'VCC_5V', voltage: 5.0, col: 3, row: 1 },
];

function createSocketTopSilkscreen() {
  const W = 520;
  const H = 370;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 76, 118, 218);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NRF24L01', 210, 185);

  ctx.font = '700 16px monospace';
  ctx.fillText('IRQ', 28, 108);
  ctx.fillText('MI', 28, 160);
  ctx.fillText('MO', 28, 212);
  ctx.fillText('CSN', 28, 264);

  ctx.fillText('VCC', 110, 52);
  ctx.fillText('GND', 110, H - 36);

  ctx.fillText('VCC', 468, 46);
  ctx.fillText('GND', 468, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const { w, d } = dims;
  const pcbH = 1.6;
  const pitch = 2.54;

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.22 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.88 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 });

  const matCache = new Map();
  const getMat = (hex) => {
    if (!matCache.has(hex)) matCache.set(hex, createPinMaterial(hex));
    return matCache.get(hex);
  };

  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: 0,
    yMax: pcbH,
    radius: 0.8,
    curveSegments: 6,
  });
  g.add(new THREE.Mesh(pcbGeo, new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 })));

  const topPlane = new THREE.PlaneGeometry(w - 0.3, d - 0.3);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({ map: createSocketTopSilkscreen(), roughness: 0.45 })
  );
  topFace.position.set(0, pcbH + 0.03, 0);
  g.add(topFace);

  [-d / 2 + 2.2, d / 2 - 2.2].forEach((mz) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, pcbH + 0.08, 14), silverMat);
    ring.position.set(-w / 2 + 2.2, pcbH / 2, mz);
    g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, pcbH + 0.14, 12), darkMat);
    hole.position.set(-w / 2 + 2.2, pcbH / 2, mz);
    g.add(hole);
  });

  // 2x4 Female Socket Header (-X side) for nRF24L01+ module
  const sockX = -w / 2 + 5.8;
  const sockH = 8.5;
  addBox(g, 5.4, sockH, 10.6, 0x111317, sockX, pcbH + sockH / 2, 0, { roughness: 0.58 });

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const hx = sockX + (r - 0.5) * pitch;
      const hz = (c - 1.5) * pitch;
      const cavity = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.4, 1.15), darkMat);
      cavity.position.set(hx, pcbH + sockH - 0.65, hz);
      g.add(cavity);
      const contact = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.6), bronzeMat);
      contact.position.set(hx, pcbH + sockH - 0.85, hz);
      g.add(contact);
    }
  }

  addPort('nrf_socket', 'nRF24L01+ 2×4 Socket', 0x38bdf8, [sockX, pcbH + sockH, 0], [0, 1, 0], {
    kind: 'header_2x4',
    sphereRadius: 1.5,
    pinMeta: { signal: 'NRF24_BUS', voltage: 3.3 },
  });

  // 2x4 Upright Male Jumper Header
  const hdrX = 0.6;
  const hdrZ = 2.0;
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(2 * pitch + 0.4, 2.5, 4 * pitch + 0.4), housingMat);
  shroud.position.set(hdrX, pcbH + 1.25, hdrZ);
  g.add(shroud);

  const pinGeo = new THREE.BoxGeometry(0.64, 8.4, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.5, 4);

  SOCKET_JUMPER_PINS.forEach((p) => {
    const col = getSignalPinColor(p.signal);
    const pMat = getMat(col);
    const px = hdrX + (p.row - 0.5) * pitch;
    const pz = hdrZ + (p.col - 1.5) * pitch;

    const pin = new THREE.Mesh(pinGeo, pMat);
    pin.position.set(px, pcbH + 4.2, pz);
    g.add(pin);

    const tip = new THREE.Mesh(tipGeo, pMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.set(px, pcbH + 8.6, pz);
    g.add(tip);

    addPort(`pin_${p.id}`, p.label, col, [px, pcbH + 8.6, pz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 1.05,
      hitLength: 7.4,
      hitOffsetY: -3.4,
      pinMeta: { name: p.label, signal: p.signal, voltage: p.voltage },
    });
  });

  // Separate 1x2 Power Header (VCC, GND)
  const pwrX = w / 2 - 2.6;
  const pwrZ = -d / 2 + 4.2;
  const pwrShroud = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 5.2), housingMat);
  pwrShroud.position.set(pwrX, pcbH + 1.25, pwrZ);
  g.add(pwrShroud);

  [
    { id: 'pwr_vcc', label: 'Power VCC (5V)', signal: 'VCC_5V', dz: -1.27, v: 5.0 },
    { id: 'pwr_gnd', label: 'Power GND', signal: 'GND', dz: 1.27, v: 0 },
  ].forEach((pp) => {
    const col = getSignalPinColor(pp.signal);
    const pMat = getMat(col);
    const pin = new THREE.Mesh(pinGeo, pMat);
    pin.position.set(pwrX, pcbH + 4.2, pwrZ + pp.dz);
    g.add(pin);
    const tip = new THREE.Mesh(tipGeo, pMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.set(pwrX, pcbH + 8.6, pwrZ + pp.dz);
    g.add(tip);

    addPort(pp.id, pp.label, col, [pwrX, pcbH + 8.6, pwrZ + pp.dz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 1.05,
      hitLength: 7.4,
      hitOffsetY: -3.4,
      pinMeta: { name: pp.label, signal: pp.signal, voltage: pp.v },
    });
  });

  // AMS1117-3.3 SOT-223 Voltage Regulator & Filter Caps
  const regX = w / 2 - 4.4;
  const regZ = 4.2;
  addBox(g, 3.5, 1.5, 6.5, 0x181a1f, regX, pcbH + 0.75, regZ, { roughness: 0.42 });
  addBox(g, 1.4, 0.65, 3.2, 0xd4d4d8, regX + 2.1, pcbH + 0.325, regZ, { metalness: 0.88, roughness: 0.2 });
  [-2.3, 0, 2.3].forEach((lz) => {
    addBox(g, 1.2, 0.4, 0.75, 0xd4d4d8, regX - 2.0, pcbH + 0.2, regZ + lz, { metalness: 0.85, roughness: 0.22 });
  });

  [
    [0.6, -5.8, 2.0, 1.2, 0xb45309],
    [3.2, -5.8, 2.0, 1.2, 0xb45309],
    [5.8, -5.8, 2.0, 1.2, 0xd6d3d1],
    [5.6, -0.4, 1.8, 1.1, 0xb45309],
  ].forEach(([cx, cz, cw, cd, ccol]) => {
    addBox(g, cw, 0.85, cd, ccol, cx, pcbH + 0.425, cz, { roughness: 0.35 });
  });

  addBox(g, 1.6, 0.55, 0.9, 0xef4444, 5.4, pcbH + 0.275, -3.2, {
    emissive: 0xef4444,
    emissiveIntensity: 0.55,
  });
}