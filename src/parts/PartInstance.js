// src/parts/PartInstance.js
import * as THREE from 'three';
import { PART_CATALOG, PART_BUILDERS } from './index.js';
import { disposeObject } from './helpers.js';
import { inferPortKind, isPortCompatible } from '../cables/cableCatalog.js';
import { Evergreen58Case } from '../case/Evergreen58Case.js';
import { getCasePreset } from '../case/caseConfig.js';
import { isCasePartType, getCaseTypeFromPartType } from './casePart.js';

export { PART_CATALOG };

const PART_CATALOG_BY_TYPE = new Map(PART_CATALOG.map((p) => [p.type, p]));
const DEFAULT_PART_DEF = PART_CATALOG[PART_CATALOG.length - 1];

export class PartInstance {
  constructor({ id, type, name, mountTarget = 'base', dims }) {
    const def = PART_CATALOG_BY_TYPE.get(type) || DEFAULT_PART_DEF;
    this.id = id;
    this.type = type;
    this.isCasePart = isCasePartType(type);
    this.name = name || def.defaultName;
    this.mountTarget = this.isCasePart ? 'world' : mountTarget;

    this.dims = { ...(dims || def.dims) };
    if (this.type === 'acrylic') {
      this.dims.holes = Array.isArray(this.dims.holes)
        ? this.dims.holes.map((h) => ({ ...h }))
        : [];
    }
    if (Array.isArray(this.dims.customPorts)) {
      this.dims.customPorts = this.dims.customPorts.map((cp) => ({ ...cp }));
    }
    if (this.dims.bbMount && Array.isArray(this.dims.bbMount.pins)) {
      this.dims.bbMount = {
        breadboardId: this.dims.bbMount.breadboardId,
        mode: this.dims.bbMount.mode,
        flipped: Boolean(this.dims.bbMount.flipped),
        rotSteps: this.dims.bbMount.rotSteps ?? 0,
        centerX: this.dims.bbMount.centerX ?? 0,
        centerZ: this.dims.bbMount.centerZ ?? 0,
        yaw: this.dims.bbMount.yaw ?? 0,
        pinYOffset: this.dims.bbMount.pinYOffset ?? 4.0,
        liftY: this.dims.bbMount.liftY ?? 0,
        pins: this.dims.bbMount.pins.map((p) => ({ ...p })),
      };
      this.dims.pinLift = this.dims.bbMount.liftY;
    }

    this.group = new THREE.Group();
    this.group.userData.partId = this.id;
    this.visualGroup = new THREE.Group();
    this.portsGroup = new THREE.Group();
    this.group.add(this.visualGroup, this.portsGroup);

    this.ports = [];
    this.cuttableMesh = null;
    this.selectionOutline = null;
    this.caseInstance = null;

    if (this.isCasePart) {
      this._initCaseInstance();
    } else {
      this.rebuildVisual();
    }
  }

  _initCaseInstance() {
    const caseType =
      this.dims.caseConfig?.caseType ||
      this.dims.caseType ||
      getCaseTypeFromPartType(this.type);
    const preset = getCasePreset(caseType);
    const initCfg = this.dims.caseConfig
      ? JSON.parse(JSON.stringify(this.dims.caseConfig))
      : { ...preset.config };

    this.caseInstance = new Evergreen58Case(initCfg);
    this.visualGroup.add(this.caseInstance.root);

    const origRebuild = this.caseInstance.rebuild.bind(this.caseInstance);
    this.caseInstance.rebuild = () => {
      origRebuild();
      this._syncCaseDimsAndTags();
    };

    this._syncCaseDimsAndTags();
  }

  _syncCaseDimsAndTags() {
    if (!this.caseInstance) return;
    const c = this.caseInstance.config;
    this.dims.caseType = c.caseType || 'evergreen58';
    this.dims.w = Number((c.innerWidth + c.wallThickness * 2).toFixed(1));
    this.dims.d = Number((c.innerDepth + c.wallThickness * 2).toFixed(1));
    this.dims.h = Number((c.baseInnerHeight + c.lidInnerHeight + c.wallThickness * 2).toFixed(1));

    const tagNode = (node) => {
      if (
        node === this.caseInstance.baseMountGroup ||
        node === this.caseInstance.lidMountGroup
      ) {
        return;
      }
      node.userData.partId = this.id;
      node.userData.isCaseMesh = true;
      node.children.forEach(tagNode);
    };
    tagNode(this.caseInstance.root);

    this._rebuildSelectionOutline();
  }

  getBreadboardLayout() {
    return this.visualGroup.userData.breadboardLayout || null;
  }

  isBreadboard() {
    return this.type.startsWith('breadboard');
  }

  isFried() {
    return Boolean(this._simFried);
  }

