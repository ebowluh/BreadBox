// src/cables/cableManager.js
import * as THREE from 'three';
import { CABLE_TYPES, getPlugFreeEndQuaternion, getReversedCableType } from './cableCatalog.js';
import { buildFreeEndMesh } from './freeEndMeshes.js';
import { createSharedPlugMaterials } from './stubMeshes.js';
import {
  getEndpointTransforms,
  clearCableGroup,
  disposeWaypointMesh,
  rebuildWaypointMeshes,
  updateSingleCableVisuals,
  updateCableFlowUniforms,
} from './cableRouting.js';

export class CableManager {
  constructor(scene) {
    this.root = new THREE.Group();
    this.waypointsGroup = new THREE.Group();
    this.freeEndsGroup = new THREE.Group();
    scene.add(this.root);
    scene.add(this.waypointsGroup);
    scene.add(this.freeEndsGroup);

    this.cables = [];
    this.nextId = 1;
    this.nextHarnessId = 1;
    this.selectedCableId = null;
    this.selectedWaypointIdx = 0;

    this.sharedPlugMats = createSharedPlugMaterials();
  }

  addCable({
    fromPartId,
    fromPortId,
    toPartId = null,
    toPortId = null,
    freeEnd = null,
    freeEndKind = null,
    type = 'hdmi',
    fromKind = null,
    toKind = null,
    plugLength = null,
    exitLead = null,
    waypoints = null,
    arch = null,
    id = null,
    label = null,
    color = null,
    harnessId = null,
    branchIndex = null,
    branchCount = null,
    branchColor = null,
    branchLabel = null,
  }) {
    const spec = CABLE_TYPES[type] || CABLE_TYPES.hdmi;
    const initialWaypoints =
      Array.isArray(waypoints) && waypoints.length > 0
        ? waypoints.map((wp) => ({ t: wp.t ?? 0.5, offset: [...(wp.offset || [0, 12, 0])], mesh: null }))
        : [{ t: 0.5, offset: [...(arch || [0, 14, 0])], mesh: null }];

    let cableId = id;
    if (!cableId || this.cables.some((c) => c.id === cableId)) {
      do {
        cableId = `cable_${this.nextId++}`;
      } while (this.cables.some((c) => c.id === cableId));
    } else {
      const m = /^cable_(\d+)$/.exec(cableId);
      if (m) this.nextId = Math.max(this.nextId, Number(m[1]) + 1);
    }

    if (harnessId) {
      const hm = /^harness_(\d+)$/.exec(harnessId);
      if (hm) this.nextHarnessId = Math.max(this.nextHarnessId, Number(hm[1]) + 1);
    }

    const resolvedFreeKind = freeEndKind || spec.freeEndKind || toKind || spec.toKind || 'usba';
    const resolvedColor =
      color ??
      branchColor ??
      (spec.isSplitter4 && branchIndex != null ? spec.branchColors?.[branchIndex] : null) ??
      spec.color;

    const cable = {
      id: cableId,
      fromPartId,
      fromPortId,
      toPartId,
      toPortId,
      type,
      fromKind: fromKind || spec.fromKind || 'generic',
      toKind: toKind || spec.toKind || resolvedFreeKind,
      plugLength: plugLength ?? spec.plugLength,
      exitLead: exitLead ?? 2,
      waypoints: initialWaypoints,
      totalLengthMm: 0,
      label: label ? String(label) : null,
      color: color ?? null,
      harnessId,
      branchIndex,
      branchCount,
      branchColor: branchColor ?? (spec.isSplitter4 && branchIndex != null ? spec.branchColors?.[branchIndex] : null),
      branchLabel:
        branchLabel ??
        (spec.isSplitter4 && branchIndex != null ? spec.branchLabels?.[branchIndex] : null),
      flowCoreEntries: [],
      group: new THREE.Group(),
      freeEndGroup: null,
      freeEndGripMat: null,
      freeEndKind: resolvedFreeKind,
      freeEndWireLocalX: -11.0,
      tubeMat: new THREE.MeshStandardMaterial({
        color: resolvedColor,
        roughness: 0.42,
        metalness: 0.05,
      }),
      plugMat: new THREE.MeshStandardMaterial({
        color: spec.plugColor,
        roughness: 0.44,
        metalness: 0.18,
      }),
    };

    if (spec.hasFreeUsbEnd || freeEnd) {
      buildFreeEndMesh(cable, resolvedFreeKind, freeEnd, this.freeEndsGroup);
    }

    rebuildWaypointMeshes(cable, this.waypointsGroup, this.selectedCableId);
    this.root.add(cable.group);
    this.cables.push(cable);
    return cable;
  }

