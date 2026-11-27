import * as THREE from 'three';

export const ANTENNA_VARIANTS = {
  articulated: { label: '2.4GHz Articulated Whip (108mm)', w: 20.0, d: 9.5, h: 108.0 },
  straight: { label: '2.4GHz Straight Whip (108mm)', w: 9.5, d: 9.5, h: 108.0 },
  stubby: { label: '2.4GHz Compact Stubby (50mm)', w: 10.5, d: 10.5, h: 50.0 },
  paddle: { label: '2.4GHz High-Gain Paddle (115mm)', w: 22.0, d: 18.0, h: 115.0 },
  highgain: { label: '2.4GHz 5dBi Long Whip (195mm)', w: 22.0, d: 11.0, h: 195.0 },
};

export const meta = {
  type: 'antenna24g',
  label: '2.4GHz RP-SMA Antenna',
  defaultName: '2.4GHz Antenna',
  defaultMount: 'base',
  dims: { w: 20.0, d: 9.5, h: 108.0, variant: 'articulated', hingeDeg: 90, rpSma: true },
};

function buildKnurledCollar(parent, length, radius, rpSma, matCache) {
  const { absDarkMat, brassMat, ptfeMat, steelMat, darkMat } = matCache;

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 24), absDarkMat);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(length / 2, 0, 0);
  parent.add(collar);

  // 24 Axial knurled grip ribs
  const ribGeo = new THREE.BoxGeometry(length * 0.76, 0.35, 0.45);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, absDarkMat);
    rib.position.set(length * 0.48, Math.cos(ang) * radius, Math.sin(ang) * radius);
    rib.rotation.x = ang;
    parent.add(rib);
  }

  // Front chamfered rim & hollow threaded cavity
  const cavity = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, 1.8, 16), steelMat);
  cavity.rotation.z = Math.PI / 2;
  cavity.position.set(0.85, 0, 0);
  parent.add(cavity);

  const innerWall = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 2.0, 16), darkMat);
  innerWall.rotation.z = Math.PI / 2;
  innerWall.position.set(0.8, 0, 0);
  parent.add(innerWall);

  // White PTFE dielectric disc + center gold pin (RP-SMA) or bore (SMA)
  const ptfe = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, 0.8, 14), ptfeMat);
  ptfe.rotation.z = Math.PI / 2;
  ptfe.position.set(1.45, 0, 0);
  parent.add(ptfe);

  if (rpSma) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 2.4, 10), brassMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(1.3, 0, 0);
    parent.add(pin);
  }
}

function buildWhipMast(parent, mastLen, baseR, tipR, matCache) {
  const { absMat, absDarkMat } = matCache;
  const tipCapR = tipR;
  const bodyLen = Math.max(12, mastLen - tipCapR);

  // Main tapered radome
  const body = new THREE.Mesh(new THREE.CylinderGeometry(tipR, baseR, bodyLen, 24), absMat);
  body.position.set(0, bodyLen / 2, 0);
  parent.add(body);

  // Characteristic dual circular grip grooves near tip
  const grooveY1 = bodyLen - 4.5;
  const grooveY2 = bodyLen - 6.8;
  [grooveY1, grooveY2].forEach((gy) => {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(tipR * 0.96, 0.34, 8, 24), absDarkMat);
    groove.rotation.x = Math.PI / 2;
    groove.position.set(0, gy, 0);
    parent.add(groove);
  });

  // Rounded hemispherical dome tip
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(tipCapR, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    absMat
  );
  dome.position.set(0, bodyLen, 0);
  parent.add(dome);
}

function buildPaddleMast(parent, mastLen, paddleW, matCache) {
  const { absMat, absDarkMat } = matCache;
  const thick = 5.4;
  const neckH = 12.0;

  // Tapered collar transition
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, neckH, 16), absDarkMat);
  neck.position.set(0, neckH / 2, 0);
  parent.add(neck);

  // Sculpted extruded paddle blade
  const bladeH = Math.max(30, mastLen - neckH);
  const hw = paddleW / 2;
  const r = 3.2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.55, 0);
  shape.lineTo(hw * 0.55, 0);
  shape.lineTo(hw, 12);
  shape.lineTo(hw, bladeH - r);
  shape.quadraticCurveTo(hw, bladeH, hw - r, bladeH);
  shape.lineTo(-hw + r, bladeH);
  shape.quadraticCurveTo(-hw, bladeH, -hw, bladeH - r);
  shape.lineTo(-hw, 12);
  shape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: thick - 1.2,
    bevelEnabled: true,
    bevelThickness: 0.6,
    bevelSize: 0.6,
    bevelSegments: 2,
    curveSegments: 8,
  });
  bladeGeo.translate(0, 0, -(thick - 1.2) / 2);
  const blade = new THREE.Mesh(bladeGeo, absMat);
  blade.position.set(0, neckH - 1.0, 0);
  parent.add(blade);

  // Subtle recessed cosmetic side channels
  [-thick / 2 - 0.05, thick / 2 + 0.05].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(paddleW * 0.42, bladeH * 0.65, 0.35), absDarkMat);
    rib.position.set(0, neckH + bladeH * 0.5, rz);
    parent.add(rib);
  });
}

