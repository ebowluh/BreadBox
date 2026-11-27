import * as THREE from 'three';
import { buildBentLead } from './bbLeadHelper.js';
import { createPinMaterial, getSignalPinColor } from './pinColors.js';

export const meta = {
  type: 'transistor',
  label: 'TO-92 Transistor (2N2222)',
  defaultName: '2N2222 NPN',
  defaultMount: 'base',
  dims: { w: 6.4, d: 4.2, h: 11.5 },
};

function createTransistorFaceTex() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('2N2222', S / 2, 46);
  ctx.font = '600 18px monospace';
  ctx.fillText('A 331', S / 2, 82);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const bodyY = 6.2;
  const pitch = 2.54;

  const r = 2.3;
  const shape = new THREE.Shape();
  shape.moveTo(-r, -1.0);
  shape.lineTo(r, -1.0);
  shape.absarc(0, -1.0, r, 0, Math.PI, false);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 4.8,
    bevelEnabled: true,
    bevelSize: 0.15,
    bevelThickness: 0.15,
    bevelSegments: 1,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.42, metalness: 0.08 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, bodyY, 0);
  g.add(body);

  const faceGeo = new THREE.PlaneGeometry(4.2, 4.4);
  const face = new THREE.Mesh(
    faceGeo,
    new THREE.MeshStandardMaterial({ map: createTransistorFaceTex(), roughness: 0.4 })
  );
  face.position.set(0, bodyY + 2.4, 1.18);
  g.add(face);

  const pinSpecs = [
    { idx: -1, color: getSignalPinColor('GND') },
    { idx: 0, color: getSignalPinColor('ANALOG_IN') },
    { idx: 1, color: getSignalPinColor('VCC_5V') },
  ];

  pinSpecs.forEach(({ idx, color }) => {
    const pts = [
      [idx * 1.27, bodyY + 0.2, 0],
      [idx * 1.5, bodyY - 0.8, 0],
      [idx * pitch, 3.8, 0],
      [idx * pitch, 0.0, 0],
    ];
    if (lift > 0.05) pts.push([idx * pitch, -lift, 0]);
    g.add(buildBentLead(pts, 0.24, createPinMaterial(color)));
  });

  addPort('pin_e', 'Emitter (E)', 0x2563eb, [-pitch, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'BJT_EMITTER' },
  });
  addPort('pin_b', 'Base (B)', 0xfacc15, [0, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'BJT_BASE' },
  });
  addPort('pin_c', 'Collector (C)', 0xef4444, [pitch, 4.0, 0], [0, -1, 0], {
    kind: 'dupont',
    noIdleSphere: true,
    hitRadius: 1.0,
    pinMeta: { signal: 'BJT_COLLECTOR' },
  });
}