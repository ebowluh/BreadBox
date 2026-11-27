import * as THREE from 'three';
import { buildBentLead } from './bbLeadHelper.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'capacitor',
  label: 'Electrolytic Capacitor (Radial)',
  defaultName: '100uF Cap',
  defaultMount: 'base',
  dims: { w: 6.4, d: 6.4, h: 15.0, leadSpan: 2.54 },
};

function createCapSleeveTexture() {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#172554';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(20, 0, 74, H);
  ctx.fillStyle = '#172554';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [55, 130, 205].forEach((y) => {
    ctx.fillText('—', 57, y);
  });

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 32px monospace';
  ctx.fillText('100µF 25V', 295, 105);
  ctx.font = '600 24px monospace';
  ctx.fillText('105°C', 295, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const span = Math.max(2.0, Math.min(24.0, dims.leadSpan ?? 2.54));
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const bodyY = 5.2;
  const canR = 3.15;
  const canH = 9.5;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.9, roughness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f1116, roughness: 0.7 });
  const posMat = createPinMaterial(getSignalPinColor('VCC_5V'));
  const negMat = createPinMaterial(getSignalPinColor('GND'));

  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(canR, canR, canH - 0.6, 28, 1, true),
    new THREE.MeshStandardMaterial({ map: createCapSleeveTexture(), roughness: 0.36, metalness: 0.15 })
  );
  sleeve.position.set(0, bodyY + canH / 2, 0);
  g.add(sleeve);

  const bung = new THREE.Mesh(new THREE.CylinderGeometry(canR * 0.95, canR * 0.95, 0.8, 24), darkMat);
  bung.position.set(0, bodyY + 0.4, 0);
  g.add(bung);

  const topCan = new THREE.Mesh(new THREE.CylinderGeometry(canR * 0.9, canR * 0.9, 0.5, 24), metalMat);
  topCan.position.set(0, bodyY + canH - 0.2, 0);
  g.add(topCan);

  const ventMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.4 });
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(canR * 1.4, 0.1, 0.25), ventMat);
  v1.position.set(0, bodyY + canH + 0.06, 0);
  const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, canR * 1.4), ventMat);
  v2.position.set(0, bodyY + canH + 0.06, 0);
  g.add(v1, v2);

  const half = span / 2;
  const leftPts = [
    [-1.27, bodyY + 0.2, 0],
    [-1.27, bodyY - 0.6, 0],
    [-half, 3.8, 0],
    [-half, 0.0, 0],
  ];
  if (lift > 0.05) leftPts.push([-half, -lift, 0]);
  g.add(buildBentLead(leftPts, 0.26, posMat));

  const rightPts = [
    [1.27, bodyY + 0.2, 0],
    [1.27, bodyY - 0.6, 0],
    [half, 3.8, 0],
    [half, 0.0, 0],
  ];
  if (lift > 0.05) rightPts.push([half, -lift, 0]);
  g.add(buildBentLead(rightPts, 0.26, negMat));

  addPort('cap_pos', 'Positive (+)', 0xef4444, [-half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'CAP_POS', polarity: '+', capacitance: '100uF' },
  });
  addPort('cap_neg', 'Negative (-)', 0x2563eb, [half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'CAP_NEG', polarity: '-', capacitance: '100uF' },
  });
}