// src/core/persistence.js
import { appState } from './state.js';
import { recordHistory, captureHistoryEntry, syncHistoryButtons } from './history.js';
import { saveManager, AUTOSAVE_FILENAME } from './saveManager.js';
import { isCasePartType } from '../parts/casePart.js';
import { getSettings } from './settings.js';
import {
  getCachedAppData,
  scheduleAppDataWrite,
  writeAppDataImmediate,
  flushPendingAppDataBeacon,
} from './appData.js';

function isUnnamedProject(name) {
  const s = String(name ?? '').trim().toLowerCase();
  return !s || s === 'untitled cyberdeck';
}

function normalizeTrayTypes(rawTray) {
  const seen = new Set();
  const out = [];
  rawTray.forEach((item) => {
    const type = typeof item === 'string' ? item : item?.type;
    if (!type || seen.has(type)) return;
    seen.add(type);
    out.push({ type });
  });
  return out;
}

export function buildProjectPayload(overrideName = null) {
  const rawName = (overrideName ?? appState.projectName ?? '').trim();
  const resolvedName = rawName || 'Untitled Cyberdeck';
  return {
    version: 9,
    projectName: resolvedName,
    updatedAt: new Date().toISOString(),
    hasCase: Boolean(appState.cyberCase),
    caseConfig: appState.cyberCase ? appState.cyberCase.config : null,
    sceneSettings: {
      envMode: appState.envMode || 'void',
      lightMode: appState.lightMode || 'full',
      lightIntensity: appState.lightIntensity ?? 1.0,
      lightSourceTilt: appState.lightSourceTilt ?? 24,
      lightSourceAzimuth: appState.lightSourceAzimuth ?? 38,
      gridVisible: appState.gridVisible !== false,
    },
    trayItems: normalizeTrayTypes(appState.trayItems).map((t) => ({ type: t.type })),
    parts: appState.placedParts.map((p) => p.serialize()),
    cables: appState.cableManager.serialize(),
  };
}

function prepareProjectLoad(data, filename = null) {
  const { actions, cableManager, placedParts, partsById } = appState;

  const loadedName =
    data.projectName ||
    (filename && filename !== AUTOSAVE_FILENAME ? filename.replace(/\.json$/i, '') : '');
  appState.projectName = loadedName;
  appState.projectFilename = filename && filename !== AUTOSAVE_FILENAME ? filename : null;

  const titleInp = document.getElementById('projectTitleInput');
  if (titleInp) {
    titleInp.value = isUnnamedProject(loadedName) ? '' : loadedName;
  }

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

  return otherPartsData;
}

function finalizeProjectLoad(data) {
  const { actions, cableManager, placedParts } = appState;

  if (Array.isArray(data.cables)) {
    data.cables.forEach((cData) => cableManager.addCable(cData));
  }

  if (Array.isArray(data.trayItems)) {
    appState.trayItems = normalizeTrayTypes(data.trayItems);
  } else {
    appState.trayItems = normalizeTrayTypes(placedParts.map((p) => p.type));
  }

  if (data.sceneSettings) {
    const ss = data.sceneSettings;
    actions.setEnvironmentMode?.(ss.envMode === 'desk' ? 'desk' : 'void');
    actions.setLightingMode?.(ss.lightMode === 'source' ? 'source' : 'full');
    actions.setLightIntensity?.(ss.lightIntensity ?? 1.0);
    actions.setLightSourceAngles?.(ss.lightSourceTilt ?? 24, ss.lightSourceAzimuth ?? 38);
    actions.setGridVisible?.(ss.gridVisible !== false);
  }

  appState.undoStack = [captureHistoryEntry()];
  appState.redoStack = [];
  syncHistoryButtons();

  actions.syncUiFromConfig();
  actions.refreshPortVisuals();
  actions.renderPartsList();
  actions.renderCablesList();
  actions.renderCaseHolesList();
  actions.renderTrayUIs?.();
  actions.updateStatusBar?.();
  actions.syncTopbarContext?.();
  appState.cablesDirty = true;
  appState.renderDirty = true;
}

let activeAsyncLoadSeq = 0;

