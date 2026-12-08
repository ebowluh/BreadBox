import * as THREE from 'three';
import { roundRectPath } from '../helpers.js';
import { heightCanvasToNormalTexture } from '../materials/pbrTextures.js';

const cachedPcbMaps = {
  pico: null,
  picow: null,
};
let cachedRp2040TopTexture = null;

const TOP_PIN_LABELS = [
  'GP15', 'GP14', 'GND', 'GP13', 'GP12', 'GP11', 'GP10', 'GND', 'GP9', 'GP8',
  'GP7', 'GP6', 'GND', 'GP5', 'GP4', 'GP3', 'GP2', 'GND', 'GP1', 'GP0',
];

const BOT_PIN_LABELS = [
  'GP16', 'GP17', 'GND', 'GP18', 'GP19', 'GP20', 'GP21', 'GND', 'GP22', 'RUN',
  'GP26_A0', 'GP27_A1', 'AGND', 'GP28_A2', 'ADC_VREF', '3V3', '3V3_EN', 'GND', 'VSYS', 'VBUS',
];

function createPicoPcbSideMaps(variant, isBottom) {
  const isWifi = variant === 'picow';
  const W = 2048;
  const H = 844;
  const pxPerMmX = W / 51.0;
  const pxPerMmY = H / 21.0;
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

  // Deep authentic Raspberry Pi emerald green solder mask
  ctx.fillStyle = '#095a28';
  ctx.fillRect(0, 0, W, H);

  htx.fillStyle = '#626262';
  htx.fillRect(0, 0, W, H);

  rtx.fillStyle = 'rgb(128,128,128)';
  rtx.fillRect(0, 0, W, H);

  mtx.fillStyle = 'rgb(0,0,0)';
  mtx.fillRect(0, 0, W, H);

  const drawDarkKeepout = (xMm, yMm, wMm, hMm, rPx = 10) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#06401c' : idx === 1 ? '#505050' : 'rgb(142,142,142)';
      roundRectPath(c, x0, y0, pw, ph, rPx);
      c.fill();
    });
  };

  const drawPourIsland = (xMm, yMm, wMm, hMm, rPx = 22) => {
    const x0 = mmX(xMm);
    const y0 = mmY(yMm);
    const pw = wMm * pxPerMmX;
    const ph = hMm * pxPerMmY;
    [ctx, htx, rtx].forEach((c, idx) => {
      c.fillStyle = idx === 0 ? '#0d6f33' : idx === 1 ? '#6e6e6e' : 'rgb(112,112,112)';
      roundRectPath(c, x0, y0, pw, ph, rPx);
      c.fill();
    });
  };

  if (isWifi) {
    drawDarkKeepout(0.8, 3.0, 6.2, 15.0, 12);
    drawPourIsland(7.4, 3.0, 39.5, 15.0, 18);
  } else {
    drawPourIsland(4.0, 3.0, 42.5, 15.0, 18);
  }

  const drawGoldPad = (xMm, yMm, outerR, drillR = 0, square = false) => {
    const cx = mmX(xMm);
    const cy = mmY(yMm);
    const rOut = outerR * pxPerMmX;
    const rIn = drillR * pxPerMmX;

    const fillShape = (c, style, r) => {
      c.fillStyle = style;
      c.beginPath();
      if (square) {
        roundRectPath(c, cx - r, cy - r, r * 2, r * 2, 4);
      } else {
        c.arc(cx, cy, r, 0, Math.PI * 2);
      }
      c.fill();
    };

    fillShape(ctx, '#d4ab3d', rOut);
    fillShape(htx, '#c2c2c2', rOut);
    fillShape(rtx, 'rgb(88,88,88)', rOut);
    fillShape(mtx, 'rgb(225,225,225)', rOut);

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

  const drawCastellatedPad = (xMm, isBottomRow, isGround) => {
    const cx = mmX(xMm);
    const padW = mmX(1.38);
    const padH = mmY(2.38);
    const yTop = isBottomRow ? H - padH : 0;
    const holeY = isBottomRow ? mmY(19.39) : mmY(1.61);

    [ctx, htx, rtx, mtx].forEach((c, idx) => {
      c.fillStyle =
        idx === 0 ? '#d4ab3d' : idx === 1 ? '#c4c4c4' : idx === 2 ? 'rgb(84,84,84)' : 'rgb(228,228,228)';
      roundRectPath(c, cx - padW * 0.5, yTop, padW, padH, isGround ? 3 : 12);
      c.fill();
    });

    drawGoldPad(xMm, isBottomRow ? 19.39 : 1.61, 0.78, 0.42, isGround);

    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, holeY, mmX(0.45), 0, Math.PI * 2);
    ctx.stroke();
  };

  const drawConnectedTrace = (pts, widthPx = 2.0, { startVia = false, endVia = false } = {}) => {
    ctx.strokeStyle = '#07441e';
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

    if (startVia) drawGoldPad(pts[0][0], pts[0][1], 0.2, 0.09);
    if (endVia) drawGoldPad(pts[pts.length - 1][0], pts[pts.length - 1][1], 0.2, 0.09);
  };

  // 40 Castellated GPIO Pads along ±Z edges
  const pinStartX = 25.5 - (19 * 2.54) / 2; // 1.37mm
  for (let i = 0; i < 20; i++) {
    const px = pinStartX + i * 2.54;
    const topIsGnd = TOP_PIN_LABELS[i] === 'GND';
    const botIsGnd = BOT_PIN_LABELS[i] === 'GND' || BOT_PIN_LABELS[i] === 'AGND';
    drawCastellatedPad(px, false, topIsGnd);
    drawCastellatedPad(px, true, botIsGnd);
  }

  // PCB Proant 2.4GHz Triangular Antenna Trace (Pico W only)
  if (isWifi) {
    [ctx, htx, rtx, mtx].forEach((c, idx) => {
      c.strokeStyle =
        idx === 0 ? '#17b556' : idx === 1 ? '#a8a8a8' : idx === 2 ? 'rgb(74,74,74)' : 'rgb(80,80,80)';
      c.lineWidth = 6.0;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(mmX(6.4), mmY(8.8));
      c.lineTo(mmX(6.4), mmY(4.4));
      c.lineTo(mmX(1.3), mmY(10.5));
      c.lineTo(mmX(6.4), mmY(16.6));
      c.lineTo(mmX(6.4), mmY(12.2));
      c.stroke();
    });
  }

  // Routed GPIO Fanout Traces
  if (!isBottom) {
    const rpCx = isWifi ? 28.1 : 24.4;
    const rpCy = isWifi ? 10.1 : 10.5;
    for (let i = 0; i < 20; i++) {
      const px = pinStartX + i * 2.54;
      if (i >= 5 && i <= 15) {
        const tx = rpCx + (i - 10) * 0.55;
        drawConnectedTrace([[px, 2.5], [px, 5.2], [tx, rpCy - 3.6]], 1.75);
        drawConnectedTrace([[px, 18.5], [px, 16.0], [tx, rpCy + 3.6]], 1.75);
      } else if (i > 15) {
        drawConnectedTrace([[px, 2.5], [px, 5.2], [px - 1.4, 7.2]], 1.7, { endVia: true });
        drawConnectedTrace([[px, 18.5], [px, 15.8], [px - 1.4, 13.8]], 1.7, { endVia: true });
      } else if (!isWifi && i <= 4) {
        drawConnectedTrace([[px, 18.5], [px, 15.6], [px + 2.4, 14.0], [rpCx - 3.6, rpCy + 1.2 + i * 0.45]], 1.7);
      }
    }

    // Differential USB D+/D- serpentine pair -> RP2040
    drawConnectedTrace([[46.2, 10.0], [41.5, 10.0], [38.0, 9.2], [rpCx + 3.6, rpCy - 0.4]], 1.7);
    drawConnectedTrace([[46.2, 11.0], [41.5, 11.0], [38.0, 9.9], [rpCx + 3.6, rpCy + 0.4]], 1.7);

    // Vias
    const vias = [
      [18.8, 6.2], [20.4, 6.2], [22.4, 15.2], [33.4, 6.2], [34.4, 15.2],
      [38.8, 14.8], [41.8, 6.5], [44.2, 14.8], [18.5, 14.2], [33.5, 13.2],
    ];
    vias.forEach(([vx, vy]) => drawGoldPad(vx, vy, 0.2, 0.09));
  } else {
    // Underside routed traces & TP1-TP6 gold rectangular test pads
    for (let i = 0; i < 16; i++) {
      const px = pinStartX + (i + 2) * 2.54;
      drawConnectedTrace([[px, 2.5], [px, 5.6], [px + 0.8, 8.0]], 1.7, { endVia: true });
      drawConnectedTrace([[px, 18.5], [px, 15.4], [px + 0.8, 13.0]], 1.7, { endVia: true });
    }
    [
      [44.6, 8.6], [44.6, 12.4], [43.0, 10.5],
      [37.2, 8.2], [37.2, 10.5], [37.2, 12.8],
    ].forEach(([tx, ty]) => drawGoldPad(tx, ty, 0.65, 0, true));
  }

  // Silkscreen helpers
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
      c.strokeStyle = idx === 0 ? 'rgba(242,245,243,0.82)' : idx === 1 ? '#cccccc' : 'rgb(210,210,210)';
      c.lineWidth = 2.0;
      c.strokeRect(x0, y0, pw, ph);
    });
  };

  if (!isBottom) {
    if (isWifi) {
      drawSilkText('Raspberry Pi Pico W © 2022', 24.5, 4.0, '700 24px system-ui, sans-serif', 'center');
      drawSilkRect(19.6, 6.4, 3.4, 8.2);
      drawSilkText('DEBUG', 23.6, 14.8, '700 16px monospace', 'left');
      [-2.54, 0, 2.54].forEach((dz) => drawGoldPad(21.3, 10.5 + dz, 0.72, 0));
    } else {
      // Authentic Base Pico top silkscreen (larger crisp header + © circle + huge sideways berry logo)
      drawSilkText('Raspberry Pi Pico', 12.2, 4.6, '700 28px system-ui, sans-serif', 'center');
      [ctx, htx, rtx].forEach((c, idx) => {
        c.strokeStyle = idx === 0 ? '#f2f5f3' : idx === 1 ? '#dcdcdc' : 'rgb(218,218,218)';
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(mmX(21.4), mmY(4.6), mmX(0.72), 0, Math.PI * 2);
        c.stroke();
      });
      drawSilkText('c', 21.4, 4.5, '700 18px system-ui, sans-serif', 'center');
      drawSilkText('2020', 24.8, 4.6, '700 28px system-ui, sans-serif', 'center');

      // Large crisp white Raspberry Pi berry logo rotated +90° (leaves pointing right toward crystal)
      const drawLogoOn = (c, color) => {
        c.save();
        c.translate(mmX(10.2), mmY(11.0));
        c.rotate(Math.PI / 2);
        c.strokeStyle = color;
        c.lineWidth = 5.4;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        const s = 1.65;
        c.scale(s, s);
        [
          [0, 16, 9], [-17, 7, 8], [17, 7, 8],
          [-19, -8, 8], [0, -5, 9], [19, -8, 8],
          [-9, -22, 7.5], [9, -22, 7.5], [0, 30, 7.5],
        ].forEach(([bx, by, br]) => {
          c.beginPath();
          c.arc(bx, by, br, 0, Math.PI * 2);
          c.stroke();
        });
        c.beginPath();
        c.ellipse(-12, -34, 12, 6, -0.45, 0, Math.PI * 2);
        c.ellipse(12, -34, 12, 6, 0.45, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      };
      drawLogoOn(ctx, '#f2f5f3');
      drawLogoOn(htx, '#dcdcdc');
      drawLogoOn(rtx, 'rgb(218,218,218)');
      drawLogoOn(mtx, 'rgb(0,0,0)');

      // 3 Gold rectangular edge DEBUG pads at -X tail + triangle pointer + vertical DEBUG text
      [-2.54, 0, 2.54].forEach((dz) => {
        const y0 = mmY(10.5 + dz - 0.68);
        const pw = mmX(2.4);
        const ph = mmY(1.36);
        [ctx, htx, rtx, mtx].forEach((c, idx) => {
          c.fillStyle =
            idx === 0 ? '#d4ab3d' : idx === 1 ? '#c4c4c4' : idx === 2 ? 'rgb(84,84,84)' : 'rgb(228,228,228)';
          roundRectPath(c, 0, y0, pw, ph, 10);
          c.fill();
        });
      });

      // Small white triangle pointer next to pin 1 (SWCLK)
      [ctx, htx, rtx].forEach((c, idx) => {
        c.fillStyle = idx === 0 ? '#f2f5f3' : idx === 1 ? '#dcdcdc' : 'rgb(218,218,218)';
        c.beginPath();
        c.moveTo(mmX(3.0), mmY(7.96));
        c.lineTo(mmX(3.7), mmY(7.56));
        c.lineTo(mmX(3.7), mmY(8.36));
        c.closePath();
        c.fill();
      });

      drawSilkText('DEBUG', 4.0, 10.6, '700 18px monospace', 'center', 90);
      // Iconic gold test/fiducial pads on Base Pico
      drawGoldPad(6.8, 16.0, 0.68, 0);
      drawGoldPad(41.8, 5.2, 0.68, 0);
    }

    drawSilkText('BOOTSEL', 37.8, 4.4, '700 21px monospace', 'center');
    drawSilkText('LED', 43.2, 5.5, '700 16px monospace', 'center', 90);
    drawSilkText('USB', 43.4, 11.4, '700 18px monospace', 'center', 90);
    drawSilkText('1', 49.6, 3.3, '700 15px monospace', 'center');
    drawSilkText('2', 47.0, 3.3, '700 15px monospace', 'center');
    drawSilkText('39', 45.4, 17.6, '700 15px monospace', 'center');
    drawSilkText('40', 49.6, 17.6, '700 15px monospace', 'center');
  } else {
    for (let i = 0; i < 20; i++) {
      const px = pinStartX + i * 2.54;
      drawSilkText(TOP_PIN_LABELS[i], px, 4.2, '700 13px monospace', 'left', -90);
      drawSilkText(BOT_PIN_LABELS[i], px, 16.8, '700 13px monospace', 'right', -90);
    }

    if (isWifi) {
      drawSilkText('FC', 25.0, 8.6, '800 32px system-ui, sans-serif', 'center');
      drawSilkText('UK', 22.0, 12.2, '800 22px system-ui, sans-serif', 'center');
      drawSilkText('CA', 25.2, 12.2, '800 22px system-ui, sans-serif', 'center');
      drawSilkText('CE', 18.2, 10.5, '800 30px system-ui, sans-serif', 'center');
      drawSilkText('FCC ID: 2ABCB-PICOW', 12.0, 8.4, '700 15px monospace', 'center', -90);
      drawSilkText('IC: 20953-PICOW', 9.6, 10.5, '700 15px monospace', 'center', -90);
      drawSilkText('Uses technology', 7.2, 10.5, '600 12px monospace', 'center', -90);
      drawSilkText('licensed from Proant AB', 5.2, 10.5, '600 12px monospace', 'center', -90);
    } else {
      drawSilkText('Raspberry Pi Pico', 25.5, 9.2, '700 28px system-ui, sans-serif', 'center');
      drawSilkText('FC   CE   UKCA', 25.5, 13.0, '800 22px system-ui, sans-serif', 'center');
    }
    drawSilkText('TP1', 42.6, 7.6, '700 13px monospace', 'center');
    drawSilkText('TP2', 46.8, 7.6, '700 13px monospace', 'center');
    drawSilkText('TP3', 46.8, 13.4, '700 13px monospace', 'center');
  }

  // 4x M2 Corner Mounting Holes
  const mountHoles = [
    [2.0, 4.8],
    [2.0, 16.2],
    [49.0, 4.8],
    [49.0, 16.2],
  ];
  mountHoles.forEach(([mx, my]) => drawGoldPad(mx, my, 1.55, 0));

  const punchHoles = mountHoles.map(([mx, my]) => [mx, my, 0.98]);
  if (isWifi) {
    [-2.54, 0, 2.54].forEach((dz) => punchHoles.push([21.3, 10.5 + dz, 0.42]));
  }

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
  const normalMap = heightCanvasToNormalTexture(cHeight, 2.2, { shared: true });

  return { map, normalMap, roughnessMap, metalnessMap };
}

export function getPicoPcbMaps(variant = 'picow') {
  const key = variant === 'pico' ? 'pico' : 'picow';
  if (!cachedPcbMaps[key]) {
    cachedPcbMaps[key] = {
      top: createPicoPcbSideMaps(key, false),
      bottom: createPicoPcbSideMaps(key, true),
    };
  }
  return cachedPcbMaps[key];
}

export function getRp2040TopTexture() {
  if (cachedRp2040TopTexture) return cachedRp2040TopTexture;
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Pin-1 fiducial dot (top-right corner when rotated 90° like real Pico photo)
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(W * 0.86, H * 0.14, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.rotate(Math.PI / 2);

  ctx.strokeStyle = 'rgba(182, 190, 200, 0.85)';
  ctx.lineWidth = 3.2;
  const s = 0.72;
  ctx.save();
  ctx.translate(0, -32);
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

  ctx.fillStyle = 'rgba(182, 190, 200, 0.88)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px monospace';
  ctx.fillText('RP2-B0   20/21', 0, 28);
  ctx.font = '600 18px monospace';
  ctx.fillText('P64M15.00 TTT', 0, 56);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = true;
  cachedRp2040TopTexture = tex;
  return tex;
}