// src/controllers/caseSettingsPanel.js
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { getCasePreset } from '../case/caseConfig.js';
import { getSettings, updateSettings } from '../core/settings.js';

export function initCaseSettingsPanel() {
  const { actions } = appState;

  const lidSlider = document.getElementById('lidAngleSlider');
  const lidAngleVal = document.getElementById('lidAngleVal');
  const btnCloseLid = document.getElementById('btnCloseLid');
  const btnOpenLid = document.getElementById('btnOpenLid');
  const chkRubberLiner = document.getElementById('chkRubberLiner');
  const chkClearanceBox = document.getElementById('chkClearanceBox');
  const viewModeSelect = document.getElementById('viewModeSelect');

  const chkGrid = document.getElementById('chkGrid');
  const chkColoredPins = document.getElementById('chkColoredPins');

  const chkSimPower = document.getElementById('chkSimPower');
  const chkSimXray = document.getElementById('chkSimXray');
  const chkSimProtected = document.getElementById('chkSimProtected');
  const simFlowDirSelect = document.getElementById('simFlowDirSelect');

  function updateReadout() {
    if (!appState.cyberCase) {
      document.getElementById('readWidth').textContent = '--';
      document.getElementById('readDepth').textContent = '--';
      document.getElementById('readBaseH').textContent = '--';
      document.getElementById('readLidH').textContent = '--';
      document.getElementById('readTotalH').textContent = '--';
      return;
    }
    const u = appState.cyberCase.getUsableDimensions();
    const toIn = (mm) => (mm / 25.4).toFixed(2);
    document.getElementById('readWidth').textContent = `${u.width.toFixed(1)} mm (${toIn(u.width)}")`;
    document.getElementById('readDepth').textContent = `${u.depth.toFixed(1)} mm (${toIn(u.depth)}")`;
    document.getElementById('readBaseH').textContent = `${u.baseHeight.toFixed(1)} mm (${toIn(u.baseHeight)}")`;
    document.getElementById('readLidH').textContent = `${u.lidHeight.toFixed(1)} mm (${toIn(u.lidHeight)}")`;
    document.getElementById('readTotalH').textContent = `${u.totalHeight.toFixed(1)} mm (${toIn(u.totalHeight)}")`;
  }

  function syncLidControls(deg) {
    if (lidSlider) lidSlider.value = deg;
    if (lidAngleVal) lidAngleVal.textContent = `${deg}°`;
    btnCloseLid?.classList.toggle('btn-sand', deg === 0);
    btnOpenLid?.classList.toggle('btn-sand', deg === 95);
    actions.syncPinnedBar?.();
  }

  let lidAnimRaf = null;
  function animateLidTo(targetDeg) {
    if (!appState.cyberCase) return;
    if (lidAnimRaf) {
      cancelAnimationFrame(lidAnimRaf);
      lidAnimRaf = null;
    }
    const startDeg = appState.cyberCase.config.lidAngleDeg ?? Number(lidSlider?.value ?? 95);
    syncLidControls(targetDeg);
    if (Math.abs(targetDeg - startDeg) < 0.5) {
      appState.cyberCase.setLidAngle(targetDeg);
      appState.cablesDirty = true;
      return;
    }

    const duration = 280;
    const t0 = performance.now();
    const step = (now) => {
      if (!appState.cyberCase) {
        lidAnimRaf = null;
        return;
      }
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = Math.round(startDeg + (targetDeg - startDeg) * eased);
      syncLidControls(cur);
      appState.cyberCase.setLidAngle(cur);
      appState.cablesDirty = true;
      if (p < 1) {
        lidAnimRaf = requestAnimationFrame(step);
      } else {
        lidAnimRaf = null;
      }
    };
    lidAnimRaf = requestAnimationFrame(step);
  }

  function setSimPowerEnabled(enabled) {
    appState.simPowerEnabled = Boolean(enabled);
    appState.simDirty = true;
    appState.cableManager?.updateAll(appState.partsById);
    syncSceneSettingsUi();
    actions.updateSimTelemetryUi?.();
  }

  function setSimXrayEnabled(enabled) {
    appState.simXrayEnabled = Boolean(enabled);
    appState.simDirty = true;
    appState.cableManager?.updateAll(appState.partsById);
    syncSceneSettingsUi();
  }

  function syncSceneSettingsUi() {
    const isFly = appState.cameraMode === 'fly';
    const isSource = appState.lightMode === 'source';
    const showGrid = appState.gridVisible !== false;
    const intensityPct = Math.round((appState.lightIntensity ?? 1.0) * 100);
    const tiltDeg = Math.round(appState.lightSourceTilt ?? 24);
    const azDeg = Math.round(appState.lightSourceAzimuth ?? 38);
    const flySpd = Math.round(appState.flySpeed ?? 220);

    document.getElementById('btnRailFly')?.classList.toggle('btn-active', isFly);
    document.getElementById('flyModeBanner')?.classList.toggle('hidden', !isFly);

    document.getElementById('btnRailPowerSim')?.classList.toggle('btn-active', Boolean(appState.simPowerEnabled));
    document.getElementById('btnRailXrayFlow')?.classList.toggle(
      'btn-active',
      Boolean(appState.simPowerEnabled && appState.simXrayEnabled)
    );

    if (chkGrid) chkGrid.checked = showGrid;
    if (chkColoredPins) chkColoredPins.checked = Boolean(getSettings()?.coloredPins);

    if (chkSimPower) chkSimPower.checked = Boolean(appState.simPowerEnabled);
    if (chkSimXray) {
      chkSimXray.checked = Boolean(appState.simXrayEnabled);
      chkSimXray.disabled = !appState.simPowerEnabled;
    }
    if (chkSimProtected) chkSimProtected.checked = Boolean(appState.simProtectedMode);
    if (simFlowDirSelect) simFlowDirSelect.value = appState.simFlowMode || 'conventional';

    const envSel = document.getElementById('sceneEnvSelect');
    if (envSel) envSel.value = appState.envMode;

    const lightSel = document.getElementById('sceneLightModeSelect');
    if (lightSel) lightSel.value = appState.lightMode;

    const intInp = document.getElementById('sceneLightIntensityInput');
    const intVal = document.getElementById('sceneLightIntensityVal');
    if (intInp) intInp.value = appState.lightIntensity ?? 1.0;
    if (intVal) intVal.textContent = `${intensityPct}%`;

    document.getElementById('sceneSourceControls')?.classList.toggle('hidden', !isSource);
    const tiltInp = document.getElementById('sceneSourceTiltInput');
    const tiltVal = document.getElementById('sceneSourceTiltVal');
    if (tiltInp) tiltInp.value = tiltDeg;
    if (tiltVal) tiltVal.textContent = `${tiltDeg}°`;

    const azInp = document.getElementById('sceneSourceAzimuthInput');
    const azVal = document.getElementById('sceneSourceAzimuthVal');
    if (azInp) azInp.value = azDeg;
    if (azVal) azVal.textContent = `${azDeg}°`;

    const camSel = document.getElementById('sceneCamModeSelect');
    if (camSel) camSel.value = appState.cameraMode;

    const spdInp = document.getElementById('sceneFlySpeedInput');
    const spdVal = document.getElementById('sceneFlySpeedVal');
    if (spdInp) spdInp.value = flySpd;
    if (spdVal) spdVal.textContent = `${flySpd} mm/s`;

    actions.syncPinnedBar?.();
    actions.updateSimDashboard?.();
  }

  document.getElementById('btnRailFly')?.addEventListener('click', () => {
    actions.setCameraMode?.(appState.cameraMode === 'fly' ? 'orbit' : 'fly');
  });
  document.getElementById('btnRailPowerSim')?.addEventListener('click', () => {
    setSimPowerEnabled(!appState.simPowerEnabled);
  });
  document.getElementById('btnRailXrayFlow')?.addEventListener('click', () => {
    if (!appState.simPowerEnabled) {
      appState.simPowerEnabled = true;
      setSimXrayEnabled(true);
    } else {
      setSimXrayEnabled(!appState.simXrayEnabled);
    }
  });
  document.getElementById('btnExitFlyBanner')?.addEventListener('click', () => actions.setCameraMode?.('orbit'));

  chkSimPower?.addEventListener('change', (e) => setSimPowerEnabled(e.target.checked));
  chkSimXray?.addEventListener('change', (e) => setSimXrayEnabled(e.target.checked));
  chkSimProtected?.addEventListener('change', (e) => {
    appState.simProtectedMode = Boolean(e.target.checked);
    appState.simDirty = true;
    syncSceneSettingsUi();
  });
  simFlowDirSelect?.addEventListener('change', (e) => {
    appState.simFlowMode = e.target.value === 'electron' ? 'electron' : 'conventional';
    appState.simDirty = true;
    syncSceneSettingsUi();
  });

  document.getElementById('sceneEnvSelect')?.addEventListener('change', (e) => {
    actions.setEnvironmentMode?.(e.target.value);
    syncSceneSettingsUi();
  });
  document.getElementById('sceneLightModeSelect')?.addEventListener('change', (e) => {
    actions.setLightingMode?.(e.target.value);
    syncSceneSettingsUi();
  });
  document.getElementById('sceneLightIntensityInput')?.addEventListener('input', (e) => {
    actions.setLightIntensity?.(parseFloat(e.target.value));
    syncSceneSettingsUi();
  });
  document.getElementById('sceneSourceTiltInput')?.addEventListener('input', (e) => {
    actions.setLightSourceAngles?.(parseFloat(e.target.value), appState.lightSourceAzimuth);
    syncSceneSettingsUi();
  });
  document.getElementById('sceneSourceAzimuthInput')?.addEventListener('input', (e) => {
    actions.setLightSourceAngles?.(appState.lightSourceTilt, parseFloat(e.target.value));
    syncSceneSettingsUi();
  });
  document.getElementById('sceneCamModeSelect')?.addEventListener('change', (e) => {
    actions.setCameraMode?.(e.target.value);
  });
  document.getElementById('sceneFlySpeedInput')?.addEventListener('input', (e) => {
    actions.setFlySpeed?.(parseFloat(e.target.value));
  });

  function syncUiFromConfig() {
    const cCase = appState.cyberCase;
    const hasCase = Boolean(cCase);

    document.getElementById('outlinerCaseSection')?.classList.toggle('hidden', !hasCase);
    document.getElementById('btnOutlinerAddCase')?.classList.toggle('hidden', hasCase);

    if (!hasCase) {
      document.getElementById('activeCaseNameBadge').textContent = 'None (Add Case)';
      updateReadout();
      actions.renderCaseHolesList?.();
      syncSceneSettingsUi();
      return;
    }

    const c = cCase.config;
    const preset = getCasePreset(c.caseType || 'evergreen58');

    document.getElementById('activeCaseNameBadge').textContent = preset.name;
    document.getElementById('outlinerCaseLabel').textContent = appState.activeCasePart?.name || preset.name;
    document.getElementById('casePanelTitle').textContent = appState.activeCasePart?.name || preset.name;
    document.getElementById('casePanelDesc').textContent = preset.description;
    document.getElementById('btnSwitchCasePanel').textContent = 'Change Case';

    syncLidControls(c.lidAngleDeg);

    if (chkRubberLiner) {
      chkRubberLiner.checked = c.showLiner;
      chkRubberLiner.disabled = c.linerThickness <= 0.2 || c.caseStyle === 'open_frame';
    }
    if (chkClearanceBox) chkClearanceBox.checked = c.showClearanceBox;
    if (viewModeSelect) viewModeSelect.value = c.viewMode;

    updateReadout();
    actions.renderCaseHolesList?.();
    syncSceneSettingsUi();
  }

  lidSlider?.addEventListener('input', (e) => {
    if (!appState.cyberCase) return;
    if (lidAnimRaf) {
      cancelAnimationFrame(lidAnimRaf);
      lidAnimRaf = null;
    }
    const deg = Number(e.target.value);
    syncLidControls(deg);
    appState.cyberCase.setLidAngle(deg);
    appState.cablesDirty = true;
  });

  btnCloseLid?.addEventListener('click', () => animateLidTo(0));
  btnOpenLid?.addEventListener('click', () => animateLidTo(95));

  chkRubberLiner?.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setShowLiner(e.target.checked);
    updateReadout();
    actions.syncPinnedBar?.();
    recordHistory();
  });

  chkClearanceBox?.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setShowClearanceBox(e.target.checked);
    actions.syncPinnedBar?.();
  });

  chkGrid?.addEventListener('change', (e) => {
    actions.setGridVisible?.(e.target.checked);
    syncSceneSettingsUi();
  });

  chkColoredPins?.addEventListener('change', (e) => {
    const next = updateSettings({ coloredPins: e.target.checked }, { immediate: true });
    appState.settings = next;
    actions.rebuildAllPartVisuals?.();
    actions.applyHomeShowcaseSettings?.();
    actions.refreshSettingsPage?.();
    syncSceneSettingsUi();
  });

  viewModeSelect?.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setViewMode(e.target.value);
    actions.syncPinnedBar?.();
  });

  Object.assign(actions, {
    updateReadout,
    syncUiFromConfig,
    syncSceneSettingsUi,
    animateLidTo,
    setSimPowerEnabled,
    setSimXrayEnabled,
  });
}