  resetElectricalState() {
    delete this._simFried;
    delete this._simFryReason;
    delete this._simThermal;
    delete this._simCapV;
    delete this._simSmokeRemaining;
    if (this._simAppliedChar) {
      delete this._simAppliedChar;
      this.rebuildVisual();
    }
  }

  ensureBreadboardHolePort(hole) {
    const portId = `bb_${hole.id}`;
    const existing = this.ports.find((p) => p.id === portId);
    if (existing) return existing;

    if (!Array.isArray(this.dims.customPorts)) this.dims.customPorts = [];
    this.dims.customPorts.push({
      id: portId,
      label: hole.label,
      color: 0x38bdf8,
      pos: [hole.x, hole.y, hole.z],
      dir: [0, 1, 0],
      kind: 'dupont',
      pinMeta: { signal: 'BB_TIE', holeId: hole.id, netId: hole.netId },
    });

    this._addPort(portId, hole.label, 0x38bdf8, [hole.x, hole.y, hole.z], [0, 1, 0], {
      kind: 'dupont',
      noIdleSphere: true,
      neverShowSphere: true,
      sphereRadius: 1.05,
      pinMeta: { signal: 'BB_TIE', holeId: hole.id, netId: hole.netId },
    });
    return this.ports[this.ports.length - 1];
  }

  _addPort(id, label, color, posArr, dirArr, optsOrKind = null, sphereRadius = 2.1) {
    const opts =
      optsOrKind && typeof optsOrKind === 'object'
        ? optsOrKind
        : { kind: optsOrKind, sphereRadius };

    const localPos = new THREE.Vector3(...posArr);
    const localDir = new THREE.Vector3(...dirArr).normalize();
    const kind = opts.kind || inferPortKind(id, label);
    const noIdleSphere = Boolean(opts.noIdleSphere);
    const neverShowSphere = Boolean(opts.neverShowSphere);
    const pinMeta = opts.pinMeta || null;

    const isTinyPin =
      opts.hitRadius != null ||
      (opts.sphereRadius ?? sphereRadius) < 1.5 ||
      (kind === 'dupont' && !id.startsWith('gpio_') && !id.startsWith('pwm_'));
    const r = opts.hitRadius ?? (noIdleSphere ? 1.15 : isTinyPin ? 1.15 : sphereRadius);

    const geo = opts.hitLength
      ? new THREE.CylinderGeometry(r * 0.85, r * 0.85, opts.hitLength, 8)
      : new THREE.SphereGeometry(r, 10, 10);
    if (opts.hitOffsetY) {
      geo.translate(0, opts.hitOffsetY, 0);
    }

    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      transparent: noIdleSphere,
      opacity: noIdleSphere ? 0 : 1,
      depthWrite: !noIdleSphere,
      colorWrite: !noIdleSphere,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(localPos);
    mesh.userData.partId = this.id;
    mesh.userData.portId = id;
    mesh.userData.portKind = kind;
    mesh.userData.portLabel = `${this.name}: ${label}`;
    mesh.userData.noIdleSphere = noIdleSphere;
    mesh.userData.neverShowSphere = neverShowSphere;
    this.portsGroup.add(mesh);

    this.ports.push({
      id,
      label,
      kind,
      color,
      localPos,
      localDir,
      mesh,
      noIdleSphere,
      neverShowSphere,
      pinMeta,
    });
  }

