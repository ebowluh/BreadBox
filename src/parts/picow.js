import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox, roundRectPath } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'picow',
  label: 'Raspberry Pi Pico W',
  defaultName: 'Pi Pico W',
  defaultMount: 'base',
  dims: { w: 51.0, d: 21.0, h: 11.5 },
};

// Top edge (-Z), running from antenna end (-X, Pin 20) to USB end (+X, Pin 1)
export const PICO_TOP_PINS = [
  { num: 20, label: 'GP15', signal: 'GPIO', gpio: 15, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { num: 19, label: 'GP14', signal: 'GPIO', gpio: 14, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { num: 18, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 17, label: 'GP13', signal: 'UART_RX', gpio: 13, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { num: 16, label: 'GP12', signal: 'UART_TX', gpio: 12, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { num: 15, label: 'GP11', signal: 'SPI_MOSI', gpio: 11, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { num: 14, label: 'GP10', signal: 'SPI_SCK', gpio: 10, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { num: 13, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 12, label: 'GP9', signal: 'SPI_CS', gpio: 9, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { num: 11, label: 'GP8', signal: 'SPI_MISO', gpio: 8, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { num: 10, label: 'GP7', signal: 'I2C_SCL', gpio: 7, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { num: 9, label: 'GP6', signal: 'I2C_SDA', gpio: 6, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { num: 8, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 7, label: 'GP5', signal: 'SPI_CS', gpio: 5, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { num: 6, label: 'GP4', signal: 'SPI_MISO', gpio: 4, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { num: 5, label: 'GP3', signal: 'I2C_SCL', gpio: 3, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { num: 4, label: 'GP2', signal: 'I2C_SDA', gpio: 2, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { num: 3, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 2, label: 'GP1', signal: 'UART_RX', gpio: 1, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { num: 1, label: 'GP0', signal: 'UART_TX', gpio: 0, voltage: 3.3, color: getSignalPinColor('UART_TX') },
];

// Bottom edge (+Z), running from antenna end (-X, Pin 21) to USB end (+X, Pin 40)
export const PICO_BOT_PINS = [
  { num: 21, label: 'GP16', signal: 'SPI_MISO', gpio: 16, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { num: 22, label: 'GP17', signal: 'SPI_CS', gpio: 17, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { num: 23, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 24, label: 'GP18', signal: 'SPI_SCK', gpio: 18, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { num: 25, label: 'GP19', signal: 'SPI_MOSI', gpio: 19, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { num: 26, label: 'GP20', signal: 'I2C_SDA', gpio: 20, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { num: 27, label: 'GP21', signal: 'I2C_SCL', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { num: 28, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 29, label: 'GP22', signal: 'GPIO', gpio: 22, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { num: 30, label: 'RUN', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { num: 31, label: 'GP26', signal: 'ANALOG_IN', gpio: 26, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { num: 32, label: 'GP27', signal: 'ANALOG_IN', gpio: 27, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { num: 33, label: 'AGND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 34, label: 'GP28', signal: 'ANALOG_IN', gpio: 28, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { num: 35, label: 'ADC_VREF', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { num: 36, label: '3V3_OUT', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { num: 37, label: '3V3_EN', signal: 'GPIO_IN', voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { num: 38, label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { num: 39, label: 'VSYS', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
  { num: 40, label: 'VBUS', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

function createPicoTopSilkscreen() {
  const W = 1024;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Authentic Raspberry Pi green solder mask
  ctx.fillStyle = '#0e6f32';
  ctx.fillRect(0, 0, W, H);

  // Subtle copper ground plane & routed traces under solder mask
  ctx.fillStyle = '#13823d';
  ctx.fillRect(145, 52, 790, H - 104);

  // PCB antenna keepout zone at -X tail
  ctx.fillStyle = '#0a5e29';
  ctx.fillRect(18, 50, 122, H - 100);

  // Iconic triangular meander PCB 2.4GHz antenna trace
  ctx.strokeStyle = '#39b368';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(138, 180);
  ctx.lineTo(138, 92);
  ctx.lineTo(28, 210);
  ctx.lineTo(138, 328);
  ctx.lineTo(138, 240);
  ctx.stroke();

  // Internal routed traces from RP2040 area to pin headers
  ctx.strokeStyle = '#1ca04e';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 20; i++) {
    const px = 28 + i * 50.8;
    ctx.beginPath();
    ctx.moveTo(px, 42);
    ctx.lineTo(px, 95);
    ctx.moveTo(px, H - 42);
    ctx.lineTo(px, H - 95);
    ctx.stroke();

    // Castellated edge pad markings (gold/tin under solder)
    ctx.fillStyle = '#d4af37';
    roundRectPath(ctx, px - 14, 0, 28, 42, 6);
    ctx.fill();
    roundRectPath(ctx, px - 14, H - 42, 28, 42, 6);
    ctx.fill();

    // Ground pins get square pad indicator
    if (PICO_TOP_PINS[i].label === 'GND') {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(px - 15, 2, 30, 38);
    }
    if (PICO_BOT_PINS[i].label === 'GND' || PICO_BOT_PINS[i].label === 'AGND') {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(px - 15, H - 40, 30, 38);
    }
  }

  // Silkscreen text
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Raspberry Pi Pico W ©2022', 200, 74);

  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DEBUG', 452, 295);
  ctx.fillText('BOOTSEL', 795, 76);
  ctx.fillText('LED', 918, 92);
  ctx.fillText('USB', 935, 315);

  // Pin numbers (1, 2, 10, 20, 21, 30, 39, 40)
  ctx.font = '700 16px monospace';
  [0, 5, 10, 14, 18, 19].forEach((idx) => {
    const px = 28 + idx * 50.8;
    ctx.fillText(String(PICO_TOP_PINS[idx].num), px, 58);
    ctx.fillText(String(PICO_BOT_PINS[idx].num), px, H - 46);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPicoBottomSilkscreen() {
  const W = 1024;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0e6f32';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.font = '700 15px monospace';
  ctx.textAlign = 'center';

  for (let i = 0; i < 20; i++) {
    const px = 28 + i * 50.8;
    ctx.fillStyle = '#eab308';
    roundRectPath(ctx, px - 13, 0, 26, 40, 5);
    ctx.fill();
    roundRectPath(ctx, px - 13, H - 40, 26, 40, 5);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillText(PICO_TOP_PINS[i].label, px, 60);
    ctx.fillText(PICO_BOT_PINS[i].label, px, H - 46);
  }

  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('Raspberry Pi Pico W', W * 0.54, H * 0.5 - 12);
  ctx.font = '600 17px monospace';
  ctx.fillText('FCC ID: 2ABCB-PICOW   RP2040 + CYW43439', W * 0.54, H * 0.5 + 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRp2040TopTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, S, S);

  // Pin 1 orientation dot
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(28, 28, 8, 0, Math.PI * 2);
  ctx.fill();

  // Simplified etched Raspberry Pi crest
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2 - 22, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RP2-B2', S / 2, S / 2 + 32);
  ctx.font = '600 18px monospace';
  ctx.fillText('PAK107.00', S / 2, S / 2 + 58);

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

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.28 });
  const solderMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.86, roughness: 0.25 });
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.85 });

  const matCache = new Map();
  const getMat = (hex) => {
    if (!matCache.has(hex)) matCache.set(hex, createPinMaterial(hex));
    return matCache.get(hex);
  };

  // Main green PCB
  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: pcbY,
    yMax: pcbY + pcbH,
    radius: 0.8,
    curveSegments: 6,
  });
  g.add(new THREE.Mesh(pcbGeo, new THREE.MeshStandardMaterial({ color: 0x0e6f32, roughness: 0.45 })));

  // Top & Bottom Silkscreens
  const topPlane = new THREE.PlaneGeometry(w - 0.3, d - 0.3);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({ map: createPicoTopSilkscreen(), roughness: 0.42 })
  );
  topFace.position.set(0, pcbY + pcbH + 0.03, 0);
  g.add(topFace);

  const botPlane = new THREE.PlaneGeometry(w - 0.3, d - 0.3);
  botPlane.rotateX(Math.PI / 2);
  botPlane.rotateY(Math.PI);
  const botFace = new THREE.Mesh(
    botPlane,
    new THREE.MeshStandardMaterial({ map: createPicoBottomSilkscreen(), roughness: 0.46 })
  );
  botFace.position.set(0, pcbY - 0.03, 0);
  g.add(botFace);

  // 4 Corner mounting holes (2mm from ends, 11.4mm apart)
  [
    [-w / 2 + 2.0, -5.7],
    [-w / 2 + 2.0, 5.7],
    [w / 2 - 2.0, -5.7],
    [w / 2 - 2.0, 5.7],
  ].forEach(([mx, mz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, pcbH + 0.08, 14), goldMat);
    ring.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, pcbH + 0.14, 12), darkMat);
    hole.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(hole);
  });

  // Infineon CYW43439 Wireless Shield Can (-X side)
  const rfX = -10.8;
  addBox(g, 11.2, 2.05, 11.8, 0xd4d4d8, rfX, pcbY + pcbH + 1.025, 0, {
    metalness: 0.85,
    roughness: 0.24,
  });
  addBox(g, 10.6, 0.22, 11.2, 0xcbd5e1, rfX, pcbY + pcbH + 2.08, 0, {
    metalness: 0.9,
    roughness: 0.18,
  });

  // Small ceramic matching components on antenna feed (-X tail)
  addBox(g, 0.9, 0.45, 0.6, 0xb45309, -w / 2 + 5.2, pcbY + pcbH + 0.22, -1.6, { roughness: 0.35 });
  addBox(g, 0.9, 0.45, 0.6, 0xd6d3d1, -w / 2 + 5.2, pcbY + pcbH + 0.22, 1.6, { roughness: 0.35 });

  // RP2040 Dual-core QFN-56 IC (center)
  const rpX = 2.6;
  const rpChip = addBox(g, 7.0, 0.9, 7.0, 0x16181d, rpX, pcbY + pcbH + 0.45, -0.4, { roughness: 0.38 });
  const rpTopGeo = new THREE.PlaneGeometry(6.6, 6.6);
  rpTopGeo.rotateX(-Math.PI / 2);
  const rpTop = new THREE.Mesh(
    rpTopGeo,
    new THREE.MeshStandardMaterial({ map: createRp2040TopTexture(), roughness: 0.36 })
  );
  rpTop.position.set(rpX, pcbY + pcbH + 0.92, -0.4);
  g.add(rpTop);
  void rpChip;

  // 12MHz Crystal oscillator & W25Q16 Flash IC
  addBox(g, 3.2, 0.75, 2.5, 0xca8a04, -2.8, pcbY + pcbH + 0.375, -4.6, { metalness: 0.75, roughness: 0.28 });
  addBox(g, 2.8, 0.2, 2.1, 0xe2e8f0, -2.8, pcbY + pcbH + 0.8, -4.6, { metalness: 0.88, roughness: 0.2 });
  addBox(g, 4.2, 0.85, 3.4, 0x181a1f, 8.8, pcbY + pcbH + 0.425, -4.4, { roughness: 0.42 });

  // White BOOTSEL tactile push-button
  const btnX = 12.6;
  const btnZ = -4.2;
  addBox(g, 4.4, 1.15, 3.4, 0xf1f5f9, btnX, pcbY + pcbH + 0.575, btnZ, { roughness: 0.45 });
  addBox(g, 4.55, 0.45, 3.55, 0xcbd5e1, btnX, pcbY + pcbH + 1.0, btnZ, { metalness: 0.82, roughness: 0.25 });
  const btnCap = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.15, 0.85, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  btnCap.position.set(btnX, pcbY + pcbH + 1.45, btnZ);
  g.add(btnCap);

  // Buck-Boost SMPS Power IC (RT6154), power inductors & SMD passives
  addBox(g, 3.2, 0.8, 3.2, 0x181a1f, 15.2, pcbY + pcbH + 0.4, 1.8, { roughness: 0.45 });
  addBox(g, 2.4, 1.05, 2.4, 0x27272a, 18.4, pcbY + pcbH + 0.525, 2.2, { roughness: 0.55 });
  addBox(g, 2.2, 0.95, 1.4, 0x181a1f, 20.6, pcbY + pcbH + 0.475, 4.4, { roughness: 0.5 });
  addBox(g, 2.1, 0.85, 1.3, 0xd97706, 9.4, pcbY + pcbH + 0.425, 2.6, { roughness: 0.4 });
  addBox(g, 2.1, 0.85, 1.3, 0xd97706, 12.0, pcbY + pcbH + 0.425, 2.6, { roughness: 0.4 });

  // WL_GPIO0 Onboard Green LED near USB
  addBox(g, 1.6, 0.55, 0.9, 0x22c55e, 19.6, pcbY + pcbH + 0.275, -4.6, {
    emissive: 0x22c55e,
    emissiveIntensity: 0.65,
  });

  // Micro-USB Port (+X end, slightly overhanging)
  const usbX = w / 2 - 1.8;
  addBox(g, 5.8, 2.55, 7.6, 0xd8dee6, usbX, pcbY + pcbH + 1.275, 0, {
    metalness: 0.88,
    roughness: 0.2,
  });
  addBox(g, 0.6, 1.5, 6.0, 0x090b0f, w / 2 + 0.9, pcbY + pcbH + 1.275, 0);
  addBox(g, 1.8, 0.5, 3.8, 0x1e293b, w / 2 - 0.1, pcbY + pcbH + 1.25, 0);

  // 3-pin DEBUG SWD Header (SWCLK, GND, SWDIO) between RP2040 and RF Shield
  const dbgDefs = [
    { id: 'dbg_swclk', label: 'SWCLK', signal: 'SPI_SCK', dz: -2.54 },
    { id: 'dbg_gnd', label: 'DEBUG GND', signal: 'GND', dz: 0 },
    { id: 'dbg_swdio', label: 'SWDIO', signal: 'I2C_SDA', dz: 2.54 },
  ];
  dbgDefs.forEach((dp) => {
    const col = getSignalPinColor(dp.signal);
    const dx = -2.6;
    const dz = 4.6 + dp.dz * 0.6;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, pcbH + 0.08, 12), goldMat);
    ring.position.set(dx, pcbY + pcbH / 2, dz);
    g.add(ring);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, pcbH + 0.12, 10), darkMat);
    bore.position.set(dx, pcbY + pcbH / 2, dz);
    g.add(bore);

    addPort(dp.id, dp.label, col, [dx, pcbY + pcbH + 0.1, dz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 0.9,
      pinMeta: { name: dp.label, signal: dp.signal, voltage: dp.signal === 'GND' ? 0 : 3.3 },
    });
  });

  // 40-Pin Header (2 rows of 20 pins, 2.54mm pitch) + Castellated Solder Pads
  const rowHalfZ = (7 * pitch) / 2; // 8.89mm (standard 17.78mm Pico width)
  const pinStartX = -((19 * pitch) / 2); // -24.13mm
  const totalPinH = pinLen + 2.8 + lift;
  const pinCenterY = 8.75 - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.55, 4);
  const solderConeGeo = new THREE.ConeGeometry(0.82, 0.95, 10);
  const shroudGeo = new THREE.BoxGeometry(20 * pitch, 2.5, 2.54);
  const castGeo = new THREE.CylinderGeometry(0.62, 0.62, pcbH + 0.06, 10, 1, false, 0, Math.PI);

  [-rowHalfZ, rowHalfZ].forEach((rz, sideIdx) => {
    const shroud = new THREE.Mesh(shroudGeo, plasticMat);
    shroud.position.set(0, pcbY - 1.25, rz);
    g.add(shroud);

    const pinDefs = sideIdx === 0 ? PICO_TOP_PINS : PICO_BOT_PINS;
    const prefix = sideIdx === 0 ? 'pin_t_' : 'pin_b_';

    for (let i = 0; i < 20; i++) {
      const def = pinDefs[i];
      const pMat = getMat(def.color);
      const px = pinStartX + i * pitch;

      // Castellated edge scallop on PCB perimeter
      const cast = new THREE.Mesh(castGeo, shieldMat);
      cast.rotation.y = sideIdx === 0 ? -Math.PI / 2 : Math.PI / 2;
      cast.position.set(px, pcbY + pcbH / 2, sideIdx === 0 ? -d / 2 + 0.15 : d / 2 - 0.15);
      g.add(cast);

      // Solder fillet cone on top of PCB
      const fillet = new THREE.Mesh(solderConeGeo, solderMat);
      fillet.position.set(px, pcbY + pcbH + 0.45, rz);
      g.add(fillet);

      // Male pin & beveled tip
      const pin = new THREE.Mesh(pinGeo, pMat);
      pin.position.set(px, pinCenterY, rz);
      g.add(pin);

      const tip = new THREE.Mesh(tipGeo, pMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(px, pcbY + pcbH + 0.9, rz);
      g.add(tip);

      addPort(`${prefix}${i}`, `Pin ${def.num} (${def.label})`, def.color, [px, pcbY + pcbH + 0.85, rz], [0, 1, 0], {
        kind: 'dupont',
        noIdleSphere: true,
        hitRadius: 1.05,
        pinMeta: {
          num: def.num,
          name: def.label,
          signal: def.signal,
          gpio: def.gpio ?? null,
          voltage: def.voltage,
          breadboardOffset: [i - 9.5, sideIdx === 0 ? -3.5 : 3.5],
        },
      });
    }
  });

  addPort('micro_usb', 'Micro-USB Power/Data', 0x60a5fa, [w / 2 + 1.2, pcbY + pcbH + 1.28, 0], [1, 0, 0], {
    kind: 'microusb',
    pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
  });
}