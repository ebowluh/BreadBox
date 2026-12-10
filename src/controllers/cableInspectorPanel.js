// src/controllers/cableInspectorPanel.js
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import {
  CONNECTOR_LABELS,
  CABLE_COLOR_PRESETS,
  CABLE_TYPES,
} from '../cables/cableCatalog.js';

export function initCableInspectorPanel() {
  const { cableManager, partsById, transformControls, scene, actions } = appState;
  const outlinerSearchInput = document.getElementById('outlinerSearchInput');

  const cableNameInput = document.getElementById('cableNameInput');
  const cableColorInput = document.getElementById('cableColorInput');
  const cableColorSwatches = document.getElementById('cableColorSwatches');
  const btnResetCableColor = document.getElementById('btnResetCableColor');

  if (cableColorSwatches && cableColorSwatches.childElementCount === 0) {
    CABLE_COLOR_PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cable-swatch-btn';
      btn.dataset.cableColor = preset.hex.toLowerCase();
      btn.style.background = preset.hex;
      btn.title = preset.label;
      btn.addEventListener('click', () => {
        if (!cableManager.selectedCableId) return;
        cableManager.setCableColor(cableManager.selectedCableId, preset.hex);
        updateCableInspectorValues();
        renderCablesList();
        recordHistory();
      });
      cableColorSwatches.appendChild(btn);
    });
  }

  function formatPortEndpoint(partId, portId) {
    const part = partId ? partsById.get(partId) : null;
    if (!part) return 'Unknown Part';
    if (portId?.startsWith('bb_')) {
      return `${part.name} · ${portId.slice(3)}`;
    }
    const port = part.ports?.find((p) => p.id === portId);
    const rawLabel = port?.mesh?.userData?.portLabel || portId || '';
    const shortPort = rawLabel.includes(':') ? rawLabel.split(':').slice(1).join(':').trim() : rawLabel;
    return shortPort ? `${part.name} · ${shortPort}` : part.name;
  }

  function updateCableInspectorValues() {
    const cable = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
    if (!cable) {
      actions.syncRightPanelVisibility?.();
      return;
    }
    actions.syncRightPanelVisibility?.();
    const mm = cable.totalLengthMm || 0;
    const cm = mm / 10;
    const inches = mm / 25.4;
    const exitLead = cable.exitLead ?? 2;
    document.getElementById('cableLengthReadout').textContent =
      `${mm.toFixed(1)} mm · ${cm.toFixed(2)} cm · ${inches.toFixed(2)}"`;

    if (cableNameInput) {
      cableNameInput.value = cable.label || '';
      const specLabel = CABLE_TYPES[cable.type]?.label || 'Wire';
      cableNameInput.placeholder = cable.branchLabel || specLabel;
    }

    const activeHex = cableManager.getCableDisplayColorHex(cable).toLowerCase();
    if (cableColorInput) cableColorInput.value = activeHex;
    if (btnResetCableColor) btnResetCableColor.disabled = cable.color == null;
    cableColorSwatches?.querySelectorAll('.cable-swatch-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cableColor === activeHex);
    });

    const endAEl = document.getElementById('cableEndALabel');
    const btnDetachA = document.getElementById('btnDetachEndA');
    const endBEl = document.getElementById('cableEndBLabel');
    const btnDetachB = document.getElementById('btnDetachEndB');

    const hasFreeEnd = Boolean(cable.freeEndGroup);
    if (endAEl) {
      const baseA = formatPortEndpoint(cable.fromPartId, cable.fromPortId);
      endAEl.textContent = cable.branchLabel ? `${baseA} (${cable.branchLabel})` : baseA;
    }
    if (btnDetachA) {
      const canA = cableManager.canDetachEndA(cable);
      btnDetachA.disabled = !canA;
      btnDetachA.title = hasFreeEnd
        ? 'Plug End B into a port first before unplugging End A'
        : cable.harnessId && cable.fromKind === 'jst4'
          ? 'Shared 4-pin JST housing anchors this splitter harness'
          : 'Unplug End A (Make Floating)';
    }

    if (endBEl) {
      endBEl.textContent = hasFreeEnd
        ? `Floating ${CONNECTOR_LABELS[cable.freeEndKind] || 'Plug'}`
        : formatPortEndpoint(cable.toPartId, cable.toPortId);
    }
    if (btnDetachB) {
      btnDetachB.classList.toggle('hidden', hasFreeEnd);
    }

    document.getElementById('cableFreeEndHelpers').classList.toggle('hidden', !hasFreeEnd);

    if (hasFreeEnd) {
      document
        .getElementById('btnEditFreeUsbEnd')
        .classList.toggle('btn-sky', appState.cableGizmoTarget === 'freeEnd');
      document
        .getElementById('btnEditCableBend')
        .classList.toggle('btn-sky', appState.cableGizmoTarget === 'waypoint');
    }

    const wpCount = cable.waypoints.length;
    const wpIdx = Math.max(0, Math.min(cableManager.selectedWaypointIdx, wpCount - 1));
    const bendLbl = document.getElementById('cableBendActiveLabel');
    if (bendLbl) bendLbl.textContent = `Node ${wpIdx + 1} of ${wpCount}`;

    document.getElementById('cablePlugLenInput').value = cable.plugLength;
    document.getElementById('cablePlugLenVal').textContent = `${cable.plugLength} mm`;
    document.getElementById('cableExitLeadInput').value = exitLead;
    document.getElementById('cableExitLeadVal').textContent = `${exitLead} mm`;
    document.getElementById('btnRemoveBendPt').disabled = wpCount <= 1;

    const harnessBox = document.getElementById('cableHarnessHelpers');
    if (harnessBox) {
      harnessBox.classList.toggle('hidden', !cable.harnessId);
      if (cable.harnessId) {
        document.getElementById('cableHarnessLabel').textContent =
          `4-Pin JST Splitter (${cable.branchLabel || `Pin ${(cable.branchIndex ?? 0) + 1}`})`;
      }
    }
  }

  function renderCablesList() {
    const list = document.getElementById('cablesList');
    document.getElementById('cableCount').textContent = cableManager.cables.length;
    const cablesTabCount = document.getElementById('outlinerCablesTabCount');
    if (cablesTabCount) cablesTabCount.textContent = cableManager.cables.length;
    list.innerHTML = '';

    const q = (outlinerSearchInput?.value || '').trim().toLowerCase();

    if (cableManager.cables.length === 0) {
      list.innerHTML = '<div class="empty-msg">Click any port or breadboard hole in 3D to route a wire.</div>';
      actions.updateStatusBar?.();
      return;
    }

    let rendered = 0;
    cableManager.cables.forEach((c) => {
      const pA = partsById.get(c.fromPartId);
      const pB = c.toPartId ? partsById.get(c.toPartId) : null;
      const freeLabel = `Floating ${CONNECTOR_LABELS[c.freeEndKind] || 'Plug'}`;
      const destPort = c.toPortId?.startsWith('bb_') ? ` (${c.toPortId.slice(3)})` : '';
      const destLabel = c.freeEndGroup ? freeLabel : `${pB?.name || '?'}${destPort}`;
      const srcTag = c.branchLabel
        ? ` [${c.branchLabel.split(':')[0]}]`
        : c.fromPortId?.startsWith('bb_')
          ? ` (${c.fromPortId.slice(3)})`
          : '';
      const routeText = `${pA?.name || '?'}${srcTag} → ${destLabel}`;
      const displayText = c.label ? `${c.label} · ${routeText}` : routeText;

      if (q && !displayText.toLowerCase().includes(q) && !c.type.toLowerCase().includes(q)) {
        return;
      }

      rendered++;
      const row = document.createElement('div');
      row.className = `part-item ${cableManager.selectedCableId === c.id ? 'selected' : ''}`;
      const lenTxt = c.totalLengthMm ? `${Math.round(c.totalLengthMm)}mm` : c.type.toUpperCase();
      const dotHex = cableManager.getCableDisplayColorHex(c);
      const dotHtml = `<span class="port-summary-dot" style="background:${dotHex}; margin-right: 4px;"></span>`;
      row.innerHTML = `${dotHtml}<span class="part-item-name"></span><span class="part-tag tag-peach">${lenTxt}</span>`;
      row.querySelector('.part-item-name').textContent = displayText;
      row.addEventListener('click', () =>
        selectCable(c.id, 0, c.freeEndGroup ? 'freeEnd' : 'waypoint')
      );
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        actions.showCableContextMenu?.(c.id, 0, Boolean(c.freeEndGroup), e.clientX, e.clientY);
      });
      list.appendChild(row);
    });

    if (rendered === 0) {
      list.innerHTML = '<div class="empty-msg">No cables match filter.</div>';
    }
    actions.updateStatusBar?.();
  }

  function selectCable(id, waypointIdx = 0, target = 'waypoint') {
    if (id && appState.selectedPart) {
      appState.selectedPart.setSelected(false);
      appState.selectedPart = null;
      actions.renderPartsList();
      actions.updateInspectorValues?.();
    }

    transformControls.showX = true;
    transformControls.showY = true;
    transformControls.showZ = true;

    cableManager.selectCable(id, waypointIdx);
    const freeEndGroup = id ? cableManager.getFreeEndGroup(id) : null;
    if (target === 'freeEnd' && freeEndGroup) {
      appState.cableGizmoTarget = 'freeEnd';
      if (!appState.holeMode && !appState.measureMode && !appState.pendingCableDraft && !appState.pendingPlugDraft) {
        transformControls.attach(freeEndGroup);
      }
    } else {
      appState.cableGizmoTarget = 'waypoint';
      const wpMesh = cableManager.getActiveWaypointMesh();
      if (wpMesh) {
        actions.setGizmoMode('translate');
        if (!appState.holeMode && !appState.measureMode && !appState.pendingCableDraft && !appState.pendingPlugDraft) {
          transformControls.attach(wpMesh);
        }
      } else if (!appState.selectedPart) {
        transformControls.detach();
      }
    }

    if (id) {
      actions.switchRightTab?.('inspector-cables');
    } else {
      actions.syncRightPanelVisibility?.();
    }

    updateCableInspectorValues();
    renderCablesList();
    actions.updateStatusBar?.();
  }

  cableNameInput?.addEventListener('input', (e) => {
    if (!cableManager.selectedCableId) return;
    cableManager.setCableLabel(cableManager.selectedCableId, e.target.value);
    renderCablesList();
  });
  cableNameInput?.addEventListener('change', () => recordHistory());

  cableColorInput?.addEventListener('input', (e) => {
    if (!cableManager.selectedCableId) return;
    cableManager.setCableColor(cableManager.selectedCableId, e.target.value);
    updateCableInspectorValues();
    renderCablesList();
  });
  cableColorInput?.addEventListener('change', () => recordHistory());

  btnResetCableColor?.addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.setCableColor(cableManager.selectedCableId, null);
    updateCableInspectorValues();
    renderCablesList();
    recordHistory();
  });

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

  document.getElementById('btnDetachEndA')?.addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    scene.updateMatrixWorld(true);
    if (cableManager.detachEndAToFreeEnd(cableManager.selectedCableId, partsById)) {
      cableManager.updateAll(partsById);
      selectCable(cableManager.selectedCableId, 0, 'freeEnd');
      renderCablesList();
      recordHistory();
    }
  });

  document.getElementById('btnDetachEndB')?.addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    scene.updateMatrixWorld(true);
    if (cableManager.detachToPortToFreeEnd(cableManager.selectedCableId, partsById)) {
      cableManager.updateAll(partsById);
      selectCable(cableManager.selectedCableId, 0, 'freeEnd');
      renderCablesList();
      recordHistory();
    }
  });

  document.getElementById('btnAddBendBefore')?.addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.insertBendPoint(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'before');
    cableManager.updateAll(partsById);
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'waypoint');
    recordHistory();
  });

  document.getElementById('btnAddBendAfter')?.addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.insertBendPoint(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'after');
    cableManager.updateAll(partsById);
    selectCable(cableManager.selectedCableId, cableManager.selectedWaypointIdx, 'waypoint');
    recordHistory();
  });

  document.getElementById('btnRemoveBendPt').addEventListener('click', () => {
    if (!cableManager.selectedCableId) return;
    cableManager.removeBendPointAt(cableManager.selectedCableId, cableManager.selectedWaypointIdx);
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

  Object.assign(actions, {
    updateCableInspectorValues,
    selectCable,
    renderCablesList,
  });
}