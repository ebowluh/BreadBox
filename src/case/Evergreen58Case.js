import * as THREE from 'three';
import { buildRectSlabWithHoles, buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { DEFAULT_CASE_CONFIG, CASE_SURFACE_LABELS, getCasePreset } from './caseConfig.js';
import {
  buildRoundedProfileStack,
  buildRoundedWireEnvelope,
  buildWallRingCorners,
  buildLidCrownRib,
  buildFrontTwistLatch,
  buildDualFrontLatches,
  buildSideCarryLoops,
} from './caseGeometry.js';
import { buildCaseLiner } from './caseLiner.js';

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

    // 1. Base floor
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

    const filletSteps = 5;
    if (hasBottomFillet) {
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
      this._addShellMesh(buildRoundedProfileStack(baseFilletTiers), this.baseGroup);
    }

    const wallMargin = 0.25;
    const baseWallMinY = wall + chamferH;
    const baseWallDefs = [
      { key: 'base_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'base_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'base_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
      { key: 'base_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    ];

    if (caseStyle === 'open_frame') {
      // Open-Frame Industrial Rig: corner extrusion posts + top rim rails
      const postGeo = new THREE.BoxGeometry(wall * 2.2, baseH, wall * 2.2);
      const railOffsetW = inW / 2 + wall * 0.5;
      const railOffsetD = inD / 2 + wall * 0.5;
      [
        [-railOffsetW, -railOffsetD],
        [railOffsetW, -railOffsetD],
        [-railOffsetW, railOffsetD],
        [railOffsetW, railOffsetD],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, this.hardwareMaterial);
        post.position.set(px, wall + baseH / 2, pz);
        this.baseGroup.add(post);
        this.extraSolidMeshes.push(post);
      });
      postGeo.dispose();

      // Top rim beams (cuttable low-profile rails)
      const railH = Math.min(10, baseH * 0.3);
      baseWallDefs.forEach((w) => {
        const geo = buildRectSlabWithHoles({
          uMin: -w.halfU,
          uMax: w.halfU,
          vMin: splitY - railH,
          vMax: splitY,
          tMin: w.tMin,
          tMax: w.tMax,
          holes: this._getHoles(w.key),
        });
        this._addShellMesh(geo, this.baseGroup, [0, 0, 0], w.rotY, {
          kind: 'case',
          surfaceKey: w.key,
          label: CASE_SURFACE_LABELS[w.key],
          axis: 'z',
          uMin: -w.halfU + wallMargin,
          uMax: w.halfU - wallMargin,
          vMin: splitY - railH,
          vMax: splitY,
          tMin: w.tMin,
          tMax: w.tMax,
        });
      });
    } else {
      // Solid Enclosed Base Walls + Rounded Corners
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

      buildWallRingCorners(rIn, rOut, flatHalfW, flatHalfD, baseWallMinY, splitY, this.baseGroup, (geo, parent) =>
        this._addShellMesh(geo, parent)
      );
    }

    const fbRibPositions = [-31.0, 31.0, -70.0, 70.0].filter((rx) => Math.abs(rx) <= flatHalfW - 3);

    if (caseStyle === 'molded_twist' || caseStyle === 'dual_latch') {
      const collarH = Math.min(11.5, baseH * 0.25);
      const collarT = caseStyle === 'dual_latch' ? 3.8 : 3.2;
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
      buildWallRingCorners(
        rOut,
        rOut + collarT,
        flatHalfW,
        flatHalfD,
        collarY0,
        splitY,
        this.baseGroup,
        (geo, parent) => this._addShellMesh(geo, parent)
      );

      // Waterproof O-ring gasket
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
      buildWallRingCorners(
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

      // Exterior vertical ribs
      const ribV0 = baseWallMinY - 1.0;
      const ribV1 = collarY0;
      if (ribV1 - ribV0 > 4) {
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
      }

      if (caseStyle === 'molded_twist') {
        buildSideCarryLoops(this, outW, splitY);
      }
    }

    // 6. Rear Hinges & Lid Pivot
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
        this._addShellMesh(hingeEarGeo.clone(), this.baseGroup, [hx + offset, splitY - 5.75, -outD / 2 - 4.2], 0, null, true);
        if (baseH > 26) {
          this._addShellMesh(hingeGussetGeo.clone(), this.baseGroup, [hx + offset, splitY - 15.5, -outD / 2 - 2.75], 0, null, true);
        }
      });
    });
    hingePinGeo.dispose();
    hingeEarGeo.dispose();
    hingeGussetGeo.dispose();

    // 7. Lid Shell
    const lidShellGroup = new THREE.Group();
    lidShellGroup.position.set(0, 0, outD / 2);
    this.lidContent.add(lidShellGroup);

    const lidWallDefs = [
      { key: 'lid_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'lid_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
      { key: 'lid_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
      { key: 'lid_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    ];

    if (caseStyle !== 'open_frame') {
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

      buildWallRingCorners(rIn, rOut, flatHalfW, flatHalfD, 0, lidSkirtH, lidShellGroup, (geo, parent) =>
        this._addShellMesh(geo, parent)
      );

      if (hasCrownShoulder) {
        const lidLipH = Math.min(5.0, lidSkirtH * 0.7);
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
        buildWallRingCorners(rOut, rOut + lidLipT, flatHalfW, flatHalfD, 0, lidLipH, lidShellGroup, (geo, parent) =>
          this._addShellMesh(geo, parent)
        );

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
        this._addShellMesh(buildRoundedProfileStack(lidCrownTiers), lidShellGroup);
      }
    }

    // Lid top ceiling plate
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

    const lidKnuckleGeo = new THREE.BoxGeometry(12.5, 9.5, 10.0);
    [-inW * 0.27, inW * 0.27].forEach((hx) => {
      this._addShellMesh(lidKnuckleGeo.clone(), lidShellGroup, [hx, 3.0, -outD / 2 - 4.2], 0, null, true);
    });
    lidKnuckleGeo.dispose();

    if (hasCrownShoulder && (caseStyle === 'molded_twist' || caseStyle === 'dual_latch')) {
      fbRibPositions.forEach((rx) => {
        [
          { key: 'lid_front', rotY: 0, u: rx },
          { key: 'lid_back', rotY: Math.PI, u: -rx },
        ].forEach((side) => {
          const ribGeo = buildRectSlabWithHoles({
            uMin: side.u - 2.2,
            uMax: side.u + 2.2,
            vMin: Math.min(5.0, lidSkirtH * 0.7),
            vMax: lidSkirtH,
            tMin: outD / 2,
            tMax: outD / 2 + 2.4,
            holes: this._getHoles(side.key),
          });
          this._addShellMesh(ribGeo, lidShellGroup, [0, 0, 0], side.rotY);
        });

        if (!this._isBlockedByHole('lid_top', rx - 2.5, rx + 2.5, -roofOutD / 2, roofOutD / 2)) {
          const archGeo = buildLidCrownRib(rx, outD, lidSkirtH, lidH, wall, crownInset);
          this._addShellMesh(archGeo, lidShellGroup, [0, 0, 0], 0, null, true);
        }
      });
    }

    if (caseStyle === 'molded_twist') {
      buildFrontTwistLatch(this, lidShellGroup, outD, splitY);
    } else if (caseStyle === 'dual_latch') {
      buildDualFrontLatches(this, lidShellGroup, outW, outD, splitY);
    }

    // 8. Rubber boot liner (if linerThickness > 0)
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
    const rOut = Math.min(Math.max(cornerRadius, wallThickness + 1.5), outD / 2 - 2);
    const rIn = rOut - wallThickness;
    const hasBottomFillet = baseChamferHeight > 0.5 && baseChamferInset > 0.5;
    const chamferH = hasBottomFillet ? Math.min(Math.max(3, baseChamferHeight), this.config.baseInnerHeight * 0.35) : 0;
    const chamferInset = hasBottomFillet ? Math.min(Math.max(2, baseChamferInset), rIn * 0.55) : 0;
    const activeLiner = showLiner && linerThickness > 0;
    const linerClearR = activeLiner ? Math.max(2.0, rIn - 0.4 - linerThickness - linerRibDepth) : rIn;

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });

    if (usable.width > 0 && usable.baseHeight > 0 && usable.depth > 0) {
      const floorY = this.getInnerFloorY();
      const topY = floorY + usable.baseHeight;
      const baseTiers = [];
      if (hasBottomFillet) {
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
      } else {
        baseTiers.push({
          y: floorY,
          width: usable.width,
          depth: usable.depth,
          radius: linerClearR,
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

    if (innerWidth > 0 && lidInnerHeight > 0 && innerDepth > 0) {
      const hasCrown = lidCrownInset > 0.5;
      const lidSkirtH = hasCrown ? Math.min(Math.max(4, lidSkirtHeight), lidInnerHeight - 3) : lidInnerHeight;
      const crownInset = hasCrown ? Math.min(Math.max(2, lidCrownInset), rIn * 0.65) : 0;
      const lidTiers = [{ y: 0, width: innerWidth, depth: innerDepth, radius: rIn }];
      if (hasCrown) {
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
      } else {
        lidTiers.push({ y: lidInnerHeight, width: innerWidth, depth: innerDepth, radius: rIn });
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