export function loadProjectPayload(data, filename = null) {
  activeAsyncLoadSeq += 1;
  const otherPartsData = prepareProjectLoad(data, filename);
  otherPartsData.forEach((pData) => appState.actions.createPartInstance(pData.type, pData));
  finalizeProjectLoad(data);
}

export async function loadProjectPayloadAsync(data, filename = null) {
  const seq = ++activeAsyncLoadSeq;
  const otherPartsData = prepareProjectLoad(data, filename);
  let sliceStart = performance.now();

  for (let i = 0; i < otherPartsData.length; i++) {
    if (seq !== activeAsyncLoadSeq) return false;
    const pData = otherPartsData[i];
    appState.actions.createPartInstance(pData.type, pData);
    if (i < otherPartsData.length - 1 && performance.now() - sliceStart > 9) {
      await new Promise((r) => requestAnimationFrame(r));
      sliceStart = performance.now();
    }
  }

  if (seq !== activeAsyncLoadSeq) return false;
  finalizeProjectLoad(data);
  return true;
}

export function resetToNewBuild(caseType = null, projectName = '') {
  const { actions, cableManager, placedParts, partsById } = appState;

  appState.projectName = projectName;
  appState.projectFilename = null;
  const titleInp = document.getElementById('projectTitleInput');
  if (titleInp) titleInp.value = isUnnamedProject(projectName) ? '' : projectName;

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
  actions.updateStatusBar?.();
  actions.syncTopbarContext?.();

  appState.undoStack = [captureHistoryEntry()];
  appState.redoStack = [];
  syncHistoryButtons();
  appState.cablesDirty = true;
  appState.actions.scheduleSessionSave?.();
}

export function excavateBuild() {
  const { actions, cableManager, placedParts, partsById } = appState;

  actions.closePortPopup();
  actions.cancelCablePick();
  actions.cancelPlugPick();
  actions.cancelHoleDrag?.();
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

  actions.syncUiFromConfig();
  actions.refreshPortVisuals();
  actions.renderPartsList();
  actions.renderCablesList();
  actions.renderCaseHolesList();
  actions.updateStatusBar?.();
  actions.syncTopbarContext?.();

  appState.cablesDirty = true;
  recordHistory();
  appState.actions.scheduleSessionSave?.();
}

