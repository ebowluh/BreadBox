import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';
import { heightCanvasToNormalTexture } from '../materials/pbrTextures.js';

const cachedPcbMaps = new Map();
const cachedWroomTopMaps = new Map();
const cachedShieldDecals = new Map();

function hash2D(x, y, seed = 42) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function getEsp32PcbMaps(cfg) {
  const key = cfg.variant;
  if (cachedPcbMaps.has(key)) return cachedPcbMaps.get(key);

  const maps = {
    top: createEsp32PcbSideMaps(cfg, false),
    bottom: createEsp32PcbSideMaps(cfg, true),
  };
  cachedPcbMaps.set(key, maps);
  return maps;
}

export function getWroomModuleTopTexture(key, { modW, modD, shieldW }) {
  if (cachedWroomTopMaps.has(key)) return cachedWroomTopMaps.get(key);

  const pxPerMm = 32;
  const W = Math.round(modW * pxPerMm);
  const H = Math.round(modD * pxPerMm);
  const mmX = (x) => (x + modW * 0.5) * pxPerMm;
  const mmY = (z) => (z + modD * 0.5) * pxPerMm;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#15171b';
  ctx.fillRect(0, 0, W, H);

  const antW = Math.max(4, modW - shieldW - 1.2);
  ctx.fillStyle = '#111317';
  ctx.fillRect(0, 0, antW * pxPerMm, H);

  ctx.strokeStyle = '#252932';
  ctx.lineWidth = Math.round(0.62 * pxPerMm);
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  const a0 = -modW * 0.5 + 1.1;
  ctx.beginPath();
  ctx.moveTo(mmX(a0 + 4.8), mmY(-6.2));
  ctx.lineTo(mmX(a0 + 1.0), mmY(-6.2));
  ctx.lineTo(mmX(a0 + 1.0), mmY(-3.6));
  ctx.lineTo(mmX(a0 + 4.8), mmY(-3.6));
  ctx.moveTo(mmX(a0 + 4.8), mmY(-1.8));
  ctx.lineTo(mmX(a0 + 1.0), mmY(-1.8));
  ctx.lineTo(mmX(a0 + 1.0), mmY(0.8));
  ctx.lineTo(mmX(a0 + 3.4), mmY(0.8));
  ctx.lineTo(mmX(a0 + 3.4), mmY(3.4));
  ctx.lineTo(mmX(a0 + 1.0), mmY(3.4));
  ctx.lineTo(mmX(a0 + 1.0), mmY(6.2));
  ctx.lineTo(mmX(a0 + 4.6), mmY(6.2));
  ctx.stroke();

  ctx.fillStyle = '#d4ab3d';
  [
    [a0 + antW - 1.1, -3.6],
    [a0 + antW - 1.1, -6.2],
  ].forEach(([vx, vz]) => {
    ctx.beginPath();
    ctx.arc(mmX(vx), mmY(vz), 0.24 * pxPerMm, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  ctx.translate(mmX(a0 + antW - 0.7), mmY(0));
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(232, 236, 240, 0.75)';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = true;
  cachedWroomTopMaps.set(key, tex);
  return tex;
}

function drawEspressifSwirl(ctx, cx, cy, r, lineW = 3.2) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.85, Math.PI * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, -Math.PI * 0.85, Math.PI * 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, -Math.PI * 0.85, Math.PI * 0.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.22, r * 0.22, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function getEsp32ShieldDecal(key, opts = {}) {
  if (cachedShieldDecals.has(key)) return cachedShieldDecals.get(key);

  const width = opts.width ?? 512;
  const height = opts.height ?? 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-Math.PI / 2);

  const ink = 'rgba(42, 38, 34, 0.78)';
  const softInk = 'rgba(42, 38, 34, 0.6)';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;

  const style = opts.style || 'wroom32';

  if (style === 'wroom32') {
    const topY = -height * 0.26;
    ctx.lineWidth = 3.0;
    roundRectPath(ctx, -width * 0.39, topY - 17, 74, 34, 14);
    ctx.stroke();
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Wi Fi', -width * 0.39 + 37, topY + 1);

    ctx.textAlign = 'left';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText(opts.title || 'ESP-WROOM-32', -width * 0.21, topY + 1);

    const midY = -height * 0.04;
    ctx.font = '600 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CE', -width * 0.1, midY + 4);
    drawEspressifSwirl(ctx, width * 0.24, midY, 44, 5.2);

    const regY = height * 0.16;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-width * 0.29, regY, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 18px monospace';
    ctx.fillText('〒', -width * 0.29, regY + 1);

    roundRectPath(ctx, -width * 0.16, regY - 14, 46, 28, 5);
    ctx.stroke();
    ctx.font = '700 20px monospace';
    ctx.fillText('R', -width * 0.16 + 23, regY + 1);
    ctx.textAlign = 'left';
    ctx.font = '700 21px monospace';
    ctx.fillText('205 - 000519', -width * 0.04, regY + 1);

    ctx.textAlign = 'center';
    ctx.font = '700 19px monospace';
    ctx.fillText(opts.fccLine || 'FCC ID: 2AC7Z-ESPWROOM32', 0, height * 0.28);

    ctx.beginPath();
    ctx.arc(-width * 0.34, height * 0.38, 12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    let yCursor = -height * 0.35;
    drawEspressifSwirl(ctx, -width * 0.27, yCursor, 20, 3.0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText('ESPRESSIF', -width * 0.19, yCursor + 1);
    yCursor += 44;

    ctx.textAlign = 'center';
    ctx.font = '700 27px monospace';
    ctx.fillText(opts.title || 'ESP32-C6-WROOM-1', 0, yCursor);
    yCursor += 38;

    ctx.textAlign = 'left';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('CE', -width * 0.36, yCursor);

    ctx.fillStyle = softInk;
    let lineY = yCursor + 40;
    (opts.lines || []).forEach((ln) => {
      ctx.font = '600 15px monospace';
      ctx.fillText(ln, -width * 0.36, lineY);
      lineY += 22;
    });

    const cells = 12;
    const cellPx = 8;
    const dmSize = cells * cellPx;
    const dmX = width * 0.37 - dmSize;
    const dmY = height * 0.35 - dmSize;
    ctx.fillStyle = ink;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const isLBorder = c === 0 || r === cells - 1;
        const isClock = (r === 0 && c % 2 === 0) || (c === cells - 1 && r % 2 === 1);
        const on =
          isLBorder ||
          isClock ||
          (r > 0 && c > 0 && r < cells - 1 && c < cells - 1 && hash2D(c, r, opts.seed || 66) > 0.46);
        if (on) ctx.fillRect(dmX + c * cellPx, dmY + r * cellPx, cellPx - 0.6, cellPx - 0.6);
      }
    }

    if (opts.batchCode) {
      ctx.font = '700 22px monospace';
      ctx.fillText(opts.batchCode, -width * 0.25, height * 0.35);
    }

    ctx.beginPath();
    ctx.arc(-width * 0.34, height * 0.35, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = true;
  cachedShieldDecals.set(key, tex);
  return tex;
}

function createEsp32PcbSideMaps(cfg, isBottom) {
  const { w, d } = cfg;
  const pxPerMm = 36;
  const W = Math.round(w * pxPerMm);
  const H = Math.round(d * pxPerMm);
  const mmX = (x) => (x + w * 0.5) * pxPerMm;
  const mmY = (z) => (z + d * 0.5) * pxPerMm;

  const cCol = document.createElement('canvas');
  cCol.width = W;
  cCol.height = H;
  const ctx = cCol.getContext('2d');

  const cHeight = document.createElement('canvas');
  cHeight.width = W;
  cHeight.height = H;
  const htx = cHeight.getContext('2d');

  const cRough = document.createElement('canvas');
  cRough.width = W;
  cRough.height = H;
  const rtx = cRough.getContext('2d');

  const cMetal = document.createElement('canvas');
  cMetal.width = W;
  cMetal.height = H;
  const mtx = cMetal.getContext('2d');

  const maskHex = cfg.maskHex || '#13151a';
  const pourHex = cfg.pourHex || '#181c23';
  const traceHex = cfg.traceHex || '#27303e';

  ctx.fillStyle = maskHex;
  ctx.fillRect(0, 0, W, H);

  htx.fillStyle = '#5c5c5c';
  htx.fillRect(0, 0, W, H);

  rtx.fillStyle = 'rgb(134,134,134)';
  rtx.fillRect(0, 0, W, H);

  mtx.fillStyle = 'rgb(0,0,0)';
  mtx.fillRect(0, 0, W, H);

  const pcbStartX = cfg.pcbStartX ?? -w * 0.5;
  const pourLeft = pcbStartX + (cfg.rfKeepoutMm ?? 1.4);
  const pourRight = w * 0.5 - 1.4;
  if (pourRight > pourLeft + 2) {
    [ctx, htx, rtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? pourHex : idx === 1 ? '#666666' : 'rgb(118,118,118)';
      roundRectPath(
        c,
        mmX(pourLeft),
        mmY(-d * 0.5 + 2.4),
        (pourRight - pourLeft) * pxPerMm,
        (d - 4.8) * pxPerMm,
        12
      );
      c.fill();
    });
  }

  const drawGoldPad = (xMm, zMm, outerR, drillR = 0, square = false) => {
    const cx = mmX(xMm);
    const cy = mmY(zMm);
    const rOut = outerR * pxPerMm;
    const rIn = drillR * pxPerMm;

    const fillShape = (c, style, r) => {
      c.fillStyle = style;
      c.beginPath();
      if (square) roundRectPath(c, cx - r, cy - r, r * 2, r * 2, 4);
      else c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
    };

    fillShape(ctx, '#d4ab3d', rOut);
    fillShape(htx, '#c2c2c2', rOut);
    fillShape(rtx, 'rgb(84,84,84)', rOut);
    fillShape(mtx, 'rgb(225,225,225)', rOut);

    if (rIn > 0) {
      ctx.fillStyle = '#07080a';
      ctx.beginPath();
      ctx.arc(cx, cy, rIn, 0, Math.PI * 2);
      ctx.fill();

      htx.fillStyle = '#181818';
      htx.beginPath();
      htx.arc(cx, cy, rIn, 0, Math.PI * 2);
      htx.fill();

      mtx.fillStyle = 'rgb(0,0,0)';
      mtx.beginPath();
      mtx.arc(cx, cy, rIn, 0, Math.PI * 2);
      mtx.fill();
    }
  };

  const drawCastellatedEdgePad = (xMm, isBottomRow, isGround) => {
    const cx = mmX(xMm);
    const padW = 1.42 * pxPerMm;
    const padH = 2.4 * pxPerMm;
    const yTop = isBottomRow ? H - padH : 0;
    [ctx, htx, rtx, mtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#d4ab3d' : idx === 1 ? '#c4c4c4' : idx === 2 ? 'rgb(82,82,82)' : 'rgb(228,228,228)';
      roundRectPath(c, cx - padW * 0.5, yTop, padW, padH, isGround ? 3 : 12);
      c.fill();
    });
    drawGoldPad(xMm, isBottomRow ? cfg.rowHalfZ : -cfg.rowHalfZ, 0.8, 0.42, isGround);
  };

  const drawTrace = (pts, widthPx = 2.1, endVia = false) => {
    // Subtle dark mask groove + raised copper trace under mask
    ctx.strokeStyle = '#0f1217';
    ctx.lineWidth = widthPx + 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, pz], i) => {
      if (i === 0) ctx.moveTo(mmX(px), mmY(pz));
      else ctx.lineTo(mmX(px), mmY(pz));
    });
    ctx.stroke();

    [ctx, htx, rtx].forEach((c, idx) => {
      c.strokeStyle = idx === 0 ? traceHex : idx === 1 ? '#929292' : 'rgb(96,96,96)';
      c.lineWidth = widthPx;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach(([px, pz], i) => {
        if (i === 0) c.moveTo(mmX(px), mmY(pz));
        else c.lineTo(mmX(px), mmY(pz));
      });
      c.stroke();
    });

    if (endVia && pts.length > 0) {
      const last = pts[pts.length - 1];
      drawGoldPad(last[0], last[1], 0.25, 0.11);
    }
  };

  // Pin header pads + realistic via-terminated fanout traces (when enabled)
  const pitch = 2.54;
  const count = cfg.pinsPerSide;
  const startX = cfg.pinStartX;
  const rowZ = cfg.rowHalfZ;

  for (let i = 0; i < count; i++) {
    const px = startX + i * pitch;
    const tDef = cfg.topPins[i];
    const bDef = cfg.botPins[i];
    const tGnd = tDef?.signal === 'GND';
    const bGnd = bDef?.signal === 'GND';

    if (cfg.castellatedPins) {
      drawCastellatedEdgePad(px, false, tGnd);
      drawCastellatedEdgePad(px, true, bGnd);
    } else {
      drawGoldPad(px, -rowZ, 0.85, 0.47, tGnd);
      drawGoldPad(px, rowZ, 0.85, 0.47, bGnd);
    }

    // Authentic PCB fanout: route from pin pad to an actual plated via hole (never ends in mid-air!)
    if (cfg.pinViaFanout && !cfg.castellatedPins) {
      const topReach = -rowZ + (i % 2 === 0 ? 2.0 : 2.8);
      const botReach = rowZ - (i % 2 === 0 ? 2.0 : 2.8);
      if (!tGnd) {
        const vx = px + (i < count * 0.5 ? 0.55 : -0.55);
        drawTrace([[px, -rowZ + 0.82], [px, topReach - 0.55], [vx, topReach]], 1.85, true);
      }
      if (!bGnd) {
        const vx = px + (i < count * 0.5 ? 0.55 : -0.55);
        drawTrace([[px, rowZ - 0.82], [px, botReach + 0.55], [vx, botReach]], 1.85, true);
      }
    }
  }

  // Real routed traces connecting components / USB / WROOM / power rails
  if (Array.isArray(cfg.extraTraces)) {
    cfg.extraTraces.forEach((item) => {
      if (Array.isArray(item[0])) drawTrace(item, 2.0, false);
      else drawTrace(item.pts, item.w ?? 2.0, Boolean(item.endVia));
    });
  }

  if (Array.isArray(cfg.vias)) {
    cfg.vias.forEach(([vx, vz]) => drawGoldPad(vx, vz, 0.24, 0.11));
  }

  if (Array.isArray(cfg.mountHoles)) {
    cfg.mountHoles.forEach(([hx, hz, hr]) => {
      drawGoldPad(hx, hz, hr + 0.56, 0);
    });
  }

  const drawSilkText = (txt, xMm, zMm, font, align = 'center', rotDeg = -90, flipY = false) => {
    const drawOn = (c, color) => {
      c.save();
      c.translate(mmX(xMm), mmY(zMm));
      if (flipY) c.scale(1, -1);
      if (rotDeg) c.rotate((rotDeg * Math.PI) / 180);
      c.fillStyle = color;
      c.font = font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(txt, 0, 0);
      c.restore();
    };
    drawOn(ctx, '#f2f5f9');
    drawOn(htx, '#dcdcdc');
    drawOn(rtx, 'rgb(214,214,214)');
    drawOn(mtx, 'rgb(0,0,0)');
  };

  if (!isBottom) {
    const labelZOut = cfg.pinLabelZ ?? (d * 0.5 - 1.15);
    const labelFont = cfg.pinLabelFont || '700 22px monospace';
    const labelRot = cfg.pinLabelRot ?? -90;
    const labelAlignTop = cfg.pinLabelAlignTop ?? 'center';
    const labelAlignBot = cfg.pinLabelAlignBot ?? 'center';

    for (let i = 0; i < count; i++) {
      const px = startX + i * pitch;
      if (cfg.topPins[i]?.label) {
        drawSilkText(cfg.topPins[i].label, px, -labelZOut, labelFont, labelAlignTop, labelRot, false);
      }
      if (cfg.botPins[i]?.label) {
        drawSilkText(cfg.botPins[i].label, px, labelZOut, labelFont, labelAlignBot, labelRot, false);
      }
    }

    if (Array.isArray(cfg.topSilkBoxes)) {
      cfg.topSilkBoxes.forEach(([bx, bz, bw, bd]) => {
        [ctx, htx, rtx].forEach((c, idx) => {
          c.strokeStyle = idx === 0 ? 'rgba(241,244,248,0.68)' : idx === 1 ? '#cccccc' : 'rgb(210,210,210)';
          c.lineWidth = 1.8;
          c.strokeRect(mmX(bx - bw * 0.5), mmY(bz - bd * 0.5), bw * pxPerMm, bd * pxPerMm);
        });
      });
    }

    if (Array.isArray(cfg.topSilk)) {
      cfg.topSilk.forEach((s) => {
        drawSilkText(s.text, s.x, s.z, s.font || '700 26px monospace', s.align || 'center', s.rot ?? -90, false);
      });
    }
  } else {
    const labelZOut = cfg.pinLabelZ ?? (d * 0.5 - 1.2);
    const labelFont = cfg.pinLabelBotFont || cfg.pinLabelFont || '700 22px monospace';
    const botLabelRot = cfg.pinLabelRot === 180 ? 0 : 90;

    for (let i = 0; i < count; i++) {
      const px = startX + i * pitch;
      if (cfg.topPins[i]?.label) {
        drawSilkText(cfg.topPins[i].label, px, -labelZOut, labelFont, 'center', botLabelRot, true);
      }
      if (cfg.botPins[i]?.label) {
        drawSilkText(cfg.botPins[i].label, px, labelZOut, labelFont, 'center', botLabelRot, true);
      }
    }

    if (Array.isArray(cfg.botSilkBadges)) {
      cfg.botSilkBadges.forEach((b) => {
        [ctx, htx, rtx].forEach((c, idx) => {
          c.fillStyle = idx === 0 ? '#eef2f6' : idx === 1 ? '#dcdcdc' : 'rgb(210,210,210)';
          roundRectPath(c, mmX(b.x - b.w * 0.5), mmY(b.z - b.d * 0.5), b.w * pxPerMm, b.d * pxPerMm, 8);
          c.fill();
        });
        const drawBadgeTxt = (c, col) => {
          c.save();
          c.translate(mmX(b.x), mmY(b.z));
          c.scale(1, -1);
          c.rotate(Math.PI / 2);
          c.fillStyle = col;
          c.font = b.font || '700 26px system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(b.text, 0, 0);
          c.restore();
        };
        drawBadgeTxt(ctx, '#13151a');
        drawBadgeTxt(htx, '#d0d0d0');
        drawBadgeTxt(rtx, 'rgb(190,190,190)');
      });
    }

    if (Array.isArray(cfg.botSilk)) {
      cfg.botSilk.forEach((s) => {
        drawSilkText(s.text, s.x, s.z, s.font || '700 32px system-ui, sans-serif', s.align || 'center', s.rot ?? 90, true);
      });
    }
  }

  if (Array.isArray(cfg.mountHoles) && cfg.mountHoles.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    cfg.mountHoles.forEach(([hx, hz, hr]) => {
      ctx.beginPath();
      ctx.arc(mmX(hx), mmY(hz), hr * pxPerMm, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  const markShared = (t) => {
    t.anisotropy = 8;
    t.userData.shared = true;
    return t;
  };

  const map = markShared(new THREE.CanvasTexture(cCol));
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = markShared(new THREE.CanvasTexture(cRough));
  const metalnessMap = markShared(new THREE.CanvasTexture(cMetal));
  const normalMap = heightCanvasToNormalTexture(cHeight, 2.0, { shared: true });

  return { map, normalMap, roughnessMap, metalnessMap };
}