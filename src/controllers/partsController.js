// src/controllers/partsController.js
import * as THREE from 'three';
import { PartInstance } from '../parts/PartInstance.js';
import { PART_CATALOG } from '../parts/index.js';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { initPartHelpers } from './partHelpers.js';
import { initPartsOutliner } from './partsOutliner.js';
import { initPartsInspector } from './partsInspector.js';
import { isBreadboardPart } from './breadboardController.js';
import { isCasePartType } from '../parts/casePart.js';
import { getPlugFreeEndQuaternion } from '../cables/cableCatalog.js';

export function getCleanPartWorldBox(part) {
  const box = new THREE.Box3();
  if (!part?.visualGroup) return box;

  part.visualGroup.updateWorldMatrix(true, true);
  part.visualGroup.traverse((obj) => {
    if (obj === part.selectionOutline) return;
    if (
      part.caseInstance &&
      (obj === part.caseInstance.baseMountGroup ||
        obj === part.caseInstance.lidMountGroup ||
        part.caseInstance.baseMountGroup?.contains?.(obj) ||
        part.caseInstance.lidMountGroup?.contains?.(obj))
    ) {
      return;
    }
    if (obj.isMesh && obj.geometry) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox && !obj.geometry.boundingBox.isEmpty()) {
        const b = obj.geometry.boundingBox.clone();
        b.applyMatrix4(obj.matrixWorld);
        box.union(b);
      }
    }
  });
  return box;
}

