import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';
import {
  createPi4PcbTextures,
  createSocTopTexture,
  createRamTopTexture,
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

function buildHollowUsbStack({
  parent,
  w,
  h,
  d,
  x,
  y,
  z,
  tongueColor,
  steelMat,
  darkMat,
  goldMat,
}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const wallT = 0.65;
  const recess = 2.6;
  const backW = w - recess;

  const rear = new THREE.Mesh(new THREE.BoxGeometry(backW, h, d), steelMat);
  rear.position.set(-recess / 2, 0, 0);
  grp.add(rear);

  const frontX = w / 2 - recess / 2;
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(recess, wallT, d), steelMat);
  topWall.position.set(frontX, h / 2 - wallT / 2, 0);
  const botWall = new THREE.Mesh(new THREE.BoxGeometry(recess, wallT, d), steelMat);
  botWall.position.set(frontX, -h / 2 + wallT / 2, 0);
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(recess, wallT * 1.4, d), steelMat);
  midBar.position.set(frontX, 0, 0);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(recess, h, wallT), steelMat);
  leftWall.position.set(frontX, 0, -d / 2 + wallT / 2);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(recess, h, wallT), steelMat);
  rightWall.position.set(frontX, 0, d / 2 - wallT / 2);
  grp.add(topWall, botWall, midBar, leftWall, rightWall);

  const backInner = new THREE.Mesh(new THREE.BoxGeometry(0.4, h - wallT * 2, d - wallT * 2), darkMat);
  backInner.position.set(w / 2 - recess + 0.2, 0, 0);
  grp.add(backInner);

  const tongueMat = new THREE.MeshStandardMaterial({ color: tongueColor, roughness: 0.45 });
  [-h * 0.23, h * 0.23].forEach((slotY) => {
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(recess + 0.6, 1.45, d * 0.78), tongueMat);
    tongue.position.set(frontX + 0.2, slotY + 0.85, 0);
    grp.add(tongue);

    for (let p = -1.5; p <= 1.5; p += 1) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(recess * 0.85, 0.25, 0.7), goldMat);
      pin.position.set(frontX + 0.2, slotY + 0.05, p * 2.1);
      grp.add(pin);
    }
  });

  [-d * 0.22, d * 0.22].forEach((tz) => {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 1.6), darkMat);
    tab.position.set(0, h / 2 + 0.05, tz);
    grp.add(tab);
  });

  parent.add(grp);
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const pcbH = 1.5;
  const sx = w / 85.0;
  const sz = d / 56.0;
  const sy = h / 17.0;
  const toX = (mm) => -w / 2 + mm * sx;
  const toZ = (mm) => -d / 2 + mm * sz;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.88, roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 });
  const icMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.45, metalness: 0.08 });
  const silverTermMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });

  const pinMatCache = new Map();
  const getPinMat = (hex) => {
    if (!pinMatCache.has(hex)) pinMatCache.set(hex, createPinMaterial(hex));
    return pinMatCache.get(hex);
  };

  const pcbGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: 0,
    yMax: pcbH,
    radius: Math.min(3.0, w * 0.05, d * 0.08),
    curveSegments: 10,
  });
  g.add(
    new THREE.Mesh(
      pcbGeo,
      new THREE.MeshStandardMaterial({ color: 0x16803c, roughness: 0.42, metalness: 0.14 })
    )
  );

  const { colorTex, bumpTex } = createPi4PcbTextures();
  const topPlane = new THREE.PlaneGeometry(w - 0.8, d - 0.8);
  topPlane.rotateX(-Math.PI / 2);
  const topMesh = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.18,
      roughness: 0.36,
      metalness: 0.14,
    })
  );
  topMesh.position.set(0, pcbH + 0.03, 0);
  g.add(topMesh);

  [
    [3.5, 3.5],
    [61.5, 3.5],
    [3.5, 52.5],
    [61.5, 52.5],
  ].forEach(([mx, my]) => {
    const ringGeo = new THREE.RingGeometry(1.4 * sx, 2.85 * sx, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const topRing = new THREE.Mesh(ringGeo, goldMat);
    topRing.position.set(toX(mx), pcbH + 0.06, toZ(my));
    g.add(topRing);
  });

  addBox(g, 13.0 * sx, 1.5, 13.5 * sz, 0xcbd5e1, toX(6.5), -0.75, toZ(28.0), { metalness: 0.85, roughness: 0.25 });
  addBox(g, 2.6 * sx, 1.0, 11.0 * sz, 0x111317, toX(-0.8), -0.75, toZ(28.0), { roughness: 0.55 });

  const socX = toX(29.0);
  const socZ = toZ(25.0);
  addBox(g, 15.2 * sx, 0.75, 15.2 * sz, 0x165b33, socX, pcbH + 0.38, socZ, { roughness: 0.45 });
  const ihsGeo = buildRoundedPlateWithHoles({
    width: 13.6 * sx,
    depth: 13.6 * sz,
    yMin: pcbH + 0.75,
    yMax: pcbH + 2.15,
    radius: 1.4,
    curveSegments: 8,
  });
  const ihsMesh = new THREE.Mesh(ihsGeo, steelMat);
  ihsMesh.position.set(socX, 0, socZ);
  g.add(ihsMesh);

  const socTopGeo = new THREE.PlaneGeometry(11.6 * sx, 11.6 * sz);
  socTopGeo.rotateX(-Math.PI / 2);
  const socTop = new THREE.Mesh(
    socTopGeo,
    new THREE.MeshStandardMaterial({ map: createSocTopTexture(), metalness: 0.75, roughness: 0.26 })
  );
  socTop.position.set(socX, pcbH + 2.2, socZ);
  g.add(socTop);

  const ramX = toX(45.5);
  const ramZ = toZ(30.0);
  addBox(g, 10.6 * sx, 1.35, 14.6 * sz, 0x181a1f, ramX, pcbH + 0.68, ramZ, { roughness: 0.42 });
  const ramTopGeo = new THREE.PlaneGeometry(10.0 * sx, 13.8 * sz);
  ramTopGeo.rotateX(-Math.PI / 2);
  const ramTop = new THREE.Mesh(
    ramTopGeo,
    new THREE.MeshStandardMaterial({ map: createRamTopTexture(), roughness: 0.45 })
  );
  ramTop.position.set(ramX, pcbH + 1.38, ramZ);
  g.add(ramTop);

  [
    [57.5, 37.5, 8.2],
    [61.5, 19.5, 6.2],
  ].forEach(([cx, cz, szMm]) => {
    const px = toX(cx);
    const pz = toZ(cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(szMm * sx, 0.95, szMm * sz), icMat);
    body.position.set(px, pcbH + 0.48, pz);
    g.add(body);
    const leadBase = new THREE.Mesh(
      new THREE.BoxGeometry((szMm + 0.5) * sx, 0.22, (szMm + 0.5) * sz),
      silverTermMat
    );
    leadBase.position.set(px, pcbH + 0.12, pz);
    g.add(leadBase);
  });

  const rfX = toX(13.5);
  const rfZ = toZ(9.5);
  const rfGeo = buildRoundedPlateWithHoles({
    width: 10.6 * sx,
    depth: 12.2 * sz,
    yMin: pcbH,
    yMax: pcbH + 2.25,
    radius: 0.7,
    curveSegments: 6,
  });
  const rfMesh = new THREE.Mesh(rfGeo, steelMat);
  rfMesh.position.set(rfX, 0, rfZ);
  g.add(rfMesh);
  addBox(g, 8.8 * sx, 0.25, 10.2 * sz, 0xb8c2cf, rfX, pcbH + 2.35, rfZ, { metalness: 0.78, roughness: 0.3 });

  addBox(g, 5.2 * sx, 1.0, 5.2 * sz, 0x181a1f, toX(16.5), pcbH + 0.5, toZ(43.0), { roughness: 0.42 });
  [
    [11.0, 41.5, 4.0],
    [21.5, 44.5, 4.0],
    [11.0, 46.8, 3.0],
  ].forEach(([lx, lz, ls]) => {
    addBox(g, ls * sx, 1.7, ls * sz, 0x262930, toX(lx), pcbH + 0.85, toZ(lz), { roughness: 0.55 });
    addBox(g, (ls + 0.4) * sx, 0.35, ls * 0.7 * sz, 0xcbd5e1, toX(lx), pcbH + 0.2, toZ(lz), { metalness: 0.8 });
  });
  addBox(g, 3.2 * sx, 0.85, 2.5 * sz, 0xd8dee6, toX(21.0), pcbH + 0.43, toZ(33.5), { metalness: 0.85, roughness: 0.2 });

  const smdCapMat = new THREE.MeshStandardMaterial({ color: 0xb48a5a, roughness: 0.4 });
  [
    [14.5, 39.2], [19.5, 39.2], [24.0, 39.5], [27.5, 39.5], [32.0, 39.5],
    [18.5, 48.0], [22.0, 48.0], [31.5, 48.0], [43.5, 20.5], [47.5, 20.5],
    [52.5, 24.5], [52.5, 28.5], [52.5, 33.0], [60.5, 25.5], [60.5, 30.5],
  ].forEach(([cx, cz]) => {
    const px = toX(cx);
    const pz = toZ(cz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6 * sx, 0.75, 0.9 * sz), smdCapMat);
    cap.position.set(px, pcbH + 0.38, pz);
    g.add(cap);
    [-0.7 * sx, 0.7 * sx].forEach((ex) => {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.32 * sx, 0.78, 0.94 * sz), silverTermMat);
      end.position.set(px + ex, pcbH + 0.39, pz);
      g.add(end);
    });
  });

  addBox(g, 1.6 * sx, 0.7, 1.0 * sz, 0x22c55e, toX(2.6), pcbH + 0.35, toZ(34.5), {
    emissive: 0x22c55e,
    emissiveIntensity: 0.45,
  });
  addBox(g, 1.6 * sx, 0.7, 1.0 * sz, 0xef4444, toX(2.6), pcbH + 0.35, toZ(37.2), {
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
  });

  [
    { x: 4.2, z: 27.0, latchX: 2.9, latchZ: 27.0 },
    { x: 45.5, z: 43.0, latchX: 46.8, latchZ: 43.0 },
  ].forEach((fpc) => {
    const fx = toX(fpc.x);
    const fz = toZ(fpc.z);
    addBox(g, 3.0 * sx, 4.1, 21.6 * sz, 0xf8fafc, fx, pcbH + 2.05, fz, { roughness: 0.35, metalness: 0.05 });
    addBox(g, 1.5 * sx, 1.8, 22.8 * sz, 0x181a1f, toX(fpc.latchX), pcbH + 3.5, toZ(fpc.latchZ), { roughness: 0.5 });
    [-10.9 * sz, 10.9 * sz].forEach((ez) => {
      addBox(g, 3.2 * sx, 2.2, 0.6 * sz, 0xd8dee6, fx, pcbH + 1.1, fz + ez, { metalness: 0.85 });
    });
  });

  const gpioCenterX = toX(32.5);
  const gpioCenterZ = toZ(3.5);
  addBox(g, 50.8 * sx, 2.5, 5.1 * sz, 0x111317, gpioCenterX, pcbH + 1.25, gpioCenterZ, { roughness: 0.62 });

  const pinGeo = new THREE.BoxGeometry(0.64, 5.8, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.45, 0.65, 4);
  const pinSpacing = 2.54 * sx;
  const rowOffset = 1.27 * sz;

  PI4_GPIO_PINS.forEach((def) => {
    const colIdx = Math.floor((def.pin - 1) / 2);
    const isEven = def.pin % 2 === 0;
    const px = gpioCenterX + (colIdx - 9.5) * pinSpacing;
    const pz = gpioCenterZ + (isEven ? -rowOffset : rowOffset);
    const pMat = getPinMat(def.color);

    const pinMesh = new THREE.Mesh(pinGeo, pMat);
    pinMesh.position.set(px, pcbH + 5.4, pz);
    g.add(pinMesh);

    const tipMesh = new THREE.Mesh(tipGeo, pMat);
    tipMesh.rotation.y = Math.PI / 4;
    tipMesh.position.set(px, pcbH + 8.6, pz);
    g.add(tipMesh);

    const portId = def.legacyId || `gpio_pin_${def.pin}`;
    addPort(portId, `Pin ${def.pin}: ${def.name}`, def.color, [px, pcbH + 7.2, pz], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 1.05,
      pinMeta: {
        pinNumber: def.pin,
        name: def.name,
        signal: def.signal,
        gpio: def.gpio ?? null,
        voltage: def.voltage,
      },
    });
  });

  addBox(g, 5.2 * sx, 2.3, 5.2 * sz, 0x111317, toX(61.5), pcbH + 1.15, toZ(13.0), { roughness: 0.62 });
  const poeMat = getPinMat(0xf59e0b);
  [-rowOffset, rowOffset].forEach((ox) => {
    [-rowOffset, rowOffset].forEach((oz) => {
      const pin = new THREE.Mesh(pinGeo, poeMat);
      pin.position.set(toX(61.5) + ox, pcbH + 4.9, toZ(13.0) + oz);
      g.add(pin);
    });
  });

  const stackH = Math.max(8, 15.3 * sy);
  const usbZ2 = d / 2 - 9.0 * sz;
  const usbZ3 = d / 2 - 27.0 * sz;
  const ethZ = d / 2 - 45.75 * sz;
  const usbCenterX = w / 2 - 6.0 * sx;
  const ethCenterX = w / 2 - 8.0 * sx;

  buildHollowUsbStack({
    parent: g,
    w: 17 * sx,
    h: stackH,
    d: 13.5 * sz,
    x: usbCenterX,
    y: pcbH + stackH / 2,
    z: usbZ2,
    tongueColor: 0x181a1f,
    steelMat,
    darkMat,
    goldMat,
  });

  buildHollowUsbStack({
    parent: g,
    w: 17 * sx,
    h: stackH,
    d: 13.5 * sz,
    x: usbCenterX,
    y: pcbH + stackH / 2,
    z: usbZ3,
    tongueColor: 0x0284c7,
    steelMat,
    darkMat,
    goldMat,
  });

  const ethH = Math.max(7, 13.5 * sy);
  const ethW = 21 * sx;
  const ethD = 16 * sz;
  const ethGrp = new THREE.Group();
  ethGrp.position.set(ethCenterX, pcbH + ethH / 2, ethZ);
  const ethRecess = 4.0;
  const ethBack = new THREE.Mesh(new THREE.BoxGeometry(ethW - ethRecess, ethH, ethD), steelMat);
  ethBack.position.set(-ethRecess / 2, 0, 0);
  ethGrp.add(ethBack);

  const ethFrontX = ethW / 2 - ethRecess / 2;
  const ethTop = new THREE.Mesh(new THREE.BoxGeometry(ethRecess, 1.2, ethD), steelMat);
  ethTop.position.set(ethFrontX, ethH / 2 - 0.6, 0);
  const ethBot = new THREE.Mesh(new THREE.BoxGeometry(ethRecess, 1.2, ethD), steelMat);
  ethBot.position.set(ethFrontX, -ethH / 2 + 0.6, 0);
  const ethL = new THREE.Mesh(new THREE.BoxGeometry(ethRecess, ethH, 1.8), steelMat);
  ethL.position.set(ethFrontX, 0, -ethD / 2 + 0.9);
  const ethR = new THREE.Mesh(new THREE.BoxGeometry(ethRecess, ethH, 1.8), steelMat);
  ethR.position.set(ethFrontX, 0, ethD / 2 - 0.9);
  const ethInner = new THREE.Mesh(new THREE.BoxGeometry(0.5, ethH - 2.4, ethD - 3.6), darkMat);
  ethInner.position.set(ethW / 2 - ethRecess + 0.25, 0, 0);
  ethGrp.add(ethTop, ethBot, ethL, ethR, ethInner);

  for (let p = -3.5; p <= 3.5; p += 1) {
    const rjPin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.45), goldMat);
    rjPin.rotation.z = 0.25;
    rjPin.position.set(ethFrontX - 0.3, -ethH * 0.22, p * 1.15);
    ethGrp.add(rjPin);
  }
  addBox(ethGrp, 1.2, 1.6, 1.9, 0x22c55e, ethW / 2 - 0.5, -ethH * 0.32, -ethD * 0.38, {
    emissive: 0x22c55e,
    emissiveIntensity: 0.4,
  });
  addBox(ethGrp, 1.2, 1.6, 1.9, 0xfacc15, ethW / 2 - 0.5, -ethH * 0.32, ethD * 0.38, {
    emissive: 0xfacc15,
    emissiveIntensity: 0.4,
  });
  g.add(ethGrp);

  const usbcX = toX(11.2);
  const hdmi0X = toX(26.0);
  const hdmi1X = toX(39.5);
  const audioX = toX(53.5);

  addBox(g, 8.8, 3.3, 7.6, 0xd8dee6, usbcX, pcbH + 1.65, d / 2 - 2.2, { metalness: 0.88, roughness: 0.22 });
  addBox(g, 7.4, 1.9, 1.2, 0x090b0f, usbcX, pcbH + 1.65, d / 2 + 1.1);
  addBox(g, 6.2, 0.6, 1.3, 0x1e293b, usbcX, pcbH + 1.65, d / 2 + 1.15);

  [hdmi0X, hdmi1X].forEach((hx) => {
    addBox(g, 6.8, 3.0, 7.6, 0xd8dee6, hx, pcbH + 1.5, d / 2 - 2.2, { metalness: 0.88, roughness: 0.22 });
    addBox(g, 5.6, 1.9, 1.4, 0xeab308, hx, pcbH + 1.5, d / 2 + 1.0, { metalness: 0.85, roughness: 0.25 });
    addBox(g, 4.8, 1.3, 1.5, 0x090b0f, hx, pcbH + 1.5, d / 2 + 1.05);
  });

  addBox(g, 6.8, 5.6, 11.4, 0x181a1f, audioX, pcbH + 2.8, d / 2 - 3.6, { roughness: 0.5 });
  addBox(g, 7.1, 1.2, 3.2, 0xd8dee6, audioX, pcbH + 5.1, d / 2 - 2.2, { metalness: 0.85, roughness: 0.25 });
  const jackBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.65, 2.5, 20),
    new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.48 })
  );
  jackBarrel.rotation.x = Math.PI / 2;
  jackBarrel.position.set(audioX, pcbH + 2.8, d / 2 + 2.2);
  g.add(jackBarrel);
  const jackHole = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 18), darkMat);
  jackHole.rotation.x = Math.PI / 2;
  jackHole.position.set(audioX, pcbH + 2.8, d / 2 + 2.25);
  g.add(jackHole);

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