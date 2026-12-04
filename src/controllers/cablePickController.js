import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { CONNECTOR_LABELS, getPlugFreeEndQuaternion, isPortCompatible } from '../cables/cableCatalog.js';
import { createDirectPlugSnap } from './directPlugSnap.js';
import { createPortPopupMenu } from './portPopupMenu.js';

export function initCablePickController() {
  const { renderer, scene, camera, transformControls, actions } = appState;

  const cablePickBanner = document.getElementById('cablePickBanner');
  const cablePickBannerText = document.getElementById('cablePickBannerText');
  const btnBannerSkipWire = document.getElementById('btnBannerSkipWire');

  function clearBannerButtons() {
    if (btnBannerSkipWire) btnBannerSkipWire.classList.add('hidden');
    actions.updateBannerExtras?.({});
  }

  const directPlug = createDirectPlugSnap({ clearBannerButtons });
  let popupMenu = null;

  function cancelCablePick() {
    if (!appState.pendingCableDraft) return;
    appState.pendingCableDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    popupMenu?.refreshPortVisuals();

    if (appState.selectedPart && !appState.holeMode && !appState.pendingPlugDraft && !appState.selectedPart.dims.bbMount) {
      transformControls.attach(appState.selectedPart.group);
    } else if (appState.cableManager.selectedCableId && !appState.holeMode && !appState.pendingPlugDraft) {
      actions.selectCable(
        appState.cableManager.selectedCableId,
        appState.cableManager.selectedWaypointIdx,
        appState.cableGizmoTarget
      );
    }
  }

  function cancelPlugPick() {
    if (!appState.pendingPlugDraft) return;
    appState.pendingPlugDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    popupMenu?.refreshPortVisuals();

    if (appState.selectedPart && !appState.holeMode && !appState.pendingCableDraft && !appState.selectedPart.dims.bbMount) {
      transformControls.attach(appState.selectedPart.group);
    }
  }

  function advanceHarnessQueue(queue) {
    if (!queue || queue.length === 0) {
      appState.pendingCableDraft = null;
      cablePickBanner.classList.add('hidden');
      clearBannerButtons();
      renderer.domElement.style.cursor = 'default';
      popupMenu?.refreshPortVisuals();
      return;
    }

    const next = queue[0];
    const remaining = queue.slice(1);
    const branchNum = 4 - remaining.length;

    appState.pendingCableDraft = {
      mode: 'attachFreeEnd',
      cableId: next.id,
      fromPartId: next.fromPartId,
      fromPortId: next.fromPortId,
      toKind: 'dupont',
      harnessQueue: remaining,
      label: next.branchLabel || `Wire ${branchNum}`,
    };

    clearBannerButtons();
    if (btnBannerSkipWire) btnBannerSkipWire.classList.remove('hidden');
    cablePickBannerText.textContent = `4-Pin Breakout (${branchNum}/4 · ${next.branchLabel}): Click ANY ESP32 pin, Pi pin, or Breadboard hole`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    popupMenu?.refreshPortVisuals();
  }

  function startCablePickDest(cableOption) {
    if (!appState.popupSource) return;
    const src = { ...appState.popupSource };
    popupMenu?.closePortPopup();
    actions.selectPart(null);
    actions.selectCable(null);
    transformControls.detach();

    if (cableOption.isSplitter4) {
      scene.updateMatrixWorld(true);
      const branches = appState.cableManager.addHarness4({
        fromPartId: src.partId,
        fromPortId: src.portId,
        type: cableOption.key,
        partsById: appState.partsById,
      });
      appState.cableManager.updateAll(appState.partsById);
      actions.renderCablesList();
      recordHistory();
      advanceHarnessQueue(branches);
      return;
    }

    const destLabel = CONNECTOR_LABELS[cableOption.toKind] || 'Connector';
    appState.pendingCableDraft = {
      mode: 'new',
      fromPartId: src.partId,
      fromPortId: src.portId,
      cableType: cableOption.key,
      toKind: cableOption.toKind,
      label: cableOption.label,
    };

    clearBannerButtons();
    actions.updateBannerExtras?.({ showWireColors: cableOption.toKind === 'dupont' });
    cablePickBannerText.textContent = `${cableOption.label}: Click a green ${destLabel} port to plug in, or click empty space for a floating ${destLabel} end`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    popupMenu?.refreshPortVisuals();
  }

  popupMenu = createPortPopupMenu({
    startCablePickDest,
    startPlugPick3D: directPlug.startPlugPick3D,
    plugPartIntoTargetPort: directPlug.plugPartIntoTargetPort,
  });

  function startAttachFreeEnd(cableId) {
    const cable = appState.cableManager.cables.find((c) => c.id === cableId);
    if (!cable || !cable.freeEndGroup) return;
    popupMenu.closePortPopup();
    cancelPlugPick();
    transformControls.detach();

    const destLabel = CONNECTOR_LABELS[cable.freeEndKind] || 'Connector';
    appState.pendingCableDraft = {
      mode: 'attachFreeEnd',
      cableId: cable.id,
      fromPartId: cable.fromPartId,
      fromPortId: cable.fromPortId,
      toKind: cable.freeEndKind,
      label: destLabel,
    };

    clearBannerButtons();
    cablePickBannerText.textContent = `Plug floating ${destLabel} end: Click a green compatible ${destLabel} port`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    popupMenu.refreshPortVisuals();
  }

  function computeAirFloatingTransform(fromPartId, fromPortId, raycaster) {
    const partA = appState.partsById.get(fromPartId);
    const tA = partA?.getPortWorldTransform(fromPortId);
    const fallbackPos = tA
      ? tA.pos.clone().addScaledVector(tA.dir, 40)
      : new THREE.Vector3(0, (appState.cyberCase?.getInnerFloorY() ?? 0) + 14, 0);

    if (!tA) {
      return { position: fallbackPos.toArray(), rotation: [0, 0, 0] };
    }

    const planeAnchor = tA.pos.clone().addScaledVector(tA.dir, 35);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const airPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, planeAnchor);
    const hitPt = new THREE.Vector3();
    const gotHit = raycaster.ray.intersectPlane(airPlane, hitPt);

    let spawnPos = gotHit && hitPt.distanceTo(tA.pos) < 350 ? hitPt : fallbackPos;
    if (spawnPos.distanceTo(tA.pos) < 18) {
      spawnPos = tA.pos.clone().addScaledVector(tA.dir, 28);
    }

    const outDir = spawnPos.clone().sub(tA.pos);
    if (outDir.lengthSq() < 0.01) outDir.copy(tA.dir);
    else outDir.normalize();

    const quat = getPlugFreeEndQuaternion(outDir, tA.up || new THREE.Vector3(0, 1, 0));
    const euler = new THREE.Euler().setFromQuaternion(quat);
    return {
      position: spawnPos.toArray(),
      rotation: [euler.x, euler.y, euler.z],
    };
  }

  function completeCableToAir(raycaster) {
    if (!appState.pendingCableDraft) return;
    if (appState.pendingCableDraft.mode === 'attachFreeEnd') {
      if (appState.pendingCableDraft.harnessQueue) {
        advanceHarnessQueue(appState.pendingCableDraft.harnessQueue);
        return;
      }
      cancelCablePick();
      return;
    }

    const draft = { ...appState.pendingCableDraft };
    const freeEnd = computeAirFloatingTransform(draft.fromPartId, draft.fromPortId, raycaster);

    const cable = appState.cableManager.addCable({
      fromPartId: draft.fromPartId,
      fromPortId: draft.fromPortId,
      type: draft.cableType,
      freeEndKind: draft.toKind,
      freeEnd,
    });

    appState.pendingCableDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    popupMenu.refreshPortVisuals();

    scene.updateMatrixWorld(true);
    appState.cableManager.updateAll(appState.partsById);
    actions.selectCable(cable.id, 0, 'freeEnd');
    actions.renderCablesList();
    recordHistory();
  }

  function completeCableToPort(partId, portId, portKind) {
    if (!appState.pendingCableDraft) return;
    if (
      appState.pendingCableDraft.fromPartId === partId &&
      appState.pendingCableDraft.fromPortId === portId
    ) {
      return;
    }
    if (!isPortCompatible(portKind, appState.pendingCableDraft.toKind)) {
      return;
    }

    const draft = { ...appState.pendingCableDraft };
    const queue = draft.harnessQueue;
    appState.pendingCableDraft = null;

    let targetCableId = null;
    if (draft.mode === 'attachFreeEnd') {
      appState.cableManager.attachFreeEndToPort(draft.cableId, partId, portId);
      targetCableId = draft.cableId;
    } else {
      const cable = appState.cableManager.addCable({
        fromPartId: draft.fromPartId,
        fromPortId: draft.fromPortId,
        toPartId: partId,
        toPortId: portId,
        type: draft.cableType,
      });
      targetCableId = cable.id;
    }

    scene.updateMatrixWorld(true);
    appState.cableManager.updateAll(appState.partsById);
    actions.renderCablesList();
    recordHistory();

    if (queue && queue.length > 0) {
      advanceHarnessQueue(queue);
    } else {
      cablePickBanner.classList.add('hidden');
      clearBannerButtons();
      renderer.domElement.style.cursor = 'default';
      popupMenu.refreshPortVisuals();
      actions.selectCable(targetCableId, 0, 'waypoint');
    }
  }

  if (btnBannerSkipWire) {
    btnBannerSkipWire.addEventListener('click', (e) => {
      e.stopPropagation();
      if (appState.pendingCableDraft?.harnessQueue) {
        advanceHarnessQueue(appState.pendingCableDraft.harnessQueue);
      } else {
        cancelCablePick();
      }
    });
  }

  document.getElementById('btnCancelCablePick').addEventListener('click', (e) => {
    e.stopPropagation();
    cancelCablePick();
    cancelPlugPick();
  });

  Object.assign(actions, {
    refreshPortVisuals: popupMenu.refreshPortVisuals,
    closePortPopup: popupMenu.closePortPopup,
    cancelCablePick,
    cancelPlugPick,
    startPlugPick3D: directPlug.startPlugPick3D,
    plugPartIntoTargetPort: directPlug.plugPartIntoTargetPort,
    openPortPopup: popupMenu.openPortPopup,
    startAttachFreeEnd,
    completeCableToAir,
    completeCableToPort,
  });
}