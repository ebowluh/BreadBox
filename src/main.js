import { appState } from './core/state.js';
import { initSceneSetup } from './core/sceneSetup.js';
import { captureHistoryEntry } from './core/history.js';
import { initPersistence } from './core/persistence.js';
import { CableManager } from './cables/CableManager.js';
import { initHoleCutController } from './controllers/holeCutController.js';
import { initCablePickController } from './controllers/cablePickController.js';
import { initBreadboardController } from './controllers/breadboardController.js';
import { initPartsController } from './controllers/partsController.js';
import { initUiPanels } from './controllers/uiPanels.js';
import { initHomeController } from './controllers/homeController.js';
import { initShopController } from './controllers/shopController.js';
import { initContextMenuController } from './controllers/contextMenuController.js';
import { initViewportInteraction } from './controllers/viewportInteraction.js';

initSceneSetup();

appState.cyberCase = null;
appState.activeCasePart = null;
appState.cableManager = new CableManager(appState.scene);

initHoleCutController();
initCablePickController();
initBreadboardController();
initPartsController();
initUiPanels();
initContextMenuController();
initShopController();
initHomeController();
initViewportInteraction();
initPersistence();

appState.actions.syncUiFromConfig();
appState.actions.refreshPortVisuals();
appState.undoStack.push(captureHistoryEntry());
appState.actions.setAppView('home');

setTimeout(() => {
  appState.actions.ensureThumbnailsStarted?.();
}, 350);

function animate() {
  requestAnimationFrame(animate);
  if (appState.currentView !== 'workbench') return;

  if (appState.cablesDirty) {
    appState.scene.updateMatrixWorld(true);
    appState.cableManager.updateAll(appState.partsById, appState.draggingWaypointMesh);
    appState.actions.updateCableInspectorValues();
    appState.cablesDirty = false;
  }
  appState.orbitControls.update();
  appState.renderer.render(appState.scene, appState.camera);
}

animate();