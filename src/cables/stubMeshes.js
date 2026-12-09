// src/cables/stubMeshes.js
import * as THREE from 'three';

export function createSharedPlugMaterials() {
  return {
    sharedMetalMat: new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      metalness: 0.86,
      roughness: 0.22,
    }),
    sharedBrassMat: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.9,
      roughness: 0.2,
    }),
    sharedDarkAccentMat: new THREE.MeshStandardMaterial({
      color: 0x0b0d12,
      roughness: 0.58,
      metalness: 0.1,
    }),
    sharedBootMat: new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.55,
      metalness: 0.08,
    }),
    sharedLatchMat: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.72,
      roughness: 0.28,
    }),
    sharedWhiteJstMat: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.42,
      metalness: 0.04,
    }),
    sharedRedWireMat: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.48,
      metalness: 0.04,
    }),
    sharedBlueWireMat: new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.48,
      metalness: 0.04,
    }),
    sharedYellowWireMat: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.48,
      metalness: 0.04,
    }),
  };
}

function addStubStrainRelief(grp, bodyEndY, bootLen, rStart, rEnd, rings, mat, sharedMats) {
  if (bootLen <= 0.6) return;
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(rEnd, rStart, bootLen, 14),
    sharedMats.sharedBootMat
  );
  core.position.set(0, bodyEndY + bootLen * 0.5, 0);
  grp.add(core);

  for (let i = 0; i < rings; i++) {
    const t = (i + 0.5) / rings;
    const r = THREE.MathUtils.lerp(rStart * 1.05, rEnd * 1.15, t);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.96, r, bootLen / (rings * 1.6), 14),
      mat
    );
    ring.position.set(0, bodyEndY + t * bootLen, 0);
    grp.add(ring);
  }
}

