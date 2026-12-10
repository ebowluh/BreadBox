import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';

let cachedRiiTextures = null;

export function createRiiK06Textures() {
  if (cachedRiiTextures) return cachedRiiTextures;
  const W = 1024;
  const H = 400;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#25282e';
  ctx.fillRect(0, 0, W, H);

  btx.fillStyle = '#a0a0a0';
  btx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#121417';
  roundRectPath(ctx, 84, 20, 610, 360, 10);
  ctx.fill();

  btx.fillStyle = '#303030';
  roundRectPath(btx, 84, 20, 610, 360, 10);
  btx.fill();

  for (let i = 0; i < 4; i++) {
    const ly = 32 + i * 16;
    ctx.fillStyle = '#101216';
    roundRectPath(ctx, 56, ly, 16, 7, 3);
    ctx.fill();
    ctx.fillStyle = i === 1 ? '#38bdf8' : '#475569';
    roundRectPath(ctx, 58, ly + 1.5, 12, 4, 2);
    ctx.fill();
  }

  const rows = [
    {
      y: 26,
      h: 46,
      keys: [
        { w: 54, label: 'Esc', sub: '' },
        { w: 54, label: '☀', sub: '' },
        { w: 54, label: '🔇', sub: '' },
        { w: 54, label: '🔉', sub: '' },
        { w: 54, label: '🔊', sub: '' },
        { w: 54, label: '⏮', sub: '' },
        { w: 54, label: '⏯', sub: '' },
        { w: 54, label: '⏭', sub: '' },
        { w: 54, label: '🔆', sub: '' },
        { w: 100, label: 'BACK ⌫', sub: 'Del', small: true },
      ],
    },
    {
      y: 80,
      h: 54,
      keys: [
        { w: 48, label: '~', sub: 'F1' },
        { w: 48, label: '1', sub: 'F2' },
        { w: 48, label: '2', sub: 'F3' },
        { w: 48, label: '3', sub: 'F4' },
        { w: 48, label: '4', sub: 'F5' },
        { w: 48, label: '5', sub: 'F6' },
        { w: 48, label: '6', sub: 'F7' },
        { w: 48, label: '7', sub: 'F8' },
        { w: 48, label: '8', sub: 'F9' },
        { w: 48, label: '9', sub: 'F10' },
        { w: 48, label: '0', sub: 'F11' },
        { w: 54, label: '{ [', sub: 'F12' },
      ],
    },
    {
      y: 138,
      h: 56,
      keys: [
        { w: 66, label: 'Tab', sub: 'BT', small: true },
        { w: 46, label: 'Q' },
        { w: 46, label: 'W' },
        { w: 46, label: 'E' },
        { w: 46, label: 'R' },
        { w: 46, label: 'T' },
        { w: 46, label: 'Y' },
        { w: 46, label: 'U' },
        { w: 46, label: 'I' },
        { w: 46, label: 'O' },
        { w: 46, label: 'P' },
        { w: 60, label: '} ]', small: true },
      ],
    },
    {
      y: 198,
      h: 56,
      keys: [
        { w: 72, label: 'Caps', sub: '2.4G', small: true },
        { w: 46, label: 'A' },
        { w: 46, label: 'S' },
        { w: 46, label: 'D' },
        { w: 46, label: 'F' },
        { w: 46, label: 'G' },
        { w: 46, label: 'H' },
        { w: 46, label: 'J' },
        { w: 46, label: 'K' },
        { w: 46, label: 'L' },
        { w: 48, label: '; :' },
        { w: 52, label: ", '" },
      ],
    },
    {
      y: 258,
      h: 56,
      keys: [
        { w: 80, label: 'Shift', sub: 'Pair', small: true },
        { w: 46, label: 'Z' },
        { w: 46, label: 'X' },
        { w: 46, label: 'C' },
        { w: 46, label: 'V' },
        { w: 46, label: 'B' },
        { w: 46, label: 'N' },
        { w: 46, label: 'M' },
        { w: 48, label: ', <' },
        { w: 48, label: '. >' },
        { w: 94, label: '↵ Enter', sub: 'C+A+D', small: true },
      ],
    },
    {
      y: 318,
      h: 56,
      keys: [
        { w: 72, label: 'Fn', blueLabel: true },
        { w: 52, label: 'Ctrl', small: true },
        { w: 52, label: 'Alt', small: true },
        { w: 48, label: '- _' },
        { w: 48, label: '= +' },
        { w: 126, label: '', isSpace: true },
        { w: 52, label: 'Win', small: true },
        { w: 48, label: '? /' },
        { w: 54, label: '| \\', sub: 'DPI' },
      ],
    },
  ];

  rows.forEach((row) => {
    const gap = 3;
    const totalW = row.keys.reduce((s, k) => s + k.w, 0) + gap * (row.keys.length - 1);
    const scaleX = 598 / totalW;
    let x = 90;

    row.keys.forEach((k) => {
      const kw = k.w * scaleX;
      ctx.fillStyle = '#2d3138';
      roundRectPath(ctx, x, row.y, kw, row.h, 5);
      ctx.fill();

      ctx.strokeStyle = '#3f4550';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      btx.fillStyle = '#ffffff';
      roundRectPath(btx, x + 1, row.y + 1, kw - 2, row.h - 2, 5);
      btx.fill();

      if (k.isSpace) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, x + kw * 0.2, row.y + row.h * 0.34, kw * 0.6, row.h * 0.32, 3);
        ctx.stroke();
      } else if (k.label) {
        ctx.fillStyle = k.blueLabel ? '#38bdf8' : '#e2e8f0';
        ctx.font = k.small
          ? '600 13px system-ui, sans-serif'
          : '600 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(k.label, x + kw * 0.48, row.y + row.h * (k.sub ? 0.4 : 0.52));
      }

      if (k.sub) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(k.sub, x + kw - 5, row.y + row.h - 4);
      }

      x += kw + gap * scaleX;
    });
  });

  const tpX = 720;
  const tpY = 36;
  const tpW = 264;
  const tpH = 224;

  ctx.fillStyle = '#14171c';
  roundRectPath(ctx, tpX - 6, tpY - 6, tpW + 12, tpH + 12, 16);
  ctx.fill();

  ctx.fillStyle = '#3c4047';
  roundRectPath(ctx, tpX, tpY, tpW, tpH, 12);
  ctx.fill();

  btx.fillStyle = '#555555';
  roundRectPath(btx, tpX, tpY, tpW, tpH, 12);
  btx.fill();

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 15; i++) {
    const ty = tpY + 24 + i * 12.5;
    const distFromMid = Math.abs(i - 7);
    const tickHalfW = 2 + distFromMid * 2.1;
    ctx.beginPath();
    ctx.moveTo(tpX + tpW * 0.5 - tickHalfW, ty);
    ctx.lineTo(tpX + tpW * 0.5 + tickHalfW, ty);
    ctx.stroke();
  }

  ctx.fillStyle = '#3b82f6';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('Rii®', tpX + tpW - 14, tpY + 12);

  const btnY = 278;
  const btnH = 88;

  ctx.fillStyle = '#111317';
  roundRectPath(ctx, 720, btnY, 54, btnH, 14);
  ctx.fill();
  ctx.fillStyle = '#262a31';
  roundRectPath(ctx, 724, btnY + 4, 46, btnH - 8, 11);
  ctx.fill();
  btx.fillStyle = '#e0e0e0';
  roundRectPath(btx, 724, btnY + 4, 46, btnH - 8, 11);
  btx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(745, btnY + 26, 4, 14);
  ctx.fillRect(745, btnY + 44, 4, 4);
  ctx.fillRect(745, btnY + 52, 4, 4);

  const dpX = 796;
  const dpW = 112;
  ctx.fillStyle = '#111317';
  roundRectPath(ctx, dpX, btnY - 2, dpW, btnH + 4, 24);
  ctx.fill();
  ctx.fillStyle = '#2b2f37';
  roundRectPath(ctx, dpX + 4, btnY + 2, dpW - 8, btnH - 4, 20);
  ctx.fill();
  btx.fillStyle = '#f0f0f0';
  roundRectPath(btx, dpX + 4, btnY + 2, dpW - 8, btnH - 4, 20);
  btx.fill();

  ctx.fillStyle = '#1c2026';
  ctx.beginPath();
  ctx.arc(dpX + dpW * 0.5, btnY + btnH * 0.5, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Pu', dpX + dpW * 0.5, btnY + btnH * 0.5 - 8);
  ctx.fillText('Pd', dpX + dpW * 0.5, btnY + btnH * 0.5 + 8);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('▲', dpX + dpW * 0.5, btnY + 13);
  ctx.fillText('▼', dpX + dpW * 0.5, btnY + btnH - 12);
  ctx.fillText('◀', dpX + 16, btnY + btnH * 0.5);
  ctx.fillText('▶', dpX + dpW - 16, btnY + btnH * 0.5);

  ctx.fillStyle = '#111317';
  roundRectPath(ctx, 930, btnY, 54, btnH, 14);
  ctx.fill();
  ctx.fillStyle = '#262a31';
  roundRectPath(ctx, 934, btnY + 4, 46, btnH - 8, 11);
  ctx.fill();
  btx.fillStyle = '#e0e0e0';
  roundRectPath(btx, 934, btnY + 4, 46, btnH - 8, 11);
  btx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(955, btnY + 26, 4, 14);
  ctx.fillRect(955, btnY + 44, 4, 4);
  ctx.fillRect(955, btnY + 52, 4, 4);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  colorTex.userData.shared = true;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;
  bumpTex.userData.shared = true;

  cachedRiiTextures = { colorTex, bumpTex };
  return cachedRiiTextures;
}