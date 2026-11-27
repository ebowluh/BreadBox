import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';

export function createPi4PcbTextures() {
  const W = 2048;
  const H = 1350;
  const pxPerMmX = W / 85.0;
  const pxPerMmY = H / 56.0;
  const mmX = (x) => x * pxPerMmX;
  const mmY = (y) => y * pxPerMmY;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#17823b';
  ctx.fillRect(0, 0, W, H);

  btx.fillStyle = '#606060';
  btx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#1b9444';
  roundRectPath(ctx, mmX(6), mmY(6), mmX(73), mmY(44), 18);
  ctx.fill();

  const drawTrace = (pts, width = 3.2) => {
    [ctx, btx].forEach((c, idx) => {
      c.strokeStyle = idx === 0 ? '#27ad54' : '#969696';
      c.lineWidth = width;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach(([x, y], i) => {
        if (i === 0) c.moveTo(mmX(x), mmY(y));
        else c.lineTo(mmX(x), mmY(y));
      });
      c.stroke();
    });
  };

  for (let i = 0; i < 14; i++) {
    const y = 22.5 + i * 0.95;
    drawTrace([[36.5, y], [39.5, y + (i % 2 === 0 ? 0.6 : -0.6)], [41.5, y + (i % 2 === 0 ? 0.6 : -0.6)]], 2.4);
  }
  for (let i = 0; i < 8; i++) {
    const y = 32.0 + i * 0.8;
    drawTrace([[46.0, y], [51.0, y + 2.5], [54.5, y + 2.5]], 2.2);
  }
  for (let i = 0; i < 18; i++) {
    const x = 10 + i * 2.54;
    drawTrace([[x, 6.2], [x, 10.5], [x + 1.2, 13.0]], 2.2);
  }
  for (let i = 0; i < 10; i++) {
    const x = 23 + i * 1.4;
    drawTrace([[x, 33.0], [x, 42.0], [x + 0.8, 48.0]], 2.0);
  }

  const vias = [
    [9.2, 42.2], [11.5, 45.0], [15.5, 36.5], [19.8, 37.2], [22.4, 34.8], [26.8, 35.5],
    [31.5, 35.2], [35.5, 35.5], [40.2, 16.5], [43.5, 14.2], [48.2, 16.0], [52.5, 14.5],
    [55.8, 32.0], [59.8, 42.5], [63.5, 32.5], [66.2, 17.5], [8.5, 11.5], [8.5, 48.5],
    [50.5, 44.5], [57.2, 46.2], [62.5, 44.5], [67.0, 26.5], [67.0, 44.0],
  ];
  vias.forEach(([vx, vy]) => {
    ctx.fillStyle = '#e5b93b';
    ctx.beginPath();
    ctx.arc(mmX(vx), mmY(vy), 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c1f12';
    ctx.beginPath();
    ctx.arc(mmX(vx), mmY(vy), 2.5, 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = '#d8d8d8';
    btx.beginPath();
    btx.arc(mmX(vx), mmY(vy), 6.0, 0, Math.PI * 2);
    btx.fill();
  });

  ctx.save();
  ctx.translate(mmX(16.2), mmY(24.8));
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.6;
  [
    [0, 20, 11], [-21, 10, 10], [21, 10, 10],
    [-23, -10, 10], [0, -6, 11], [23, -10, 10],
    [-11, -28, 9.5], [11, -28, 9.5], [0, 38, 9.5],
  ].forEach(([bx, by, br]) => {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.ellipse(-15, -43, 15, 7.5, -0.45, 0, Math.PI * 2);
  ctx.ellipse(15, -43, 15, 7.5, 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const silkText = (txt, xMm, yMm, font, align = 'left') => {
    [ctx, btx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#f8fafc' : '#c4c4c4';
      c.font = font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(txt, mmX(xMm), mmY(yMm));
    });
  };

  silkText('Raspberry Pi 4 Model B', 42.5, 10.6, '700 34px system-ui, sans-serif');
  silkText('© Raspberry Pi 2018', 42.5, 13.8, '600 26px system-ui, sans-serif');

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(mmX(32.5), mmY(7.0), mmX(4.8), mmY(2.2));
  silkText('GPIO', 34.9, 8.1, '700 18px monospace', 'center');

  silkText('DISPLAY', 7.4, 17.5, '700 20px monospace');
  silkText('RUN', 8.8, 22.8, '700 15px monospace');
  silkText('GLOBAL_EN', 11.8, 24.4, '700 14px monospace');
  silkText('J2', 12.2, 27.6, '700 15px monospace');
  silkText('CAMERA', 41.2, 35.8, '700 20px monospace');
  silkText('POWER IN', 6.5, 53.7, '700 18px monospace');
  silkText('HDMI0', 22.6, 53.7, '700 17px monospace');
  silkText('HDMI1', 36.2, 53.7, '700 17px monospace');
  silkText('HDMI', 28.8, 46.2, '800 32px system-ui, sans-serif');
  silkText('USB2', 71.2, 54.0, '700 18px monospace');
  silkText('USB3', 69.5, 35.2, '700 18px monospace');
  silkText('ACT', 2.0, 35.5, '700 14px monospace');
  silkText('PWR', 2.0, 38.0, '700 14px monospace');

  silkText('FCC ID: 2ABCB-RPI4B', 23.6, 38.4, '600 19px monospace');
  silkText('IC: 20953-RPI4B', 23.6, 40.7, '600 19px monospace');
  silkText('Made in The UK', 30.8, 43.3, '600 19px monospace');
  silkText('FC', 23.5, 43.5, '800 36px system-ui, sans-serif');
  silkText('CE', 40.8, 43.5, '800 36px system-ui, sans-serif');

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(mmX(3.2), mmY(11.4));
  ctx.lineTo(mmX(7.5), mmY(11.4));
  ctx.lineTo(mmX(7.5), mmY(8.6));
  ctx.lineTo(mmX(10.2), mmY(8.6));
  ctx.stroke();

  [
    [3.5, 3.5],
    [61.5, 3.5],
    [3.5, 52.5],
    [61.5, 52.5],
  ].forEach(([mx, my]) => {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(mmX(mx), mmY(my), mmX(2.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d12';
    ctx.beginPath();
    ctx.arc(mmX(mx), mmY(my), mmX(1.38), 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = '#f0f0f0';
    btx.beginPath();
    btx.arc(mmX(mx), mmY(my), mmX(2.9), 0, Math.PI * 2);
    btx.fill();
    btx.fillStyle = '#000000';
    btx.beginPath();
    btx.arc(mmX(mx), mmY(my), mmX(1.38), 0, Math.PI * 2);
    btx.fill();
  });

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;

  return { colorTex, bumpTex };
}

export function createSocTopTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#e2e8f0');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1, '#b8c2cf');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 3) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }

  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('BROADCOM', S / 2, S * 0.34);
  ctx.font = '600 15px monospace';
  ctx.fillText('BCM2711ZPKFBG', S / 2, S * 0.48);
  ctx.fillText('TE2127  P10', S / 2, S * 0.6);
  ctx.fillText('284305-03 N3 W', S / 2, S * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRamTopTexture() {
  const W = 256;
  const H = 340;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 28px monospace';
  ctx.fillText('9FD27', W / 2, H * 0.38);
  ctx.fillText('D9WHV', W / 2, H * 0.54);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.72, 26, 14, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}