import * as THREE from 'three';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';

export const meta = {
  type: 'alfa',
  label: 'ALFA AWUS036ACS WiFi',
  defaultName: 'ALFA WiFi',
  defaultMount: 'base',
  dims: { w: 55.1, d: 24.9, h: 115.0 },
};

function createAlfaBodyTextures() {
  const W = 1024;
  const H = 768;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const btx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, W, H);

  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, W, H);

  const dishX = W * 0.76;
  const dishY = H * 0.5;
  const dishGrad = btx.createRadialGradient(dishX, dishY, 10, dishX, dishY, 130);
  dishGrad.addColorStop(0, '#424242');
  dishGrad.addColorStop(0.7, '#585858');
  dishGrad.addColorStop(1, '#909090');
  btx.fillStyle = dishGrad;
  btx.beginPath();
  btx.ellipse(dishX, dishY, 135, 115, 0, 0, Math.PI * 2);
  btx.fill();

  const dishColorGrad = ctx.createRadialGradient(dishX, dishY, 10, dishX, dishY, 130);
  dishColorGrad.addColorStop(0, '#101216');
  dishColorGrad.addColorStop(0.8, '#15171c');
  dishColorGrad.addColorStop(1, '#181a1f');
  ctx.fillStyle = dishColorGrad;
  ctx.beginPath();
  ctx.ellipse(dishX, dishY, 135, 115, 0, 0, Math.PI * 2);
  ctx.fill();

  [ctx, btx].forEach((c, idx) => {
    c.save();
    c.translate(W * 0.72, H * 0.5);
    c.strokeStyle = idx === 0 ? '#2b2f38' : '#e0e0e0';
    c.fillStyle = idx === 0 ? '#2b2f38' : '#e0e0e0';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(-36, 0, 14, 0, Math.PI * 2);
    c.fill();
    [42, 82, 122].forEach((rad) => {
      c.beginPath();
      c.arc(-36, 0, rad, -0.66, 0.66);
      c.stroke();
    });
    c.restore();
  });

  ctx.save();
  ctx.translate(W * 0.32, H * 0.5);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#e8edf3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 108px system-ui, sans-serif';
  ctx.fillText('ALFA', 0, -24);
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('N E T W O R K', 0, 52);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('®', 154, -54);
  ctx.restore();

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;

  return { colorTex, bumpTex };
}

function createMatteRubberTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 3200; i++) {
    const v = 115 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  return tex;
}

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const sx = w / 55.1;
  const bodyH = Math.min(9.9, h * 0.2);
  const bodyW = 34.0 * sx;
  const bodyCenterX = -w * 0.27;

  const rubberBump = createMatteRubberTexture();

  const satinBlack = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.36,
    metalness: 0.1,
  });
  const matteRubber = new THREE.MeshStandardMaterial({
    color: 0x131519,
    roughness: 0.64,
    metalness: 0.05,
    bumpMap: rubberBump,
    bumpScale: 0.06,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c84a,
    metalness: 0.92,
    roughness: 0.16,
  });

  // 1. Hollow Gold-Plated USB-A Male Plug (-X end)
  const plugCenterX = -w * 0.58 - 4.0;
  const plugL = 12.2;
  const plugH = 4.55;
  const plugW = 12.1;
  const wallT = 0.48;
  const plugGrp = new THREE.Group();
  plugGrp.position.set(plugCenterX, bodyH / 2, 0);

  const pTop = new THREE.Mesh(new THREE.BoxGeometry(plugL, wallT, plugW), goldMat);
  pTop.position.set(0, plugH / 2 - wallT / 2, 0);
  const pBot = new THREE.Mesh(new THREE.BoxGeometry(plugL, wallT, plugW), goldMat);
  pBot.position.set(0, -plugH / 2 + wallT / 2, 0);
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(plugL, plugH, wallT), goldMat);
  pLeft.position.set(0, 0, -plugW / 2 + wallT / 2);
  const pRight = new THREE.Mesh(new THREE.BoxGeometry(plugL, plugH, wallT), goldMat);
  pRight.position.set(0, 0, plugW / 2 - wallT / 2);
  plugGrp.add(pTop, pBot, pLeft, pRight);

  const plugBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, plugH - wallT * 2, plugW - wallT * 2), darkRecessMat);
  plugBack.position.set(plugL / 2 - 0.5, 0, 0);
  plugGrp.add(plugBack);

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(plugL - 1.2, 1.55, plugW - 1.4), matteRubber);
  tongue.position.set(-0.2, -0.75, 0);
  plugGrp.add(tongue);

  for (let i = -1.5; i <= 1.5; i += 1) {
    const contact = new THREE.Mesh(new THREE.BoxGeometry(plugL * 0.65, 0.22, 0.9), goldMat);
    contact.position.set(-1.0, 0.1, i * 2.2);
    plugGrp.add(contact);
  }

  [-3.0, 3.0].forEach((hz) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, plugH + 0.08, 2.2), darkRecessMat);
    win.position.set(-3.1, 0, hz);
    plugGrp.add(win);
  });
  g.add(plugGrp);

  // 2. Contoured Satin-Black Body
  const rMain = Math.min(2.4, bodyW * 0.08, d * 0.12);
  const lowerGeo = buildRoundedPlateWithHoles({
    width: bodyW,
    depth: d,
    yMin: 0.35,
    yMax: bodyH * 0.48,
    radius: rMain,
    curveSegments: 12,
  });
  const upperGeo = buildRoundedPlateWithHoles({
    width: bodyW,
    depth: d,
    yMin: bodyH * 0.52,
    yMax: bodyH - 0.35,
    radius: rMain,
    curveSegments: 12,
  });
  const topCapGeo = buildRoundedPlateWithHoles({
    width: bodyW - 1.0,
    depth: d - 1.0,
    yMin: bodyH - 0.4,
    yMax: bodyH,
    radius: Math.max(0.8, rMain - 0.5),
    curveSegments: 12,
  });
  const botCapGeo = buildRoundedPlateWithHoles({
    width: bodyW - 1.0,
    depth: d - 1.0,
    yMin: 0,
    yMax: 0.4,
    radius: Math.max(0.8, rMain - 0.5),
    curveSegments: 12,
  });
  const seamGeo = buildRoundedPlateWithHoles({
    width: bodyW - 0.4,
    depth: d - 0.4,
    yMin: bodyH * 0.48,
    yMax: bodyH * 0.52,
    radius: rMain,
    curveSegments: 12,
  });

  [lowerGeo, upperGeo, topCapGeo, botCapGeo].forEach((geo) => {
    const m = new THREE.Mesh(geo, satinBlack);
    m.position.set(bodyCenterX, 0, 0);
    g.add(m);
  });
  const seamMesh = new THREE.Mesh(seamGeo, darkRecessMat);
  seamMesh.position.set(bodyCenterX, 0, 0);
  g.add(seamMesh);

  const { colorTex, bumpTex } = createAlfaBodyTextures();
  const topPlane = new THREE.PlaneGeometry(bodyW - 1.8, d - 1.8);
  topPlane.rotateX(-Math.PI / 2);
  const topFace = new THREE.Mesh(
    topPlane,
    new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.25,
      roughness: 0.32,
      metalness: 0.1,
    })
  );
  topFace.position.set(bodyCenterX, bodyH + 0.03, 0);
  g.add(topFace);

  // 3. RP-SMA Collar + Knurled Nut + Articulated 90° Swivel Hinge
  const bodyRightX = bodyCenterX + bodyW / 2;

  const boss = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.6, 3.6 * sx, 24), satinBlack);
  boss.rotation.z = Math.PI / 2;
  boss.position.set(bodyRightX + 1.8 * sx, bodyH / 2, 0);
  g.add(boss);

  const knurlCenterX = bodyRightX + 6.4 * sx;
  const knurlW = 5.6 * sx;
  const knurlCore = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 5.85, knurlW, 28), matteRubber);
  knurlCore.rotation.z = Math.PI / 2;
  knurlCore.position.set(knurlCenterX, bodyH / 2, 0);
  g.add(knurlCore);

  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(knurlW * 0.92, 0.55, 0.55), satinBlack);
    rib.position.set(
      knurlCenterX,
      bodyH / 2 + Math.cos(ang) * 5.82,
      Math.sin(ang) * 5.82
    );
    rib.rotation.x = ang;
    g.add(rib);
  }

  const hingeX = bodyRightX + 23.0 * sx;
  const neckStart = bodyRightX + 9.2 * sx;
  const neckLen = hingeX - neckStart;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.95, neckLen, 24), satinBlack);
  neck.rotation.z = Math.PI / 2;
  neck.position.set(neckStart + neckLen / 2, bodyH / 2, 0);
  g.add(neck);

  const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.65, 9.2, 24), satinBlack);
  knuckle.rotation.x = Math.PI / 2;
  knuckle.position.set(hingeX, bodyH / 2, 0);
  g.add(knuckle);

  [-4.65, 4.65].forEach((kz) => {
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.65, 0.6, 20), satinBlack);
    endCap.rotation.x = Math.PI / 2;
    endCap.position.set(hingeX, bodyH / 2, kz);
    g.add(endCap);
  });
  [-2.6, 2.6].forEach((sz) => {
    const clevisSeam = new THREE.Mesh(new THREE.TorusGeometry(4.68, 0.2, 8, 24), darkRecessMat);
    clevisSeam.position.set(hingeX, bodyH / 2, sz);
    g.add(clevisSeam);
  });

  // 4. Vertical Tapered Matte-Rubber Dipole Antenna Mast
  const antBaseY = bodyH / 2 + 1.2;
  const antTotalH = Math.max(24, h - antBaseY);
  const sleeveH = Math.min(21.0, antTotalH * 0.22);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.65, sleeveH, 24), matteRubber);
  sleeve.position.set(hingeX, antBaseY + sleeveH / 2, 0);
  g.add(sleeve);

  const sleeveSeam = new THREE.Mesh(new THREE.TorusGeometry(4.64, 0.24, 8, 28), darkRecessMat);
  sleeveSeam.rotation.x = Math.PI / 2;
  sleeveSeam.position.set(hingeX, antBaseY + sleeveH, 0);
  g.add(sleeveSeam);

  const shaftStart = antBaseY + sleeveH;
  const tipR = 3.25;
  const shaftH = Math.max(8, h - tipR - shaftStart);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(tipR, 4.5, shaftH, 32), matteRubber);
  shaft.position.set(hingeX, shaftStart + shaftH / 2, 0);
  g.add(shaft);

  [h - tipR - 3.6, h - tipR - 5.5].forEach((gy) => {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(tipR + 0.04, 0.34, 10, 28), darkRecessMat);
    groove.rotation.x = Math.PI / 2;
    groove.position.set(hingeX, gy, 0);
    g.add(groove);
  });

  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(tipR, 28, 16), matteRubber);
  tipCap.position.set(hingeX, h - tipR, 0);
  g.add(tipCap);

  addPort('usb_plug', 'USB Male Plug', 0x3b82f6, [-w * 0.58 - 10, bodyH / 2, 0], [-1, 0, 0]);
}