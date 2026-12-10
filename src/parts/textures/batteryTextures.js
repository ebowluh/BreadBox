import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';

let cachedSolarTop = null;
let cachedBackWireless = null;
let cachedOrangeGrip = null;
let cachedUsbFlap = null;

export function createSolarTopTextures() {
  if (cachedSolarTop) return cachedSolarTop;
  const W = 1024;
  const H = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#0e1116';
  ctx.fillRect(0, 0, W, H);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#252a33';
  ctx.lineWidth = 10;
  roundRectPath(ctx, 16, 16, W - 32, H - 32, 24);
  ctx.stroke();

  const ledColors = ['#ef4444', '#38bdf8', '#38bdf8', '#38bdf8', '#38bdf8'];
  ledColors.forEach((col, i) => {
    const ly = 132 + i * 60;
    ctx.fillStyle = '#090b0e';
    roundRectPath(ctx, W - 70, ly - 10, 14, 28, 4);
    ctx.fill();

    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.fillStyle = col;
    roundRectPath(ctx, W - 68, ly - 8, 10, 24, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  const panX = 36;
  const panY = 38;
  const panW = W - 148;
  const panH = H - 76;

  ctx.fillStyle = '#131a26';
  roundRectPath(ctx, panX, panY, panW, panH, 8);
  ctx.fill();

  const cols = 22;
  const rows = 2;
  const cellW = (panW - 14) / cols;
  const cellH = (panH - 18) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = panX + 7 + c * cellW;
      const cy = panY + 7 + r * (cellH + 4);
      const cw = cellW - 4;
      const ch = cellH - 2;

      const cellGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      cellGrad.addColorStop(0, '#182130');
      cellGrad.addColorStop(0.5, '#1f2b3d');
      cellGrad.addColorStop(1, '#121925');
      ctx.fillStyle = cellGrad;
      ctx.fillRect(cx, cy, cw, ch);

      ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
      for (let fy = cy + 6; fy < cy + ch - 4; fy += 8) {
        ctx.fillRect(cx + 2, fy, cw - 4, 1.3);
      }
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.fillRect(cx + cw * 0.48, cy, 2.4, ch);

      btx.fillStyle = '#6c6c6c';
      btx.fillRect(cx, cy, cw, ch);
    }
  }

  const sheen = ctx.createLinearGradient(0, 0, W * 0.75, H);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(0.48, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sheen;
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 22);
  ctx.fill();

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  colorTex.userData.shared = true;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;
  bumpTex.userData.shared = true;

  cachedSolarTop = { colorTex, bumpTex };
  return cachedSolarTop;
}

export function createBackWirelessTextures() {
  if (cachedBackWireless) return cachedBackWireless;
  const W = 1024;
  const H = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, W, H);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#101216';
  ctx.lineWidth = 8;
  roundRectPath(ctx, 14, 14, W - 28, H - 28, 20);
  ctx.stroke();

  const qiX = W * 0.34;
  const qiY = H * 0.5;
  const qiR = 165;

  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(qiX, qiY, qiR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#101216';
  ctx.beginPath();
  ctx.arc(qiX, qiY, qiR - 22, 0, Math.PI * 2);
  ctx.fill();

  btx.strokeStyle = '#c8c8c8';
  btx.lineWidth = 22;
  btx.beginPath();
  btx.arc(qiX, qiY, qiR - 11, 0, Math.PI * 2);
  btx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Model: BZ-717   Capacity: 49800mAh', qiX, qiY - 108);
  ctx.fillText('Input: DC 5V/3A (MAX)   Output: DC 5V/3A (MAX)', qiX, qiY - 88);
  ctx.fillText('Wireless Output: 5W   Solar: 5V/244mA', qiX, qiY + 90);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('FC  CE  RoHS   MADE IN CHINA', qiX, qiY + 112);

  ctx.strokeStyle = '#e2e8f0';
  ctx.fillStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(qiX, qiY, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(qiX, qiY, 5, 0, Math.PI * 2);
  ctx.fill();
  [-1, 1].forEach((side) => {
    [13, 22].forEach((rad) => {
      ctx.beginPath();
      ctx.arc(qiX, qiY, rad, side > 0 ? -0.65 : Math.PI - 0.65, side > 0 ? 0.65 : Math.PI + 0.65);
      ctx.stroke();
    });
  });

  const cables = [
    { y: 108, tip: 'usb', col: '#eab308' },
    { y: 202, tip: 'lightning', col: '#cbd5e1' },
    { y: 298, tip: 'micro', col: '#cbd5e1' },
    { y: 394, tip: 'usbc', col: '#cbd5e1' },
  ];

  cables.forEach((cb) => {
    ctx.fillStyle = '#0c0e12';
    roundRectPath(ctx, W - 405, cb.y - 24, 340, 48, 8);
    ctx.fill();
    btx.fillStyle = '#303030';
    roundRectPath(btx, W - 405, cb.y - 24, 340, 48, 8);
    btx.fill();

    ctx.fillStyle = '#252932';
    ctx.fillRect(W - 265, cb.y - 12, 265, 24);
    btx.fillStyle = '#c4c4c4';
    btx.fillRect(W - 265, cb.y - 12, 265, 24);

    ctx.fillStyle = '#2d323d';
    roundRectPath(ctx, W - 335, cb.y - 18, 72, 36, 5);
    ctx.fill();

    ctx.fillStyle = cb.col;
    if (cb.tip === 'usb') {
      ctx.fillRect(W - 385, cb.y - 16, 48, 32);
      ctx.fillStyle = '#181a1f';
      for (let s = -10; s <= 10; s += 10) {
        ctx.fillRect(W - 376, cb.y + s - 2, 30, 4);
      }
    } else {
      roundRectPath(ctx, W - 378, cb.y - 11, 42, 22, 4);
      ctx.fill();
    }
  });

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  colorTex.userData.shared = true;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;
  bumpTex.userData.shared = true;

  cachedBackWireless = { colorTex, bumpTex };
  return cachedBackWireless;
}

export function createOrangeGripBumpTexture() {
  if (cachedOrangeGrip) return cachedOrangeGrip;
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8e8e8';
  for (let x = 8; x < W - 4; x += 12) {
    for (let y = 8; y < H - 4; y += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData.shared = true;
  cachedOrangeGrip = tex;
  return tex;
}

export function createUsbFlapTextures() {
  if (cachedUsbFlap) return cachedUsbFlap;
  const W = 512;
  const H = 160;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#1e2127';
  ctx.fillRect(0, 0, W, H);
  btx.fillStyle = '#a0a0a0';
  btx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#111317';
  ctx.lineWidth = 6;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 16);
  ctx.stroke();

  ctx.fillStyle = '#0e1014';
  ctx.font = '800 66px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('USB', W * 0.5, H * 0.52);

  btx.fillStyle = '#383838';
  btx.font = '800 66px system-ui, sans-serif';
  btx.textAlign = 'center';
  btx.textBaseline = 'middle';
  btx.fillText('USB', W * 0.5, H * 0.52);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.userData.shared = true;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.userData.shared = true;
  cachedUsbFlap = { colorTex, bumpTex };
  return cachedUsbFlap;
}