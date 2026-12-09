// src/cables/freeEndMeshes.js
import * as THREE from 'three';
import { CABLE_TYPES } from './cableCatalog.js';

function addFreeEndStrainRelief(fg, startX, bootLen, rStart, rEnd, ringCount, mat, darkMat) {
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(rEnd, rStart, bootLen, 14),
    darkMat
  );
  core.rotation.z = Math.PI / 2;
  core.position.set(startX - bootLen * 0.5, 0, 0);
  fg.add(core);

  for (let i = 0; i < ringCount; i++) {
    const t = (i + 0.5) / ringCount;
    const r = THREE.MathUtils.lerp(rStart * 1.05, rEnd * 1.16, t);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.96, bootLen / (ringCount * 1.55), 14),
      mat
    );
    ring.rotation.z = Math.PI / 2;
    ring.position.set(startX - t * bootLen, 0, 0);
    fg.add(ring);
  }

  return startX - bootLen + 0.65;
}

export function buildFreeEndMesh(cable, kind = 'usba', freeEndData = null, freeEndsGroup) {
  const fg = new THREE.Group();
  fg.userData.cableId = cable.id;
  fg.userData.isCableFreeEnd = true;

  const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
  const wireR = spec.radius || 1.5;

  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x191d26,
    roughness: 0.44,
    metalness: 0.14,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.88,
    roughness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.6,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.88,
    roughness: 0.25,
  });
  const blueTongueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.4,
  });
  const whiteJstMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.45,
  });

  if (kind === 'sma') {
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 5.2, 6), goldMat);
    hex.rotation.z = Math.PI / 2;
    hex.position.set(2.0, 0, 0);
    fg.add(hex);

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.4, 14), goldMat);
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.set(-2.2, 0, 0);
    fg.add(ferrule);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 10), goldMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(4.8, 0, 0);
    fg.add(pin);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -3.9, 4.8, 1.95, Math.max(wireR * 1.15, 1.1), 3, darkMat, darkMat
    );
  } else if (kind === 'barrel_dc') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 9.5, 16), gripMat);
    body.rotation.z = Math.PI / 2;
    fg.add(body);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 9.0, 16), silverMat);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(9.0, 0, 0);
    fg.add(tip);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.5, 12), darkMat);
    bore.rotation.z = Math.PI / 2;
    bore.position.set(13.0, 0, 0);
    fg.add(bore);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -4.75, 5.2, 2.4, Math.max(wireR * 1.15, 1.35), 3, gripMat, darkMat
    );
  } else if (kind === 'header_2x4') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.4, 10.6), gripMat);
    fg.add(housing);
    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -4.25, 3.4, 2.0, Math.max(wireR * 1.15, 1.3), 2, darkMat, darkMat
    );
  } else if (kind === 'trs35') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.3, 12.0, 16), gripMat);
    barrel.rotation.z = Math.PI / 2;
    fg.add(barrel);

    const knurl = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 5.2, 16), darkMat);
    knurl.rotation.z = Math.PI / 2;
    knurl.position.set(1.0, 0, 0);
    fg.add(knurl);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 1.6, 16), silverMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(6.8, 0, 0);
    fg.add(collar);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 13.5, 16), silverMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(14.35, 0, 0);
    fg.add(pin);

    [15.8, 18.4].forEach((rx) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.74, 0.7, 16), darkMat);
      ins.rotation.z = Math.PI / 2;
      ins.position.set(rx, 0, 0);
      fg.add(ins);
    });

    const tip = new THREE.Mesh(new THREE.SphereGeometry(1.68, 12, 10), silverMat);
    tip.position.set(21.1, 0, 0);
    fg.add(tip);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -6.0, 5.6, 2.15, Math.max(wireR * 1.1, 1.45), 4, gripMat, darkMat
    );
  } else if (kind === 'usbc') {
    const gW = 11.2;
    const gH = 5.4;
    const gD = 9.8;
    const edgeR = gH * 0.5;
    const coreD = gD - gH;

    const gripCore = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, coreD), gripMat);
    fg.add(gripCore);
    [-coreD * 0.5, coreD * 0.5].forEach((sz) => {
      const sideCyl = new THREE.Mesh(new THREE.CylinderGeometry(edgeR, edgeR, gW, 12), gripMat);
      sideCyl.rotation.z = Math.PI / 2;
      sideCyl.position.set(0, 0, sz);
      fg.add(sideCyl);
    });

    const band = new THREE.Mesh(new THREE.BoxGeometry(3.0, gH + 0.25, coreD + 0.2), darkMat);
    band.position.set(-1.2, 0, 0);
    fg.add(band);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.0, gH * 0.84, gD * 0.86), darkMat);
    collar.position.set(gW * 0.5 + 0.6, 0, 0);
    fg.add(collar);

    const tW = 6.8;
    const tH = 2.5;
    const tD = 8.2;
    const tCoreD = tD - tH;
    const tipBody = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, tCoreD), silverMat);
    tipBody.position.set(gW * 0.5 + tW * 0.5 + 0.8, 0, 0);
    fg.add(tipBody);
    [-tCoreD * 0.5, tCoreD * 0.5].forEach((sz) => {
      const edge = new THREE.Mesh(new THREE.CylinderGeometry(tH * 0.5, tH * 0.5, tW, 12), silverMat);
      edge.rotation.z = Math.PI / 2;
      edge.position.set(gW * 0.5 + tW * 0.5 + 0.8, 0, sz);
      fg.add(edge);
    });
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 6.0), darkMat);
    cavity.position.set(gW * 0.5 + tW + 0.6, 0, 0);
    fg.add(cavity);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 4.6), darkMat);
    tongue.position.set(gW * 0.5 + tW - 1.2, 0, 0);
    fg.add(tongue);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -gW * 0.5, 5.4, 2.35, Math.max(wireR * 1.08, 1.8), 4, gripMat, darkMat
    );
  } else if (kind === 'microusb') {
    const gW = 10.2;
    const gH = 4.6;
    const gD = 8.8;

    const grip = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, gD), gripMat);
    fg.add(grip);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(1.8, gH * 0.85, gD * 0.88), darkMat);
    collar.position.set(gW * 0.5 + 0.5, 0, 0);
    fg.add(collar);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 6.8), silverMat);
    tip.position.set(gW * 0.5 + 3.4, 0, 0);
    fg.add(tip);
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 5.2), darkMat);
    cavity.position.set(gW * 0.5 + 6.0, 0, 0);
    fg.add(cavity);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -gW * 0.5, 4.8, 2.05, Math.max(wireR * 1.08, 1.65), 3, gripMat, darkMat
    );
  } else if (kind === 'hdmi' || kind === 'microhdmi') {
    const isMicro = kind === 'microhdmi';
    const gW = isMicro ? 11.2 : 14.8;
    const gH = isMicro ? 5.4 : 8.2;
    const gD = isMicro ? 10.2 : 18.2;
    const tW = isMicro ? 6.8 : 9.4;
    const tH = isMicro ? 2.6 : 4.4;
    const tD = isMicro ? 6.4 : 13.8;

    const grip = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, gD), gripMat);
    fg.add(grip);

    [-2.0, 0.2, 2.4].forEach((gx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, gH + 0.28, gD * 0.72), darkMat);
      rib.position.set(gx, 0, 0);
      fg.add(rib);
    });
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(2.2, gH * 0.86, gD * 0.9), darkMat);
    shoulder.position.set(gW * 0.5 + 0.6, 0, 0);
    fg.add(shoulder);

    const tipX = gW * 0.5 + tW * 0.5 + 0.9;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, tD), silverMat);
    tip.position.set(tipX, 0, 0);
    fg.add(tip);

    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.7, tH * 0.64, tD * 0.82), darkMat);
    cavity.position.set(tipX + tW * 0.5 - 0.25, 0, 0);
    fg.add(cavity);

    const contactBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, tD * 0.65), goldMat);
    contactBar.position.set(tipX + tW * 0.5 - 0.9, 0, 0);
    fg.add(contactBar);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg,
      -gW * 0.5,
      isMicro ? 5.2 : 6.4,
      isMicro ? 2.4 : 3.3,
      Math.max(wireR * 1.08, isMicro ? 1.9 : 2.3),
      4,
      gripMat,
      darkMat
    );
  } else if (kind === 'dupont') {
    const wireCol = cable.branchColor ?? spec.color ?? 0xef4444;
    const collarMat = new THREE.MeshStandardMaterial({ color: wireCol, roughness: 0.45 });

    const housing = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.45, 2.45), gripMat);
    fg.add(housing);

    const latch = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.52, 0.95), silverMat);
    latch.position.set(0.8, 0, 0);
    fg.add(latch);

    const colorBand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.52, 2.52), collarMat);
    colorBand.position.set(-4.0, 0, 0);
    fg.add(colorBand);

    const pinTip = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 4.2, 8), goldMat);
    pinTip.rotation.z = Math.PI / 2;
    pinTip.position.set(6.8, 0, 0);
    fg.add(pinTip);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -4.9, 1.8, 0.95, Math.max(wireR * 1.15, 0.72), 2, darkMat, darkMat
    );
  } else if (kind === 'jst4') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 6.2), whiteJstMat);
    fg.add(housing);
    for (let i = 0; i < 4; i++) {
      const pz = (i - 1.5) * 1.25;
      const hole = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.65), darkMat);
      hole.position.set(2.4, 0, pz);
      fg.add(hole);
    }
    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -2.8, 2.4, 1.4, Math.max(wireR * 1.15, 1.1), 2, darkMat, darkMat
    );
  } else if (kind === 'pwm_4pin' || (kind === 'pwm' && spec.plugStyle === 'pwm_4pin')) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.3, 5.2), whiteJstMat);
    fg.add(housing);
    for (let i = 0; i < 4; i++) {
      const pz = (i - 1.5) * 1.0;
      const hole = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 0.5), darkMat);
      hole.position.set(2.0, 0, pz);
      fg.add(hole);
    }
    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -2.4, 2.0, 1.1, Math.max(wireR * 1.15, 0.85), 2, darkMat, darkMat
    );
  } else if (kind === 'pwm') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.2, 8.2), gripMat);
    fg.add(housing);
    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -4.25, 2.2, 1.4, Math.max(wireR * 1.15, 1.05), 2, darkMat, darkMat
    );
  } else if (kind === 'spk_wire') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.4, 5.8), whiteJstMat);
    fg.add(housing);
    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -3.6, 2.0, 1.35, Math.max(wireR * 1.15, 1.1), 2, darkMat, darkMat
    );
  } else {
    const gW = 14.2;
    const gH = 7.4;
    const gD = 15.0;

    const grip = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, gD), gripMat);
    fg.add(grip);

    [-2.4, 0, 2.4].forEach((gx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, gH + 0.25, gD * 0.72), darkMat);
      rib.position.set(gx, 0, 0);
      fg.add(rib);
    });

    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.8, gH * 0.94, gD * 0.95), darkMat);
    collar.position.set(gW * 0.5 + 0.6, 0, 0);
    fg.add(collar);

    const metal = new THREE.Mesh(new THREE.BoxGeometry(12.0, 4.5, 12.0), silverMat);
    metal.position.set(gW * 0.5 + 7.2, 0, 0);
    fg.add(metal);

    [-3.1, 3.1].forEach((hz) => {
      const hole = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.68, 2.2), darkMat);
      hole.position.set(gW * 0.5 + 9.8, 0, hz);
      fg.add(hole);
    });

    const tongue = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.3, 9.6), blueTongueMat);
    tongue.position.set(gW * 0.5 + 11.1, -0.7, 0);
    fg.add(tongue);

    cable.freeEndWireLocalX = addFreeEndStrainRelief(
      fg, -gW * 0.5, 5.8, 2.6, Math.max(wireR * 1.08, 1.9), 4, gripMat, darkMat
    );
  }

  fg.traverse((child) => {
    child.userData.cableId = cable.id;
    child.userData.isCableFreeEnd = true;
  });

  if (freeEndData) {
    if (Array.isArray(freeEndData.position)) fg.position.fromArray(freeEndData.position);
    if (Array.isArray(freeEndData.rotation)) fg.rotation.set(...freeEndData.rotation);
  }

  freeEndsGroup.add(fg);
  cable.freeEndGroup = fg;
  cable.freeEndGripMat = gripMat;
}