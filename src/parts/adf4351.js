import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'adf4351',
  label: 'ADF4351 Frequency Synthesizer / Hopper',
  defaultName: 'ADF4351 Eval Board',
  defaultMount: 'base',
  dims: { w: 65.0, d: 48.0, h: 14.0 },
};

// 2x5 (10-Pin) Control & SPI Header (matches ADF435X EVAL Board silkscreen)
// Inner row (-X side of header): GND, CE, LE, CLK, LD
// Outer row (+X side of header): 3V3, GND, DAT, MUX, PDR
export const ADF4351_HEADER_PINS = [
  { id: 'gnd1', label: 'GND', signal: 'GND', voltage: 0, col: 0, row: 0 },
  { id: 'ce', label: 'CE (Chip Enable)', signal: 'GPIO', voltage: 3.3, col: 0, row: 1 },
  { id: 'le', label: 'LE (Latch Enable)', signal: 'SPI_CS', voltage: 3.3, col: 0, row: 2 },
  { id: 'clk', label: 'CLK (SPI Clock)', signal: 'SPI_SCK', voltage: 3.3, col: 0, row: 3 },
  { id: 'ld', label: 'LD (Lock Detect)', signal: 'GPIO_IN', voltage: 3.3, col: 0, row: 4 },
  { id: 'v3v3', label: '3V3 Out/In', signal: 'VCC_3V3', voltage: 3.3, col: 1, row: 0 },
  { id: 'gnd2', label: 'GND', signal: 'GND', voltage: 0, col: 1, row: 1 },
  { id: 'dat', label: 'DAT (SPI MOSI)', signal: 'SPI_MOSI', voltage: 3.3, col: 1, row: 2 },
  { id: 'mux', label: 'MUXOUT', signal: 'SPI_MISO', voltage: 3.3, col: 1, row: 3 },
  { id: 'pdr', label: 'PDRF (RF Mute)', signal: 'RESET', voltage: 3.3, col: 1, row: 4 },
];

