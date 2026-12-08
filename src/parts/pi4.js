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
  addAudioJack35,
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
  getPi4PcbMaps,
  getPi4SocTopTexture,
  getPi4RamTopTexture,
} from './textures/pi4Textures.js';

export const meta = {
  type: 'pi4',
  label: 'Raspberry Pi 4 Model B',
  defaultName: 'Pi 4B',
  defaultMount: 'base',
  dims: { w: 85.0, d: 56.0, h: 17.0 },
};

const PI4_GPIO_PINS = [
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
    [10.2, 30.8, 0.4],
    [12.74, 30.8, 0.4],
    [15.28, 30.8, 0.4],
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
    [3.5, 3.5],
    [61.5, 3.5],
    [3.5, 52.5],
    [61.5, 52.5],
  ].forEach(([mx, my]) => {
    const barrel = new THREE.CylinderGeometry(1.38 * sx, 1.38 * sx, pcbH + 0.02, 18, 1, true);
    pushGeoToBucket(buckets, 'goldEnig', barrel, toX(mx), pcbH * 0.5, toZ(my));
  });

  const pcbMaps = getPi4PcbMaps();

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

  // --- 3. BROADCOM BCM2711 SoC + STEPPED BGA SUBSTRATE + CHAMPAGNE-NICKEL IHS ---
  const socX = toX(29.0);
  const socZ = toZ(26.2);

  const bgaSub = createChamferedBoxGeometry(15.2 * sx, 0.72, 15.2 * sz, 0.1);
  pushGeoToBucket(buckets, 'pcbBaseGreen', bgaSub, socX, pcbH + 0.36, socZ);

  const ihs = createChamferedBoxGeometry(13.6 * sx, 1.42, 13.6 * sz, 0.35);
  pushGeoToBucket(buckets, 'nickelIhs', ihs, socX, pcbH + 1.4, socZ);

  const socTopGeo = new THREE.PlaneGeometry(11.6 * sx, 11.6 * sz);
  socTopGeo.rotateX(-Math.PI / 2);
  const socTop = new THREE.Mesh(
    socTopGeo,
    new THREE.MeshStandardMaterial({
      map: getPi4SocTopTexture(),
      transparent: true,
      depthWrite: false,
      metalness: 0.35,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  socTop.position.set(socX, pcbH + 2.12, socZ);
  g.add(socTop);

  // --- 4. MICRON LPDDR4 SDRAM ---
  const ramX = toX(44.6);
  const ramZ = toZ(25.8);
  const ramBody = createChamferedBoxGeometry(10.6 * sx, 1.32, 13.8 * sz, 0.14);
  pushGeoToBucket(buckets, 'icEpoxy', ramBody, ramX, pcbH + 0.68, ramZ);

  const ramTopGeo = new THREE.PlaneGeometry(9.6 * sx, 12.8 * sz);
  ramTopGeo.rotateX(-Math.PI / 2);
  const ramTop = new THREE.Mesh(
    ramTopGeo,
    new THREE.MeshStandardMaterial({
      map: getPi4RamTopTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  ramTop.position.set(ramX, pcbH + 1.36, ramZ);
  g.add(ramTop);

  // --- 5. WI-FI/BT RF SHIELD CAN (CYW43455) ---
  const rfX = toX(13.5);
  const rfZ = toZ(11.4);
  const rfCan = createChamferedBoxGeometry(10.8 * sx, 2.25, 12.2 * sz, 0.28);
  pushGeoToBucket(buckets, 'steelBrushed', rfCan, rfX, pcbH + 1.125, rfZ);
  const rfLip = createChamferedBoxGeometry(9.0 * sx, 0.12, 10.4 * sz, 0.12);
  pushGeoToBucket(buckets, 'steelBrushed', rfLip, rfX, pcbH + 2.26, rfZ);
  [-4.6, 4.6].forEach((ox) => {
    [-5.4, 5.4].forEach((oz) => {
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.1, 0.35, 1.1), rfX + ox * sx, pcbH + 0.16, rfZ + oz * sz);
    });
  });

  // --- 6. BCM54213PE GbE PHY, VLI VL805 USB3, MxL7704 PMIC, INDUCTORS & CRYSTAL ---
  addQfnPackage(buckets, g, {
    x: toX(56.2),
    y: pcbH,
    z: toZ(20.6),
    w: 6.1 * sx,
    h: 0.85,
    d: 6.1 * sz,
    leadsPerSide: 12,
    leadOut: 0.26,
    rotateDeg: -90,
    lines: [
      { text: 'BCM54213PE', font: '700 22px monospace' },
      { text: 'B1KMLG', font: '600 18px monospace' },
      { text: 'TA1908 P21', font: '600 16px monospace' },
    ],
  });

  addQfnPackage(buckets, g, {
    x: toX(57.5),
    y: pcbH,
    z: toZ(33.8),
    w: 8.6 * sx,
    h: 0.95,
    d: 8.6 * sz,
    leadsPerSide: 17,
    leadOut: 0.48,
    qfpGullWing: true,
    rotateDeg: 180,
    lines: [
      { text: 'VLI', font: '800 32px system-ui, sans-serif' },
      { text: 'VL805-Q6', font: '700 20px monospace' },
      { text: 'A19438Y4000', font: '600 16px monospace' },
    ],
  });

  addQfnPackage(buckets, g, {
    x: toX(11.4),
    y: pcbH,
    z: toZ(44.2),
    w: 5.2 * sx,
    h: 0.85,
    d: 5.2 * sz,
    leadsPerSide: 10,
    leadOut: 0.24,
    rotateDeg: -90,
    lines: [
      { text: 'MxL', font: '800 28px system-ui, sans-serif' },
      { text: '7704-R4', font: '700 20px monospace' },
      { text: 'F3VW01', font: '600 17px monospace' },
    ],
  });

  addShieldedInductor(buckets, g, toX(18.6), pcbH, toZ(42.0), 0, {
    w: 4.3 * sx,
    h: 1.85,
    d: 4.3 * sz,
    lines: [{ text: 'R47', font: '700 36px monospace' }],
  });

  addShieldedInductor(buckets, g, toX(66.5), pcbH, toZ(24.5), 0, {
    w: 4.6 * sx,
    h: 2.7,
    d: 5.2 * sz,
    rotateDeg: -90,
    lines: [
      { text: '100', font: '700 34px monospace' },
      { text: '91QPF', font: '600 22px monospace' },
    ],
  });

  addShieldedInductor(buckets, g, toX(10.8), pcbH, toZ(49.5), 0, {
    w: 3.1 * sx,
    h: 1.4,
    d: 3.1 * sz,
  });

  addSmdDiode(buckets, toX(20.0), pcbH, toZ(48.8), Math.PI / 2, {
    w: 3.7 * sx,
    h: 1.7,
    d: 2.6 * sz,
  });

  addCrystalCan(buckets, g, toX(57.5), pcbH, toZ(43.2), 0, {
    w: 3.2 * sx,
    h: 0.85,
    d: 2.5 * sz,
    lines: [{ text: '54.00', font: '700 22px monospace' }],
  });

  // --- 7. ALIGNED MLCC CAPACITORS, RESISTORS, SOT-23 TRANSISTORS & STATUS LEDS ---
  const mlccList = [
    [22.4, 34.4, 0], [25.0, 34.4, 0], [27.6, 34.4, 0], [30.2, 34.4, 0], [32.8, 34.4, 0],
    [40.8, 17.2, 0], [43.6, 17.2, 0], [46.4, 17.2, 0],
    [51.4, 21.8, Math.PI / 2], [51.4, 25.0, Math.PI / 2], [51.4, 28.2, Math.PI / 2], [51.4, 31.4, Math.PI / 2],
    [61.2, 17.5, Math.PI / 2], [61.2, 22.8, Math.PI / 2], [63.0, 30.2, 0], [63.0, 33.8, 0],
    [6.6, 40.5, Math.PI / 2], [6.6, 43.5, Math.PI / 2], [6.6, 46.8, Math.PI / 2],
    [14.8, 39.2, 0], [17.8, 39.2, 0], [21.8, 40.0, Math.PI / 2], [23.8, 46.8, 0],
    [20.8, 50.8, Math.PI / 2], [32.6, 50.8, Math.PI / 2], [49.4, 42.2, 0], [52.2, 41.2, Math.PI / 2],
  ];
  mlccList.forEach(([cx, cz, rot]) => {
    addMlccCap(buckets, toX(cx), pcbH, toZ(cz), rot, { len: 1.55 * sx, wid: 0.82 * sz, h: 0.68 });
  });

  const resList = [
    [6.4, 35.5, 0], [6.4, 38.4, 0], [16.5, 46.8, Math.PI / 2],
    [52.6, 37.8, 0], [54.0, 46.2, Math.PI / 2], [61.2, 40.5, 0],
  ];
  resList.forEach(([rx, rz, rot]) => {
    addSmdResistor(buckets, toX(rx), pcbH, toZ(rz), rot, { len: 1.45 * sx, wid: 0.78 * sz, h: 0.44 });
  });

  [
    [7.4, 33.6, 0],
    [7.4, 49.0, Math.PI],
    [25.2, 48.2, Math.PI / 2],
    [48.2, 46.8, Math.PI / 2],
  ].forEach(([sxMm, szMm, rot]) => {
    addSot23Package(buckets, toX(sxMm), pcbH, toZ(szMm), rot);
  });

  addSmdLed(buckets, g, toX(2.9), pcbH, toZ(35.5), 0, 0x22c55e);
  addSmdLed(buckets, g, toX(2.9), pcbH, toZ(38.4), 0, 0xef4444);

  // --- 8. DISPLAY (J4) & CAMERA (J3) FPC RIBBON CONNECTORS ---
  addFpcRibbonSocket(buckets, {
    x: toX(4.1),
    y: pcbH,
    z: toZ(27.5),
    length: 21.2 * sz,
    width: 2.9 * sx,
    height: 4.0,
    latchSide: -1,
    pinCount: 15,
  });

  addFpcRibbonSocket(buckets, {
    x: toX(45.5),
    y: pcbH,
    z: toZ(45.5),
    length: 19.6 * sz,
    width: 2.9 * sx,
    height: 4.0,
    latchSide: 1,
    pinCount: 15,
  });

  // --- 9. 40-PIN GPIO (J8) & 4-PIN PoE (J14) SEGMENTED HEADERS ---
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
    pinDefs: PI4_GPIO_PINS,
  });

  addPinHeaderStrip({
    buckets,
    parentGroup: g,
    addPort: null,
    centerX: toX(61.5),
    baseY: pcbH,
    centerZ: toZ(13.0),
    cols: 2,
    rows: 2,
    pitch: 2.54 * sx,
    pinHeight: 8.0,
    skirtHeight: 2.3,
  });

  // --- 10. RIGHT-EDGE HOLLOW USB 2.0, USB 3.0 & GIGABIT ETHERNET ---
  const stackH = Math.max(8, 15.3 * sy);
  const usbZ2 = d / 2 - 9.0 * sz;
  const usbZ3 = d / 2 - 27.0 * sz;
  const ethZ = d / 2 - 45.75 * sz;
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
      { text: 'China M 1904', font: '600 20px monospace' },
    ],
  });

  // --- 11. BOTTOM-EDGE HOLLOW USB-C, DUAL MICRO-HDMI & 3.5MM A/V JACK ---
  const usbcX = toX(11.2);
  const hdmi0X = toX(26.0);
  const hdmi1X = toX(39.5);
  const audioX = toX(53.5);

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

  addAudioJack35(buckets, {
    x: audioX,
    y: pcbH,
    z: d / 2 - 3.6,
    w: 6.8,
    h: 5.5,
    d: 11.4,
  });

  flushGeoBuckets(g, buckets, mats);

  // --- 12. ELECTRICAL PORTS ---
  addPort('usbc_pwr', 'USB-C Power In', 0xef4444, [usbcX, pcbH + 1.7, d / 2 + 1.2], [0, 0, 1]);
  addPort('hdmi0', 'Micro-HDMI 0', 0x38bdf8, [hdmi0X, pcbH + 1.5, d / 2 + 1.2], [0, 0, 1]);
  addPort('hdmi1', 'Micro-HDMI 1', 0x38bdf8, [hdmi1X, pcbH + 1.5, d / 2 + 1.2], [0, 0, 1]);
  addPort('audio35', '3.5mm Audio Out', 0xa855f7, [audioX, pcbH + 2.8, d / 2 + 2.8], [0, 0, 1]);

  const usbPortX = w / 2 + 3.5 * sx;
  addPort('usb2_bot', 'USB 2.0 Bottom', 0x60a5fa, [usbPortX, pcbH + 4.2 * sy, usbZ2], [1, 0, 0]);
  addPort('usb2_top', 'USB 2.0 Top', 0x60a5fa, [usbPortX, pcbH + 11.2 * sy, usbZ2], [1, 0, 0]);
  addPort('usb3_bot', 'USB 3.0 Bottom (Blue)', 0x2563eb, [usbPortX, pcbH + 4.2 * sy, usbZ3], [1, 0, 0]);
  addPort('usb3_top', 'USB 3.0 Top (Blue)', 0x2563eb, [usbPortX, pcbH + 11.2 * sy, usbZ3], [1, 0, 0]);
  addPort('eth', 'Gigabit Ethernet', 0x94a3b8, [usbPortX, pcbH + ethH * 0.5, ethZ], [1, 0, 0]);
}