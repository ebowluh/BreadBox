import * as THREE from 'three';
import { addBox } from './helpers.js';
import {
  createSolarTopTextures,
  createBackWirelessTextures,
  createOrangeGripBumpTexture,
  createUsbFlapTextures,
} from './textures/batteryTextures.js';

export const meta = {
  type: 'battery',
  label: '49800mAh Power Bank',
  defaultName: '49800mAh Battery',
  defaultMount: 'base',
  dims: { w: 142.2, d: 73.7, h: 21.3, coverOpen: false, poweredOn: true },
};

function buildBeveledXZGeo(ptsXZ, yMin, yMax, bevelSize = 0.55, bevelThickness = 0.9, bevelSegments = 2) {
  const vec2s = ptsXZ.map(([x, z]) => new THREE.Vector2(x, -z));
  if (THREE.ShapeUtils.isClockWise(vec2s)) {
    vec2s.reverse();
  }
  const shape = new THREE.Shape(vec2s);
  const depth = Math.max(0.2, yMax - yMin - bevelThickness * 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yMin + bevelThickness, 0);
  return geo;
}

function buildChassisBodyGeo(w, d, h, chamfer) {
  const bevelSize = 0.7;
  const bevelThickness = 1.0;
  const inset = 0.7 + bevelSize;
  const hx = w * 0.5 - inset;
  const hz = d * 0.5 - inset;
  const c = Math.max(1.0, Math.min(chamfer, hx * 0.35, hz * 0.35));

  const shape = new THREE.Shape();
  shape.moveTo(hx - c, -hz);
  shape.absarc(hx - c, -(hz - c), c, -Math.PI / 2, 0, false);
  shape.lineTo(hx, hz - c);
  shape.absarc(hx - c, hz - c, c, 0, Math.PI / 2, false);
  shape.lineTo(-(hx - c), hz);
  shape.absarc(-(hx - c), hz - c, c, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hx, -(hz - c));
  shape.absarc(-(hx - c), -(hz - c), c, Math.PI, Math.PI * 1.5, false);
  shape.closePath();

  const yMin = 0.25;
  const yMax = h - 0.25;
  const depth = Math.max(0.2, yMax - yMin - bevelThickness * 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yMin + bevelThickness, 0);
  return geo;
}

function buildCornerBumperGeo(w, d, h, chamfer, sxSign, szSign, endWrapZ, sideWrapX) {
  const bevelSize = 0.55;
  const bevelThickness = 0.9;
  const hx = w * 0.5 - bevelSize;
  const hz = d * 0.5 - bevelSize;
  const c = Math.max(1.0, Math.min(chamfer + 0.35, hx * 0.35, hz * 0.35));
  const wallT = 3.6;
  const arcSteps = 6;

  const pts = [];
  pts.push([sxSign * hx, szSign * (hz - endWrapZ)]);

  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const x = sxSign * (hx - c * (1 - Math.cos((t * Math.PI) / 2)));
    const z = szSign * (hz - c * (1 - Math.sin((t * Math.PI) / 2)));
    pts.push([x, z]);
  }

  pts.push([sxSign * (hx - sideWrapX), szSign * hz]);
  pts.push([sxSign * (hx - sideWrapX), szSign * (hz - wallT)]);
  pts.push([sxSign * (hx - c * 0.7 - wallT * 0.4), szSign * (hz - wallT)]);
  pts.push([sxSign * (hx - wallT), szSign * (hz - c * 0.7 - wallT * 0.4)]);
  pts.push([sxSign * (hx - wallT), szSign * (hz - endWrapZ)]);

  return buildBeveledXZGeo(pts, 0, h, bevelSize, bevelThickness, 2);
}

function addPillToPath(path, w, h) {
  const r = Math.min(h * 0.5, w * 0.49);
  const hs = Math.max(0.01, w * 0.5 - r);
  path.moveTo(-hs, -r);
  path.lineTo(hs, -r);
  path.absarc(hs, 0, r, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(-hs, r);
  path.absarc(-hs, 0, r, Math.PI / 2, Math.PI * 1.5, false);
}

function addRoundedRectToPath(path, w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  path.moveTo(-hw + cr, -hh);
  path.lineTo(hw - cr, -hh);
  path.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false);
  path.lineTo(hw, hh - cr);
  path.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false);
  path.lineTo(-hw + cr, hh);
  path.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false);
  path.lineTo(-hw, -hh + cr);
  path.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false);
}

