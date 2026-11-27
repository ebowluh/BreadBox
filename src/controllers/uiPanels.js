import { appState } from '../core/state.js';
import { recordHistory, undo, redo } from '../core/history.js';
import { CASE_CATALOG, getCasePreset } from '../case/caseConfig.js';
import { CONNECTOR_LABELS } from '../cables/cableCatalog.js';

export function initUiPanels() {
  const { cableManager, partsById, transformControls, gridGroup, scene, actions } = appState;

  const leftDock = document.getElementById('left-dock');
  const rightDock = document.getElementById('right-dock');
  const btnExpandLeft = document.getElementById('btnExpandLeft');
  const btnExpandRight = document.getElementById('btnExpandRight');
  const caseModalOverlay = document.getElementById('caseModalOverlay');
  const caseCatalogGrid = document.getElementById('caseCatalogGrid');
  const projectTitleInput = document.getElementById('projectTitleInput');

  function setAppView(view) {
    appState.currentView = view;
    actions.hideContextMenu?.();
    actions.hideHoverSpecs?.();

    document.querySelectorAll('[data-app-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.appView === view);
    });

    ['home', 'shop', 'workbench'].forEach((v) => {
      const el = document.getElementById(`view-${v}`);
      if (el) el.classList.toggle('active', v === view);
    });

    const isWB = view === 'workbench';
    document.getElementById('workbenchTopTools').classList.toggle('hidden', !isWB);
    document.getElementById('workbenchFileTools').classList.toggle('hidden', !isWB);

    if (view === 'home') {
      actions.refreshHomeSaves?.();
    } else if (view === 'shop') {
      actions.ensureThumbnailsStarted?.();
      actions.renderTrayUIs?.();
    } else if (view === 'workbench') {
      actions.renderTrayUIs?.();
      actions.resizeViewport?.();
      requestAnimationFrame(() => actions.resizeViewport?.());
    }
  }

  document.querySelectorAll('[data-app-view]').forEach((btn) => {
    btn.addEventListener('click', () => setAppView(btn.dataset.appView));
  });
  document.getElementById('btnBrandHome').addEventListener('click', () => setAppView('home'));

  projectTitleInput.addEventListener('input', (e) => {
    appState.projectName = e.target.value;
  });
  projectTitleInput.addEventListener('change', () => {
    appState.actions.scheduleAutosave?.();
  });

  document.getElementById('btnCollapseLeft').addEventListener('click', () => {
    leftDock.classList.add('collapsed');
    btnExpandLeft.classList.remove('hidden');
    actions.resizeViewport?.();
  });
  btnExpandLeft.addEventListener('click', () => {
    leftDock.classList.remove('collapsed');
    btnExpandLeft.classList.add('hidden');
    actions.resizeViewport?.();
  });

  document.getElementById('btnCollapseRight').addEventListener('click', () => {
    rightDock.classList.add('collapsed');
    btnExpandRight.classList.remove('hidden');
    actions.resizeViewport?.();
  });
  btnExpandRight.addEventListener('click', () => {
    rightDock.classList.remove('collapsed');
    btnExpandRight.classList.add('hidden');
    actions.resizeViewport?.();
  });

  function switchLeftTab(tabId) {
    document.querySelectorAll('[data-left-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.leftTab === tabId);
    });
    document.querySelectorAll('.left-tab-content').forEach((c) => {
      c.classList.toggle('active', c.id === tabId);
    });
  }

  document.querySelectorAll('[data-left-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchLeftTab(btn.dataset.leftTab));
  });

  function syncRightPanelVisibility() {
    const hasSelection = Boolean(appState.selectedPart || cableManager.selectedCableId);
    const showCase = appState.activeRightTab === 'inspector-case' || !hasSelection;
    document.getElementById('caseInspectorContainer').classList.toggle('hidden', !showCase);

    if (appState.activeRightTab === 'inspector-case') {
      document.getElementById('inspectorPanel').classList.add('hidden');
      document.getElementById('cableInspectorPanel').classList.add('hidden');
    } else {
      document.getElementById('inspectorPanel').classList.toggle('hidden', !appState.selectedPart);
      document
        .getElementById('cableInspectorPanel')
        .classList.toggle('hidden', !cableManager.selectedCableId);
    }
  }

  function switchRightTab(tabId) {
    appState.activeRightTab = tabId;
    document.querySelectorAll('[data-right-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rightTab === tabId);
    });
    syncRightPanelVisibility();
  }

  document.querySelectorAll('[data-right-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchRightTab(btn.dataset.rightTab));
  });

  function switchSidebarTab(tabId) {
    if (tabId === 'tab-case') {
      switchRightTab('inspector-case');
    } else if (tabId === 'tab-cables' || tabId === 'tab-parts') {
      switchRightTab('inspector-selection');
    }
  }

  document.getElementById('btnUndo').addEventListener('click', () => undo());
  document.getElementById('btnRedo').addEventListener('click', () => redo());

  function renderCaseCatalogModal() {
    caseCatalogGrid.innerHTML = '';
    const activeType = appState.cyberCase?.config.caseType || null;

    CASE_CATALOG.forEach((preset) => {
      const c = preset.config;
      const card = document.createElement('button');
      card.className = `case-card ${preset.type === activeType ? 'active' : ''}`;
      card.innerHTML = `
        <div class="case-card-top">
          <span class="case-card-title">${preset.name}</span>
          <span class="case-card-badge">${preset.badge}</span>
        </div>
        <div class="case-card-dims">${c.innerWidth.toFixed(0)} × ${c.innerDepth.toFixed(0)} × ${(c.baseInnerHeight + c.lidInnerHeight).toFixed(0)} mm</div>
        <div class="case-card-desc">${preset.description}</div>
      `;
      card.addEventListener('click', () => {
        if (appState.activeCasePart && appState.cyberCase) {
          appState.cyberCase.setCasePreset(preset.type);
          appState.activeCasePart.type = `case_${preset.type}`;
          appState.activeCasePart.name = preset.name;
          appState.activeCasePart.setSelected(appState.selectedPart === appState.activeCasePart);
          syncUiFromConfig();
          actions.renderPartsList();
          actions.updateInspectorValues();
          appState.cablesDirty = true;
          closeCaseModal();
          recordHistory();
        } else {
          closeCaseModal();
          actions.spawnPart(`case_${preset.type}`);
        }
      });
      caseCatalogGrid.appendChild(card);
    });
  }

  function openCaseModal() {
    renderCaseCatalogModal();
    caseModalOverlay.classList.remove('hidden');
  }

  function closeCaseModal() {
    caseModalOverlay.classList.add('hidden');
  }

  document.getElementById('btnOpenCaseModal').addEventListener('click', openCaseModal);
  document.getElementById('btnSwitchCasePanel').addEventListener('click', openCaseModal);
  document.getElementById('btnCloseCaseModal').addEventListener('click', closeCaseModal);
  caseModalOverlay.addEventListener('click', (e) => {
    if (e.target === caseModalOverlay) closeCaseModal();
  });

  document.getElementById('outlinerCaseItem').addEventListener('click', () => {
    if (appState.activeCasePart) {
      actions.selectPart(appState.activeCasePart);
    } else {
      openCaseModal();
    }
  });

  function updateCableInspectorValues() {
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    const panel = document.getElementById('cableInspectorPanel');
    if (!cable) {
      panel.classList.add('hidden');
      syncRightPanelVisibility();
      return;
    }
    if (appState.activeRightTab === 'inspector-selection') {
      panel.classList.remove('hidden');
    }
    const mm = cable.totalLengthMm || 0;
    const exitLead = cable.exitLead ?? 2;
    document.getElementById('cableLengthReadout').textContent = `${mm.toFixed(1)} mm (${(mm / 25.4).toFixed(2)}")`;
    document.getElementById('cablePlugLenInput').value = cable.plugLength;
    document.getElementById('cablePlugLenVal').textContent = `${cable.plugLength} mm`;
    document.getElementById('cableExitLeadInput').value = exitLead;
    document.getElementById('cableExitLeadVal').textContent = `${exitLead} mm`;
    document.getElementById('btnRemoveBendPt').disabled = cable.waypoints.length <= 1;

    const harnessBox = document.getElementById('cableHarnessHelpers');
    if (harnessBox) {
      harnessBox.classList.toggle('hidden', !cable.harnessId);
      if (cable.harnessId) {
        document.getElementById('cableHarnessLabel').textContent =
          `4-Pin JST Splitter (${cable.branchLabel || `Pin ${(cable.branchIndex ?? 0) + 1}`})`;
      }
    }

    const hasFreeEnd = Boolean(cable.freeEndGroup);
    document.getElementById('cableFreeEndHelpers').classList.toggle('hidden', !hasFreeEnd);
    document.getElementById('cableConnectedHelpers').classList.toggle('hidden', hasFreeEnd);

    if (hasFreeEnd) {
      document
        .getElementById('btnEditFreeUsbEnd')
        .classList.toggle('btn-sky', appState.cableGizmoTarget === 'freeEnd');
      document
        .getElementById('btnEditCableBend')
        .classList.toggle('btn-sky', appState.cableGizmoTarget === 'waypoint');
    }
  }

  function renderCablesList() {
    const list = document.getElementById('cablesList');
    document.getElementById('cableCount').textContent = cableManager.cables.length;
    list.innerHTML = '';

    if (cableManager.cables.length === 0) {
      list.innerHTML = '<div class="empty-msg">Click any port or breadboard hole in 3D to route a wire.</div>';
      return;
    }

    cableManager.cables.forEach((c) => {
      const pA = partsById.get(c.fromPartId);
      const pB = c.toPartId ? partsById.get(c.toPartId) : null;
      const freeLabel = `Floating ${CONNECTOR_LABELS[c.freeEndKind] || 'Plug'}`;
      const destPort = c.toPortId?.startsWith('bb_') ? ` (${c.toPortId.slice(3)})` : '';
      const destLabel = c.freeEndGroup ? freeLabel : `${pB?.name || '?'}${destPort}`;
      const srcTag = c.branchLabel ? ` [${c.branchLabel.split(':')[0]}]` : c.fromPortId?.startsWith('bb_') ? ` (${c.fromPortId.slice(3)})` : '';
      const row = document.createElement('div');
      row.className = `part-item ${cableManager.selectedCableId === c.id ? 'selected' : ''}`;
      const lenTxt = c.totalLengthMm ? `${Math.round(c.totalLengthMm)}mm` : c.type.toUpperCase();
      row.innerHTML = `<span>${pA?.name || '?'}${srcTag} → ${destLabel}</span><span class="part-tag tag-peach">${lenTxt}</span>`;
      row.addEventListener('click', () =>
        selectCable(c.id, 0, c.freeEndGroup ? 'freeEnd' : 'waypoint')
      );
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        actions.showCableContextMenu?.(c.id, 0, Boolean(c.freeEndGroup), e.clientX, e.clientY);
      });
      list.appendChild(row);
    });
  }

  function selectCable(id, waypointIdx = 0, target = 'waypoint') {
    if (id && appState.selectedPart) {
      appState.selectedPart.setSelected(false);
      appState.selectedPart = null;
      document.getElementById('inspectorPanel').classList.add('hidden');
      actions.renderPartsList();
    }

    transformControls.showX = true;
    transformControls.showY = true;
    transformControls.showZ = true;

    cableManager.selectCable(id, waypointIdx);
    const freeEndGroup = id ? cableManager.getFreeEndGroup(id) : null;
    if (target === 'freeEnd' && freeEndGroup) {
      appState.cableGizmoTarget = 'freeEnd';
      if (!appState.holeMode && !appState.pendingCableDraft && !appState.pendingPlugDraft) {
        transformControls.attach(freeEndGroup);
      }
    } else {
      appState.cableGizmoTarget = 'waypoint';
      const wpMesh = cableManager.getActiveWaypointMesh();
      if (wpMesh) {
        actions.setGizmoMode('translate');
        if (!appState.holeMode && !appState.pendingCableDraft && !appState.pendingPlugDraft) {
          transformControls.attach(wpMesh);
        }
      } else if (!appState.selectedPart) {
        transformControls.detach();
      }
    }

    if (id) {
      switchRightTab('inspector-selection');
    } else {
      syncRightPanelVisibility();
    }

    updateCableInspectorValues();
    renderCablesList();
  }

  document.getElementById('btnEditFreeUsbEnd').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'freeEnd');
  });

  document.getElementById('btnEditCableBend').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'waypoint');
  });

  document.getElementById('btnAttachFreeEnd').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    actions.startAttachFreeEnd(cableManager.selectedCableId);
  });

  document.getElementById('btnDetachCableEnd').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    scene.updateMatrixWorld(true);
    if (cableManager.detachToPortToFreeEnd(cableManager.selectedCableId, partsById)) {
      cableManager.updateAll(partsById);
      selectCable(cableManager.selectedCableId, 0, 'freeEnd');
      renderCablesList();
      recordHistory();
    }
  });

  document.getElementById('btnAddBendPt').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.addBendPoint(cableManager.selectedCableId);
    cableManager.updateAll(partsById);
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'waypoint');
    recordHistory();
  });

  document.getElementById('btnRemoveBendPt').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.removeLastBendPoint(cableManager.selectedCableId);
    cableManager.updateAll(partsById);
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'waypoint');
    recordHistory();
  });

  document.getElementById('btnShortenCable').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.scaleWaypointsOffset(cableManager.selectedCableId, 0.7);
    cableManager.updateAll(partsById);
    updateCableInspectorValues();
    renderCablesList();
    recordHistory();
  });

  document.getElementById('btnLengthenCable').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    if (cable) {
      const maxMag = Math.max(...cable.waypoints.map((w) => Math.hypot(...w.offset)));
      if (maxMag < 3) {
        cable.waypoints.forEach((w) => (w.offset = [0, 14, 0]));
      } else {
        cableManager.scaleWaypointsOffset(cableManager.selectedCableId, 1.35);
      }
    }
    cableManager.updateAll(partsById);
    updateCableInspectorValues();
    renderCablesList();
    recordHistory();
  });

  document.getElementById('cablePlugLenInput').addEventListener('input', (e) => {
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    if (!cable) return;
    cable.plugLength = Number(e.target.value);
    cableManager.updateAll(partsById);
    updateCableInspectorValues();
    renderCablesList();
  });
  document.getElementById('cablePlugLenInput').addEventListener('change', () => recordHistory());

  document.getElementById('cableExitLeadInput').addEventListener('input', (e) => {
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    if (!cable) return;
    cable.exitLead = Number(e.target.value);
    cableManager.updateAll(partsById);
    updateCableInspectorValues();
    renderCablesList();
  });
  document.getElementById('cableExitLeadInput').addEventListener('change', () => recordHistory());

  document.getElementById('btnDeleteCable').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.removeCable(cableManager.selectedCableId);
    selectCable(null);
    renderCablesList();
    recordHistory();
  });

  document.getElementById('btnDeleteHarness')?.addEventListener('click', () => {
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    if (!cable?.harnessId) return;
    cableManager.removeHarness(cable.harnessId);
    selectCable(null);
    renderCablesList();
    recordHistory();
  });

  const lidSlider = document.getElementById('lidAngleSlider');
  const lidAngleVal = document.getElementById('lidAngleVal');
  const btnCloseLid = document.getElementById('btnCloseLid');
  const btnOpenLid = document.getElementById('btnOpenLid');
  const chkRubberLiner = document.getElementById('chkRubberLiner');
  const chkClearanceBox = document.getElementById('chkClearanceBox');
  const chkGrid = document.getElementById('chkGrid');
  const viewModeSelect = document.getElementById('viewModeSelect');

  const dimInnerW = document.getElementById('dimInnerW');
  const dimInnerD = document.getElementById('dimInnerD');
  const dimBaseH = document.getElementById('dimBaseH');
  const dimLidH = document.getElementById('dimLidH');
  const dimWall = document.getElementById('dimWall');
  const dimLiner = document.getElementById('dimLiner');
  const dimCornerR = document.getElementById('dimCornerR');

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

  function updateLidQuickButtons(deg) {
    btnCloseLid.classList.toggle('active', deg === 0);
    btnOpenLid.classList.toggle('active', deg === 95);
  }

  function syncUiFromConfig() {
    const cCase = appState.cyberCase;
    const hasCase = Boolean(cCase);

    lidSlider.disabled = !hasCase;
    btnCloseLid.disabled = !hasCase;
    btnOpenLid.disabled = !hasCase;
    chkClearanceBox.disabled = !hasCase;
    viewModeSelect.disabled = !hasCase;
    document.getElementById('btnApplyDims').disabled = !hasCase;
    document.getElementById('btnResetDims').disabled = !hasCase;

    if (!hasCase) {
      document.getElementById('activeCaseNameBadge').textContent = 'None (Add Case)';
      document.getElementById('outlinerCaseLabel').textContent = 'No Case Placed (Click to Add)';
      document.getElementById('casePanelTitle').textContent = 'No Enclosure Placed';
      document.getElementById('casePanelDesc').textContent =
        'Open workbench mode. Click "Add Case" or place any case from Parts Storage (Cases bin).';
      document.getElementById('btnSwitchCasePanel').textContent = 'Add Case';
      chkRubberLiner.disabled = true;
      updateReadout();
      actions.renderCaseHolesList();
      return;
    }

    const c = cCase.config;
    const preset = getCasePreset(c.caseType || 'evergreen58');

    document.getElementById('activeCaseNameBadge').textContent = preset.name;
    document.getElementById('outlinerCaseLabel').textContent = appState.activeCasePart?.name || preset.name;
    document.getElementById('casePanelTitle').textContent = appState.activeCasePart?.name || preset.name;
    document.getElementById('casePanelDesc').textContent = preset.description;
    document.getElementById('btnSwitchCasePanel').textContent = 'Change Case';

    lidSlider.value = c.lidAngleDeg;
    lidAngleVal.textContent = `${c.lidAngleDeg}°`;
    updateLidQuickButtons(c.lidAngleDeg);

    chkRubberLiner.checked = c.showLiner;
    chkRubberLiner.disabled = c.linerThickness <= 0.2 || c.caseStyle === 'open_frame';
    chkClearanceBox.checked = c.showClearanceBox;
    viewModeSelect.value = c.viewMode;

    dimInnerW.value = c.innerWidth;
    dimInnerD.value = c.innerDepth;
    dimBaseH.value = c.baseInnerHeight;
    dimLidH.value = c.lidInnerHeight;
    dimWall.value = c.wallThickness;
    dimLiner.value = c.linerThickness;
    dimCornerR.value = c.cornerRadius;

    updateReadout();
    actions.renderCaseHolesList();
  }

  lidSlider.addEventListener('input', (e) => {
    if (!appState.cyberCase) return;
    const deg = Number(e.target.value);
    lidAngleVal.textContent = `${deg}°`;
    updateLidQuickButtons(deg);
    appState.cyberCase.setLidAngle(deg);
    appState.cablesDirty = true;
  });

  btnCloseLid.addEventListener('click', () => {
    if (!appState.cyberCase) return;
    lidSlider.value = 0;
    lidAngleVal.textContent = '0°';
    updateLidQuickButtons(0);
    appState.cyberCase.setLidAngle(0);
    appState.cablesDirty = true;
  });

  btnOpenLid.addEventListener('click', () => {
    if (!appState.cyberCase) return;
    lidSlider.value = 95;
    lidAngleVal.textContent = '95°';
    updateLidQuickButtons(95);
    appState.cyberCase.setLidAngle(95);
    appState.cablesDirty = true;
  });

  chkRubberLiner.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setShowLiner(e.target.checked);
    updateReadout();
    recordHistory();
  });
  chkClearanceBox.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setShowClearanceBox(e.target.checked);
  });
  chkGrid.addEventListener('change', (e) => (gridGroup.visible = e.target.checked));
  viewModeSelect.addEventListener('change', (e) => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setViewMode(e.target.value);
  });

  document.getElementById('btnApplyDims').addEventListener('click', () => {
    if (!appState.cyberCase) return;
    const cCase = appState.cyberCase;
    const preset = getCasePreset(cCase.config.caseType || 'evergreen58').config;
    cCase.config.innerWidth = Math.max(40, parseFloat(dimInnerW.value) || preset.innerWidth);
    cCase.config.innerDepth = Math.max(40, parseFloat(dimInnerD.value) || preset.innerDepth);
    cCase.config.baseInnerHeight = Math.max(15, parseFloat(dimBaseH.value) || preset.baseInnerHeight);
    cCase.config.lidInnerHeight = Math.max(8, parseFloat(dimLidH.value) || preset.lidInnerHeight);
    cCase.config.wallThickness = Math.max(1, parseFloat(dimWall.value) || preset.wallThickness);
    cCase.config.linerThickness = Math.max(0, parseFloat(dimLiner.value) ?? preset.linerThickness);
    cCase.config.cornerRadius = Math.max(2, parseFloat(dimCornerR.value) || preset.cornerRadius);
    cCase.rebuild();
    syncUiFromConfig();
    actions.updateInspectorValues?.();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnResetDims').addEventListener('click', () => {
    if (!appState.cyberCase) return;
    appState.cyberCase.setCasePreset(appState.cyberCase.config.caseType || 'evergreen58');
    syncUiFromConfig();
    actions.updateInspectorValues?.();
    appState.cablesDirty = true;
    recordHistory();
  });

  Object.assign(actions, {
    setAppView,
    switchLeftTab,
    switchRightTab,
    switchSidebarTab,
    syncRightPanelVisibility,
    openCaseModal,
    closeCaseModal,
    updateCableInspectorValues,
    selectCable,
    renderCablesList,
    updateReadout,
    syncUiFromConfig,
  });
}