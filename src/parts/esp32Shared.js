import * as THREE from 'three';
import {
  createChamferedBoxGeometry,
  createGeoBucketStore,
  pushGeoToBucket,
  flushGeoBuckets,
  normalizeExtrudeUVs,
} from './helpers.js';
import { createPinMaterial, isColoredPinsEnabled } from './pinColors.js';
import { getSharedPartMaterials, createLaserDecalTexture } from './materials/pbrTextures.js';
import { addHollowUsbC } from './connectors.js';
import {
  addMlccCap,
  addSmdResistor,
  addSot23Package,
  addSmdDiode,
  addCrystalCan,
  addQfnPackage,
  addSmdLed,
} from './smdParts.js';
import { getEsp32PcbMaps, getWroomModuleTopTexture, getEsp32ShieldDecal } from './textures/esp32Textures.js';

function makeCarrierPcbShape(xMin, xMax, zHalf, cornerR = 1.4, castellatedCfg = null) {
  const r = Math.min(cornerR, (xMax - xMin) * 0.35, zHalf * 0.4);
  const s = new THREE.Shape();
  s.moveTo(xMin + r, -zHalf);

  if (castellatedCfg) {
    const { count, pinStartX, pitch, notchR = 0.45 } = castellatedCfg;
    for (let i = 0; i < count; i++) {
      const nx = pinStartX + i * pitch;
      s.lineTo(nx - notchR, -zHalf);
      s.absarc(nx, -zHalf, notchR, Math.PI, 0, true);
    }
  }

  s.lineTo(xMax - r, -zHalf);
  s.quadraticCurveTo(xMax, -zHalf, xMax, -zHalf + r);
  s.lineTo(xMax, zHalf - r);
  s.quadraticCurveTo(xMax, zHalf, xMax - r, zHalf);

  if (castellatedCfg) {
    const { count, pinStartX, pitch, notchR = 0.45 } = castellatedCfg;
    for (let i = count - 1; i >= 0; i--) {
      const nx = pinStartX + i * pitch;
      s.lineTo(nx + notchR, zHalf);
      s.absarc(nx, zHalf, notchR, 0, Math.PI, true);
    }
  }

  s.lineTo(xMin + r, zHalf);
  s.quadraticCurveTo(xMin, zHalf, xMin, zHalf - r);
  s.lineTo(xMin, -zHalf + r);
  s.quadraticCurveTo(xMin, -zHalf, xMin + r, -zHalf);
  return s;
}

function buildPcbBodyGeometry(cfg, pcbH) {
  const { w, d } = cfg;
  const xMin = cfg.pcbStartX ?? -w * 0.5;
  const xMax = w * 0.5;
  const zHalf = d * 0.5;
  const castCfg = cfg.castellatedPins
    ? { count: cfg.pinsPerSide, pinStartX: cfg.pinStartX, pitch: 2.54, notchR: 0.44 }
    : null;

  const shape = makeCarrierPcbShape(xMin, xMax, zHalf, cfg.cornerR ?? 1.4, castCfg);
  (cfg.mountHoles || []).forEach(([hx, hz, hr]) => {
    const hole = new THREE.Path();
    hole.absarc(hx, -hz, hr, 0, Math.PI * 2, true);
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

function buildPcbFaceGeometry(cfg, isBottom = false) {
  const { w, d } = cfg;
  const xMin = (cfg.pcbStartX ?? -w * 0.5) + 0.04;
  const xMax = w * 0.5 - 0.04;
  const zHalf = d * 0.5 - 0.04;
  const castCfg = cfg.castellatedPins
    ? { count: cfg.pinsPerSide, pinStartX: cfg.pinStartX, pitch: 2.54, notchR: 0.44 }
    : null;

  const shape = makeCarrierPcbShape(xMin, xMax, zHalf, cfg.cornerR ?? 1.4, castCfg);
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

function addHollowMicroUsbX(buckets, { x, y, z, w = 5.0, h = 2.45, d = 7.2 }) {
  const cy = y + h * 0.5;
  const wallT = 0.25;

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

  const lipOuter = makeMicroProfile(d + 0.42, h + 0.2);
  lipOuter.holes.push(makeMicroHole(d - wallT * 2, h - wallT * 2));
  const lipGeo = new THREE.ExtrudeGeometry(lipOuter, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 8,
  });
  lipGeo.rotateY(Math.PI / 2);
  normalizeExtrudeUVs(lipGeo, 0.11, true);
  pushGeoToBucket(buckets, 'steelBrushed', lipGeo, x + w * 0.5 - 0.16, cy, z);

  pushGeoToBucket(buckets, 'darkCavity', new THREE.BoxGeometry(0.4, h - 0.7, d - 1.1), x - w * 0.5 + 0.35, cy, z);
  pushGeoToBucket(buckets, 'pbtBlack', createChamferedBoxGeometry(w * 0.65, 0.46, d * 0.54, 0.06), x + 0.35, cy + 0.06, z);

  for (let i = -2; i <= 2; i++) {
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(w * 0.48, 0.08, 0.32), x + 0.55, cy + 0.3, z + i * 0.62);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.7, 0.18, 0.3), x - w * 0.5 - 0.18, y + 0.09, z + i * 0.62);
  }

  [-1, 1].forEach((side) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.0, 0.42, 0.55), x - 0.9, y + 0.2, z + side * (d * 0.5 + 0.12));
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(1.0, 0.42, 0.55), x + 0.9, y + 0.2, z + side * (d * 0.5 + 0.12));
  });
}

