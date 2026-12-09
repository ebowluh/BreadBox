import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import {
  MAX_BB_LIFT,
  PITCH,
  PLUG_RULES,
  isBreadboardPart,
  rotateGridOffset,
} from './breadboardPlugRules.js';

export function getHoleOccupancyMap(bbPart, excludePartId = null) {
  const { cableManager } = appState;
  const map = new Map();
  if (!bbPart) return map;

  appState.placedParts.forEach((p) => {
    if (p.id === excludePartId) return;
    const m = p.dims.bbMount;
    if (m && m.breadboardId === bbPart.id && Array.isArray(m.pins)) {
      m.pins.forEach((pin) => {
        map.set(pin.holeId, { kind: 'part', partId: p.id, label: `${p.name} (${pin.portId})` });
      });
    }
  });

  cableManager.cables.forEach((c) => {
    if (c.fromPartId === bbPart.id && c.fromPortId?.startsWith('bb_')) {
      const hid = c.fromPortId.slice(3);
      map.set(hid, { kind: 'wire', cableId: c.id, label: 'Jumper Wire' });
    }
    if (c.toPartId === bbPart.id && c.toPortId?.startsWith('bb_')) {
      const hid = c.toPortId.slice(3);
      map.set(hid, { kind: 'wire', cableId: c.id, label: 'Jumper Wire' });
    }
  });

  return map;
}

export function getBreadboardHit(raycaster, maxRadiusMm = 1.15, excludePartId = null, mainOnly = false) {
  const { partsById, cableManager } = appState;
  const bbs = appState.placedParts.filter((p) => isBreadboardPart(p) && !p.isHidden);
  if (bbs.length === 0) return null;
  const hits = raycaster.intersectObjects(bbs.map((b) => b.visualGroup), true);
  if (hits.length === 0) return null;

  const hit = hits[0];

  const occluders = appState.placedParts
    .filter((p) => !isBreadboardPart(p) && !p.isCasePart && !p.isHidden && p.id !== excludePartId)
    .map((p) => p.visualGroup);

  if (cableManager) {
    const cableMeshes = cableManager.getAllTubeMeshes?.() || [];
    const freeEndMeshes = cableManager.getAllFreeEndMeshes?.() || [];
    occluders.push(...cableMeshes, ...freeEndMeshes);
  }

  if (occluders.length > 0) {
    const occHits = raycaster.intersectObjects(occluders, true);
    if (occHits.length > 0 && occHits[0].distance < hit.distance - 0.05) {
      return null;
    }
  }

  const bbPart = partsById.get(hit.object.userData.partId);
  const layout = bbPart?.getBreadboardLayout();
  if (!bbPart || !layout) return null;

  bbPart.group.updateWorldMatrix(true, false);
  const localPt = bbPart.group.worldToLocal(hit.point.clone());

  let bestHole = null;
  let bestDistSq = Infinity;
  for (const h of layout.holes) {
    if (mainOnly && h.kind !== 'main') continue;
    const dx = localPt.x - h.x;
    const dz = localPt.z - h.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestHole = h;
    }
  }
  if (!bestHole || bestDistSq > maxRadiusMm * maxRadiusMm) return null;
  return { bbPart, layout, hole: bestHole, localPt };
}

export function findHoleAtLocalXZ(layout, targetX, targetZ, tol = 0.42) {
  for (const h of layout.holes) {
    if (Math.abs(h.x - targetX) <= tol && Math.abs(h.z - targetZ) <= tol) {
      return h;
    }
  }
  return null;
}

