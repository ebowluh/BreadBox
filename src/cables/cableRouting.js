// src/cables/cableRouting.js
import * as THREE from 'three';
import { CABLE_TYPES, plugStyleForKind } from './cableCatalog.js';
import { buildPlugStub } from './stubMeshes.js';

export function getEndpointTransforms(cable, partsById) {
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

export function clearCableGroup(cable) {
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

export function disposeWaypointMesh(mesh, waypointsGroup) {
  if (!mesh) return;
  waypointsGroup?.remove(mesh);
  mesh.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export function rebuildWaypointMeshes(cable, waypointsGroup, selectedCableId) {
  cable.waypoints.forEach((wp) => {
    if (wp.mesh) {
      disposeWaypointMesh(wp.mesh, waypointsGroup);
      wp.mesh = null;
    }
  });

  cable.waypoints.forEach((wp, idx) => {
    // Sleek CAD diamond node with a crisp selection collar
    const geo = new THREE.OctahedronGeometry(2.05, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd8c48a,
      emissive: 0xd8c48a,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.16,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.cableId = cable.id;
    mesh.userData.waypointIdx = idx;
    mesh.visible = cable.id === selectedCableId;

    const collarGeo = new THREE.TorusGeometry(2.85, 0.22, 8, 28);
    const collarMat = new THREE.MeshBasicMaterial({
      color: 0xdfa88e,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.visible = false;
    collar.userData.isWaypointCollar = true;
    collar.userData.cableId = cable.id;
    collar.userData.waypointIdx = idx;
    mesh.add(collar);

    waypointsGroup.add(mesh);
    wp.mesh = mesh;
  });
}

export function updateSingleCableVisuals(
  cable,
  partsById,
  sharedPlugMats,
  builtHarnessHousings,
  skipMeshSyncFor = null
) {
  clearCableGroup(cable);

  const ep = getEndpointTransforms(cable, partsById);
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
        sharedMats: sharedPlugMats,
      })
    );
  }

  if (!hasFreeEnd && plugLenB > 0) {
    const plugMatB =
      styleA === 'jst4' && styleB === 'dupont'
        ? sharedPlugMats.sharedBootMat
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
        sharedMats: sharedPlugMats,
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
}