  addHarness4({ fromPartId, fromPortId, type = 'jst4_dupont', partsById }) {
    const spec = CABLE_TYPES[type] || CABLE_TYPES.jst4_dupont;
    const partA = partsById.get(fromPartId);
    const portA = partA?.ports?.find((p) => p.id === fromPortId);
    const tA = partA?.getPortWorldTransform(fromPortId);
    const harnessId = `harness_${this.nextHarnessId++}`;

    const pinMetaList = portA?.pinMeta?.pins || null;
    const dir = tA ? tA.dir.clone().normalize() : new THREE.Vector3(0, 0, -1);
    const up = tA ? tA.up.clone().normalize() : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const basePos = tA ? tA.pos.clone() : new THREE.Vector3(0, 20, 0);

    const created = [];
    for (let i = 0; i < 4; i++) {
      const fanLat = (i - 1.5) * 8.5;
      const fanDrop = -4.0 - Math.abs(i - 1.5) * 1.5;
      const spawnPos = basePos
        .clone()
        .addScaledVector(dir, 26)
        .addScaledVector(side, fanLat)
        .addScaledVector(up, fanDrop);

      const outDir = spawnPos.clone().sub(basePos).normalize();
      const quat = getPlugFreeEndQuaternion(outDir, up);
      const euler = new THREE.Euler().setFromQuaternion(quat);

      const pinLabel = pinMetaList?.[i]?.label || spec.branchLabels?.[i] || `Pin ${i + 1}`;
      const branch = this.addCable({
        fromPartId,
        fromPortId,
        type,
        harnessId,
        branchIndex: i,
        branchCount: 4,
        branchColor: spec.branchColors?.[i] ?? spec.color,
        branchLabel: pinLabel,
        freeEndKind: 'dupont',
        freeEnd: {
          position: spawnPos.toArray(),
          rotation: [euler.x, euler.y, euler.z],
        },
        exitLead: 3,
        waypoints: [{ t: 0.5, offset: [side.x * (i - 1.5) * 2.5, 4, side.z * (i - 1.5) * 2.5] }],
      });
      created.push(branch);
    }

    return created;
  }

  getCableDisplayColorHex(cable) {
    if (!cable) return '#dfa88e';
    const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
    const val = cable.color ?? cable.branchColor ?? spec.color ?? 0xdfa88e;
    return `#${new THREE.Color(val).getHexString()}`;
  }

