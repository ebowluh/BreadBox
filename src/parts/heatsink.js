import * as THREE from 'three';
import { addBox } from './helpers.js';

export const meta = {
  type: 'heatsink',
  label: 'GeeekPi PWM Heatsink',
  defaultName: 'PWM Heatsink',
  defaultMount: 'base',
  dims: { w: 64.0, d: 49.0, h: 13.0 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const sx = w / 64.0;
  const sz = d / 49.0;
  const sy = h / 13.0;

  const aluMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    metalness: 0.72,
    roughness: 0.34,
  });
  const fanMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.48,
    metalness: 0.08,
  });
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.9,
    roughness: 0.2,
  });
  const boreMat = new THREE.MeshStandardMaterial({
    color: 0x08090c,
    roughness: 0.8,
  });

  const baseH = 2.6 * sy;
  const finH = Math.max(2.0, h - baseH);
  const fanCenterX = -4.5 * sx;
  const fanCenterZ = 0.0 * sz;
  const fanR = 14.8 * Math.min(sx, sz);

  addBox(g, 44.0 * sx, baseH, 39.0 * sz, 0x16181d, -4.0 * sx, baseH / 2, 0.5 * sz, {
    metalness: 0.72,
    roughness: 0.34,
  });
  addBox(g, 11.0 * sx, baseH, 39.0 * sz, 0x16181d, 26.5 * sx, baseH / 2, 0.5 * sz, {
    metalness: 0.72,
    roughness: 0.34,
  });

  addBox(g, 14.0 * sx, 0.6 * sy, 14.0 * sz, 0x1c1f26, -3.5 * sx, -0.25 * sy, -3.0 * sz, {
    metalness: 0.78,
    roughness: 0.3,
  });
  addBox(g, 10.0 * sx, 0.8 * sy, 14.0 * sz, 0x1c1f26, 13.0 * sx, -0.35 * sy, 2.0 * sz, {
    metalness: 0.78,
    roughness: 0.3,
  });

  addBox(g, 58.0 * sx, h * 0.74, 5.2 * sz, 0x16181d, 3.0 * sx, (h * 0.74) / 2, -16.8 * sz, {
    metalness: 0.72,
    roughness: 0.34,
  });

  const ears = [
    { hx: -29.0 * sx, hz: -24.5 * sz, tabW: 6.4 * sx, tabD: 11.0 * sz, cx: -28.8 * sx, cz: -21.5 * sz },
    { hx: 29.0 * sx, hz: -24.5 * sz, tabW: 6.2 * sx, tabD: 9.0 * sz, cx: 28.9 * sx, cz: -21.8 * sz },
    { hx: 29.0 * sx, hz: 24.5 * sz, tabW: 6.2 * sx, tabD: 9.5 * sz, cx: 28.9 * sx, cz: 21.5 * sz },
  ];

  ears.forEach((e) => {
    addBox(g, e.tabW, h * 0.68, e.tabD, 0x16181d, e.cx, (h * 0.68) / 2, e.cz, {
      metalness: 0.72,
      roughness: 0.34,
    });
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, h * 0.74, 14), boreMat);
    bore.position.set(e.hx, (h * 0.68) / 2, e.hz);
    g.add(bore);

    const screwHead = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.1, 16), screwMat);
    screwHead.position.set(e.hx, h * 0.68 + 0.55, e.hz);
    g.add(screwHead);

    const standoffLeg = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.2 * sy, 12), screwMat);
    standoffLeg.position.set(e.hx, -1.1 * sy, e.hz);
    g.add(standoffLeg);
  });

  const finCount = 11;
  const finZStart = -15.5 * sz;
  const finZEnd = 19.2 * sz;
  const finT = 1.42 * sz;

  for (let i = 0; i < finCount; i++) {
    const zFin = finZStart + ((finZEnd - finZStart) * i) / (finCount - 1);

    const rightXMin = 21.0 * sx;
    const rightXMax = 32.0 * sx;
    const rightFin = new THREE.Mesh(
      new THREE.BoxGeometry(rightXMax - rightXMin, finH, finT),
      aluMat
    );
    rightFin.position.set((rightXMin + rightXMax) / 2, baseH + finH / 2, zFin);
    g.add(rightFin);

    const leftXMin = -26.0 * sx;
    const leftXMax = 18.0 * sx;
    const dz = Math.abs(zFin - fanCenterZ);

    if (dz < fanR) {
      const chord = Math.sqrt(fanR * fanR - dz * dz);
      const cutL = fanCenterX - chord;
      const cutR = fanCenterX + chord;

      if (cutL - leftXMin > 0.6) {
        const segL = new THREE.Mesh(
          new THREE.BoxGeometry(cutL - leftXMin, finH, finT),
          aluMat
        );
        segL.position.set((leftXMin + cutL) / 2, baseH + finH / 2, zFin);
        g.add(segL);
      }
      if (leftXMax - cutR > 0.6) {
        const segR = new THREE.Mesh(
          new THREE.BoxGeometry(leftXMax - cutR, finH, finT),
          aluMat
        );
        segR.position.set((cutR + leftXMax) / 2, baseH + finH / 2, zFin);
        g.add(segR);
      }
    } else {
      const fullSeg = new THREE.Mesh(
        new THREE.BoxGeometry(leftXMax - leftXMin, finH, finT),
        aluMat
      );
      fullSeg.position.set((leftXMin + leftXMax) / 2, baseH + finH / 2, zFin);
      g.add(fullSeg);
    }
  }

  const fanWell = new THREE.Mesh(
    new THREE.CylinderGeometry(fanR - 0.3, fanR - 0.3, 0.4, 32),
    boreMat
  );
  fanWell.position.set(fanCenterX, baseH + 0.15, fanCenterZ);
  g.add(fanWell);

  [-8.5 * sx, 8.5 * sx].forEach((ox) => {
    const scr = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.9, 14), screwMat);
    scr.position.set(fanCenterX + ox, baseH + 0.6, fanCenterZ - 1.5 * sz);
    g.add(scr);
  });

  const fanGrp = new THREE.Group();
  fanGrp.position.set(fanCenterX, baseH + finH * 0.56, fanCenterZ);
  fanGrp.rotation.y = Number(dims._fanAngle) || 0;

  const hubR = 7.1 * Math.min(sx, sz);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, finH * 0.5, 28), fanMat);
  fanGrp.add(hub);

  const hubDot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.15, 12), boreMat);
  hubDot.position.set(-hubR * 0.55, finH * 0.26, hubR * 0.45);
  fanGrp.add(hubDot);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(fanR * 0.45, 2.2, fanR - hubR + 0.8, 0.8);
  bladeShape.lineTo(fanR - hubR + 0.5, -4.6);
  bladeShape.quadraticCurveTo(fanR * 0.4, -3.5, 0, -3.2);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.9,
    bevelEnabled: false,
    curveSegments: 10,
  });
  bladeGeo.rotateX(Math.PI / 2);

  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = ang;
    const blade = new THREE.Mesh(bladeGeo, fanMat);
    blade.position.set(hubR - 1.2, 0.4, 1.4);
    blade.rotation.x = 0.42;
    pivot.add(blade);
    fanGrp.add(pivot);
  }
  g.add(fanGrp);
  g.userData.coolerImpeller = fanGrp;

  addPort('pwm_5v', '5V Red Wire', 0xef4444, [-21.5 * sx, baseH + finH * 0.45, -16.5 * sz], [-0.25, 0.55, -0.8]);
  addPort('pwm_gnd', 'GND Black Wire', 0x475569, [-19.0 * sx, baseH + finH * 0.45, -16.5 * sz], [0, 0.55, -0.83]);
  addPort('pwm_txd', 'GPIO14 Blue Wire', 0x60a5fa, [-16.5 * sx, baseH + finH * 0.45, -16.5 * sz], [0.2, 0.55, -0.8]);
}