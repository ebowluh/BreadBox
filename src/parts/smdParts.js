import * as THREE from 'three';
import { createChamferedBoxGeometry, pushGeoToBucket } from './helpers.js';
import { createLaserDecalTexture } from './materials/pbrTextures.js';

function createSolderFilletGeometry(width, height, depth) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(depth, 0);
  shape.quadraticCurveTo(depth * 0.38, height * 0.18, 0, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 5,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function addMlccCap(buckets, x, y, z, rotY = 0, opts = {}) {
  const len = opts.len ?? 1.55;
  const wid = opts.wid ?? 0.82;
  const h = opts.h ?? 0.68;
  const termLen = len * 0.2;
  const bodyLen = len - termLen * 1.3;

  const body = createChamferedBoxGeometry(bodyLen, h, wid, Math.min(0.1, h * 0.15));
  pushGeoToBucket(buckets, 'mlccCeramic', body, x, y + h * 0.5, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const dx = len * 0.5 - termLen * 0.45;
  const filletOff = len * 0.5 - 0.02;

  [-1, 1].forEach((dir) => {
    const cap = createChamferedBoxGeometry(termLen, h + 0.04, wid + 0.04, 0.06);
    pushGeoToBucket(
      buckets,
      'solderHasl',
      cap,
      x + cos * (dir * dx),
      y + (h + 0.04) * 0.5,
      z - sin * (dir * dx),
      0,
      rotY,
      0
    );

    const fillet = createSolderFilletGeometry(wid + 0.08, h * 0.55, 0.22);
    const filletRot = rotY + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    pushGeoToBucket(
      buckets,
      'solderHasl',
      fillet,
      x + cos * (dir * filletOff),
      y,
      z - sin * (dir * filletOff),
      0,
      filletRot,
      0
    );
  });
}

export function addSmdResistor(buckets, x, y, z, rotY = 0, opts = {}) {
  const len = opts.len ?? 1.45;
  const wid = opts.wid ?? 0.78;
  const h = opts.h ?? 0.44;
  const termLen = len * 0.22;

  const base = new THREE.BoxGeometry(len - termLen * 1.2, h * 0.65, wid);
  pushGeoToBucket(buckets, 'ceramicWhite', base, x, y + h * 0.325, z, 0, rotY, 0);

  const film = new THREE.BoxGeometry(len - termLen * 1.5, h * 0.38, wid * 0.94);
  pushGeoToBucket(buckets, 'resistorFilm', film, x, y + h * 0.82, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const dx = len * 0.5 - termLen * 0.45;
  [-1, 1].forEach((dir) => {
    const cap = new THREE.BoxGeometry(termLen, h + 0.03, wid + 0.04);
    pushGeoToBucket(
      buckets,
      'solderHasl',
      cap,
      x + cos * (dir * dx),
      y + (h + 0.03) * 0.5,
      z - sin * (dir * dx),
      0,
      rotY,
      0
    );
  });
}

export function addSot23Package(buckets, x, y, z, rotY = 0) {
  const w = 2.8;
  const h = 0.9;
  const d = 1.3;
  const body = createChamferedBoxGeometry(w, h, d, 0.1);
  pushGeoToBucket(buckets, 'icEpoxy', body, x, y + h * 0.5 + 0.04, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const placeLeg = (lx, lz) => {
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    pushGeoToBucket(buckets, 'solderHasl', new THREE.BoxGeometry(0.42, 0.2, 0.56), wx, y + 0.1, wz, 0, rotY, 0);
  };
  placeLeg(-0.92, d * 0.5 + 0.22);
  placeLeg(0.92, d * 0.5 + 0.22);
  placeLeg(0, -(d * 0.5 + 0.22));
}

export function addSmdDiode(buckets, x, y, z, rotY = 0, opts = {}) {
  const w = opts.w ?? 3.6;
  const h = opts.h ?? 1.85;
  const d = opts.d ?? 2.6;

  const body = createChamferedBoxGeometry(w, h, d, 0.16);
  pushGeoToBucket(buckets, 'icEpoxy', body, x, y + h * 0.5 + 0.08, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const bandGeo = new THREE.BoxGeometry(0.45, 0.05, d * 0.84);
  pushGeoToBucket(
    buckets,
    'steelInner',
    bandGeo,
    x - cos * (w * 0.28),
    y + h + 0.1,
    z + sin * (w * 0.28),
    0,
    rotY,
    0
  );

  [-1, 1].forEach((dir) => {
    const lx = x + cos * (dir * (w * 0.5 + 0.2));
    const lz = z - sin * (dir * (w * 0.5 + 0.2));
    const lead = new THREE.BoxGeometry(0.7, 0.24, d * 0.58);
    pushGeoToBucket(buckets, 'solderHasl', lead, lx, y + 0.14, lz, 0, rotY, 0);
  });
}

export function addShieldedInductor(buckets, parentGroup, x, y, z, rotY = 0, opts = {}) {
  const w = opts.w ?? 4.2;
  const h = opts.h ?? 1.85;
  const d = opts.d ?? 4.2;

  const body = createChamferedBoxGeometry(w, h, d, Math.min(0.35, h * 0.22));
  pushGeoToBucket(buckets, 'ferriteCore', body, x, y + h * 0.5 + 0.06, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  [-1, 1].forEach((dir) => {
    const padX = x + cos * (dir * (w * 0.5 + 0.12));
    const padZ = z - sin * (dir * (w * 0.5 + 0.12));
    const term = createChamferedBoxGeometry(0.42, h * 0.55, d * 0.68, 0.05);
    pushGeoToBucket(buckets, 'solderHasl', term, padX, y + h * 0.28, padZ, 0, rotY, 0);
  });

  if (opts.lines && opts.lines.length > 0 && parentGroup) {
    const tex = createLaserDecalTexture({
      width: 192,
      height: 192,
      textHex: 'rgba(176, 184, 196, 0.85)',
      lines: opts.lines,
      rotateDeg: opts.rotateDeg ?? 0,
    });
    const plane = new THREE.PlaneGeometry(w * 0.78, d * 0.78);
    plane.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      plane,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        roughness: 0.75,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    mesh.position.set(x, y + h + 0.075, z);
    mesh.rotation.y = rotY;
    parentGroup.add(mesh);
  }
}

export function addCrystalCan(buckets, parentGroup, x, y, z, rotY = 0, opts = {}) {
  const w = opts.w ?? 3.2;
  const h = opts.h ?? 0.85;
  const d = opts.d ?? 2.5;

  const base = new THREE.BoxGeometry(w, h * 0.38, d);
  pushGeoToBucket(buckets, 'ceramicWhite', base, x, y + h * 0.19, z, 0, rotY, 0);

  const lid = createChamferedBoxGeometry(w * 0.94, h * 0.62, d * 0.92, 0.1);
  pushGeoToBucket(buckets, 'nickelIhs', lid, x, y + h * 0.68, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const px = sx * (w * 0.44);
      const pz = sz * (d * 0.44);
      const wx = x + px * cos + pz * sin;
      const wz = z - px * sin + pz * cos;
      const pad = new THREE.BoxGeometry(0.65, 0.22, 0.65);
      pushGeoToBucket(buckets, 'solderHasl', pad, wx, y + 0.11, wz, 0, rotY, 0);
    });
  });

  if (opts.lines && opts.lines.length > 0 && parentGroup) {
    const tex = createLaserDecalTexture({
      width: 160,
      height: 128,
      textHex: 'rgba(42, 48, 56, 0.88)',
      lines: opts.lines,
    });
    const plane = new THREE.PlaneGeometry(w * 0.82, d * 0.8);
    plane.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      plane,
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        metalness: 0.4,
        roughness: 0.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    m.position.set(x, y + h + 0.015, z);
    m.rotation.y = rotY;
    parentGroup.add(m);
  }
}

export function addQfnPackage(buckets, parentGroup, opts) {
  const {
    x,
    y,
    z,
    w,
    h = 0.9,
    d,
    rotY = 0,
    leadsPerSide = 0,
    leadOut = 0.45,
    qfpGullWing = false,
    lines = [],
    rotateDeg = 0,
    micronLogo = false,
  } = opts;

  const body = createChamferedBoxGeometry(w, h, d, Math.min(0.14, h * 0.22));
  pushGeoToBucket(buckets, 'icEpoxy', body, x, y + h * 0.5 + 0.05, z, 0, rotY, 0);

  if (leadsPerSide > 0) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const addLocalLead = (lx, ly, lz, lw, lh, ld) => {
      const wx = x + lx * cos + lz * sin;
      const wz = z - lx * sin + lz * cos;
      const g = new THREE.BoxGeometry(lw, lh, ld);
      pushGeoToBucket(buckets, 'solderHasl', g, wx, y + ly, wz, 0, rotY, 0);
    };

    const spanX = w * 0.82;
    const spanZ = d * 0.82;
    const pitchX = leadsPerSide > 1 ? spanX / (leadsPerSide - 1) : 0;
    const pitchZ = leadsPerSide > 1 ? spanZ / (leadsPerSide - 1) : 0;
    const leadW = Math.max(0.16, Math.min(0.32, pitchX * 0.46));
    const leadH = qfpGullWing ? 0.28 : 0.18;

    for (let i = 0; i < leadsPerSide; i++) {
      const ox = -spanX * 0.5 + i * pitchX;
      const oz = -spanZ * 0.5 + i * pitchZ;
      [-1, 1].forEach((dir) => {
        addLocalLead(ox, leadH * 0.5, dir * (d * 0.5 + leadOut * 0.38), leadW, leadH, leadOut);
        addLocalLead(dir * (w * 0.5 + leadOut * 0.38), leadH * 0.5, oz, leadOut, leadH, leadW);
      });
    }
  } else {
    const padBase = new THREE.BoxGeometry(w + 0.32, 0.14, d + 0.32);
    pushGeoToBucket(buckets, 'solderHasl', padBase, x, y + 0.07, z, 0, rotY, 0);
  }

  if (parentGroup && (lines.length > 0 || micronLogo)) {
    const tex = createLaserDecalTexture({
      width: 256,
      height: Math.round(256 * (d / w)),
      textHex: 'rgba(176, 184, 196, 0.86)',
      lines,
      rotateDeg,
      pin1Corner: 'tl',
      ejectorCircle: true,
      micronLogo,
    });
    const plane = new THREE.PlaneGeometry(w * 0.88, d * 0.88);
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
    m.position.set(x, y + h + 0.065, z);
    m.rotation.y = rotY;
    parentGroup.add(m);
  }
}

export function addSmdLed(buckets, parentGroup, x, y, z, rotY = 0, colorHex = 0x22c55e) {
  const len = 1.65;
  const wid = 0.95;

  const base = new THREE.BoxGeometry(len, 0.28, wid);
  pushGeoToBucket(buckets, 'ceramicWhite', base, x, y + 0.14, z, 0, rotY, 0);

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  [-1, 1].forEach((dir) => {
    const pad = new THREE.BoxGeometry(0.34, 0.32, wid + 0.04);
    pushGeoToBucket(
      buckets,
      'solderHasl',
      pad,
      x + cos * (dir * (len * 0.5 - 0.12)),
      y + 0.16,
      z - sin * (dir * (len * 0.5 - 0.12)),
      0,
      rotY,
      0
    );
  });

  if (parentGroup) {
    const lens = new THREE.Mesh(
      createChamferedBoxGeometry(len * 0.64, 0.42, wid * 0.76, 0.09),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.35,
        roughness: 0.16,
        metalness: 0.05,
        transparent: true,
        opacity: 0.86,
      })
    );
    lens.position.set(x, y + 0.49, z);
    lens.rotation.y = rotY;
    parentGroup.add(lens);
  }
}