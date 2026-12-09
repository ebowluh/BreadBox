// src/parts/pi5.js
import * as THREE from 'three';
import {
  createChamferedBoxGeometry,
  createGeoBucketStore,
  pushGeoToBucket,
  flushGeoBuckets,
} from './helpers.js';
import { getSignalPinColor } from './pinColors.js';
import { getSharedPartMaterials } from './materials/pbrTextures.js';
import {
  addHollowUsbC,
  addHollowMicroHdmi,
  addHollowUsbAStack,
  addHollowRj45Jack,
  addFpcRibbonSocket,
  addMicroSdSlot,
  addPinHeaderStrip,
} from './connectors.js';
import {
  addMlccCap,
  addSmdResistor,
  addSot23Package,
  addSmdDiode,
  addShieldedInductor,
  addCrystalCan,
  addQfnPackage,
  addSmdLed,
} from './smdParts.js';
import {
  getPi5PcbMaps,
  getPi5SocTopTexture,
  getPi5RamTopTexture,
  getPi5Rp1TopTexture,
} from './textures/pi5Textures.js';

export const meta = {
  type: 'pi5',
  label: 'Raspberry Pi 5',
  defaultName: 'Pi 5',
  defaultMount: 'base',
  dims: { w: 85.0, d: 56.0, h: 17.0 },
};

