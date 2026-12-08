import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';
import { heightCanvasToNormalTexture, createLaserDecalTexture } from '../materials/pbrTextures.js';

let cachedPcbTopMaps = null;
let cachedPcbBottomMaps = null;
let cachedSocTopTexture = null;
let cachedRamTopTexture = null;
let cachedRp1TopTexture = null;

function createPi5PcbSideMaps(isBottom) {
  const W = 2048;
  const H = 1350;
  const pxPerMmX = W / 85.0;
  const pxPerMmY = H / 56.0;
  const mmX = (x) => x * pxPerMmX;
  const mmY = (y) => y * pxPerMmY;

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

  ctx.fillStyle = '#0a5e2b';
  ctx.fillRect(0, 0, W, H);

  htx.fillStyle = '#626262';
  htx.fillRect(0, 0, W, H);

  rtx.fillStyle = 'rgb(128,128,128)';
  rtx.fillRect(0, 0, W, H);

  mtx.fillStyle = 'rgb(0,0,0)';
  mtx.fillRect(0, 0, W, H);

  const drawDarkKeepout = (xMm, yMm, wMm, hMm, rPx = 12) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#063d1b' : idx === 1 ? '#505050' : 'rgb(142,142,142)';
      roundRectPath(c, x0, y0, pw, ph, rPx);
      c.fill();
    });
  };

  // Proant corner antenna keepout & right-edge connector keepouts
  drawDarkKeepout(1.2, 6.8, 7.2, 9.6, 12);
  drawDarkKeepout(69.2, 2.0, 14.8, 52.0, 14);

  const drawPourIsland = (xMm, yMm, wMm, hMm, rPx = 28) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#0d7034' : idx === 1 ? '#6e6e6e' : 'rgb(112,112,112)';
      roundRectPath(c, x0, y0, pw, ph, rPx);
      c.fill();
    });
  };

  drawPourIsland(21.0, 10.5, 42.5, 29.5, 34);
  drawPourIsland(6.0, 34.0, 14.8, 15.8, 20);

  const drawGoldPad = (xMm, yMm, outerR, drillR = 0) => {
    const cx = mmX(xMm);
    const cy = mmY(yMm);
    const rOut = outerR * pxPerMmX;
    const rIn = drillR * pxPerMmX;

    ctx.fillStyle = '#cfa338';
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
    ctx.fill();

    htx.fillStyle = '#c0c0c0';
    ctx.beginPath();
    htx.beginPath();
    htx.arc(cx, cy, rOut, 0, Math.PI * 2);
    htx.fill();

    rtx.fillStyle = 'rgb(92,92,92)';
    rtx.beginPath();
    rtx.arc(cx, cy, rOut, 0, Math.PI * 2);
    rtx.fill();

    mtx.fillStyle = 'rgb(225,225,225)';
    mtx.beginPath();
    mtx.arc(cx, cy, rOut, 0, Math.PI * 2);
    mtx.fill();

    if (rIn > 0) {
      ctx.fillStyle = '#041209';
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

  const drawConnectedTrace = (pts, widthPx = 2.0, { startVia = false, endVia = false } = {}) => {
    ctx.strokeStyle = '#074820';
    ctx.lineWidth = widthPx + 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(mmX(x), mmY(y));
      else ctx.lineTo(mmX(x), mmY(y));
    });
    ctx.stroke();

    [ctx, htx, rtx].forEach((c, idx) => {
      c.strokeStyle = idx === 0 ? '#189e4b' : idx === 1 ? '#9e9e9e' : 'rgb(88,88,88)';
      c.lineWidth = widthPx;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach(([x, y], i) => {
        if (i === 0) c.moveTo(mmX(x), mmY(y));
        else ctx.lineTo(mmX(x), mmY(y));
      });
      c.stroke();
    });

    if (startVia) drawGoldPad(pts[0][0], pts[0][1], 0.22, 0.1);
    if (endVia) drawGoldPad(pts[pts.length - 1][0], pts[pts.length - 1][1], 0.22, 0.1);
  };

  const drawSmdPadPair = (xMm, yMm, rotRad, spanMm = 1.1, padW = 0.55, padH = 0.85) => {
    const cos = Math.cos(rotRad);
    const sin = Math.sin(rotRad);
    [-1, 1].forEach((dir) => {
      const px = xMm + cos * (dir * spanMm * 0.5);
      const py = yMm - sin * (dir * spanMm * 0.5);
      [ctx, htx, rtx, mtx].forEach((c, idx) => {
        c.save();
        c.translate(mmX(px), mmY(py));
        c.rotate(-rotRad);
        c.fillStyle = idx === 0 ? '#c8d0d8' : idx === 1 ? '#c4c4c4' : idx === 2 ? 'rgb(64,64,64)' : 'rgb(220,220,220)';
        c.fillRect(-mmX(padW * 0.5), -mmY(padH * 0.5), mmX(padW), mmY(padH));
        c.restore();
      });
    });
  };

  if (!isBottom) {
    // 1. GPIO Header (J8) -> RP1 & via array (clears Raspberry Pi 5 & HAT+ silkscreen)
    for (let i = 0; i < 14; i++) {
      const gx = 19.8 + i * 2.54;
      const gy = i % 2 === 0 ? 4.8 : 2.2;
      const vx = 40.5 + i * 1.15;
      const vy = 14.5 + (i % 2) * 1.2;
      drawConnectedTrace(
        [[gx, gy], [gx, 6.8], [vx, 12.6], [vx, vy]],
        1.75,
        { endVia: true }
      );
    }

    // 2. PCIe 2.0 x1 FFC (left edge) -> BCM2712 SoC left edge (routed below Berry logo)
    for (let i = 0; i < 10; i++) {
      const sy = 19.6 + i * 1.35;
      const ey = 25.0 + i * 1.1;
      drawConnectedTrace(
        [[5.2, sy], [9.0, sy], [11.5, sy + 5.0], [18.5, ey], [23.2, ey]],
        1.8
      );
    }

    // 3. LPDDR4X RAM (horizontal above SoC) <-> BCM2712 SoC vertical bus
    for (let i = 0; i < 18; i++) {
      const x = 26.2 + i * 0.72;
      const jog = i % 2 === 0 ? 0.35 : -0.35;
      drawConnectedTrace(
        [[x, 22.4], [x + jog, 23.2], [x - jog * 0.4, 23.6], [x, 24.4]],
        1.85
      );
    }

    // 4. BCM2712 SoC -> HDMI0 & HDMI1 non-crossing lanes (routed cleanly around HDMI logo)
    for (let i = 0; i < 6; i++) {
      const sx = 23.8 + i * 0.6;
      const ex = 23.8 + i * 0.86;
      drawConnectedTrace(
        [[sx, 39.4], [sx, 45.2], [ex, 48.0], [ex, 51.8]],
        1.8
      );
    }
    for (let i = 0; i < 6; i++) {
      const sx = 34.4 + i * 0.6;
      const ex = 37.2 + i * 0.86;
      drawConnectedTrace(
        [[sx, 39.4], [sx, 45.2], [ex, 48.0], [ex, 51.8]],
        1.8
      );
    }

    // 5. BCM2712 SoC -> Dual CAM/DISP 1 & 0 MIPI lanes
    for (let i = 0; i < 8; i++) {
      const sx = 38.4;
      const sy = 27.6 + i * 1.45;
      const dropX = 41.2 + i * 0.42;
      drawConnectedTrace(
        [[sx, sy], [dropX, sy], [dropX, 39.4 + i * 1.75], [45.0, 39.4 + i * 1.75]],
        1.75
      );
    }
    for (let i = 0; i < 8; i++) {
      const sy = 25.0 + i * 0.85;
      const dropX = 48.2 + i * 0.25;
      drawConnectedTrace([[48.2, sy], [dropX, 38.6 + i * 1.85], [50.2, 38.6 + i * 1.85]], 1.7);
    }

    // 6. BCM2712 -> RP1 Southbridge x4 PCIe bus
    for (let i = 0; i < 10; i++) {
      const sy = 24.8 + i * 0.72;
      const ey = 18.0 + i * 0.85;
      drawConnectedTrace([[38.8, sy], [42.0, sy - 3.0], [44.2, ey], [48.2, ey]], 1.8);
    }

    // 7. RP1 -> Top-right USB 2.0 & Middle-right USB 3.0 differential pairs
    for (let i = 0; i < 6; i++) {
      const sy = 17.5 + i * 0.9;
      const ey = 6.2 + i * 1.3;
      drawConnectedTrace([[59.4, sy], [65.2, sy - 5.5], [69.8, ey]], 1.8);
    }
    for (let i = 0; i < 8; i++) {
      const sy = 21.8 + i * 0.78;
      const ey = 23.0 + i * 1.15;
      drawConnectedTrace([[59.4, sy], [65.5, sy + 1.0], [69.8, ey]], 1.8);
    }

    // 8. RP1 -> 45-deg BCM54213PE GbE PHY -> Bottom-right RJ45 Ethernet
    for (let i = 0; i < 6; i++) {
      const sx = 54.0 + i * 0.85;
      drawConnectedTrace([[sx, 27.4], [sx + 2.2, 29.8]], 1.75);
    }
    for (let i = 0; i < 8; i++) {
      const sy = 32.0 + i * 0.85;
      const ey = 41.2 + i * 1.05;
      drawConnectedTrace([[62.2, sy], [65.2, sy + 4.5], [66.8, ey]], 1.8, { endVia: true });
    }

    // 9. USB-C Power In -> Renesas DA9091 PMIC -> 4-phase inductors -> BCM2712 power plane
    drawConnectedTrace([[11.2, 51.8], [11.2, 48.2], [11.8, 45.5]], 3.2);
    [8.4, 11.6, 14.8, 18.0].forEach((ix) => {
      drawConnectedTrace([[11.8, 39.3], [ix, 37.8], [ix, 36.2]], 2.6);
      drawConnectedTrace([[ix, 34.4], [ix + 2.0, 32.4], [23.2, 32.4]], 2.4, { endVia: true });
    });

    // 10. Proant 2.4/5 GHz corner PCB antenna copper meander
    [ctx, htx, rtx, mtx].forEach((c, idx) => {
      c.strokeStyle =
        idx === 0 ? '#cfa338' : idx === 1 ? '#b8b8b8' : idx === 2 ? 'rgb(76,76,76)' : 'rgb(230,230,230)';
      c.lineWidth = 4.2;
      c.lineCap = 'square';
      c.lineJoin = 'miter';
      c.beginPath();
      c.moveTo(mmX(2.4), mmY(11.6));
      c.lineTo(mmX(6.8), mmY(11.6));
      c.lineTo(mmX(6.8), mmY(9.0));
      c.lineTo(mmX(8.4), mmY(9.0));
      c.stroke();
    });

    const topCaps = [
      [26.5, 11.8, 0], [29.5, 11.8, 0], [32.5, 11.8, 0], [35.5, 11.8, 0],
      [40.4, 24.8, Math.PI / 2], [40.4, 28.0, Math.PI / 2], [40.4, 31.2, Math.PI / 2], [40.4, 34.4, Math.PI / 2],
      [49.8, 15.2, 0], [52.6, 15.2, 0], [55.4, 15.2, 0], [58.2, 15.2, 0],
      [6.4, 39.2, Math.PI / 2], [6.4, 44.8, Math.PI / 2], [16.4, 40.6, 0], [16.4, 43.8, 0],
      [21.6, 50.8, Math.PI / 2], [32.8, 49.0, Math.PI / 2], [54.6, 40.5, Math.PI / 2], [54.6, 44.0, Math.PI / 2],
    ];
    topCaps.forEach(([cx, cz, rot]) => drawSmdPadPair(cx, cz, rot, 1.35, 0.55, 0.95));

    const topRes = [
      [6.4, 48.2, 0], [16.4, 47.4, Math.PI / 2],
      [54.2, 33.4, 0], [54.2, 35.4, 0], [64.2, 19.6, 0],
    ];
    topRes.forEach(([rx, rz, rot]) => drawSmdPadPair(rx, rz, rot, 1.25, 0.5, 0.85));
  } else {
    // Realistic underside trace bundles + test pad groups
    for (let i = 0; i < 12; i++) {
      const x = 23.0 + i * 1.7;
      drawConnectedTrace([[x, 16.0], [x, 26.5], [x + 1.2, 31.0], [x + 1.2, 37.5]], 1.85, {
        startVia: true,
        endVia: true,
      });
    }
    for (let i = 0; i < 10; i++) {
      const y = 19.0 + i * 1.6;
      drawConnectedTrace([[49.0, y], [61.5, y], [64.0, y + 1.4]], 1.85, {
        startVia: true,
        endVia: true,
      });
    }
  }

  const vias = [
    [9.2, 33.4], [12.0, 33.4], [19.8, 36.2], [22.4, 41.2], [26.8, 41.2],
    [35.5, 41.2], [38.2, 11.8], [43.5, 22.8], [48.2, 13.8], [52.5, 13.8],
    [55.8, 14.0], [62.5, 22.6], [64.5, 28.4], [8.5, 48.5], [53.5, 48.5],
    [61.8, 37.2], [64.2, 37.2], [21.5, 22.8], [39.8, 22.8],
    [47.2, 27.6], [47.2, 32.0], [64.2, 10.2], [64.0, 26.0],
  ];
  vias.forEach(([vx, vy]) => drawGoldPad(vx, vy, 0.22, 0.1));

  if (isBottom) {
    [
      [14.2, 11.5], [16.8, 11.5], [19.4, 11.5], [24.2, 48.5], [27.5, 48.5],
      [35.8, 48.5], [40.2, 48.5], [53.2, 48.5], [62.0, 14.5], [64.5, 14.5],
      [71.5, 10.0], [74.5, 10.0], [71.5, 13.5], [74.5, 13.5],
      [71.5, 26.0], [74.5, 26.0], [71.5, 29.5], [74.5, 29.5],
    ].forEach(([tx, ty]) => drawGoldPad(tx, ty, 0.65, 0));
  }

  const drawSilkText = (txt, xMm, yMm, font, align = 'left', rotDeg = 0) => {
    const drawOn = (c, color) => {
      c.save();
      c.translate(mmX(xMm), mmY(yMm));
      if (rotDeg) c.rotate((rotDeg * Math.PI) / 180);
      c.fillStyle = color;
      c.font = font;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(txt, 0, 0);
      c.restore();
    };
    drawOn(ctx, '#f2f5f3');
    drawOn(htx, '#dcdcdc');
    drawOn(rtx, 'rgb(218,218,218)');
    drawOn(mtx, 'rgb(0,0,0)');
  };

  const drawSilkRect = (xMm, yMm, wMm, hMm, lw = 2.0) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.strokeStyle = idx === 0 ? 'rgba(242,245,243,0.78)' : idx === 1 ? '#cccccc' : 'rgb(210,210,210)';
      c.lineWidth = lw;
      c.strokeRect(x0, y0, pw, ph);
    });
  };

  if (!isBottom) {
    // Large crisp white Raspberry Pi berry logo below RF Shield Can
    const drawLogoOn = (c, color) => {
      c.save();
      c.translate(mmX(13.8), mmY(25.2));
      c.strokeStyle = color;
      c.lineWidth = 5.4;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const s = 1.24;
      c.scale(s, s);
      [
        [0, 17, 9.5], [-18, 8, 8.5], [18, 8, 8.5],
        [-20, -8, 8.5], [0, -5, 9.5], [20, -8, 8.5],
        [-9, -23, 8], [9, -23, 8], [0, 32, 8],
      ].forEach(([bx, by, br]) => {
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.stroke();
      });
      c.beginPath();
      c.ellipse(-13, -36, 12.5, 6.5, -0.45, 0, Math.PI * 2);
      c.ellipse(13, -36, 12.5, 6.5, 0.45, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    };
    drawLogoOn(ctx, '#f2f5f3');
    drawLogoOn(htx, '#dcdcdc');
    drawLogoOn(rtx, 'rgb(218,218,218)');
    drawLogoOn(mtx, 'rgb(0,0,0)');

    // Silk outlines around PMIC & RP1
    drawSilkRect(8.5, 39.1, 6.6, 6.6);
    drawSilkRect(48.0, 16.0, 11.6, 11.6);

    // Top Header Region: Raspberry Pi [5] + Made in the UK + HAT+ GPIO INTERFACE + MEMORY
    drawSilkText('Raspberry Pi', 30.8, 9.2, '700 32px system-ui, sans-serif', 'center');
    drawSilkRect(37.4, 7.6, 3.0, 3.1, 2.2);
    drawSilkText('5', 38.9, 9.2, '800 28px system-ui, sans-serif', 'center');
    drawSilkText('Made in the UK', 22.0, 13.5, '600 17px monospace', 'center', -90);

    drawSilkRect(41.4, 9.6, 15.2, 2.5, 1.8);
    drawSilkText('HAT+ GPIO INTERFACE', 49.0, 10.9, '700 14px monospace', 'center');

    // MEMORY 8G / 4G / 2G / 1G selector silkscreen box
    drawSilkRect(41.4, 13.8, 5.4, 8.6, 1.6);
    drawSilkText('MEMORY', 42.3, 18.1, '700 12px monospace', 'center', -90);
    ['8G', '4G', '2G', '1G'].forEach((cap, idx) => {
      const cy = 15.0 + idx * 2.05;
      drawSilkText(cap, 46.2, cy, '700 12px monospace', 'right');
      drawGoldPad(43.8, cy, 0.25, 0);
    });

    // Right edge silkscreen
    drawSilkText('USB2', 74.5, 1.8, '700 16px monospace', 'center');
    drawSilkText('J11', 68.5, 1.8, '700 13px monospace', 'center');
    drawSilkText('(c) Raspberry Pi 2022', 74.2, 18.0, '600 15px monospace', 'center');
    drawSilkText('USB3', 74.5, 36.2, '700 16px monospace', 'center');
    drawSilkText('J12', 68.5, 36.2, '700 13px monospace', 'center');
    drawSilkText('ETHERNET', 74.5, 54.6, '700 16px monospace', 'center');
    drawSilkText('J10', 68.5, 54.6, '700 13px monospace', 'center');

    drawSilkText('FAN', 63.8, 9.4, '700 13px monospace', 'center', -90);
    drawSilkText('PoE+', 58.2, 40.4, '700 15px monospace', 'center');
    drawSilkText('J14', 54.6, 44.4, '700 13px monospace', 'right');

    drawSilkText('PCIe', 7.3, 25.8, '700 18px monospace', 'center', -90);
    drawSilkText('PSW', 5.8, 37.4, '700 13px monospace', 'left');
    drawSilkText('STAT', 5.8, 48.2, '700 13px monospace', 'left');

    drawSilkText('CAM/DISP 1', 43.6, 43.6, '700 13px monospace', 'center', -90);
    drawSilkText('CAM/DISP 0', 48.9, 43.6, '700 13px monospace', 'center', -90);

    // Bottom edge silkscreen
    drawSilkText('J1', 7.2, 49.0, '700 13px monospace');
    drawSilkText('BAT', 18.4, 48.8, '700 14px monospace', 'center');
    drawSilkText('J5', 21.0, 51.0, '700 12px monospace');
    drawSilkText('HDMI0', 25.6, 48.8, '700 14px monospace', 'center');
    drawSilkText('UART', 32.8, 48.8, '700 14px monospace', 'center');
    drawSilkText('HDMI1', 39.8, 48.8, '700 14px monospace', 'center');
    drawSilkText('HDMI', 32.4, 43.2, '800 34px system-ui, sans-serif', 'center');
  } else {
    // Underside Pi 5 regulatory & test markings (authentic bottom layout)
    drawSilkText('FCC ID: 2ABCB-RPI5B', 35.0, 32.5, '600 17px monospace', 'center');
    drawSilkText('IC: 20953-RPI5B', 35.0, 35.0, '600 17px monospace', 'center');
    drawSilkText('KCC: R-C-P2R-RPI5B', 35.0, 37.5, '600 16px monospace', 'center');
    drawSilkText('FC', 31.5, 43.0, '800 32px system-ui, sans-serif', 'center');
    drawSilkText('CE', 31.5, 48.2, '800 32px system-ui, sans-serif', 'center');
    drawSilkText('UK', 37.5, 42.6, '800 24px system-ui, sans-serif', 'center');
    drawSilkText('CA', 37.5, 45.6, '800 24px system-ui, sans-serif', 'center');
    drawSilkText('SD CARD', 15.8, 28.0, '700 16px monospace', 'center', -90);
    drawSilkText('Uses Technology Licensed From Abracon', 10.5, 11.5, '600 13px monospace', 'center', -90);
  }

  // 4x M2.5 mounting pads
  [
    [3.5, 3.5],
    [61.5, 3.5],
    [3.5, 52.5],
    [61.5, 52.5],
  ].forEach(([mx, my]) => {
    const cx = mmX(mx);
    const cy = mmY(my);
    const rClear = 3.25 * pxPerMmX;

    ctx.fillStyle = '#063d1b';
    ctx.beginPath();
    ctx.arc(cx, cy, rClear, 0, Math.PI * 2);
    ctx.fill();

    drawGoldPad(mx, my, 2.95, 0);
  });

  // 2x Active Cooler push-pin mounting pads (authentic Pi 5 positions)
  [
    [60.6, 9.8],
    [16.4, 31.2],
  ].forEach(([hx, hy]) => {
    drawGoldPad(hx, hy, 1.95, 0);
  });

  // Alpha-punch all drilled holes (M2.5 + Active Cooler holes)
  const punchHoles = [
    [3.5, 3.5, 1.38],
    [61.5, 3.5, 1.38],
    [3.5, 52.5, 1.38],
    [61.5, 52.5, 1.38],
    [60.6, 9.8, 1.25],
    [16.4, 31.2, 1.25],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  punchHoles.forEach(([hx, hy, hr]) => {
    ctx.beginPath();
    ctx.arc(mmX(hx), mmY(hy), hr * pxPerMmX, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  const markShared = (t) => {
    t.anisotropy = 8;
    t.userData.shared = true;
    return t;
  };

  const map = markShared(new THREE.CanvasTexture(cCol));
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = markShared(new THREE.CanvasTexture(cRough));
  const metalnessMap = markShared(new THREE.CanvasTexture(cMetal));
  const normalMap = heightCanvasToNormalTexture(cHeight, 2.4, { shared: true });

  return { map, normalMap, roughnessMap, metalnessMap };
}

export function getPi5PcbMaps() {
  if (!cachedPcbTopMaps) cachedPcbTopMaps = createPi5PcbSideMaps(false);
  if (!cachedPcbBottomMaps) cachedPcbBottomMaps = createPi5PcbSideMaps(true);
  return { top: cachedPcbTopMaps, bottom: cachedPcbBottomMaps };
}

export function getPi5SocTopTexture() {
  if (cachedSocTopTexture) return cachedSocTopTexture;
  cachedSocTopTexture = createLaserDecalTexture({
    width: 320,
    height: 320,
    textHex: 'rgba(46, 44, 40, 0.85)',
    rotateDeg: 0,
    pin1Corner: 'tl',
    ejectorCircle: false,
    lines: [
      { text: 'BROADCOM®', font: '700 22px system-ui, sans-serif' },
      { text: '2712ZPKFSB06C1T', font: '600 18px monospace' },
      { text: 'TN2320  P31', font: '600 18px monospace' },
      { text: 'N818-06  T3', font: '600 18px monospace' },
    ],
    shared: true,
  });
  return cachedSocTopTexture;
}

export function getPi5RamTopTexture() {
  if (cachedRamTopTexture) return cachedRamTopTexture;
  cachedRamTopTexture = createLaserDecalTexture({
    width: 350,
    height: 256,
    textHex: 'rgba(176, 184, 196, 0.88)',
    rotateDeg: 0,
    micronLogo: true,
    pin1Corner: 'bl',
    ejectorCircle: true,
    lines: [
      { text: '3IC77', font: '700 30px monospace' },
      { text: 'D8CJW', font: '700 28px monospace' },
    ],
    shared: true,
  });
  return cachedRamTopTexture;
}

export function getPi5Rp1TopTexture() {
  if (cachedRp1TopTexture) return cachedRp1TopTexture;
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(W * 0.14, H * 0.14, 6, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal orientation matching real RP1 chip on Pi 5
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);

  ctx.strokeStyle = 'rgba(186, 194, 204, 0.88)';
  ctx.lineWidth = 3.2;
  const s = 0.72;
  ctx.save();
  ctx.translate(0, -30);
  ctx.scale(s, s);
  [
    [0, 15, 8], [-15, 7, 7.5], [15, 7, 7.5],
    [-17, -7, 7.5], [0, -4, 8], [17, -7, 7.5],
    [-8, -20, 7], [8, -20, 7], [0, 28, 7],
  ].forEach(([bx, by, br]) => {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.ellipse(-11, -32, 11, 5.5, -0.45, 0, Math.PI * 2);
  ctx.ellipse(11, -32, 11, 5.5, 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(186, 194, 204, 0.9)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('RP1-C0   22/44', 0, 26);
  ctx.font = '600 18px monospace';
  ctx.fillText('P0RR72.00', 0, 56);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = true;
  cachedRp1TopTexture = tex;
  return tex;
}