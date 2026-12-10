// START OF FILE src/main.js
import { appState } from './core/state.js';
import { loadAllAppData, isAppDataOnline } from './core/appData.js';
import { hydrateSettingsFromDisk } from './core/settings.js';
import { initSceneSetup } from './core/sceneSetup.js';
import { captureHistoryEntry } from './core/history.js';
import { initPersistence } from './core/persistence.js';
import { updateCircuitSimulation } from './core/circuitSim.js';
import { CableManager } from './cables/cableManager.js';
import { initHoleCutController } from './controllers/holeCutController.js';
import { initMeasureController } from './controllers/measureController.js';
import { initCablePickController } from './controllers/cablePickController.js';
import { initBreadboardController } from './controllers/breadboardController.js';
import { initPartsController } from './controllers/partsController.js';
import { initUiPanels } from './controllers/uiPanels.js';
import { initSettingsController } from './controllers/settingsController.js';
import { initHomeController } from './controllers/homeController.js';
import { initShopController } from './controllers/shopController.js';
import { initContextMenuController } from './controllers/contextMenuController.js';
import { initViewportInteraction } from './controllers/viewportInteraction.js';

async function boot() {
  await loadAllAppData();
  hydrateSettingsFromDisk();

  initSceneSetup();

  appState.cyberCase = null;
  appState.activeCasePart = null;
  appState.cableManager = new CableManager(appState.scene);

  initHoleCutController();
  initMeasureController();
  initCablePickController();
  initBreadboardController();
  initPartsController();
  initUiPanels();
  initSettingsController();
  initContextMenuController();
  initShopController();
  initHomeController();
  initViewportInteraction();
  initPersistence();

  appState.actions.syncUiFromConfig();
  appState.actions.refreshPortVisuals();
  appState.actions.syncSimControlsUi?.();
  appState.undoStack.push(captureHistoryEntry());

  const restored = appState.actions.restoreSessionOnStartup?.() || {
    restoredView: 'home',
    hasSession: false,
    homeScrollTop: 0,
  };

  appState.actions.setAppView(restored.restoredView, {
    instant: true,
    preserveScroll: true,
    skipSessionSave: true,
  });

  if (restored.restoredView === 'home' && restored.homeScrollTop > 0) {
    requestAnimationFrame(() => {
      const homeEl = document.getElementById('view-home');
      if (homeEl) homeEl.scrollTop = restored.homeScrollTop;
    });
  }

  if (!isAppDataOnline()) {
    appState.actions.showNotification?.({
      id: 'local-server-offline',
      tone: 'peach',
      title: 'Local Server Offline',
      message: 'Run _server.bat or server.py so settings and your live session save to ./breadbox_data/.',
      duration: 6500,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && appState.currentView === 'workbench') {
      appState.renderDirty = true;
    }
  });

  let lastFrameTime = performance.now();

  function animate(now = performance.now()) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (document.hidden || appState.currentView !== 'workbench') return;

    let needsRender = Boolean(appState.renderDirty);
    appState.renderDirty = false;

    if (appState.actions.updateCameraFly?.(dt)) needsRender = true;
    if (appState.actions.updateSceneAnimations?.(dt)) needsRender = true;
    if (appState.actions.updatePartAnimations?.(dt)) needsRender = true;

    if (appState.cablesDirty) {
      appState.scene.updateMatrixWorld(true);
      appState.cableManager.updateAll(appState.partsById, appState.draggingWaypointMesh);
      appState.actions.updateCableInspectorValues();
      appState.actions.syncSceneShadows?.();
      appState.cablesDirty = false;
      appState.simDirty = true;
      needsRender = true;
    }

    if (updateCircuitSimulation(dt)) needsRender = true;

    if (appState.orbitControls.enabled && appState.orbitControls.update()) {
      needsRender = true;
    }
    if (appState.transformControls?.dragging) {
      needsRender = true;
    }

    if (needsRender) {
      appState.renderer.render(appState.scene, appState.camera);
    }
  }

  animate();
}

boot();