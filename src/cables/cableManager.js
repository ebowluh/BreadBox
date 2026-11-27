

import * as THREE from 'three';
import { CABLE_TYPES, plugStyleForKind, getPlugFreeEndQuaternion } from './cableCatalog.js';
import { buildFreeEndMesh } from './freeEndMeshes.js';
import { createSharedPlugMaterials, buildPlugStub } from './stubMeshes.js';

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
    plugLength = null,
    exitLead = null,
    waypoints = null,
    arch = null,
    id = null,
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

    const resolvedFreeKind = freeEndKind || spec.freeEndKind || spec.toKind || 'usba';
    const resolvedColor =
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
      fromKind: spec.fromKind || 'generic',
      toKind: spec.toKind || resolvedFreeKind,
      plugLength: plugLength ?? spec.plugLength,
      exitLead: exitLead ?? 2,
      waypoints: initialWaypoints,
      totalLengthMm: 0,
      harnessId,
      branchIndex,
      branchCount,
      branchColor: resolvedColor,
      branchLabel:
        branchLabel ??
        (spec.isSplitter4 && branchIndex != null ? spec.branchLabels?.[branchIndex] : null),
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

    this._rebuildWaypointMeshes(cable);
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

  _rebuildWaypointMeshes(cable) {
    cable.waypoints.forEach((wp) => {
      if (wp.mesh) {
        this.waypointsGroup.remove(wp.mesh);
        wp.mesh.geometry.dispose();
        wp.mesh.material.dispose();
        wp.mesh = null;
      }
    });

    cable.waypoints.forEach((wp, idx) => {
      const geo = new THREE.SphereGeometry(3.4, 14, 14);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.cableId = cable.id;
      mesh.userData.waypointIdx = idx;
      mesh.visible = cable.id === this.selectedCableId;
      this.waypointsGroup.add(mesh);
      wp.mesh = mesh;
    });
  }

  selectCable(id, waypointIdx = 0) {
    this.selectedCableId = id;
    this.selectedWaypointIdx = waypointIdx;

    this.cables.forEach((c) => {
      const isSel = c.id === id;
      c.tubeMat.emissive.setHex(isSel ? 0x38bdf8 : 0x000000);
      c.tubeMat.emissiveIntensity = isSel ? 0.45 : 0;
      if (c.freeEndGripMat) {
        c.freeEndGripMat.emissive.setHex(isSel ? 0x38bdf8 : 0x000000);
        c.freeEndGripMat.emissiveIntensity = isSel ? 0.35 : 0;
      }
      c.waypoints.forEach((wp, idx) => {
        if (!wp.mesh) return;
        wp.mesh.visible = isSel;
        const isActiveWp = isSel && idx === waypointIdx;
        wp.mesh.material.color.setHex(isActiveWp ? 0x38bdf8 : 0xfacc15);
        wp.mesh.material.emissive.setHex(isActiveWp ? 0x38bdf8 : 0xfacc15);
        wp.mesh.scale.setScalar(isActiveWp ? 1.25 : 0.9);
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

  addBendPoint(cableId) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    const count = cable.waypoints.length + 1;
    const oldOffsets = cable.waypoints.map((w) => [...w.offset]);
    cable.waypoints.push({ t: 0.5, offset: [...(oldOffsets[oldOffsets.length - 1] || [0, 12, 0])], mesh: null });
    cable.waypoints.forEach((wp, i) => {
      wp.t = (i + 1) / (count + 1);
    });
    this._rebuildWaypointMeshes(cable);
    this.selectCable(cable.id, cable.waypoints.length - 1);
  }

  removeLastBendPoint(cableId) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable || cable.waypoints.length <= 1) return;
    const removed = cable.waypoints.pop();
    if (removed.mesh) {
      this.waypointsGroup.remove(removed.mesh);
      removed.mesh.geometry.dispose();
      removed.mesh.material.dispose();
    }
    const count = cable.waypoints.length;
    cable.waypoints.forEach((wp, i) => {
      wp.t = (i + 1) / (count + 1);
    });
    this.selectCable(cable.id, Math.max(0, cable.waypoints.length - 1));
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

  _getEndpointTransforms(cable, partsById) {
    const partA = partsById.get(cable.fromPartId);
    if (!partA) return null;
    const portA = partA.ports?.find((p) => p.id === cable.fromPortId);
    const rawTA = partA.getPortWorldTransform(cable.fromPortId);
    if (!rawTA) return null;

    const housingTA = {
      pos: rawTA.pos.clone(),
      dir: rawTA.dir.clone(),
      up: rawTA.up.clone(),
    };
    const tA = {
      pos: rawTA.pos.clone(),
      dir: rawTA.dir.clone(),
      up: rawTA.up.clone(),
    };

    if (cable.harnessId && cable.branchCount === 4 && cable.branchIndex != null) {
      const sideAxis = new THREE.Vector3().crossVectors(tA.dir, tA.up).normalize();
      const pinOffsetMm = (cable.branchIndex - 1.5) * 1.25;
      tA.pos.addScaledVector(sideAxis, pinOffsetMm);
    }

    let tB = null;
    let partB = null;
    let portB = null;
    let hasFreeEnd = false;
    if (cable.freeEndGroup) {
      hasFreeEnd = true;
      cable.freeEndGroup.updateWorldMatrix(true, false);
      const pos = new THREE.Vector3(cable.freeEndWireLocalX ?? -11.5, 0, 0).applyMatrix4(
        cable.freeEndGroup.matrixWorld
      );
      const quat = new THREE.Quaternion();
      cable.freeEndGroup.getWorldQuaternion(quat);
      const dir = new THREE.Vector3(-1, 0, 0).applyQuaternion(quat).normalize();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
      tB = { pos, dir, up };
    } else {
      partB = partsById.get(cable.toPartId);
      if (!partB) return null;
      portB = partB.ports?.find((p) => p.id === cable.toPortId);
      tB = partB.getPortWorldTransform(cable.toPortId);
    }
    if (!tB) return null;

    const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
    const styleA = plugStyleForKind(cable.fromKind, spec.plugStyle);
    const styleB = plugStyleForKind(cable.toKind, spec.plugStyle);
    const distDirect = tA.pos.distanceTo(tB.pos);

    let plugLenA = Math.min(cable.plugLength, Math.max(3, distDirect * 0.3));
    let plugLenB = hasFreeEnd ? 0 : Math.min(cable.plugLength, Math.max(3, distDirect * 0.3));

    const isSolderedA = Boolean(cable.fromPortId?.startsWith('pwm_') || portA?.pinMeta?.solderedLead);
    const isSolderedB = Boolean(cable.toPortId?.startsWith('pwm_') || portB?.pinMeta?.solderedLead);

    if (styleA === 'jst4') {
      plugLenA = cable.plugLength || 7.4;
    } else if (styleA === 'dupont') {
      plugLenA = isSolderedA
        ? 1.2
        : Math.min(cable.plugLength, Math.max(4.5, distDirect * 0.6));
    }

    if (!hasFreeEnd && styleB === 'dupont') {
      plugLenB = isSolderedB
        ? 1.2
        : Math.min(cable.plugLength, Math.max(4.5, distDirect * 0.6));
    }

    const p0Out = tA.pos.clone().addScaledVector(tA.dir, plugLenA);
    const p1Out = tB.pos.clone().addScaledVector(tB.dir, plugLenB);

    return { tA, housingTA, tB, hasFreeEnd, plugLenA, plugLenB, p0Out, p1Out };
  }

  syncWaypointFromMesh(cableId, waypointIdx, partsById) {
    const cable = this.cables.find((c) => c.id === cableId);
    if (!cable) return;
    const wp = cable.waypoints[waypointIdx];
    if (!wp || !wp.mesh) return;

    const ep = this._getEndpointTransforms(cable, partsById);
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
    this._clearCableGroup(c);
    c.waypoints.forEach((wp) => {
      if (wp.mesh) {
        this.waypointsGroup.remove(wp.mesh);
        wp.mesh.geometry.dispose();
        wp.mesh.material.dispose();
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

  _clearCableGroup(cable) {
    const disposeRec = (node) => {
      while (node.children.length > 0) {
        const child = node.children[0];
        node.remove(child);
        disposeRec(child);
        if (child.geometry) child.geometry.dispose();
      }
    };
    disposeRec(cable.group);
  }

  updateAll(partsById, skipMeshSyncFor = null) {
    const builtHarnessHousings = new Set();

    this.cables.forEach((cable) => {
      this._clearCableGroup(cable);

      const ep = this._getEndpointTransforms(cable, partsById);
      if (!ep) return;

      const { tA, housingTA, tB, hasFreeEnd, plugLenA, plugLenB, p0Out, p1Out } = ep;
      const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
      const styleA = plugStyleForKind(cable.fromKind, spec.plugStyle);
      const styleB = plugStyleForKind(cable.toKind, spec.plugStyle);
      const fromIsBb = Boolean(cable.fromPortId?.startsWith('bb_'));
      const toIsBb = Boolean(cable.toPortId?.startsWith('bb_'));

      const skipHousing =
        cable.harnessId && styleA === 'jst4' && builtHarnessHousings.has(cable.harnessId);

      if (!skipHousing) {
        if (cable.harnessId && styleA === 'jst4') {
          builtHarnessHousings.add(cable.harnessId);
        }
        cable.group.add(
          buildPlugStub({
            pos: styleA === 'jst4' ? housingTA.pos : tA.pos,
            dir: styleA === 'jst4' ? housingTA.dir : tA.dir,
            up: styleA === 'jst4' ? housingTA.up : tA.up,
            length: plugLenA,
            radius: spec.radius,
            mat: cable.plugMat,
            cableId: cable.id,
            plugStyle: styleA,
            isBreadboardHole: fromIsBb,
            sharedMats: this.sharedPlugMats,
          })
        );
      }

      if (!hasFreeEnd && plugLenB > 0) {
        const plugMatB =
          styleA === 'jst4' && styleB === 'dupont'
            ? this.sharedPlugMats.sharedBootMat
            : cable.plugMat;
        cable.group.add(
          buildPlugStub({
            pos: tB.pos,
            dir: tB.dir,
            up: tB.up,
            length: plugLenB,
            radius: spec.radius,
            mat: plugMatB,
            cableId: cable.id,
            plugStyle: styleB,
            isBreadboardHole: toIsBb,
            sharedMats: this.sharedPlugMats,
          })
        );
      }

      const outDist = p0Out.distanceTo(p1Out);

      const wpWorldPoints = cable.waypoints.map((wp) => {
        const anchor = p0Out.clone().lerp(p1Out, wp.t);
        const worldPt = anchor.add(new THREE.Vector3(...wp.offset));
        if (wp.mesh && wp.mesh !== skipMeshSyncFor) {
          wp.mesh.position.copy(worldPt);
        }
        return wp.mesh === skipMeshSyncFor ? wp.mesh.position.clone() : worldPt;
      });

      const p0Tube =
        plugLenA > 0.8 ? tA.pos.clone().addScaledVector(tA.dir, plugLenA - 0.6) : p0Out.clone();
      const p1Tube =
        !hasFreeEnd && plugLenB > 0.8
          ? tB.pos.clone().addScaledVector(tB.dir, plugLenB - 0.6)
          : p1Out.clone();

      let curve;
      if (outDist < 3) {
        if (p0Tube.distanceTo(p1Tube) < 0.05) {
          cable.totalLengthMm = plugLenA + plugLenB;
          return;
        }
        curve = new THREE.LineCurve3(p0Tube, p1Tube);
      } else {
        const lead = Math.min(cable.exitLead ?? 2, outDist * 0.25);
        const rawPts = [p0Tube];
        if (lead > 0.25) rawPts.push(p0Out.clone().addScaledVector(tA.dir, lead));
        rawPts.push(...wpWorldPoints);
        if (lead > 0.25) rawPts.push(p1Out.clone().addScaledVector(tB.dir, lead));
        rawPts.push(p1Tube);

        const cleanPts = [];
        rawPts.forEach((pt) => {
          if (cleanPts.length === 0 || cleanPts[cleanPts.length - 1].distanceToSquared(pt) > 0.01) {
            cleanPts.push(pt);
          }
        });

        if (cleanPts.length < 2) {
          cable.totalLengthMm = plugLenA + plugLenB;
          return;
        }

        curve =
          cleanPts.length === 2
            ? new THREE.LineCurve3(cleanPts[0], cleanPts[1])
            : new THREE.CatmullRomCurve3(cleanPts, false, 'centripetal');
      }

      const curveLen = curve.getLength();
      if (!Number.isFinite(curveLen) || curveLen < 0.01) {
        cable.totalLengthMm = plugLenA + plugLenB;
        return;
      }

      cable.totalLengthMm = plugLenA + plugLenB + curveLen;

      const segments = Math.max(28, Math.min(110, Math.round(cable.totalLengthMm * 0.65)));
      const tubeGeo = new THREE.TubeGeometry(curve, segments, spec.radius, 12, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, cable.tubeMat);
      tubeMesh.userData.cableId = cable.id;
      tubeMesh.userData.isCableTube = true;
      cable.group.add(tubeMesh);
    });
  }

  serialize() {
    return this.cables.map((c) => ({
      id: c.id,
      fromPartId: c.fromPartId,
      fromPortId: c.fromPortId,
      toPartId: c.toPartId,
      toPortId: c.toPortId,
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