function addRotatedUsbC(buckets, { x, y, z, w = 8.6, h = 3.1, d = 6.2 }) {
  const temp = createGeoBucketStore();
  addHollowUsbC(temp, { x: 0, y: 0, z: 0, w, h, d });
  for (const [matKey, geos] of temp.entries()) {
    geos.forEach((geo) => {
      pushGeoToBucket(buckets, matKey, geo, x, y, z, 0, Math.PI / 2, 0);
    });
  }
}

function addTactileMicroSwitch(buckets, { x, y, z, scale = 0.85, rotY = 0, darkCap = true }) {
  const w = 3.4 * scale;
  const h = 1.25 * scale;
  const d = 2.8 * scale;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const placeLocal = (lx, ly, lz, geo, mat) => {
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    pushGeoToBucket(buckets, mat, geo, wx, y + ly, wz, 0, rotY, 0);
  };

  placeLocal(0, h * 0.34, 0, createChamferedBoxGeometry(w, h * 0.68, d, 0.08), 'pbtBlack');
  placeLocal(0, h * 0.72, 0, createChamferedBoxGeometry(w + 0.14, 0.24 * scale, d + 0.14, 0.05), 'steelInner');
  placeLocal(
    0,
    h * 0.92,
    0,
    new THREE.CylinderGeometry(0.72 * scale, 0.78 * scale, 0.62 * scale, 14),
    darkCap ? 'icEpoxy' : 'fpcCream'
  );

  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      placeLocal(
        sx * (w * 0.5 + 0.12),
        0.11 * scale,
        sz * (d * 0.34),
        new THREE.BoxGeometry(0.6 * scale, 0.22 * scale, 0.48 * scale),
        'solderHasl'
      );
    });
  });
}

function addAms1117Ldo(buckets, g, { x, y, z, rotY = 0, label = 'AMS1117', sub = '3.3', scale = 1.0 }) {
  const w = 6.0 * scale;
  const h = 1.45 * scale;
  const d = 3.3 * scale;
  pushGeoToBucket(buckets, 'icEpoxy', createChamferedBoxGeometry(w, h, d, 0.12), x, y + h * 0.5 + 0.06, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const placeLocal = (lx, ly, lz, gw, gh, gd, mat = 'solderHasl') => {
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    pushGeoToBucket(buckets, mat, new THREE.BoxGeometry(gw, gh, gd), wx, y + ly, wz, 0, rotY, 0);
  };

  placeLocal(0, 0.22, -d * 0.5 - 0.5 * scale, 2.9 * scale, 0.36, 1.12 * scale, 'solderHasl');
  [-2.05 * scale, 0, 2.05 * scale].forEach((lx) => {
    placeLocal(lx, 0.2, d * 0.5 + 0.45 * scale, 0.7 * scale, 0.32, 1.08 * scale, 'solderHasl');
  });

  if (g && label) {
    const tex = createLaserDecalTexture({
      width: 256,
      height: 128,
      textHex: 'rgba(176, 184, 196, 0.85)',
      lines: [
        { text: label, font: '700 30px monospace' },
        { text: sub, font: '600 22px monospace' },
      ],
      rotateDeg: 0,
    });
    const plane = new THREE.PlaneGeometry(w * 0.84, d * 0.8);
    plane.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      plane,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        roughness: 0.72,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.position.set(x, y + h + 0.075, z);
    m.rotation.y = rotY;
    g.add(m);
  }
}

function addTantalumCap(buckets, g, { x, y, z, rotY = 0, label = '106', w = 3.5, h = 1.6, d = 1.9, orange = true }) {
  if (orange) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.36, metalness: 0.04 });
    const body = new THREE.Mesh(createChamferedBoxGeometry(w, h, d, 0.14), bodyMat);
    body.position.set(x, y + h * 0.5 + 0.05, z);
    body.rotation.y = rotY;
    g.add(body);
  } else {
    pushGeoToBucket(buckets, 'icEpoxy', createChamferedBoxGeometry(w, h, d, 0.14), x, y + h * 0.5 + 0.05, z, 0, rotY, 0);
  }
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const bandMat = orange ? 'mlccCeramic' : 'steelInner';
  pushGeoToBucket(
    buckets,
    bandMat,
    new THREE.BoxGeometry(0.48, 0.08, d * 0.9),
    x - cos * (w * 0.32),
    y + h + 0.07,
    z + sin * (w * 0.32),
    0,
    rotY,
    0
  );
  [-1, 1].forEach((dir) => {
    pushGeoToBucket(
      buckets,
      'solderHasl',
      new THREE.BoxGeometry(0.55, h * 0.65, d * 0.72),
      x + cos * (dir * (w * 0.5 + 0.14)),
      y + h * 0.34,
      z - sin * (dir * (w * 0.5 + 0.14)),
      0,
      rotY,
      0
    );
  });
  if (g && label && !orange) {
    const tex = createLaserDecalTexture({
      width: 192,
      height: 96,
      textHex: 'rgba(184, 192, 204, 0.85)',
      lines: [{ text: label, font: '700 32px monospace' }],
      rotateDeg: 0,
    });
    const plane = new THREE.PlaneGeometry(w * 0.68, d * 0.72);
    plane.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      plane,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.position.set(x + cos * 0.25, y + h + 0.08, z - sin * 0.25);
    m.rotation.y = rotY;
    g.add(m);
  }
}