function createAdfTopSilkscreen() {
  const W = 1024;
  const H = 756;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Matte black solder mask
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  // Subtle dark copper pours & RF microstrip traces
  ctx.strokeStyle = '#1e222a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(460, 395);
  ctx.lineTo(15, 265);
  ctx.moveTo(460, 415);
  ctx.lineTo(15, 495);
  ctx.moveTo(520, 445);
  ctx.lineTo(1005, 545);
  ctx.stroke();

  // Board title & revision silkscreen
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ADF435X EVAL Board', 450, 72);
  ctx.font = '700 22px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('NWDZ 160824', 450, 108);

  // SMA port labels
  ctx.font = '700 24px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('OUT-', 72, 232);
  ctx.fillText('OUT+', 72, 535);

  ctx.textAlign = 'right';
  ctx.fillText('MCLK', 936, 488);

  // DC Barrel jack label & center-positive diagram
  ctx.textAlign = 'center';
  ctx.font = '700 20px monospace';
  ctx.fillText('DC5-9V', 705, 62);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(650, 152, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillText('+', 650, 159);
  ctx.beginPath();
  ctx.moveTo(661, 152);
  ctx.lineTo(682, 152);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(693, 152, 11, -Math.PI * 0.7, Math.PI * 0.7);
  ctx.stroke();
  ctx.fillText('-', 720, 159);

  // 2x5 Header pinout labels
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'right';
  const leftLabels = ['GND', 'CE', 'LE', 'CLK', 'LD'];
  leftLabels.forEach((lbl, idx) => {
    ctx.fillText(lbl, 725, 250 + idx * 41);
  });
  ctx.textAlign = 'left';
  const rightLabels = ['3V3', 'GND', 'DAT', 'MUX', 'PDR'];
  rightLabels.forEach((lbl, idx) => {
    ctx.fillText(lbl, 865, 250 + idx * 41);
  });

  // Component designators
  ctx.font = '600 15px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('U1', 435, 455);
  ctx.fillText('U2', 595, 235);
  ctx.fillText('X1', 795, 635);
  ctx.fillText('C14', 525, 195);
  ctx.fillText('C28', 655, 195);
  ctx.fillText('R12', 415, 78);
  ctx.fillText('D2', 490, 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAdfBottomSilkscreen() {
  const W = 1024;
  const H = 756;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  // Thermal ground via stitching matrix under U1
  ctx.fillStyle = '#d4d4d8';
  for (let gx = -1; gx <= 1; gx++) {
    for (let gy = -1; gy <= 1; gy++) {
      ctx.beginPath();
      ctx.arc(540 + gx * 18, 390 + gy * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Backside termination resistor pads
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 16px monospace';
  ctx.textAlign = 'center';
  ['R1', 'R2', 'R14', 'R15', 'R16'].forEach((rLbl, i) => {
    const rx = 250 + i * 38;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(rx - 10, 620, 20, 32);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(rLbl, rx, 608);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addEdgeLaunchSma(parent, xEdge, yCenter, zPos, dirX, matCache) {
  const { brassMat, ptfeMat, darkMat } = matCache;
  const bodyW = 2.4;
  const flangeSize = 6.4;

  // Square gold mounting flange at PCB edge
  const flange = new THREE.Mesh(new THREE.BoxGeometry(bodyW, flangeSize, flangeSize), brassMat);
  flange.position.set(xEdge + dirX * (bodyW / 2), yCenter, zPos);
  parent.add(flange);

  // Edge-launch solder legs straddling top & bottom of PCB
  const legLen = 4.6;
  const legW = 1.05;
  [-2.2, 0, 2.2].forEach((lz) => {
    const topLeg = new THREE.Mesh(new THREE.BoxGeometry(legLen, 0.55, legW), brassMat);
    topLeg.position.set(xEdge - dirX * (legLen / 2 - 0.4), yCenter + 1.08, zPos + lz);
    parent.add(topLeg);

    const botLeg = new THREE.Mesh(new THREE.BoxGeometry(legLen, 0.55, legW), brassMat);
    botLeg.position.set(xEdge - dirX * (legLen / 2 - 0.4), yCenter - 1.08, zPos + lz);
    parent.add(botLeg);
  });

  // Threaded gold barrel extending outward along dirX
  const barrelLen = 8.4;
  const barrelCx = xEdge + dirX * (bodyW + barrelLen / 2);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, barrelLen, 20), brassMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(barrelCx, yCenter, zPos);
  parent.add(barrel);

  // Thread rings
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.22, 8, 20), brassMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(xEdge + dirX * (bodyW + 0.7 + i * 0.96), yCenter, zPos);
    parent.add(ring);
  }

  // White PTFE sleeve & hollow center gold socket
  const tipX = xEdge + dirX * (bodyW + barrelLen);
  const ptfe = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.8, 16), ptfeMat);
  ptfe.rotation.z = Math.PI / 2;
  ptfe.position.set(tipX - dirX * 0.4, yCenter, zPos);
  parent.add(ptfe);

  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.95, 12), darkMat);
  bore.rotation.z = Math.PI / 2;
  bore.position.set(tipX - dirX * 0.35, yCenter, zPos);
  parent.add(bore);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.36, 10, 20), brassMat);
  rim.rotation.y = Math.PI / 2;
  rim.position.set(tipX, yCenter, zPos);
  parent.add(rim);

  return [tipX, yCenter, zPos];
}

