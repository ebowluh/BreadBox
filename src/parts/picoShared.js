import * as THREE from 'three';
import {
  createChamferedBoxGeometry,
  createGeoBucketStore,
  pushGeoToBucket,
  flushGeoBuckets,
  normalizeExtrudeUVs,
} from './helpers.js';
import { getSignalPinColor, createPinMaterial, isColoredPinsEnabled } from './pinColors.js';
import { getSharedPartMaterials } from './materials/pbrTextures.js';
import {
  addMlccCap,
  addSmdResistor,
  addSot23Package,
  addShieldedInductor,
  addCrystalCan,
  addQfnPackage,
  addSmdLed,
} from './smdParts.js';
import { getPicoPcbMaps, getRp2040TopTexture } from './textures/picoTextures.js';

// Top edge (-Z), running from -X (Pin 20) to +X USB end (Pin 1)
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

// Bottom edge (+Z), running from -X (Pin 21) to +X USB end (Pin 40)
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

function makeCastellatedPicoShape(w, d, cornerR, pinStartX, pitch, isWifi) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const r = Math.min(cornerR, 0.8);
  const notchR = 0.48;
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hd);
  for (let i = 0; i < 20; i++) {
    const nx = pinStartX + i * pitch;
    shape.lineTo(nx - notchR, -hd);
    shape.absarc(nx, -hd, notchR, Math.PI, 0, true);
  }
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);

  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);

  for (let i = 19; i >= 0; i--) {
    const nx = pinStartX + i * pitch;
    shape.lineTo(nx + notchR, hd);
    shape.absarc(nx, hd, notchR, 0, Math.PI, true);
  }
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);

  if (!isWifi) {
    [2.54, 0, -2.54].forEach((ny) => {
      shape.lineTo(-hw, ny + notchR);
      shape.absarc(-hw, ny, notchR, Math.PI / 2, -Math.PI / 2, true);
    });
  }
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  return shape;
}

