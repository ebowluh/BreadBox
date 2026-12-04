// src/controllers/viewportInteraction.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory, undo, redo } from '../core/history.js';
import { matchesKeybind, getActiveKeybind, normalizeSingleKey } from '../core/settings.js';
import { CONNECTOR_LABELS, DUPONT_WIRE_COLORS, isPortCompatible } from '../cables/cableCatalog.js';
import { isBreadboardPart, isBreadboardPluggable } from './breadboardController.js';
import { isCasePartType } from '../parts/casePart.js';
import { createFlyNavigation } from './flyNavigation.js';

export function initViewportInteraction() {
  const {
    container,
    renderer,
    scene,
    camera,
    orbitControls,
    transformControls,
    cableManager,
    partsById,
    actions,
  } = appState;

  const portTooltip = document.getElementById('portTooltip');
  const viewportWrap = document.getElementById('viewport-wrap');
  const dropOverlay = document.getElementById('viewportDropOverlay');
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let leftDownPos = { x: 0, y: 0 };
  let rightDownPos = { x: 0, y: 0 };

  const flyNav = createFlyNavigation();

  const pinHoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 1.05, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, depthTest: false })
  );
  pinHoverRing.visible = false;
  scene.add(pinHoverRing);

  function focusCameraOnSelection() {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();

    if (appState.selectedParts.length > 0) {
      appState.selectedParts.forEach((p) => {
        if (!p.isHidden) box.expandByObject(p.visualGroup);
      });
    } else if (appState.selectedPart) {
      box.setFromObject(appState.selectedPart.visualGroup);
    } else {
      appState.placedParts.forEach((p) => {
        if (!p.isHidden) box.expandByObject(p.visualGroup);
      });
    }

    if (box.isEmpty()) {
      camera.position.set(220, 210, 260);
      orbitControls.target.set(0, 50, 0);
      orbitControls.update();
      actions.scheduleSessionSave?.();
      return;
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(25, size.length() * 0.5);
    const fovRad = THREE.MathUtils.degToRad(camera.fov || 42);
    const dist = Math.max(85, Math.min(720, (radius / Math.sin(fovRad * 0.5)) * 1.15));

    const viewDir = camera.position.clone().sub(orbitControls.target);
    if (viewDir.lengthSq() < 0.01) {
      viewDir.set(0.65, 0.55, 0.78);
    }
    viewDir.normalize();

    orbitControls.target.copy(center);
    camera.position.copy(center).addScaledVector(viewDir, dist);
    camera.lookAt(center);
    orbitControls.update();
    actions.scheduleSessionSave?.();
  }

  document.getElementById('btnRailFocus')?.addEventListener('click', focusCameraOnSelection);

  orbitControls?.addEventListener('end', () => {
    if (appState.currentView === 'workbench') {
      actions.scheduleSessionSave?.(350);
    }
  });

  transformControls.addEventListener('dragging-changed', (e) => {
    orbitControls.enabled = appState.cameraMode === 'orbit' && !flyNav.isTempRmbFlyActive() && !e.value;
    if (e.value) {
      actions.beginMultiDrag?.();
    } else {
      actions.endMultiDrag?.();
      appState.draggingWaypointMesh = null;
      recordHistory();
      actions.scheduleSessionSave?.();
    }
  });

  transformControls.addEventListener('objectChange', () => {
    const attached = transformControls.object;
    if (attached && attached.userData.isCableFreeEnd) {
      cableManager.updateAll(partsById);
      actions.updateCableInspectorValues();
      actions.renderCablesList();
    } else if (attached && attached.userData.cableId !== undefined) {
      appState.draggingWaypointMesh = attached;
      cableManager.syncWaypointFromMesh(
        attached.userData.cableId,
        attached.userData.waypointIdx,
        partsById
      );
      cableManager.updateAll(partsById, appState.draggingWaypointMesh);
      actions.updateCableInspectorValues();
      actions.renderCablesList();
    } else if (appState.selectedPart?.dims?.bbMount) {
      actions.updatePluggedPartLiftFromWorldPos(appState.selectedPart);
      actions.updateInspectorValues();
      appState.cablesDirty = true;
    } else {
      if (appState.selectedPart && isBreadboardPart(appState.selectedPart)) {
        actions.syncPluggedPartsForBreadboard?.(appState.selectedPart);
      }
      actions.applyMultiDragDelta?.();
      actions.updateInspectorValues();
      appState.cablesDirty = true;
    }
  });

  function getAllPortMeshes() {
    return appState.placedParts.flatMap((p) =>
      isBreadboardPart(p) || p.isCasePart ? [] : p.ports.map((port) => port.mesh)
    );
  }

  function intersectPartsPrioritized(ray) {
    const nonCaseRoots = appState.placedParts
      .filter((p) => !p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (nonCaseRoots.length > 0) {
      const nonCaseHits = ray.intersectObjects(nonCaseRoots, true);
      if (nonCaseHits.length > 0) return nonCaseHits;
    }

    const caseRoots = appState.placedParts
      .filter((p) => p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (caseRoots.length > 0) {
      return ray.intersectObjects(caseRoots, true);
    }

    return [];
  }

  function updatePointerFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  viewportWrap.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('text/breadbox-part')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    dropOverlay.classList.remove('hidden');
  });

  viewportWrap.addEventListener('dragleave', (e) => {
    if (!viewportWrap.contains(e.relatedTarget)) {
      dropOverlay.classList.add('hidden');
    }
  });

  viewportWrap.addEventListener('drop', (e) => {
    dropOverlay.classList.add('hidden');
    const partType = e.dataTransfer.getData('text/breadbox-part');
    if (!partType) return;
    e.preventDefault();

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    const isDroppingCase = isCasePartType(partType);
    let dropPt = null;
    let hitPart = null;

    if (!isDroppingCase) {
      const hits = intersectPartsPrioritized(raycaster);
      if (hits.length > 0) {
        dropPt = hits[0].point.clone();
        hitPart = partsById.get(hits[0].object.userData.partId) || null;
      }
    }

    if (!dropPt) {
      const floorY = isDroppingCase
        ? 0
        : appState.cyberCase
          ? appState.cyberCase.getInnerFloorY()
          : 0;
      const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
      const pt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(floorPlane, pt)) {
        dropPt = pt;
      }
    }

    const spawned = dropPt ? actions.spawnPartAtWorldPoint(partType, dropPt) : actions.spawnPart(partType);

    if (hitPart && isBreadboardPart(hitPart) && isBreadboardPluggable(spawned)) {
      actions.startBreadboardPlugMode(spawned);
    }
    actions.scheduleSessionSave?.();
  });

  renderer.domElement.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button === 0) leftDownPos = { x: e.clientX, y: e.clientY };
      if (e.button === 2) rightDownPos = { x: e.clientX, y: e.clientY };

      flyNav.handlePointerDown(e);

      if (!appState.holeMode || e.button !== 0) return;

      updatePointerFromEvent(e);
      raycaster.setFromCamera(pointer, camera);
      actions.handleHolePointerDown(e, raycaster);
    },
    { capture: true }
  );

  window.addEventListener('pointermove', (e) => {
    if (appState.currentView !== 'workbench') return;
    if (flyNav.handlePointerMove(e)) return;

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    if (actions.handleHolePointerMove(e, raycaster)) {
      pinHoverRing.visible = false;
      return;
    }

    if (actions.handleMeasurePointerMove?.(raycaster)) {
      pinHoverRing.visible = false;
      portTooltip.classList.add('hidden');
      return;
    }

    const portHits = !appState.bbPlugDraft ? raycaster.intersectObjects(getAllPortMeshes(), false) : [];
    if (portHits.length > 0) {
      const hitMesh = portHits[0].object;
      const { partId, portId, portLabel, portKind, noIdleSphere } = hitMesh.userData;
      const rect = container.getBoundingClientRect();

      if (noIdleSphere) {
        const partObj = partsById.get(partId);
        const t = partObj?.getPortWorldTransform(portId);
        if (t) {
          pinHoverRing.position.copy(t.pos).addScaledVector(t.dir, 0.2);
          pinHoverRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t.dir);
          pinHoverRing.material.color.setHex(
            appState.pendingCableDraft && !isPortCompatible(portKind, appState.pendingCableDraft.toKind)
              ? 0xef4444
              : 0x38bdf8
          );
          pinHoverRing.visible = true;
        }
      } else {
        pinHoverRing.visible = false;
      }

      if (appState.pendingPlugDraft) {
        const isSelf = appState.pendingPlugDraft.partId === partId;
        const acceptKinds = appState.pendingPlugDraft.acceptKinds || ['usbc', 'usba'];
        const compat = !isSelf && acceptKinds.includes(portKind);
        const needNames = acceptKinds.map((k) => CONNECTOR_LABELS[k] || k).join(' / ');
        const gotName = CONNECTOR_LABELS[portKind] || portKind;
        portTooltip.textContent = isSelf
          ? `Source Part (Click a compatible ${needNames} port on another part)`
          : compat
            ? `Plug Directly Into ${portLabel} (${gotName} — No Wire)`
            : `Incompatible (needs ${needNames}, port is ${gotName})`;
        renderer.domElement.style.cursor = compat ? 'pointer' : 'not-allowed';
      } else if (appState.pendingCableDraft) {
        const isSource =
          appState.pendingCableDraft.fromPartId === partId &&
          appState.pendingCableDraft.fromPortId === portId;
        const compat = !isSource && isPortCompatible(portKind, appState.pendingCableDraft.toKind);
        const needName = CONNECTOR_LABELS[appState.pendingCableDraft.toKind] || 'Connector';
        const gotName = CONNECTOR_LABELS[portKind] || 'Port';
        portTooltip.textContent = isSource
          ? 'Source Port (Click another port or empty space)'
          : compat
            ? `Connect ${needName} → ${portLabel}`
            : `Incompatible (needs ${needName}, port is ${gotName})`;
        renderer.domElement.style.cursor = compat ? 'pointer' : 'not-allowed';
      } else {
        portTooltip.textContent = `${portLabel} (Click to plug / add cable)`;
        renderer.domElement.style.cursor = 'pointer';
      }

      portTooltip.style.left = `${e.clientX - rect.left}px`;
      portTooltip.style.top = `${e.clientY - rect.top}px`;
      portTooltip.classList.remove('hidden');
      return;
    }

    pinHoverRing.visible = false;

    if (actions.handleBreadboardPointerMove?.(e, raycaster)) return;

    portTooltip.classList.add('hidden');
    renderer.domElement.style.cursor =
      appState.pendingCableDraft || appState.pendingPlugDraft || appState.bbPlugDraft || appState.bbWireDraft
        ? 'crosshair'
        : 'default';
  });

  window.addEventListener(
    'pointerup',
    (e) => {
      if (flyNav.handlePointerUp(e)) {
        actions.scheduleSessionSave?.(350);
        return;
      }
      actions.handleHolePointerUp(e);
    },
    { capture: true }
  );

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (appState.currentView !== 'workbench') return;

    if (e.button === 2) {
      const distR = Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y);
      if (distR > 5 || flyNav.wasFlyDragged() || appState.holeMode || transformControls.dragging) return;

      if (appState.measureMode) {
        actions.setMeasureMode?.(false);
        return;
      }

      updatePointerFromEvent(e);
      raycaster.setFromCamera(pointer, camera);

      const portHits = raycaster.intersectObjects(getAllPortMeshes(), false);
      if (portHits.length > 0) {
        actions.showPortContextMenu(portHits[0].object.userData, e.clientX, e.clientY);
        return;
      }

      const wpHits = raycaster.intersectObjects(cableManager.getSelectedWaypointMeshes(), false);
      if (wpHits.length > 0) {
        const { cableId, waypointIdx } = wpHits[0].object.userData;
        actions.showCableContextMenu(cableId, waypointIdx, false, e.clientX, e.clientY);
        return;
      }

      const freeEndHits = raycaster.intersectObjects(cableManager.getAllFreeEndMeshes(), false);
      if (freeEndHits.length > 0) {
        actions.showCableContextMenu(freeEndHits[0].object.userData.cableId, 0, true, e.clientX, e.clientY);
        return;
      }

      const partHits = intersectPartsPrioritized(raycaster);
      const cableHits = raycaster.intersectObjects(cableManager.getAllTubeMeshes(), false);

      const bestPart = partHits[0];
      const bestCable = cableHits[0];

      if (bestCable && (!bestPart || bestCable.distance < bestPart.distance)) {
        actions.showCableContextMenu(bestCable.object.userData.cableId, 0, false, e.clientX, e.clientY);
      } else if (bestPart) {
        const found = partsById.get(bestPart.object.userData.partId);
        if (found) actions.showPartContextMenu(found, e.clientX, e.clientY);
        else actions.showViewportContextMenu(e.clientX, e.clientY);
      } else {
        actions.showViewportContextMenu(e.clientX, e.clientY);
      }
      return;
    }

    if (appState.holeMode || e.button !== 0) return;
    const dist = Math.hypot(e.clientX - leftDownPos.x, e.clientY - leftDownPos.y);
    if (dist > 5 || transformControls.dragging) return;

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    if (appState.measureMode) {
      actions.handleMeasurePointerClick?.(raycaster);
      return;
    }

    const portHits = !appState.bbPlugDraft ? raycaster.intersectObjects(getAllPortMeshes(), false) : [];

    if (appState.pendingPlugDraft) {
      if (portHits.length > 0) {
        const { partId, portId, portKind } = portHits[0].object.userData;
        const acceptKinds = appState.pendingPlugDraft.acceptKinds || ['usbc', 'usba'];
        if (partId !== appState.pendingPlugDraft.partId && acceptKinds.includes(portKind)) {
          const sourcePart = partsById.get(appState.pendingPlugDraft.partId);
          const targetPart = partsById.get(partId);
          appState.pendingPlugDraft = null;
          document.getElementById('cablePickBanner').classList.add('hidden');
          renderer.domElement.style.cursor = 'default';
          if (sourcePart && targetPart) {
            actions.plugPartIntoTargetPort(sourcePart, targetPart, portId, portKind);
            actions.selectPart(sourcePart);
          }
        }
      } else {
        actions.cancelPlugPick();
      }
      return;
    }

    if (appState.pendingCableDraft) {
      if (portHits.length > 0) {
        const { partId, portId, portKind } = portHits[0].object.userData;
        actions.completeCableToPort(partId, portId, portKind);
        return;
      }
      if (actions.handleBreadboardPointerUp?.(e, raycaster)) return;
      actions.completeCableToAir(raycaster);
      return;
    }

    if (appState.popupSource && portHits.length === 0) {
      actions.closePortPopup();
      return;
    }

    if (portHits.length > 0) {
      const { partId, portId, portLabel, portKind } = portHits[0].object.userData;
      actions.openPortPopup(partId, portId, portLabel, portKind, e.clientX, e.clientY);
      return;
    }

    if (actions.handleBreadboardPointerUp?.(e, raycaster)) return;

    const wpHits = raycaster.intersectObjects(cableManager.getSelectedWaypointMeshes(), false);
    if (wpHits.length > 0) {
      const { cableId, waypointIdx } = wpHits[0].object.userData;
      actions.selectCable(cableId, waypointIdx, 'waypoint');
      return;
    }

    const freeEndHits = raycaster.intersectObjects(cableManager.getAllFreeEndMeshes(), false);
    if (freeEndHits.length > 0) {
      const { cableId } = freeEndHits[0].object.userData;
      actions.selectCable(cableId, 0, 'freeEnd');
      return;
    }

    const partHits = intersectPartsPrioritized(raycaster);
    const cableHits = raycaster.intersectObjects(cableManager.getAllTubeMeshes(), false);

    const bestPart = partHits[0];
    const bestCable = cableHits[0];

    if (bestCable && (!bestPart || bestCable.distance < bestPart.distance)) {
      actions.selectCable(bestCable.object.userData.cableId, 0, 'waypoint');
    } else if (bestPart) {
      const found = partsById.get(bestPart.object.userData.partId);
      if (found) actions.selectPart(found, { additive: e.shiftKey });
    } else if (!e.shiftKey) {
      actions.selectPart(null);
      actions.selectCable(null);
    }
  });

  document.getElementById('btnCancelCablePick').addEventListener('click', () => {
    actions.cancelBreadboardPlugMode?.({ restore: true });
    actions.cancelBreadboardWireMode?.();
  });

  window.addEventListener('blur', flyNav.handleBlur);
  window.addEventListener('keyup', (e) => {
    flyNav.handleKeyUp(normalizeSingleKey(e.key));
    if (appState.currentView === 'workbench' && appState.cameraMode === 'fly') {
      actions.scheduleSessionSave?.(450);
    }
  });

  window.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    const isTextInput =
      activeEl &&
      (activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        (activeEl.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'color'].includes(activeEl.type)));
    if (isTextInput) return;

    if (matchesKeybind(e, 'openSettings')) {
      e.preventDefault();
      actions.setAppView?.('settings');
      return;
    }

    const k = e.key.toLowerCase();

    if (matchesKeybind(e, 'saveProject')) {
      e.preventDefault();
      if (appState.currentView === 'workbench') actions.saveCurrentProjectToFolder();
      return;
    }
    if (matchesKeybind(e, 'copyPart')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        actions.copySelectedPart();
      }
      return;
    }
    if (matchesKeybind(e, 'pastePart')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        actions.pasteCopiedPart();
      }
      return;
    }
    if (matchesKeybind(e, 'undo')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        undo();
      }
      return;
    }
    if (matchesKeybind(e, 'redo') || ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'z')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        redo();
      }
      return;
    }

    if (k === 'escape') {
      actions.hideContextMenu?.();
      const caseModal = document.getElementById('caseModalOverlay');
      if (caseModal && !caseModal.classList.contains('hidden')) {
        actions.closeCaseModal();
      } else if (appState.bbPlugDraft) {
        actions.cancelBreadboardPlugMode({ restore: true });
      } else if (appState.bbWireDraft) {
        actions.cancelBreadboardWireMode();
      } else if (appState.holeDrag) {
        actions.cancelHoleDrag();
      } else if (appState.holeMode) {
        actions.setHoleMode(false);
      } else if (appState.measureMode) {
        actions.setMeasureMode?.(false);
      } else if (appState.popupSource) {
        actions.closePortPopup();
      } else if (appState.pendingPlugDraft) {
        actions.cancelPlugPick();
      } else if (appState.pendingCableDraft) {
        actions.cancelCablePick();
      } else if (appState.cameraMode === 'fly') {
        flyNav.setCameraMode('orbit');
      } else {
        actions.selectPart(null);
        actions.selectCable(null);
      }
      return;
    }

    if (appState.currentView !== 'workbench') return;

    if (flyNav.handleKeyDown(k, e)) return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey && ['1', '2', '3', '4', '5', '6'].includes(k)) {
      const idx = Number(k) - 1;
      if (DUPONT_WIRE_COLORS[idx]) {
        actions.setActiveWireColor?.(DUPONT_WIRE_COLORS[idx].key);
        return;
      }
    }

    if (matchesKeybind(e, 'rotateBbDraft') && appState.bbPlugDraft) {
      e.preventDefault();
      actions.rotateBreadboardDraft();
      return;
    }
    if (matchesKeybind(e, 'toggleHoleMode')) {
      e.preventDefault();
      actions.setHoleMode(!appState.holeMode);
      return;
    }
    if (matchesKeybind(e, 'toggleMeasure')) {
      e.preventDefault();
      actions.setMeasureMode?.(!appState.measureMode);
      return;
    }
    if (matchesKeybind(e, 'focusSelection')) {
      e.preventDefault();
      focusCameraOnSelection();
      return;
    }
    if (matchesKeybind(e, 'gizmoMove')) {
      e.preventDefault();
      actions.setGizmoMode('translate');
      actions.scheduleSessionSave?.();
      return;
    }
    if (matchesKeybind(e, 'gizmoRotate')) {
      e.preventDefault();
      actions.setGizmoMode('rotate');
      actions.scheduleSessionSave?.();
      return;
    }
    if (matchesKeybind(e, 'gizmoSpace')) {
      e.preventDefault();
      const sel = document.getElementById('gizmoSpaceSelect');
      const next = sel.value === 'local' ? 'world' : 'local';
      sel.value = next;
      transformControls.setSpace(next);
      actions.scheduleSessionSave?.();
      return;
    }
    if (
      matchesKeybind(e, 'deleteSelection') ||
      (getActiveKeybind('deleteSelection') === 'delete' && !e.ctrlKey && !e.metaKey && !e.altKey && k === 'backspace')
    ) {
      if (appState.selectedPart || appState.selectedParts.length > 0) {
        actions.deleteSelectedPart();
      } else if (cableManager.selectedCableId) {
        cableManager.removeCable(cableManager.selectedCableId);
        actions.selectCable(null);
        actions.renderCablesList();
        recordHistory();
      }
    }
  });

  Object.assign(actions, {
    setCameraMode: flyNav.setCameraMode,
    setFlySpeed: flyNav.setFlySpeed,
    updateCameraFly: flyNav.updateCameraFly,
    focusCameraOnSelection,
  });
}