export function initPartsController() {
  const { cableManager, placedParts, partsById, transformControls, scene, actions } = appState;

  let multiDragState = null;

  function getMountGroup(target) {
    if (target === 'lid' && appState.cyberCase) return appState.cyberCase.lidMountGroup;
    if (target === 'base' && appState.cyberCase) return appState.cyberCase.baseMountGroup;
    return appState.freeMountGroup;
  }

  function getFloorYForMount(target) {
    if (target === 'lid' && appState.cyberCase) return appState.cyberCase.config.lidInnerHeight - 1;
    if (target === 'base' && appState.cyberCase) return appState.cyberCase.getInnerFloorY();
    return 0;
  }

  function setActiveCasePart(casePart) {
    appState.activeCasePart = casePart || null;
    appState.cyberCase = casePart?.caseInstance || null;
    actions.syncUiFromConfig?.();
  }

  function allocatePartId(requestedId = null) {
    if (requestedId && !partsById.has(requestedId)) {
      const m = /^part_(\d+)$/.exec(requestedId);
      if (m) appState.nextPartNum = Math.max(appState.nextPartNum, Number(m[1]) + 1);
      return requestedId;
    }
    let id;
    do {
      id = `part_${appState.nextPartNum++}`;
    } while (partsById.has(id));
    return id;
  }

  function createPartInstance(type, savedData = null) {
    const def = PART_CATALOG.find((p) => p.type === type) || PART_CATALOG[PART_CATALOG.length - 1];
    const id = allocatePartId(savedData?.id);
    const isCase = isCasePartType(type);

    let mountTarget = isCase ? 'world' : savedData?.mountTarget || def.defaultMount || 'base';
    if (!isCase && !savedData && !appState.cyberCase) {
      mountTarget = 'world';
    }

    const part = new PartInstance({
      id,
      type,
      name: savedData?.name || def.defaultName,
      mountTarget,
      dims: savedData?.dims,
    });
    part.isHidden = false;
    part.isLocked = false;

    getMountGroup(part.mountTarget).add(part.group);

    if (savedData) {
      part.group.position.fromArray(savedData.position);
      part.group.rotation.set(...savedData.rotation);
    } else if (isCase) {
      part.group.position.set(0, 0, 0);
    } else if (part.mountTarget === 'lid' && appState.cyberCase) {
      const outD = appState.cyberCase.getOuterDepth();
      part.group.position.set(0, appState.cyberCase.config.lidInnerHeight - 1, outD / 2);
      part.group.rotation.set(Math.PI, 0, 0);
    } else {
      part.group.position.set(0, getFloorYForMount(part.mountTarget), 0);
    }

    placedParts.push(part);
    partsById.set(part.id, part);

    if (part.isCasePart) {
      setActiveCasePart(part);
    }

    return part;
  }

  function spawnDefaultHolderJumpers(part) {
    if (!part || (part.type !== 'aa2_holder' && part.type !== 'aa4_holder')) return;
    scene.updateMatrixWorld(true);

    const leads = [
      { portId: 'pwr_pos', type: 'dupont_red', sideShift: -7, upShift: 5, arcLift: 7 },
      { portId: 'pwr_neg', type: 'dupont_blu', sideShift: 7, upShift: 4, arcLift: 6 },
    ];

    leads.forEach((ld) => {
      const t = part.getPortWorldTransform(ld.portId);
      if (!t) return;
      const side = new THREE.Vector3().crossVectors(t.dir, t.up).normalize();
      const freePos = t.pos
        .clone()
        .addScaledVector(t.dir, 34)
        .addScaledVector(t.up, ld.upShift)
        .addScaledVector(side, ld.sideShift);
      const outDir = freePos.clone().sub(t.pos).normalize();
      const quat = getPlugFreeEndQuaternion(outDir, t.up);
      const euler = new THREE.Euler().setFromQuaternion(quat);

      cableManager.addCable({
        fromPartId: part.id,
        fromPortId: ld.portId,
        type: ld.type,
        freeEndKind: 'dupont',
        freeEnd: {
          position: freePos.toArray(),
          rotation: [euler.x, euler.y, euler.z],
        },
        exitLead: 3,
        waypoints: [{ t: 0.5, offset: [side.x * ld.sideShift * 0.35, ld.arcLift, side.z * ld.sideShift * 0.35] }],
      });
    });

    cableManager.updateAll(partsById);
    actions.renderCablesList?.();
  }

  function spawnPart(type, savedData = null, record = true, opts = {}) {
    actions.closePortPopup();
    actions.cancelCablePick();
    actions.cancelPlugPick();
    actions.cancelBreadboardPlugMode?.({ restore: true });
    actions.cancelBreadboardWireMode?.();
    if (appState.holeMode) actions.setHoleMode(false);
    if (appState.measureMode) actions.setMeasureMode?.(false);

    const part = createPartInstance(type, savedData);
    if (!savedData && !opts.skipAutoLeads) {
      spawnDefaultHolderJumpers(part);
    }
    actions.refreshPortVisuals();
    selectPart(part);
    actions.renderPartsList();
    actions.renderTrayUIs?.();
    appState.cablesDirty = true;
    if (record) recordHistory();
    return part;
  }

  function spawnPartAtWorldPoint(type, worldPt) {
    const part = spawnPart(type, null, false, { skipAutoLeads: true });
    const parent = part.group.parent;
    parent.updateWorldMatrix(true, false);
    const localPt = parent.worldToLocal(worldPt.clone());
    part.group.position.set(
      Math.round(localPt.x),
      Math.round(localPt.y),
      Math.round(localPt.z)
    );
    spawnDefaultHolderJumpers(part);
    actions.updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
    return part;
  }

  function copySelectedPart() {
    if (!appState.selectedPart) return;
    appState.clipboardPartData = appState.selectedPart.serialize();
    appState.pasteCount = 0;
    actions.showNotification?.({
      id: 'part-copied',
      tone: 'neutral',
      title: 'Part Copied',
      message: `Copied "${appState.selectedPart.name}" — Press Ctrl+V to paste.`,
      duration: 2200,
    });
  }

  function pasteCopiedPart() {
    if (!appState.clipboardPartData) return;
    appState.pasteCount += 1;
    const copy = JSON.parse(JSON.stringify(appState.clipboardPartData));
    delete copy.id;
    if (copy.dims?.bbMount) delete copy.dims.bbMount;
    if (copy.dims?.pinLift) copy.dims.pinLift = 0;
    copy.name = copy.name.endsWith(' Copy') ? copy.name : `${copy.name} Copy`;
    copy.position[0] += 10 * appState.pasteCount;
    spawnPart(copy.type, copy, true);
  }

  function applyGizmoAxisVisibility(part) {
    if (part?.dims?.bbMount) {
      transformControls.setMode('translate');
      transformControls.showX = false;
      transformControls.showY = true;
      transformControls.showZ = false;
      document.getElementById('btnRailTranslate')?.classList.add('active');
      document.getElementById('btnRailRotate')?.classList.remove('active');
    } else {
      transformControls.showX = true;
      transformControls.showY = true;
      transformControls.showZ = true;
    }
  }

  function selectPart(part, opts = {}) {
    const additive = Boolean(opts?.additive);

    // Clear previous visual outlines
    appState.selectedParts.forEach((p) => p.setSelected(false));
    if (appState.selectedPart) appState.selectedPart.setSelected(false);

    let nextSelectedList;
    let primary;

    if (!part) {
      nextSelectedList = [];
      primary = null;
    } else if (additive) {
      const existing = appState.selectedParts.filter((p) => partsById.has(p.id));
      if (existing.includes(part)) {
        nextSelectedList = existing.filter((p) => p !== part);
        primary = nextSelectedList[nextSelectedList.length - 1] || null;
      } else {
        nextSelectedList = [...existing, part];
        primary = part;
      }
    } else {
      nextSelectedList = [part];
      primary = part;
    }

    appState.selectedParts = nextSelectedList;
    appState.selectedPart = primary;

    transformControls.showX = true;
    transformControls.showY = true;
    transformControls.showZ = true;

    if (primary) {
      cableManager.selectCable(null);
      actions.renderCablesList();

      if (primary.isCasePart && nextSelectedList.length === 1) {
        setActiveCasePart(primary);
      }

      nextSelectedList.forEach((p) => p.setSelected(true, p === primary));

      if (
        !primary.isLocked &&
        !primary.isHidden &&
        !appState.holeMode &&
        !appState.measureMode &&
        !appState.pendingCableDraft &&
        !appState.pendingPlugDraft &&
        !appState.bbPlugDraft &&
        !appState.bbWireDraft
      ) {
        applyGizmoAxisVisibility(primary);
        transformControls.attach(primary.group);
      } else {
        transformControls.detach();
      }

      if (nextSelectedList.length > 1) {
        actions.switchRightTab('inspector-selection');
      } else if (appState.activeRightTab !== 'inspector-hardware') {
        actions.switchRightTab('inspector-selection');
      } else {
        actions.syncRightPanelVisibility();
      }
      actions.updateInspectorValues();
    } else {
      if (!cableManager.selectedCableId) transformControls.detach();
      actions.updateInspectorValues();
      actions.syncRightPanelVisibility();
    }
    actions.renderPartsList();
    actions.updateStatusBar?.();
    appState.renderDirty = true;
  }

  function beginMultiDrag() {
    multiDragState = null;
    const primary = appState.selectedPart;
    if (
      !primary ||
      appState.selectedParts.length <= 1 ||
      transformControls.getMode() !== 'translate'
    ) {
      return;
    }

    scene.updateMatrixWorld(true);
    const primaryWorld = new THREE.Vector3();
    primary.group.getWorldPosition(primaryWorld);

    const peers = appState.selectedParts.filter((p) => {
      if (p === primary || p.isLocked || p.dims?.bbMount || p.isCasePart) return false;
      return true;
    });

    if (peers.length === 0) return;

    multiDragState = {
      primary,
      prevPrimaryWorld: primaryWorld,
      peers,
    };
  }

  function applyMultiDragDelta() {
    if (!multiDragState) return;
    const { primary, prevPrimaryWorld, peers } = multiDragState;
    primary.group.updateWorldMatrix(true, false);
    const curPrimaryWorld = new THREE.Vector3();
    primary.group.getWorldPosition(curPrimaryWorld);

    const worldDelta = curPrimaryWorld.clone().sub(prevPrimaryWorld);
    if (worldDelta.lengthSq() < 1e-10) return;

    const tmpWorld = new THREE.Vector3();
    peers.forEach((peer) => {
      peer.group.updateWorldMatrix(true, false);
      peer.group.getWorldPosition(tmpWorld);
      tmpWorld.add(worldDelta);
      if (peer.group.parent) {
        peer.group.parent.updateWorldMatrix(true, false);
        peer.group.parent.worldToLocal(tmpWorld);
      }
      peer.group.position.copy(tmpWorld);
      if (isBreadboardPart(peer)) {
        actions.syncPluggedPartsForBreadboard?.(peer);
      }
    });

    prevPrimaryWorld.copy(curPrimaryWorld);
  }

  function endMultiDrag() {
    multiDragState = null;
  }

  function alignSelectedParts(mode) {
    const selected = appState.selectedParts.filter((p) => partsById.has(p.id));
    if (selected.length === 0) return;

    const movable = selected.filter((p) => !p.isLocked && !p.dims?.bbMount);
    if (movable.length === 0) return;

    scene.updateMatrixWorld(true);

    if (mode === 'resetRot') {
      movable.forEach((p) => {
        p.group.rotation.set(0, 0, 0);
        if (isBreadboardPart(p)) actions.syncPluggedPartsForBreadboard?.(p);
      });
      actions.updateInspectorValues();
      appState.cablesDirty = true;
      recordHistory();
      return;
    }

    if (mode === 'dropFloor') {
      movable.forEach((p) => {
        p.group.position.y = p.isCasePart ? 0 : getFloorYForMount(p.mountTarget);
        if (isBreadboardPart(p)) actions.syncPluggedPartsForBreadboard?.(p);
      });
      actions.updateInspectorValues();
      appState.cablesDirty = true;
      recordHistory();
      return;
    }

    const spatialTargets = movable.some((p) => !p.isCasePart)
      ? movable.filter((p) => !p.isCasePart)
      : movable;
    if (spatialTargets.length < 2) return;

    const entries = spatialTargets
      .map((part) => {
        const box = getCleanPartWorldBox(part);
        if (box.isEmpty()) return null;
        return {
          part,
          box,
          center: box.getCenter(new THREE.Vector3()),
        };
      })
      .filter(Boolean);

    if (entries.length < 2) return;

    if (mode === 'centerX') {
      const targetX = entries.reduce((sum, e) => sum + e.center.x, 0) / entries.length;
      entries.forEach(({ part, center }) => {
        const worldPos = new THREE.Vector3();
        part.group.getWorldPosition(worldPos);
        worldPos.x += targetX - center.x;
        if (part.group.parent) {
          part.group.parent.updateWorldMatrix(true, false);
          part.group.parent.worldToLocal(worldPos);
        }
        part.group.position.copy(worldPos);
        if (isBreadboardPart(part)) actions.syncPluggedPartsForBreadboard?.(part);
      });
    } else if (mode === 'centerZ') {
      const targetZ = entries.reduce((sum, e) => sum + e.center.z, 0) / entries.length;
      entries.forEach(({ part, center }) => {
        const worldPos = new THREE.Vector3();
        part.group.getWorldPosition(worldPos);
        worldPos.z += targetZ - center.z;
        if (part.group.parent) {
          part.group.parent.updateWorldMatrix(true, false);
          part.group.parent.worldToLocal(worldPos);
        }
        part.group.position.copy(worldPos);
        if (isBreadboardPart(part)) actions.syncPluggedPartsForBreadboard?.(part);
      });
    } else if (mode === 'minY') {
      const lowestY = Math.min(...entries.map((e) => e.box.min.y));
      entries.forEach(({ part, box }) => {
        const worldPos = new THREE.Vector3();
        part.group.getWorldPosition(worldPos);
        worldPos.y += lowestY - box.min.y;
        if (part.group.parent) {
          part.group.parent.updateWorldMatrix(true, false);
          part.group.parent.worldToLocal(worldPos);
        }
        part.group.position.copy(worldPos);
        if (isBreadboardPart(part)) actions.syncPluggedPartsForBreadboard?.(part);
      });
    }

    actions.updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  }

  function deleteSinglePartInternal(target) {
    if (!target || !partsById.has(target.id)) return;

    if (isBreadboardPart(target)) {
      placedParts.forEach((p) => {
        if (p.dims.bbMount?.breadboardId === target.id) {
          actions.unplugPartFromBreadboard?.(p, 0, false);
        }
      });
    }

    if (target.isCasePart && target.caseInstance) {
      const mountedChildren = placedParts.filter(
        (p) =>
          p !== target &&
          (p.group.parent === target.caseInstance.baseMountGroup ||
            p.group.parent === target.caseInstance.lidMountGroup)
      );
      mountedChildren.forEach((child) => {
        appState.freeMountGroup.attach(child.group);
        child.mountTarget = 'world';
      });
    }

    cableManager.removeCablesForPart(target.id);
    target.group.parent?.remove(target.group);
    target.dispose();
    partsById.delete(target.id);
    const idx = placedParts.indexOf(target);
    if (idx !== -1) placedParts.splice(idx, 1);

    if (target.isCasePart) {
      const nextCase = placedParts.find((p) => p.isCasePart) || null;
      setActiveCasePart(nextCase);
    }
  }

  function deleteSelectedPart() {
    const targets =
      appState.selectedParts.length > 0
        ? [...appState.selectedParts]
        : appState.selectedPart
          ? [appState.selectedPart]
          : [];
    if (targets.length === 0) return;

    selectPart(null);
    targets.forEach((target) => deleteSinglePartInternal(target));

    actions.renderPartsList();
    actions.renderCablesList();
    actions.renderTrayUIs?.();
    actions.updateStatusBar?.();
    appState.cablesDirty = true;
    recordHistory();
  }

  function rebuildAllPartVisuals() {
    const selectedSet = new Set(appState.selectedParts);
    const primary = appState.selectedPart;
    placedParts.forEach((part) => {
      if (part.isCasePart) return;
      part.rebuildVisual();
      if (selectedSet.has(part)) {
        part.setSelected(true, part === primary);
      }
    });
    actions.refreshPortVisuals?.();
    actions.syncSceneShadows?.();
    appState.renderDirty = true;
  }

  function setGizmoMode(mode) {
    if (appState.selectedPart?.dims?.bbMount && mode === 'rotate') return;
    if (cableManager.selectedCableId && appState.cableGizmoTarget === 'waypoint' && mode === 'rotate') return;
    transformControls.setMode(mode);
    document.getElementById('btnRailTranslate')?.classList.toggle('active', mode === 'translate');
    document.getElementById('btnRailRotate')?.classList.toggle('active', mode === 'rotate');
    actions.syncViewportHud?.();
  }

  Object.assign(actions, {
    getMountGroup,
    getFloorYForMount,
    setActiveCasePart,
    createPartInstance,
    spawnPart,
    spawnPartAtWorldPoint,
    copySelectedPart,
    pasteCopiedPart,
    selectPart,
    deleteSelectedPart,
    rebuildAllPartVisuals,
    setGizmoMode,
    beginMultiDrag,
    applyMultiDragDelta,
    endMultiDrag,
    alignSelectedParts,
  });

  initPartsOutliner();
  initPartsInspector();
  initPartHelpers();
}