export function buildPlugStub({
  pos,
  dir,
  up,
  length,
  radius,
  mat,
  cableId,
  plugStyle = null,
  isBreadboardHole = false,
  sharedMats,
}) {
  const grp = new THREE.Group();
  const {
    sharedMetalMat,
    sharedBrassMat,
    sharedDarkAccentMat,
    sharedLatchMat,
    sharedWhiteJstMat,
    sharedRedWireMat,
    sharedBlueWireMat,
    sharedYellowWireMat,
  } = sharedMats;

  const yAxis = dir.clone().normalize();
  let refUp = up ? up.clone().normalize() : new THREE.Vector3(0, 1, 0);
  if (Math.abs(yAxis.dot(refUp)) > 0.96) {
    refUp = Math.abs(yAxis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  }
  const xAxis = new THREE.Vector3().crossVectors(yAxis, refUp).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  grp.position.copy(pos);

  const bootLen = Math.min(length * 0.34, 4.8);
  const bodyLen = Math.max(2.2, length - bootLen);

  if (plugStyle === 'sma') {
    const hexH = Math.max(3.6, bodyLen * 0.62);
    const hexNut = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 3.85, hexH, 6),
      sharedBrassMat
    );
    hexNut.position.set(0, hexH * 0.5 - 1.2, 0);
    grp.add(hexNut);

    const ferruleH = Math.max(2.0, bodyLen - hexH + 1.2);
    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.55, ferruleH, 16),
      sharedBrassMat
    );
    ferrule.position.set(0, hexH - 1.2 + ferruleH * 0.5, 0);
    grp.add(ferrule);

    addStubStrainRelief(
      grp,
      bodyLen,
      bootLen,
      2.05,
      Math.max(radius * 1.15, 1.15),
      3,
      sharedDarkAccentMat,
      sharedMats
    );
  } else if (plugStyle === 'barrel_dc') {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 2.0, 16), sharedMetalMat);
    tip.position.set(0, 0.4, 0);
    grp.add(tip);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.4, Math.max(3.0, bodyLen - 1.4), 16),
      sharedDarkAccentMat
    );
    grip.position.set(0, 1.4 + Math.max(3.0, bodyLen - 1.4) * 0.5, 0);
    grp.add(grip);

    addStubStrainRelief(
      grp,
      bodyLen,
      bootLen,
      2.6,
      Math.max(radius * 1.15, 1.4),
      3,
      sharedDarkAccentMat,
      sharedMats
    );
  } else if (plugStyle === 'header_2x4') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, bodyLen, 5.4),
      sharedDarkAccentMat
    );
    housing.position.set(0, bodyLen * 0.5 - 0.6, 0);
    grp.add(housing);

    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(8.0, 1.4, 5.55),
      sharedLatchMat
    );
    latch.position.set(0, bodyLen * 0.45 - 0.6, 0);
    grp.add(latch);

    addStubStrainRelief(
      grp,
      bodyLen - 0.6,
      bootLen,
      2.2,
      Math.max(radius * 1.15, 1.3),
      2,
      sharedDarkAccentMat,
      sharedMats
    );
  } else if (plugStyle === 'dupont') {
    if (length <= 2.5) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.4, radius * 1.5, length, 10),
        mat
      );
      collar.position.set(0, length / 2, 0);
      grp.add(collar);
    } else if (isBreadboardHole) {
      const pinTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.24, 2.2, 8),
        sharedMetalMat
      );
      pinTip.position.set(0, -0.5, 0);
      grp.add(pinTip);

      const housingStart = 0.55;
      const hLen = Math.max(2.8, bodyLen - 0.55);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.3, hLen, 2.3), mat);
      housing.position.set(0, housingStart + hLen / 2, 0);
      grp.add(housing);

      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, Math.min(2.0, hLen * 0.36), 2.38),
        sharedLatchMat
      );
      latch.position.set(0, housingStart + hLen * 0.45, 0);
      grp.add(latch);

      addStubStrainRelief(
        grp,
        housingStart + hLen,
        bootLen,
        0.95,
        Math.max(radius * 1.15, 0.72),
        2,
        sharedDarkAccentMat,
        sharedMats
      );
    } else {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.44, bodyLen, 2.44), mat);
      housing.position.set(0, bodyLen / 2 - 0.6, 0);
      grp.add(housing);

      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, Math.min(2.2, bodyLen * 0.35), 2.52),
        sharedLatchMat
      );
      latch.position.set(0, bodyLen * 0.42 - 0.6, 0);
      grp.add(latch);

      addStubStrainRelief(
        grp,
        bodyLen - 0.6,
        bootLen,
        1.05,
        Math.max(radius * 1.15, 0.75),
        2,
        sharedDarkAccentMat,
        sharedMats
      );
    }
  } else if (plugStyle === 'jst4') {
    const jstW = 6.2;
    const jstT = 3.2;
    const housingLen = Math.max(4.4, length * 0.78);

    const mainBody = new THREE.Mesh(
      new THREE.BoxGeometry(jstW, housingLen, jstT),
      sharedWhiteJstMat
    );
    mainBody.position.set(0, housingLen * 0.5 - 1.0, 0);
    grp.add(mainBody);

    [-jstW * 0.44, jstW * 0.44].forEach((rx) => {
      const ear = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, housingLen * 0.65, jstT + 0.55),
        sharedWhiteJstMat
      );
      ear.position.set(rx, housingLen * 0.55 - 1.0, 0);
      grp.add(ear);
    });

    for (let i = 0; i < 4; i++) {
      const px = (i - 1.5) * 1.25;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 1.4, jstT + 0.12),
        sharedMetalMat
      );
      win.position.set(px, housingLen * 0.42 - 1.0, 0);
      grp.add(win);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.62, 1.4, 8),
        sharedDarkAccentMat
      );
      collar.position.set(px, housingLen - 0.5, 0);
      grp.add(collar);
    }
  } else if (plugStyle === 'pwm_4pin') {
    const jstW = 5.2;
    const jstT = 2.3;
    const housingLen = Math.max(3.8, length * 0.76);

    const mainBody = new THREE.Mesh(
      new THREE.BoxGeometry(jstW, housingLen, jstT),
      sharedWhiteJstMat
    );
    mainBody.position.set(0, housingLen * 0.5 - 0.8, 0);
    grp.add(mainBody);

    [-jstW * 0.44, jstW * 0.44].forEach((rx) => {
      const ear = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, housingLen * 0.6, jstT + 0.4),
        sharedWhiteJstMat
      );
      ear.position.set(rx, housingLen * 0.52 - 0.8, 0);
      grp.add(ear);
    });

    const wireCollarMats = [
      sharedDarkAccentMat,
      sharedRedWireMat,
      sharedBlueWireMat,
      sharedYellowWireMat,
    ];
    for (let i = 0; i < 4; i++) {
      const px = (i - 1.5) * 1.0;
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.46, 1.5, 8),
        wireCollarMats[i]
      );
      collar.position.set(px, housingLen - 0.35, 0);
      grp.add(collar);
    }
  } else if (plugStyle === 'pwm') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(8.0, bodyLen, 3.1), mat);
    housing.position.set(0, bodyLen / 2, 0);
    grp.add(housing);
    addStubStrainRelief(
      grp, bodyLen, bootLen, 1.3, Math.max(radius * 1.15, 1.05), 2, sharedDarkAccentMat, sharedMats
    );
  } else if (plugStyle === 'spk_wire') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(5.8, bodyLen, 3.3), sharedWhiteJstMat);
    housing.position.set(0, bodyLen / 2, 0);
    grp.add(housing);
    addStubStrainRelief(
      grp, bodyLen, bootLen, 1.3, Math.max(radius * 1.15, 1.1), 2, sharedDarkAccentMat, sharedMats
    );
  } else if (plugStyle === 'trs35') {
    const metalLip = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.3, 16), sharedMetalMat);
    metalLip.position.set(0, 0.65, 0);
    grp.add(metalLip);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.95, radius * 1.88, bodyLen - 1.1, 16),
      mat
    );
    barrel.position.set(0, 1.1 + (bodyLen - 1.1) / 2, 0);
    grp.add(barrel);

    const knurl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.1, radius * 2.1, Math.min(4.0, bodyLen * 0.42), 16),
      sharedDarkAccentMat
    );
    knurl.position.set(0, 1.1 + (bodyLen - 1.1) * 0.55, 0);
    grp.add(knurl);

    addStubStrainRelief(grp, bodyLen, bootLen, radius * 1.65, radius * 1.1, 3, mat, sharedMats);
  } else if (plugStyle === 'usba') {
    const w = Math.max(13.8, radius * 8.0);
    const t = Math.max(7.0, radius * 4.0);

    const metalLip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 1.4, t * 0.64), sharedMetalMat);
    metalLip.position.set(0, 0.7, 0);
    grp.add(metalLip);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.6, t * 0.92), sharedDarkAccentMat);
    collar.position.set(0, 1.8, 0);
    grp.add(collar);

    const gripLen = Math.max(2.0, bodyLen - 2.4);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(w, gripLen, t), mat);
    grip.position.set(0, 2.4 + gripLen / 2, 0);
    grp.add(grip);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, Math.min(2.6, gripLen * 0.38), t + 0.25),
      sharedDarkAccentMat
    );
    band.position.set(0, 2.4 + gripLen * 0.55, 0);
    grp.add(band);

    addStubStrainRelief(grp, bodyLen, bootLen, t * 0.36, radius * 1.1, 3, mat, sharedMats);
  } else if (plugStyle === 'usbc') {
    const w = Math.max(9.2, radius * 5.4);
    const t = Math.max(5.0, radius * 3.0);
    const edgeR = t * 0.5;
    const coreW = w - t;

    const metalLip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 1.1, t * 0.52), sharedMetalMat);
    metalLip.position.set(0, 0.55, 0);
    grp.add(metalLip);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 1.4, t * 0.86), sharedDarkAccentMat);
    collar.position.set(0, 1.6, 0);
    grp.add(collar);

    const gripLen = Math.max(2.0, bodyLen - 2.1);
    const gripY = 2.1 + gripLen / 2;
    const gripCore = new THREE.Mesh(new THREE.BoxGeometry(coreW, gripLen, t), mat);
    gripCore.position.set(0, gripY, 0);
    grp.add(gripCore);

    [-coreW * 0.5, coreW * 0.5].forEach((sx) => {
      const edge = new THREE.Mesh(new THREE.CylinderGeometry(edgeR, edgeR, gripLen, 12), mat);
      edge.position.set(sx, gripY, 0);
      grp.add(edge);
    });

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(coreW + 0.4, Math.min(2.4, gripLen * 0.35), t + 0.25),
      sharedDarkAccentMat
    );
    band.position.set(0, 2.1 + gripLen * 0.58, 0);
    grp.add(band);

    addStubStrainRelief(grp, bodyLen, bootLen, t * 0.44, radius * 1.1, 3, mat, sharedMats);
  } else if (plugStyle === 'microusb') {
    const w = Math.max(8.2, radius * 5.2);
    const t = Math.max(4.4, radius * 2.75);

    const metalLip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 1.1, t * 0.46), sharedMetalMat);
    metalLip.position.set(0, 0.55, 0);
    grp.add(metalLip);

    const gripLen = Math.max(2.0, bodyLen - 1.0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(w, gripLen, t), mat);
    grip.position.set(0, 1.0 + gripLen / 2, 0);
    grp.add(grip);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.75, Math.min(2.0, gripLen * 0.35), t + 0.2),
      sharedDarkAccentMat
    );
    band.position.set(0, 1.0 + gripLen * 0.55, 0);
    grp.add(band);

    addStubStrainRelief(grp, bodyLen, bootLen, t * 0.44, radius * 1.1, 3, mat, sharedMats);
  } else if (plugStyle === 'microhdmi') {
    const w = 10.2;
    const t = 5.2;

    const metalLip = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.2, 2.8), sharedMetalMat);
    metalLip.position.set(0, 0.6, 0);
    grp.add(metalLip);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 1.6, t * 0.88), sharedDarkAccentMat);
    collar.position.set(0, 1.8, 0);
    grp.add(collar);

    const gripLen = Math.max(2.0, bodyLen - 2.4);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(w, gripLen, t), mat);
    grip.position.set(0, 2.4 + gripLen / 2, 0);
    grp.add(grip);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, Math.min(2.2, gripLen * 0.36), t + 0.25),
      sharedDarkAccentMat
    );
    band.position.set(0, 2.4 + gripLen * 0.55, 0);
    grp.add(band);

    addStubStrainRelief(grp, bodyLen, bootLen, t * 0.44, radius * 1.1, 3, mat, sharedMats);
  } else if (plugStyle === 'hdmi') {
    const w = 17.6;
    const t = 8.2;

    const metalLip = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.4, 4.6), sharedMetalMat);
    metalLip.position.set(0, 0.7, 0);
    grp.add(metalLip);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 2.0, t * 0.88), sharedDarkAccentMat);
    collar.position.set(0, 2.0, 0);
    grp.add(collar);

    const gripLen = Math.max(2.2, bodyLen - 2.8);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(w, gripLen, t), mat);
    grip.position.set(0, 2.8 + gripLen / 2, 0);
    grp.add(grip);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, Math.min(3.2, gripLen * 0.4), t + 0.3),
      sharedDarkAccentMat
    );
    band.position.set(0, 2.8 + gripLen * 0.55, 0);
    grp.add(band);

    addStubStrainRelief(grp, bodyLen, bootLen, t * 0.4, radius * 1.1, 4, mat, sharedMats);
  } else {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.45, radius * 1.65, bodyLen, 14),
      mat
    );
    body.position.set(0, bodyLen / 2, 0);
    grp.add(body);

    addStubStrainRelief(grp, bodyLen, bootLen, radius * 1.45, radius * 1.1, 3, mat, sharedMats);
  }

  grp.traverse((m) => {
    if (m.isMesh) {
      m.userData.cableId = cableId;
      m.userData.isCableTube = true;
    }
  });
  return grp;
}