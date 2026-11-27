import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'nrf24',
  label: 'nRF24L01+ PA+LNA (SMA)',
  defaultName: 'nRF24L01+ PA+LNA',
  defaultMount: 'base',
  dims: { w: 41.0, d: 15.0, h: 16.5 },
};

// 2x4 Header Pins at -X end: 2 columns along X (col 0 = outer -X, col 1 = inner),
// 4 pins across the narrow 15mm width (row 0..3 along Z)
export const NRF24_PINS = [
  { id: 'gnd', label: 'GND', signal: 'GND', voltage: 0, col: 0, row: 0 },
  { id: 'ce', label: 'CE', signal: 'GPIO', voltage: 3.3, col: 0, row: 1 },
  { id: 'sck', label: 'SCK', signal: 'SPI_SCK', voltage: 3.3, col: 0, row: 2 },
  { id: 'miso', label: 'MISO', signal: 'SPI_MISO', voltage: 3.3, col: 0, row: 3 },
  { id: 'vcc', label: 'VCC (3.3V)', signal: 'VCC_3V3', voltage: 3.3, col: 1, row: 0 },
  { id: 'csn', label: 'CSN', signal: 'SPI_CS', voltage: 3.3, col: 1, row: 1 },
  { id: 'mosi', label: 'MOSI', signal: 'SPI_MOSI', voltage: 3.3, col: 1, row: 2 },
  { id: 'irq', label: 'IRQ', signal: 'GPIO_IN', voltage: 3.3, col: 1, row: 3 },
];