export function evaluateFootprint(bbPart, layout, anchorHole, rule, rotSteps = 0, excludePartId = null, localPt = null) {
  const occMap = getHoleOccupancyMap(bbPart, excludePartId);

  let centerX;
  let centerZ;
  if (rule.requiresTrenchStraddle) {
    centerX = anchorHole.x + (rule.halfStepX ? 0.5 * PITCH : 0);
    const refZ = localPt ? localPt.z : anchorHole.z;
    if (rule.straddleHalfStepZ) {
      if (refZ < -2.2 * PITCH) centerZ = -1.5 * PITCH;
      else if (refZ > 2.2 * PITCH) centerZ = 1.5 * PITCH;
      else if (refZ < 0) centerZ = -0.5 * PITCH;
      else centerZ = 0.5 * PITCH;
    } else {
      const maxShift = rule.straddleMaxShift ?? 1;
      if (refZ < -2.0 * PITCH) centerZ = -maxShift * PITCH;
      else if (refZ > 2.0 * PITCH) centerZ = maxShift * PITCH;
      else centerZ = 0;
    }
  } else {
    const shift = rule.anchorShift || { dx: 0, dz: 0 };
    const rotShift = rotateGridOffset(shift.dx, shift.dz, rotSteps);
    centerX = anchorHole.x + rotShift.x * PITCH;
    centerZ = anchorHole.z + rotShift.z * PITCH;
    if (rule.halfStepX && Math.abs(Math.round(centerX / PITCH) - centerX / PITCH) > 0.25 && !rule.anchorShift) {
      centerX += 0.5 * PITCH;
    }
    if (rule.halfStepZ && Math.abs(Math.round(centerZ / PITCH) - centerZ / PITCH) > 0.25 && !rule.anchorShift) {
      centerZ += 0.5 * PITCH;
    }
  }

  const matched = [];
  const pins = [];
  let outOfBounds = false;
  let nonMain = false;

  for (const pin of rule.pins) {
    const rOff = rotateGridOffset(pin.dx, pin.dz, rotSteps);
    const px = centerX + rOff.x * PITCH;
    const pz = centerZ + rOff.z * PITCH;
    const hole = findHoleAtLocalXZ(layout, px, pz);
    if (!hole) {
      outOfBounds = true;
      continue;
    }
    pins.push(hole);
    if (hole.kind !== 'main') {
      nonMain = true;
      continue;
    }
    matched.push({ portId: pin.portId, hole });
  }

  if (outOfBounds) {
    return { valid: false, reason: 'Pins extend past breadboard holes!', pins, matched, centerX, centerZ, rotSteps };
  }
  if (nonMain) {
    return { valid: false, reason: 'Place IC/module pins on main matrix (a–j)', pins, matched, centerX, centerZ, rotSteps };
  }

  for (const m of matched) {
    if (occMap.has(m.hole.id)) {
      const occ = occMap.get(m.hole.id);
      return {
        valid: false,
        reason: `Hole ${m.hole.id} occupied by ${occ.label}`,
        pins,
        matched,
        centerX,
        centerZ,
        rotSteps,
      };
    }
  }

  if (rule.pins.length >= 2 && !rule.allowSharedNet) {
    const usedNets = new Set();
    for (const m of matched) {
      if (usedNets.has(m.hole.netId)) {
        return {
          valid: false,
          reason: 'Shorts multiple pins into the same connected row! Press R to rotate 90°',
          pins,
          matched,
          centerX,
          centerZ,
          rotSteps,
        };
      }
      usedNets.add(m.hole.netId);
    }
  }

  return { valid: true, pins, matched, centerX, centerZ, rotSteps };
}

export function applyMountedPose(part, bbPart, localX, localZ, yaw, pinYOffset, liftY = 0) {
  const { actions } = appState;
  if (part.mountTarget !== bbPart.mountTarget) {
    part.mountTarget = bbPart.mountTarget;
    actions.getMountGroup(bbPart.mountTarget).attach(part.group);
  }

  bbPart.group.updateWorldMatrix(true, false);
  const bbWorldQuat = new THREE.Quaternion();
  bbPart.group.getWorldQuaternion(bbWorldQuat);

  const localPos = new THREE.Vector3(localX, bbPart.dims.h - pinYOffset + liftY, localZ);
  const worldPos = localPos.applyMatrix4(bbPart.group.matrixWorld);
  part.group.parent.updateWorldMatrix(true, false);
  part.group.parent.worldToLocal(worldPos);
  part.group.position.copy(worldPos);

  const parentWorldQuat = new THREE.Quaternion();
  part.group.parent.getWorldQuaternion(parentWorldQuat);
  const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  part.group.quaternion.copy(parentWorldQuat.invert().multiply(bbWorldQuat).multiply(yawQuat));
}

export function seatTwoHoleComponent(part, bbPart, hole1, hole2, rule, flipped = false) {
  const hA = flipped ? hole2 : hole1;
  const hB = flipped ? hole1 : hole2;
  const p1 = new THREE.Vector3(hA.x, bbPart.dims.h, hA.z);
  const p2 = new THREE.Vector3(hB.x, bbPart.dims.h, hB.z);
  const span = p1.distanceTo(p2);

  part.dims.leadSpan = Number(span.toFixed(2));
  part.dims.pinLift = 0;
  part.dims.bbMount = {
    breadboardId: bbPart.id,
    mode: 'two_hole',
    flipped,
    pinYOffset: rule.pinYOffset ?? 4.0,
    liftY: 0,
    pins: [
      { portId: rule.portIds[0], holeId: hA.id, netId: hA.netId },
      { portId: rule.portIds[1], holeId: hB.id, netId: hB.netId },
    ],
  };
  part.rebuildVisual();
  if (appState.selectedPart === part) part.setSelected(true);

  applyMountedPose(
    part,
    bbPart,
    (p1.x + p2.x) * 0.5,
    (p1.z + p2.z) * 0.5,
    Math.atan2(-(p2.z - p1.z), p2.x - p1.x),
    rule.pinYOffset ?? 4.0,
    0
  );
}

