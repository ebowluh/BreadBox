import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';

let cachedKaliTex = null;

export function createKaliScreenTexture() {
  if (cachedKaliTex) return cachedKaliTex;
  const W = 800;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#071b36');
  bg.addColorStop(0.5, '#0f366e');
  bg.addColorStop(1, '#1d5bbf');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.62, H * 0.52, 20, W * 0.62, H * 0.52, 340);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
  glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const drawCube = (cx, cy, s, rot, topCol, leftCol, rightCol) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(-s * 0.62, -s * 0.42, s * 1.32, s * 1.05);

    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.65);
    ctx.lineTo(s * 0.72, -s * 0.2);
    ctx.lineTo(0, s * 0.25);
    ctx.lineTo(-s * 0.72, -s * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = leftCol;
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, -s * 0.2);
    ctx.lineTo(0, s * 0.25);
    ctx.lineTo(0, s * 0.92);
    ctx.lineTo(-s * 0.72, s * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rightCol;
    ctx.beginPath();
    ctx.moveTo(s * 0.72, -s * 0.2);
    ctx.lineTo(0, s * 0.25);
    ctx.lineTo(0, s * 0.92);
    ctx.lineTo(s * 0.72, s * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawCube(140, 390, 95, -0.35, '#3b82f6', '#1e40af', '#172554');
  drawCube(325, 255, 72, -0.5, '#60a5fa', '#2563eb', '#1e3a8a');
  drawCube(390, 420, 92, 0.42, '#7dd3fc', '#0284c7', '#0c4a6e');
  drawCube(580, 235, 195, -0.3, '#60a5fa', '#1d4ed8', '#172554');

  ctx.save();
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;

  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(240, 215);
  ctx.bezierCurveTo(280, 195, 345, 200, 368, 224);
  ctx.bezierCurveTo(388, 244, 372, 275, 346, 270);
  ctx.bezierCurveTo(328, 266, 336, 240, 355, 245);
  ctx.stroke();

  [
    [325, 206, 248, 178],
    [340, 212, 242, 194],
    [352, 218, 254, 212],
    [364, 225, 385, 215],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, y1 - 8, x2, y2);
    ctx.stroke();
  });

  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(368, 245);
  ctx.bezierCurveTo(395, 275, 396, 310, 380, 332);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  roundRectPath(ctx, 412, 222, 134, 68, 5);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KALI', 479, 258);
  ctx.restore();

  ctx.fillStyle = 'rgba(17, 24, 39, 0.94)';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 23, W, 1);

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(14, 12, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(28, 6, 14, 12);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(54, 12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.fillRect(68, 6, 15, 12);
  ctx.strokeRect(68, 6, 15, 12);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(92, 3, 20, 18);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['1', '2', '3', '4'].forEach((n, idx) => {
    ctx.fillStyle = idx === 0 ? '#ffffff' : '#94a3b8';
    ctx.fillText(n, 102 + idx * 18, 12);
  });

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('6:50', W - 36, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(W - 14, 12, 5, 0, Math.PI * 2);
  ctx.fill();

  const mx = 2;
  const my = 25;
  const mw = 236;
  const mh = 304;
  ctx.fillStyle = 'rgba(19, 23, 30, 0.96)';
  roundRectPath(ctx, mx, my, mw, mh, 4);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  roundRectPath(ctx, mx + 6, my + 6, mw - 12, 18, 3);
  ctx.fill();
  ctx.strokeStyle = '#3b82f6';
  ctx.stroke();

  ctx.strokeStyle = '#283140';
  ctx.beginPath();
  ctx.moveTo(mx + 104, my + 28);
  ctx.lineTo(mx + 104, my + mh - 24);
  ctx.stroke();

  const cats = [
    'Favorites',
    'Recently Used',
    'All Applications',
    '01 - Recon',
    '02 - Resource',
    '03 - Initial Access',
    '04 - Execution',
    '05 - Persistence',
    '06 - Priv Esc',
    '07 - Evasion',
    '08 - Credential',
    '09 - Discovery',
    '10 - Lateral',
    '11 - Collection',
  ];
  ctx.textAlign = 'left';
  ctx.font = '500 9px system-ui, sans-serif';
  cats.forEach((c, i) => {
    const cy = my + 36 + i * 17;
    if (i === 0) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.28)';
      ctx.fillRect(mx + 4, cy - 7, 96, 14);
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = '#cbd5e1';
    }
    ctx.fillText(c, mx + 12, cy);
  });

  const apps = [
    { name: 'Terminal Emulator', col: '#1e293b' },
    { name: 'Root Terminal', col: '#dc2626' },
    { name: 'File Manager', col: '#f59e0b' },
    { name: 'Text Editor', col: '#e2e8f0' },
    { name: 'Web Browser', col: '#38bdf8' },
    { name: 'Kali Linux', col: '#2563eb' },
    { name: 'Kali Tools', col: '#0284c7' },
    { name: 'Kali Docs', col: '#0ea5e9' },
    { name: 'Kali Bugs', col: '#ef4444' },
    { name: 'Exploit Database', col: '#64748b' },
  ];
  apps.forEach((a, i) => {
    const ay = my + 36 + i * 19;
    ctx.fillStyle = a.col;
    ctx.fillRect(mx + 110, ay - 5, 10, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(a.name, mx + 125, ay);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.fillText('kali', mx + 18, my + mh - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  cachedKaliTex = tex;
  return tex;
}

export function createLcdBackPcbTexture() {
  const W = 800;
  const H = 520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#074888';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#0d5ea8';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.moveTo(140 + i * 14, 180);
    ctx.lineTo(140 + i * 14, 240);
    ctx.lineTo(250 + i * 8, 280);
    ctx.stroke();
  }

  ctx.fillStyle = '#18181b';
  ctx.fillRect(210, 195, 108, 108);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const p = 218 + i * 7;
    ctx.beginPath();
    ctx.moveTo(p, 188);
    ctx.lineTo(p, 195);
    ctx.moveTo(p, 303);
    ctx.lineTo(p, 310);
    ctx.stroke();
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RTD2660H', 264, 244);
  ctx.font = '500 10px monospace';
  ctx.fillText('LCA52P1', 264, 260);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(430, 210, 175, 22);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(442, 232, 150, 74);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  for (let x = 448; x < 588; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 232);
    ctx.lineTo(x, 304);
    ctx.stroke();
  }

  ctx.fillStyle = '#27272a';
  ctx.fillRect(580, 70, 52, 46);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 13px monospace';
  ctx.fillText('220', 606, 98);

  [
    [255, 360],
    [300, 360],
  ].forEach(([cx, cy]) => {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('5inch LCD Display-B', 375, 372);

  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('800X480 Pixel', 535, 412);
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText('USB Capacitive Touch', 535, 434);
  ctx.fillText('Rev1.1', 535, 452);

  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('CE RoHS', 390, 442);

  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('Display', 38, 42);
  ctx.fillText('Touch', 78, 224);
  ctx.fillText('Touch', 78, 304);
  ctx.fillText('Earphone', 38, 430);

  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  ['Menu', 'Left/Up', 'Right/Down', 'Return', 'Power'].forEach((lbl, idx) => {
    ctx.fillText(lbl, 705, 118 + idx * 66);
  });
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  cachedKaliTex = tex;
  return tex;
}