function buildCastellatedPicoBodyGeometry(w, d, pcbH, cornerR, pinStartX, pitch, isWifi) {
  const shape = makeCastellatedPicoShape(w, d, cornerR, pinStartX, pitch, isWifi);

  const holes = [
    [-w / 2 + 2.0, -5.7, 0.98],
    [-w / 2 + 2.0, 5.7, 0.98],
    [w / 2 - 2.0, -5.7, 0.98],
    [w / 2 - 2.0, 5.7, 0.98],
  ];
  if (isWifi) {
    [-2.54, 0, 2.54].forEach((dz) => holes.push([-4.2, -dz, 0.42]));
  }

  holes.forEach(([hx, hy, hr]) => {
    const hole = new THREE.Path();
    hole.absarc(hx, hy, hr, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: pcbH,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildPicoFaceGeometry(w, d, cornerR, pinStartX, pitch, isWifi, isBottom = false) {
  const shape = makeCastellatedPicoShape(w - 0.08, d - 0.08, cornerR, pinStartX, pitch, isWifi);
  const geo = new THREE.ShapeGeometry(shape, 8);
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

function addHollowMicroUsb(buckets, { x, y, z, w = 5.0, h = 2.45, d = 7.2 }) {
  const cy = y + h * 0.5;
  const wallT = 0.26;

  const makeMicroProfile = (pw, ph) => {
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const bev = pw * 0.16;
    const s = new THREE.Shape();
    s.moveTo(-hw + 0.25, hh);
    s.lineTo(hw - 0.25, hh);
    s.quadraticCurveTo(hw, hh, hw, hh - 0.25);
    s.lineTo(hw, 0);
    s.lineTo(hw - bev, -hh + 0.2);
    s.quadraticCurveTo(hw - bev, -hh, hw - bev - 0.25, -hh);
    s.lineTo(-hw + bev + 0.25, -hh);
    s.quadraticCurveTo(-hw + bev, -hh, -hw + bev, -hh + 0.2);
    s.lineTo(-hw, 0);
    s.lineTo(-hw, hh - 0.25);
    s.quadraticCurveTo(-hw, hh, -hw + 0.25, hh);
    return s;
  };

  const makeMicroHole = (pw, ph) => {
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const bev = pw * 0.16;
    const p = new THREE.Path();
    p.moveTo(-hw + 0.2, hh);
    p.quadraticCurveTo(-hw, hh, -hw, hh - 0.2);
    p.lineTo(-hw, 0);
    p.lineTo(-hw + bev, -hh + 0.15);
    p.quadraticCurveTo(-hw + bev, -hh, -hw + bev + 0.2, -hh);
    p.lineTo(hw - bev - 0.2, -hh);
    p.quadraticCurveTo(hw - bev, -hh, hw - bev, -hh + 0.15);
    p.lineTo(hw, 0);
    p.lineTo(hw, hh - 0.2);
    p.quadraticCurveTo(hw, hh, hw - 0.2, hh);
    p.closePath();
    return p;
  };

  const outer = makeMicroProfile(d, h);
  outer.holes.push(makeMicroHole(d - wallT * 2, h - wallT * 2));
  const shroud = new THREE.ExtrudeGeometry(outer, {
    depth: w,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 8,
  });
  shroud.rotateY(Math.PI / 2);
  shroud.translate(-w * 0.5, 0, 0);
  normalizeExtrudeUVs(shroud, 0.11, true);
  shroud.computeVertexNormals();
  pushGeoToBucket(buckets, 'steelBrushed', shroud, x, cy, z);

  // Subtle flared front lip rim
  const lipOuter = makeMicroProfile(d + 0.45, h + 0.22);
  lipOuter.holes.push(makeMicroHole(d - wallT * 2, h - wallT * 2));
  const lipGeo = new THREE.ExtrudeGeometry(lipOuter, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 8,
  });
  lipGeo.rotateY(Math.PI / 2);
  normalizeExtrudeUVs(lipGeo, 0.11, true);
  pushGeoToBucket(buckets, 'steelBrushed', lipGeo, x + w * 0.5 - 0.18, cy, z);

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.4, h - 0.7, d - 1.1), x - w * 0.5 + 0.35, cy, z);
  const tongue = createChamferedBoxGeometry(w * 0.65, 0.48, d * 0.54, 0.06);
  pushGeoToBucket(buckets, 'pbtBlack', tongue, x + 0.35, cy + 0.06, z);

  for (let i = -2; i <= 2; i++) {
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(w * 0.48, 0.08, 0.34), x + 0.55, cy + 0.32, z + i * 0.65);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.75, 0.18, 0.32), x - w * 0.5 - 0.2, y + 0.09, z + i * 0.65);
  }

  [-1.5, 1.5].forEach((tz) => {
    pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.9, 0.04, 1.1), x + 0.4, y + h + 0.05, z + tz);
    pushGeoToBucket(buckets, 'steelInner', new THREE.BoxGeometry(0.8, 0.05, 0.9), x + 0.35, y + h + 0.055, z + tz);
  });
  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.1, 0.45, 0.6), x - 1.1, y + 0.2, z + side * (d * 0.5 + 0.12));
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.1, 0.45, 0.6), x + 1.0, y + 0.2, z + side * (d * 0.5 + 0.12));
  });
}

function addBootselButton(buckets, { x, y, z }) {
  const w = 4.0;
  const h = 1.15;
  const d = 3.1;

  const body = createChamferedBoxGeometry(w, h, d, 0.12);
  pushGeoToBucket(buckets, 'fpcCream', body, x, y + h * 0.5, z);

  const plate = createChamferedBoxGeometry(w + 0.18, 0.3, d + 0.18, 0.08);
  pushGeoToBucket(buckets, 'steelBrushed', plate, x, y + h + 0.04, z);

  const cap = new THREE.CylinderGeometry(0.98, 1.05, 0.72, 16);
  pushGeoToBucket(buckets, 'fpcCream', cap, x, y + h + 0.4, z);

  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.7, 0.25, 0.5), x + sx * (w * 0.5 + 0.14), y + 0.125, z + sz * 1.05);
    });
  });
}