export function build({ dims, group: g, addPort }) {
  const variant = dims.variant && ANTENNA_VARIANTS[dims.variant] ? dims.variant : 'articulated';
  const preset = ANTENNA_VARIANTS[variant];
  const h = dims.h ?? preset.h;
  const rpSma = dims.rpSma !== false;
  const hingeDeg = dims.hingeDeg ?? 90;

  const matCache = {
    absMat: new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.56, metalness: 0.06 }),
    absDarkMat: new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.64, metalness: 0.08 }),
    brassMat: new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 }),
    steelMat: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 }),
    ptfeMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    darkMat: new THREE.MeshStandardMaterial({ color: 0x060709, roughness: 0.88 }),
  };

  if (variant === 'straight' || variant === 'stubby') {
    // Upright inline antenna with SMA connector at bottom [0, 0, 0]
    const collarLen = 8.5;
    const collarR = variant === 'stubby' ? 5.0 : 4.6;
    const collarGroup = new THREE.Group();
    collarGroup.rotation.z = Math.PI / 2;
    buildKnurledCollar(collarGroup, collarLen, collarR, rpSma, matCache);
    g.add(collarGroup);

    const mastGroup = new THREE.Group();
    mastGroup.position.set(0, collarLen, 0);

    if (variant === 'stubby') {
      // Ribbed compact stubby radome
      const stubLen = Math.max(24, h - collarLen);
      const stubR = 4.9;
      const bodyLen = stubLen - stubR;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(stubR * 0.94, stubR, bodyLen, 24),
        matCache.absMat
      );
      body.position.set(0, bodyLen / 2, 0);
      mastGroup.add(body);

      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(stubR * 0.97, 0.32, 8, 24),
          matCache.absDarkMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 6.0 + i * 3.4, 0);
        mastGroup.add(ring);
      }

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(stubR * 0.94, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        matCache.absMat
      );
      dome.position.set(0, bodyLen, 0);
      mastGroup.add(dome);
    } else {
      buildWhipMast(mastGroup, Math.max(40, h - collarLen), 4.5, 3.3, matCache);
    }

    g.add(mastGroup);
    addPort('sma_base', 'RP-SMA Connector', 0xfacc15, [0, 0, 0], [0, -1, 0], {
      kind: 'sma',
      pinMeta: { signal: 'RF_2G4', impedance: 50 },
    });
    return;
  }

  // Articulated / Swivel variants ('articulated', 'paddle', 'highgain')
  const collarR = 4.6;
  const collarLen = 8.4;
  const hingeOffsetX = collarLen + 4.8;
  const hingeY = 4.8;
  const baseStartX = -hingeOffsetX;

  // Horizontal RP-SMA collar pointing -X
  const collarGroup = new THREE.Group();
  collarGroup.position.set(baseStartX, hingeY, 0);
  buildKnurledCollar(collarGroup, collarLen, collarR, rpSma, matCache);
  g.add(collarGroup);

  // Slotted swivel yoke extending from collar to hinge pin
  const yokeLen = 5.4;
  const yoke = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.3, yokeLen, 20),
    matCache.absDarkMat
  );
  yoke.rotation.z = Math.PI / 2;
  yoke.position.set(baseStartX + collarLen + yokeLen / 2 - 0.5, hingeY, 0);
  g.add(yoke);

  // Swivel knuckle pivot group at [0, hingeY, 0]
  const pivotGroup = new THREE.Group();
  pivotGroup.position.set(0, hingeY, 0);

  // Cylindrical knuckle barrel + metal hinge pin
  const knuckle = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 4.4, 8.6, 20),
    matCache.absDarkMat
  );
  knuckle.rotation.x = Math.PI / 2;
  pivotGroup.add(knuckle);

  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 8.9, 12),
    matCache.steelMat
  );
  pin.rotation.x = Math.PI / 2;
  pivotGroup.add(pin);

  // Rotate mast by hingeDeg (90 deg = standing upright +Y, 0 deg = straight along +X)
  const mastPivot = new THREE.Group();
  mastPivot.rotation.z = THREE.MathUtils.degToRad(hingeDeg - 90);

  // Lower base sleeve above knuckle
  const sleeveH = 15.0;
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(4.5, 4.4, sleeveH, 22),
    matCache.absDarkMat
  );
  sleeve.position.set(0, sleeveH / 2, 0);
  mastPivot.add(sleeve);

  const upperMast = new THREE.Group();
  upperMast.position.set(0, sleeveH - 1.0, 0);

  const remainLen = Math.max(35, h - hingeY - sleeveH + 1.0);
  if (variant === 'paddle') {
    buildPaddleMast(upperMast, remainLen, 16.5, matCache);
  } else if (variant === 'highgain') {
    // High-gain multi-stage whip with central phasing coil bulge
    const lowerSeg = remainLen * 0.42;
    const bulgeH = 14.0;
    const upperSeg = remainLen - lowerSeg - bulgeH;

    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.5, lowerSeg, 22), matCache.absMat);
    seg1.position.set(0, lowerSeg / 2, 0);
    upperMast.add(seg1);

    const bulge = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, bulgeH, 22), matCache.absDarkMat);
    bulge.position.set(0, lowerSeg + bulgeH / 2, 0);
    upperMast.add(bulge);

    const seg2Group = new THREE.Group();
    seg2Group.position.set(0, lowerSeg + bulgeH, 0);
    buildWhipMast(seg2Group, upperSeg, 3.7, 2.7, matCache);
    upperMast.add(seg2Group);
  } else {
    buildWhipMast(upperMast, remainLen, 4.4, 3.15, matCache);
  }

  mastPivot.add(upperMast);
  pivotGroup.add(mastPivot);
  g.add(pivotGroup);

  addPort('sma_base', 'RP-SMA Connector', 0xfacc15, [baseStartX, hingeY, 0], [-1, 0, 0], {
    kind: 'sma',
    pinMeta: { signal: 'RF_2G4', impedance: 50 },
  });
}