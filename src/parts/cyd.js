import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';

export const meta = {
  type: 'cyd',
  label: 'CYD 2.8" ESP32 Display',
  defaultName: 'CYD 2.8" LCD',
  defaultMount: 'lid',
  dims: { w: 86.0, d: 50.0, h: 10.6 },
};

function createCydScreenTexture() {
  const W = 640;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
  for (let x = 24; x < W; x += 36) {
    for (let y = 24; y < H; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const icons = [
    { x: 95, y: 120, col: '#2b88d8', label: 'Button', sym: 'gear' },
    { x: 245, y: 120, col: '#e35d52', label: 'Keyboard', sym: 'calc' },
    { x: 395, y: 120, col: '#7fdad4', label: 'Slider', sym: 'stack' },
    { x: 545, y: 120, col: '#6aa4f8', label: 'Pointer', sym: 'grid' },
    { x: 95, y: 315, col: '#e24f4f', label: 'Brightness', sym: 'dpad' },
    { x: 245, y: 315, col: '#48c8e2', label: 'Settings', sym: 'wrench' },
    { x: 395, y: 315, col: '#d2c280', label: 'Dialog box', sym: 'chat' },
    { x: 545, y: 315, col: '#e85b7c', label: 'Text', sym: 'doc' },
  ];

  icons.forEach((ic) => {
    ctx.fillStyle = ic.col;
    ctx.beginPath();
    ctx.arc(ic.x, ic.y, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    if (ic.sym === 'gear') {
      ctx.beginPath();
      ctx.arc(ic.x, ic.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ic.x, ic.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (ic.sym === 'calc') {
      ctx.fillRect(ic.x - 16, ic.y - 16, 12, 12);
      ctx.fillRect(ic.x + 4, ic.y - 16, 12, 12);
      ctx.fillRect(ic.x - 16, ic.y + 4, 12, 12);
      ctx.fillRect(ic.x + 4, ic.y + 4, 12, 12);
    } else if (ic.sym === 'stack') {
      [-14, 0, 14].forEach((dy) => {
        ctx.beginPath();
        ctx.ellipse(ic.x, ic.y + dy, 22, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (ic.sym === 'grid') {
      ctx.strokeRect(ic.x - 20, ic.y - 20, 16, 16);
      ctx.strokeRect(ic.x + 4, ic.y - 20, 16, 16);
      ctx.strokeRect(ic.x - 20, ic.y + 4, 16, 16);
      ctx.strokeRect(ic.x + 4, ic.y + 4, 16, 16);
    } else if (ic.sym === 'dpad') {
      ctx.fillRect(ic.x - 7, ic.y - 24, 14, 48);
      ctx.fillRect(ic.x - 24, ic.y - 7, 48, 14);
    } else if (ic.sym === 'wrench') {
      ctx.beginPath();
      ctx.moveTo(ic.x - 18, ic.y + 18);
      ctx.lineTo(ic.x + 16, ic.y - 16);
      ctx.stroke();
    } else if (ic.sym === 'chat') {
      ctx.beginPath();
      ctx.ellipse(ic.x, ic.y - 2, 24, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ic.sym === 'doc') {
      ctx.fillRect(ic.x - 16, ic.y - 22, 32, 44);
      ctx.fillStyle = ic.col;
      ctx.fillRect(ic.x - 10, ic.y - 10, 20, 4);
      ctx.fillRect(ic.x - 10, ic.y, 20, 4);
      ctx.fillRect(ic.x - 10, ic.y + 10, 14, 4);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(ic.label, ic.x, ic.y + 62);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCydBackPcbTexture() {
  const W = 1024;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#d99b06';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(180 + i * 16, 120);
    ctx.lineTo(240 + i * 14, 230);
    ctx.lineTo(440 + i * 14, 230);
    ctx.lineTo(520 + i * 10, 380);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(120, 260 + i * 14);
    ctx.lineTo(360, 260 + i * 14);
    ctx.lineTo(450, 320 + i * 10);
    ctx.stroke();
  }

  for (let x = 140; x < 760; x += 58) {
    for (let y = 90; y < 520; y += 64) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#fefce8';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RESET', 98, 122);
  ctx.fillText('BOOT', 98, 442);
  ctx.fillText('BAT (2P)', 265, 492);
  ctx.fillText('P1 UART (4P)', 392, 492);
  ctx.fillText('SPEAKER', 352, 86);
  ctx.fillText('CN1 I2C/SPI', 530, 96);
  ctx.fillText('P3 GPIO', 710, 96);

  ctx.textAlign = 'left';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('2.8" LCD Display', 710, 466);
  ctx.font = '600 21px monospace';
  ctx.fillText('ESP32-32E  240x320', 710, 498);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Resistance Touch', 710, 526);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createEspShieldTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#334155';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ESP32-WROOM-32E', S / 2, 46);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('FC   CE', S / 2, 86);
  ctx.fillRect(36, 120, 48, 48);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(44, 128, 14, 14);
  ctx.fillRect(62, 146, 14, 14);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHollowJstSocket(parent, x, y, z, pinCount, dirZ, whiteMat, darkMat, metalMat) {
  const pitch = 1.25;
  const sockW = pinCount * pitch + 2.4;
  const sockH = 3.2;
  const sockD = 4.6;
  const wallT = 0.55;

  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  // Back wall (towards board interior, -dirZ)
  const back = new THREE.Mesh(new THREE.BoxGeometry(sockW, sockH, wallT), whiteMat);
  back.position.set(0, 0, -dirZ * (sockD / 2 - wallT / 2));
  grp.add(back);

  // Top & bottom shroud walls
  const top = new THREE.Mesh(new THREE.BoxGeometry(sockW, wallT, sockD), whiteMat);
  top.position.set(0, sockH / 2 - wallT / 2, 0);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(sockW, wallT, sockD), whiteMat);
  bot.position.set(0, -sockH / 2 + wallT / 2, 0);
  grp.add(top, bot);

  // Left & right shroud walls
  const left = new THREE.Mesh(new THREE.BoxGeometry(wallT, sockH, sockD), whiteMat);
  left.position.set(-sockW / 2 + wallT / 2, 0, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(wallT, sockH, sockD), whiteMat);
  right.position.set(sockW / 2 - wallT / 2, 0, 0);
  grp.add(left, right);

  // Dark inner recess
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(sockW - wallT * 2, sockH - wallT * 2, 0.4),
    darkMat
  );
  cavity.position.set(0, 0, -dirZ * (sockD / 2 - wallT - 0.2));
  grp.add(cavity);

  // Real visible internal 1.25mm metal pins inside the JST socket!
  const pinLen = sockD - wallT - 0.6;
  for (let i = 0; i < pinCount; i++) {
    const px = (i - (pinCount - 1) / 2) * pitch;
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, pinLen), metalMat);
    pin.position.set(px, 0, dirZ * 0.25);
    grp.add(pin);
  }

  parent.add(grp);
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const sx = w / 86.0;
  const sz = d / 50.0;
  const pcbH = 1.6;
  const pcbY = 3.2;

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.2 });
  const whiteJstMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });

  // 1. Yellow PCB Body
  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: pcbY,
    yMax: pcbY + pcbH,
    radius: 3.0,
    curveSegments: 10,
  });
  g.add(
    new THREE.Mesh(
      pcbGeo,
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.1 })
    )
  );

  // Back PCB texture (underside of pcbY)
  const backPlane = new THREE.PlaneGeometry(w - 0.6, d - 0.6);
  backPlane.rotateX(Math.PI / 2);
  backPlane.rotateY(Math.PI);
  const backFace = new THREE.Mesh(
    backPlane,
    new THREE.MeshStandardMaterial({ map: createCydBackPcbTexture(), roughness: 0.44, metalness: 0.08 })
  );
  backFace.position.set(0, pcbY - 0.03, 0);
  g.add(backFace);

  // 4 Corner M3 Mounting Pads + Holes
  [
    [-w / 2 + 3.6, -d / 2 + 3.6],
    [w / 2 - 3.6, -d / 2 + 3.6],
    [-w / 2 + 3.6, d / 2 - 3.6],
    [w / 2 - 3.6, d / 2 - 3.6],
  ].forEach(([mx, mz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, pcbH + 0.08, 16), goldMat);
    pad.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(pad);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, pcbH + 0.14, 14), darkMat);
    hole.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(hole);
  });

  // 2. Front 2.8" Display Module (+Y side)
  const panelW = 69.5 * sx;
  const panelD = 48.2 * sz;
  const panelH = Math.max(2.6, h - (pcbY + pcbH));
  const panelX = -1.5 * sx;

  addBox(g, panelW, panelH, panelD, 0xd4d4d8, panelX, pcbY + pcbH + panelH / 2, 0, {
    metalness: 0.72,
    roughness: 0.28,
  });
  addBox(g, panelW - 1.4, panelH + 0.08, panelD - 1.4, 0x0f1116, panelX, pcbY + pcbH + panelH / 2, 0, {
    roughness: 0.2,
  });

  const scrGeo = new THREE.PlaneGeometry(panelW - 7.5, panelD - 5.5);
  scrGeo.rotateX(-Math.PI / 2);
  const scrTex = createCydScreenTexture();
  const scrMesh = new THREE.Mesh(
    scrGeo,
    new THREE.MeshStandardMaterial({
      map: scrTex,
      emissiveMap: scrTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.16,
    })
  );
  scrMesh.position.set(panelX - 0.6, pcbY + pcbH + panelH + 0.06, 0);
  g.add(scrMesh);

  addBox(g, 5.2, 0.25, 19.0 * sz, 0x111317, w / 2 + 2.3, pcbY + pcbH + 0.3, 0, { roughness: 0.55 });

  // 3. Rear ESP32-WROOM-32E Module & Components (underside -Y)
  const espW = 25.5 * sx;
  const espD = 18.0 * sz;
  const espX = w / 2 - 14.5 * sx;
  addBox(g, espW, 1.0, espD, 0x16181d, espX, pcbY - 0.5, 0, { roughness: 0.65 });
  addBox(g, 16.5 * sx, 2.3, espD - 1.4, 0xcbd5e1, espX - 3.6 * sx, pcbY - 1.65, 0, {
    metalness: 0.85,
    roughness: 0.25,
  });
  const shieldPlane = new THREE.PlaneGeometry(15.5 * sx, espD - 2.2);
  shieldPlane.rotateX(Math.PI / 2);
  shieldPlane.rotateY(Math.PI);
  const shieldFace = new THREE.Mesh(
    shieldPlane,
    new THREE.MeshStandardMaterial({ map: createEspShieldTexture(), metalness: 0.78, roughness: 0.25 })
  );
  shieldFace.position.set(espX - 3.6 * sx, pcbY - 2.83, 0);
  g.add(shieldFace);

  addBox(g, 14.5 * sx, 1.8, 14.5 * sz, 0xd4d4d8, 10.5 * sx, pcbY - 0.9, 15.5 * sz, {
    metalness: 0.88,
    roughness: 0.22,
  });

  [
    [-8.0, 1.5, 10.2, 5.2],
    [-4.0, -14.0, 6.2, 4.2],
    [-19.5, -15.5, 5.0, 3.6],
  ].forEach(([ix, iz, iw, id]) => {
    addBox(g, iw * sx, 1.2, id * sz, 0x181a1f, ix * sx, pcbY - 0.6, iz * sz, { roughness: 0.45 });
  });

  // Left-edge USB-C Port + RESET & BOOT buttons
  const usbcY = pcbY - 1.5;
  addBox(g, 7.6, 3.0, 8.8, 0xd8dee6, -w / 2 + 2.8, usbcY, 0, { metalness: 0.88, roughness: 0.2 });
  addBox(g, 0.8, 1.8, 7.2, 0x090b0f, -w / 2 - 0.8, usbcY, 0);

  [-14.5 * sz, 14.5 * sz].forEach((bz) => {
    addBox(g, 4.2, 1.6, 4.2, 0xd4d4d8, -w / 2 + 5.2, pcbY - 0.8, bz, { metalness: 0.7 });
    addBox(g, 2.0, 2.1, 2.0, 0x181a1f, -w / 2 + 5.2, pcbY - 1.1, bz);
  });

  // 4. Hollow JST 1.25mm Connectors with Visible Internal Metal Pins
  const jstSpecs = [
    { x: -17.0 * sx, z: 21.5 * sz, pins: 2, dirZ: 1 },
    { x: -4.0 * sx, z: 21.5 * sz, pins: 4, dirZ: 1 },
    { x: -12.0 * sx, z: -21.5 * sz, pins: 2, dirZ: -1 },
    { x: 5.0 * sx, z: -21.5 * sz, pins: 4, dirZ: -1 },
    { x: 21.0 * sx, z: -21.5 * sz, pins: 4, dirZ: -1 },
  ];
  jstSpecs.forEach((j) => {
    buildHollowJstSocket(g, j.x, pcbY - 1.6, j.z, j.pins, j.dirZ, whiteJstMat, darkMat, steelMat);
  });

  // 5. Connectable Ports (with full 4-pin breakout metadata on JST4 sockets)
  addPort('usbc_pwr', 'USB-C Power & Data', 0xef4444, [-w / 2 - 1.0, usbcY, 0], [-1, 0, 0], {
    kind: 'usbc',
    pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
  });

  addPort('uart_jst', 'P1 UART (4-Pin JST)', 0x60a5fa, [-4.0 * sx, pcbY - 1.6, 23.6 * sz], [0, 0, 1], {
    kind: 'jst4',
    pinMeta: {
      pins: [
        { label: 'Pin 1: VIN (5V / Red)', signal: 'VCC_5V', voltage: 5.0 },
        { label: 'Pin 2: TX (GPIO1 / Yel)', signal: 'UART_TX', gpio: 1, voltage: 3.3 },
        { label: 'Pin 3: RX (GPIO3 / Grn)', signal: 'UART_RX', gpio: 3, voltage: 3.3 },
        { label: 'Pin 4: GND (Black)', signal: 'GND', voltage: 0 },
      ],
    },
  });

  addPort('spi_jst', 'CN1 I2C/IO (4-Pin JST)', 0xf59e0b, [5.0 * sx, pcbY - 1.6, -23.6 * sz], [0, 0, -1], {
    kind: 'jst4',
    pinMeta: {
      pins: [
        { label: 'Pin 1: GND (Red/P1)', signal: 'GND', voltage: 0 },
        { label: 'Pin 2: IO22 SCL (Yel)', signal: 'I2C_SCL', gpio: 22, voltage: 3.3 },
        { label: 'Pin 3: IO21 SDA (Grn)', signal: 'I2C_SDA', gpio: 21, voltage: 3.3 },
        { label: 'Pin 4: 3V3 (Blk/P4)', signal: 'VCC_3V3', voltage: 3.3 },
      ],
    },
  });

  addPort('io_jst', 'P3 GPIO/ADC (4-Pin JST)', 0x22c55e, [21.0 * sx, pcbY - 1.6, -23.6 * sz], [0, 0, -1], {
    kind: 'jst4',
    pinMeta: {
      pins: [
        { label: 'Pin 1: GND (Red/P1)', signal: 'GND', voltage: 0 },
        { label: 'Pin 2: IO35 (Yel)', signal: 'GPIO_IN', gpio: 35, voltage: 3.3 },
        { label: 'Pin 3: IO22 (Grn)', signal: 'GPIO', gpio: 22, voltage: 3.3 },
        { label: 'Pin 4: IO21 (Blk)', signal: 'GPIO', gpio: 21, voltage: 3.3 },
      ],
    },
  });

  addPort('bat_jst', 'Battery JST (2-Pin)', 0xef4444, [-17.0 * sx, pcbY - 1.6, 23.6 * sz], [0, 0, 1], 'spk_wire');
  addPort('spk_jst', 'Speaker Out (2-Pin JST)', 0x94a3b8, [-12.0 * sx, pcbY - 1.6, -23.6 * sz], [0, 0, -1], 'spk_wire');
}