function addWroomRfModule(buckets, g, { x, y, z, modW, modD, shieldW, shieldD, shieldH = 2.4, decalKey, decalOpts }) {
  const subH = 0.8;
  pushGeoToBucket(buckets, 'pbtBlack', createChamferedBoxGeometry(modW, subH, modD, 0.12), x, y + subH * 0.5 + 0.03, z);

  const topTex = getWroomModuleTopTexture(`wroom_top_${decalKey}`, { modW, modD, shieldW });
  const subTopGeo = new THREE.PlaneGeometry(modW - 0.1, modD - 0.1);
  subTopGeo.rotateX(-Math.PI / 2);
  const subTop = new THREE.Mesh(
    subTopGeo,
    new THREE.MeshStandardMaterial({
      map: topTex,
      roughness: 0.55,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  subTop.position.set(x, y + subH + 0.04, z);
  g.add(subTop);

  const shieldX = x + (modW - shieldW) * 0.5 - 0.65;
  const shieldBaseY = y + subH;
  const can = createChamferedBoxGeometry(shieldW, shieldH, shieldD, 0.24);
  pushGeoToBucket(buckets, 'nickelIhs', can, shieldX, shieldBaseY + shieldH * 0.5, z);

  const step = createChamferedBoxGeometry(shieldW - 1.5, 0.12, shieldD - 1.5, 0.12);
  pushGeoToBucket(buckets, 'nickelIhs', step, shieldX, shieldBaseY + shieldH + 0.02, z);

  for (let i = 0; i < 11; i++) {
    const px = shieldX - shieldW * 0.43 + (i / 10) * (shieldW * 0.88);
    [-1, 1].forEach((sz) => {
      pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.55, 0.14, 0.48), px, y + 0.12, z + sz * (modD * 0.5 - 0.1));
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.62, 0.34, 0.55), px, y + 0.2, z + sz * (modD * 0.5 + 0.08));
    });
  }
  for (let i = 0; i < 9; i++) {
    const pz = -modD * 0.4 + (i / 8) * (modD * 0.8);
    pushGeoToBucket(buckets, 'goldEnig', new THREE.BoxGeometry(0.48, 0.14, 0.55), x + modW * 0.5 - 0.1, y + 0.12, z + pz);
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.55, 0.34, 0.62), x + modW * 0.5 + 0.08, y + 0.2, z + pz);
  }

  if (g && decalOpts) {
    const tex = getEsp32ShieldDecal(`shield_${decalKey}`, decalOpts);
    const plane = new THREE.PlaneGeometry(shieldW * 0.88, shieldD * 0.88);
    plane.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      plane,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        metalness: 0.25,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.position.set(shieldX, shieldBaseY + shieldH + 0.1, z);
    g.add(m);
  }
}

function addRgbWs2812Led(buckets, g, { x, y, z }) {
  const pkg = 2.6;
  pushGeoToBucket(buckets, 'ceramicWhite', createChamferedBoxGeometry(pkg, 0.58, pkg, 0.08), x, y + 0.29, z);
  [-0.75, 0.75].forEach((oz) => {
    [-1, 1].forEach((ox) => {
      pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.45, 0.24, 0.65), x + ox * (pkg * 0.5 + 0.12), y + 0.12, z + oz);
    });
  });
  if (g) {
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.82, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xe6d4a8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.2,
        roughness: 0.18,
        transparent: true,
        opacity: 0.88,
      })
    );
    well.position.set(x, y + 0.58, z);
    g.add(well);
  }
}

function addRedChipAntenna(buckets, g, { x, y, z }) {
  const w = 1.6;
  const h = 1.15;
  const d = 3.8;
  const redCeramicMat = new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.34, metalness: 0.04 });
  const body = new THREE.Mesh(createChamferedBoxGeometry(w, h, d - 0.7, 0.08), redCeramicMat);
  body.position.set(x, y + h * 0.5 + 0.04, z);
  g.add(body);

  [-1, 1].forEach((dir) => {
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(w + 0.1, h + 0.06, 0.55), x, y + h * 0.5 + 0.04, z + dir * (d * 0.5 - 0.12));
  });

  const tex = createLaserDecalTexture({
    width: 128,
    height: 96,
    textHex: 'rgba(248, 250, 252, 0.92)',
    lines: [{ text: 'C3', font: '700 36px monospace' }],
    rotateDeg: -90,
  });
  const plane = new THREE.PlaneGeometry(w * 0.82, d * 0.52);
  plane.rotateX(-Math.PI / 2);
  const labelMesh = new THREE.Mesh(
    plane,
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  labelMesh.position.set(x, y + h + 0.055, z);
  g.add(labelMesh);
}

