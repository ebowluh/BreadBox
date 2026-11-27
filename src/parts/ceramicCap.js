import * as THREE from 'three';
import { buildBentLead } from './bbLeadHelper.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'ceramic_cap',
  label: 'Ceramic Disc Capacitor (104)',
  defaultName: '0.1uF Ceramic',
  defaultMount: 'base',
  dims: { w: 5.2, d: 2.6, h: 10.5, leadSpan: 2.54 },
};

function createDiscTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#18181b';
  ctx.font = '700 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('104', S / 2, S / 2 - 4);
  ctx.fillRect(30, S / 2 + 22, 68, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const span = Math.max(2.0, Math.min(24.0, dims.leadSpan ?? 2.54));
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const bodyY = 5.6;

  const discGeo = new THREE.SphereGeometry(2.5, 22, 16);
  discGeo.scale(1.0, 1.0, 0.48);
  const disc = new THREE.Mesh(
    discGeo,
    new THREE.MeshStandardMaterial({ map: createDiscTexture(), roughness: 0.32, metalness: 0.05 })
  );
  disc.position.set(0, bodyY + 2.3, 0);
  g.add(disc);

  const leadMat = createPinMaterial(getSignalPinColor('PASSIVE'));
  const half = span / 2;

  [-1, 1].forEach((dir) => {
    const pts = [
      [dir * 1.27, bodyY + 0.6, 0],
      [dir * 1.27, bodyY - 0.5, 0],
      [dir * half, 3.8, 0],
      [dir * half, 0.0, 0],
    ];
    if (lift > 0.05) pts.push([dir * half, -lift, 0]);
    g.add(buildBentLead(pts, 0.24, leadMat));
  });

  addPort('lead_a', 'Lead A', 0xeab308, [-half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'PASSIVE', capacitance: '100nF' },
  });
  addPort('lead_b', 'Lead B', 0xeab308, [half, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'PASSIVE', capacitance: '100nF' },
  });
}