const PI5_GPIO_PINS = [
  { pin: 1, name: '3V3 Power', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { pin: 2, name: '5V Power', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
  { pin: 3, name: 'GPIO2 (SDA1)', signal: 'I2C_SDA', gpio: 2, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { pin: 4, legacyId: 'gpio_5v', name: '5V Power', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
  { pin: 5, name: 'GPIO3 (SCL1)', signal: 'I2C_SCL', gpio: 3, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { pin: 6, legacyId: 'gpio_gnd', name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 7, name: 'GPIO4 (GPCLK0)', signal: 'GPIO', gpio: 4, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 8, legacyId: 'gpio_txd', name: 'GPIO14 (TXD0)', signal: 'UART_TX', gpio: 14, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { pin: 9, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 10, name: 'GPIO15 (RXD0)', signal: 'UART_RX', gpio: 15, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { pin: 11, name: 'GPIO17', signal: 'GPIO', gpio: 17, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 12, name: 'GPIO18 (PWM0)', signal: 'PWM', gpio: 18, voltage: 3.3, color: getSignalPinColor('PWM') },
  { pin: 13, name: 'GPIO27', signal: 'GPIO', gpio: 27, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 14, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 15, name: 'GPIO22', signal: 'GPIO', gpio: 22, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 16, name: 'GPIO23', signal: 'GPIO', gpio: 23, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 17, name: '3V3 Power', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { pin: 18, name: 'GPIO24', signal: 'GPIO', gpio: 24, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 19, name: 'GPIO10 (MOSI)', signal: 'SPI_MOSI', gpio: 10, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { pin: 20, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 21, name: 'GPIO9 (MISO)', signal: 'SPI_MISO', gpio: 9, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { pin: 22, name: 'GPIO25', signal: 'GPIO', gpio: 25, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 23, name: 'GPIO11 (SCLK)', signal: 'SPI_SCK', gpio: 11, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { pin: 24, name: 'GPIO8 (CE0)', signal: 'SPI_CS', gpio: 8, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { pin: 25, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 26, name: 'GPIO7 (CE1)', signal: 'SPI_CS', gpio: 7, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { pin: 27, name: 'GPIO0 (ID_SD)', signal: 'I2C_EEPROM', gpio: 0, voltage: 3.3, color: getSignalPinColor('I2C_EEPROM') },
  { pin: 28, name: 'GPIO1 (ID_SC)', signal: 'I2C_EEPROM', gpio: 1, voltage: 3.3, color: getSignalPinColor('I2C_EEPROM') },
  { pin: 29, name: 'GPIO5', signal: 'GPIO', gpio: 5, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 30, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 31, name: 'GPIO6', signal: 'GPIO', gpio: 6, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 32, name: 'GPIO12 (PWM0)', signal: 'PWM', gpio: 12, voltage: 3.3, color: getSignalPinColor('PWM') },
  { pin: 33, name: 'GPIO13 (PWM1)', signal: 'PWM', gpio: 13, voltage: 3.3, color: getSignalPinColor('PWM') },
  { pin: 34, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 35, name: 'GPIO19 (PCM_FS)', signal: 'GPIO', gpio: 19, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 36, name: 'GPIO16', signal: 'GPIO', gpio: 16, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 37, name: 'GPIO26', signal: 'GPIO', gpio: 26, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 38, name: 'GPIO20 (PCM_DIN)', signal: 'GPIO', gpio: 20, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { pin: 39, name: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { pin: 40, name: 'GPIO21 (PCM_DOUT)', signal: 'GPIO', gpio: 21, voltage: 3.3, color: getSignalPinColor('GPIO') },
];

function makeRoundedBoardShape(w, d, cornerR, inset = 0) {
  const bw = Math.max(2, w - inset * 2);
  const bd = Math.max(2, d - inset * 2);
  const hw = bw * 0.5;
  const hd = bd * 0.5;
  const r = Math.max(0.2, Math.min(cornerR - inset, hw * 0.45, hd * 0.45));
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

function buildDrilledPcbBodyGeometry(w, d, pcbH, cornerR, sx, sz) {
  const bevel = 0.08;
  const shape = makeRoundedBoardShape(w, d, cornerR, bevel);
  const hw = w * 0.5;
  const hd = d * 0.5;

  const toShapeX = (mm) => -hw + mm * sx;
  const toShapeY = (mm) => hd - mm * sz;

  const holes = [
    [3.5, 3.5, 1.375],
    [61.5, 3.5, 1.375],
    [3.5, 52.5, 1.375],
    [61.5, 52.5, 1.375],
    [60.6, 9.8, 1.25],
    [16.4, 31.2, 1.25],
  ];

  holes.forEach(([mx, my, mr]) => {
    const hole = new THREE.Path();
    hole.absarc(toShapeX(mx), toShapeY(my), mr * Math.min(sx, sz) + bevel, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });

  const innerH = Math.max(0.2, pcbH - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildRoundedPcbFaceGeometry(w, d, cornerR, isBottom = false) {
  const shape = makeRoundedBoardShape(w, d, cornerR, 0.06);
  const geo = new THREE.ShapeGeometry(shape, 16);

  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w * 0.5) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + d * 0.5) / d;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.rotateX(-Math.PI / 2);

  if (isBottom) {
    const idx = geo.getIndex();
    if (idx) {
      const arr = idx.array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      idx.needsUpdate = true;
    }
    const norm = geo.attributes.normal;
    for (let i = 0; i < norm.count; i++) {
      norm.setXYZ(i, 0, -1, 0);
    }
    norm.needsUpdate = true;
  }

  return geo;
}

function addJstShSocket(buckets, { x, y, z, pinCount = 3, rotY = 0, vertical = false }) {
  const pitch = 1.0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const localToWorld = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];

  if (vertical) {
    const w = pinCount * pitch + 2.0;
    const h = 4.1;
    const d = 3.1;
    const wallT = 0.45;
    const cy = y + h * 0.5;

    const floor = createChamferedBoxGeometry(w, 0.6, d, 0.08);
    pushGeoToBucket(buckets, 'fpcCream', floor, x, y + 0.3, z, 0, rotY, 0);

    [-1, 1].forEach((side) => {
      const sideWall = createChamferedBoxGeometry(0.6, h, d, 0.08);
      const [swX, swZ] = localToWorld(side * (w * 0.5 - 0.3), 0);
      pushGeoToBucket(buckets, 'fpcCream', sideWall, swX, cy, swZ, 0, rotY, 0);

      const frontBackWall = createChamferedBoxGeometry(w - wallT * 2, h, 0.52, 0.08);
      const [fbX, fbZ] = localToWorld(0, side * (d * 0.5 - 0.26));
      pushGeoToBucket(buckets, 'fpcCream', frontBackWall, fbX, cy, fbZ, 0, rotY, 0);

      const [earX, earZ] = localToWorld(side * (w * 0.5 + 0.25), 0);
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.65, 0.28, 1.5), earX, y + 0.14, earZ, 0, rotY, 0);
    });

    pushGeoToBucket(
      buckets,
      'darkCavity',
      new THREE.BoxGeometry(w - 1.2, h - 0.8, d - 1.1),
      x,
      y + h * 0.56,
      z,
      0,
      rotY,
      0
    );

    for (let i = 0; i < pinCount; i++) {
      const lx = (i - (pinCount - 1) * 0.5) * pitch;
      const [px, pz] = localToWorld(lx, 0);
      pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.28, 2.6, 0.28), px, y + 1.9, pz, 0, rotY, 0);
      const [tailX, tailZ] = localToWorld(lx, -d * 0.5 - 0.2);
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.35, 0.22, 0.7), tailX, y + 0.11, tailZ, 0, rotY, 0);
    }
    return;
  }

  const w = pinCount * pitch + 2.0;
  const h = 2.85;
  const d = 4.25;
  const wallT = 0.42;
  const cy = y + h * 0.5;

  const backWall = createChamferedBoxGeometry(w, h, 0.9, 0.1);
  const [bwX, bwZ] = localToWorld(0, -d * 0.5 + 0.45);
  pushGeoToBucket(buckets, 'fpcCream', backWall, bwX, cy, bwZ, 0, rotY, 0);

  [-1, 1].forEach((side) => {
    const sideWall = createChamferedBoxGeometry(0.65, h, d, 0.1);
    const [swX, swZ] = localToWorld(side * (w * 0.5 - 0.325), 0);
    pushGeoToBucket(buckets, 'fpcCream', sideWall, swX, cy, swZ, 0, rotY, 0);

    const [earX, earZ] = localToWorld(side * (w * 0.5 + 0.28), -0.35);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.7, 0.3, 1.7), earX, y + 0.15, earZ, 0, rotY, 0);
  });

  const floor = new THREE.BoxGeometry(w - wallT * 2, 0.5, d - 0.35);
  const [flX, flZ] = localToWorld(0, 0.12);
  pushGeoToBucket(buckets, 'fpcCream', floor, flX, y + 0.25, flZ, 0, rotY, 0);

  const topLip = createChamferedBoxGeometry(w - 0.5, 0.45, d * 0.48, 0.08);
  const [tlX, tlZ] = localToWorld(0, -d * 0.24);
  pushGeoToBucket(buckets, 'fpcCream', topLip, tlX, y + h - 0.225, tlZ, 0, rotY, 0);

  const [cavX, cavZ] = localToWorld(0, 0.48);
  pushGeoToBucket(
    buckets,
    'darkCavity',
    new THREE.BoxGeometry(w - 1.25, h - 0.85, d * 0.62),
    cavX,
    y + 1.3,
    cavZ,
    0,
    rotY,
    0
  );

  for (let i = 0; i < pinCount; i++) {
    const lx = (i - (pinCount - 1) * 0.5) * pitch;
    const [px, pz] = localToWorld(lx, 0.32);
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.28, 0.32, 2.4), px, y + 1.45, pz, 0, rotY, 0);
    const [tailX, tailZ] = localToWorld(lx, -d * 0.5 - 0.15);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.36, 0.22, 0.8), tailX, y + 0.11, tailZ, 0, rotY, 0);
  }
}

function addPowerPushButton(buckets, { x, y, z }) {
  const w = 3.7;
  const h = 2.05;
  const d = 4.5;
  const cy = y + h * 0.5;

  const base = createChamferedBoxGeometry(w, h, d, 0.14);
  pushGeoToBucket(buckets, 'pbtBlack', base, x, cy, z);

  const bracket = createChamferedBoxGeometry(w + 0.24, 0.35, d + 0.24, 0.08);
  pushGeoToBucket(buckets, 'steelBrushed', bracket, x, y + h - 0.1, z);

  const actuator = createChamferedBoxGeometry(1.5, 1.15, 2.0, 0.16);
  pushGeoToBucket(buckets, 'fpcCream', actuator, x - w * 0.5 - 0.42, cy, z);

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.1, 0.26, 0.8), x + 0.2, y + 0.13, z + side * (d * 0.5 + 0.18));
  });
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const pcbH = 1.5;
  const cornerR = Math.min(3.0, w * 0.05, d * 0.08);
  const sx = w / 85.0;
  const sz = d / 56.0;
  const sy = h / 17.0;
  const toX = (mm) => -w / 2 + mm * sx;
  const toZ = (mm) => -d / 2 + mm * sz;

  const mats = getSharedPartMaterials();
  const buckets = createGeoBucketStore();

  // --- 1. ROUNDED DRILLED FR-4 PCB SUBSTRATE + ROUNDED TOP/BOTTOM PBR SKINS ---
  const pcbGeo = buildDrilledPcbBodyGeometry(w, d, pcbH, cornerR, sx, sz);
  const pcbMesh = new THREE.Mesh(pcbGeo, [mats.pcbBaseGreen, mats.fr4Edge]);
  g.add(pcbMesh);

  [
    [3.5, 3.5, 1.38],
    [61.5, 3.5, 1.38],
    [3.5, 52.5, 1.38],
    [61.5, 52.5, 1.38],
    [60.6, 9.8, 1.25],
    [16.4, 31.2, 1.25],
  ].forEach(([mx, my, mr]) => {
    const barrel = new THREE.CylinderGeometry(mr * sx, mr * sx, pcbH + 0.02, 18, 1, true);
    pushGeoToBucket(buckets, 'goldEnig', barrel, toX(mx), pcbH * 0.5, toZ(my));
  });

  const pcbMaps = getPi5PcbMaps();

  const topMesh = new THREE.Mesh(
    buildRoundedPcbFaceGeometry(w, d, cornerR, false),
    new THREE.MeshStandardMaterial({
      map: pcbMaps.top.map,
      normalMap: pcbMaps.top.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pcbMaps.top.roughnessMap,
      metalnessMap: pcbMaps.top.metalnessMap,
      metalness: 1.0,
      roughness: 1.0,
      alphaTest: 0.5,
    })
  );
  topMesh.position.set(0, pcbH + 0.012, 0);
  g.add(topMesh);

  const botMesh = new THREE.Mesh(
    buildRoundedPcbFaceGeometry(w, d, cornerR, true),
    new THREE.MeshStandardMaterial({
      map: pcbMaps.bottom.map,
      normalMap: pcbMaps.bottom.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pcbMaps.bottom.roughnessMap,
      metalnessMap: pcbMaps.bottom.metalnessMap,
      metalness: 1.0,
      roughness: 1.0,
      alphaTest: 0.5,
    })
  );
  botMesh.position.set(0, -0.012, 0);
  g.add(botMesh);

  // --- 2. UNDERSIDE MICRO-SD PUSH-PUSH SLOT & BOTTOM DECOUPLING CAPS ---
  addMicroSdSlot(buckets, {
    x: toX(6.1),
    y: 0,
    z: toZ(28.0),
    w: 13.4 * sx,
    h: 1.55,
    d: 14.0 * sz,
  });

  for (let i = 0; i < 6; i++) {
    addMlccCap(buckets, toX(24.5 + i * 1.75), -0.02, toZ(24.5), Math.PI / 2, { len: 1.2, wid: 0.65, h: 0.52 });
    addMlccCap(buckets, toX(24.5 + i * 1.75), -0.02, toZ(28.8), Math.PI / 2, { len: 1.2, wid: 0.65, h: 0.52 });
  }
  for (let i = 0; i < 4; i++) {
    addMlccCap(buckets, toX(43.2), -0.02, toZ(22.5 + i * 2.5), 0, { len: 1.2, wid: 0.65, h: 0.52 });
  }

  // --- 3. MICRON LPDDR4X-4267 SDRAM (HORIZONTAL ABOVE SoC) ---
  const ramX = toX(32.5);
  const ramZ = toZ(17.6);
  const ramBody = createChamferedBoxGeometry(13.6 * sx, 1.25, 9.6 * sz, 0.14);
  pushGeoToBucket(buckets, 'icEpoxy', ramBody, ramX, pcbH + 0.64, ramZ);

  const ramTopGeo = new THREE.PlaneGeometry(12.6 * sx, 8.6 * sz);
  ramTopGeo.rotateX(-Math.PI / 2);
  const ramTop = new THREE.Mesh(
    ramTopGeo,
    new THREE.MeshStandardMaterial({
      map: getPi5RamTopTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  ramTop.position.set(ramX, pcbH + 1.28, ramZ);
  g.add(ramTop);

  // --- 4. BROADCOM BCM2712 SoC (TWO-TIER STEPPED CHAMPAGNE-NICKEL IHS + BGA SUBSTRATE) ---
  const socX = toX(31.0);
  const socZ = toZ(31.8);

  const bgaSub = createChamferedBoxGeometry(15.6 * sx, 0.65, 15.6 * sz, 0.1);
  pushGeoToBucket(buckets, 'goldEnig', bgaSub, socX, pcbH + 0.325, socZ);

  const ihsShoulder = createChamferedBoxGeometry(14.8 * sx, 0.85, 14.8 * sz, 0.18);
  pushGeoToBucket(buckets, 'nickelIhs', ihsShoulder, socX, pcbH + 1.05, socZ);

  const ihsCrown = createChamferedBoxGeometry(14.8 * sx, 0.62, 11.4 * sz, 0.24);
  pushGeoToBucket(buckets, 'nickelIhs', ihsCrown, socX, pcbH + 1.72, socZ);

  pushGeoToBucket(
    buckets,
    'darkCavity',
    new THREE.CylinderGeometry(0.45, 0.45, 0.15, 12),
    socX - 6.2 * sx,
    pcbH + 1.48,
    socZ - 6.4 * sz
  );

  const socTopGeo = new THREE.PlaneGeometry(12.2 * sx, 9.6 * sz);
  socTopGeo.rotateX(-Math.PI / 2);
  const socTop = new THREE.Mesh(
    socTopGeo,
    new THREE.MeshStandardMaterial({
      map: getPi5SocTopTexture(),
      transparent: true,
      depthWrite: false,
      metalness: 0.35,
      roughness: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  socTop.position.set(socX, pcbH + 2.04, socZ);
  g.add(socTop);

  // --- 5. RASPBERRY PI RP1 I/O SOUTHBRIDGE CONTROLLER ---
  const rp1X = toX(53.8);
  const rp1Z = toZ(21.8);
  const rp1Body = createChamferedBoxGeometry(11.2 * sx, 1.05, 11.2 * sz, 0.12);
  pushGeoToBucket(buckets, 'icEpoxy', rp1Body, rp1X, pcbH + 0.56, rp1Z);
  pushGeoToBucket(
    buckets,
    'solderHasl',
    new THREE.BoxGeometry(11.6 * sx, 0.14, 11.6 * sz),
    rp1X,
    pcbH + 0.07,
    rp1Z
  );

  const rp1TopGeo = new THREE.PlaneGeometry(10.2 * sx, 10.2 * sz);
  rp1TopGeo.rotateX(-Math.PI / 2);
  const rp1Top = new THREE.Mesh(
    rp1TopGeo,
    new THREE.MeshStandardMaterial({
      map: getPi5Rp1TopTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  rp1Top.position.set(rp1X, pcbH + 1.1, rp1Z);
  g.add(rp1Top);

  // --- 6. WI-FI/BT RF SHIELD CAN ---
  const rfX = toX(13.2);
  const rfZ = toZ(13.4);
  const rfCan = createChamferedBoxGeometry(10.6 * sx, 2.25, 12.0 * sz, 0.28);
  pushGeoToBucket(buckets, 'steelBrushed', rfCan, rfX, pcbH + 1.125, rfZ);
  const rfLip = createChamferedBoxGeometry(8.8 * sx, 0.12, 10.2 * sz, 0.12);
  pushGeoToBucket(buckets, 'steelBrushed', rfLip, rfX, pcbH + 2.26, rfZ);
  [-4.5, 4.5].forEach((ox) => {
    [-5.2, 5.2].forEach((oz) => {
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.1, 0.35, 1.1), rfX + ox * sx, pcbH + 0.16, rfZ + oz * sz);
    });
  });

  // --- 7. RENESAS/DIALOG DA9091 PMIC, 45-DEG BCM54213PE, 4-PHASE INDUCTOR ROW & CRYSTAL ---
  addQfnPackage(buckets, g, {
    x: toX(11.8),
    y: pcbH,
    z: toZ(42.4),
    w: 6.2 * sx,
    h: 0.85,
    d: 6.2 * sz,
    leadsPerSide: 12,
    leadOut: 0.24,
    rotateDeg: 0,
    lines: [
      { text: 'dialog', font: '700 22px system-ui, sans-serif' },
      { text: 'DA9091', font: '700 22px monospace' },
      { text: '2324AC', font: '600 17px monospace' },
    ],
  });

  [8.4, 11.6, 14.8, 18.0].forEach((ix) => {
    addShieldedInductor(buckets, g, toX(ix), pcbH, toZ(35.8), 0, {
      w: 2.75 * sx,
      h: 1.45,
      d: 2.75 * sz,
      lines: [{ text: 'R47', font: '700 32px monospace' }],
    });
  });

  addQfnPackage(buckets, g, {
    x: toX(59.2),
    y: pcbH,
    z: toZ(32.0),
    w: 5.8 * sx,
    h: 0.85,
    d: 5.8 * sz,
    rotY: Math.PI / 4,
    leadsPerSide: 12,
    leadOut: 0.24,
    rotateDeg: 0,
    lines: [
      { text: 'BCM54213PE', font: '700 20px monospace' },
      { text: 'B1KMLG', font: '600 17px monospace' },
      { text: 'TA2320', font: '600 16px monospace' },
    ],
  });

  addShieldedInductor(buckets, g, toX(64.8), pcbH, toZ(13.8), 0, {
    w: 3.3 * sx,
    h: 2.2,
    d: 5.0 * sz,
    rotateDeg: -90,
    lines: [
      { text: '100', font: '700 34px monospace' },
      { text: '3E', font: '700 24px monospace' },
    ],
  });

  addSmdDiode(buckets, toX(16.0), pcbH, toZ(47.4), Math.PI / 2, {
    w: 3.4 * sx,
    h: 1.55,
    d: 2.4 * sz,
  });

  addCrystalCan(buckets, g, toX(56.6), pcbH, toZ(38.0), 0, {
    w: 3.2 * sx,
    h: 0.85,
    d: 2.5 * sz,
    lines: [{ text: '50.00', font: '700 22px monospace' }],
  });

  // --- 8. ALIGNED MLCC CAPACITORS, RESISTORS, SOT-23, POWER BUTTON & STATUS LED ---
  const mlccList = [
    [26.5, 11.8, 0], [29.5, 11.8, 0], [32.5, 11.8, 0], [35.5, 11.8, 0],
    [40.4, 24.8, Math.PI / 2], [40.4, 28.0, Math.PI / 2], [40.4, 31.2, Math.PI / 2], [40.4, 34.4, Math.PI / 2],
    [49.8, 15.2, 0], [52.6, 15.2, 0], [55.4, 15.2, 0], [58.2, 15.2, 0],
    [6.4, 39.2, Math.PI / 2], [6.4, 44.8, Math.PI / 2], [16.4, 40.6, 0], [16.4, 43.8, 0],
    [21.6, 50.8, Math.PI / 2], [32.8, 49.0, Math.PI / 2], [54.6, 40.5, Math.PI / 2], [54.6, 44.0, Math.PI / 2],
  ];
  mlccList.forEach(([cx, cz, rot]) => {
    addMlccCap(buckets, toX(cx), pcbH, toZ(cz), rot, { len: 1.55 * sx, wid: 0.82 * sz, h: 0.68 });
  });

  const resList = [
    [6.4, 48.2, 0], [16.4, 47.4, Math.PI / 2],
    [54.2, 33.4, 0], [54.2, 35.4, 0], [64.2, 19.6, 0],
  ];
  resList.forEach(([rx, rz, rot]) => {
    addSmdResistor(buckets, toX(rx), pcbH, toZ(rz), rot, { len: 1.45 * sx, wid: 0.78 * sz, h: 0.44 });
  });

  [
    [7.4, 33.4, 0],
    [23.0, 48.2, Math.PI / 2],
    [42.5, 48.0, Math.PI / 2],
  ].forEach(([sxMm, szMm, rot]) => {
    addSot23Package(buckets, toX(sxMm), pcbH, toZ(szMm), rot);
  });

  addPowerPushButton(buckets, {
    x: toX(2.4),
    y: pcbH,
    z: toZ(40.2),
  });

  addSmdLed(buckets, g, toX(2.6), pcbH, toZ(45.8), 0, 0x22c55e);

  // --- 9. PCIe 2.0 x1 FFC (LEFT) & DUAL 22-PIN MIPI CAM/DISP 1 & 0 (BOTTOM-RIGHT-CENTER) ---
  addFpcRibbonSocket(buckets, {
    x: toX(3.8),
    y: pcbH,
    z: toZ(25.8),
    length: 14.6 * sz,
    width: 2.9 * sx,
    height: 3.6,
    latchSide: -1,
    pinCount: 16,
  });

  addFpcRibbonSocket(buckets, {
    x: toX(46.2),
    y: pcbH,
    z: toZ(46.2),
    length: 15.4 * sz,
    width: 2.7 * sx,
    height: 3.5,
    latchSide: 1,
    pinCount: 22,
  });

  addFpcRibbonSocket(buckets, {
    x: toX(51.4),
    y: pcbH,
    z: toZ(46.2),
    length: 15.4 * sz,
    width: 2.7 * sx,
    height: 3.5,
    latchSide: 1,
    pinCount: 22,
  });

  // --- 10. JST-SH MICRO HEADERS (VERTICAL 4-PIN FAN TOP-RIGHT, 3-PIN UART, 2-PIN RTC BAT) ---
  const fanX = toX(65.2);
  const fanZ = toZ(6.8);
  addJstShSocket(buckets, { x: fanX, y: pcbH, z: fanZ, pinCount: 4, rotY: 0, vertical: true });

  const uartX = toX(32.8);
  const uartZ = toZ(52.8);
  addJstShSocket(buckets, { x: uartX, y: pcbH, z: uartZ, pinCount: 3, rotY: 0 });

  const batX = toX(18.4);
  const batZ = toZ(52.8);
  addJstShSocket(buckets, { x: batX, y: pcbH, z: batZ, pinCount: 2, rotY: 0 });

  // --- 11. 40-PIN GPIO (J8) & RELOCATED 4-PIN PoE+ (J14) HEADERS ---
  const gpioCenterX = toX(32.5);
  const gpioCenterZ = toZ(3.5);
  addPinHeaderStrip({
    buckets,
    parentGroup: g,
    addPort,
    centerX: gpioCenterX,
    baseY: pcbH,
    centerZ: gpioCenterZ,
    cols: 20,
    rows: 2,
    pitch: 2.54 * sx,
    pinHeight: 8.4,
    skirtHeight: 2.5,
    pinDefs: PI5_GPIO_PINS,
  });

  addPinHeaderStrip({
    buckets,
    parentGroup: g,
    addPort: null,
    centerX: toX(58.2),
    baseY: pcbH,
    centerZ: toZ(44.4),
    cols: 2,
    rows: 2,
    pitch: 2.54 * sx,
    pinHeight: 8.0,
    skirtHeight: 2.3,
  });

  // --- 12. RIGHT-EDGE CONNECTORS (PI 5 LAYOUT: USB 2.0 TOP, USB 3.0 MID, ETHERNET BOTTOM) ---
  const stackH = Math.max(8, 15.3 * sy);
  const usbZ2 = toZ(9.0);
  const usbZ3 = toZ(27.0);
  const ethZ = toZ(45.75);
  const usbCenterX = w / 2 - 6.0 * sx;
  const ethCenterX = w / 2 - 8.0 * sx;
  const ethH = Math.max(7, 13.5 * sy);

  addHollowUsbAStack(buckets, g, {
    x: usbCenterX,
    y: pcbH,
    z: usbZ2,
    w: 17.0 * sx,
    h: stackH,
    d: 13.5 * sz,
    isUsb3: false,
    topLabel: [{ text: 'EDAC', font: '700 44px system-ui, sans-serif' }],
  });

  addHollowUsbAStack(buckets, g, {
    x: usbCenterX,
    y: pcbH,
    z: usbZ3,
    w: 17.0 * sx,
    h: stackH,
    d: 13.5 * sz,
    isUsb3: true,
  });

  addHollowRj45Jack(buckets, g, {
    x: ethCenterX,
    y: pcbH,
    z: ethZ,
    w: 21.0 * sx,
    h: ethH,
    d: 16.0 * sz,
    topLines: [
      { text: 'Trxcom®', font: '800 34px system-ui, sans-serif' },
      { text: 'TRJG0926HENL', font: '700 22px monospace' },
      { text: 'China M 2322', font: '600 20px monospace' },
    ],
  });

  // --- 13. BOTTOM-EDGE HOLLOW USB-C & DUAL MICRO-HDMI ---
  const usbcX = toX(11.2);
  const hdmi0X = toX(26.0);
  const hdmi1X = toX(39.5);

  addHollowUsbC(buckets, {
    x: usbcX,
    y: pcbH,
    z: d / 2 - 2.35,
    w: 8.95,
    h: 3.2,
    d: 7.4,
  });

  [hdmi0X, hdmi1X].forEach((hx) => {
    addHollowMicroHdmi(buckets, {
      x: hx,
      y: pcbH,
      z: d / 2 - 2.45,
      w: 6.6,
      h: 2.9,
      d: 7.2,
    });
  });

  flushGeoBuckets(g, buckets, mats);

  // --- 14. ELECTRICAL PORTS ---
  addPort('usbc_pwr', 'USB-C Power In (5V/5A)', 0xef4444, [usbcX, pcbH + 1.7, d / 2 + 1.2], [0, 0, 1]);
  addPort('hdmi0', 'Micro-HDMI 0', 0x38bdf8, [hdmi0X, pcbH + 1.5, d / 2 + 1.2], [0, 0, 1]);
  addPort('hdmi1', 'Micro-HDMI 1', 0x38bdf8, [hdmi1X, pcbH + 1.5, d / 2 + 1.2], [0, 0, 1]);

  const usbPortX = w / 2 + 3.5 * sx;
  addPort('usb2_bot', 'USB 2.0 Bottom', 0x60a5fa, [usbPortX, pcbH + 4.2 * sy, usbZ2], [1, 0, 0]);
  addPort('usb2_top', 'USB 2.0 Top', 0x60a5fa, [usbPortX, pcbH + 11.2 * sy, usbZ2], [1, 0, 0]);
  addPort('usb3_bot', 'USB 3.0 Bottom (Blue)', 0x2563eb, [usbPortX, pcbH + 4.2 * sy, usbZ3], [1, 0, 0]);
  addPort('usb3_top', 'USB 3.0 Top (Blue)', 0x2563eb, [usbPortX, pcbH + 11.2 * sy, usbZ3], [1, 0, 0]);
  addPort('eth', 'Gigabit Ethernet', 0x94a3b8, [usbPortX, pcbH + ethH * 0.5, ethZ], [1, 0, 0]);

  addPort('fan_pwm', '4-Pin PWM Fan Header', 0xf59e0b, [fanX, pcbH + 3.6, fanZ], [0, 1, 0], {
    kind: 'pwm',
    noIdleSphere: true,
    sphereRadius: 1.25,
  });
  addPort('uart_dbg', '3-Pin Debug UART', 0xa855f7, [uartX, pcbH + 2.4, uartZ + 1.4], [0, 0, 1], {
    kind: 'jst4',
    noIdleSphere: true,
    sphereRadius: 1.25,
  });
  addPort('rtc_bat', '2-Pin RTC Battery', 0x22c55e, [batX, pcbH + 2.4, batZ + 1.4], [0, 0, 1], {
    kind: 'jst4',
    noIdleSphere: true,
    sphereRadius: 1.25,
  });
}