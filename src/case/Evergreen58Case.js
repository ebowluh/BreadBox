import * as THREE from 'three';
import { DEFAULT_CASE_CONFIG, CASE_SURFACE_LABELS, getCasePreset } from './caseConfig.js';
import { buildCaseLiner } from './caseLiner.js';
import { buildCaseBase } from './caseBaseBuilder.js';
import { buildCaseLid, updateCaseClearanceBox } from './caseLidBuilder.js';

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

  setCasePreset(caseType) {
    const preset = getCasePreset(caseType);
    const keepLidAngle = this.config.lidAngleDeg;
    const keepViewMode = this.config.viewMode;
    const keepClearance = this.config.showClearanceBox;

    this.config = {
      ...DEFAULT_CASE_CONFIG,
      ...preset.config,
      lidAngleDeg: keepLidAngle,
      viewMode: keepViewMode,
      showClearanceBox: keepClearance,
      holes: {},
    };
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
    return holes.some((h) => uMax > h.uMin && uMin < h.uMax && vMax > h.vMin && vMin < h.vMax);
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
      caseStyle = 'molded_twist',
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
    const rOut = Math.min(Math.max(rawROut, wall + 1.5), outD / 2 - 2);
    const rIn = rOut - wall;
    const flatHalfW = Math.max(1, outW / 2 - rOut);
    const flatHalfD = Math.max(1, outD / 2 - rOut);
    const splitY = wall + baseH;

    const hasBottomFillet = rawChamferH > 0.5 && rawChamferInset > 0.5;
    const chamferH = hasBottomFillet ? Math.min(Math.max(3, rawChamferH), baseH * 0.35) : 0;
    const chamferInset = hasBottomFillet ? Math.min(Math.max(2, rawChamferInset), rIn * 0.55) : 0;
    const botOutW = outW - chamferInset * 2;
    const botOutD = outD - chamferInset * 2;
    const botInW = inW - chamferInset * 2;
    const botInD = inD - chamferInset * 2;
    const rOutBot = Math.max(2.5, rOut - chamferInset);
    const rInBot = Math.max(1.5, rIn - chamferInset);

    const hasCrownShoulder = rawLidCrownInset > 0.5;
    const lidSkirtH = hasCrownShoulder ? Math.min(Math.max(4, rawLidSkirtH), lidH - 3) : lidH;
    const crownInset = hasCrownShoulder ? Math.min(Math.max(2, rawLidCrownInset), rIn * 0.65) : 0;
    const roofOutW = outW - crownInset * 2;
    const roofOutD = outD - crownInset * 2;
    const rOutRoof = Math.max(2.5, rOut - crownInset);

    const filletSteps = 5;
    const wallMargin = 0.25;
    const fbRibPositions = [-31.0, 31.0, -70.0, 70.0].filter((rx) => Math.abs(rx) <= flatHalfW - 3);

    const buildParams = {
      caseStyle,
      inW,
      inD,
      outW,
      outD,
      baseH,
      lidH,
      wall,
      rOut,
      rIn,
      flatHalfW,
      flatHalfD,
      splitY,
      hasBottomFillet,
      chamferH,
      chamferInset,
      botOutW,
      botOutD,
      rOutBot,
      hasCrownShoulder,
      lidSkirtH,
      crownInset,
      roofOutW,
      roofOutD,
      rOutRoof,
      filletSteps,
      wallMargin,
      fbRibPositions,
    };

    buildCaseBase(this, buildParams);
    buildCaseLid(this, buildParams);

    if (linerT > 0.2 && caseStyle !== 'open_frame') {
      buildCaseLiner(this, {
        inW,
        inD,
        botInW,
        botInD,
        rIn,
        rInBot,
        splitY,
        chamferH,
        chamferInset,
        filletSteps: hasBottomFillet ? filletSteps : 1,
        wall,
        wallMargin,
        linerT,
        ribDepth,
      });
    }

    updateCaseClearanceBox(this);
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
    return wallThickness + (showLiner && linerThickness > 0 ? linerThickness : 0);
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
    const activeLiner = showLiner && linerThickness > 0;
    const subXY = activeLiner ? (linerThickness + linerRibDepth) * 2 : 0;
    const subZFloor = activeLiner ? linerThickness : 0;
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
    this.linerGroup.visible = visible && this.config.linerThickness > 0;
    updateCaseClearanceBox(this);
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