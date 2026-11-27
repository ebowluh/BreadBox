import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'esp32',
  label: 'ESP32 DevKitV1 (30-Pin)',
  defaultName: 'ESP32 DevKitV1',
  defaultMount: 'base',
  dims: { w: 51.5, d: 28.0, h: 13.0 },
};

export const ESP32_TOP_PINS = [
  { label: 'D23', signal: 'SPI_MOSI', gpio: 23, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: 'D22', signal: 'I2C_SCL', gpio: 22, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: 'TX0', signal: 'UART_TX', gpio: 1, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX0', signal: 'UART_RX', gpio: 3, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: 'D21', signal: 'I2C_SDA', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: 'D19', signal: 'SPI_MISO', gpio: 19, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { label: 'D18', signal: 'SPI_SCK', gpio: 18, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { label: 'D5', signal: 'SPI_CS', gpio: 5, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { label: 'TX2', signal: 'UART_TX', gpio: 17, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX2', signal: 'UART_RX', gpio: 16, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: 'D4', signal: 'GPIO', gpio: 4, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D2', signal: 'GPIO', gpio: 2, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D15', signal: 'GPIO', gpio: 15, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
];

export const ESP32_BOT_PINS = [
  { label: 'EN', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { label: 'VP', signal: 'ANALOG_IN', gpio: 36, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'VN', signal: 'ANALOG_IN', gpio: 39, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'D34', signal: 'GPIO_IN', gpio: 34, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: 'D35', signal: 'GPIO_IN', gpio: 35, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: 'D32', signal: 'GPIO', gpio: 32, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D33', signal: 'GPIO', gpio: 33, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D25', signal: 'GPIO', gpio: 25, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D26', signal: 'GPIO', gpio: 26, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D27', signal: 'GPIO', gpio: 27, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D14', signal: 'GPIO', gpio: 14, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D12', signal: 'GPIO', gpio: 12, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D13', signal: 'GPIO', gpio: 13, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: 'VIN', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

function createEsp32TopSilkscreen() {
  const W = 1024;
  const H = 560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#1f2329';
  ctx.lineWidth = 3;
  for (let i = 0; i < 15; i++) {
    const x = 140 + i * 52;
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, 150);
    ctx.moveTo(x, 410);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }

  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';

  for (let i = 0; i < 15; i++) {
    const x = 152 + i * 50.5;
    ctx.fillStyle = '#d4d4d8';
    ctx.beginPath();
    ctx.arc(x, 38, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(ESP32_TOP_PINS[i].label, x, 72);

    ctx.fillStyle = '#d4d4d8';
    ctx.beginPath();
    ctx.arc(x, H - 38, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(ESP32_BOT_PINS[i].label, x, H - 56);
  }

  ctx.font = '700 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('HW-463', 625, 290);
  ctx.font = '700 18px monospace';
  ctx.fillText('EN', 860, 425);
  ctx.fillText('BOOT', 842, 140);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createEsp32BottomSilkscreen() {
  const W = 1024;
  const H = 560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 38px system-ui, sans-serif';
  ctx.fillText('NodeMCU-ESP32', W / 2, H / 2 - 26);
  ctx.font = '700 36px system-ui, sans-serif';
  ctx.fillText('ESP32 DEVKITV1', W / 2, H / 2 + 28);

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

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.22 });
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.62 });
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
    radius: 2.0,
    curveSegments: 8,
  });
  g.add(new THREE.Mesh(pcbGeo, new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.48 })));

  const topPlane = new THREE.PlaneGeometry(w - 0.6, d - 0.6);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({ map: createEsp32TopSilkscreen(), roughness: 0.44 })
  );
  topFace.position.set(0, pcbY + pcbH + 0.03, 0);
  g.add(topFace);

  const botPlane = new THREE.PlaneGeometry(w - 0.6, d - 0.6);
  botPlane.rotateX(Math.PI / 2);
  botPlane.rotateY(Math.PI);
  const botFace = new THREE.Mesh(
    botPlane,
    new THREE.MeshStandardMaterial({ map: createEsp32BottomSilkscreen(), roughness: 0.48 })
  );
  botFace.position.set(0, pcbY - 0.03, 0);
  g.add(botFace);

  [
    [-w / 2 + 2.4, -d / 2 + 2.4],
    [w / 2 - 2.4, -d / 2 + 2.4],
    [-w / 2 + 2.4, d / 2 - 2.4],
    [w / 2 - 2.4, d / 2 - 2.4],
  ].forEach(([mx, mz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, pcbH + 0.08, 14), steelMat);
    ring.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, pcbH + 0.14, 12), darkMat);
    hole.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(hole);
  });

  const modW = 25.5;
  const modD = 18.0;
  const modX = -w / 2 + modW / 2 + 0.8;
  addBox(g, modW, 0.9, modD, 0x111317, modX, pcbY + pcbH + 0.45, 0, { roughness: 0.65 });
  addBox(g, 5.2, 0.12, modD - 3.0, 0xca8a04, -w / 2 + 3.8, pcbY + pcbH + 0.92, 0, {
    metalness: 0.85,
    roughness: 0.3,
  });
  addBox(g, 17.5, 2.4, modD - 1.0, 0xd4d4d8, modX + 3.2, pcbY + pcbH + 2.0, 0, {
    metalness: 0.86,
    roughness: 0.24,
  });

  addBox(g, 5.0, 0.9, 5.0, 0x181a1f, 9.5, pcbY + pcbH + 0.45, -2.5, { roughness: 0.4 });
  addBox(g, 6.2, 1.4, 3.6, 0x181a1f, 5.5, pcbY + pcbH + 0.7, 4.2, { roughness: 0.45 });
  addBox(g, 3.5, 1.5, 2.2, 0xf59e0b, 1.8, pcbY + pcbH + 0.75, 4.2, { roughness: 0.35 });
  addBox(g, 1.5, 0.6, 0.9, 0xef4444, 15.0, pcbY + pcbH + 0.3, 4.8, {
    emissive: 0xef4444,
    emissiveIntensity: 0.55,
  });
  addBox(g, 1.5, 0.6, 0.9, 0x3b82f6, 15.0, pcbY + pcbH + 0.3, -4.8, {
    emissive: 0x3b82f6,
    emissiveIntensity: 0.35,
  });

  addBox(g, 6.2, 2.6, 7.6, 0xd8dee6, w / 2 - 1.8, pcbY + pcbH + 1.3, 0, {
    metalness: 0.88,
    roughness: 0.2,
  });
  addBox(g, 0.6, 1.5, 6.0, 0x090b0f, w / 2 + 1.1, pcbY + pcbH + 1.3, 0);

  [-6.4, 6.4].forEach((bz) => {
    addBox(g, 4.0, 1.5, 3.6, 0xd4d4d8, w / 2 - 5.2, pcbY + pcbH + 0.75, bz, { metalness: 0.75 });
    addBox(g, 1.8, 2.1, 1.8, 0x181a1f, w / 2 - 5.2, pcbY + pcbH + 1.05, bz);
  });

  const rowHalfZ = (9 * pitch) / 2;
  const pinStartX = -w / 2 + 7.9;
  const totalPinH = pinLen + 2.8 + lift;
  const pinCenterY = 8.75 - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.55, 4);
  const shroudGeo = new THREE.BoxGeometry(15 * pitch, 2.5, 2.54);

  [-rowHalfZ, rowHalfZ].forEach((rz, sideIdx) => {
    const shroud = new THREE.Mesh(shroudGeo, plasticMat);
    shroud.position.set(pinStartX + 7 * pitch, pcbY - 1.25, rz);
    g.add(shroud);

    const pinDefs = sideIdx === 0 ? ESP32_TOP_PINS : ESP32_BOT_PINS;
    const prefix = sideIdx === 0 ? 'pin_t_' : 'pin_b_';

    for (let i = 0; i < 15; i++) {
      const def = pinDefs[i];
      const pMat = getMat(def.color);
      const px = pinStartX + i * pitch;
      const pin = new THREE.Mesh(pinGeo, pMat);
      pin.position.set(px, pinCenterY, rz);
      g.add(pin);

      const tip = new THREE.Mesh(tipGeo, pMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(px, pcbY + pcbH + 0.9, rz);
      g.add(tip);

      addPort(`${prefix}${i}`, `Pin ${def.label}`, def.color, [px, pcbY + pcbH + 0.85, rz], [0, 1, 0], {
        kind: 'dupont',
        noIdleSphere: true,
        hitRadius: 1.05,
        pinMeta: {
          name: def.label,
          signal: def.signal,
          gpio: def.gpio ?? null,
          voltage: def.voltage,
          breadboardOffset: [i - 7, sideIdx === 0 ? -4.5 : 4.5],
        },
      });
    }
  });

  addPort('micro_usb', 'Micro-USB Power/Serial', 0x60a5fa, [w / 2 + 1.4, pcbY + pcbH + 1.3, 0], [1, 0, 0], {
    kind: 'microusb',
    pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
  });
}