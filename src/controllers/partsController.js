

import * as THREE from 'three';
import { PartInstance } from '../parts/PartInstance.js';
import { PART_CATALOG } from '../parts/index.js';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { initPartHelpers } from './partHelpers.js';
import { isBreadboardPart, isBreadboardPluggable, MAX_BB_LIFT } from './breadboardController.js';
import { isCasePartType } from '../parts/casePart.js';
import { getPlugFreeEndQuaternion } from '../cables/cableCatalog.js';

export function initPartsController() {
  const { cableManager, placedParts, partsById, transformControls, scene, actions } = appState;

  const partNameInput = document.getElementById('partNameInput');
  const partMountSelect = document.getElementById('partMountSelect');
  const posXInput = document.getElementById('posX');
  const posYInput = document.getElementById('posY');
  const posZInput = document.getElementById('posZ');
  const dimPartW = document.getElementById('dimPartW');
  const dimPartD = document.getElementById('dimPartD');
  const dimPartH = document.getElementById('dimPartH');
  const acrylicRadiusInput = document.getElementById('acrylicRadiusInput');
  const acrylicRadiusVal = document.getElementById('acrylicRadiusVal');
  const partColorInput = document.getElementById('partColorInput');
  const circleDiamInput = document.getElementById('circleDiamInput');
  const targetUsbPortSelect = document.getElementById('targetUsbPortSelect');
  const resistorOhmsSelect = document.getElementById('resistorOhmsSelect');
  const partPinLiftSlider = document.getElementById('partPinLiftSlider');
  const partPinLiftVal = document.getElementById('partPinLiftVal');

  function getMountGroup(target) {
    if (target === 'lid' && appState.cyberCase) return appState.cyberCase.lidMountGroup;
    if (target === 'base' && appState.cyberCase) return appState.cyberCase.baseMountGroup;
    return appState.freeMountGroup;
  }

  function getFloorYForMount(target) {
    if (target === 'lid' && appState.cyberCase) return appState.cyberCase.config.lidInnerHeight - 1;
    if (target === 'base' && appState.cyberCase) return appState.cyberCase.getInnerFloorY();
    return 0;
  }

  function setActiveCasePart(casePart) {
    appState.activeCasePart = casePart || null;
    appState.cyberCase = casePart?.caseInstance || null;
    actions.syncUiFromConfig?.();
  }

  function allocatePartId(requestedId = null) {
    if (requestedId && !partsById.has(requestedId)) {
      const m = /^part_(\d+)$/.exec(requestedId);
      if (m) appState.nextPartNum = Math.max(appState.nextPartNum, Number(m[1]) + 1);
      return requestedId;
    }
    let id;
    do {
      id = `part_${appState.nextPartNum++}`;
    } while (partsById.has(id));
    return id;
  }

  function createPartInstance(type, savedData = null) {
    const def = PART_CATALOG.find((p) => p.type === type) || PART_CATALOG[0];
    const id = allocatePartId(savedData?.id);
    const isCase = isCasePartType(type);

    let mountTarget = isCase ? 'world' : savedData?.mountTarget || def.defaultMount || 'base';
    if (!isCase && !savedData && !appState.cyberCase) {
      mountTarget = 'world';
    }

    const part = new PartInstance({
      id,
      type,
      name: savedData?.name || def.defaultName,
      mountTarget,
      dims: savedData?.dims,
    });

    getMountGroup(part.mountTarget).add(part.group);

    if (savedData) {
      part.group.position.fromArray(savedData.position);
      part.group.rotation.set(...savedData.rotation);
    } else if (isCase) {
      part.group.position.set(0, 0, 0);
    } else if (part.mountTarget === 'lid' && appState.cyberCase) {
      const outD = appState.cyberCase.getOuterDepth();
      part.group.position.set(0, appState.cyberCase.config.lidInnerHeight - 1, outD / 2);
      part.group.rotation.set(Math.PI, 0, 0);
    } else {
      part.group.position.set(0, getFloorYForMount(part.mountTarget), 0);
    }

    placedParts.push(part);
    partsById.set(part.id, part);

    if (part.isCasePart) {
      setActiveCasePart(part);
    }

    return part;
  }

  function spawnDefaultHolderJumpers(part) {
    if (!part || (part.type !== 'aa2_holder' && part.type !== 'aa4_holder')) return;
    scene.updateMatrixWorld(true);

    const leads = [
      { portId: 'pwr_pos', type: 'dupont_red', sideShift: -7, upShift: 5, arcLift: 7 },
      { portId: 'pwr_neg', type: 'dupont_blu', sideShift: 7, upShift: 4, arcLift: 6 },
    ];

    leads.forEach((ld) => {
      const t = part.getPortWorldTransform(ld.portId);
      if (!t) return;
      const side = new THREE.Vector3().crossVectors(t.dir, t.up).normalize();
      const freePos = t.pos
        .clone()
        .addScaledVector(t.dir, 34)
        .addScaledVector(t.up, ld.upShift)
        .addScaledVector(side, ld.sideShift);
      const outDir = freePos.clone().sub(t.pos).normalize();
      const quat = getPlugFreeEndQuaternion(outDir, t.up);
      const euler = new THREE.Euler().setFromQuaternion(quat);

      cableManager.addCable({
        fromPartId: part.id,
        fromPortId: ld.portId,
        type: ld.type,
        freeEndKind: 'dupont',
        freeEnd: {
          position: freePos.toArray(),
          rotation: [euler.x, euler.y, euler.z],
        },
        exitLead: 3,
        waypoints: [{ t: 0.5, offset: [side.x * ld.sideShift * 0.35, ld.arcLift, side.z * ld.sideShift * 0.35] }],
      });
    });

    cableManager.updateAll(partsById);
    actions.renderCablesList?.();
  }

  function spawnPart(type, savedData = null, record = true, opts = {}) {
    actions.closePortPopup();
    actions.cancelCablePick();
    actions.cancelPlugPick();
    actions.cancelBreadboardPlugMode?.({ restore: true });
    actions.cancelBreadboardWireMode?.();
    if (appState.holeMode) actions.setHoleMode(false);

    const part = createPartInstance(type, savedData);
    if (!savedData && !opts.skipAutoLeads) {
      spawnDefaultHolderJumpers(part);
    }
    actions.refreshPortVisuals();
    selectPart(part);
    renderPartsList();
    actions.renderTrayUIs?.();
    appState.cablesDirty = true;
    if (record) recordHistory();
    return part;
  }

  function spawnPartAtWorldPoint(type, worldPt) {
    const part = spawnPart(type, null, false, { skipAutoLeads: true });
    const parent = part.group.parent;
    parent.updateWorldMatrix(true, false);
    const localPt = parent.worldToLocal(worldPt.clone());
    part.group.position.set(
      Math.round(localPt.x),
      Math.round(localPt.y),
      Math.round(localPt.z)
    );
    spawnDefaultHolderJumpers(part);
    updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
    return part;
  }

  function copySelectedPart() {
    if (!appState.selectedPart) return;
    appState.clipboardPartData = appState.selectedPart.serialize();
    appState.pasteCount = 0;
  }

  function pasteCopiedPart() {
    if (!appState.clipboardPartData) return;
    appState.pasteCount += 1;
    const copy = JSON.parse(JSON.stringify(appState.clipboardPartData));
    delete copy.id;
    if (copy.dims?.bbMount) delete copy.dims.bbMount;
    if (copy.dims?.pinLift) copy.dims.pinLift = 0;
    copy.name = copy.name.endsWith(' Copy') ? copy.name : `${copy.name} Copy`;
    copy.position[0] += 10 * appState.pasteCount;
    spawnPart(copy.type, copy, true);
  }

  function renderPartsList() {
    const list = document.getElementById('scenePartsList');
    document.getElementById('partCount').textContent = placedParts.length;
    list.innerHTML = '';

    if (placedParts.length === 0) {
      list.innerHTML =
        '<div class="empty-msg">No parts placed yet. Drag from your Tray or open Parts Storage.</div>';
      return;
    }

    placedParts.forEach((p) => {
      const row = document.createElement('div');
      row.className = `part-item ${appState.selectedPart === p ? 'selected' : ''}`;
      const isPlugged = Boolean(p.dims.bbMount);
      const tagClass = p.isCasePart
        ? 'tag-sky'
        : isPlugged
          ? 'tag-sky'
          : p.mountTarget === 'lid'
            ? 'tag-lavender'
            : p.mountTarget === 'world'
              ? 'tag-sand'
              : 'tag-sage';
      const tagText = p.isCasePart ? 'CASE' : isPlugged ? 'SOCKET' : p.mountTarget.toUpperCase();
      row.innerHTML = `<span>${p.name}</span><span class="part-tag ${tagClass}">${tagText}</span>`;
      row.addEventListener('click', () => selectPart(p));
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        actions.showPartContextMenu?.(p, e.clientX, e.clientY);
      });
      list.appendChild(row);
    });
  }

  function populateTargetUsbPorts(excludePartId) {
    const prevVal = targetUsbPortSelect.value;
    targetUsbPortSelect.innerHTML = '';
    const options = [];

    placedParts.forEach((p) => {
      if (p.id === excludePartId || p.isCasePart) return;
      p.ports.forEach((port) => {
        const kind = port.mesh?.userData?.portKind;
        if (kind !== 'usbc' && kind !== 'usba') return;
        const rawLabel = port.mesh?.userData?.portLabel || port.id;
        const shortPort = rawLabel.includes(':') ? rawLabel.split(':').slice(1).join(':').trim() : rawLabel;
        const tag = kind === 'usbc' ? 'USB-C' : 'USB-A';
        options.push({
          value: `${p.id}::${port.id}::${kind}`,
          label: `${p.name} — ${shortPort} [${tag}]`,
          kind,
        });
      });
    });

    if (options.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No USB-C / USB-A ports in scene';
      targetUsbPortSelect.appendChild(opt);
      document.getElementById('btnPlugIntoPort').disabled = true;
      return;
    }

    document.getElementById('btnPlugIntoPort').disabled = false;
    options.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      targetUsbPortSelect.appendChild(opt);
    });

    if (prevVal && options.some((o) => o.value === prevVal)) {
      targetUsbPortSelect.value = prevVal;
    }
  }

  function updateInspectorValues() {
    const part = appState.selectedPart;
    if (!part) return;
    const isSocketLocked = Boolean(part.dims.bbMount);
    const hasCase = Boolean(appState.cyberCase);

    partNameInput.value = part.name;

    const baseOpt = partMountSelect.querySelector('option[value="base"]');
    const lidOpt = partMountSelect.querySelector('option[value="lid"]');
    if (baseOpt) baseOpt.disabled = !hasCase;
    if (lidOpt) lidOpt.disabled = !hasCase;

    partMountSelect.value = part.isCasePart ? 'world' : part.mountTarget;
    partMountSelect.disabled = isSocketLocked || part.isCasePart;

    posXInput.value = part.group.position.x.toFixed(1);
    posYInput.value = part.group.position.y.toFixed(1);
    posZInput.value = part.group.position.z.toFixed(1);
    posXInput.disabled = isSocketLocked;
    posYInput.disabled = false;
    posZInput.disabled = isSocketLocked;

    dimPartW.value = part.dims.w;
    dimPartD.value = part.dims.d;
    dimPartH.value = part.dims.h;

    document.getElementById('btnModeTranslate').disabled = false;
    document.getElementById('btnModeRotate').disabled = isSocketLocked;
    document.getElementById('btnStackBelow').disabled = isSocketLocked || part.isCasePart;
    document.getElementById('btnDropFloor').disabled = isSocketLocked;
    document.getElementById('btnCenterXZ').disabled = isSocketLocked;

    const bbStatusBox = document.getElementById('bbPluggedStatusBox');
    const bbStatusText = document.getElementById('bbPluggedStatusText');
    if (isSocketLocked) {
      const bb = partsById.get(part.dims.bbMount.breadboardId);
      const pinList = (part.dims.bbMount.pins || []).map((p) => p.holeId);
      const pinSummary =
        pinList.length > 4
          ? `${pinList[0]}..${pinList[pinList.length - 1]} (${pinList.length} pins)`
          : pinList.join(', ');
      const liftVal = part.dims.bbMount.liftY ?? 0;
      bbStatusText.textContent = `${bb?.name || 'Breadboard'} · Sockets: ${pinSummary}`;
      if (partPinLiftSlider) partPinLiftSlider.value = liftVal;
      if (partPinLiftVal) partPinLiftVal.textContent = `${Number(liftVal).toFixed(1)} mm`;
      bbStatusBox.classList.remove('hidden');
    } else {
      bbStatusBox.classList.add('hidden');
    }

    const btnPlug = document.getElementById('btnPlugToBreadboard');
    if (btnPlug) {
      btnPlug.textContent = isSocketLocked
        ? 'Move / Re-plug on Breadboard...'
        : 'Plug Pins Into Breadboard...';
    }

    if (part.type === 'acrylic') {
      const r = part.dims.r ?? 0;
      acrylicRadiusInput.value = r;
      acrylicRadiusVal.textContent = `${Number(r).toFixed(1)} mm`;
      actions.renderAcrylicHolesList();
    }

    if (part.type === 'circle') {
      partColorInput.value = part.dims.color || '#94b8d0';
      circleDiamInput.value = part.dims.w;
    }

    if (part.type === 'resistor') {
      resistorOhmsSelect.value = part.dims.ohms || '220';
    }

    if (part.type === 'battery') {
      const isOpen = Boolean(part.dims.coverOpen);
      const btn = document.getElementById('btnToggleBatteryCover');
      btn.textContent = isOpen ? 'Put Rubber Port Cover On' : 'Remove Rubber Port Cover';
      btn.classList.toggle('btn-sage', !isOpen);
    }

    const isAaHolder = part.type === 'aa2_holder' || part.type === 'aa4_holder';
    if (isAaHolder) {
      const isOn = part.dims.poweredOn !== false;
      const volts = part.type === 'aa2_holder' ? '3.0V' : '5.0V';
      document.getElementById('aaPowerStatusText').textContent = isOn
        ? `Power Switch: ON (${volts})`
        : 'Power Switch: OFF (0.0V)';
      const btnAa = document.getElementById('btnToggleAaPower');
      btnAa.textContent = isOn ? 'Turn OFF' : 'Turn ON';
      btnAa.classList.toggle('btn-sage', !isOn);
      btnAa.classList.toggle('btn-rose', isOn);
    }

    const isUsbPlugPart = ['dongle', 'alfa'].includes(part.type);
    if (isUsbPlugPart) {
      const isDongle = part.type === 'dongle';
      document.getElementById('dongleConnectorRow').classList.toggle('hidden', !isDongle);
      if (isDongle) {
        const isUsbC = part.dims.connector === 'usbc';
        document.getElementById('btnDongleUsbA').classList.toggle('btn-sky', !isUsbC);
        document.getElementById('btnDongleUsbC').classList.toggle('btn-sky', isUsbC);
      }
      populateTargetUsbPorts(part.id);
    }

    document.getElementById('breadboardPlugHelpers').classList.toggle('hidden', !isBreadboardPluggable(part) || isSocketLocked);
    document.getElementById('breadboardHelpers').classList.toggle('hidden', !isBreadboardPart(part));
    document.getElementById('ledHelpers').classList.toggle('hidden', part.type !== 'led');
    document.getElementById('resistorHelpers').classList.toggle('hidden', part.type !== 'resistor');

    document.getElementById('heatsinkHelpers').classList.toggle('hidden', part.type !== 'heatsink');
    document.getElementById('batteryHelpers').classList.toggle('hidden', part.type !== 'battery');
    document.getElementById('aaHolderHelpers').classList.toggle('hidden', !isAaHolder);
    document.getElementById('circleHelpers').classList.toggle('hidden', part.type !== 'circle');
    document.getElementById('standoffHelpers').classList.toggle('hidden', part.type !== 'standoff');
    document.getElementById('acrylicHelpers').classList.toggle('hidden', part.type !== 'acrylic');
    document.getElementById('usbPlugHelpers').classList.toggle('hidden', !isUsbPlugPart);
  }

  function applyGizmoAxisVisibility(part) {
    if (part?.dims?.bbMount) {
      transformControls.setMode('translate');
      transformControls.showX = false;
      transformControls.showY = true;
      transformControls.showZ = false;
      document.getElementById('btnModeTranslate').classList.add('btn-sky');
      document.getElementById('btnModeRotate').classList.remove('btn-sky');
      document.getElementById('btnTopTranslate').classList.add('active');
      document.getElementById('btnTopRotate').classList.remove('active');
    } else {
      transformControls.showX = true;
      transformControls.showY = true;
      transformControls.showZ = true;
    }
  }

  function selectPart(part) {
    if (appState.selectedPart) appState.selectedPart.setSelected(false);
    appState.selectedPart = part;

    transformControls.showX = true;
    transformControls.showY = true;
    transformControls.showZ = true;

    const inspector = document.getElementById('inspectorPanel');
    if (appState.selectedPart) {
      cableManager.selectCable(null);
      document.getElementById('cableInspectorPanel').classList.add('hidden');
      actions.renderCablesList();

      if (appState.selectedPart.isCasePart) {
        setActiveCasePart(appState.selectedPart);
      }

      appState.selectedPart.setSelected(true);
      if (
        !appState.holeMode &&
        !appState.pendingCableDraft &&
        !appState.pendingPlugDraft &&
        !appState.bbPlugDraft &&
        !appState.bbWireDraft
      ) {
        applyGizmoAxisVisibility(appState.selectedPart);
        transformControls.attach(appState.selectedPart.group);
      } else {
        transformControls.detach();
      }

      inspector.classList.remove('hidden');
      actions.switchRightTab('inspector-selection');
      updateInspectorValues();
    } else {
      if (!cableManager.selectedCableId) transformControls.detach();
      inspector.classList.add('hidden');
      actions.syncRightPanelVisibility();
    }
    renderPartsList();
  }

  function deleteSelectedPart() {
    if (!appState.selectedPart) return;
    const target = appState.selectedPart;

    if (isBreadboardPart(target)) {
      placedParts.forEach((p) => {
        if (p.dims.bbMount?.breadboardId === target.id) {
          actions.unplugPartFromBreadboard?.(p, 0, false);
        }
      });
    }

    if (target.isCasePart && target.caseInstance) {
      const mountedChildren = placedParts.filter(
        (p) =>
          p !== target &&
          (p.group.parent === target.caseInstance.baseMountGroup ||
            p.group.parent === target.caseInstance.lidMountGroup)
      );
      mountedChildren.forEach((child) => {
        appState.freeMountGroup.attach(child.group);
        child.mountTarget = 'world';
      });
    }

    selectPart(null);
    cableManager.removeCablesForPart(target.id);
    target.group.parent?.remove(target.group);
    target.dispose();
    partsById.delete(target.id);
    const idx = placedParts.indexOf(target);
    if (idx !== -1) placedParts.splice(idx, 1);

    if (target.isCasePart) {
      const nextCase = placedParts.find((p) => p.isCasePart) || null;
      setActiveCasePart(nextCase);
    }

    renderPartsList();
    actions.renderCablesList();
    actions.renderTrayUIs?.();
    appState.cablesDirty = true;
    recordHistory();
  }

  function setGizmoMode(mode) {
    if (appState.selectedPart?.dims?.bbMount && mode === 'rotate') return;
    if (cableManager.selectedCableId && appState.cableGizmoTarget === 'waypoint' && mode === 'rotate') return;
    transformControls.setMode(mode);
    document.getElementById('btnModeTranslate').classList.toggle('btn-sky', mode === 'translate');
    document.getElementById('btnModeRotate').classList.toggle('btn-sky', mode === 'rotate');
    document.getElementById('btnTopTranslate').classList.toggle('active', mode === 'translate');
    document.getElementById('btnTopRotate').classList.toggle('active', mode === 'rotate');
  }

  document.getElementById('btnPlugToBreadboard').addEventListener('click', () => {
    if (appState.selectedPart) actions.startBreadboardPlugMode(appState.selectedPart);
  });

  document.getElementById('btnReplugBreadboard').addEventListener('click', () => {
    if (appState.selectedPart) actions.startBreadboardPlugMode(appState.selectedPart);
  });

  document.getElementById('btnUnplugBreadboard').addEventListener('click', () => {
    if (appState.selectedPart) actions.unplugPartFromBreadboard(appState.selectedPart, 8, true);
  });

  if (partPinLiftSlider) {
    partPinLiftSlider.addEventListener('input', (e) => {
      const part = appState.selectedPart;
      if (!part?.dims?.bbMount) return;
      const val = Math.max(0, Math.min(MAX_BB_LIFT, parseFloat(e.target.value) || 0));
      actions.syncPluggedPartLift(part, val);
      updateInspectorValues();
      appState.cablesDirty = true;
    });
    partPinLiftSlider.addEventListener('change', () => recordHistory());
  }

  document.getElementById('btnRunBreadboardWire').addEventListener('click', () => {
    const wireType = document.getElementById('bbWireColorSelect').value || 'dupont_red';
    actions.startBreadboardWireMode(wireType);
  });

  document.querySelectorAll('[data-led-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'led') return;
      part.dims.color = btn.dataset.ledColor;
      part.rebuildVisual();
      part.setSelected(true);
      recordHistory();
    });
  });

  resistorOhmsSelect.addEventListener('change', (e) => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'resistor') return;
    part.dims.ohms = e.target.value;
    part.name = `${e.target.value}Ω Resistor`;
    part.rebuildVisual();
    part.setSelected(true);
    updateInspectorValues();
    renderPartsList();
    recordHistory();
  });

  partNameInput.addEventListener('input', (e) => {
    if (!appState.selectedPart) return;
    appState.selectedPart.name = e.target.value;
    renderPartsList();
    actions.renderCablesList();
  });
  partNameInput.addEventListener('change', () => recordHistory());

  partMountSelect.addEventListener('change', (e) => {
    const part = appState.selectedPart;
    if (!part || part.dims.bbMount || part.isCasePart) return;
    const nextMount = e.target.value;
    if ((nextMount === 'base' || nextMount === 'lid') && !appState.cyberCase) return;
    part.mountTarget = nextMount;
    getMountGroup(part.mountTarget).attach(part.group);
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
  });

  [posXInput, posYInput, posZInput].forEach((inp) => {
    inp.addEventListener('change', () => {
      const part = appState.selectedPart;
      if (!part) return;
      if (part.dims.bbMount) {
        if (inp === posYInput) {
          const newY = parseFloat(posYInput.value);
          if (Number.isFinite(newY)) {
            const deltaY = newY - part.group.position.y;
            const targetLift = (part.dims.bbMount.liftY || 0) + deltaY;
            actions.syncPluggedPartLift(part, targetLift);
            updateInspectorValues();
            appState.cablesDirty = true;
            recordHistory();
          }
        }
        return;
      }
      part.group.position.set(
        parseFloat(posXInput.value) || 0,
        parseFloat(posYInput.value) || 0,
        parseFloat(posZInput.value) || 0
      );
      if (isBreadboardPart(part)) {
        actions.syncPluggedPartsForBreadboard?.(part);
      }
      appState.cablesDirty = true;
      recordHistory();
    });
  });

  [dimPartW, dimPartD, dimPartH].forEach((inp) => {
    inp.addEventListener('change', () => {
      const part = appState.selectedPart;
      if (!part) return;
      if (part.isCasePart && part.caseInstance) {
        const cfg = part.caseInstance.config;
        const w = Math.max(40, parseFloat(dimPartW.value) || part.dims.w);
        const d = Math.max(40, parseFloat(dimPartD.value) || part.dims.d);
        const h = Math.max(30, parseFloat(dimPartH.value) || part.dims.h);
        cfg.innerWidth = Math.max(30, Number((w - cfg.wallThickness * 2).toFixed(1)));
        cfg.innerDepth = Math.max(30, Number((d - cfg.wallThickness * 2).toFixed(1)));
        cfg.baseInnerHeight = Math.max(15, Number((h - cfg.lidInnerHeight - cfg.wallThickness * 2).toFixed(1)));
        part.caseInstance.rebuild();
        part.setSelected(true);
        actions.syncUiFromConfig?.();
        updateInspectorValues();
        appState.cablesDirty = true;
        recordHistory();
        return;
      }
      part.dims.w = Math.max(2, parseFloat(dimPartW.value) || part.dims.w);
      part.dims.d = Math.max(2, parseFloat(dimPartD.value) || part.dims.d);
      part.dims.h = Math.max(1, parseFloat(dimPartH.value) || part.dims.h);
      part.rebuildVisual();
      part.setSelected(true);
      updateInspectorValues();
      actions.refreshPortVisuals();
      appState.cablesDirty = true;
      recordHistory();
    });
  });

  document.getElementById('btnModeTranslate').addEventListener('click', () => setGizmoMode('translate'));
  document.getElementById('btnModeRotate').addEventListener('click', () => setGizmoMode('rotate'));
  document.getElementById('btnTopTranslate').addEventListener('click', () => setGizmoMode('translate'));
  document.getElementById('btnTopRotate').addEventListener('click', () => setGizmoMode('rotate'));

  document.getElementById('gizmoSpaceSelect').addEventListener('change', (e) => {
    transformControls.setSpace(e.target.value);
  });
  document.getElementById('gizmoSnapSelect').addEventListener('change', (e) => {
    const mm = parseFloat(e.target.value);
    if (mm > 0) {
      transformControls.setTranslationSnap(mm);
      transformControls.setRotationSnap(THREE.MathUtils.degToRad(15));
    } else {
      transformControls.setTranslationSnap(null);
      transformControls.setRotationSnap(null);
    }
  });

  document.getElementById('btnDropFloor').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.dims.bbMount) return;
    part.group.position.y = part.isCasePart ? 0 : getFloorYForMount(part.mountTarget);
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnCenterXZ').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.dims.bbMount) return;
    part.group.position.x = 0;
    part.group.position.z =
      part.mountTarget === 'lid' && appState.cyberCase ? appState.cyberCase.getOuterDepth() / 2 : 0;
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnDuplicatePart').addEventListener('click', () => {
    if (!appState.selectedPart) return;
    const data = appState.selectedPart.serialize();
    delete data.id;
    if (data.dims?.bbMount) delete data.dims.bbMount;
    if (data.dims?.pinLift) data.dims.pinLift = 0;
    data.name = `${data.name} Copy`;
    data.position[0] += 10;
    spawnPart(data.type, data);
  });

  document.getElementById('btnDeletePart').addEventListener('click', deleteSelectedPart);

  Object.assign(actions, {
    getMountGroup,
    getFloorYForMount,
    setActiveCasePart,
    createPartInstance,
    spawnPart,
    spawnPartAtWorldPoint,
    copySelectedPart,
    pasteCopiedPart,
    selectPart,
    deleteSelectedPart,
    renderPartsList,
    updateInspectorValues,
    setGizmoMode,
  });

  initPartHelpers();
}
