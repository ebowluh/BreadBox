import * as THREE from 'three';
import { addBox } from './helpers.js';
import { buildRoundedPlateWithHoles } from '../cutoutGeometry.js';

function createDuracellTexture() {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Copper top (~34% height)
  const copperSplit = Math.round(H * 0.34);
  const copGrad = ctx.createLinearGradient(0, 0, W, 0);
  copGrad.addColorStop(0, '#c27842');
  copGrad.addColorStop(0.25, '#e8a26d');
  copGrad.addColorStop(0.5, '#b86c36');
  copGrad.addColorStop(0.75, '#e8a26d');
  copGrad.addColorStop(1, '#c27842');
  ctx.fillStyle = copGrad;
  ctx.fillRect(0, 0, W, copperSplit);

  // Glossy black lower body
  const blkGrad = ctx.createLinearGradient(0, 0, W, 0);
  blkGrad.addColorStop(0, '#101216');
  blkGrad.addColorStop(0.25, '#22262e');
  blkGrad.addColorStop(0.5, '#0e1014');
  blkGrad.addColorStop(0.75, '#22262e');
  blkGrad.addColorStop(1, '#101216');
  ctx.fillStyle = blkGrad;
  ctx.fillRect(0, copperSplit, W, H - copperSplit);

  // Draw "+" and "DURACELL" on both top-facing sides (u=0.25 and u=0.75)
  [W * 0.25, W * 0.75].forEach((cx) => {
    ctx.fillStyle = '#3f220f';
    ctx.fillRect(cx - 12, copperSplit * 0.5 - 3, 24, 6);
    ctx.fillRect(cx - 3, copperSplit * 0.5 - 12, 6, 24);

    ctx.save();
    ctx.translate(cx, copperSplit + (H - copperSplit) * 0.5);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DURACELL®', 0, 0);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSwitchPlateTexture(isOn, volts) {
  const W = 256;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14161b';
  ctx.fillRect(0, 0, W, H);

  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = isOn ? '#4ade80' : '#64748b';
  ctx.fillText('ON', 52, H * 0.5);

  ctx.fillStyle = !isOn ? '#f87171' : '#64748b';
  ctx.fillText('OFF', W - 52, H * 0.5);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px monospace';
  ctx.fillText(`${volts}V`, W * 0.5, H * 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBatterySpring(parent, xPos, zPos, yCenter, dirSign, silverMat) {
  const turns = 4;
  for (let i = 0; i < turns; i++) {
    const t = i / (turns - 1);
    const r = THREE.MathUtils.lerp(4.6, 2.2, t);
    const x = xPos + dirSign * (0.4 + t * 3.0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.36, 8, 18), silverMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x, yCenter, zPos);
    parent.add(ring);
  }
}

export function buildAaHolderMesh(slots, { dims, group: g, addPort }) {
  const { w, d, h } = dims;
  const isOn = dims.poweredOn !== false;
  const volts = slots === 2 ? 3.0 : 5.0;

  const absMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.58, metalness: 0.06 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.22 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x272a33, metalness: 0.5, roughness: 0.45 });

  const floorH = 1.8;
  const wallT = 2.0;
  const endWallT = 2.2;
  const batY = floorH + 7.25;

  // 1. Rounded Base Floor Plate
  const floorGeo = buildRoundedPlateWithHoles({
    width: w,
    depth: d,
    yMin: 0,
    yMax: floorH,
    radius: 3.0,
    curveSegments: 8,
  });
  g.add(new THREE.Mesh(floorGeo, absMat));

  // Countersunk mounting holes in slot floors
  const slotPitch = (d - wallT * 2) / slots;
  for (let s = 0; s < slots; s++) {
    const sz = -d / 2 + wallT + (s + 0.5) * slotPitch;
    const holeRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.5, 16), darkMetalMat);
    holeRing.rotation.x = -Math.PI / 2;
    holeRing.position.set(s % 2 === 0 ? -5.0 : 5.0, floorH + 0.03, sz);
    g.add(holeRing);
    const holeCenter = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, floorH + 0.08, 12), darkRecessMat);
    holeCenter.position.set(s % 2 === 0 ? -5.0 : 5.0, floorH / 2, sz);
    g.add(holeCenter);
  }

  // 2. Left (-X) & Right (+X) End Walls
  const wallH = Math.max(10, h - floorH);
  addBox(g, endWallT, wallH, d - 3.6, 0x16181d, -w / 2 + endWallT / 2, floorH + wallH / 2, 0, {
    roughness: 0.58,
  });
  addBox(g, endWallT, wallH, d - 3.6, 0x16181d, w / 2 - endWallT / 2, floorH + wallH / 2, 0, {
    roughness: 0.58,
  });

  // External corner vertical fillets on ends
  [
    [-w / 2 + 1.8, -d / 2 + 1.8],
    [-w / 2 + 1.8, d / 2 - 1.8],
    [w / 2 - 1.8, -d / 2 + 1.8],
    [w / 2 - 1.8, d / 2 - 1.8],
  ].forEach(([cx, cz]) => {
    const corner = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, wallH, 10), absMat);
    corner.position.set(cx, floorH + wallH / 2, cz);
    g.add(corner);
  });

  // 3. Outer Side Walls with Finger-Grip Scallop Dip
  const sideSegLen = (w - endWallT * 2 - 16.0) / 2;
  [-1, 1].forEach((szSign) => {
    const zSide = szSign * (d / 2 - wallT / 2);
    addBox(g, sideSegLen, wallH * 0.92, wallT, 0x16181d, -w / 2 + endWallT + sideSegLen / 2, floorH + (wallH * 0.92) / 2, zSide, {
      roughness: 0.58,
    });
    addBox(g, sideSegLen, wallH * 0.92, wallT, 0x16181d, w / 2 - endWallT - sideSegLen / 2, floorH + (wallH * 0.92) / 2, zSide, {
      roughness: 0.58,
    });
    addBox(g, 16.4, wallH * 0.42, wallT, 0x16181d, 0, floorH + (wallH * 0.42) / 2, zSide, {
      roughness: 0.58,
    });
  });

  // 4. Inner Divider Walls Between Battery Slots
  for (let i = 1; i < slots; i++) {
    const dz = -d / 2 + wallT + i * slotPitch;
    addBox(g, w - endWallT * 2, wallH * 0.72, 1.15, 0x16181d, 0, floorH + (wallH * 0.72) / 2, dz, {
      roughness: 0.62,
    });
  }

  // 5. Series Metal Contacts, Springs & Duracell AA Batteries
  const cellTex = createDuracellTexture();
  const cellMat = new THREE.MeshStandardMaterial({
    map: cellTex,
    roughness: 0.28,
    metalness: 0.25,
  });
  const innerXSpan = w - endWallT * 2;
  const cellBodyLen = Math.min(48.0, innerXSpan - 3.6);
  const cellR = 6.85;

  for (let s = 0; s < slots; s++) {
    const sz = -d / 2 + wallT + (s + 0.5) * slotPitch;
    const dir = s % 2 === 0 ? 1 : -1;
    const negWallX = dir > 0 ? -w / 2 + endWallT : w / 2 - endWallT;
    const posWallX = dir > 0 ? w / 2 - endWallT : -w / 2 + endWallT;

    const negPlate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.0, 9.0), silverMat);
    negPlate.position.set(negWallX + dir * 0.25, batY, sz);
    g.add(negPlate);
    buildBatterySpring(g, negWallX, sz, batY, dir, silverMat);

    const posPlate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.2, 8.2), silverMat);
    posPlate.position.set(posWallX - dir * 0.25, batY, sz);
    g.add(posPlate);

    const batShiftX = dir * 0.85;
    const bodyCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(cellR, cellR, cellBodyLen, 28),
      cellMat
    );
    bodyCyl.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    bodyCyl.position.set(batShiftX, batY, sz);
    g.add(bodyCyl);

    const nub = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.6, 1.5, 18), silverMat);
    nub.rotation.z = Math.PI / 2;
    nub.position.set(batShiftX + dir * (cellBodyLen / 2 + 0.7), batY, sz);
    g.add(nub);

    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(cellR * 0.86, cellR * 0.86, 0.4, 22), silverMat);
    baseCap.rotation.z = Math.PI / 2;
    baseCap.position.set(batShiftX - dir * (cellBodyLen / 2 + 0.15), batY, sz);
    g.add(baseCap);
  }

  // 6. Integrated ON / OFF Slide Switch Housing
  const swX = -w * 0.22;
  const swZ = d / 2 + 1.5;
  const swY = floorH + wallH * 0.56;
  addBox(g, 15.0, 6.2, 3.4, 0x111318, swX, swY, swZ, { roughness: 0.5 });

  const platePlane = new THREE.PlaneGeometry(13.8, 5.0);
  const plateMesh = new THREE.Mesh(
    platePlane,
    new THREE.MeshStandardMaterial({ map: createSwitchPlateTexture(isOn, volts), roughness: 0.45 })
  );
  plateMesh.position.set(swX, swY, swZ + 1.74);
  g.add(plateMesh);

  const knobMat = new THREE.MeshStandardMaterial({
    color: isOn ? 0x22c55e : 0xef4444,
    roughness: 0.35,
  });
  const knob = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 2.2), knobMat);
  knob.position.set(swX + (isOn ? -2.8 : 2.8), swY, swZ + 2.4);
  g.add(knob);

  const ledMat = new THREE.MeshStandardMaterial({
    color: isOn ? 0x22c55e : 0x1e293b,
    emissive: isOn ? 0x22c55e : 0x000000,
    emissiveIntensity: isOn ? 0.9 : 0,
    roughness: 0.25,
  });
  const ledDot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 12), ledMat);
  ledDot.position.set(swX, swY + 3.2, swZ);
  g.add(ledDot);

  // 7. Wire Exit Grommets & Red (+V) / Blue (GND) Soldered Jumper Ports at -X end
  const redCollarMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  const blueCollarMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const portY = floorH + 5.2;
  const posZ = -4.2;
  const negZ = 4.2;

  const grommetRed = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.8, 12), redCollarMat);
  grommetRed.rotation.z = Math.PI / 2;
  grommetRed.position.set(-w / 2 - 0.6, portY, posZ);
  g.add(grommetRed);

  const grommetBlue = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.8, 12), blueCollarMat);
  grommetBlue.rotation.z = Math.PI / 2;
  grommetBlue.position.set(-w / 2 - 0.6, portY, negZ);
  g.add(grommetBlue);

  const posSignal = isOn ? (slots === 2 ? 'VCC_3V3' : 'VCC_5V') : 'OFF';
  addPort(
    'pwr_pos',
    `Red +${volts}V Jumper${isOn ? '' : ' (OFF)'}`,
    0xef4444,
    [-w / 2 - 1.2, portY, posZ],
    [-1, 0, 0],
    {
      kind: 'dupont',
      sphereRadius: 1.35,
      pinMeta: {
        signal: posSignal,
        voltage: isOn ? volts : 0,
        poweredOn: isOn,
        solderedLead: true,
      },
    }
  );
  addPort('pwr_neg', 'Blue GND (-) Jumper', 0x2563eb, [-w / 2 - 1.2, portY, negZ], [-1, 0, 0], {
    kind: 'dupont',
    sphereRadius: 1.35,
    pinMeta: {
      signal: 'GND',
      voltage: 0,
      solderedLead: true,
    },
  });
}