function buildVariantHardware(cfg, buckets, g, topY, addPort) {
  const { w } = cfg;

  if (cfg.variant === 'esp32') {
    const modW = 25.5;
    const modD = 18.0;
    const modX = -w * 0.5 + modW * 0.5 + 0.35;
    addWroomRfModule(buckets, g, {
      x: modX,
      y: topY,
      z: 0,
      modW,
      modD,
      shieldW: 16.6,
      shieldD: 16.2,
      decalKey: 'devkitv1_wroom32_v2',
      decalOpts: {
        style: 'wroom32',
        title: 'ESP-WROOM-32',
        fccLine: 'FCC ID: 2AC7Z-ESPWROOM32',
      },
    });

    addMlccCap(buckets, 2.0, topY, 6.9, Math.PI / 2, { len: 1.55, wid: 0.85, h: 0.62 });
    addMlccCap(buckets, 3.6, topY, 6.9, Math.PI / 2, { len: 1.55, wid: 0.85, h: 0.62 });
    addSmdLed(buckets, g, 2.8, topY, 4.7, 0, 0xef4444);
    [2.7, 0.9, -0.9, -2.7, -4.5].forEach((rz) => {
      addSmdResistor(buckets, 2.8, topY, rz, 0, { len: 1.45, wid: 0.78, h: 0.44 });
    });
    addSmdLed(buckets, g, 2.8, topY, -6.3, 0, 0x3b82f6);
    addSmdResistor(buckets, 2.0, topY, -8.1, Math.PI / 2, { len: 1.35, wid: 0.72, h: 0.4 });
    addSmdResistor(buckets, 3.6, topY, -8.1, Math.PI / 2, { len: 1.35, wid: 0.72, h: 0.4 });

    addTantalumCap(buckets, g, { x: 7.4, y: topY, z: 5.8, rotY: Math.PI / 2, w: 3.4, h: 1.55, d: 1.85, orange: true });
    addSot23Package(buckets, 7.6, topY, 0.4, 0);
    addSmdResistor(buckets, 7.6, topY, -7.8, 0, { len: 1.4, wid: 0.75, h: 0.42 });

    addAms1117Ldo(buckets, g, { x: 13.0, y: topY, z: 4.8, rotY: Math.PI, label: 'AMS1117', sub: '3.3 H637', scale: 0.96 });
    addQfnPackage(buckets, g, {
      x: 13.0,
      y: topY,
      z: -4.8,
      w: 5.0,
      h: 0.85,
      d: 5.0,
      leadsPerSide: 7,
      leadOut: 0.22,
      rotateDeg: -90,
      lines: [
        { text: 'CP2102', font: '700 24px monospace' },
        { text: 'DCL0CH', font: '600 18px monospace' },
        { text: '1437+', font: '600 18px monospace' },
      ],
    });

    addSmdResistor(buckets, 18.0, topY, 6.8, 0, { len: 1.35, wid: 0.72, h: 0.42 });
    addSmdResistor(buckets, 18.0, topY, 3.8, 0, { len: 1.35, wid: 0.72, h: 0.42 });
    addMlccCap(buckets, 18.0, topY, 0.8, 0, { len: 1.45, wid: 0.8, h: 0.6 });
    addSmdResistor(buckets, 18.0, topY, -3.4, 0, { len: 1.35, wid: 0.72, h: 0.42 });
    addSmdResistor(buckets, 18.0, topY, -6.8, 0, { len: 1.35, wid: 0.72, h: 0.42 });

    addTactileMicroSwitch(buckets, { x: 22.0, y: topY, z: 7.4, scale: 0.94, rotY: 0 });
    addTactileMicroSwitch(buckets, { x: 22.0, y: topY, z: -7.4, scale: 0.94, rotY: 0 });

    const usbX = w * 0.5 - 1.55;
    addHollowMicroUsbX(buckets, { x: usbX, y: topY, z: 0, w: 5.2, h: 2.5, d: 7.3 });
    addPort('micro_usb', 'Micro-USB Power/Serial', 0x60a5fa, [usbX + 2.8, topY + 1.25, 0], [1, 0, 0], {
      kind: 'microusb',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    return;
  }

  if (cfg.variant === 'esp32_wroom32') {
    const modW = 25.5;
    const modD = 18.0;
    const modX = -w * 0.5 + modW * 0.5 + 0.4;
    addWroomRfModule(buckets, g, {
      x: modX,
      y: topY,
      z: 0,
      modW,
      modD,
      shieldW: 16.6,
      shieldD: 16.2,
      decalKey: 'devkitc_wroom32_v2',
      decalOpts: {
        style: 'wroom32',
        title: 'ESP-WROOM-32',
        fccLine: 'FCC ID: 2AC7Z-ESPWROOM32E',
      },
    });

    addTantalumCap(buckets, g, { x: 4.5, y: topY, z: 1.5, rotY: 0, w: 3.4, h: 1.55, d: 2.1, orange: true });
    addAms1117Ldo(buckets, g, { x: 6.2, y: topY, z: -4.8, rotY: 0, label: 'AMS1117', sub: '3.3', scale: 0.94 });
    addMlccCap(buckets, 6.2, topY, 6.4, 0, { len: 1.8, wid: 0.95, h: 0.72 });
    addMlccCap(buckets, 5.2, topY, 4.4, 0, { len: 1.1, wid: 0.6, h: 0.48 });

    addSmdLed(buckets, g, 11.4, topY, 6.6, 0, 0xef4444);
    addSmdLed(buckets, g, 11.4, topY, 4.2, 0, 0x3b82f6);
    addSmdDiode(buckets, 16.4, topY, 6.6, 0, { w: 2.8, h: 1.25, d: 1.7 });
    addMlccCap(buckets, 15.8, topY, 4.0, 0, { len: 1.3, wid: 0.7, h: 0.54 });

    addQfnPackage(buckets, g, {
      x: 13.8,
      y: topY,
      z: 0.0,
      w: 5.0,
      h: 0.85,
      d: 5.0,
      leadsPerSide: 7,
      leadOut: 0.22,
      rotateDeg: -90,
      lines: [
        { text: 'CP2102N', font: '700 24px monospace' },
        { text: 'GQFN28', font: '600 18px monospace' },
      ],
    });

    addSot23Package(buckets, 11.8, topY, -6.0, Math.PI / 2);
    addSot23Package(buckets, 15.8, topY, -6.0, Math.PI / 2);
    addSmdResistor(buckets, 13.8, topY, -3.5, 0, { len: 1.2, wid: 0.65, h: 0.4 });
    addSmdResistor(buckets, 18.8, topY, -3.5, 0, { len: 1.2, wid: 0.65, h: 0.4 });

    addTactileMicroSwitch(buckets, { x: 22.8, y: topY, z: 7.4, scale: 0.92, rotY: 0 });
    addTactileMicroSwitch(buckets, { x: 22.8, y: topY, z: -7.4, scale: 0.92, rotY: 0 });

    const usbX = w * 0.5 - 1.55;
    addHollowMicroUsbX(buckets, { x: usbX, y: topY, z: 0, w: 5.2, h: 2.5, d: 7.3 });
    addPort('micro_usb', 'Micro-USB Power/Serial', 0x60a5fa, [usbX + 2.8, topY + 1.25, 0], [1, 0, 0], {
      kind: 'microusb',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    return;
  }

  if (cfg.variant === 'esp32_c6') {
    const modW = 24.0;
    const modD = 17.2;
    const modX = -w * 0.5 + modW * 0.5;
    addWroomRfModule(buckets, g, {
      x: modX,
      y: topY,
      z: 0,
      modW,
      modD,
      shieldW: 15.8,
      shieldD: 16.0,
      decalKey: 'c6_wroom1_v3',
      decalOpts: {
        style: 'wroom1',
        title: 'ESP32-C6-WROOM-1',
        batchCode: 'MAN4',
        lines: ['FCC ID: 2AC7Z-ESPC6WROOM1', 'IC: 21098-ESPC6WROOM1', 'CMIIT ID: 2022DP2892'],
        seed: 66,
      },
    });

    addSot23Package(buckets, 1.8, topY, 4.4, Math.PI / 2);
    addSmdResistor(buckets, 1.8, topY, 7.2, 0, { len: 1.25, wid: 0.65, h: 0.4 });
    addRgbWs2812Led(buckets, g, { x: 1.8, y: topY, z: 0.0 });
    addMlccCap(buckets, 1.8, topY, -3.6, 0, { len: 1.4, wid: 0.78, h: 0.58 });
    addSmdResistor(buckets, 1.8, topY, -5.8, 0, { len: 1.25, wid: 0.65, h: 0.4 });

    addQfnPackage(buckets, g, {
      x: 7.4,
      y: topY,
      z: 0.2,
      w: 4.2,
      h: 0.82,
      d: 4.2,
      leadsPerSide: 6,
      leadOut: 0.2,
      rotateDeg: -90,
      lines: [
        { text: 'CH343P', font: '700 22px monospace' },
        { text: 'UART', font: '600 18px monospace' },
      ],
    });
    [6.4, 8.2].forEach((rx) => {
      addSmdResistor(buckets, rx, topY, 3.9, Math.PI / 2, { len: 1.2, wid: 0.62, h: 0.38 });
      addSmdResistor(buckets, rx, topY, -3.9, Math.PI / 2, { len: 1.2, wid: 0.62, h: 0.38 });
    });

    addAms1117Ldo(buckets, g, { x: 14.0, y: topY, z: 0.0, rotY: Math.PI / 2, label: '1117', sub: '33 e316', scale: 0.76 });
    addMlccCap(buckets, 14.2, topY, 2.7, 0, { len: 1.35, wid: 0.75, h: 0.58 });
    addSmdResistor(buckets, 14.2, topY, -2.7, 0, { len: 1.25, wid: 0.65, h: 0.4 });

    addTactileMicroSwitch(buckets, { x: 15.2, y: topY, z: 6.2, scale: 0.8, rotY: Math.PI / 2 });
    addTactileMicroSwitch(buckets, { x: 15.2, y: topY, z: -6.2, scale: 0.8, rotY: Math.PI / 2 });

    [-2.0, 0.0, 2.0].forEach((rz) => {
      addSmdResistor(buckets, 17.8, topY, rz, 0, { len: 1.2, wid: 0.62, h: 0.38 });
    });

    const usbX = w * 0.5 - 2.1;
    addRotatedUsbC(buckets, { x: usbX, y: topY, z: 5.2, w: 8.6, h: 3.1, d: 6.2 });
    addRotatedUsbC(buckets, { x: usbX, y: topY, z: -5.2, w: 8.6, h: 3.1, d: 6.2 });

    addPort('usb_uart', 'USB-C (COM / UART)', 0x38bdf8, [usbX + 3.2, topY + 1.55, 5.2], [1, 0, 0], {
      kind: 'usbc',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    addPort('usb_native', 'USB-C (Native USB)', 0x60a5fa, [usbX + 3.2, topY + 1.55, -5.2], [1, 0, 0], {
      kind: 'usbc',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    return;
  }

  if (cfg.variant === 'esp32_s3') {
    const modW = 25.5;
    const modD = 17.4;
    const modX = -w * 0.5 + modW * 0.5;
    addWroomRfModule(buckets, g, {
      x: modX,
      y: topY,
      z: 0,
      modW,
      modD,
      shieldW: 17.0,
      shieldD: 16.2,
      decalKey: 's3_wroom1_v4',
      decalOpts: {
        style: 'wroom1',
        title: 'ESP32-S3-WROOM-1',
        batchCode: 'E1N8',
        lines: ['FCC ID: 2AC7Z-ESPS3WROOM1', 'CMIIT ID: 2022DP2890'],
        seed: 53,
      },
    });

    addSmdResistor(buckets, -6.8, topY, 0.2, Math.PI / 2, { len: 1.35, wid: 0.72, h: 0.42 });
    addSmdResistor(buckets, -6.8, topY, -2.0, Math.PI / 2, { len: 1.35, wid: 0.72, h: 0.42 });
    addAms1117Ldo(buckets, g, { x: -3.0, y: topY, z: -1.4, rotY: 0, label: 'MN4', sub: 'K2AKC', scale: 0.9 });
    [-4.6, -2.0].forEach((mx) => {
      addMlccCap(buckets, mx, topY, 4.0, 0, { len: 1.55, wid: 0.85, h: 0.65 });
      addMlccCap(buckets, mx, topY, 5.8, 0, { len: 1.55, wid: 0.85, h: 0.65 });
    });
    addMlccCap(buckets, -3.0, topY, -6.0, 0, { len: 1.7, wid: 0.9, h: 0.7 });

    addRgbWs2812Led(buckets, g, { x: 5.4, y: topY, z: 4.8 });
    addSot23Package(buckets, 5.2, topY, -0.8, Math.PI / 2);
    addSot23Package(buckets, 5.2, topY, -4.6, Math.PI / 2);
    [2.4, 0.8, -0.8, -2.4, -4.0, -5.6].forEach((rz) => {
      addSmdResistor(buckets, 8.6, topY, rz, 0, { len: 1.25, wid: 0.65, h: 0.4 });
    });

    addQfnPackage(buckets, g, {
      x: 14.4,
      y: topY,
      z: 0.0,
      w: 5.0,
      h: 0.85,
      d: 5.0,
      leadsPerSide: 7,
      leadOut: 0.22,
      rotateDeg: -90,
      lines: [
        { text: 'CP2102N', font: '700 24px monospace' },
        { text: 'GQFN28', font: '600 18px monospace' },
      ],
    });
    addMlccCap(buckets, 12.6, topY, 5.0, Math.PI / 2, { len: 1.45, wid: 0.8, h: 0.6 });
    addSmdResistor(buckets, 14.6, topY, 5.0, Math.PI / 2, { len: 1.3, wid: 0.7, h: 0.4 });
    addSmdResistor(buckets, 14.4, topY, -5.0, Math.PI / 2, { len: 1.3, wid: 0.7, h: 0.4 });

    addTactileMicroSwitch(buckets, { x: 22.8, y: topY, z: 4.8, scale: 0.86, rotY: Math.PI / 2 });
    addTactileMicroSwitch(buckets, { x: 22.8, y: topY, z: -4.8, scale: 0.86, rotY: Math.PI / 2 });
    addSmdResistor(buckets, 22.0, topY, 0.0, 0, { len: 1.2, wid: 0.62, h: 0.38 });
    addMlccCap(buckets, 24.0, topY, 0.0, Math.PI / 2, { len: 1.4, wid: 0.78, h: 0.58 });
    addSmdDiode(buckets, 26.8, topY, 2.0, Math.PI / 2, { w: 2.3, h: 1.0, d: 1.4 });
    addSmdDiode(buckets, 26.8, topY, -2.0, Math.PI / 2, { w: 2.3, h: 1.0, d: 1.4 });

    const usbX = w * 0.5 - 2.1;
    addRotatedUsbC(buckets, { x: usbX, y: topY, z: 5.2, w: 8.6, h: 3.1, d: 6.2 });
    addRotatedUsbC(buckets, { x: usbX, y: topY, z: -5.2, w: 8.6, h: 3.1, d: 6.2 });

    addPort('usb_uart', 'USB-C (UART Bridge)', 0x38bdf8, [usbX + 3.2, topY + 1.55, 5.2], [1, 0, 0], {
      kind: 'usbc',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    addPort('usb_otg', 'USB-C (Native USB)', 0x60a5fa, [usbX + 3.2, topY + 1.55, -5.2], [1, 0, 0], {
      kind: 'usbc',
      sphereRadius: 0.95,
      pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
    });
    return;
  }

  addRedChipAntenna(buckets, g, { x: -w * 0.5 + 1.65, y: topY, z: 0 });
  addCrystalCan(buckets, g, -5.4, topY, 3.6, 0, {
    w: 2.6,
    h: 0.72,
    d: 2.0,
    lines: [{ text: '40.0', font: '700 22px monospace' }],
  });

  addQfnPackage(buckets, g, {
    x: -1.3,
    y: topY,
    z: -0.2,
    w: 5.0,
    h: 0.85,
    d: 5.0,
    rotY: Math.PI / 4,
    leadsPerSide: 8,
    leadOut: 0.22,
    rotateDeg: -90,
    lines: [
      { text: 'ESP32-C3', font: '700 24px monospace' },
      { text: 'FN4', font: '600 20px monospace' },
    ],
  });

  addSot23Package(buckets, 0.8, topY, 4.1, 0);
  addSmdDiode(buckets, 6.2, topY, 4.4, Math.PI / 2, { w: 2.4, h: 1.05, d: 1.45 });
  addMlccCap(buckets, -5.6, topY, -3.4, Math.PI / 2, { len: 1.25, wid: 0.68, h: 0.54 });
  addMlccCap(buckets, 2.2, topY, -3.9, 0, { len: 1.25, wid: 0.68, h: 0.54 });
  addSmdResistor(buckets, -1.6, topY, -4.3, 0, { len: 1.0, wid: 0.54, h: 0.34 });
  addSmdLed(buckets, g, 3.8, topY, 4.4, Math.PI / 2, 0xef4444);
  addSmdLed(buckets, g, 3.8, topY, -4.4, Math.PI / 2, 0x3b82f6);

  addTactileMicroSwitch(buckets, { x: 4.5, y: topY, z: 2.15, scale: 0.7, rotY: 0 });
  addTactileMicroSwitch(buckets, { x: 4.5, y: topY, z: -2.15, scale: 0.7, rotY: 0 });

  const usbX = w * 0.5 - 2.2;
  addRotatedUsbC(buckets, { x: usbX, y: topY, z: 0, w: 8.6, h: 3.05, d: 6.0 });
  addPort('usb_c', 'USB-C Power/Data', 0x60a5fa, [usbX + 3.1, topY + 1.52, 0], [1, 0, 0], {
    kind: 'usbc',
    sphereRadius: 0.95,
    pinMeta: { signal: 'USB_POWER_DATA', voltage: 5.0 },
  });
}

export function buildEsp32FamilyBoard({ cfg, dims, group: g, addPort }) {
  const { w, d } = dims;
  const lift = Math.max(0, dims.pinLift ?? dims.bbMount?.liftY ?? 0);
  const pitch = 2.54;
  const pinLen = 6.2;
  const pcbY = pinLen;
  const pcbH = 1.6;
  const mats = getSharedPartMaterials();
  const buckets = createGeoBucketStore();

  const pcbGeo = buildPcbBodyGeometry(cfg, pcbH);
  const pcbBodyMat = new THREE.MeshStandardMaterial({
    color: cfg.maskHex || '#13151a',
    roughness: 0.5,
    metalness: 0.04,
  });
  const pcbEdgeMat = new THREE.MeshStandardMaterial({
    color: cfg.edgeHex || '#1c1f26',
    roughness: 0.68,
    metalness: 0.04,
  });
  const pcbMesh = new THREE.Mesh(pcbGeo, [pcbBodyMat, pcbEdgeMat]);
  pcbMesh.position.set(0, pcbY, 0);
  g.add(pcbMesh);

  if (Array.isArray(cfg.mountHoles)) {
    cfg.mountHoles.forEach(([hx, hz, hr]) => {
      const barrel = new THREE.CylinderGeometry(hr, hr, pcbH + 0.02, 16, 1, true);
      pushGeoToBucket(buckets, 'goldEnig', barrel, hx, pcbY + pcbH * 0.5, hz);
    });
  }

  if (cfg.castellatedPins) {
    const notchGoldGeo = new THREE.CylinderGeometry(0.45, 0.45, pcbH + 0.01, 10, 1, true, 0, Math.PI);
    for (let i = 0; i < cfg.pinsPerSide; i++) {
      const px = cfg.pinStartX + i * pitch;
      pushGeoToBucket(buckets, 'goldEnig', notchGoldGeo.clone(), px, pcbY + pcbH * 0.5, -d * 0.5, 0, -Math.PI / 2, 0);
      pushGeoToBucket(buckets, 'goldEnig', notchGoldGeo.clone(), px, pcbY + pcbH * 0.5, d * 0.5, 0, Math.PI / 2, 0);
    }
  }

  const pcbMaps = getEsp32PcbMaps(cfg);
  const topFace = new THREE.Mesh(
    buildPcbFaceGeometry(cfg, false),
    new THREE.MeshStandardMaterial({
      map: pcbMaps.top.map,
      normalMap: pcbMaps.top.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: pcbMaps.top.roughnessMap,
      metalnessMap: pcbMaps.top.metalnessMap,
      metalness: 1.0,
      roughness: 1.0,
      alphaTest: 0.5,
    })
  );
  topFace.position.set(0, pcbY + pcbH + 0.014, 0);
  g.add(topFace);

  const botFace = new THREE.Mesh(
    buildPcbFaceGeometry(cfg, true),
    new THREE.MeshStandardMaterial({
      map: pcbMaps.bottom.map,
      normalMap: pcbMaps.bottom.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: pcbMaps.bottom.roughnessMap,
      metalnessMap: pcbMaps.bottom.metalnessMap,
      metalness: 1.0,
      roughness: 1.0,
      alphaTest: 0.5,
    })
  );
  botFace.position.set(0, pcbY - 0.014, 0);
  g.add(botFace);

  const topY = pcbY + pcbH;
  buildVariantHardware(cfg, buckets, g, topY, addPort);

  const count = cfg.pinsPerSide;
  const pinStartX = cfg.pinStartX;
  const rowHalfZ = cfg.rowHalfZ;
  const totalPinH = pinLen + 2.8 + lift;
  const pinCenterY = 8.75 - totalPinH * 0.5;
  const pinGeo = new THREE.BoxGeometry(0.64, totalPinH, 0.64);
  const tipGeo = new THREE.ConeGeometry(0.42, 0.55, 4);

  const coloredPins = isColoredPinsEnabled();
  const matCache = new Map();
  const getMat = (hex) => {
    if (!matCache.has(hex)) matCache.set(hex, createPinMaterial(hex));
    return matCache.get(hex);
  };

  const bbXHalfSpan = (count - 1) * 0.5;
  const bbZHalfSpan = cfg.bbRowHalfZ ?? 4.5;

  [-rowHalfZ, rowHalfZ].forEach((rz, sideIdx) => {
    const pinDefs = sideIdx === 0 ? cfg.topPins : cfg.botPins;
    const prefix = sideIdx === 0 ? 'pin_t_' : 'pin_b_';

    for (let i = 0; i < count; i++) {
      const def = pinDefs[i];
      const px = pinStartX + i * pitch;

      const skirt = createChamferedBoxGeometry(pitch * 0.94, 2.5, 2.54, 0.16);
      pushGeoToBucket(buckets, 'pbtBlack', skirt, px, pcbY - 1.25, rz);

      pushGeoToBucket(buckets, 'solderHasl', new THREE.ConeGeometry(0.56, 0.72, 10), px, topY + 0.36, rz);

      if (!coloredPins) {
        pushGeoToBucket(buckets, 'pinSilver', pinGeo.clone(), px, pinCenterY, rz);
        pushGeoToBucket(buckets, 'pinSilver', tipGeo.clone(), px, topY + 0.9, rz, 0, Math.PI / 4, 0);
      } else {
        const pMat = getMat(def.color);
        const pin = new THREE.Mesh(pinGeo, pMat);
        pin.position.set(px, pinCenterY, rz);
        const tip = new THREE.Mesh(tipGeo, pMat);
        tip.rotation.y = Math.PI / 4;
        tip.position.set(px, topY + 0.9, rz);
        g.add(pin, tip);
      }

      addPort(`${prefix}${i}`, `Pin ${def.label}`, def.color, [px, topY + 0.85, rz], [0, 1, 0], {
        kind: 'dupont',
        noIdleSphere: true,
        hitRadius: 1.05,
        pinMeta: {
          name: def.label,
          signal: def.signal,
          gpio: def.gpio ?? null,
          voltage: def.voltage,
          breadboardOffset: [i - bbXHalfSpan, sideIdx === 0 ? -bbZHalfSpan : bbZHalfSpan],
        },
      });
    }
  });

  flushGeoBuckets(g, buckets, mats);
}