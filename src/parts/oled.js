import * as THREE from 'three';
import { addBox } from './helpers.js';
import { getSignalPinColor, createPinMaterial } from './pinColors.js';

export const meta = {
  type: 'oled',
  label: '0.96" I2C OLED (SSD1306)',
  defaultName: '0.96" OLED',
  defaultMount: 'base',
  dims: { w: 27.3, d: 27.8, h: 10.5 },
};

function createOledScreenTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#06080c';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#facc15';
  ctx.font = '700 18px monospace';
  ctx.fillText('CYBERDECK OS', 10, 22);
  ctx.fillRect(10, 28, W - 20, 2);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 16px monospace';
  ctx.fillText('BAT: 96%  5.04V', 10, 56);
  ctx.fillText('NET: wlan1 UP', 10, 80);
  ctx.fillText('TEMP: 42.1 C', 10, 104);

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

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x080a0e, roughness: 0.8 });
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.6 });

  addBox(g, w, pcbH, d, 0x0b4c8c, 0, pcbY + pcbH / 2, 0, { roughness: 0.45 });

  [
    [-w / 2 + 2.5, -d / 2 + 2.5],
    [w / 2 - 2.5, -d / 2 + 2.5],
    [-w / 2 + 2.5, d / 2 - 2.5],
    [w / 2 - 2.5, d / 2 - 2.5],
  ].forEach(([mx, mz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, pcbH + 0.08, 14), goldMat);
    pad.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(pad);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, pcbH + 0.14, 12), darkMat);
    hole.position.set(mx, pcbY + pcbH / 2, mz);
    g.add(hole);
  });

  addBox(g, 26.2, 1.6, 19.2, 0x0f1218, 0, pcbY + pcbH + 0.8, 2.0, { roughness: 0.15 });
  const tex = createOledScreenTexture();
  const scrGeo = new THREE.PlaneGeometry(23.5, 13.0);
  scrGeo.rotateX(-Math.PI / 2);
  const screenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
    roughness: 0.12,
  });
  screenMat.userData.nominalEmissive = 0.65;
  const scr = new THREE.Mesh(scrGeo, screenMat);
  scr.position.set(0, pcbY + pcbH + 1.64, 2.0);
  g.add(scr);
  g.userData.screenMat = screenMat;

  addBox(g, 12.0, 0.4, 3.2, 0x92400e, 0, pcbY + pcbH + 0.4, d / 2 - 1.2, { roughness: 0.4 });

  const headerZ = -d / 2 + 2.2;
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(4 * pitch, 2.4, 2.54), plasticMat);
  shroud.position.set(0, pcbY - 1.2, headerZ);
  g.add(shroud);

  const pinDefs = [
    { key: 'gnd', label: 'GND', signal: 'GND', color: getSignalPinColor('GND') },
    { key: 'vcc', label: 'VCC', signal: 'VCC_5V', color: getSignalPinColor('VCC_5V') },
    { key: 'scl', label: 'SCL', signal: 'I2C_SCL', color: getSignalPinColor('I2C_SCL') },
    { key: 'sda', label: 'SDA', signal: 'I2C_SDA', color: getSignalPinColor('I2C_SDA') },
  ];

  const totalPinH = pinLen + 2.8 + lift;
  const pinCenterY = 8.75 - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);

  pinDefs.forEach((pd, i) => {
    const px = (i - 1.5) * pitch;
    const pin = new THREE.Mesh(pinGeo, createPinMaterial(pd.color));
    pin.position.set(px, pinCenterY, headerZ);
    g.add(pin);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 12), goldMat);
    pad.position.set(px, pcbY + pcbH + 0.06, headerZ);
    g.add(pad);

    addPort(`oled_${pd.key}`, `I2C ${pd.label}`, pd.color, [px, pcbY + pcbH + 0.85, headerZ], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      hitRadius: 1.0,
      pinMeta: { name: pd.label, signal: pd.signal },
    });
  });
}