  setCableColor(cableId, hexOrNull) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
    if (hexOrNull == null) {
      cable.color = null;
      cable.tubeMat.color.setHex(cable.branchColor ?? spec.color);
    } else {
      const col = new THREE.Color(hexOrNull);
      cable.color = col.getHex();
      cable.tubeMat.color.copy(col);
    }
  }

  setCableLabel(cableId, nextLabel) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    const clean = String(nextLabel || '').trim();
    cable.label = clean || null;
  }

  attachFreeEndToPort(cableId, toPartId, toPortId) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return false;
    if (cable.freeEndGroup) {
      this.freeEndsGroup.remove(cable.freeEndGroup);
      cable.freeEndGroup.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      cable.freeEndGroup = null;
      cable.freeEndGripMat = null;
    }
    cable.toPartId = toPartId;
    cable.toPortId = toPortId;
    return true;
  }

  detachToPortToFreeEnd(cableId, partsById) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable || cable.freeEndGroup || !cable.toPartId || !cable.toPortId) return false;
    const partB = partsById.get(cable.toPartId);
    const tB = partB?.getPortWorldTransform(cable.toPortId);

    const pos = tB
      ? tB.pos.clone().addScaledVector(tB.dir, 18)
      : new THREE.Vector3(0, 20, 0);
    const quat = tB
      ? getPlugFreeEndQuaternion(tB.dir.clone().negate(), tB.up)
      : new THREE.Quaternion();
    const euler = new THREE.Euler().setFromQuaternion(quat);

    cable.toPartId = null;
    cable.toPortId = null;
    cable.freeEndKind = cable.toKind || 'usba';
    buildFreeEndMesh(
      cable,
      cable.freeEndKind,
      {
        position: pos.toArray(),
        rotation: [euler.x, euler.y, euler.z],
      },
      this.freeEndsGroup
    );
    return true;
  }

  canDetachEndA(cable) {
    if (!cable || cable.freeEndGroup || !cable.fromPartId || !cable.toPartId) return false;
    // Shared 4-pin JST plug housing on End A anchors the splitter harness
    if (cable.harnessId && cable.fromKind === 'jst4') return false;
    return true;
  }

  detachEndAToFreeEnd(cableId, partsById) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!this.canDetachEndA(cable)) return false;

    const oldFromPartId = cable.fromPartId;
    const oldFromPortId = cable.fromPortId;
    const oldFromKind = cable.fromKind;

    cable.fromPartId = cable.toPartId;
    cable.fromPortId = cable.toPortId;
    cable.toPartId = oldFromPartId;
    cable.toPortId = oldFromPortId;

    cable.fromKind = cable.toKind;
    cable.toKind = oldFromKind;
    cable.type = getReversedCableType(cable.type);

    // Reverse waypoints and mirror t -> 1 - t so every bend node stays fixed in 3D space
    cable.waypoints.reverse();
    cable.waypoints.forEach((wp) => {
      wp.t = 1 - wp.t;
    });

    const ok = this.detachToPortToFreeEnd(cableId, partsById);
    if (ok) {
      rebuildWaypointMeshes(cable, this.waypointsGroup, this.selectedCableId);
    }
    return ok;
  }

  selectCable(id, waypointIdx = 0) {
    this.selectedCableId = id;

    const activeCable = id ? this.cables.find((c) => c.id === id) : null;
    const clampedIdx = activeCable
      ? Math.max(0, Math.min(waypointIdx, Math.max(0, activeCable.waypoints.length - 1)))
      : 0;
    this.selectedWaypointIdx = clampedIdx;

    this.cables.forEach((c) => {
      const isSel = c.id === id;
      c.tubeMat.emissive.setHex(isSel ? 0xdfa88e : 0x000000);
      c.tubeMat.emissiveIntensity = isSel ? 0.36 : 0;
      if (c.freeEndGripMat) {
        c.freeEndGripMat.emissive.setHex(isSel ? 0xdfa88e : 0x000000);
        c.freeEndGripMat.emissiveIntensity = isSel ? 0.35 : 0;
      }
      c.waypoints.forEach((wp, idx) => {
        if (!wp.mesh) return;
        wp.mesh.visible = isSel;
        const isActiveWp = isSel && idx === clampedIdx;
        wp.mesh.material.color.setHex(0x050506);
        wp.mesh.material.emissive.setHex(0x000000);
        wp.mesh.material.emissiveIntensity = 0;
        wp.mesh.material.transparent = false;
        wp.mesh.material.opacity = 1.0;
        wp.mesh.scale.setScalar(isActiveWp ? 1.25 : 1.0);
        wp.mesh.children.forEach((ch) => {
          if (ch.userData.isWaypointCollar) ch.visible = isActiveWp;
        });
      });
    });
  }

  getActiveWaypointMesh() {
    const cable = this.cables.find((c) => c.id === this.selectedCableId);
    if (!cable) return null;
    const idx = Math.min(this.selectedWaypointIdx, cable.waypoints.length - 1);
    return cable.waypoints[idx]?.mesh || null;
  }

  getFreeEndGroup(cableId) {
    const cable = this.cables.find((c) => c.id === cableId);
    return cable?.freeEndGroup || null;
  }

  getAllFreeEndMeshes() {
    const list = [];
    this.cables.forEach((c) => {
      if (c.freeEndGroup) {
        c.freeEndGroup.traverse((m) => {
          if (m.isMesh) list.push(m);
        });
      }
    });
    return list;
  }

  insertBendPoint(cableId, targetIdx = null, mode = 'after') {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable || cable.waypoints.length === 0) return;

    const baseIdx = Math.max(
      0,
      Math.min(targetIdx ?? this.selectedWaypointIdx ?? cable.waypoints.length - 1, cable.waypoints.length - 1)
    );
    const curr = cable.waypoints[baseIdx];

    let newT;
    let newOffset;
    let insertAt;

    if (mode === 'before') {
      const prev = baseIdx > 0 ? cable.waypoints[baseIdx - 1] : null;
      const prevT = prev ? prev.t : 0;
      const prevOff = prev ? prev.offset : [0, 0, 0];
      newT = (prevT + curr.t) * 0.5;
      newOffset = [
        (prevOff[0] + curr.offset[0]) * 0.5,
        (prevOff[1] + curr.offset[1]) * 0.5,
        (prevOff[2] + curr.offset[2]) * 0.5,
      ];
      insertAt = baseIdx;
    } else {
      const next = baseIdx < cable.waypoints.length - 1 ? cable.waypoints[baseIdx + 1] : null;
      const nextT = next ? next.t : 1;
      const nextOff = next ? next.offset : [0, 0, 0];
      newT = (curr.t + nextT) * 0.5;
      newOffset = [
        (curr.offset[0] + nextOff[0]) * 0.5,
        (curr.offset[1] + nextOff[1]) * 0.5,
        (curr.offset[2] + nextOff[2]) * 0.5,
      ];
      insertAt = baseIdx + 1;
    }

    // Existing waypoints keep their exact t and offset so none of them shift
    cable.waypoints.splice(insertAt, 0, { t: newT, offset: newOffset, mesh: null });
    rebuildWaypointMeshes(cable, this.waypointsGroup, this.selectedCableId);
    this.selectCable(cable.id, insertAt);
  }

  removeBendPointAt(cableId, targetIdx = null) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable || cable.waypoints.length <= 1) return;

    const removeIdx = Math.max(
      0,
      Math.min(targetIdx ?? this.selectedWaypointIdx ?? cable.waypoints.length - 1, cable.waypoints.length - 1)
    );
    const [removed] = cable.waypoints.splice(removeIdx, 1);
    if (removed?.mesh) {
      disposeWaypointMesh(removed.mesh, this.waypointsGroup);
    }

    // Remaining waypoints keep their exact t and offset
    rebuildWaypointMeshes(cable, this.waypointsGroup, this.selectedCableId);
    const nextIdx = Math.max(0, Math.min(removeIdx, cable.waypoints.length - 1));
    this.selectCable(cable.id, nextIdx);
  }

  addBendPoint(cableId) {
    this.insertBendPoint(cableId, this.selectedWaypointIdx, 'after');
  }

  removeLastBendPoint(cableId) {
    this.removeBendPointAt(cableId, this.selectedWaypointIdx);
  }

  scaleWaypointsOffset(cableId, factor) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    cable.waypoints.forEach((wp) => {
      wp.offset[0] *= factor;
      wp.offset[1] *= factor;
      wp.offset[2] *= factor;
    });
  }

  syncWaypointFromMesh(cableId, waypointIdx, partsById) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    const wp = cable.waypoints[waypointIdx];
    if (!wp || !wp.mesh) return;

    const ep = getEndpointTransforms(cable, partsById);
    if (!ep) return;

    const anchor = ep.p0Out.clone().lerp(ep.p1Out, wp.t);
    const diff = wp.mesh.position.clone().sub(anchor);
    wp.offset = [diff.x, diff.y, diff.z];
  }

  getAllTubeMeshes() {
    const list = [];
    this.cables.forEach((c) => {
      c.group.traverse((m) => {
        if (m.isMesh && m.userData.isCableTube) list.push(m);
      });
    });
    return list;
  }

  getSelectedWaypointMeshes() {
    const cable = this.cables.find((c) => c.id === this.selectedCableId);
    if (!cable) return [];
    return cable.waypoints.map((w) => w.mesh).filter(Boolean);
  }

  removeCable(id) {
    const idx = this.cables.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const c = this.cables[idx];
    clearCableGroup(c);
    c.waypoints.forEach((wp) => {
      if (wp.mesh) {
        disposeWaypointMesh(wp.mesh, this.waypointsGroup);
      }
    });
    if (c.freeEndGroup) {
      this.freeEndsGroup.remove(c.freeEndGroup);
      c.freeEndGroup.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }
    c.tubeMat.dispose();
    c.plugMat.dispose();
    this.root.remove(c.group);
    this.cables.splice(idx, 1);
    if (this.selectedCableId === id) this.selectedCableId = null;
  }

  removeHarness(harnessId) {
    if (!harnessId) return;
    const ids = this.cables.filter((c) => c.harnessId === harnessId).map((c) => c.id);
    ids.forEach((id) => this.removeCable(id));
  }

  removeCablesForPart(partId) {
    const toRemove = this.cables
      .filter((c) => c.fromPartId === partId || c.toPartId === partId)
      .map((c) => c.id);
    toRemove.forEach((id) => this.removeCable(id));
  }

  clearAll() {
    [...this.cables].forEach((c) => this.removeCable(c.id));
  }

  updateAll(partsById, skipMeshSyncFor = null) {
    const builtHarnessHousings = new Set();
    this.cables.forEach((cable) => {
      updateSingleCableVisuals(
        cable,
        partsById,
        this.sharedPlugMats,
        builtHarnessHousings,
        skipMeshSyncFor
      );
    });
  }

  updateFlowVisuals(_timeSec, dt) {
    for (let i = 0; i < this.cables.length; i++) {
      updateCableFlowUniforms(this.cables[i], dt);
    }
  }

  serialize() {
    return this.cables.map((c) => ({
      id: c.id,
      fromPartId: c.fromPartId,
      fromPortId: c.fromPortId,
      toPartId: c.toPartId,
      toPortId: c.toPortId,
      fromKind: c.fromKind,
      toKind: c.toKind,
      label: c.label || null,
      color: c.color ?? null,
      harnessId: c.harnessId || null,
      branchIndex: c.branchIndex ?? null,
      branchCount: c.branchCount ?? null,
      branchColor: c.branchColor ?? null,
      branchLabel: c.branchLabel ?? null,
      freeEndKind: c.freeEndGroup ? c.freeEndKind : null,
      freeEnd: c.freeEndGroup
        ? {
            position: c.freeEndGroup.position.toArray(),
            rotation: [
              c.freeEndGroup.rotation.x,
              c.freeEndGroup.rotation.y,
              c.freeEndGroup.rotation.z,
            ],
          }
        : null,
      type: c.type,
      plugLength: c.plugLength,
      exitLead: c.exitLead,
      waypoints: c.waypoints.map((w) => ({ t: w.t, offset: [...w.offset] })),
    }));
  }
}