  setPortsHighlightMode(mode = 'idle', options = {}) {
    const resolvedMode = mode === true ? 'pickDest' : mode === false ? 'idle' : mode;
    const { activePortKey = null, requiredKind = null } =
      typeof options === 'string' ? { activePortKey: options } : options;

    this.ports.forEach((p) => {
      const key = `${this.id}::${p.id}`;
      const isSelectedSource = activePortKey === key;

      if (p.neverShowSphere || this.isBreadboard()) {
        p.mesh.material.colorWrite = false;
        p.mesh.material.depthWrite = false;
        p.mesh.material.transparent = true;
        p.mesh.material.opacity = 0;
        p.mesh.scale.setScalar(1);
        return;
      }

      if (resolvedMode === 'pickDest') {
        if (isSelectedSource) {
          p.mesh.material.colorWrite = true;
          p.mesh.material.depthWrite = true;
          p.mesh.material.transparent = false;
          p.mesh.material.opacity = 1;
          p.mesh.scale.setScalar(p.noIdleSphere ? 1.05 : 1.85);
          p.mesh.material.color.setHex(0x94b8d0);
          p.mesh.material.emissive.setHex(0x94b8d0);
          p.mesh.material.emissiveIntensity = 1.4;
        } else if (isPortCompatible(p.kind, requiredKind)) {
          p.mesh.material.colorWrite = true;
          p.mesh.material.depthWrite = true;
          p.mesh.material.transparent = p.noIdleSphere;
          p.mesh.material.opacity = p.noIdleSphere ? 0.78 : 1;
          p.mesh.scale.setScalar(p.noIdleSphere ? 0.62 : 1.6);
          p.mesh.material.color.setHex(0x22c55e);
          p.mesh.material.emissive.setHex(0x22c55e);
          p.mesh.material.emissiveIntensity = 1.15;
        } else if (p.noIdleSphere) {
          p.mesh.material.colorWrite = false;
          p.mesh.material.depthWrite = false;
          p.mesh.material.transparent = true;
          p.mesh.material.opacity = 0;
          p.mesh.scale.setScalar(0.8);
        } else {
          p.mesh.material.colorWrite = true;
          p.mesh.material.depthWrite = true;
          p.mesh.material.transparent = false;
          p.mesh.material.opacity = 1;
          p.mesh.scale.setScalar(0.55);
          p.mesh.material.color.setHex(0x475569);
          p.mesh.material.emissive.setHex(0x1e293b);
          p.mesh.material.emissiveIntensity = 0.1;
        }
      } else {
        if (p.noIdleSphere && !isSelectedSource) {
          p.mesh.material.colorWrite = false;
          p.mesh.material.depthWrite = false;
          p.mesh.material.transparent = true;
          p.mesh.material.opacity = 0;
          p.mesh.scale.setScalar(1);
        } else {
          p.mesh.material.colorWrite = true;
          p.mesh.material.depthWrite = true;
          p.mesh.material.transparent = false;
          p.mesh.material.opacity = 1;
          p.mesh.scale.setScalar(isSelectedSource ? (p.noIdleSphere ? 1.0 : 1.75) : 0.9);
          p.mesh.material.color.setHex(isSelectedSource ? 0x94b8d0 : p.color);
          p.mesh.material.emissive.setHex(isSelectedSource ? 0x94b8d0 : p.color);
          p.mesh.material.emissiveIntensity = isSelectedSource ? 1.25 : 0.4;
        }
      }
    });
  }

  getPortWorldTransform(portId) {
    const port = this.ports.find((p) => p.id === portId);
    if (!port) return null;
    this.group.updateWorldMatrix(true, false);
    const pos = port.localPos.clone().applyMatrix4(this.group.matrixWorld);
    const quat = new THREE.Quaternion();
    this.group.getWorldQuaternion(quat);
    const dir = port.localDir.clone().applyQuaternion(quat).normalize();
    const partUp = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    const up =
      Math.abs(dir.dot(partUp)) > 0.92
        ? new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize()
        : partUp;
    return { pos, dir, up };
  }

  getElectricalSnapshot() {
    return {
      partId: this.id,
      type: this.type,
      name: this.name,
      bbMount: this.dims.bbMount || null,
      ports: this.ports.map((p) => ({
        id: p.id,
        label: p.label,
        kind: p.kind,
        pinMeta: p.pinMeta || null,
      })),
    };
  }

  addHole(hole) {
    if (this.type !== 'acrylic') return;
    if (!Array.isArray(this.dims.holes)) this.dims.holes = [];
    this.dims.holes.push({
      uMin: hole.uMin,
      uMax: hole.uMax,
      vMin: hole.vMin,
      vMax: hole.vMax,
    });
    this.rebuildVisual();
  }

  removeHole(index) {
    if (this.type !== 'acrylic' || !Array.isArray(this.dims.holes)) return;
    this.dims.holes.splice(index, 1);
    this.rebuildVisual();
  }

  clearHoles() {
    if (this.type !== 'acrylic') return;
    this.dims.holes = [];
    this.rebuildVisual();
  }

