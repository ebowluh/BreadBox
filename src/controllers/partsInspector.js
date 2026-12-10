// src/controllers/partsInspector.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { CONNECTOR_LABELS } from '../cables/cableCatalog.js';
import { isBreadboardPart, isBreadboardPluggable, MAX_BB_LIFT } from './breadboardController.js';

const COMPUTE_BOARD_TYPES = new Set([
  'pi4',
  'pi5',
  'esp32',
  'esp32_wroom32',
  'esp32_s3',
  'esp32_c6',
  'esp32_c3_supermini',
  'pico',
  'picow',
  'cyd',
]);

export function initPartsInspector() {
  const { placedParts, partsById, transformControls, actions } = appState;

  const partNameInput = document.getElementById('partNameInput');
  const partMountSelect = document.getElementById('partMountSelect');
  const partMountRow = document.getElementById('partMountRow');
  const posXInput = document.getElementById('posX');
  const posYInput = document.getElementById('posY');
  const posZInput = document.getElementById('posZ');
  const rotXInput = document.getElementById('rotX');
  const rotYInput = document.getElementById('rotY');
  const rotZInput = document.getElementById('rotZ');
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
  const potWiperSlider = document.getElementById('potWiperSlider');
  const potWiperVal = document.getElementById('potWiperVal');

  const gizmoSpaceSelect = document.getElementById('gizmoSpaceSelect');
  const gizmoSnapSelect = document.getElementById('gizmoSnapSelect');
  const btnResetRotation = document.getElementById('btnResetRotation');

  const multiCountBadge = document.getElementById('multiSelectCountBadge');
  const multiChipsEl = document.getElementById('multiSelectChips');

  function syncViewportHud() {
    const hudSnapBtn = document.getElementById('hudSnapBtn');
    const hudSpaceBtn = document.getElementById('hudSpaceBtn');
    const modeHintEl = document.getElementById('statusModeHint');

    if (hudSnapBtn) {
      const val = String(gizmoSnapSelect?.value ?? '1');
      const snapTxt = val === '0' ? 'Snap: Off' : `Snap: ${val}mm`;
      hudSnapBtn.textContent = snapTxt;
      hudSnapBtn.classList.toggle('is-accent', val !== '0');
    }

    if (hudSpaceBtn) {
      const space = gizmoSpaceSelect?.value === 'world' ? 'World' : 'Local';
      hudSpaceBtn.textContent = space;
    }

    if (modeHintEl) {
      let msg = 'Click part or port to interact · Shift+Click multi-select · Right-click for menu';
      if (appState.holeMode) {
        msg = 'Cut Hole Mode: Drag a rectangle on an acrylic panel or case wall (Shift = square · Esc to exit)';
      } else if (appState.measureMode) {
        msg = 'Measure Mode: Click two points in 3D to measure distance (Esc to exit)';
      } else if (appState.cameraMode === 'fly') {
        msg = 'Fly Mode: WASD to move · E/Q up/down · Shift boost · Drag to look (F or Esc to exit)';
      } else if (transformControls.getMode?.() === 'rotate') {
        msg = 'Rotate Mode: Drag colored rings to rotate · Click any port to wire · Esc to deselect';
      }
      modeHintEl.textContent = msg;
    }
  }

  function syncTransformQuickBar() {
    const canResetSingle = Boolean(
      appState.selectedPart && !appState.selectedPart.isLocked && !appState.selectedPart.dims?.bbMount
    );
    if (btnResetRotation) btnResetRotation.disabled = !canResetSingle;
    syncViewportHud();
    actions.syncPinnedBar?.();
  }

  function applyGizmoSnap(rawVal) {
    const strVal = String(rawVal);
    if (gizmoSnapSelect) gizmoSnapSelect.value = strVal;
    const mm = parseFloat(strVal);
    if (mm > 0) {
      transformControls.setTranslationSnap(mm);
      transformControls.setRotationSnap(THREE.MathUtils.degToRad(15));
    } else {
      transformControls.setTranslationSnap(null);
      transformControls.setRotationSnap(null);
    }
    syncViewportHud();
    actions.syncPinnedBar?.();
  }

  function toggleGizmoSpace() {
    const next = gizmoSpaceSelect?.value === 'world' ? 'local' : 'world';
    if (gizmoSpaceSelect) gizmoSpaceSelect.value = next;
    transformControls.setSpace(next);
    syncTransformQuickBar();
  }

  const SNAP_CYCLE = ['1', '2.54', '5', '0'];
  document.getElementById('hudSnapBtn')?.addEventListener('click', () => {
    const cur = String(gizmoSnapSelect?.value ?? '1');
    const idx = SNAP_CYCLE.indexOf(cur);
    const next = SNAP_CYCLE[(idx + 1) % SNAP_CYCLE.length];
    applyGizmoSnap(next);
    actions.scheduleSessionSave?.();
  });
  document.getElementById('hudSpaceBtn')?.addEventListener('click', () => {
    toggleGizmoSpace();
    actions.scheduleSessionSave?.();
  });
  document.getElementById('hudHelpBtn')?.addEventListener('click', () => {
    actions.openShortcutsModal?.();
  });

  function resetSelectedRotation() {
    if (appState.selectedParts.length > 1) {
      actions.alignSelectedParts?.('resetRot');
      return;
    }
    const part = appState.selectedPart;
    if (!part || part.isLocked || part.dims?.bbMount) return;
    part.group.rotation.set(0, 0, 0);
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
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

  function getDedicatedConnectorsAndGpio(part) {
    const allNonBb = (part?.ports || []).filter((pt) => !pt.id.startsWith('bb_'));
    const dupontCount = allNonBb.filter(
      (pt) => pt.mesh?.userData?.portKind === 'dupont' || /^gpio_|^pin_/i.test(pt.id)
    ).length;
    const hideGpioPins = dupontCount > 4;
    const connectors = hideGpioPins
      ? allNonBb.filter(
          (pt) => pt.mesh?.userData?.portKind !== 'dupont' && !/^gpio_|^pin_/i.test(pt.id)
        )
      : allNonBb;
    return { connectors, dupontCount: hideGpioPins ? dupontCount : 0 };
  }

  function renderPartPortsSummary(part) {
    const listEl = document.getElementById('partPortsList');
    const countEl = document.getElementById('partPortsCount');
    const sectionEl = document.getElementById('partPortsSection');
    if (!listEl || !sectionEl) return;

    const { connectors, dupontCount } = getDedicatedConnectorsAndGpio(part);
    if (countEl) countEl.textContent = connectors.length;
    listEl.innerHTML = '';

    if (connectors.length === 0 && dupontCount === 0) {
      listEl.innerHTML = '<div class="empty-msg">No electrical ports on this part.</div>';
      return;
    }

    connectors.forEach((pt) => {
      const rawLabel = pt.mesh?.userData?.portLabel || pt.id;
      const shortLabel = rawLabel.includes(':') ? rawLabel.split(':').slice(1).join(':').trim() : rawLabel;
      const kind = pt.mesh?.userData?.portKind || 'generic';
      const kindName = CONNECTOR_LABELS[kind] || kind.toUpperCase();
      const hex = `#${new THREE.Color(pt.colorHex ?? pt.color ?? 0xd8c48a).getHexString()}`;

      const row = document.createElement('div');
      row.className = 'port-summary-row';
      row.innerHTML = `
        <span class="port-summary-name">
          <span class="port-summary-dot" style="background: ${hex};"></span>
          <span>${shortLabel}</span>
        </span>
        <span class="part-tag">${kindName}</span>
      `;
      listEl.appendChild(row);
    });

    if (dupontCount > 0) {
      const note = document.createElement('div');
      note.className = 'empty-msg';
      note.style.padding = '4px 2px 0';
      note.textContent = `+ ${dupontCount} GPIO / header pins (click pins directly in 3D to wire)`;
      listEl.appendChild(note);
    }
  }

  function renderComputeGpioControls(part) {
    const box = document.getElementById('computePowerHelpers');
    const statusEl = document.getElementById('computePowerStatusText');
    if (!box || !statusEl) return;

    const isCompute = COMPUTE_BOARD_TYPES.has(part.type);
    box.classList.toggle('hidden', !isCompute);
    if (!isCompute) return;

    const sim = part._sim;
    if (!appState.simPowerEnabled) {
      statusEl.textContent = 'Power Sim: Paused';
    } else if (sim?.fried) {
      statusEl.textContent = `FRIED: ${sim.fryReason || 'Overvoltage / Fault'}`;
    } else if (sim?.brownout) {
      statusEl.textContent = `Brownout: ${sim.voltage.toFixed(2)}V (Under-voltage)`;
    } else if (sim?.powered) {
      statusEl.textContent = `Powered: ${sim.voltage.toFixed(2)}V · ${sim.watts.toFixed(2)}W (3.3V LDO Active)`;
    } else {
      statusEl.textContent = 'Unpowered (Connect 5V + GND)';
    }
  }

  function updateSimTelemetryUi() {
    const res = appState.simResult;
    const wEl = document.getElementById('simTotalWatts');
    const cEl = document.getElementById('simTotalCurrent');
    const sEl = document.getElementById('simActiveSources');
    const fEl = document.getElementById('simFaultCount');
    const btnResetAll = document.getElementById('btnResetFriedParts');

    if (wEl) wEl.textContent = res ? `${res.totalWatts.toFixed(2)} W` : '0.00 W';
    if (cEl) cEl.textContent = res ? `${res.totalCurrentMa.toFixed(0)} mA` : '0 mA';
    if (sEl) sEl.textContent = res ? String(res.activeSources) : '0';
    if (fEl) {
      const faults = res ? res.friedCount + res.brownoutCount : 0;
      fEl.textContent = res ? `${res.friedCount} Fried · ${res.brownoutCount} Brownout` : '0';
      fEl.style.color = faults > 0 ? 'var(--pastel-rose)' : 'var(--pastel-sage)';
    }
    if (btnResetAll) {
      btnResetAll.disabled = !res || res.friedCount === 0;
    }

    const faultBadge = document.getElementById('toolsFaultBadge');
    if (faultBadge) {
      const totalFaults = appState.simPowerEnabled && res ? res.friedCount + res.brownoutCount : 0;
      faultBadge.textContent = String(totalFaults);
      faultBadge.classList.toggle('hidden', totalFaults === 0);
      faultBadge.classList.toggle('is-warn', Boolean(res && res.friedCount === 0 && res.brownoutCount > 0));
    }

    const part = appState.selectedPart;
    const telBox = document.getElementById('partSimTelemetry');
    const telText = document.getElementById('partSimTelemetryText');
    const btnReplace = document.getElementById('btnPartReplaceFried');
    if (telBox && telText) {
      if (!part || part.isCasePart) {
        telBox.classList.add('hidden');
      } else {
        telBox.classList.remove('hidden');
        const sim = part._sim;
        telBox.classList.toggle('is-fried', Boolean(sim?.fried));
        telBox.classList.toggle('is-brownout', Boolean(!sim?.fried && sim?.brownout));
        if (!appState.simPowerEnabled) {
          telText.textContent = 'Live Power Simulation: OFF';
        } else if (sim?.fried) {
          telText.textContent = sim.fryReason || 'Component Fried';
        } else if (sim?.brownout) {
          telText.textContent = `Brownout: ${sim.voltage.toFixed(2)} V · ${sim.currentMa.toFixed(1)} mA · ${sim.watts.toFixed(3)} W`;
        } else if (sim?.powered) {
          telText.textContent = `${sim.voltage.toFixed(2)} V · ${sim.currentMa.toFixed(1)} mA · ${sim.watts.toFixed(3)} W`;
        } else {
          telText.textContent = '0.00 V · 0.0 mA · 0.000 W (Idle / Open)';
        }
        if (btnReplace) {
          btnReplace.classList.toggle('hidden', !sim?.fried);
        }
      }
    }

    if (part && COMPUTE_BOARD_TYPES.has(part.type)) {
      const statusEl = document.getElementById('computePowerStatusText');
      if (statusEl) {
        const sim = part._sim;
        if (!appState.simPowerEnabled) statusEl.textContent = 'Power Sim: Paused';
        else if (sim?.fried) statusEl.textContent = `FRIED: ${sim.fryReason || 'Overvoltage'}`;
        else if (sim?.brownout) statusEl.textContent = `Brownout: ${sim.voltage.toFixed(2)}V`;
        else if (sim?.powered) statusEl.textContent = `Powered: ${sim.voltage.toFixed(2)}V · ${sim.watts.toFixed(2)}W`;
        else statusEl.textContent = 'Unpowered (Connect 5V + GND)';
      }
    }
  }

  function getHardwareSummaryLabel(part) {
    if (part.isCasePart) return 'Case Shading, Lid, Liner & Cutouts';
    if (part.dims.bbMount) return 'Breadboard Socket Lift & Re-plug';
    if (isBreadboardPluggable(part)) return 'Breadboard Pin Insertion & Options';
    if (isBreadboardPart(part)) return 'Breadboard Jumper Wire Routing';
    if (part.type === 'switch') return 'Rocker Power Switch ON / OFF';
    if (part.type === 'tactswitch') return 'Push Button Hold / Latch';
    if (part.type === 'potentiometer') return '10kΩ Trim Wiper Position';
    if (part.type === 'heatsink') return 'Snap onto Pi 4B & Wire GPIO';
    if (part.type === 'pi5_cooler') return 'Snap onto Pi 5, PWM Fan Control & Armor Base';
    if (part.type === 'acrylic') return 'Acrylic Radius, Standoffs & Cutouts';
    if (part.type === 'battery') return 'Power Output & Port Bay Cover';
    if (part.type === 'aa2_holder' || part.type === 'aa4_holder') return 'Power Switch Control';
    if (part.type === 'dongle' || part.type === 'alfa') return 'Direct USB Plug-In Options';
    if (part.type === 'standoff') return 'Standoff Height Presets';
    if (part.type === 'circle') return 'Circle Color & Diameter';
    if (COMPUTE_BOARD_TYPES.has(part.type)) return 'Board Power Status';
    return null;
  }

  function renderMultiSelectInspector() {
    const selected = appState.selectedParts;
    if (multiCountBadge) multiCountBadge.textContent = `${selected.length} PARTS`;
    if (multiChipsEl) {
      multiChipsEl.innerHTML = '';
      selected.forEach((p) => {
        const chip = document.createElement('span');
        chip.className = `multi-select-chip ${p === appState.selectedPart ? 'is-primary' : ''}`;
        chip.textContent = p.name;
        multiChipsEl.appendChild(chip);
      });
    }
    const hasMovable = selected.some((p) => !p.isLocked && !p.dims?.bbMount);
    const hasAlignable = selected.filter((p) => !p.isLocked && !p.dims?.bbMount).length >= 2;
    ['btnAlignCenterX', 'btnAlignCenterZ', 'btnAlignBaseY'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = !hasAlignable;
    });
    ['btnMultiResetRot', 'btnMultiDropFloor'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = !hasMovable;
    });
  }

  function updateInspectorValues() {
    const part = appState.selectedPart;
    const hwDot = document.getElementById('inspHardwareDot');
    syncTransformQuickBar();

    if (appState.selectedParts.length > 1) {
      renderMultiSelectInspector();
    }

    if (!part) {
      hwDot?.classList.add('hidden');
      document.getElementById('subTabPortsCount')?.classList.add('hidden');
      updateSimTelemetryUi();
      return;
    }

    const isSocketLocked = Boolean(part.dims.bbMount);
    const isLocked = Boolean(part.isLocked);
    const hasCase = Boolean(appState.cyberCase);

    document.getElementById('partLockedBadge')?.classList.toggle('hidden', !isLocked);

    const btnHide = document.getElementById('btnInspToggleHide');
    if (btnHide) {
      btnHide.textContent = part.isHidden ? 'Show' : 'Hide';
      btnHide.classList.toggle('active', Boolean(part.isHidden));
    }
    const btnLock = document.getElementById('btnInspToggleLock');
    if (btnLock) {
      btnLock.textContent = isLocked ? 'Unlock' : 'Lock';
      btnLock.classList.toggle('active', isLocked);
    }

    const portsSubBadge = document.getElementById('subTabPortsCount');
    if (portsSubBadge) {
      const { connectors } = getDedicatedConnectorsAndGpio(part);
      portsSubBadge.textContent = String(connectors.length);
      portsSubBadge.classList.toggle('hidden', connectors.length === 0);
    }

    const typeBadge = document.getElementById('partTypeBadge');
    if (typeBadge) {
      typeBadge.textContent = part.isCasePart ? 'CASE' : isSocketLocked ? 'SOCKET' : part.mountTarget.toUpperCase();
      typeBadge.className = `part-tag ${
        part.isCasePart
          ? 'tag-sky'
          : isSocketLocked
            ? 'tag-peach'
            : part.mountTarget === 'lid'
              ? 'tag-lavender'
              : part.mountTarget === 'world'
                ? 'tag-sand'
                : 'tag-sage'
      }`;
    }

    const hwSummary = getHardwareSummaryLabel(part);
    const jumpBtn = document.getElementById('btnJumpHardwareTab');
    const jumpText = document.getElementById('btnJumpHardwareText');
    if (jumpBtn && jumpText) {
      jumpBtn.classList.toggle('hidden', !hwSummary);
      if (hwSummary) jumpText.textContent = hwSummary;
    }
    hwDot?.classList.toggle('hidden', !hwSummary);

    partNameInput.value = part.name;
    partNameInput.disabled = isLocked;

    if (partMountRow) {
      partMountRow.classList.toggle('hidden', part.isCasePart || !hasCase);
    }
    const baseOpt = partMountSelect.querySelector('option[value="base"]');
    const lidOpt = partMountSelect.querySelector('option[value="lid"]');
    if (baseOpt) baseOpt.disabled = !hasCase;
    if (lidOpt) lidOpt.disabled = !hasCase;

    partMountSelect.value = part.isCasePart ? 'world' : part.mountTarget;
    partMountSelect.disabled = isLocked || isSocketLocked || part.isCasePart;

    posXInput.value = part.group.position.x.toFixed(1);
    posYInput.value = part.group.position.y.toFixed(1);
    posZInput.value = part.group.position.z.toFixed(1);
    posXInput.disabled = isLocked || isSocketLocked;
    posYInput.disabled = isLocked;
    posZInput.disabled = isLocked || isSocketLocked;

    const deg = (rad) => Math.round(THREE.MathUtils.radToDeg(rad) * 10) / 10;
    if (rotXInput) {
      rotXInput.value = deg(part.group.rotation.x).toFixed(1);
      rotXInput.disabled = isLocked || isSocketLocked;
    }
    if (rotYInput) {
      rotYInput.value = deg(part.group.rotation.y).toFixed(1);
      rotYInput.disabled = isLocked || isSocketLocked;
    }
    if (rotZInput) {
      rotZInput.value = deg(part.group.rotation.z).toFixed(1);
      rotZInput.disabled = isLocked || isSocketLocked;
    }

    dimPartW.value = part.dims.w;
    dimPartD.value = part.dims.d;
    dimPartH.value = part.dims.h;
    dimPartW.disabled = isLocked || part.isCasePart;
    dimPartD.disabled = isLocked || part.isCasePart;
    dimPartH.disabled = isLocked || part.isCasePart;

    document.getElementById('btnStackBelow').disabled = isLocked || isSocketLocked || part.isCasePart;
    document.getElementById('btnDropFloor').disabled = isLocked || isSocketLocked;
    document.getElementById('btnCenterXZ').disabled = isLocked || isSocketLocked;

    const hwTitle = document.getElementById('hwPartTitle');
    const hwTag = document.getElementById('hwPartTag');
    if (hwTitle) hwTitle.textContent = part.name;
    if (hwTag) {
      hwTag.textContent = part.isCasePart ? 'ENCLOSURE' : part.type.toUpperCase();
      hwTag.className = `part-tag ${part.isCasePart ? 'tag-sky' : 'tag-sand'}`;
    }

    document.getElementById('caseHardwareSection')?.classList.toggle('hidden', !part.isCasePart);
    document.getElementById('partHardwareSection')?.classList.toggle('hidden', part.isCasePart);

    if (part.isCasePart) {
      updateSimTelemetryUi();
      return;
    }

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
      if (partPinLiftSlider) {
        partPinLiftSlider.value = liftVal;
        partPinLiftSlider.disabled = isLocked;
      }
      if (partPinLiftVal) partPinLiftVal.textContent = `${Number(liftVal).toFixed(1)} mm`;
      document.getElementById('btnReplugBreadboard').disabled = isLocked;
      document.getElementById('btnUnplugBreadboard').disabled = isLocked;
      bbStatusBox.classList.remove('hidden');
    } else {
      bbStatusBox.classList.add('hidden');
    }

    const btnPlug = document.getElementById('btnPlugToBreadboard');
    if (btnPlug) {
      btnPlug.textContent = isSocketLocked
        ? 'Move / Re-plug on Breadboard...'
        : 'Plug Pins Into Breadboard...';
      btnPlug.disabled = isLocked;
    }

    if (part.type === 'acrylic') {
      const r = part.dims.r ?? 0;
      acrylicRadiusInput.value = r;
      acrylicRadiusVal.textContent = `${Number(r).toFixed(1)} mm`;
      actions.renderAcrylicHolesList();
    }

    if (part.type === 'circle') {
      partColorInput.value = part.dims.color || '#dfa88e';
      circleDiamInput.value = part.dims.w;
    }

    if (part.type === 'resistor') {
      resistorOhmsSelect.value = part.dims.ohms || '220';
    }

    if (part.type === 'potentiometer' && potWiperSlider && potWiperVal) {
      const w = Math.max(0, Math.min(1, part.dims.wiper ?? 0.5));
      potWiperSlider.value = Math.round(w * 100);
      const r1 = ((w * 10000) / 1000).toFixed(1);
      const r2 = (((1 - w) * 10000) / 1000).toFixed(1);
      potWiperVal.textContent = `${Math.round(w * 100)}% (${r1}kΩ / ${r2}kΩ)`;
    }

    if (part.type === 'switch') {
      const isOn = part.dims.poweredOn !== false;
      const st = document.getElementById('switchStatusText');
      const btnSw = document.getElementById('btnToggleMainSwitch');
      if (st) st.textContent = isOn ? 'Rocker State: ON (Closed)' : 'Rocker State: OFF (Open)';
      if (btnSw) {
        btnSw.textContent = isOn ? 'Flip OFF' : 'Flip ON';
        btnSw.classList.toggle('btn-sage', !isOn);
        btnSw.classList.toggle('btn-rose', isOn);
      }
    }

    if (part.type === 'tactswitch') {
      const latched = Boolean(part.dims.latched);
      const st = document.getElementById('tactStatusText');
      const btnLatch = document.getElementById('btnLatchTactSwitch');
      if (st) st.textContent = latched ? 'Button: LATCHED CLOSED' : 'Button: Normally Open';
      if (btnLatch) {
        btnLatch.textContent = latched ? 'Unlatch (Open)' : 'Latch Closed';
        btnLatch.classList.toggle('btn-sage', !latched);
        btnLatch.classList.toggle('btn-rose', latched);
      }
    }

    if (part.type === 'pi5_cooler') {
      const hasArmor = part.dims.includeArmorBase !== false;
      const btnArmor = document.getElementById('btnTogglePi5ArmorBase');
      if (btnArmor) {
        btnArmor.textContent = hasArmor ? 'Remove Armor Bottom Case' : 'Include Armor Bottom Case';
        btnArmor.classList.toggle('btn-sage', !hasArmor);
      }
      actions.syncPi5CoolerFanUi?.(part);
    }

    if (part.type === 'battery') {
      const isOpen = Boolean(part.dims.coverOpen);
      const btn = document.getElementById('btnToggleBatteryCover');
      btn.textContent = isOpen ? 'Put Rubber Port Cover On' : 'Remove Rubber Port Cover';
      btn.classList.toggle('btn-sage', !isOpen);

      const isOn = part.dims.poweredOn !== false;
      const pSt = document.getElementById('batteryPowerStatusText');
      const pBtn = document.getElementById('btnToggleBatteryPower');
      if (pSt) pSt.textContent = isOn ? 'USB Output: ON (5.05V)' : 'USB Output: OFF (0.0V)';
      if (pBtn) {
        pBtn.textContent = isOn ? 'Turn Output OFF' : 'Turn Output ON';
        pBtn.classList.toggle('btn-sage', !isOn);
        pBtn.classList.toggle('btn-rose', isOn);
      }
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
    document.getElementById('switchHelpers')?.classList.toggle('hidden', part.type !== 'switch');
    document.getElementById('tactSwitchHelpers')?.classList.toggle('hidden', part.type !== 'tactswitch');
    document.getElementById('potentiometerHelpers')?.classList.toggle('hidden', part.type !== 'potentiometer');

    document.getElementById('heatsinkHelpers').classList.toggle('hidden', part.type !== 'heatsink');
    document.getElementById('pi5CoolerHelpers')?.classList.toggle('hidden', part.type !== 'pi5_cooler');
    document.getElementById('batteryHelpers').classList.toggle('hidden', part.type !== 'battery');
    document.getElementById('aaHolderHelpers').classList.toggle('hidden', !isAaHolder);
    document.getElementById('circleHelpers').classList.toggle('hidden', part.type !== 'circle');
    document.getElementById('standoffHelpers').classList.toggle('hidden', part.type !== 'standoff');
    document.getElementById('acrylicHelpers').classList.toggle('hidden', part.type !== 'acrylic');
    document.getElementById('usbPlugHelpers').classList.toggle('hidden', !isUsbPlugPart);

    renderComputeGpioControls(part);
    renderPartPortsSummary(part);
    updateSimTelemetryUi();
  }

  document.getElementById('btnAlignCenterX')?.addEventListener('click', () => actions.alignSelectedParts?.('centerX'));
  document.getElementById('btnAlignCenterZ')?.addEventListener('click', () => actions.alignSelectedParts?.('centerZ'));
  document.getElementById('btnAlignBaseY')?.addEventListener('click', () => actions.alignSelectedParts?.('minY'));
  document.getElementById('btnMultiResetRot')?.addEventListener('click', () => actions.alignSelectedParts?.('resetRot'));
  document.getElementById('btnMultiDropFloor')?.addEventListener('click', () => actions.alignSelectedParts?.('dropFloor'));
  document.getElementById('btnMultiClearSel')?.addEventListener('click', () => actions.selectPart(null));
  document.getElementById('btnMultiDelete')?.addEventListener('click', () => actions.deleteSelectedPart());
  document.getElementById('btnMultiFocus')?.addEventListener('click', () => actions.focusCameraOnSelection?.());

  document.getElementById('btnPlugToBreadboard')?.addEventListener('click', () => {
    if (appState.selectedPart && !appState.selectedPart.isLocked) {
      actions.startBreadboardPlugMode(appState.selectedPart);
    }
  });

  document.getElementById('btnReplugBreadboard')?.addEventListener('click', () => {
    if (appState.selectedPart && !appState.selectedPart.isLocked) {
      actions.startBreadboardPlugMode(appState.selectedPart);
    }
  });

  document.getElementById('btnUnplugBreadboard')?.addEventListener('click', () => {
    if (appState.selectedPart && !appState.selectedPart.isLocked) {
      actions.unplugPartFromBreadboard(appState.selectedPart, 8, true);
    }
  });

  if (partPinLiftSlider) {
    partPinLiftSlider.addEventListener('input', (e) => {
      const part = appState.selectedPart;
      if (!part?.dims?.bbMount || part.isLocked) return;
      const val = Math.max(0, Math.min(MAX_BB_LIFT, parseFloat(e.target.value) || 0));
      actions.syncPluggedPartLift(part, val);
      updateInspectorValues();
      appState.cablesDirty = true;
    });
    partPinLiftSlider.addEventListener('change', () => recordHistory());
  }

  document.getElementById('btnRunBreadboardWire')?.addEventListener('click', () => {
    const wireType = document.getElementById('bbWireColorSelect').value || 'dupont_red';
    actions.startBreadboardWireMode(wireType);
  });

  document.querySelectorAll('[data-led-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'led' || part.isLocked) return;
      part.dims.color = btn.dataset.ledColor;
      part.rebuildVisual();
      part.setSelected(true);
      appState.simDirty = true;
      recordHistory();
    });
  });

  resistorOhmsSelect?.addEventListener('change', (e) => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'resistor' || part.isLocked) return;
    part.dims.ohms = e.target.value;
    part.name = `${e.target.value}Ω Resistor`;
    part.rebuildVisual();
    part.setSelected(true);
    appState.simDirty = true;
    updateInspectorValues();
    actions.renderPartsList();
    recordHistory();
  });

  partNameInput.addEventListener('input', (e) => {
    if (!appState.selectedPart || appState.selectedPart.isLocked) return;
    appState.selectedPart.name = e.target.value;
    const hwTitle = document.getElementById('hwPartTitle');
    if (hwTitle) hwTitle.textContent = e.target.value;
    if (appState.selectedPart.isCasePart) {
      const lbl = document.getElementById('outlinerCaseLabel');
      const cp = document.getElementById('casePanelTitle');
      if (lbl) lbl.textContent = e.target.value;
      if (cp) cp.textContent = e.target.value;
    }
    actions.renderPartsList();
    actions.renderCablesList();
    actions.syncPinnedBar?.();
  });
  partNameInput.addEventListener('change', () => recordHistory());

  partMountSelect.addEventListener('change', (e) => {
    const part = appState.selectedPart;
    if (!part || part.isLocked || part.dims.bbMount || part.isCasePart) return;
    const nextMount = e.target.value;
    if ((nextMount === 'base' || nextMount === 'lid') && !appState.cyberCase) return;
    part.mountTarget = nextMount;
    actions.getMountGroup(part.mountTarget).attach(part.group);
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    actions.renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
  });

  [posXInput, posYInput, posZInput].forEach((inp) => {
    inp.addEventListener('change', () => {
      const part = appState.selectedPart;
      if (!part || part.isLocked) return;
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

  [rotXInput, rotYInput, rotZInput].forEach((inp) => {
    inp?.addEventListener('change', () => {
      const part = appState.selectedPart;
      if (!part || part.isLocked || part.dims.bbMount) return;
      part.group.rotation.set(
        THREE.MathUtils.degToRad(parseFloat(rotXInput.value) || 0),
        THREE.MathUtils.degToRad(parseFloat(rotYInput.value) || 0),
        THREE.MathUtils.degToRad(parseFloat(rotZInput.value) || 0)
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
      if (!part || part.isLocked || part.isCasePart) return;
      part.dims.w = Math.max(2, parseFloat(dimPartW.value) || part.dims.w);
      part.dims.d = Math.max(2, parseFloat(dimPartD.value) || part.dims.d);
      part.dims.h = Math.max(1, parseFloat(dimPartH.value) || part.dims.h);
      part.rebuildVisual();
      part.setSelected(true, true);
      updateInspectorValues();
      actions.refreshPortVisuals();
      appState.cablesDirty = true;
      recordHistory();
    });
  });

  btnResetRotation?.addEventListener('click', resetSelectedRotation);

  document.getElementById('btnFocusPart')?.addEventListener('click', () => {
    actions.focusCameraOnSelection?.();
  });

  document.getElementById('btnInspToggleHide')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part) return;
    part.isHidden = !part.isHidden;
    part.visualGroup.visible = !part.isHidden;
    if (part.isHidden) {
      part.ports.forEach((pt) => {
        if (pt.mesh) pt.mesh.visible = false;
      });
      transformControls.detach();
    } else {
      actions.refreshPortVisuals?.();
      actions.selectPart(part);
    }
    actions.renderPartsList();
    updateInspectorValues();
    appState.renderDirty = true;
  });

  document.getElementById('btnInspToggleLock')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part) return;
    part.isLocked = !part.isLocked;
    actions.selectPart(part);
    appState.renderDirty = true;
  });

  document.getElementById('btnRailTranslate')?.addEventListener('click', () => actions.setGizmoMode('translate'));
  document.getElementById('btnRailRotate')?.addEventListener('click', () => actions.setGizmoMode('rotate'));

  gizmoSpaceSelect?.addEventListener('change', (e) => {
    transformControls.setSpace(e.target.value);
    syncTransformQuickBar();
  });

  gizmoSnapSelect?.addEventListener('change', (e) => applyGizmoSnap(e.target.value));

  window.addEventListener('keydown', (e) => {
    if (appState.currentView !== 'workbench') return;
    const activeEl = document.activeElement;
    const isTextInput =
      activeEl &&
      (activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        (activeEl.tagName === 'INPUT' && !['range', 'checkbox', 'button'].includes(activeEl.type)));
    if (isTextInput) return;
    if (e.key.toLowerCase() === 'x' && !e.ctrlKey && !e.metaKey) {
      queueMicrotask(syncTransformQuickBar);
    }
  });

  document.getElementById('btnDropFloor').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.isLocked || part.dims.bbMount) return;
    part.group.position.y = part.isCasePart ? 0 : actions.getFloorYForMount(part.mountTarget);
    if (isBreadboardPart(part)) {
      actions.syncPluggedPartsForBreadboard?.(part);
    }
    updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnCenterXZ').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.isLocked || part.dims.bbMount) return;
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
    actions.spawnPart(data.type, data);
  });

  document.getElementById('btnDeletePart').addEventListener('click', () => actions.deleteSelectedPart());

  syncTransformQuickBar();

  Object.assign(actions, {
    updateInspectorValues,
    updateSimTelemetryUi,
    syncTransformQuickBar,
    syncViewportHud,
    applyGizmoSnap,
    resetSelectedRotation,
    toggleGizmoSpace,
  });
}