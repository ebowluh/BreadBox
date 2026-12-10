import * as THREE from 'three';

function hash2D(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function heightCanvasToNormalTexture(heightCanvas, strength = 2.6, options = {}) {
  const srcW = heightCanvas.width;
  const srcH = heightCanvas.height;
  const maxDim = options.maxDim ?? 768;
  let w = srcW;
  let h = srcH;
  let sampleCanvas = heightCanvas;

  if (Math.max(srcW, srcH) > maxDim) {
    const scale = maxDim / Math.max(srcW, srcH);
    w = Math.max(2, Math.round(srcW * scale));
    h = Math.max(2, Math.round(srcH * scale));
    sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    sampleCanvas.getContext('2d').drawImage(heightCanvas, 0, 0, w, h);
  }

  const ctx = sampleCanvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  const inv255 = 1 / 255.0;
  const adjStrength = strength * (w / srcW);

  for (let y = 0; y < h; y++) {
    const ym = (y > 0 ? y - 1 : 0) * w;
    const yc = y * w;
    const yp = (y < h - 1 ? y + 1 : h - 1) * w;

    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;

      const tl = src[(ym + xm) * 4] * inv255;
      const t = src[(ym + x) * 4] * inv255;
      const tr = src[(ym + xp) * 4] * inv255;
      const l = src[(yc + xm) * 4] * inv255;
      const r = src[(yc + xp) * 4] * inv255;
      const bl = src[(yp + xm) * 4] * inv255;
      const b = src[(yp + x) * 4] * inv255;
      const br = src[(yp + xp) * 4] * inv255;

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * adjStrength;
      let ny = -dY * adjStrength;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + 1.0);
      nx *= invLen;
      ny *= invLen;
      const nz = invLen;

      const idx = (yc + x) * 4;
      out[idx] = (nx * 0.5 + 0.5) * 255 + 0.5;
      out[idx + 1] = (ny * 0.5 + 0.5) * 255 + 0.5;
      out[idx + 2] = (nz * 0.5 + 0.5) * 255 + 0.5;
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.flipY = options.flipY !== false;
  tex.anisotropy = options.anisotropy ?? 8;
  tex.wrapS = options.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = options.wrapT ?? THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.userData.shared = Boolean(options.shared);
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedMetalMaps({
  width = 256,
  height = 256,
  baseHex = '#cfd6de',
  roughBase = 74,
  streakStrength = 24,
  repeatX = 1,
  repeatY = 1,
  shared = true,
} = {}) {
  const cCol = document.createElement('canvas');
  cCol.width = width;
  cCol.height = height;
  const ctx = cCol.getContext('2d');

  const cRough = document.createElement('canvas');
  cRough.width = width;
  cRough.height = height;
  const rtx = cRough.getContext('2d');

  const cHeight = document.createElement('canvas');
  cHeight.width = width;
  cHeight.height = height;
  const htx = cHeight.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, width, height);

  rtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
  rtx.fillRect(0, 0, width, height);

  htx.fillStyle = '#808080';
  htx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y++) {
    const n1 = hash2D(y, 17, 91);
    const n2 = hash2D(y * 3, 53, 47);
    const delta = (n1 - 0.5) * streakStrength + (n2 - 0.5) * (streakStrength * 0.5);

    const alpha = Math.min(0.18, Math.abs(delta) / 160);
    ctx.fillStyle = delta >= 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 0.8})`;
    ctx.fillRect(0, y, width, 1);

    const rv = Math.max(26, Math.min(175, Math.round(roughBase - delta * 1.0)));
    rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rtx.fillRect(0, y, width, 1);

    const hv = Math.max(48, Math.min(208, Math.round(128 + delta * 1.1)));
    htx.fillStyle = `rgb(${hv},${hv},${hv})`;
    htx.fillRect(0, y, width, 1);
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  map.userData.shared = shared;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = 8;
  roughnessMap.userData.shared = shared;

  const normalMap = heightCanvasToNormalTexture(cHeight, 0.75, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    shared,
  });
  normalMap.repeat.set(repeatX, repeatY);

  return { map, roughnessMap, normalMap };
}

export function createMicroGranularRoughnessMaps({
  size = 256,
  roughMin = 128,
  roughMax = 168,
  normalStrength = 0.55,
  shared = true,
} = {}) {
  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rtx = cRough.getContext('2d');

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const htx = cHeight.getContext('2d');

  const rImg = rtx.createImageData(size, size);
  const hImg = htx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x, y, 701);
      const rv = Math.round(roughMin + n * (roughMax - roughMin));
      const hv = Math.round(112 + n * 32);
      const idx = (y * size + x) * 4;
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }

  rtx.putImageData(rImg, 0, 0);
  htx.putImageData(hImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;
  roughnessMap.userData.shared = shared;

  const normalMap = heightCanvasToNormalTexture(cHeight, normalStrength, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    shared,
  });

  return { roughnessMap, normalMap };
}

export function createLaserDecalTexture({
  width = 256,
  height = 256,
  textHex = 'rgba(28, 33, 40, 0.85)',
  lines = [],
  rotateDeg = 0,
  pin1Corner = '',
  ejectorCircle = false,
  micronLogo = false,
  shared = false,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, width, height);

  if (ejectorCircle) {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(width * 0.78, height * 0.82, Math.min(width, height) * 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (pin1Corner) {
    const pad = Math.min(width, height) * 0.12;
    const p1x = pin1Corner.includes('r') ? width - pad : pad;
    const p1y = pin1Corner.includes('b') ? height - pad : pad;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(p1x, p1y, Math.min(width, height) * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(width / 2, height / 2);
  if (rotateDeg) ctx.rotate((rotateDeg * Math.PI) / 180);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineCount = lines.length;
  const maxDim = Math.min(width, height);
  const span = lineCount > 1 ? maxDim * (micronLogo ? 0.2 : 0.44) : 0;
  const step = lineCount > 1 ? span / (lineCount - 1) : 0;
  const yShift = micronLogo ? -maxDim * 0.16 : 0;

  lines.forEach((ln, idx) => {
    const text = typeof ln === 'string' ? ln : ln.text;
    const font =
      typeof ln === 'string' ? `600 ${Math.round(maxDim * 0.1)}px monospace` : ln.font;
    const yOff = (idx - (lineCount - 1) / 2) * step + yShift;
    ctx.font = font;
    ctx.fillText(text, 0, yOff);
  });

  if (micronLogo) {
    ctx.strokeStyle = textHex;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, maxDim * 0.2, 30, 14, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('M', 0, maxDim * 0.205);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = shared;
  return tex;
}

export function createIcTopTexture(opts = {}) {
  // Backwards-compatible wrapper rendering opaque IC background + markings when needed
  const {
    width = 256,
    height = 256,
    bgHex = '#1a1c21',
    textHex = '#9ba3af',
    lines = [],
    rotateDeg = 0,
    pin1Corner = 'tl',
    ejectorCircle = true,
    micronLogo = false,
    shared = false,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(hash2D(i, 3, 19) * width);
    const y = Math.floor(hash2D(i, 11, 29) * height);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(x, y, 2, 2);
  }

  const decalTex = createLaserDecalTexture({
    width,
    height,
    textHex,
    lines,
    rotateDeg,
    pin1Corner,
    ejectorCircle,
    micronLogo,
    shared: false,
  });
  ctx.drawImage(decalTex.image, 0, 0);
  decalTex.dispose();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = shared;
  return tex;
}

let cachedSharedMaterials = null;

export function getSharedPartMaterials() {
  if (cachedSharedMaterials) return cachedSharedMaterials;

  const steelMaps = createBrushedMetalMaps({
    baseHex: '#cfd6df',
    roughBase: 70,
    streakStrength: 24,
    shared: true,
  });

  const nickelMaps = createBrushedMetalMaps({
    baseHex: '#d4cdc2',
    roughBase: 88,
    streakStrength: 20,
    shared: true,
  });

  const epoxyMaps = createMicroGranularRoughnessMaps({
    roughMin: 126,
    roughMax: 164,
    normalStrength: 0.55,
    shared: true,
  });

  const markShared = (mat) => {
    mat.userData.shared = true;
    return mat;
  };

  cachedSharedMaterials = {
    steelBrushed: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: steelMaps.map,
        roughnessMap: steelMaps.roughnessMap,
        normalMap: steelMaps.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        metalness: 0.9,
        roughness: 1.0,
      })
    ),
    steelInner: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x9aa3af,
        metalness: 0.85,
        roughness: 0.34,
      })
    ),
    nickelIhs: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: nickelMaps.map,
        roughnessMap: nickelMaps.roughnessMap,
        normalMap: nickelMaps.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        metalness: 0.86,
        roughness: 1.0,
      })
    ),
    pinSilver: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xdde3eb,
        metalness: 0.93,
        roughness: 0.18,
      })
    ),
    goldEnig: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xe6bb46,
        metalness: 0.95,
        roughness: 0.17,
      })
    ),
    solderHasl: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xd9e0e8,
        metalness: 0.92,
        roughness: 0.19,
      })
    ),
    fr4Edge: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x5c6f3e,
        roughness: 0.72,
        metalness: 0.02,
      })
    ),
    pcbBaseGreen: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x094c20,
        roughness: 0.44,
        metalness: 0.04,
      })
    ),
    pbtBlack: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x131519,
        roughness: 0.56,
        metalness: 0.04,
      })
    ),
    darkCavity: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x050608,
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    icEpoxy: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c21,
        roughnessMap: epoxyMaps.roughnessMap,
        normalMap: epoxyMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        metalness: 0.04,
        roughness: 1.0,
      })
    ),
    ferriteCore: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x22252b,
        roughnessMap: epoxyMaps.roughnessMap,
        normalMap: epoxyMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.08,
        roughness: 1.0,
      })
    ),
    mlccCeramic: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xb98d58,
        roughness: 0.36,
        metalness: 0.04,
      })
    ),
    resistorFilm: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x181b20,
        roughness: 0.42,
        metalness: 0.05,
      })
    ),
    ceramicWhite: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xe9e6dd,
        roughness: 0.45,
        metalness: 0.02,
      })
    ),
    fpcCream: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xf1efe8,
        roughness: 0.38,
        metalness: 0.03,
      })
    ),
    fpcLatch: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x1d2026,
        roughness: 0.48,
        metalness: 0.05,
      })
    ),
    usb3Blue: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.36,
        metalness: 0.04,
      })
    ),
    usb2Black: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x17191e,
        roughness: 0.44,
        metalness: 0.04,
      })
    ),
  };

  return cachedSharedMaterials;
}