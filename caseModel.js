import * as THREE from 'three';
import {
  buildRectSlabWithHoles,
  buildCornerWallArc,
  buildRoundedPlateWithHoles,
} from './cutoutGeometry.js';

export const DEFAULT_CASE_CONFIG = {
  innerWidth: 205.7, // 8.1" max upper interior width
  innerDepth: 104.1, // 4.1" max upper interior depth
  baseInnerHeight: 92.2, // Deep base cavity matching IRL proportions
  lidInnerHeight: 17.0, // Shallow cap lid cavity (total = 109.2mm / 4.3")
  wallThickness: 3.2,
  cornerRadius: 26.0, // Large rounded corners matching IRL molded body
  baseChamferHeight: 11.5, // Smooth curved bottom corner fillet height
  baseChamferInset: 9.0, // Bottom floor inward rounding inset
  lidSkirtHeight: 8.0, // Short vertical lid rim before curved shoulder
  lidCrownInset: 7.5, // Inward rounding of lid crown shoulder
  linerThickness: 4.5, // Rubber boot base wall thickness
  linerRibDepth: 2.2, // Interior shock-absorbing flute depth
  showLiner: true,
  showClearanceBox: false,
  lidAngleDeg: 95,
  viewMode: 'clear',
  holes: {},
};

export const CASE_SURFACE_LABELS = {
  base_floor: 'Base Floor',
  base_front: 'Base Front Wall',
  base_back: 'Base Back Wall',
  base_left: 'Base Left Wall',
  base_right: 'Base Right Wall',
  lid_top: 'Lid Ceiling',
  lid_front: 'Lid Front Wall',
  lid_back: 'Lid Back Wall',
  lid_left: 'Lid Left Wall',
  lid_right: 'Lid Right Wall',
  liner_floor: 'Rubber Liner Floor',
  liner_front: 'Rubber Liner Front Wall',
  liner_back: 'Rubber Liner Back Wall',
  liner_left: 'Rubber Liner Left Wall',
  liner_right: 'Rubber Liner Right Wall',
};