export function buildPicoFamilyBoard({ variant = 'picow', dims, group: g, addPort }) {
  const isWifi = variant === 'picow';
  const { w, d } = dims;
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const pitch = 2.54;
  const pinLen = 6.2;
  const pcbY = pinLen;
  const pcbH = 1.6;
  const pinStartX = -((19 * pitch) / 2); // -24.13mm

  const mats = getSharedPartMaterials();
  const buckets = createGeoBucketStore();

  // --- 1. CASTELLATED DRILLED FR-4 PCB SUBSTRATE + HIGH-RES PBR TOP/BOTTOM SKINS ---
  const pcbGeo = buildCastellatedPicoBodyGeometry(w, d, pcbH, 0.8, pinStartX, pitch, isWifi);
  const pcbMesh = new THREE.Mesh(pcbGeo, [mats.pcbBaseGreen, mats.fr4Edge]);
  pcbMesh.position.set(0, pcbY, 0);
  g.add(pcbMesh);

  // Gold plated barrels inside mounting holes + castellated notches
  [
    [-w / 2 + 2.0, -5.7, 0.98],
    [-w / 2 + 2.0, 5.7, 0.98],
    [w / 2 - 2.0, -5.7, 0.98],
    [w / 2 - 2.0, 5.7, 0.98],
  ].forEach(([mx, mz, mr]) => {
    const barrel = new THREE.CylinderGeometry(mr, mr, pcbH + 0.02, 16, 1, true);
    pushGeoToBucket(buckets, 'goldEnig', barrel, mx, pcbY + pcbH * 0.5, mz);
  });

  // Gold plated semicircular shells inside the 40 castellated edge notches
  const notchGoldGeo = new THREE.CylinderGeometry(0.49, 0.49, pcbH + 0.01, 10, 1, true, 0, Math.PI);
  for (let i = 0; i < 20; i++) {
    const px = pinStartX + i * pitch;
    pushGeoToBucket(buckets, 'goldEnig', notchGoldGeo.clone(), px, pcbY + pcbH * 0.5, -d / 2, 0, -Math.PI / 2, 0);
    pushGeoToBucket(buckets, 'goldEnig', notchGoldGeo.clone(), px, pcbY + pcbH * 0.5, d / 2, 0, Math.PI / 2, 0);
  }
  if (!isWifi) {
    [-2.54, 0, 2.54].forEach((nz) => {
      pushGeoToBucket(buckets, 'goldEnig', notchGoldGeo.clone(), -w / 2, pcbY + pcbH * 0.5, nz, 0, 0, 0);
    });
  }

  const pcbMaps = getPicoPcbMaps(variant);

  const topMesh = new THREE.Mesh(
    buildPicoFaceGeometry(w, d, 0.8, pinStartX, pitch, isWifi, false),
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
  topMesh.position.set(0, pcbY + pcbH + 0.012, 0);
  g.add(topMesh);

  const botMesh = new THREE.Mesh(
    buildPicoFaceGeometry(w, d, 0.8, pinStartX, pitch, isWifi, true),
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
  botMesh.position.set(0, pcbY - 0.012, 0);
  g.add(botMesh);

  // --- 2. CYW43439 RF SHIELD CAN (PICO W ONLY) ---
  if (isWifi) {
    const rfX = -12.8;
    const rfCan = createChamferedBoxGeometry(11.2, 2.0, 11.8, 0.24);
    pushGeoToBucket(buckets, 'steelBrushed', rfCan, rfX, pcbY + pcbH + 1.0, 0);
    const rfLip = createChamferedBoxGeometry(9.6, 0.12, 10.2, 0.12);
    pushGeoToBucket(buckets, 'steelBrushed', rfLip, rfX, pcbY + pcbH + 2.02, 0);
    [-4.8, 4.8].forEach((ox) => {
      [-5.1, 5.1].forEach((oz) => {
        pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.95, 0.35, 0.95), rfX + ox, pcbY + pcbH + 0.16, oz);
      });
    });

    addMlccCap(buckets, -w / 2 + 5.2, pcbY + pcbH, -1.6, 0, { len: 1.0, wid: 0.55, h: 0.45 });
    addMlccCap(buckets, -w / 2 + 5.2, pcbY + pcbH, 1.6, 0, { len: 1.0, wid: 0.55, h: 0.45 });
  }

  // --- 3. RP2040 MCU (AXIS-ALIGNED 0-DEG ON BOTH BASE PICO AND PICO W) ---
  const rpX = isWifi ? 2.6 : -1.1;
  const rpZ = isWifi ? -0.4 : 0.0;

  const rpBody = createChamferedBoxGeometry(7.0, 0.85, 7.0, 0.12);
  pushGeoToBucket(buckets, 'icEpoxy', rpBody, rpX, pcbY + pcbH + 0.44, rpZ);

  // Tight flush QFN perimeter pads (14 per side)
  for (let i = 0; i < 14; i++) {
    const off = -2.6 + i * 0.4;
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.2, 0.12, 0.24), rpX + off, pcbY + pcbH + 0.06, rpZ - 3.56);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.2, 0.12, 0.24), rpX + off, pcbY + pcbH + 0.06, rpZ + 3.56);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.24, 0.12, 0.2), rpX - 3.56, pcbY + pcbH + 0.06, rpZ + off);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.24, 0.12, 0.2), rpX + 3.56, pcbY + pcbH + 0.06, rpZ + off);
  }

  const rpTopGeo = new THREE.PlaneGeometry(6.2, 6.2);
  rpTopGeo.rotateX(-Math.PI / 2);
  const rpTop = new THREE.Mesh(
    rpTopGeo,
    new THREE.MeshStandardMaterial({
      map: getRp2040TopTexture(),
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  rpTop.position.set(rpX, pcbY + pcbH + 0.88, rpZ);
  g.add(rpTop);

  // --- 4. 12MHz CRYSTAL, W25Q16 FLASH, BOOTSEL, RT6154 SMPS, INDUCTOR & DIODE ---
  // Vertical orientation on Base Pico (x=-9.3, z=-0.9) matching real Pico photo
  addCrystalCan(buckets, g, isWifi ? -4.2 : -9.3, pcbY + pcbH, isWifi ? -4.8 : -0.9, isWifi ? 0 : Math.PI / 2, {
    w: 3.2,
    h: 0.8,
    d: 2.5,
    lines: [{ text: 'AEL12.0', font: '700 20px monospace' }],
  });

  // Flash chip cleanly clear of RP2040 & BOOTSEL
  addQfnPackage(buckets, g, {
    x: isWifi ? 7.9 : 5.5,
    y: pcbY + pcbH,
    z: -4.4,
    w: 3.7,
    h: 0.78,
    d: 2.8,
    leadsPerSide: 4,
    leadOut: 0.22,
    lines: [
      { text: '25Q16', font: '700 24px monospace' },
      { text: '1P132', font: '600 18px monospace' },
    ],
  });

  addBootselButton(buckets, {
    x: 12.3,
    y: pcbY + pcbH,
    z: -3.1,
  });

  // RT6154 Buck-Boost PMIC flanked cleanly by two tan capacitors + inductor + L2V3 diode
  addQfnPackage(buckets, g, {
    x: 13.3,
    y: pcbY + pcbH,
    z: 2.5,
    w: 3.0,
    h: 0.76,
    d: 3.0,
    leadsPerSide: 5,
    leadOut: 0.18,
    lines: [
      { text: 'OE=8M', font: '700 22px monospace' },
      { text: '81L', font: '600 18px monospace' },
    ],
  });

  addMlccCap(buckets, 10.7, pcbY + pcbH, 2.5, Math.PI / 2, { len: 2.0, wid: 1.25, h: 0.95 });
  addMlccCap(buckets, 15.9, pcbY + pcbH, 2.5, Math.PI / 2, { len: 2.0, wid: 1.25, h: 0.95 });

  addShieldedInductor(buckets, g, 13.1, pcbY + pcbH, 5.4, 0, {
    w: 2.4,
    h: 1.15,
    d: 2.4,
  });

  addShieldedInductor(buckets, g, 16.9, pcbY + pcbH, 5.4, 0, {
    w: 2.9,
    h: 0.95,
    d: 1.6,
    lines: [{ text: 'L2V3', font: '700 22px monospace' }],
  });

  // Cleanly placed MLCC decoupling caps, resistors & SOT-23 (zero overlap)
  [
    [5.2, 2.2, Math.PI / 2], [5.2, 4.2, Math.PI / 2], [3.6, 5.2, 0],
    [16.2, -3.2, Math.PI / 2], [-5.2, -3.6, Math.PI / 2],
  ].forEach(([cx, cz, rot]) => {
    addMlccCap(buckets, cx, pcbY + pcbH, cz, rot, { len: 1.25, wid: 0.7, h: 0.56 });
  });

  [
    [8.2, 3.2, 0], [16.2, -5.2, 0], [5.2, -1.2, Math.PI / 2], [-0.4, 5.4, 0],
  ].forEach(([rx, rz, rot]) => {
    addSmdResistor(buckets, rx, pcbY + pcbH, rz, rot, { len: 1.1, wid: 0.6, h: 0.38 });
  });

  addSot23Package(buckets, 6.2, pcbY + pcbH, 5.2, 0);

  // Onboard Green LED near USB
  addSmdLed(buckets, g, 18.7, pcbY + pcbH, -5.1, 0, 0x22c55e);

  // --- 5. COMPACT HOLLOW MICRO-USB PORT (+X END) ---
  addHollowMicroUsb(buckets, {
    x: w / 2 - 1.4,
    y: pcbY + pcbH,
    z: 0,
    w: 5.0,
    h: 2.45,
    d: 7.2,
  });

  // --- 6. 3-PIN DEBUG SWD HEADER PORTS ---
  const dbgX = isWifi ? -4.2 : -w / 2 + 1.4;
  const dbgDefs = [
    { id: 'dbg_swclk', label: 'SWCLK', signal: 'SPI_SCK', dz: -2.54 },
    { id: 'dbg_gnd', label: 'DEBUG GND', signal: 'GND', dz: 0 },
    { id: 'dbg_swdio', label: 'SWDIO', signal: 'I2C_SDA', dz: 2.54 },
  ];
  dbgDefs.forEach((dp) => {
    const col = getSignalPinColor(dp.signal);
    if (isWifi) {
      const bore = new THREE.CylinderGeometry(0.42, 0.42, pcbH + 0.02, 12, 1, true);
      pushGeoToBucket(buckets, 'goldEnig', bore, dbgX, pcbY + pcbH * 0.5, dp.dz);
    }
    addPort(dp.id, dp.label, col, [dbgX, pcbY + pcbH + 0.15, dp.dz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 0.9,
      pinMeta: { name: dp.label, signal: dp.signal, voltage: dp.signal === 'GND' ? 0 : 3.3 },
    });
  });

  // --- 7. 40-PIN HEADER + COMPACT SOLDER FILLETS + SILVER/COLORED PINS ---
  const rowHalfZ = (7 * pitch) / 2; // 8.89mm
  const totalPinH = pinLen + 2.55 + lift;
  const pinCenterY = 8.5 - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.52, 4);

  const coloredPins = isColoredPinsEnabled();
  const matCache = new Map();
  const getPinMat = (hex) => {
    if (!matCache.has(hex)) matCache.set(hex, createPinMaterial(hex));
    return matCache.get(hex);
  };

  [-rowHalfZ, rowHalfZ].forEach((rz, sideIdx) => {
    const pinDefs = sideIdx === 0 ? PICO_TOP_PINS : PICO_BOT_PINS;
    const prefix = sideIdx === 0 ? 'pin_t_' : 'pin_b_';

    for (let i = 0; i < 20; i++) {
      const def = pinDefs[i];
      const px = pinStartX + i * pitch;

      // Segmented black PBT header insulator skirt underneath PCB
      const skirt = createChamferedBoxGeometry(pitch * 0.94, 2.5, 2.54, 0.16);
      pushGeoToBucket(buckets, 'pbtBlack', skirt, px, pcbY - 1.25, rz);

      // Compact neat solder fillet cone tightly hugging the pin shaft (leaves castellated gold edge clean!)
      pushGeoToBucket(buckets, 'solderHasl', new THREE.ConeGeometry(0.56, 0.72, 10), px, pcbY + pcbH + 0.36, rz);

      if (!coloredPins) {
        pushGeoToBucket(buckets, 'pinSilver', pinGeo.clone(), px, pinCenterY, rz);
        pushGeoToBucket(buckets, 'pinSilver', tipGeo.clone(), px, pcbY + pcbH + 0.75, rz, 0, Math.PI / 4, 0);
      } else {
        const pMat = getPinMat(def.color);
        const pinMesh = new THREE.Mesh(pinGeo, pMat);
        pinMesh.position.set(px, pinCenterY, rz);
        const tipMesh = new THREE.Mesh(tipGeo, pMat);
        tipMesh.rotation.y = Math.PI / 4;
        tipMesh.position.set(px, pcbY + pcbH + 0.75, rz);
        g.add(pinMesh, tipMesh);
      }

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

  flushGeoBuckets(g, buckets, mats);

  addPort('micro_usb', 'Micro-USB Power/Data', 0x60a5fa, [w / 2 + 1.2, pcbY + pcbH + 1.25, 0], [1, 0, 0], {
    kind: 'microusb',
    pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
  });
}