export function build({ dims, group: g, addPort }) {
  const { w, d } = dims;
  const pcbH = 1.6;
  const pitch = 2.54;

  const matCache = {
    brassMat: new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 }),
    silverMat: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.22 }),
    housingMat: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62 }),
    ptfeMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    darkMat: new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.88 }),
  };

  const pinMatCache = new Map();
  const getPinMat = (hex) => {
    if (!pinMatCache.has(hex)) pinMatCache.set(hex, createPinMaterial(hex));
    return pinMatCache.get(hex);
  };

  // Matte black PCB (65 x 48 mm) sitting at y = 0..1.6
  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: 0,
    yMax: pcbH,
    radius: 1.4,
    curveSegments: 8,
  });
  g.add(new THREE.Mesh(pcbGeo, new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 })));

  const topPlane = new THREE.PlaneGeometry(w - 0.4, d - 0.4);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({ map: createAdfTopSilkscreen(), roughness: 0.45 })
  );
  topFace.position.set(0, pcbH + 0.03, 0);
  g.add(topFace);

  const botPlane = new THREE.PlaneGeometry(w - 0.4, d - 0.4);
  botPlane.rotateX(Math.PI / 2);
  botPlane.rotateY(Math.PI);
  const botFace = new THREE.Mesh(
    botPlane,
    new THREE.MeshStandardMaterial({ map: createAdfBottomSilkscreen(), roughness: 0.48 })
  );
  botFace.position.set(0, -0.03, 0);
  g.add(botFace);

  // 4 Corner mounting holes with large tinned annular rings
  [
    [-w / 2 + 3.6, -d / 2 + 3.6],
    [w / 2 - 3.6, -d / 2 + 3.6],
    [-w / 2 + 3.6, d / 2 - 3.6],
    [w / 2 - 3.6, d / 2 - 3.6],
  ].forEach(([mx, mz]) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.55, pcbH + 0.08, 18),
      matCache.silverMat
    );
    ring.position.set(mx, pcbH / 2, mz);
    g.add(ring);
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, pcbH + 0.14, 16),
      matCache.darkMat
    );
    hole.position.set(mx, pcbH / 2, mz);
    g.add(hole);
  });

  // 3 Edge-Launch Gold SMA Connectors: OUT- (-X, -Z), OUT+ (-X, +Z), MCLK (+X, +Z)
  const outNegTip = addEdgeLaunchSma(g, -w / 2, pcbH / 2, -7.2, -1, matCache);
  const outPosTip = addEdgeLaunchSma(g, -w / 2, pcbH / 2, 7.2, -1, matCache);
  const mclkTip = addEdgeLaunchSma(g, w / 2, pcbH / 2, 10.5, 1, matCache);

  addPort('rf_out_neg', 'RF OUT- (SMA)', 0xfacc15, outNegTip, [-1, 0, 0], {
    kind: 'sma',
    pinMeta: { signal: 'RF_OUT_NEG', impedance: 50 },
  });
  addPort('rf_out_pos', 'RF OUT+ (SMA)', 0xfacc15, outPosTip, [-1, 0, 0], {
    kind: 'sma',
    pinMeta: { signal: 'RF_OUT_POS', impedance: 50 },
  });
  addPort('mclk_in', 'MCLK Ref Input (SMA)', 0x38bdf8, mclkTip, [1, 0, 0], {
    kind: 'sma',
    pinMeta: { signal: 'REF_CLK', impedance: 50 },
  });

  // DC 5-9V Barrel Jack (-Z edge, top center-right)
  const dcX = 4.2;
  const dcZ = -d / 2 + 6.8;
  const dcH = 10.8;
  addBox(g, 9.0, dcH, 13.6, 0x16181d, dcX, pcbH + dcH / 2, dcZ, { roughness: 0.52 });
  addBox(g, 9.2, 1.4, 2.2, 0xcbd5e1, dcX, pcbH + dcH * 0.45, dcZ - 3.6, { metalness: 0.85, roughness: 0.25 });

  const dcBore = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 2.5, 18),
    matCache.darkMat
  );
  dcBore.rotation.x = Math.PI / 2;
  dcBore.position.set(dcX, pcbH + dcH * 0.52, -d / 2 + 0.9);
  g.add(dcBore);

  const dcPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 4.2, 12),
    matCache.brassMat
  );
  dcPin.rotation.x = Math.PI / 2;
  dcPin.position.set(dcX, pcbH + dcH * 0.52, -d / 2 + 1.8);
  g.add(dcPin);

  addPort('dc_in', 'DC 5-9V Barrel Jack', 0xef4444, [dcX, pcbH + dcH * 0.52, -d / 2], [0, 0, -1], {
    kind: 'barrel_dc',
    pinMeta: { signal: 'VCC_5V', voltage: 5.0 },
  });

  // 2x5 (10-Pin) Male Control & SPI Header (right side)
  const hdrX = 18.2;
  const hdrZ = -2.2;
  const shroud = new THREE.Mesh(
    new THREE.BoxGeometry(2 * pitch + 0.8, 2.6, 5 * pitch + 0.8),
    matCache.housingMat
  );
  shroud.position.set(hdrX, pcbH + 1.3, hdrZ);
  g.add(shroud);

  const pinGeo = new THREE.BoxGeometry(0.64, 8.8, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.5, 4);

  ADF4351_HEADER_PINS.forEach((p) => {
    const col = getSignalPinColor(p.signal);
    const pMat = getPinMat(col);
    const px = hdrX + (p.col - 0.5) * pitch;
    const pz = hdrZ + (p.row - 2) * pitch;

    const pin = new THREE.Mesh(pinGeo, pMat);
    pin.position.set(px, pcbH + 4.4, pz);
    g.add(pin);

    const tip = new THREE.Mesh(tipGeo, pMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.set(px, pcbH + 9.0, pz);
    g.add(tip);

    addPort(`pin_${p.id}`, p.label, col, [px, pcbH + 9.0, pz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 0.95,
      pinMeta: { name: p.label, signal: p.signal, voltage: p.voltage },
    });
  });

  // ADF4351 QFN-32 Synthesizer IC (U1, center)
  addBox(g, 5.2, 0.9, 5.2, 0x16181d, -3.5, pcbH + 0.45, 2.0, { roughness: 0.36 });
  addBox(g, 0.6, 0.94, 0.6, 0x94a3b8, -5.2, pcbH + 0.46, 0.3, { roughness: 0.4 });

  // 25MHz TCXO Reference Oscillator (X1, bottom-right near MCLK)
  const tcxoX = 18.8;
  const tcxoZ = 15.2;
  addBox(g, 7.0, 0.65, 5.0, 0xca8a04, tcxoX, pcbH + 0.325, tcxoZ, { metalness: 0.78, roughness: 0.25 });
  addBox(g, 6.4, 0.95, 4.4, 0xd4d4d8, tcxoX, pcbH + 1.12, tcxoZ, { metalness: 0.86, roughness: 0.22 });

  // 3.3V LDO Voltage Regulator (U2, SOT-223 near DC jack)
  const ldoX = 4.5;
  const ldoZ = -6.8;
  addBox(g, 6.5, 1.5, 3.5, 0x181a1f, ldoX, pcbH + 0.75, ldoZ, { roughness: 0.42 });
  addBox(g, 3.2, 0.65, 1.4, 0xd4d4d8, ldoX, pcbH + 0.325, ldoZ - 2.1, { metalness: 0.88, roughness: 0.2 });
  [-2.2, 0, 2.2].forEach((lx) => {
    addBox(g, 0.75, 0.4, 1.1, 0xd4d4d8, ldoX + lx, pcbH + 0.2, ldoZ + 2.0, { metalness: 0.85 });
  });

  // Schottky Protection Diode (D2) & Power Indicator LED
  addBox(g, 3.6, 1.4, 2.2, 0x181a1f, -4.2, pcbH + 0.7, -18.5, { roughness: 0.45 });
  addBox(g, 1.8, 0.6, 1.0, 0xef4444, -8.8, pcbH + 0.3, -15.5, {
    emissive: 0xef4444,
    emissiveIntensity: 0.6,
  });

  // Dense RF Loop Filter & Matching Network (0603 Capacitors, Inductors, Resistors)
  const smdParts = [
    [-16.5, -7.2, 1.8, 1.0, 0xb45309],
    [-16.5, 7.2, 1.8, 1.0, 0xb45309],
    [-12.8, -5.6, 1.6, 0.9, 0x27272a],
    [-12.8, 5.6, 1.6, 0.9, 0x27272a],
    [-10.2, -1.8, 1.6, 0.9, 0xd6d3d1],
    [-10.2, 1.8, 1.6, 0.9, 0xd6d3d1],
    [-9.5, 9.8, 1.8, 1.0, 0xb45309],
    [-6.5, 9.8, 1.8, 1.0, 0xb45309],
    [-3.5, 9.8, 1.8, 1.0, 0xd6d3d1],
    [-0.5, 9.8, 1.8, 1.0, 0x27272a],
    [2.5, 9.8, 1.8, 1.0, 0xb45309],
    [-8.5, -9.2, 1.6, 0.9, 0xb45309],
    [-5.5, -9.2, 1.6, 0.9, 0x27272a],
    [-2.5, -9.2, 1.6, 0.9, 0xd6d3d1],
    [0.5, -9.2, 1.6, 0.9, 0xb45309],
    [3.5, -13.0, 2.2, 1.2, 0xb45309],
    [6.8, -13.0, 2.2, 1.2, 0xd6d3d1],
    [9.8, -13.0, 2.2, 1.2, 0xb45309],
    [10.2, 6.2, 1.8, 1.0, 0xb45309],
    [10.2, 9.2, 1.8, 1.0, 0x27272a],
    [10.2, 12.2, 1.8, 1.0, 0xd6d3d1],
  ];
  smdParts.forEach(([sx, sz, sw, sd, scol]) => {
    addBox(g, sw, 0.72, sd, scol, sx, pcbH + 0.36, sz, { roughness: 0.36 });
  });
}