function addMicroUsbToPath(path, topW, botW, h) {
  const hTop = topW * 0.5;
  const hBot = botW * 0.5;
  const hh = h * 0.5;
  const shoulderY = hh * 0.05;
  path.moveTo(-hBot, -hh);
  path.lineTo(hBot, -hh);
  path.lineTo(hTop, shoulderY);
  path.lineTo(hTop, hh);
  path.lineTo(-hTop, hh);
  path.lineTo(-hTop, shoulderY);
  path.closePath();
}

function makeHollowBezelGeo(buildOuterFn, buildInnerFn, depth) {
  const outer = new THREE.Shape();
  buildOuterFn(outer);
  const inner = new THREE.Path();
  buildInnerFn(inner);
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 1,
    curveSegments: 16,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

function makeSolidPortShapeGeo(buildFn, depth) {
  const shape = new THREE.Shape();
  buildFn(shape);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const coverOpen = Boolean(dims.coverOpen);
  const isOn = dims.poweredOn !== false;
  const sx = w / 142.2;
  const sz = d / 73.7;
  const sy = h / 21.3;
  const chamfer = Math.min(9.5 * sx, 9.5 * sz);

  const gripBump = createOrangeGripBumpTexture();

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.65,
    metalness: 0.08,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x0a0c10,
    roughness: 0.85,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.54,
    metalness: 0.04,
  });
  const orangeGripMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.6,
    metalness: 0.04,
    bumpMap: gripBump,
    bumpScale: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce4,
    metalness: 0.88,
    roughness: 0.2,
  });

  g.add(new THREE.Mesh(buildChassisBodyGeo(w, d, h, chamfer), armorMat));

  const endWrapZ = 11.8 * sz;
  const sideWrapX = 21.0 * sx;
  const screwMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, metalness: 0.6, roughness: 0.4 });

  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sxSign, szSign]) => {
    const bumperGeo = buildCornerBumperGeo(w, d, h, chamfer, sxSign, szSign, endWrapZ, sideWrapX);
    g.add(new THREE.Mesh(bumperGeo, orangeMat));

    const endRibStart = d * 0.5 - endWrapZ + 1.4 * sz;
    const endRibEnd = d * 0.5 - chamfer - 0.8 * sz;
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      const rz = szSign * (endRibStart + t * (endRibEnd - endRibStart));
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, h - 2.4, 1.15 * sz), orangeGripMat);
      rib.position.set(sxSign * (w * 0.5 + 0.1), h * 0.5, rz);
      g.add(rib);
    }

    const sideRibStart = w * 0.5 - sideWrapX + 1.4 * sx;
    const sideRibEnd = w * 0.5 - chamfer - 0.8 * sx;
    for (let i = 0; i < 5; i++) {
      if (sxSign > 0 && szSign > 0 && i >= 1 && i <= 3) continue;
      const t = (i + 0.5) / 5;
      const rx = sxSign * (sideRibStart + t * (sideRibEnd - sideRibStart));
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.15 * sx, h - 2.4, 0.65), orangeGripMat);
      rib.position.set(rx, h * 0.5, szSign * (d * 0.5 + 0.1));
      g.add(rib);
    }

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 12), screwMat);
    screw.position.set(sxSign * (w / 2 - 7.8 * sx), h - 0.15, szSign * (d / 2 - 7.8 * sz));
    g.add(screw);
  });

  const railW = w * 0.52;
  [-1, 1].forEach((szSign) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railW, h * 0.56, 2.2 * sz), orangeGripMat);
    rail.position.set(0, h / 2, szSign * (d / 2 - 1.1));
    g.add(rail);
  });

  const pwrX = w / 2 - 14.5 * sx;
  const pwrZ = d / 2 + 0.05;
  addBox(g, 9.6 * sx, 7.6 * sy, 1.0 * sz, 0x7c2d12, pwrX, h * 0.5, pwrZ, { roughness: 0.6 });
  const pwrBtnMesh = addBox(g, 8.4 * sx, 6.4 * sy, 1.1 * sz, 0xf97316, pwrX, h * 0.5, pwrZ + 0.25, {
    roughness: 0.42,
  });
  pwrBtnMesh.userData.isInteractivePowerBank = true;

  const iconMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.55 });
  const pwrRing = new THREE.Mesh(new THREE.TorusGeometry(1.7 * sy, 0.34, 8, 20, Math.PI * 1.65), iconMat);
  pwrRing.rotation.z = Math.PI * 0.18;
  pwrRing.position.set(pwrX, h * 0.5, pwrZ + 0.85 * sz);
  pwrRing.userData.isInteractivePowerBank = true;
  g.add(pwrRing);
  const pwrBar = new THREE.Mesh(new THREE.BoxGeometry(2.0 * sx, 0.58, 0.3), iconMat);
  pwrBar.position.set(pwrX + 0.95 * sx, h * 0.5, pwrZ + 0.85 * sz);
  pwrBar.userData.isInteractivePowerBank = true;
  g.add(pwrBar);

  // 4 Battery charge level LEDs along side near power button
  const ledMat = new THREE.MeshStandardMaterial({
    color: isOn ? 0x22c55e : 0x1e293b,
    emissive: isOn ? 0x22c55e : 0x000000,
    emissiveIntensity: isOn ? 0.95 : 0,
    roughness: 0.25,
  });
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.62 * sy, 10, 10), ledMat);
    dot.position.set(pwrX - (9.0 + i * 2.6) * sx, h * 0.5, pwrZ + 0.45 * sz);
    g.add(dot);
  }

  addBox(g, 3.6 * sx, 3.2 * sy, 16.0 * sz, 0x111317, w / 2 - 5.2 * sx, h + 0.35, 0, { roughness: 0.6 });

  const { colorTex: topColor, bumpTex: topBump } = createSolarTopTextures();
  const topGlassW = w - 16.5 * sx;
  const topGlassD = d - 14.5 * sz;
  const topGeo = new THREE.PlaneGeometry(topGlassW, topGlassD);
  topGeo.rotateX(-Math.PI / 2);
  const topMesh = new THREE.Mesh(
    topGeo,
    new THREE.MeshPhysicalMaterial({
      map: topColor,
      bumpMap: topBump,
      bumpScale: 0.15,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  topMesh.position.set(0, h - 0.18, 0);
  g.add(topMesh);

  const { colorTex: backColor, bumpTex: backBump } = createBackWirelessTextures();
  const backGeo = new THREE.PlaneGeometry(topGlassW, topGlassD);
  backGeo.rotateX(Math.PI / 2);
  const backMesh = new THREE.Mesh(
    backGeo,
    new THREE.MeshStandardMaterial({
      map: backColor,
      bumpMap: backBump,
      bumpScale: 0.35,
      roughness: 0.55,
      metalness: 0.1,
    })
  );
  backMesh.position.set(0, 0.18, 0);
  g.add(backMesh);

  const qiRing = new THREE.Mesh(new THREE.TorusGeometry(19.0 * sz, 0.95, 10, 36), orangeMat);
  qiRing.rotation.x = Math.PI / 2;
  qiRing.position.set(-w * 0.13, 0.06, 0);
  g.add(qiRing);

  const bezelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });

  [-11.5 * sz, 11.5 * sz].forEach((lz) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(6.2 * sy, 6.2 * sy, 1.0, 24), bezelMat);
    bezel.rotation.z = Math.PI / 2;
    bezel.position.set(-w / 2 + 0.55, h * 0.5, lz);
    g.add(bezel);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(5.1 * sy, 5.1 * sy, 1.2, 24), lensMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(-w / 2 + 0.5, h * 0.5, lz);
    g.add(lens);
  });

  const bayW = 47.5 * sz;
  const bayH = 12.2 * sy;
  const portFaceX = w * 0.5 - 0.55;

  [-18.0 * sz, -6.0 * sz, 6.0 * sz, 18.0 * sz].forEach((rz) => {
    addBox(g, 1.2, 3.8 * sy, 4.4 * sz, 0x13151a, w * 0.5 - 0.55, 2.2 * sy, rz, { roughness: 0.72 });
  });

  const bayBack = new THREE.Mesh(
    makeSolidPortShapeGeo((p) => addRoundedRectToPath(p, bayW, bayH, 1.6), 0.45),
    new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.78 })
  );
  bayBack.position.set(portFaceX - 0.25, h * 0.5, 0);
  g.add(bayBack);

  const usbaZ = 15.0 * sz;
  const usbaBezel = new THREE.Mesh(
    makeHollowBezelGeo(
      (p) => addRoundedRectToPath(p, 13.6 * sz, 6.0 * sy, 0.6),
      (p) => addRoundedRectToPath(p, 12.1 * sz, 4.6 * sy, 0.35),
      0.85
    ),
    steelMat
  );
  usbaBezel.position.set(portFaceX - 0.05, h * 0.5, usbaZ);
  g.add(usbaBezel);

  const usbaCavity = new THREE.Mesh(
    makeSolidPortShapeGeo((p) => addRoundedRectToPath(p, 12.1 * sz, 4.6 * sy, 0.35), 0.35),
    darkRecessMat
  );
  usbaCavity.position.set(portFaceX - 0.05, h * 0.5, usbaZ);
  g.add(usbaCavity);

  addBox(g, 0.65, 1.45 * sy, 10.6 * sz, 0xe2e8f0, portFaceX + 0.35, h * 0.5 + 0.85 * sy, usbaZ, { roughness: 0.45 });
  [-3.2 * sz, -1.1 * sz, 1.1 * sz, 3.2 * sz].forEach((cz) => {
    addBox(g, 0.7, 0.3 * sy, 0.9 * sz, 0xd97706, portFaceX + 0.37, h * 0.5 + 0.1 * sy, usbaZ + cz, {
      metalness: 0.85,
      roughness: 0.25,
    });
  });

  const usbcZ = -4.5 * sz;
  const usbcBezel = new THREE.Mesh(
    makeHollowBezelGeo(
      (p) => addPillToPath(p, 9.2 * sz, 3.6 * sy),
      (p) => addPillToPath(p, 7.8 * sz, 2.3 * sy),
      0.85
    ),
    steelMat
  );
  usbcBezel.position.set(portFaceX - 0.05, h * 0.5, usbcZ);
  g.add(usbcBezel);

  const usbcCavity = new THREE.Mesh(
    makeSolidPortShapeGeo((p) => addPillToPath(p, 7.8 * sz, 2.3 * sy), 0.35),
    darkRecessMat
  );
  usbcCavity.position.set(portFaceX - 0.05, h * 0.5, usbcZ);
  g.add(usbcCavity);

  addBox(g, 0.65, 0.72 * sy, 5.8 * sz, 0x334155, portFaceX + 0.35, h * 0.5, usbcZ, { roughness: 0.4 });

  const microZ = -16.0 * sz;
  const microBezel = new THREE.Mesh(
    makeHollowBezelGeo(
      (p) => addMicroUsbToPath(p, 7.4 * sz, 5.2 * sz, 3.0 * sy),
      (p) => addMicroUsbToPath(p, 6.1 * sz, 4.1 * sz, 1.9 * sy),
      0.85
    ),
    steelMat
  );
  microBezel.position.set(portFaceX - 0.05, h * 0.5, microZ);
  g.add(microBezel);

  const microCavity = new THREE.Mesh(
    makeSolidPortShapeGeo((p) => addMicroUsbToPath(p, 6.1 * sz, 4.1 * sz, 1.9 * sy), 0.35),
    darkRecessMat
  );
  microCavity.position.set(portFaceX - 0.05, h * 0.5, microZ);
  g.add(microCavity);

  addBox(g, 0.65, 0.5 * sy, 4.2 * sz, 0x1e293b, portFaceX + 0.35, h * 0.5 + 0.15 * sy, microZ, { roughness: 0.5 });

  const hingeHole = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.4, 12), darkRecessMat);
  hingeHole.rotation.z = Math.PI / 2;
  hingeHole.position.set(portFaceX + 0.15, h * 0.5 + 3.0 * sy, -22.2 * sz);
  g.add(hingeHole);

  if (!coverOpen) {
    const coverGeo = new THREE.BoxGeometry(1.9, bayH + 0.4 * sy, bayW + 0.6 * sz);
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x1e2127, roughness: 0.72, metalness: 0.04 });
    const coverMesh = new THREE.Mesh(coverGeo, coverMat);
    coverMesh.position.set(w / 2 + 0.1, h * 0.5, 0);
    g.add(coverMesh);

    const { colorTex: flapColor, bumpTex: flapBump } = createUsbFlapTextures();
    const flapGeo = new THREE.PlaneGeometry(bayW, bayH);
    flapGeo.rotateY(Math.PI / 2);
    const flapFace = new THREE.Mesh(
      flapGeo,
      new THREE.MeshStandardMaterial({
        map: flapColor,
        bumpMap: flapBump,
        bumpScale: 0.35,
        roughness: 0.72,
      })
    );
    flapFace.position.set(w / 2 + 1.08, h * 0.5, 0);
    g.add(flapFace);
  }

  addPort('usba_1', 'USB-A 22.5W Out', 0xef4444, [w * 0.49, h * 0.5, usbaZ], [1, 0, 0]);
  addPort('usbc_out', 'USB-C 22.5W In/Out', 0xef4444, [w * 0.49, h * 0.5, usbcZ], [1, 0, 0]);
  addPort('micro_in', 'Micro-USB Input', 0xef4444, [w * 0.49, h * 0.5, microZ], [1, 0, 0]);
}