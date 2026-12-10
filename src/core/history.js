// src/core/history.js
import { appState } from './state.js';
import { isCasePartType } from '../parts/casePart.js';

export function syncHistoryButtons() {
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const busy = Boolean(appState.transformControls?.dragging || appState.holeDrag);
  if (btnUndo) {
    btnUndo.disabled = busy || appState.undoStack.length <= 1;
  }
  if (btnRedo) {
    btnRedo.disabled = busy || appState.redoStack.length === 0;
  }
}

export function captureHistoryEntry() {
  return {
    stateJson: JSON.stringify({
      hasCase: Boolean(appState.cyberCase),
      caseConfig: appState.cyberCase ? appState.cyberCase.config : null,
      parts: appState.placedParts.map((p) => p.serialize()),
      cables: appState.cableManager.serialize(),
    }),
    selectedPartId: appState.selectedPart?.id || null,
    selectedCableId: appState.cableManager.selectedCableId || null,
    selectedWaypointIdx: appState.cableManager.selectedWaypointIdx || 0,
    cableGizmoTarget: appState.cableGizmoTarget,
  };
}

export function recordHistory() {
  const entry = captureHistoryEntry();
  const prev = appState.undoStack[appState.undoStack.length - 1];
  if (prev && prev.stateJson === entry.stateJson) {
    prev.selectedPartId = entry.selectedPartId;
    prev.selectedCableId = entry.selectedCableId;
    prev.selectedWaypointIdx = entry.selectedWaypointIdx;
    prev.cableGizmoTarget = entry.cableGizmoTarget;
    syncHistoryButtons();
    return;
  }
  appState.undoStack.push(entry);
  if (appState.undoStack.length > appState.MAX_HISTORY) {
    appState.undoStack.shift();
  }
  appState.redoStack.length = 0;
  appState.renderDirty = true;
  syncHistoryButtons();
  appState.actions.scheduleAutosave?.();
}

export function restoreHistoryEntry(entry) {
  if (!entry) return;
  const { actions, cableManager, placedParts, partsById, scene } = appState;

  actions.closePortPopup();
  actions.cancelCablePick();
  actions.cancelPlugPick();
  actions.cancelHoleDrag();
  actions.cancelBreadboardPlugMode?.({ restore: false });
  actions.cancelBreadboardWireMode?.();
  actions.hideContextMenu?.();
  actions.selectPart(null);
  actions.selectCable(null);

  cableManager.clearAll();
  cableManager.nextId = 1;
  while (placedParts.length > 0) {
    const p = placedParts.pop();
    p.group.parent?.remove(p.group);
    p.dispose();
  }
  partsById.clear();
  appState.nextPartNum = 1;
  actions.setActiveCasePart(null);

  const data = JSON.parse(entry.stateJson);
  const rawParts = Array.isArray(data.parts) ? data.parts : [];
  const casePartsData = rawParts.filter((p) => isCasePartType(p.type));
  const otherPartsData = rawParts.filter((p) => !isCasePartType(p.type));

  // Spawn case parts first so baseMountGroup/lidMountGroup exist for child parts
  casePartsData.forEach((pData) => actions.createPartInstance(pData.type, pData));

  if (casePartsData.length === 0 && data.hasCase !== false && data.caseConfig) {
    const cType = `case_${data.caseConfig.caseType || 'evergreen58'}`;
    actions.createPartInstance(cType, {
      type: cType,
      name: 'Enclosure',
      mountTarget: 'world',
      dims: { caseConfig: data.caseConfig },
      position: [0, 0, 0],
      rotation: [0, 0, 0],
    });
  }

  otherPartsData.forEach((pData) => actions.createPartInstance(pData.type, pData));

  if (Array.isArray(data.cables)) {
    data.cables.forEach((cData) => cableManager.addCable(cData));
  }

  actions.syncUiFromConfig();
  actions.refreshPortVisuals();
  scene.updateMatrixWorld(true);
  cableManager.updateAll(partsById);

  if (entry.selectedPartId && partsById.has(entry.selectedPartId)) {
    actions.selectPart(partsById.get(entry.selectedPartId));
  } else if (
    entry.selectedCableId &&
    cableManager.cables.some((c) => c.id === entry.selectedCableId)
  ) {
    actions.selectCable(
      entry.selectedCableId,
      entry.selectedWaypointIdx || 0,
      entry.cableGizmoTarget || 'waypoint'
    );
  }

  actions.renderPartsList();
  actions.renderCablesList();
  actions.renderCaseHolesList();
  actions.updateCableInspectorValues();
  actions.updateStatusBar?.();
  syncHistoryButtons();
  actions.scheduleAutosave?.();
  appState.cablesDirty = false;
}

export function undo() {
  if (appState.transformControls.dragging || appState.holeDrag || appState.undoStack.length <= 1) {
    return;
  }
  const current = appState.undoStack.pop();
  appState.redoStack.push(current);
  restoreHistoryEntry(appState.undoStack[appState.undoStack.length - 1]);
}

export function redo() {
  if (appState.transformControls.dragging || appState.holeDrag || appState.redoStack.length === 0) {
    return;
  }
  const next = appState.redoStack.pop();
  appState.undoStack.push(next);
  restoreHistoryEntry(next);
}