export function seatFootprintComponent(part, bbPart, evalRes, rule) {
  const { matched, centerX, centerZ, rotSteps } = evalRes;
  const yaw = -rotSteps * (Math.PI / 2);
  const offsetVec = new THREE.Vector3(rule.pinOffsetX || 0, 0, rule.pinOffsetZ || 0).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    yaw
  );

  part.dims.pinLift = 0;
  part.dims.bbMount = {
    breadboardId: bbPart.id,
    mode: 'footprint',
    rotSteps,
    centerX: centerX - offsetVec.x,
    centerZ: centerZ - offsetVec.z,
    yaw,
    pinYOffset: rule.pinYOffset ?? 4.0,
    liftY: 0,
    pins: matched.map((m) => ({
      portId: m.portId,
      holeId: m.hole.id,
      netId: m.hole.netId,
    })),
  };
  part.rebuildVisual();
  if (appState.selectedPart === part) part.setSelected(true);

  applyMountedPose(
    part,
    bbPart,
    centerX - offsetVec.x,
    centerZ - offsetVec.z,
    yaw,
    rule.pinYOffset ?? 4.0,
    0
  );
}

export function getPluggedAnchorXZAndYaw(part, bbPart) {
  const m = part?.dims.bbMount;
  if (!m || !bbPart) return null;
  const layout = bbPart.getBreadboardLayout();
  if (!layout) return null;
  const rule = PLUG_RULES[part.type];
  const pinYOffset = m.pinYOffset ?? rule?.pinYOffset ?? 4.0;

  if (m.mode === 'two_hole' && Array.isArray(m.pins) && m.pins.length === 2) {
    const h1 = layout.holes.find((h) => h.id === m.pins[0].holeId);
    const h2 = layout.holes.find((h) => h.id === m.pins[1].holeId);
    if (!h1 || !h2) return null;
    return {
      localX: (h1.x + h2.x) * 0.5,
      localZ: (h1.z + h2.z) * 0.5,
      yaw: Math.atan2(-(h2.z - h1.z), h2.x - h1.x),
      pinYOffset,
    };
  }

  return {
    localX: m.centerX ?? 0,
    localZ: m.centerZ ?? 0,
    yaw: m.yaw ?? 0,
    pinYOffset,
  };
}

export function syncPluggedPartLift(part, rawLiftY, { rebuild = true } = {}) {
  const { partsById } = appState;
  const m = part?.dims.bbMount;
  if (!m) return false;
  const bbPart = partsById.get(m.breadboardId);
  if (!bbPart) return false;
  const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
  if (!anchor) return false;

  const liftY = Math.max(0, Math.min(MAX_BB_LIFT, Number((rawLiftY || 0).toFixed(2))));
  m.liftY = liftY;
  part.dims.pinLift = liftY;

  applyMountedPose(
    part,
    bbPart,
    anchor.localX,
    anchor.localZ,
    anchor.yaw,
    anchor.pinYOffset,
    liftY
  );

  if (rebuild) {
    part.rebuildVisual();
    if (appState.selectedPart === part) part.setSelected(true);
  }
  return true;
}

export function updatePluggedPartLiftFromWorldPos(part) {
  const { partsById } = appState;
  const m = part?.dims.bbMount;
  if (!m) return false;
  const bbPart = partsById.get(m.breadboardId);
  if (!bbPart) return false;
  const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
  if (!anchor) return false;

  part.group.updateWorldMatrix(true, false);
  const worldPos = new THREE.Vector3();
  part.group.getWorldPosition(worldPos);
  bbPart.group.updateWorldMatrix(true, false);
  const bbLocal = bbPart.group.worldToLocal(worldPos);
  const rawLift = bbLocal.y - (bbPart.dims.h - anchor.pinYOffset);

  return syncPluggedPartLift(part, rawLift, { rebuild: true });
}

export function syncPluggedPartsForBreadboard(bbPart) {
  if (!bbPart) return;
  appState.placedParts.forEach((part) => {
    const m = part.dims.bbMount;
    if (!m || m.breadboardId !== bbPart.id) return;
    const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
    if (!anchor) return;
    applyMountedPose(
      part,
      bbPart,
      anchor.localX,
      anchor.localZ,
      anchor.yaw,
      anchor.pinYOffset,
      m.liftY || 0
    );
  });
}

export function unplugPartFromBreadboard(part, liftY = 8, record = true) {
  const { transformControls, actions } = appState;
  if (!part || !part.dims.bbMount) return false;
  delete part.dims.bbMount;
  part.dims.pinLift = 0;
  part.rebuildVisual();
  part.group.position.y += liftY;
  if (appState.selectedPart === part) {
    part.setSelected(true);
    if (!appState.holeMode) {
      transformControls.showX = true;
      transformControls.showY = true;
      transformControls.showZ = true;
      transformControls.attach(part.group);
    }
  }
  actions.updateInspectorValues?.();
  actions.renderPartsList?.();
  appState.cablesDirty = true;
  if (record) recordHistory();
  return true;
}