function sampleRoundedRectPerimeter(width, depth, radius, cornerSegments = 10) {
  const halfW = width / 2;
  const halfD = depth / 2;
  const r = Math.max(0.5, Math.min(radius, halfW - 0.1, halfD - 0.1));
  const fw = halfW - r;
  const fd = halfD - r;
  const pts = [];

  // CCW when viewed from +Y (+X right, +Z front, -Z back)
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([fw + r * Math.sin(t), fd + r * Math.cos(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([fw + r * Math.cos(t), -fd - r * Math.sin(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([-fw - r * Math.sin(t), -fd - r * Math.cos(t)]);
  }
  for (let i = 0; i <= cornerSegments; i++) {
    const t = (i / cornerSegments) * (Math.PI * 0.5);
    pts.push([-fw - r * Math.cos(t), fd + r * Math.sin(t)]);
  }
  return pts;
}

function buildRoundedProfileStack(tiers, { capBottom = false, capTop = false, cornerSegments = 10 } = {}) {
  const outerRings = tiers.map((t) =>
    sampleRoundedRectPerimeter(t.outW, t.outD, t.rOut, cornerSegments)
  );
  const innerRings = tiers.map((t) =>
    sampleRoundedRectPerimeter(t.inW, t.inD, t.rIn, cornerSegments)
  );
  const n = outerRings[0].length;
  const m = tiers.length;

  const positions = [];
  const indices = [];
  const pushTri = (a, b, c) => indices.push(a, b, c);

  // 1. Outer curved surface across all tiers
  const outStart = positions.length / 3;
  for (let k = 0; k < m; k++) {
    const ring = outerRings[k];
    const y = tiers[k].y;
    for (let i = 0; i < n; i++) {
      positions.push(ring[i][0], y, ring[i][1]);
    }
  }
  for (let k = 0; k < m - 1; k++) {
    const row0 = outStart + k * n;
    const row1 = outStart + (k + 1) * n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(row0 + i, row0 + j, row1 + j);
      pushTri(row0 + i, row1 + j, row1 + i);
    }
  }

  // 2. Inner curved surface across all tiers
  const inStart = positions.length / 3;
  for (let k = 0; k < m; k++) {
    const ring = innerRings[k];
    const y = tiers[k].y;
    for (let i = 0; i < n; i++) {
      positions.push(ring[i][0], y, ring[i][1]);
    }
  }
  for (let k = 0; k < m - 1; k++) {
    const row0 = inStart + k * n;
    const row1 = inStart + (k + 1) * n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(row0 + i, row1 + j, row0 + j);
      pushTri(row0 + i, row1 + i, row1 + j);
    }
  }

  // 3. Optional bottom cap
  if (capBottom) {
    const botStart = positions.length / 3;
    const y = tiers[0].y;
    for (let i = 0; i < n; i++) positions.push(outerRings[0][i][0], y, outerRings[0][i][1]);
    for (let i = 0; i < n; i++) positions.push(innerRings[0][i][0], y, innerRings[0][i][1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(botStart + i, botStart + n + j, botStart + j);
      pushTri(botStart + i, botStart + n + i, botStart + n + j);
    }
  }

  // 4. Optional top cap
  if (capTop) {
    const topStart = positions.length / 3;
    const last = m - 1;
    const y = tiers[last].y;
    for (let i = 0; i < n; i++) positions.push(outerRings[last][i][0], y, outerRings[last][i][1]);
    for (let i = 0; i < n; i++) positions.push(innerRings[last][i][0], y, innerRings[last][i][1]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pushTri(topStart + i, topStart + j, topStart + n + j);
      pushTri(topStart + i, topStart + n + j, topStart + n + i);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRoundedWireEnvelope(tiers, cornerSegments = 10) {
  const vertices = [];
  const tierPts = tiers.map((tier) =>
    sampleRoundedRectPerimeter(tier.width, tier.depth, tier.radius, cornerSegments)
  );

  tiers.forEach((tier, tIdx) => {
    const pts = tierPts[tIdx];
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      vertices.push(pts[i][0], tier.y, pts[i][1]);
      vertices.push(pts[j][0], tier.y, pts[j][1]);
    }
  });

  const stride = cornerSegments + 1;
  const guideIndices = [
    0,
    stride - 1,
    stride,
    stride * 2 - 1,
    stride * 2,
    stride * 3 - 1,
    stride * 3,
    stride * 4 - 1,
  ];
  for (let tIdx = 0; tIdx < tiers.length - 1; tIdx++) {
    const p0 = tierPts[tIdx];
    const p1 = tierPts[tIdx + 1];
    const y0 = tiers[tIdx].y;
    const y1 = tiers[tIdx + 1].y;
    guideIndices.forEach((idx) => {
      vertices.push(p0[idx][0], y0, p0[idx][1]);
      vertices.push(p1[idx][0], y1, p1[idx][1]);
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

export class Evergreen58Case {
  constructor(initialConfig = {}) {
    this.config = {
      ...DEFAULT_CASE_CONFIG,
      ...initialConfig,
      holes: initialConfig.holes ? JSON.parse(JSON.stringify(initialConfig.holes)) : {},
    };
    this.root = new THREE.Group();
    this.baseGroup = new THREE.Group();
    this.lidPivot = new THREE.Group();
    this.lidContent = new THREE.Group();
    this.linerGroup = new THREE.Group();
    this.baseClearanceGroup = new THREE.Group();
    this.lidClearanceGroup = new THREE.Group();

    this.baseMountGroup = new THREE.Group();
    this.lidMountGroup = new THREE.Group();

    this.root.add(this.baseGroup);
    this.root.add(this.lidPivot);
    this.lidPivot.add(this.lidContent);
    this.lidPivot.add(this.lidMountGroup);
    this.lidContent.add(this.lidClearanceGroup);
    this.baseGroup.add(this.linerGroup);
    this.baseGroup.add(this.baseClearanceGroup);
    this.baseGroup.add(this.baseMountGroup);

    this.shellMeshes = [];
    this.shellEdgeLines = [];
    this.linerMeshes = [];
    this.linerEdgeLines = [];
    this.extraSolidMeshes = [];
    this.cuttableMeshes = [];

    this._createMaterials();
    this.rebuild();
  }

  _createMaterials() {
    this.polyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.48,
    });

    this.gasketMaterial = new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.85,
      metalness: 0.05,
    });

    this.linerMaterial = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.85,
      metalness: 0.05,
    });

    this.linerEdgeMaterial = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.55,
    });

    this.hardwareMaterial = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.75,
    });

    this.latchMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.55,
      roughness: 0.25,
    });
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.children && child.children.length > 0) {
        this._clearGroup(child);
      }
    }
  }

  _addShellMesh(geometry, parent, position = [0, 0, 0], rotY = 0, cutSurface = null, withEdges = true) {
    const mesh = new THREE.Mesh(geometry, this.polyMaterial);
    mesh.position.set(...position);
    mesh.rotation.y = rotY;
    if (cutSurface) {
      mesh.userData.cutSurface = cutSurface;
      this.cuttableMeshes.push(mesh);
    }
    parent.add(mesh);
    this.shellMeshes.push(mesh);

    if (withEdges) {
      const edgesGeo = new THREE.EdgesGeometry(geometry, 30);
      const lines = new THREE.LineSegments(edgesGeo, this.edgeMaterial);
      lines.position.set(...position);
      lines.rotation.y = rotY;
      lines.raycast = () => {};
      parent.add(lines);
      this.shellEdgeLines.push(lines);
    }

    return mesh;
  }

  _addLinerMesh(geometry, position = [0, 0, 0], rotY = 0, withEdges = true, cutSurface = null) {
    const mesh = new THREE.Mesh(geometry, this.linerMaterial);
    mesh.position.set(...position);
    mesh.rotation.y = rotY;
    if (cutSurface) {
      mesh.userData.cutSurface = cutSurface;
      this.cuttableMeshes.push(mesh);
    }
    this.linerGroup.add(mesh);
    this.linerMeshes.push(mesh);

    if (withEdges) {
      const edgesGeo = new THREE.EdgesGeometry(geometry, 30);
      const lines = new THREE.LineSegments(edgesGeo, this.linerEdgeMaterial);
      lines.position.set(...position);
      lines.rotation.y = rotY;
      lines.raycast = () => {};
      this.linerGroup.add(lines);
      this.linerEdgeLines.push(lines);
    }

    return mesh;
  }

  _getHoles(surfaceKey) {
    return (this.config.holes && this.config.holes[surfaceKey]) || [];
  }

  _isBlockedByHole(surfaceKey, uMin, uMax, vMin, vMax) {
    const holes = this._getHoles(surfaceKey);
    return holes.some(
      (h) => uMax > h.uMin && uMin < h.uMax && vMax > h.vMin && vMin < h.vMax
    );
  }

  addHole(surfaceKey, hole) {
    if (!this.config.holes) this.config.holes = {};
    if (!Array.isArray(this.config.holes[surfaceKey])) {
      this.config.holes[surfaceKey] = [];
    }
    this.config.holes[surfaceKey].push({
      uMin: hole.uMin,
      uMax: hole.uMax,
      vMin: hole.vMin,
      vMax: hole.vMax,
    });
    this.rebuild();
  }

  removeHole(surfaceKey, index) {
    if (!this.config.holes || !Array.isArray(this.config.holes[surfaceKey])) return;
    this.config.holes[surfaceKey].splice(index, 1);
    if (this.config.holes[surfaceKey].length === 0) {
      delete this.config.holes[surfaceKey];
    }
    this.rebuild();
  }

  clearAllHoles() {
    this.config.holes = {};
    this.rebuild();
  }

  getAllHolesList() {
    const list = [];
    if (!this.config.holes) return list;
    Object.entries(this.config.holes).forEach(([surfaceKey, arr]) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((hole, index) => {
        list.push({
          surfaceKey,
          label: CASE_SURFACE_LABELS[surfaceKey] || surfaceKey,
          index,
          hole,
        });
      });
    });
    return list;
  }

  getCuttableMeshes(targetFilter = 'auto') {
    return this.cuttableMeshes.filter((mesh) => {
      const cs = mesh.userData.cutSurface;
      if (!cs) return false;
      if (targetFilter === 'case' && cs.kind !== 'case') return false;
      if (targetFilter === 'liner' && cs.kind !== 'liner') return false;
      if (targetFilter === 'acrylic') return false;
      let cur = mesh;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });
  }

  _buildWallRingCorners(rIn, rOut, flatHalfW, flatHalfD, yMin, yMax, targetParent, addFn) {
    const corners = [
      { cx: flatHalfW, cz: flatHalfD, a0: 0, a1: Math.PI * 0.5 },
      { cx: -flatHalfW, cz: flatHalfD, a0: Math.PI * 0.5, a1: Math.PI },
      { cx: -flatHalfW, cz: -flatHalfD, a0: Math.PI, a1: Math.PI * 1.5 },
      { cx: flatHalfW, cz: -flatHalfD, a0: Math.PI * 1.5, a1: Math.PI * 2 },
    ];
    corners.forEach((c) => {
      const geo = buildCornerWallArc({
        cx: c.cx,
        cz: c.cz,
        rIn,
        rOut,
        yMin,
        yMax,
        angleStart: c.a0,
        angleEnd: c.a1,
      });
      if (targetParent) addFn(geo, targetParent);
      else addFn(geo);
    });
  }

  _buildLidCrownRib(rx, outD, lidSkirtH, lidH, wall, crownInset) {
    const halfD = outD / 2;
    const roofHalfD = halfD - crownInset;
    const topY = lidH + wall;
    const shoulderH = topY - lidSkirtH;
    const arcSteps = 5;

    const shape = new THREE.Shape();
    // Trace inner curve (flush with lid shell outer surface) front -> top -> back
    for (let i = 0; i <= arcSteps; i++) {
      const a = (i / arcSteps) * (Math.PI * 0.5);
      const z = halfD - crownInset * (1 - Math.cos(a));
      const y = lidSkirtH + shoulderH * Math.sin(a);
      if (i === 0) shape.moveTo(z, y);
      else shape.lineTo(z, y);
    }
    for (let i = arcSteps; i >= 0; i--) {
      const a = (i / arcSteps) * (Math.PI * 0.5);
      const z = -(halfD - crownInset * (1 - Math.cos(a)));
      const y = lidSkirtH + shoulderH * Math.sin(a);
      shape.lineTo(z, y);
    }

    // Trace outer proud rib profile back -> top -> front (sleek 1.1-2.2mm proud)
    const backOutOff = 2.4;
    const topOutOff = 1.0;
    for (let i = 0; i <= arcSteps; i++) {
      const a = (i / arcSteps) * (Math.PI * 0.5);
      const z = -(halfD + backOutOff - (crownInset + backOutOff - 0.8) * (1 - Math.cos(a)));
      const y = lidSkirtH + (shoulderH + topOutOff) * Math.sin(a);
      shape.lineTo(z, y);
    }
    for (let i = arcSteps; i >= 0; i--) {
      const a = (i / arcSteps) * (Math.PI * 0.5);
      const z = halfD + backOutOff - (crownInset + backOutOff - 0.8) * (1 - Math.cos(a));
      const y = lidSkirtH + (shoulderH + topOutOff) * Math.sin(a);
      shape.lineTo(z, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 4.4,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 1,
    });
    geo.rotateY(Math.PI / 2);
    geo.translate(rx - 2.2, 0, 0);
    return geo;
  }

  _buildFrontTwistLatch(lidShellGroup, outD, splitY) {
    const zFront = outD / 2;

    // 1. Central polycarbonate latch housing spanning lid-to-base split (swings with lid)
    const latchPlateGeo = new THREE.BoxGeometry(58, 20, 6.0);
    this._addShellMesh(latchPlateGeo, lidShellGroup, [0, -3.5, zFront + 3.0], 0, null, true);

    const guardGeo = new THREE.BoxGeometry(4.5, 21, 9.5);
    [-29, 29].forEach((gx) => {
      this._addShellMesh(guardGeo.clone(), lidShellGroup, [gx, -3.5, zFront + 4.75], 0, null, true);
    });
    guardGeo.dispose();

    const collarGeo = new THREE.CylinderGeometry(13.5, 14.5, 7.5, 28, 1, true);
    collarGeo.rotateX(Math.PI / 2);
    this._addShellMesh(collarGeo, lidShellGroup, [0, -4.5, zFront + 7.0], 0, null, true);

    // 2. Central black twist-lock / pressure-relief knob
    const dialBaseGeo = new THREE.CylinderGeometry(11.8, 12.2, 5.2, 28);
    dialBaseGeo.rotateX(Math.PI / 2);
    const dialBase = new THREE.Mesh(dialBaseGeo, this.gasketMaterial);
    dialBase.position.set(0, -4.5, zFront + 8.6);
    lidShellGroup.add(dialBase);
    this.extraSolidMeshes.push(dialBase);

    const knobHubGeo = new THREE.CylinderGeometry(6.0, 6.4, 2.6, 20);
    knobHubGeo.rotateX(Math.PI / 2);
    const knobHub = new THREE.Mesh(knobHubGeo, this.gasketMaterial);
    knobHub.position.set(0, -4.5, zFront + 11.8);
    lidShellGroup.add(knobHub);
    this.extraSolidMeshes.push(knobHub);

    const twistBarGeo = new THREE.BoxGeometry(19, 3.8, 2.6);
    const twistBar = new THREE.Mesh(twistBarGeo, this.gasketMaterial);
    twistBar.position.set(0, -4.5, zFront + 12.0);
    lidShellGroup.add(twistBar);
    this.extraSolidMeshes.push(twistBar);

    const valvePinGeo = new THREE.CylinderGeometry(1.8, 1.8, 1.8, 14);
    valvePinGeo.rotateX(Math.PI / 2);
    const valvePin = new THREE.Mesh(valvePinGeo, this.hardwareMaterial);
    valvePin.position.set(0, -4.5, zFront + 13.2);
    lidShellGroup.add(valvePin);
    this.extraSolidMeshes.push(valvePin);

    // 3. Mating base latch catch, padlock boss & flanking horizontal guard bars
    const catchGeo = new THREE.BoxGeometry(28, 7, 3.8);
    this._addShellMesh(catchGeo, this.baseGroup, [0, splitY - 10.5, zFront + 1.9], 0, null, true);

    const padlockBossGeo = new THREE.BoxGeometry(9.5, 6.0, 4.2);
    this._addShellMesh(padlockBossGeo, this.baseGroup, [-18, splitY - 8.5, zFront + 2.1], 0, null, true);

    const wingGuardGeo = new THREE.BoxGeometry(34, 4.5, 4.5);
    [-50.5, 50.5].forEach((wx) => {
      this._addShellMesh(wingGuardGeo.clone(), this.baseGroup, [wx, splitY - 6.0, zFront + 4.5], 0, null, true);
    });
    wingGuardGeo.dispose();
  }

  _buildSideCarryLoops(outW, splitY) {
    const armGeo = new THREE.BoxGeometry(6.5, 9.5, 4.5);
    const barGeo = new THREE.BoxGeometry(4.0, 9.5, 44.0);
    [-1, 1].forEach((dir) => {
      const xBase = dir * (outW / 2 + 3.0);
      [-19.5, 19.5].forEach((zPos) => {
        this._addShellMesh(
          armGeo.clone(),
          this.baseGroup,
          [xBase + dir * 3.0, splitY - 7.0, zPos],
          0,
          null,
          true
        );
      });
      this._addShellMesh(
        barGeo.clone(),
        this.baseGroup,
        [xBase + dir * 6.2, splitY - 7.0, 0],
        0,
        null,
        true
      );
    });
    armGeo.dispose();
    barGeo.dispose();
  }

  rebuild() {
    this.shellMeshes = [];
    this.shellEdgeLines = [];
    this.linerMeshes = [];
    this.linerEdgeLines = [];
    this.extraSolidMeshes = [];
    this.cuttableMeshes = [];

    const preservedBase = new Set([this.linerGroup, this.baseClearanceGroup, this.baseMountGroup]);
    [...this.baseGroup.children].forEach((c) => {
      if (!preservedBase.has(c)) {
        this.baseGroup.remove(c);
        this._clearGroup(c);
        if (c.geometry) c.geometry.dispose();
      }
    });

    const preservedLid = new Set([this.lidClearanceGroup]);
    [...this.lidContent.children].forEach((c) => {
      if (!preservedLid.has(c)) {
        this.lidContent.remove(c);
        this._clearGroup(c);
        if (c.geometry) c.geometry.dispose();
      }
    });

    this._clearGroup(this.linerGroup);
    this._clearGroup(this.baseClearanceGroup);
    this._clearGroup(this.lidClearanceGroup);

    const {
      innerWidth: inW,
      innerDepth: inD,
      baseInnerHeight: baseH,
      lidInnerHeight: lidH,
      wallThickness: wall,
      cornerRadius: rawROut,
      baseChamferHeight: rawChamferH,
      baseChamferInset: rawChamferInset,
      lidSkirtHeight: rawLidSkirtH,
      lidCrownInset: rawLidCrownInset,
      linerThickness: linerT,
      linerRibDepth: ribDepth = 2.2,
    } = this.config;

    const outW = inW + wall * 2;
    const outD = inD + wall * 2;
    const rOut = Math.min(Math.max(rawROut, wall + 2.0), outD / 2 - 4);
    const rIn = rOut - wall;
    const flatHalfW = Math.max(1, outW / 2 - rOut);
    const flatHalfD = Math.max(1, outD / 2 - rOut);
    const splitY = wall + baseH;

    const chamferH = Math.min(Math.max(3, rawChamferH), baseH * 0.35);
    const chamferInset = Math.min(Math.max(2, rawChamferInset), rIn * 0.55);
    const botOutW = outW - chamferInset * 2;
    const botOutD = outD - chamferInset * 2;
    const botInW = inW - chamferInset * 2;
    const botInD = inD - chamferInset * 2;
    const rOutBot = Math.max(4, rOut - chamferInset);
    const rInBot = Math.max(2, rIn - chamferInset);

    const lidSkirtH = Math.min(Math.max(4, rawLidSkirtH), lidH - 4);
    const crownInset = Math.min(Math.max(2, rawLidCrownInset), rIn * 0.65);
    const roofOutW = outW - crownInset * 2;
    const roofOutD = outD - crownInset * 2;
    const roofInW = inW - crownInset * 2;
    const roofInD = inD - crownInset * 2;
    const rOutRoof = Math.max(4, rOut - crownInset);
    const rInRoof = Math.max(2, rIn - crownInset);

    // 1. BASE FLOOR (inset footprint matching curved bottom fillet)
    const baseFloorGeo = buildRoundedPlateWithHoles({
      width: botOutW,
      depth: botOutD,
      yMin: 0,
      yMax: wall,
      radius: rOutBot,
      holes: this._getHoles('base_floor'),
    });
    this._addShellMesh(baseFloorGeo, this.baseGroup, [0, 0, 0], 0, {
      kind: 'case',
      surfaceKey: 'base_floor',
      label: CASE_SURFACE_LABELS.base_floor,
      axis: 'y',
      uMin: -botOutW / 2,
      uMax: botOutW / 2,
      vMin: -botOutD / 2,
      vMax: botOutD / 2,
      tMin: 0,
      tMax: wall,
    });

    // 1b. BASE LOWER CURVED FILLET SKIRT (multi-segment quarter-ellipse y = wall .. wall + chamferH)
    const filletSteps = 5;
    const baseFilletTiers = [];
    for (let k = 0; k <= filletSteps; k++) {
      const a = (k / filletSteps) * (Math.PI * 0.5);
      const inset = chamferInset * (1 - Math.sin(a));
      const y = wall + chamferH * (1 - Math.cos(a));
      baseFilletTiers.push({
        y,
        outW: outW - inset * 2,
        outD: outD - inset * 2,
        rOut: Math.max(4, rOut - inset),
        inW: inW - inset * 2,
        inD: inD - inset * 2,
        rIn: Math.max(2, rIn - inset),
      });
    }
    const baseChamferGeo = buildRoundedProfileStack(baseFilletTiers);
    this._addShellMesh(baseChamferGeo, this.baseGroup);

    // 2. BASE VERTICAL WALLS (4 cuttable flat walls + 4 large rounded corner arcs)
    const wallMargin = 0.25;
    const baseWallMinY = wall + chamferH;
    const baseWallDefs = [
      { key: 'base_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'base_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'base_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
      { key: 'base_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    ];
    baseWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: baseWallMinY,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: this._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      this._addShellMesh(geo, this.baseGroup, [0, 0, 0], w.rotY, {
        kind: 'case',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: baseWallMinY,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });

    this._buildWallRingCorners(
      rIn,
      rOut,
      flatHalfW,
      flatHalfD,
      baseWallMinY,
      splitY,
      this.baseGroup,
      (geo, parent) => this._addShellMesh(geo, parent)
    );

    // 2b. UPPER RIM BUMPER COLLAR
    const collarH = 11.5;
    const collarT = 3.2;
    const collarY0 = splitY - collarH;
    baseWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: collarY0,
        vMax: splitY,
        tMin: w.tMax,
        tMax: w.tMax + collarT,
        holes: this._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      this._addShellMesh(geo, this.baseGroup, [0, 0, 0], w.rotY);
    });
    this._buildWallRingCorners(
      rOut,
      rOut + collarT,
      flatHalfW,
      flatHalfD,
      collarY0,
      splitY,
      this.baseGroup,
      (geo, parent) => this._addShellMesh(geo, parent)
    );

    // 3. WATERPROOF O-RING GASKET
    const gasketY0 = splitY - 0.8;
    const gasketY1 = splitY + 1.4;
    const gasketDefs = [
      { key: 'base_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2 - 0.5, tMax: outD / 2 - 0.5 },
      { key: 'base_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2 - 0.5, tMax: outD / 2 - 0.5 },
      { key: 'base_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2 - 0.5, tMax: outW / 2 - 0.5 },
      { key: 'base_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2 - 0.5, tMax: outW / 2 - 0.5 },
    ];
    gasketDefs.forEach((g) => {
      const geo = buildRectSlabWithHoles({
        uMin: -g.halfU,
        uMax: g.halfU,
        vMin: gasketY0,
        vMax: gasketY1,
        tMin: g.tMin,
        tMax: g.tMax,
        holes: this._getHoles(g.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      const m = new THREE.Mesh(geo, this.gasketMaterial);
      m.rotation.y = g.rotY;
      this.baseGroup.add(m);
      this.extraSolidMeshes.push(m);
    });
    this._buildWallRingCorners(
      rIn - 0.5,
      rOut - 0.5,
      flatHalfW,
      flatHalfD,
      gasketY0,
      gasketY1,
      this.baseGroup,
      (geo, parent) => {
        const m = new THREE.Mesh(geo, this.gasketMaterial);
        parent.add(m);
        this.extraSolidMeshes.push(m);
      }
    );

    // 4. EXTERIOR VERTICAL RIBS (4 on front/back, 2 on each side aligned with handle ears)
    const ribV0 = baseWallMinY - 1.5;
    const ribV1 = collarY0;
    const fbRibPositions = [-31.0, 31.0, -70.0, 70.0].filter(
      (rx) => Math.abs(rx) <= flatHalfW - 3
    );
    fbRibPositions.forEach((rx) => {
      [
        { key: 'base_front', rotY: 0, u: rx },
        { key: 'base_back', rotY: Math.PI, u: -rx },
      ].forEach((side) => {
        const ribGeo = buildRectSlabWithHoles({
          uMin: side.u - 2.2,
          uMax: side.u + 2.2,
          vMin: ribV0,
          vMax: ribV1,
          tMin: outD / 2,
          tMax: outD / 2 + collarT,
          holes: this._getHoles(side.key),
        });
        this._addShellMesh(ribGeo, this.baseGroup, [0, 0, 0], side.rotY);
      });
    });

    [-19.5, 19.5].forEach((rz) => {
      [
        { key: 'base_right', rotY: Math.PI / 2, u: -rz },
        { key: 'base_left', rotY: -Math.PI / 2, u: rz },
      ].forEach((side) => {
        const ribGeo = buildRectSlabWithHoles({
          uMin: side.u - 2.2,
          uMax: side.u + 2.2,
          vMin: ribV0,
          vMax: ribV1,
          tMin: outW / 2,
          tMax: outW / 2 + collarT,
          holes: this._getHoles(side.key),
        });
        this._addShellMesh(ribGeo, this.baseGroup, [0, 0, 0], side.rotY);
      });
    });

    // 5. SIDE LANYARD / CARRY HANDLE LOOPS
    this._buildSideCarryLoops(outW, splitY);

    // 6. REAR HINGES & LID PIVOT
    this.lidPivot.position.set(0, splitY, -outD / 2);
    const hingePinGeo = new THREE.CylinderGeometry(3.0, 3.0, 27, 16);
    hingePinGeo.rotateZ(Math.PI / 2);
    const hingeEarGeo = new THREE.BoxGeometry(6.5, 11.5, 10.5);
    const hingeGussetGeo = new THREE.BoxGeometry(6.5, 11.5, 5.5);
    [-inW * 0.27, inW * 0.27].forEach((hx) => {
      const pin = new THREE.Mesh(hingePinGeo, this.hardwareMaterial);
      pin.position.set(hx, splitY, -outD / 2 - 4.2);
      this.baseGroup.add(pin);
      this.extraSolidMeshes.push(pin);

      [-10.0, 10.0].forEach((offset) => {
        this._addShellMesh(
          hingeEarGeo.clone(),
          this.baseGroup,
          [hx + offset, splitY - 5.75, -outD / 2 - 4.2],
          0,
          null,
          true
        );
        this._addShellMesh(
          hingeGussetGeo.clone(),
          this.baseGroup,
          [hx + offset, splitY - 15.5, -outD / 2 - 2.75],
          0,
          null,
          true
        );
      });
    });
    hingePinGeo.dispose();
    hingeEarGeo.dispose();
    hingeGussetGeo.dispose();

    // 7. LID SHELL (low-profile skirt + smooth curved shoulder + flat roof + sleek ribs + central latch)
    const lidShellGroup = new THREE.Group();
    lidShellGroup.position.set(0, 0, outD / 2);
    this.lidContent.add(lidShellGroup);

    const lidWallDefs = [
      { key: 'lid_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'lid_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'lid_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
      { key: 'lid_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    ];
    lidWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: 0,
        vMax: lidSkirtH,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: this._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      this._addShellMesh(geo, lidShellGroup, [0, 0, 0], w.rotY, {
        kind: 'case',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: 0,
        vMax: lidSkirtH,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });

    this._buildWallRingCorners(
      rIn,
      rOut,
      flatHalfW,
      flatHalfD,
      0,
      lidSkirtH,
      lidShellGroup,
      (geo, parent) => this._addShellMesh(geo, parent)
    );

    // Lid bottom rim lip flare
    const lidLipH = 5.0;
    const lidLipT = 2.4;
    lidWallDefs.forEach((w) => {
      const lipGeo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: 0,
        vMax: lidLipH,
        tMin: w.tMax,
        tMax: w.tMax + lidLipT,
        holes: this._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      this._addShellMesh(lipGeo, lidShellGroup, [0, 0, 0], w.rotY);
    });
    this._buildWallRingCorners(
      rOut,
      rOut + lidLipT,
      flatHalfW,
      flatHalfD,
      0,
      lidLipH,
      lidShellGroup,
      (geo, parent) => this._addShellMesh(geo, parent)
    );

    // Lid smooth quarter-ellipse curved shoulder (lidSkirtH -> lidH)
    const lidShoulderSteps = 5;
    const lidCrownTiers = [];
    for (let k = 0; k <= lidShoulderSteps; k++) {
      const a = (k / lidShoulderSteps) * (Math.PI * 0.5);
      const inset = crownInset * (1 - Math.cos(a));
      const y = lidSkirtH + (lidH - lidSkirtH) * Math.sin(a);
      lidCrownTiers.push({
        y,
        outW: outW - inset * 2,
        outD: outD - inset * 2,
        rOut: Math.max(4, rOut - inset),
        inW: inW - inset * 2,
        inD: inD - inset * 2,
        rIn: Math.max(2, rIn - inset),
      });
    }
    const lidCrownGeo = buildRoundedProfileStack(lidCrownTiers);
    this._addShellMesh(lidCrownGeo, lidShellGroup);

    // Lid top ceiling plate (cuttable within flat crown plateau)
    const lidTopGeo = buildRoundedPlateWithHoles({
      width: roofOutW,
      depth: roofOutD,
      yMin: lidH,
      yMax: lidH + wall,
      radius: rOutRoof,
      holes: this._getHoles('lid_top'),
    });
    this._addShellMesh(lidTopGeo, lidShellGroup, [0, 0, 0], 0, {
      kind: 'case',
      surfaceKey: 'lid_top',
      label: CASE_SURFACE_LABELS.lid_top,
      axis: 'y',
      uMin: -roofOutW / 2,
      uMax: roofOutW / 2,
      vMin: -roofOutD / 2,
      vMax: roofOutD / 2,
      tMin: lidH,
      tMax: lidH + wall,
    });

    // Lid hinge knuckles
    const lidKnuckleGeo = new THREE.BoxGeometry(12.5, 9.5, 10.0);
    [-inW * 0.27, inW * 0.27].forEach((hx) => {
      this._addShellMesh(
        lidKnuckleGeo.clone(),
        lidShellGroup,
        [hx, 3.0, -outD / 2 - 4.2],
        0,
        null,
        true
      );
    });
    lidKnuckleGeo.dispose();

    // Lid vertical + sleek curved crown ribs
    fbRibPositions.forEach((rx) => {
      [
        { key: 'lid_front', rotY: 0, u: rx },
        { key: 'lid_back', rotY: Math.PI, u: -rx },
      ].forEach((side) => {
        const ribGeo = buildRectSlabWithHoles({
          uMin: side.u - 2.2,
          uMax: side.u + 2.2,
          vMin: lidLipH,
          vMax: lidSkirtH,
          tMin: outD / 2,
          tMax: outD / 2 + lidLipT,
          holes: this._getHoles(side.key),
        });
        this._addShellMesh(ribGeo, lidShellGroup, [0, 0, 0], side.rotY);
      });

      if (!this._isBlockedByHole('lid_top', rx - 2.5, rx + 2.5, -roofOutD / 2, roofOutD / 2)) {
        const archGeo = this._buildLidCrownRib(rx, outD, lidSkirtH, lidH, wall, crownInset);
        this._addShellMesh(archGeo, lidShellGroup, [0, 0, 0], 0, null, true);
      }
    });

    // Single central twist-lock latch + pressure valve on lid front
    this._buildFrontTwistLatch(lidShellGroup, outD, splitY);

    // 8. RUBBER BOOT LINER (smooth curved bottom fillet aligned to outer shell + perimeter shock flutes)
    const linerGap = 0.4;
    const linerOutW = inW - linerGap * 2;
    const linerOutD = inD - linerGap * 2;
    const linerInW = linerOutW - linerT * 2;
    const linerInD = linerOutD - linerT * 2;
    const linerROut = Math.max(linerT + 1.5, rIn - linerGap);
    const linerRIn = Math.max(2.0, linerROut - linerT);
    const linerFlatHalfW = Math.max(1, linerOutW / 2 - linerROut);
    const linerFlatHalfD = Math.max(1, linerOutD / 2 - linerROut);
    const linerWallTop = splitY - 1.5;

    const linerBotOutW = botInW - linerGap * 2;
    const linerBotOutD = botInD - linerGap * 2;
    const linerBotROut = Math.max(linerT + 1.0, rInBot - linerGap);

    // Liner floor (sits flush inside curved bottom fillet)
    const linerFloorGeo = buildRoundedPlateWithHoles({
      width: linerBotOutW,
      depth: linerBotOutD,
      yMin: wall,
      yMax: wall + linerT,
      radius: linerBotROut,
      holes: this._getHoles('liner_floor'),
    });
    this._addLinerMesh(linerFloorGeo, [0, 0, 0], 0, true, {
      kind: 'liner',
      surfaceKey: 'liner_floor',
      label: CASE_SURFACE_LABELS.liner_floor,
      axis: 'y',
      uMin: -linerBotOutW / 2,
      uMax: linerBotOutW / 2,
      vMin: -linerBotOutD / 2,
      vMax: linerBotOutD / 2,
      tMin: wall,
      tMax: wall + linerT,
    });

    // Liner curved bottom fillet transition (quarter-ellipse aligned to outer shell)
    const linerChamferTopY = wall + linerT + chamferH;
    const linerFilletTiers = [];
    for (let k = 0; k <= filletSteps; k++) {
      const a = (k / filletSteps) * (Math.PI * 0.5);
      const inset = chamferInset * (1 - Math.sin(a));
      const y = wall + linerT + chamferH * (1 - Math.cos(a));
      const curOutW = linerOutW - inset * 2;
      const curOutD = linerOutD - inset * 2;
      const curROut = Math.max(linerT + 1.0, linerROut - inset);
      linerFilletTiers.push({
        y,
        outW: curOutW,
        outD: curOutD,
        rOut: curROut,
        inW: curOutW - linerT * 2,
        inD: curOutD - linerT * 2,
        rIn: Math.max(1.5, curROut - linerT),
      });
    }
    const linerChamferGeo = buildRoundedProfileStack(linerFilletTiers);
    this._addLinerMesh(linerChamferGeo, [0, 0, 0], 0, true);

    // Liner vertical flat walls (cuttable) + rounded corner arcs
    const linerWallDefs = [
      { key: 'liner_front', rotY: 0, halfU: linerFlatHalfW, tMin: linerInD / 2, tMax: linerOutD / 2 },
      { key: 'liner_back', rotY: Math.PI, halfU: linerFlatHalfW, tMin: linerInD / 2, tMax: linerOutD / 2 },
      { key: 'liner_right', rotY: Math.PI / 2, halfU: linerFlatHalfD, tMin: linerInW / 2, tMax: linerOutW / 2 },
      { key: 'liner_left', rotY: -Math.PI / 2, halfU: linerFlatHalfD, tMin: linerInW / 2, tMax: linerOutW / 2 },
    ];
    linerWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: linerChamferTopY,
        vMax: linerWallTop,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: this._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      this._addLinerMesh(geo, [0, 0, 0], w.rotY, true, {
        kind: 'liner',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: linerChamferTopY,
        vMax: linerWallTop,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });

    this._buildWallRingCorners(
      linerRIn,
      linerROut,
      linerFlatHalfW,
      linerFlatHalfD,
      linerChamferTopY,
      linerWallTop,
      null,
      (geo) => this._addLinerMesh(geo, [0, 0, 0], 0, true)
    );

    // Liner vertical rounded shock-absorbing flutes (all walls + corners)
    const fluteV0 = linerChamferTopY + 1.5;
    const fluteV1 = linerWallTop - 2.0;
    const fluteH = fluteV1 - fluteV0;
    if (fluteH > 2 && ribDepth > 0.2) {
      const fluteR = Math.max(1.4, ribDepth);
      const fluteGeo = new THREE.CylinderGeometry(fluteR, fluteR, fluteH, 10);
      const fluteMidY = (fluteV0 + fluteV1) * 0.5;
      const flutePitch = 13.5;

      const fbCount = Math.max(1, Math.floor((linerFlatHalfW * 2 - 8) / flutePitch));
      for (let i = -fbCount / 2; i <= fbCount / 2; i++) {
        const u = i * flutePitch;
        if (!this._isBlockedByHole('liner_front', u - fluteR, u + fluteR, fluteV0, fluteV1)) {
          this._addLinerMesh(fluteGeo.clone(), [u, fluteMidY, linerInD / 2 - 0.1], 0, false);
        }
        if (!this._isBlockedByHole('liner_back', -u - fluteR, -u + fluteR, fluteV0, fluteV1)) {
          this._addLinerMesh(fluteGeo.clone(), [u, fluteMidY, -linerInD / 2 + 0.1], 0, false);
        }
      }

      const lrCount = Math.max(1, Math.floor((linerFlatHalfD * 2 - 8) / flutePitch));
      for (let i = -lrCount / 2; i <= lrCount / 2; i++) {
        const z = i * flutePitch;
        if (!this._isBlockedByHole('liner_right', -z - fluteR, -z + fluteR, fluteV0, fluteV1)) {
          this._addLinerMesh(fluteGeo.clone(), [linerInW / 2 - 0.1, fluteMidY, z], 0, false);
        }
        if (!this._isBlockedByHole('liner_left', z - fluteR, z + fluteR, fluteV0, fluteV1)) {
          this._addLinerMesh(fluteGeo.clone(), [-linerInW / 2 + 0.1, fluteMidY, z], 0, false);
        }
      }

      const cornerCenters = [
        [linerFlatHalfW, linerFlatHalfD, 0],
        [-linerFlatHalfW, linerFlatHalfD, Math.PI * 0.5],
        [-linerFlatHalfW, -linerFlatHalfD, Math.PI],
        [linerFlatHalfW, -linerFlatHalfD, Math.PI * 1.5],
      ];
      cornerCenters.forEach(([cx, cz, a0]) => {
        [0.33, 0.67].forEach((frac) => {
          const ang = a0 + frac * (Math.PI * 0.5);
          const fx = cx + (linerRIn - 0.1) * Math.cos(ang);
          const fz = cz + (linerRIn - 0.1) * Math.sin(ang);
          this._addLinerMesh(fluteGeo.clone(), [fx, fluteMidY, fz], 0, false);
        });
      });

      fluteGeo.dispose();
    }

    this._updateClearanceBox();
    this.setLidAngle(this.config.lidAngleDeg);
    this.setShowLiner(this.config.showLiner);
    this.setShowClearanceBox(this.config.showClearanceBox);
    this.setViewMode(this.config.viewMode);
  }

  getOuterDepth() {
    return this.config.innerDepth + this.config.wallThickness * 2;
  }

  getInnerFloorY() {
    const { wallThickness, linerThickness, showLiner } = this.config;
    return wallThickness + (showLiner ? linerThickness : 0);
  }

  getUsableDimensions() {
    const {
      innerWidth,
      innerDepth,
      baseInnerHeight,
      lidInnerHeight,
      linerThickness,
      linerRibDepth = 2.2,
      showLiner,
    } = this.config;
    const subXY = showLiner ? (linerThickness + linerRibDepth) * 2 : 0;
    const subZFloor = showLiner ? linerThickness : 0;
    const usableBaseH = Math.max(0, baseInnerHeight - subZFloor);
    return {
      width: Math.max(0, innerWidth - subXY),
      depth: Math.max(0, innerDepth - subXY),
      baseHeight: usableBaseH,
      lidHeight: lidInnerHeight,
      totalHeight: usableBaseH + lidInnerHeight,
    };
  }

  setLidAngle(deg) {
    this.config.lidAngleDeg = deg;
    this.lidPivot.rotation.x = -THREE.MathUtils.degToRad(deg);
  }

  setShowLiner(visible) {
    this.config.showLiner = visible;
    this.linerGroup.visible = visible;
    this._updateClearanceBox();
  }

  _updateClearanceBox() {
    this._clearGroup(this.baseClearanceGroup);
    this._clearGroup(this.lidClearanceGroup);

    const usable = this.getUsableDimensions();
    const {
      innerWidth,
      innerDepth,
      wallThickness,
      cornerRadius,
      baseChamferHeight,
      baseChamferInset,
      lidSkirtHeight,
      lidCrownInset,
      lidInnerHeight,
      linerThickness,
      linerRibDepth = 2.2,
      showLiner,
    } = this.config;
    const outD = this.getOuterDepth();
    const rOut = Math.min(Math.max(cornerRadius, wallThickness + 2.0), outD / 2 - 4);
    const rIn = rOut - wallThickness;
    const chamferH = Math.min(Math.max(3, baseChamferHeight), this.config.baseInnerHeight * 0.35);
    const chamferInset = Math.min(Math.max(2, baseChamferInset), rIn * 0.55);
    const linerClearR = showLiner
      ? Math.max(2.0, rIn - 0.4 - linerThickness - linerRibDepth)
      : rIn;

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });

    // 1. Base contoured usable clearance envelope (rounded corners + curved bottom fillet)
    if (usable.width > 0 && usable.baseHeight > 0 && usable.depth > 0) {
      const floorY = this.getInnerFloorY();
      const topY = floorY + usable.baseHeight;
      const baseTiers = [];
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * (Math.PI * 0.5);
        const inset = chamferInset * (1 - Math.sin(a));
        const y = Math.min(topY, floorY + chamferH * (1 - Math.cos(a)));
        baseTiers.push({
          y,
          width: Math.max(4, usable.width - inset * 2),
          depth: Math.max(4, usable.depth - inset * 2),
          radius: Math.max(2, linerClearR - inset),
        });
      }
      baseTiers.push({
        y: topY,
        width: usable.width,
        depth: usable.depth,
        radius: linerClearR,
      });

      const baseWire = new THREE.LineSegments(buildRoundedWireEnvelope(baseTiers), lineMat);
      baseWire.raycast = () => {};
      this.baseClearanceGroup.add(baseWire);
    }

    // 2. Lid contoured usable clearance envelope (rounded corners + curved shallow shoulder)
    if (innerWidth > 0 && lidInnerHeight > 0 && innerDepth > 0) {
      const lidSkirtH = Math.min(Math.max(4, lidSkirtHeight), lidInnerHeight - 4);
      const crownInset = Math.min(Math.max(2, lidCrownInset), rIn * 0.65);
      const lidTiers = [{ y: 0, width: innerWidth, depth: innerDepth, radius: rIn }];
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * (Math.PI * 0.5);
        const inset = crownInset * (1 - Math.cos(a));
        const y = lidSkirtH + (lidInnerHeight - lidSkirtH) * Math.sin(a);
        lidTiers.push({
          y,
          width: Math.max(4, innerWidth - inset * 2),
          depth: Math.max(4, innerDepth - inset * 2),
          radius: Math.max(2, rIn - inset),
        });
      }

      const lidWire = new THREE.LineSegments(buildRoundedWireEnvelope(lidTiers), lineMat.clone());
      lidWire.raycast = () => {};
      lidWire.position.set(0, 0, outD / 2);
      this.lidClearanceGroup.add(lidWire);
    }
  }

  setShowClearanceBox(visible) {
    this.config.showClearanceBox = visible;
    const show = visible && this.config.viewMode !== 'clear-no-outline';
    this.baseClearanceGroup.visible = show;
    this.lidClearanceGroup.visible = show;
  }

  setViewMode(mode) {
    this.config.viewMode = mode;

    if (mode === 'clear' || mode === 'clear-no-outline') {
      this.polyMaterial.opacity = 0.22;
      this.edgeMaterial.opacity = 0.48;
      this.shellMeshes.forEach((m) => (m.visible = true));
      this.shellEdgeLines.forEach((l) => (l.visible = mode === 'clear'));

      this.linerMaterial.transparent = false;
      this.linerMaterial.opacity = 1.0;
      this.linerMaterial.depthWrite = true;
      this.linerMaterial.needsUpdate = true;
      this.linerMeshes.forEach((m) => (m.visible = true));
      this.linerEdgeLines.forEach((l) => (l.visible = false));

      this.gasketMaterial.transparent = false;
      this.gasketMaterial.opacity = 1.0;
      this.gasketMaterial.depthWrite = true;
      this.gasketMaterial.needsUpdate = true;

      this.latchMaterial.opacity = 0.55;
      this.latchMaterial.depthWrite = true;
      this.latchMaterial.needsUpdate = true;

      this.extraSolidMeshes.forEach((m) => (m.visible = true));
    } else if (mode === 'xray') {
      this.polyMaterial.opacity = 0.08;
      this.edgeMaterial.opacity = 0.85;
      this.shellMeshes.forEach((m) => (m.visible = true));
      this.shellEdgeLines.forEach((l) => (l.visible = true));

      this.linerMaterial.transparent = true;
      this.linerMaterial.opacity = 0.16;
      this.linerMaterial.depthWrite = false;
      this.linerMaterial.needsUpdate = true;
      this.linerMeshes.forEach((m) => (m.visible = true));
      this.linerEdgeMaterial.opacity = 0.5;
      this.linerEdgeLines.forEach((l) => (l.visible = true));

      this.gasketMaterial.transparent = true;
      this.gasketMaterial.opacity = 0.2;
      this.gasketMaterial.depthWrite = false;
      this.gasketMaterial.needsUpdate = true;

      this.latchMaterial.opacity = 0.15;
      this.latchMaterial.depthWrite = false;
      this.latchMaterial.needsUpdate = true;

      this.extraSolidMeshes.forEach((m) => (m.visible = true));
    } else if (mode === 'wire') {
      this.shellMeshes.forEach((m) => (m.visible = false));
      this.edgeMaterial.opacity = 0.95;
      this.shellEdgeLines.forEach((l) => (l.visible = true));

      this.linerMeshes.forEach((m) => (m.visible = false));
      this.linerEdgeMaterial.opacity = 0.75;
      this.linerEdgeLines.forEach((l) => (l.visible = true));

      this.extraSolidMeshes.forEach((m) => (m.visible = false));
    }

    this.setShowClearanceBox(this.config.showClearanceBox);
  }
}