function createNrfTopSilkscreen() {
  const W = 820;
  const H = 300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2b2f38';
  for (let vx = 190; vx < 710; vx += 34) {
    for (let vy = 26; vy < H - 20; vy += 34) {
      ctx.beginPath();
      ctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gold solder pads for 2x4 header (2 cols along X, 4 rows across Z)
  for (let c = 0; c < 2; c++) {
    for (let r = 0; r < 4; r++) {
      const px = 44 + c * 50.8;
      const py = 74 + r * 50.8;
      ctx.fillStyle = '#d4af37';
      if (c === 0 && r === 0) {
        ctx.fillRect(px - 14, py - 14, 28, 28);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('HW-237', 22, 28);
  ctx.font = '600 14px monospace';
  ctx.fillText('U1', 355, 68);
  ctx.fillText('Y1', 280, 240);
  ctx.fillText('U2', 520, 128);
  ctx.fillText('102', 512, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createNrfBottomSilkscreen() {
  const W = 820;
  const H = 300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NRF24L01+PA+LNA', W * 0.58, H * 0.45);
  ctx.font = '600 16px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('2.4GHz 20dBm Transceiver', W * 0.58, H * 0.62);

  ctx.font = '700 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  const rowLabelsOuter = ['GND', 'CE', 'SCK', 'MISO'];
  const rowLabelsInner = ['VCC', 'CSN', 'MOSI', 'IRQ'];
  for (let r = 0; r < 4; r++) {
    const py = 78 + r * 50.8;
    ctx.fillText(rowLabelsOuter[r], 6, py);
    ctx.fillText(rowLabelsInner[r], 120, py);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const { w, d } = dims;
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const pitch = 2.54;
  const pinLen = 6.2;
  const pcbY = pinLen;
  const pcbH = 1.6;

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 });
  const solderMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 });
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62 });
  const ptfeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.85 });

  const matCache = new Map();
  const getMat = (hex) => {
    if (!matCache.has(hex)) matCache.set(hex, createPinMaterial(hex));
    return matCache.get(hex);
  };

  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: pcbY,
    yMax: pcbY + pcbH,
    radius: 0.6,
    curveSegments: 6,
  });
  g.add(new THREE.Mesh(pcbGeo, new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 })));

  const topPlane = new THREE.PlaneGeometry(w - 0.3, d - 0.3);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({ map: createNrfTopSilkscreen(), roughness: 0.45 })
  );
  topFace.position.set(0, pcbY + pcbH + 0.03, 0);
  g.add(topFace);

  const botPlane = new THREE.PlaneGeometry(w - 0.3, d - 0.3);
  botPlane.rotateX(Math.PI / 2);
  botPlane.rotateY(Math.PI);
  const botFace = new THREE.Mesh(
    botPlane,
    new THREE.MeshStandardMaterial({ map: createNrfBottomSilkscreen(), roughness: 0.48 })
  );
  botFace.position.set(0, pcbY - 0.03, 0);
  g.add(botFace);

  [-d / 2 + 1.4, d / 2 - 1.4].forEach((hz) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, pcbH + 0.08, 12), brassMat);
    ring.position.set(w / 2 - 1.4, pcbY + pcbH / 2, hz);
    g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, pcbH + 0.14, 10), darkMat);
    hole.position.set(w / 2 - 1.4, pcbY + pcbH / 2, hz);
    g.add(hole);
  });

  // 2x4 Downward Male Pin Header (2 cols along X, 4 pins across Z)
  // Colored pins hang downward (-Y); top of PCB only shows silver solder domes & tiny pin tips
  const pinStartX = -w / 2 + 2.2;
  const topY = pcbY + pcbH;
  const totalPinH = topY + 0.25 + lift;
  const pinCenterY = topY - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);
  const botTipGeo = new THREE.ConeGeometry(0.36, 0.45, 4);
  const topTipGeo = new THREE.ConeGeometry(0.26, 0.36, 4);
  const solderConeGeo = new THREE.ConeGeometry(0.88, 1.0, 12);

  const shroud = new THREE.Mesh(new THREE.BoxGeometry(2 * pitch + 0.4, 2.5, 4 * pitch + 0.4), plasticMat);
  shroud.position.set(pinStartX + 0.5 * pitch, pcbY - 1.25, 0);
  g.add(shroud);

  NRF24_PINS.forEach((p) => {
    const col = getSignalPinColor(p.signal);
    const pMat = getMat(col);
    const px = pinStartX + p.col * pitch;
    const pz = (p.row - 1.5) * pitch;

    // Hanging colored pin shaft (stops inside top of PCB)
    const pin = new THREE.Mesh(pinGeo, pMat);
    pin.position.set(px, pinCenterY, pz);
    g.add(pin);

    // Tapered bottom pin tip
    const botTip = new THREE.Mesh(botTipGeo, pMat);
    botTip.rotation.x = Math.PI;
    botTip.rotation.y = Math.PI / 4;
    botTip.position.set(px, -0.45 - lift, pz);
    g.add(botTip);

    // Top-side shiny silver solder fillet + tiny silver pin tip
    const dome = new THREE.Mesh(solderConeGeo, solderMat);
    dome.position.set(px, topY + 0.48, pz);
    g.add(dome);

    const topTip = new THREE.Mesh(topTipGeo, solderMat);
    topTip.rotation.y = Math.PI / 4;
    topTip.position.set(px, topY + 1.0, pz);
    g.add(topTip);

    // DuPont port on the BOTTOM of the hanging pin (wires exit downward [0, -1, 0])
    addPort(`pin_${p.id}`, p.label, col, [px, 0.2, pz], [0, -1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 1.05,
      hitLength: 4.6,
      hitOffsetY: 2.0,
      pinMeta: {
        name: p.label,
        signal: p.signal,
        voltage: p.voltage,
        breadboardOffset: [p.col - 0.5, p.row - 1.5],
      },
    });
  });

  // 2x4 Socket-Mating Port placed at the -X edge of the shroud so it never blocks the 8 pins
  addPort(
    'nrf_header_2x4',
    '2×4 Header Plug (to Socket)',
    0x38bdf8,
    [-w / 2 + 0.2, pcbY - 1.25, 0],
    [-1, 0, 0],
    {
      kind: 'header_2x4',
      sphereRadius: 1.05,
      pinMeta: { signal: 'NRF24_BUS', voltage: 3.3 },
    }
  );

  // nRF24L01+ QFN-20 IC, 16MHz Crystal, RFX2401C PA/LNA
  addBox(g, 4.0, 0.85, 4.0, 0x181a1f, -3.2, pcbY + pcbH + 0.425, -1.8, { roughness: 0.38 });
  addBox(g, 3.2, 0.55, 2.5, 0xc29b61, -6.8, pcbY + pcbH + 0.275, 2.8, { roughness: 0.4 });
  addBox(g, 2.9, 0.35, 2.2, 0xd4d4d8, -6.8, pcbY + pcbH + 0.72, 2.8, { metalness: 0.85, roughness: 0.22 });
  addBox(g, 3.0, 0.85, 3.0, 0x181a1f, 5.8, pcbY + pcbH + 0.425, 0.4, { roughness: 0.38 });

  const smdLayout = [
    [-8.0, -2.8, 1.4, 0.8, 0xb45309],
    [-8.0, -0.9, 1.4, 0.8, 0xb45309],
    [-5.0, -5.2, 1.5, 0.8, 0xd6d3d1],
    [-2.5, -5.2, 1.5, 0.8, 0xb45309],
    [0.8, -4.6, 1.4, 0.8, 0xd6d3d1],
    [1.8, -0.4, 1.5, 0.9, 0x27272a],
    [1.8, 1.6, 1.5, 0.9, 0xd6d3d1],
    [3.8, -3.5, 1.4, 0.8, 0xb45309],
    [6.2, -3.6, 1.5, 0.8, 0xd6d3d1],
    [6.2, 4.2, 1.5, 0.8, 0x27272a],
    [9.4, -2.8, 1.5, 0.8, 0xb45309],
    [9.4, 2.8, 1.5, 0.8, 0xd6d3d1],
  ];
  smdLayout.forEach(([sx, sz, sw, sd, scol]) => {
    addBox(g, sw, 0.65, sd, scol, sx, pcbY + pcbH + 0.325, sz, { roughness: 0.36 });
  });

  // Gold Right-Angle / Edge-Launch SMA Female Connector (+X end)
  const smaBaseX = w / 2 - 3.6;
  const smaCy = pcbY + pcbH + 3.2;

  addBox(g, 6.4, 1.1, 6.4, 0xeab308, smaBaseX, pcbY + pcbH + 0.55, 0, { metalness: 0.9, roughness: 0.22 });
  addBox(g, 6.2, 6.4, 6.2, 0xeab308, smaBaseX, smaCy, 0, { metalness: 0.9, roughness: 0.2 });

  [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, pcbH + 0.8, 8), brassMat);
    leg.position.set(smaBaseX + lx, pcbY + pcbH / 2 - 0.1, lz);
    g.add(leg);
  });

  const barrelLen = 7.8;
  const barrelCx = w / 2 + barrelLen / 2 - 0.5;
  const barrelCore = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, barrelLen, 20), brassMat);
  barrelCore.rotation.z = Math.PI / 2;
  barrelCore.position.set(barrelCx, smaCy, 0);
  g.add(barrelCore);

  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.22, 8, 20), brassMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(w / 2 + 0.3 + i * 0.95, smaCy, 0);
    g.add(ring);
  }

  const ptfe = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.8, 16), ptfeMat);
  ptfe.rotation.z = Math.PI / 2;
  ptfe.position.set(w / 2 + barrelLen - 0.8, smaCy, 0);
  g.add(ptfe);

  const socketBore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.95, 12), darkMat);
  socketBore.rotation.z = Math.PI / 2;
  socketBore.position.set(w / 2 + barrelLen - 0.75, smaCy, 0);
  g.add(socketBore);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.36, 10, 20), brassMat);
  rim.rotation.y = Math.PI / 2;
  rim.position.set(w / 2 + barrelLen - 0.5, smaCy, 0);
  g.add(rim);

  addPort('rf_sma', 'SMA Antenna Port', 0xfacc15, [w / 2 + barrelLen - 0.5, smaCy, 0], [1, 0, 0], {
    kind: 'sma',
    pinMeta: { signal: 'RF_2G4', impedance: 50 },
  });
}