export function initPersistence() {
  const statusEl = document.getElementById('autosaveStatus');
  let autosaveTimer = null;
  let sessionSaveTimer = 0;
  let sessionDirty = false;
  let isRestoringSession = false;

  function setStatus(text, isSaved = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = isSaved ? 'var(--pastel-sage)' : 'var(--muted)';
    const dotEl = document.getElementById('autosaveDot');
    if (dotEl) {
      dotEl.classList.toggle('is-saved', Boolean(isSaved));
      dotEl.classList.toggle('is-dirty', !isSaved && String(text).toLowerCase().includes('unsaved'));
    }
  }

  function buildSessionSnapshot() {
    const { camera, orbitControls, transformControls, cableManager } = appState;
    const leftDock = document.getElementById('left-dock');
    const bottomDock = document.getElementById('vpBottomDock');
    const outlinerSlot = document.getElementById('rightOutlinerSlot');
    const inspectorSlot = document.getElementById('rightInspectorSlot');
    const homeViewEl = document.getElementById('view-home');
    const showcaseFrame = document.getElementById('homeShowcaseFrame');
    const gizmoSpaceSel = document.getElementById('gizmoSpaceSelect');
    const gizmoSnapSel = document.getElementById('gizmoSnapSelect');
    const measureUnitSel = document.getElementById('measureUnitSelect');
    const outlinerCollapsed = Boolean(outlinerSlot?.classList.contains('is-collapsed'));
    const inspectorCollapsed = Boolean(inspectorSlot?.classList.contains('is-collapsed'));

    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      lastView: appState.currentView || 'home',
      projectFilename: appState.projectFilename || null,
      workbench: buildProjectPayload(),
      camera: {
        position: camera ? camera.position.toArray() : [220, 210, 260],
        target: orbitControls ? orbitControls.target.toArray() : [0, 50, 0],
        cameraMode: appState.cameraMode || 'orbit',
        flySpeed: appState.flySpeed || 220,
      },
      selection: {
        selectedPartIds: appState.selectedParts.map((p) => p.id),
        primaryPartId: appState.selectedPart?.id || null,
        selectedCableId: cableManager?.selectedCableId || null,
      },
      ui: {
        leftCollapsed: Boolean(leftDock?.classList.contains('collapsed')),
        bottomCollapsed: Boolean(bottomDock?.classList.contains('is-collapsed')),
        rightCollapsed: outlinerCollapsed && inspectorCollapsed,
        outlinerCollapsed,
        inspectorCollapsed,
        rightSplitRatio: typeof appState.rightSplitRatio === 'number' ? appState.rightSplitRatio : 0.5,
        activeLeftTab: appState.activeLeftTab || 'left-tab-tray',
        activeRightTab: appState.activeRightTab || 'inspector-selection',
        outlinerHeight: '',
        activeWireColor: appState.activeWireColor || 'dupont_red',
        gizmoMode: transformControls?.getMode?.() || 'translate',
        gizmoSpace: gizmoSpaceSel?.value || 'local',
        gizmoSnap: gizmoSnapSel?.value || '1',
        measureUnit: measureUnitSel?.value || 'mm',
        homeScrollTop: homeViewEl ? homeViewEl.scrollTop : 0,
        homeOutlinerOpen: Boolean(showcaseFrame?.classList.contains('is-outliner-open')),
        shopCategory: appState.activePartCategory || 'All',
        shopSearch: appState.partSearchQuery || '',
        shopQuickFilter: appState.shopQuickFilter || 'all',
        shopSort: appState.shopSortBy || 'default',
        shopInspectedType: appState.shopInspectedType || null,
      },
    };
  }

  function scheduleSessionSave(delayMs = 260) {
    if (isRestoringSession) return;
    if (!getSettings().restoreSession) return;
    sessionDirty = true;
    clearTimeout(sessionSaveTimer);
    sessionSaveTimer = setTimeout(() => {
      sessionSaveTimer = 0;
      if (isRestoringSession || !getSettings().restoreSession || !sessionDirty) return;
      sessionDirty = false;
      const snap = buildSessionSnapshot();
      writeAppDataImmediate('session', snap);
    }, Math.max(0, delayMs));
  }

  async function saveSessionNow() {
    clearTimeout(sessionSaveTimer);
    sessionSaveTimer = 0;
    sessionDirty = false;
    const snap = buildSessionSnapshot();
    return await writeAppDataImmediate('session', snap);
  }

  function restoreSessionOnStartup() {
    const settings = getSettings();
    const session = getCachedAppData('session');
    if (!settings.restoreSession || !session || typeof session !== 'object') {
      return { restoredView: 'home', hasSession: false };
    }

    isRestoringSession = true;
    try {
      const { actions, camera, orbitControls, transformControls } = appState;

      if (session.workbench && typeof session.workbench === 'object') {
        const wbPayload = {
          ...session.workbench,
          trayItems: settings.restoreTray ? session.workbench.trayItems : [],
        };
        loadProjectPayload(wbPayload, session.projectFilename || null);
      }

      if (settings.restoreCamera && session.camera) {
        const cam = session.camera;
        if (Array.isArray(cam.position) && cam.position.length === 3 && camera) {
          camera.position.fromArray(cam.position);
        }
        if (Array.isArray(cam.target) && cam.target.length === 3 && orbitControls) {
          orbitControls.target.fromArray(cam.target);
        }
        camera?.lookAt(orbitControls ? orbitControls.target : [0, 50, 0]);
        orbitControls?.update();
        if (cam.flySpeed) actions.setFlySpeed?.(cam.flySpeed);
        if (cam.cameraMode) actions.setCameraMode?.(cam.cameraMode);
      }

      if (settings.restoreUiState && session.ui) {
        const ui = session.ui;
        if (typeof ui.rightSplitRatio === 'number' && ui.rightSplitRatio >= 0.2 && ui.rightSplitRatio <= 0.8) {
          appState.rightSplitRatio = ui.rightSplitRatio;
        }
        const outCollapsed = ui.outlinerCollapsed !== undefined ? Boolean(ui.outlinerCollapsed) : Boolean(ui.rightCollapsed);
        const inspCollapsed = ui.inspectorCollapsed !== undefined ? Boolean(ui.inspectorCollapsed) : Boolean(ui.rightCollapsed);
        actions.setOutlinerOpen?.(!outCollapsed, { skipSave: true });
        actions.setInspectorOpen?.(!inspCollapsed, { skipSave: true });
        actions.setLeftOpen?.(!ui.leftCollapsed, { skipSave: true });
        actions.setBottomControlsOpen?.(!ui.bottomCollapsed, { skipSave: true });
        if (ui.activeLeftTab) {
          actions.switchLeftTab?.(ui.activeLeftTab, { openDrawer: !ui.leftCollapsed, skipSave: true });
        }
        if (ui.activeWireColor) actions.setActiveWireColor?.(ui.activeWireColor);
        if (ui.gizmoMode) actions.setGizmoMode?.(ui.gizmoMode);
        if (ui.gizmoSpace) {
          const sel = document.getElementById('gizmoSpaceSelect');
          if (sel) sel.value = ui.gizmoSpace;
          transformControls?.setSpace(ui.gizmoSpace);
        }
        if (ui.gizmoSnap !== undefined) {
          actions.applyGizmoSnap?.(ui.gizmoSnap);
        }
        if (ui.measureUnit) {
          const mSel = document.getElementById('measureUnitSelect');
          if (mSel) mSel.value = ui.measureUnit;
        }
        if (ui.homeOutlinerOpen) {
          const showcaseFrame = document.getElementById('homeShowcaseFrame');
          const btnToggleHomeOutliner = document.getElementById('btnToggleHomeOutliner');
          const showcaseSidebar = document.getElementById('homeShowcaseSidebar');
          showcaseFrame?.classList.add('is-outliner-open');
          btnToggleHomeOutliner?.setAttribute('aria-expanded', 'true');
          showcaseSidebar?.setAttribute('aria-hidden', 'false');
        }
        actions.applyShopSessionState?.(ui);
      }

      if (session.selection) {
        const sel = session.selection;
        if (Array.isArray(sel.selectedPartIds) && sel.selectedPartIds.length > 0) {
          sel.selectedPartIds.forEach((id, idx) => {
            const p = appState.partsById.get(id);
            if (p) actions.selectPart?.(p, { additive: idx > 0 });
          });
          if (sel.primaryPartId && appState.partsById.has(sel.primaryPartId)) {
            actions.selectPart?.(appState.partsById.get(sel.primaryPartId), {
              additive: sel.selectedPartIds.length > 1,
            });
          }
        } else if (sel.selectedCableId) {
          actions.selectCable?.(sel.selectedCableId, 0, 'waypoint');
        }
      }

      if (settings.restoreUiState && session.ui?.activeRightTab) {
        actions.switchRightTab?.(session.ui.activeRightTab, { openDrawer: false, skipSave: true });
      }

      const validViews = new Set(['home', 'shop', 'workbench', 'settings']);
      const targetView =
        settings.startupPageMode === 'always_home'
          ? 'home'
          : validViews.has(session.lastView)
            ? session.lastView
            : 'home';

      return {
        restoredView: targetView,
        hasSession: true,
        homeScrollTop: settings.restoreUiState ? Number(session.ui?.homeScrollTop) || 0 : 0,
      };
    } catch (err) {
      console.warn('Could not restore session:', err);
      return { restoredView: 'home', hasSession: false };
    } finally {
      isRestoringSession = false;
    }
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
      setStatus('Offline');
    }
  }

  function scheduleAutosave() {
    scheduleSessionSave(240);
    clearTimeout(autosaveTimer);
    const delayMs = Number(getSettings().autosaveIntervalMs ?? 1800);
    if (delayMs <= 0) {
      setStatus('Auto-save off');
      return;
    }
    setStatus('Unsaved edits...');
    autosaveTimer = setTimeout(runAutosave, delayMs);
  }

  function syncAutosaveInterval() {
    const delayMs = Number(getSettings().autosaveIntervalMs ?? 1800);
    if (delayMs <= 0) {
      clearTimeout(autosaveTimer);
      setStatus('Auto-save off');
    } else if (statusEl?.textContent === 'Auto-save off') {
      setStatus('Ready');
    }
  }

  async function saveCurrentProjectToFolder() {
    const titleInp = document.getElementById('projectTitleInput');
    let cleanName = (titleInp?.value ?? appState.projectName ?? '').trim();

    if (!appState.projectFilename && isUnnamedProject(cleanName) && appState.actions.showPromptDialog) {
      const entered = await appState.actions.showPromptDialog({
        title: 'Save Project',
        message: 'Name this build before saving, or leave blank to auto-generate an 8-digit ID + date/time filename.',
        defaultValue: '',
        placeholder: 'e.g. Cyberdeck v1 (blank = auto-ID)',
        confirmLabel: 'Save Project',
        confirmTone: 'sage',
      });
      if (entered === null) return;
      cleanName = entered.trim();
    }

    let filename;
    if (isUnnamedProject(cleanName)) {
      const autoBase = saveManager.generateDefaultSaveBase();
      cleanName = autoBase;
      filename = `${autoBase}.json`;
    } else {
      filename = saveManager.slugifyFilename(cleanName);
    }

    appState.projectName = cleanName;
    appState.projectFilename = filename;
    if (titleInp) titleInp.value = cleanName;
    appState.actions.syncTopbarContext?.();
    scheduleSessionSave(50);

    try {
      setStatus('Saving...');
      await saveManager.writeSave(filename, buildProjectPayload(cleanName));
      await saveManager.writeSave(AUTOSAVE_FILENAME, buildProjectPayload(cleanName));
      setStatus(`Saved ${filename}`, true);
      appState.actions.refreshHomeSaves?.();
      appState.actions.showNotification?.({
        id: 'project-saved',
        tone: 'sage',
        title: 'Project Saved',
        message: `Saved "${cleanName}" (${filename}).`,
        duration: 4000,
      });
    } catch (err) {
      setStatus('Save failed');
      appState.actions.showNotification?.({
        id: 'project-save-error',
        tone: 'rose',
        title: 'Save Failed',
        message: `Could not save project: ${err.message}`,
        duration: 6000,
      });
    }
  }

  function exportJsonDownload() {
    const raw = (appState.projectName || '').trim();
    const exportBase = isUnnamedProject(raw) ? saveManager.generateDefaultSaveBase() : raw;
    const payload = buildProjectPayload(exportBase);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = saveManager.slugifyFilename(exportBase);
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
      await loadProjectPayloadAsync(data, file.name);
      appState.actions.setAppView('workbench');
      scheduleAutosave();
      recordHistory();
    } catch (err) {
      appState.actions.showNotification?.({
        id: 'project-import-error',
        tone: 'rose',
        title: 'Import Failed',
        message: `Could not load JSON file: ${err.message}`,
        duration: 6000,
      });
    }
    fileInput.value = '';
  });

  const flushOnExit = () => {
    flushPendingAppDataBeacon(() => {
      if (sessionDirty && !isRestoringSession && getSettings().restoreSession) {
        clearTimeout(sessionSaveTimer);
        sessionSaveTimer = 0;
        sessionDirty = false;
        scheduleAppDataWrite('session', buildSessionSnapshot(), 0);
      }
    });
  };
  window.addEventListener('pagehide', flushOnExit);
  window.addEventListener('beforeunload', flushOnExit);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOnExit();
  });

  syncHistoryButtons();
  syncAutosaveInterval();

  Object.assign(appState.actions, {
    scheduleAutosave,
    syncAutosaveInterval,
    scheduleSessionSave,
    saveSessionNow,
    restoreSessionOnStartup,
    saveCurrentProjectToFolder,
    exportJsonDownload,
    loadProjectPayload,
    loadProjectPayloadAsync,
    resetToNewBuild,
    excavateBuild,
  });
}