import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';
import { heightCanvasToNormalTexture, createLaserDecalTexture } from '../materials/pbrTextures.js';

let cachedPcbTopMaps = null;
let cachedPcbBottomMaps = null;
let cachedSocTopTexture = null;
let cachedRamTopTexture = null;

function createPi4PcbSideMaps(isBottom) {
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

  drawDarkKeepout(1.2, 6.8, 7.6, 8.8, 12);
  drawDarkKeepout(66.0, 2.0, 18.0, 52.0, 14);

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

  drawPourIsland(19.0, 8.2, 43.0, 29.0, 34);
  drawPourIsland(6.0, 36.0, 16.0, 15.0, 20);

  const drawGoldPad = (xMm, yMm, outerR, drillR = 0) => {
    const cx = mmX(xMm);
    const cy = mmY(yMm);
    const rOut = outerR * pxPerMmX;
    const rIn = drillR * pxPerMmX;

    ctx.fillStyle = '#dfba4c';
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
    ctx.fill();

    htx.fillStyle = '#c8c8c8';
    htx.beginPath();
    htx.arc(cx, cy, rOut, 0, Math.PI * 2);
    htx.fill();

    rtx.fillStyle = 'rgb(44,44,44)';
    rtx.beginPath();
    rtx.arc(cx, cy, rOut, 0, Math.PI * 2);
    rtx.fill();

    mtx.fillStyle = 'rgb(240,240,240)';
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

  const drawConnectedTrace = (pts, widthPx = 2.2, { startVia = false, endVia = false } = {}) => {
    ctx.strokeStyle = '#074820';
    ctx.lineWidth = widthPx + 2.2;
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
        c.fillStyle = idx === 0 ? '#c8d0d8' : idx === 1 ? '#c4c4c4' : idx === 2 ? 'rgb(50,50,50)' : 'rgb(220,220,220)';
        c.fillRect(-mmX(padW * 0.5), -mmY(padH * 0.5), mmX(padW), mmY(padH));
        c.restore();
      });
    });
  };

  if (!isBottom) {
    // 1. GPIO Header (J8) -> connected via array
    for (let i = 0; i < 16; i++) {
      const gx = 10.6 + i * 2.54;
      const gy = i % 2 === 0 ? 4.8 : 2.2;
      const vx = 18.0 + i * 1.9;
      const vy = i % 2 === 0 ? 15.8 : 14.4;
      const midY = 7.6 + (i % 3) * 0.8;
      drawConnectedTrace(
        [[gx, gy], [gx, midY], [vx, midY + 2.4], [vx, vy]],
        1.9,
        { endVia: true }
      );
    }

    // 2. Display DSI (J4) -> SoC left edge
    for (let i = 0; i < 12; i++) {
      const sy = 19.2 + i * 1.25;
      const ey = 21.0 + i * 0.92;
      drawConnectedTrace(
        [[5.4, sy], [11.0, sy], [13.2, ey], [22.0, ey]],
        1.85
      );
    }

    // 3. SoC (BCM2711) <-> LPDDR4 RAM serpentine length-matched bus
    for (let i = 0; i < 18; i++) {
      const y = 19.6 + i * 0.72;
      const jog = i % 2 === 0 ? 0.55 : -0.55;
      drawConnectedTrace(
        [[36.0, y], [37.2, y + jog], [38.0, y - jog * 0.4], [39.6, y]],
        1.95
      );
    }

    // 4. SoC -> HDMI0 (J6) & HDMI1 (J13) non-crossing lanes (strictly ordered left-to-right!)
    for (let i = 0; i < 6; i++) {
      const sx = 22.8 + i * 0.88;
      const ex = 23.8 + i * 0.86;
      drawConnectedTrace(
        [[sx, 33.4], [sx, 40.5], [ex, 44.5], [ex, 51.8]],
        1.85
      );
    }
    for (let i = 0; i < 6; i++) {
      const sx = 28.8 + i * 0.88;
      const ex = 37.2 + i * 0.86;
      const kneeY = 39.2 - i * 0.45;
      drawConnectedTrace(
        [[sx, 33.4], [sx, kneeY], [ex, kneeY + 6.5], [ex, 51.8]],
        1.85
      );
    }

    // 5. SoC -> Camera (J3) CSI differential lanes (strictly clear of HDMI1!)
    for (let i = 0; i < 8; i++) {
      const sx = 34.4 + i * 0.35;
      const ty = 37.5 + i * 2.15;
      const dropX = 41.2 + (7 - i) * 0.38;
      drawConnectedTrace(
        [[sx, 33.4], [sx, 34.8], [dropX, 34.8 + (dropX - sx) * 0.55], [dropX, ty], [44.2, ty]],
        1.8
      );
    }

    // 6. RAM -> VL805 PCIe & BCM54213PE RGMII traces
    for (let i = 0; i < 8; i++) {
      const y = 19.2 + i * 0.9;
      drawConnectedTrace([[49.6, y], [51.8, y + 0.8], [53.6, y + 0.8]], 1.85);
    }
    for (let i = 0; i < 8; i++) {
      const y = 29.8 + i * 0.95;
      drawConnectedTrace([[49.6, y], [51.8, y + 1.6], [53.4, y + 1.6]], 1.85);
    }

    // 7. BCM54213PE -> RJ45 Ethernet magnetic pins
    for (let i = 0; i < 8; i++) {
      const sy = 18.2 + i * 0.72;
      const ey = 10.5 + i * 1.1;
      drawConnectedTrace([[59.2, sy], [63.5, sy - 2.0], [67.0, ey]], 1.85, { endVia: true });
    }

    // 8. VL805 -> USB3 & USB2 differential pairs
    for (let i = 0; i < 8; i++) {
      const sy = 30.8 + i * 0.82;
      const ey = 25.5 + i * 1.25;
      drawConnectedTrace([[61.8, sy], [66.0, sy - 1.8], [69.5, ey]], 1.85);
    }
    for (let i = 0; i < 4; i++) {
      const sy = 36.2 + i * 0.85;
      const ey = 44.5 + i * 1.4;
      drawConnectedTrace([[61.8, sy], [65.5, ey - 1.5], [69.5, ey]], 1.85);
    }

    // 9. Power In (USB-C) -> Diode (KE) -> Inductor (R47) -> PMIC (MxL7704) -> Clean Manhattan SoC rail
    drawConnectedTrace([[11.2, 51.8], [11.2, 49.5], [18.5, 49.0]], 3.2);
    drawConnectedTrace([[20.0, 48.0], [18.6, 44.2], [18.6, 42.0]], 3.2);
    drawConnectedTrace([[16.4, 42.0], [14.0, 44.2]], 2.8);
    drawConnectedTrace([[11.4, 41.6], [11.4, 37.8], [15.5, 34.5]], 2.2, { endVia: true });

    // 10. Proant 2.4/5 GHz corner PCB antenna copper meander
    [ctx, htx, rtx, mtx].forEach((c, idx) => {
      c.strokeStyle =
        idx === 0 ? '#dfb647' : idx === 1 ? '#b8b8b8' : idx === 2 ? 'rgb(48,48,48)' : 'rgb(235,235,235)';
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
      [22.4, 34.4, 0], [25.0, 34.4, 0], [27.6, 34.4, 0], [30.2, 34.4, 0], [32.8, 34.4, 0],
      [40.8, 17.2, 0], [43.6, 17.2, 0], [46.4, 17.2, 0],
      [51.4, 21.8, Math.PI / 2], [51.4, 25.0, Math.PI / 2], [51.4, 28.2, Math.PI / 2], [51.4, 31.4, Math.PI / 2],
      [61.2, 17.5, Math.PI / 2], [61.2, 22.8, Math.PI / 2], [63.0, 30.2, 0], [63.0, 33.8, 0],
      [6.6, 40.5, Math.PI / 2], [6.6, 43.5, Math.PI / 2], [6.6, 46.8, Math.PI / 2],
      [14.8, 39.2, 0], [17.8, 39.2, 0], [21.8, 40.0, Math.PI / 2], [23.8, 46.8, 0],
      [20.8, 50.8, Math.PI / 2], [32.6, 50.8, Math.PI / 2], [49.4, 42.2, 0], [52.2, 41.2, Math.PI / 2],
    ];
    topCaps.forEach(([cx, cz, rot]) => drawSmdPadPair(cx, cz, rot, 1.35, 0.55, 0.95));

    const topRes = [
      [6.4, 35.5, 0], [6.4, 38.4, 0], [16.5, 46.8, Math.PI / 2],
      [52.6, 37.8, 0], [54.0, 46.2, Math.PI / 2], [61.2, 40.5, 0],
    ];
    topRes.forEach(([rx, rz, rot]) => drawSmdPadPair(rx, rz, rot, 1.25, 0.5, 0.85));
  } else {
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
    [9.2, 42.2], [11.5, 45.0], [15.5, 36.5], [19.8, 37.2], [22.4, 36.5], [26.8, 36.5],
    [31.5, 36.5], [35.5, 36.5], [38.2, 16.5], [43.5, 15.2], [48.2, 16.0], [52.5, 14.5],
    [55.8, 28.0], [59.8, 42.5], [63.5, 36.8], [64.5, 17.5], [8.5, 48.5], [50.5, 44.5],
    [57.2, 46.2], [62.5, 44.5], [64.0, 44.0], [21.5, 18.4], [36.8, 18.4],
    [52.0, 22.0], [52.0, 27.5], [62.0, 20.5], [63.8, 39.0],
  ];
  vias.forEach(([vx, vy]) => drawGoldPad(vx, vy, 0.22, 0.1));

  [
    [10.2, 30.8],
    [12.74, 30.8],
    [15.28, 30.8],
  ].forEach(([jx, jy]) => drawGoldPad(jx, jy, 0.72, 0.38));

  if (isBottom) {
    [
      [14.2, 11.5], [16.8, 11.5], [19.4, 11.5], [24.2, 48.5], [27.5, 48.5],
      [35.8, 48.5], [40.2, 48.5], [53.2, 48.5], [62.0, 14.5], [64.5, 14.5],
    ].forEach(([tx, ty]) => drawGoldPad(tx, ty, 0.68, 0));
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

  const drawSilkRect = (xMm, yMm, wMm, hMm) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.strokeStyle = idx === 0 ? 'rgba(242,245,243,0.72)' : idx === 1 ? '#cccccc' : 'rgb(210,210,210)';
      c.lineWidth = 2.0;
      c.strokeRect(x0, y0, pw, ph);
    });
  };

  if (!isBottom) {
    const drawLogoOn = (c, color) => {
      c.save();
      c.translate(mmX(16.2), mmY(23.5));
      c.strokeStyle = color;
      c.lineWidth = 4.4;
      [
        [0, 18, 10], [-19, 9, 9], [19, 9, 9],
        [-21, -9, 9], [0, -5, 10], [21, -9, 9],
        [-10, -25, 8.5], [10, -25, 8.5], [0, 34, 8.5],
      ].forEach(([bx, by, br]) => {
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.stroke();
      });
      c.beginPath();
      c.ellipse(-14, -39, 13.5, 7, -0.45, 0, Math.PI * 2);
      c.ellipse(14, -39, 13.5, 7, 0.45, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    };
    drawLogoOn(ctx, '#f2f5f3');
    drawLogoOn(htx, '#dcdcdc');
    drawLogoOn(rtx, 'rgb(218,218,218)');
    drawLogoOn(mtx, 'rgb(0,0,0)');

    drawSilkRect(8.4, 41.3, 6.0, 5.8);
    drawSilkRect(16.1, 39.5, 5.0, 5.0);
    drawSilkRect(52.8, 17.2, 6.8, 6.8);
    drawSilkRect(52.8, 29.1, 9.4, 9.4);
    drawSilkRect(63.8, 21.6, 5.4, 5.8);
    drawSilkRect(55.5, 41.6, 4.0, 3.2);

    drawSilkText('Raspberry Pi 4 Model B', 42.5, 9.6, '700 32px system-ui, sans-serif');
    drawSilkText('© Raspberry Pi 2018', 42.5, 12.8, '600 24px system-ui, sans-serif');

    drawSilkRect(21.4, 7.0, 4.4, 2.2);
    drawSilkText('GPIO', 23.6, 8.1, '700 17px monospace', 'center');
    drawSilkText('J8', 8.2, 6.4, '700 15px monospace');
    drawSilkText('J14', 61.5, 9.4, '700 15px monospace', 'center');
    drawSilkText('PoE', 57.5, 13.0, '700 17px monospace', 'center', -90);

    drawSilkText('DISPLAY', 8.4, 24.5, '700 20px monospace', 'center', -90);
    drawSilkText('J4', 5.2, 14.5, '700 14px monospace');
    drawSilkText('RUN', 9.8, 29.0, '700 14px monospace', 'center');
    drawSilkText('GLOBAL_EN', 14.5, 29.0, '700 13px monospace', 'center');
    drawSilkText('J2', 17.5, 31.0, '700 14px monospace');

    drawSilkText('CAMERA', 42.0, 44.5, '700 20px monospace', 'center', -90);
    drawSilkText('J3', 44.6, 34.4, '700 15px monospace');

    drawSilkText('POWER IN', 16.5, 50.8, '700 18px monospace', 'center', -90);
    drawSilkText('J6', 24.6, 48.2, '700 14px monospace');
    drawSilkText('HDMI0', 21.8, 51.2, '700 16px monospace', 'center', -90);
    drawSilkText('J13', 38.0, 48.2, '700 14px monospace');
    drawSilkText('HDMI1', 35.2, 51.2, '700 16px monospace', 'center', -90);
    drawSilkText('HDMI', 32.5, 45.8, '800 32px system-ui, sans-serif', 'center');

    drawSilkText('A/V', 49.4, 51.4, '700 17px monospace', 'center', -90);
    drawSilkText('J7', 58.2, 49.2, '700 14px monospace');
    drawSilkText('USB2', 71.2, 54.4, '700 18px monospace');
    drawSilkText('USB3', 71.2, 36.2, '700 18px monospace');
    drawSilkText('ETHERNET', 73.5, 1.8, '700 17px monospace');
    drawSilkText('J10', 67.2, 1.8, '700 14px monospace');

    drawSilkText('ACT', 1.8, 35.5, '700 14px monospace', 'center', -90);
    drawSilkText('PWR', 1.8, 38.4, '700 14px monospace', 'center', -90);

    drawSilkText('FCC ID: 2ABCB-RPI4B', 22.8, 38.2, '600 18px monospace');
    drawSilkText('IC: 20953-RPI4B', 22.8, 40.4, '600 18px monospace');
    drawSilkText('Made in The UK', 31.8, 42.9, '600 18px monospace');
    drawSilkText('FC', 23.0, 43.0, '800 34px system-ui, sans-serif');
    drawSilkText('CE', 37.8, 40.4, '800 34px system-ui, sans-serif');
  } else {
    drawSilkText('Raspberry Pi 4 Model B Rev 1.x', 42.5, 12.0, '700 24px monospace', 'center');
    drawSilkText('Designed in the UK', 42.5, 45.0, '600 18px monospace', 'center');
    drawSilkText('microSD', 12.0, 28.0, '700 18px monospace');
  }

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

  const punchHoles = [
    [3.5, 3.5, 1.38],
    [61.5, 3.5, 1.38],
    [3.5, 52.5, 1.38],
    [61.5, 52.5, 1.38],
    [10.2, 30.8, 0.4],
    [12.74, 30.8, 0.4],
    [15.28, 30.8, 0.4],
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

export function getPi4PcbMaps() {
  if (!cachedPcbTopMaps) cachedPcbTopMaps = createPi4PcbSideMaps(false);
  if (!cachedPcbBottomMaps) cachedPcbBottomMaps = createPi4PcbSideMaps(true);
  return { top: cachedPcbTopMaps, bottom: cachedPcbBottomMaps };
}

export function getPi4SocTopTexture() {
  if (cachedSocTopTexture) return cachedSocTopTexture;
  cachedSocTopTexture = createLaserDecalTexture({
    width: 320,
    height: 320,
    textHex: 'rgba(46, 44, 40, 0.85)',
    rotateDeg: -90,
    lines: [
      { text: 'BROADCOM', font: '700 28px system-ui, sans-serif' },
      { text: '2711ZPKFSB06B0T', font: '600 18px monospace' },
      { text: 'TE1903   P10', font: '600 18px monospace' },
      { text: '6863-01 B3 W', font: '600 18px monospace' },
    ],
    shared: true,
  });
  return cachedSocTopTexture;
}

export function getPi4RamTopTexture() {
  if (cachedRamTopTexture) return cachedRamTopTexture;
  cachedRamTopTexture = createLaserDecalTexture({
    width: 256,
    height: 350,
    textHex: 'rgba(176, 184, 196, 0.88)',
    rotateDeg: -90,
    micronLogo: true,
    pin1Corner: 'bl',
    ejectorCircle: true,
    lines: [
      { text: '9FD77', font: '700 32px monospace' },
      { text: 'D9WHV', font: '700 30px monospace' },
    ],
    shared: true,
  });
  return cachedRamTopTexture;
}