  _rebuildSelectionOutline() {
    const wasSelected = Boolean(this.selectionOutline?.visible);
    const prevHex = this.selectionOutline?.material?.color?.getHex() ?? 0xcfc08e;
    if (this.selectionOutline) {
      this.visualGroup.remove(this.selectionOutline);
      this.selectionOutline.geometry.dispose();
      this.selectionOutline.material.dispose();
      this.selectionOutline = null;
    }

    const { w, d, h } = this.dims;
    const box = new THREE.Box3();
    const computeLocalBox = (node, parentMat) => {
      if (
        this.caseInstance &&
        (node === this.caseInstance.baseMountGroup || node === this.caseInstance.lidMountGroup)
      ) {
        return;
      }
      node.updateMatrix();
      const localMat = parentMat ? parentMat.clone().multiply(node.matrix) : new THREE.Matrix4();
      if (node !== this.visualGroup && node.isMesh && node.geometry) {
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        if (node.geometry.boundingBox && !node.geometry.boundingBox.isEmpty()) {
          const b = node.geometry.boundingBox.clone();
          b.applyMatrix4(localMat);
          box.union(b);
        }
      }
      node.children.forEach((c) => computeLocalBox(c, localMat));
    };
    computeLocalBox(this.visualGroup, null);

    if (box.isEmpty()) {
      box.set(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, h, d / 2));
    }

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    this.selectionOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x + 1.5, size.y + 1.5, size.z + 1.5)),
      new THREE.LineBasicMaterial({ color: prevHex })
    );
    this.selectionOutline.position.copy(center);
    this.selectionOutline.visible = wasSelected;
    this.selectionOutline.raycast = () => {};
    this.visualGroup.add(this.selectionOutline);
  }

  rebuildVisual() {
    if (this.isCasePart) {
      if (this.caseInstance) {
        this.caseInstance.rebuild();
      }
      return;
    }

    delete this._simAppliedChar;
    [this.visualGroup, this.portsGroup].forEach((grp) => {
      while (grp.children.length > 0) {
        const c = grp.children[0];
        grp.remove(c);
        disposeObject(c);
      }
    });
    this.ports = [];
    this.cuttableMesh = null;
    this.selectionOutline = null;
    this.visualGroup.userData.breadboardLayout = null;
    this.visualGroup.userData.updateCopperFlow = null;
    this.visualGroup.userData.screenMat = null;
    this.visualGroup.userData.ledDieMat = null;
    this.visualGroup.userData.ledEpoxyMat = null;
    this.visualGroup.userData.ledCharCore = null;
    this.visualGroup.userData.ledLight = null;
    this.visualGroup.userData.resistorBodyMat = null;
    this.visualGroup.userData.buzzerRings = null;
    this.visualGroup.userData.buzzerBodyGroup = null;
    this.visualGroup.userData.potRotor = null;
    this.visualGroup.userData.coolerImpeller = null;

    const builder = PART_BUILDERS[this.type] || PART_BUILDERS.custom;
    builder({
      id: this.id,
      name: this.name,
      dims: this.dims,
      group: this.visualGroup,
      addPort: (id, label, color, posArr, dirArr, optsOrKind) =>
        this._addPort(id, label, color, posArr, dirArr, optsOrKind),
      setCuttableMesh: (mesh) => {
        this.cuttableMesh = mesh;
      },
    });

    if (Array.isArray(this.dims.customPorts)) {
      this.dims.customPorts.forEach((cp) => {
        this._addPort(cp.id, cp.label, cp.color ?? 0x38bdf8, cp.pos, cp.dir || [0, 1, 0], {
          kind: cp.kind || 'dupont',
          noIdleSphere: true,
          neverShowSphere: true,
          sphereRadius: 1.05,
          pinMeta: cp.pinMeta || null,
        });
      });
    }

    this._rebuildSelectionOutline();

    this.visualGroup.traverse((c) => {
      c.userData.partId = this.id;
    });
  }

  setSelected(selected, isPrimary = true) {
    if (!this.selectionOutline) return;
    this.selectionOutline.visible = Boolean(selected);
    if (selected) {
      this.selectionOutline.material.color.setHex(isPrimary ? 0xcfc08e : 0x9ec4a6);
    }
  }

  serialize() {
    const dimsCopy = { ...this.dims };
    if (this.isCasePart && this.caseInstance) {
      dimsCopy.caseConfig = JSON.parse(JSON.stringify(this.caseInstance.config));
    }
    if (Array.isArray(this.dims.holes)) {
      dimsCopy.holes = this.dims.holes.map((h) => ({ ...h }));
    }
    if (Array.isArray(this.dims.customPorts)) {
      dimsCopy.customPorts = this.dims.customPorts.map((cp) => ({ ...cp }));
    }
    if (this.dims.bbMount && Array.isArray(this.dims.bbMount.pins)) {
      dimsCopy.bbMount = {
        breadboardId: this.dims.bbMount.breadboardId,
        mode: this.dims.bbMount.mode,
        flipped: Boolean(this.dims.bbMount.flipped),
        rotSteps: this.dims.bbMount.rotSteps ?? 0,
        centerX: this.dims.bbMount.centerX ?? 0,
        centerZ: this.dims.bbMount.centerZ ?? 0,
        yaw: this.dims.bbMount.yaw ?? 0,
        pinYOffset: this.dims.bbMount.pinYOffset ?? 4.0,
        liftY: this.dims.bbMount.liftY ?? 0,
        pins: this.dims.bbMount.pins.map((p) => ({ ...p })),
      };
    }
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      mountTarget: this.mountTarget,
      dims: dimsCopy,
      position: this.group.position.toArray(),
      rotation: [this.group.rotation.x, this.group.rotation.y, this.group.rotation.z],
    };
  }

  dispose() {
    disposeObject(this.group);
  }
}