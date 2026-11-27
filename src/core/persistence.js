import { appState } from './state.js';
import { recordHistory, captureHistoryEntry } from './history.js';
import { saveManager, AUTOSAVE_FILENAME } from './saveManager.js';
import { isCasePartType } from '../parts/casePart.js';

export function buildProjectPayload(overrideName = null) {
  return {
    version: 9,
    projectName: overrideName || appState.projectName || 'Untitled Cyberdeck',
    updatedAt: new Date().toISOString(),
    hasCase: Boolean(appState.cyberCase),
    caseConfig: appState.cyberCase ? appState.cyberCase.config : null,
    trayItems: appState.trayItems.map((t) => ({ type: t.type, qty: t.qty || 1 })),
    parts: appState.placedParts.map((p) => p.serialize()),
    cables: appState.cableManager.serialize(),
  };
}

export function loadProjectPayload(data, filename = null) {
  const { actions, cableManager, placedParts, partsById } = appState;

  appState.projectName =
    data.projectName ||
    (filename && filename !== AUTOSAVE_FILENAME ? filename.replace(/\.json$/i, '') : 'Untitled Cyberdeck');
  appState.projectFilename = filename && filename !== AUTOSAVE_FILENAME ? filename : null;

  const titleInp = document.getElementById('projectTitleInput');
  if (titleInp) titleInp.value = appState.projectName;

  actions.closePortPopup();
  actions.cancelCablePick();
  actions.cancelPlugPick();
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

  const rawParts = Array.isArray(data.parts) ? data.parts : [];
  const casePartsData = rawParts.filter((p) => isCasePartType(p.type));
  const otherPartsData = rawParts.filter((p) => !isCasePartType(p.type));

  casePartsData.forEach((pData) => actions.createPartInstance(pData.type, pData));

  // Backward compatibility for legacy JSON saves where caseConfig was top-level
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

  if (Array.isArray(data.trayItems)) {
    appState.trayItems = data.trayItems.map((t) => ({ type: t.type, qty: t.qty || 1 }));
  } else {
    const counts = new Map();
    placedParts.forEach((p) => counts.set(p.type, (counts.get(p.type) || 0) + 1));
    appState.trayItems = [...counts.entries()].map(([type, qty]) => ({ type, qty }));
  }

  appState.undoStack = [captureHistoryEntry()];
  appState.redoStack = [];

  actions.syncUiFromConfig();
  actions.refreshPortVisuals();
  actions.renderPartsList();
  actions.renderCablesList();
  actions.renderCaseHolesList();
  actions.renderTrayUIs?.();
  appState.cablesDirty = true;
}

export function resetToNewBuild(caseType = null, projectName = 'Untitled Cyberdeck') {
  const { actions, cableManager, placedParts, partsById } = appState;

  appState.projectName = projectName;
  appState.projectFilename = null;
  const titleInp = document.getElementById('projectTitleInput');
  if (titleInp) titleInp.value = projectName;

  actions.closePortPopup();
  actions.cancelCablePick();
  actions.cancelPlugPick();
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

  if (caseType) {
    actions.createPartInstance(`case_${caseType}`);
  }

  actions.syncUiFromConfig();
  actions.refreshPortVisuals();
  actions.renderPartsList();
  actions.renderCablesList();
  actions.renderCaseHolesList();
  actions.renderTrayUIs?.();

  appState.undoStack = [captureHistoryEntry()];
  appState.redoStack = [];
  appState.cablesDirty = true;
}

export function initPersistence() {
  const statusEl = document.getElementById('autosaveStatus');
  let autosaveTimer = null;

  function setStatus(text, isSaved = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = isSaved ? 'var(--pastel-sage)' : 'var(--muted)';
  }

  async function runAutosave() {
    if (
      appState.placedParts.length === 0 &&
      (!appState.cyberCase || Object.keys(appState.cyberCase.config.holes || {}).length === 0)
    ) {
      return;
    }
    try {
      setStatus('Saving...');
      await saveManager.writeSave(AUTOSAVE_FILENAME, buildProjectPayload());
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setStatus(`Auto-saved ${now}`, true);
      appState.actions.refreshHomeSaves?.();
    } catch {
      setStatus('Auto-save offline');
    }
  }

  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    setStatus('Unsaved edits...');
    autosaveTimer = setTimeout(runAutosave, 1800);
  }

  async function saveCurrentProjectToFolder() {
    const titleInp = document.getElementById('projectTitleInput');
    const cleanName = (titleInp?.value || appState.projectName || 'Untitled Cyberdeck').trim();
    appState.projectName = cleanName || 'Untitled Cyberdeck';
    const filename = saveManager.slugifyFilename(appState.projectName);
    appState.projectFilename = filename;

    try {
      setStatus('Saving project...');
      await saveManager.writeSave(filename, buildProjectPayload(appState.projectName));
      await saveManager.writeSave(AUTOSAVE_FILENAME, buildProjectPayload(appState.projectName));
      setStatus(`Saved ${filename}`, true);
      appState.actions.refreshHomeSaves?.();
    } catch (err) {
      alert('Could not save project: ' + err.message);
      setStatus('Save failed');
    }
  }

  function exportJsonDownload() {
    const payload = buildProjectPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = saveManager.slugifyFilename(appState.projectName);
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById('btnSaveProject').addEventListener('click', saveCurrentProjectToFolder);
  document.getElementById('btnSaveJson').addEventListener('click', exportJsonDownload);

  const fileInput = document.getElementById('fileInput');
  document.getElementById('btnLoadJson').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      loadProjectPayload(data, file.name);
      appState.actions.setAppView('workbench');
      scheduleAutosave();
      recordHistory();
    } catch (err) {
      alert('Could not load JSON file: ' + err.message);
    }
    fileInput.value = '';
  });

  Object.assign(appState.actions, {
    scheduleAutosave,
    saveCurrentProjectToFolder,
    exportJsonDownload,
    loadProjectPayload,
    resetToNewBuild,
  });
}