// src/controllers/viewportInteraction.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory, undo, redo } from '../core/history.js';
import { matchesKeybind, getActiveKeybind, normalizeSingleKey } from '../core/settings.js';
import { CONNECTOR_LABELS, DUPONT_WIRE_COLORS, isPortCompatible } from '../cables/cableCatalog.js';
import { isBreadboardPart, isBreadboardPluggable } from './breadboardController.js';
import { isCasePartType } from '../parts/casePart.js';
import { createFlyNavigation } from './flyNavigation.js';
import { resetFriedParts } from '../core/circuitSim.js';

export function initViewportInteraction() {
  const {
    container,
    renderer,
    scene,
    camera,
    orbitControls,
    transformControls,
    cableManager,
    partsById,
    actions,
  } = appState;

  const portTooltip = document.getElementById('portTooltip');
  const viewportWrap = document.getElementById('viewport-wrap');
  const dropOverlay = document.getElementById('viewportDropOverlay');
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let leftDownPos = { x: 0, y: 0 };
  let rightDownPos = { x: 0, y: 0 };
  let activeMomentaryTact = null;

  const flyNav = createFlyNavigation();

  const pinHoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 1.05, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, depthTest: false })
  );
  pinHoverRing.visible = false;
  scene.add(pinHoverRing);

  // --- LIVE POWER & X-RAY FLOW UI BINDINGS ---
  function syncSimControlsUi() {
    const pwrOn = Boolean(appState.simPowerEnabled);
    const xrayOn = Boolean(appState.simXrayEnabled);

    const railPwr = document.getElementById('btnRailPowerSim');
    if (railPwr) railPwr.classList.toggle('btn-active', pwrOn);
    const lblPwr = document.getElementById('hudPowerSimLabel');
    if (lblPwr) lblPwr.textContent = pwrOn ? 'Power: ON' : 'Power: OFF';

    const railXray = document.getElementById('btnRailXrayFlow');
    if (railXray) {
      railXray.classList.toggle('btn-active', pwrOn && xrayOn);
      railXray.disabled = false;
    }
    const lblXray = document.getElementById('hudXrayFlowLabel');
    if (lblXray) lblXray.textContent = pwrOn && xrayOn ? 'X-Ray: ON' : 'X-Ray: OFF';

    const chkPwr = document.getElementById('chkSimPower');
    if (chkPwr) chkPwr.checked = pwrOn;

    const chkXray = document.getElementById('chkSimXray');
    if (chkXray) {
      chkXray.checked = xrayOn;
      chkXray.disabled = !pwrOn;
    }

    const flowSel = document.getElementById('simFlowModeSelect');
    if (flowSel) flowSel.value = appState.simFlowMode || 'conventional';

    const chkProt = document.getElementById('chkSimProtected');
    if (chkProt) chkProt.checked = Boolean(appState.simProtectedMode);
  }

  function setSimPowerEnabled(next) {
    appState.simPowerEnabled = Boolean(next);
    appState.simDirty = true;
    appState.renderDirty = true;
    cableManager.updateAll(partsById);
    syncSimControlsUi();
    actions.updateSimTelemetryUi?.();
    actions.syncPinnedBar?.();
    actions.scheduleSessionSave?.();
  }

  function setSimXrayEnabled(next) {
    const want = Boolean(next);
    if (want && !appState.simPowerEnabled) {
      appState.simPowerEnabled = true;
    }
    appState.simXrayEnabled = want;
    appState.simDirty = true;
    appState.renderDirty = true;
    cableManager.updateAll(partsById);
    syncSimControlsUi();
    actions.updateSimTelemetryUi?.();
    actions.syncPinnedBar?.();
    actions.scheduleSessionSave?.();
  }

  function setSimFlowMode(mode) {
    appState.simFlowMode = mode === 'electron' ? 'electron' : 'conventional';
    appState.simDirty = true;
    appState.renderDirty = true;
    syncSimControlsUi();
  }

  function setSimProtectedMode(next) {
    appState.simProtectedMode = Boolean(next);
    appState.simDirty = true;
    appState.renderDirty = true;
    syncSimControlsUi();
  }

  function resetAllFriedParts() {
    resetFriedParts();
    appState.simDirty = true;
    actions.updateSimTelemetryUi?.();
    actions.showNotification?.({
      id: 'sim-reset-fried',
      tone: 'sage',
      title: 'Damaged Parts Replaced',
      message: 'All fried components have been reset with fresh parts.',
      duration: 2800,
    });
  }

  function bindSimControlEl(id, eventName, handler) {
    const el = document.getElementById(id);
    if (!el || el.dataset.simBound) return;
    el.dataset.simBound = '1';
    el.addEventListener(eventName, handler);
  }

  bindSimControlEl('btnRailPowerSim', 'click', () => setSimPowerEnabled(!appState.simPowerEnabled));
  bindSimControlEl('btnRailXrayFlow', 'click', () => setSimXrayEnabled(!appState.simXrayEnabled));
  bindSimControlEl('chkSimPower', 'change', (e) => setSimPowerEnabled(e.target.checked));
  bindSimControlEl('chkSimXray', 'change', (e) => setSimXrayEnabled(e.target.checked));
  bindSimControlEl('simFlowModeSelect', 'change', (e) => setSimFlowMode(e.target.value));
  bindSimControlEl('chkSimProtected', 'change', (e) => setSimProtectedMode(e.target.checked));
  bindSimControlEl('btnResetFriedParts', 'click', () => resetAllFriedParts());

  syncSimControlsUi();

  function focusCameraOnSelection() {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();

    if (appState.selectedParts.length > 0) {
      appState.selectedParts.forEach((p) => {
        if (!p.isHidden) box.expandByObject(p.visualGroup);
      });
    } else if (appState.selectedPart) {
      box.setFromObject(appState.selectedPart.visualGroup);
    } else {
      appState.placedParts.forEach((p) => {
        if (!p.isHidden) box.expandByObject(p.visualGroup);
      });
    }

    if (box.isEmpty()) {
      camera.position.set(220, 210, 260);
      orbitControls.target.set(0, 50, 0);
      orbitControls.update();
      actions.scheduleSessionSave?.();
      return;
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(25, size.length() * 0.5);
    const fovRad = THREE.MathUtils.degToRad(camera.fov || 42);
    const dist = Math.max(85, Math.min(720, (radius / Math.sin(fovRad * 0.5)) * 1.15));

    const viewDir = camera.position.clone().sub(orbitControls.target);
    if (viewDir.lengthSq() < 0.01) {
      viewDir.set(0.65, 0.55, 0.78);
    }
    viewDir.normalize();

    orbitControls.target.copy(center);
    camera.position.copy(center).addScaledVector(viewDir, dist);
    camera.lookAt(center);
    orbitControls.update();
    actions.scheduleSessionSave?.();
  }

  document.getElementById('btnRailFocus')?.addEventListener('click', focusCameraOnSelection);

  orbitControls?.addEventListener('end', () => {
    if (appState.currentView === 'workbench') {
      actions.scheduleSessionSave?.(350);
    }
  });

  transformControls.addEventListener('dragging-changed', (e) => {
    orbitControls.enabled = appState.cameraMode === 'orbit' && !flyNav.isTempRmbFlyActive() && !e.value;
    if (e.value) {
      actions.beginMultiDrag?.();
    } else {
      actions.endMultiDrag?.();
      appState.draggingWaypointMesh = null;
      recordHistory();
      actions.scheduleSessionSave?.();
    }
  });

  transformControls.addEventListener('objectChange', () => {
    const attached = transformControls.object;
    if (attached && attached.userData.isCableFreeEnd) {
      cableManager.updateAll(partsById);
      actions.updateCableInspectorValues();
      actions.renderCablesList();
      appState.simDirty = true;
    } else if (attached && attached.userData.cableId !== undefined) {
      appState.draggingWaypointMesh = attached;
      cableManager.syncWaypointFromMesh(
        attached.userData.cableId,
        attached.userData.waypointIdx,
        partsById
      );
      cableManager.updateAll(partsById, appState.draggingWaypointMesh);
      actions.updateCableInspectorValues();
      actions.renderCablesList();
    } else if (appState.selectedPart?.dims?.bbMount) {
      actions.updatePluggedPartLiftFromWorldPos(appState.selectedPart);
      actions.updateInspectorValues();
      appState.cablesDirty = true;
    } else {
      if (appState.selectedPart && isBreadboardPart(appState.selectedPart)) {
        actions.syncPluggedPartsForBreadboard?.(appState.selectedPart);
      }
      actions.applyMultiDragDelta?.();
      actions.updateInspectorValues();
      appState.cablesDirty = true;
    }
  });

  function getAllPortMeshes() {
    return appState.placedParts.flatMap((p) =>
      isBreadboardPart(p) || p.isCasePart ? [] : p.ports.map((port) => port.mesh)
    );
  }

  function intersectPartsPrioritized(ray) {
    const nonCaseRoots = appState.placedParts
      .filter((p) => !p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (nonCaseRoots.length > 0) {
      const nonCaseHits = ray.intersectObjects(nonCaseRoots, true);
      if (nonCaseHits.length > 0) return nonCaseHits;
    }

    const caseRoots = appState.placedParts
      .filter((p) => p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (caseRoots.length > 0) {
      return ray.intersectObjects(caseRoots, true);
    }

    return [];
  }

  function updatePointerFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function formatPortRoleTag(portObj) {
    const meta = portObj?.pinMeta;
    if (!meta) return '';
    const sig = String(meta.signal || '').trim();
    const volt = meta.voltage;
    if (sig && volt !== undefined && volt !== null && !sig.includes(String(volt))) {
      return `${sig} (${volt}V)`;
    }
    if (sig) return sig;
    if (volt !== undefined && volt !== null) return `${volt}V`;
    return '';
  }

  function classifyWirePin(part, port) {
    const meta = port?.pinMeta || {};
    const sig = String(meta.signal || '').toUpperCase();
    const volt = Number(meta.voltage);
    const isGnd =
      sig === 'GND' ||
      ((part?.type === 'aa2_holder' || part?.type === 'aa4_holder') && port?.id === 'pwr_neg');
    const is5V = !isGnd && sig !== 'USB_POWER_DATA' && (sig === 'VCC_5V' || volt === 5);
    const is33V =
      !isGnd &&
      (sig === 'VCC_3V3' || volt === 3.3 || Number(meta.maxVoltage) === 3.3 || sig.startsWith('GPIO'));
    const isPower =
      !isGnd &&
      (is5V ||
        is33V ||
        sig.startsWith('VCC') ||
        sig.includes('PWR') ||
        ((part?.type === 'aa2_holder' || part?.type === 'aa4_holder') && port?.id === 'pwr_pos'));
    return { isGnd, is5V, is33V, isPower };
  }

  function getPreWireSafetyWarning(fromPartId, fromPortId, toPartId, toPortId) {
    const pA = partsById.get(fromPartId);
    const pB = partsById.get(toPartId);
    const portA = pA?.ports?.find((p) => p.id === fromPortId);
    const portB = pB?.ports?.find((p) => p.id === toPortId);
    if (!portA || !portB) return null;

    const a = classifyWirePin(pA, portA);
    const b = classifyWirePin(pB, portB);

    if ((a.isPower && b.isGnd) || (b.isPower && a.isGnd)) {
      return '⚠ Direct Power → GND short risk';
    }
    if ((a.is5V && b.is33V) || (b.is5V && a.is33V)) {
      return '⚠ 5V into 3.3V hazard';
    }
    return null;
  }

  function formatCableProbeTooltip(cable) {
    const sim = cable?._sim;
    const baseName = cable?.label || cable?.type?.toUpperCase() || 'Cable';
    if (!sim) return null;
    if (sim.strands && sim.strands.length > 1) {
      const active = sim.strands.filter((s) => s.energized || s.currentAmps > 0.0001);
      if (active.length === 0) return `${baseName} · 0.00 V · 0.0 mA`;
      const summary = active
        .slice(0, 2)
        .map((s) => `${s.label}: ${s.volts.toFixed(1)}V/${(s.currentAmps * 1000).toFixed(0)}mA/${s.watts.toFixed(2)}W`)
        .join(' | ');
      return `${baseName} · ${summary}`;
    }
    if (sim.fault) {
      return `${baseName} · OVERLOAD: ${sim.volts.toFixed(2)} V · ${sim.amps.toFixed(2)} A · ${sim.watts.toFixed(1)} W`;
    }
    if (sim.amps >= 0.00008) {
      return `${baseName} · ${sim.volts.toFixed(2)} V · ${(sim.amps * 1000).toFixed(1)} mA · ${sim.watts.toFixed(3)} W`;
    }
    if (sim.energized) {
      return `${baseName} · ${sim.volts.toFixed(2)} V · 0.0 mA (Open Potential)`;
    }
    return `${baseName} · 0.00 V · 0.0 mA`;
  }

  function formatPartProbeTooltip(part) {
    const sim = part?._sim;
    if (!part || part.isCasePart || !sim) return null;
    if (sim.fried) return `${part.name} · FRIED: ${sim.fryReason || 'Damaged'}`;
    if (sim.brownout) {
      return `${part.name} · Brownout ${sim.voltage.toFixed(2)} V · ${sim.currentMa.toFixed(1)} mA · ${sim.watts.toFixed(3)} W`;
    }
    if (sim.powered || sim.currentMa > 0.05) {
      return `${part.name} · ${sim.voltage.toFixed(2)} V · ${sim.currentMa.toFixed(1)} mA · ${sim.watts.toFixed(3)} W`;
    }
    return null;
  }

  viewportWrap.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('text/breadbox-part')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    dropOverlay.classList.remove('hidden');
  });

  viewportWrap.addEventListener('dragleave', (e) => {
    if (!viewportWrap.contains(e.relatedTarget)) {
      dropOverlay.classList.add('hidden');
    }
  });

  viewportWrap.addEventListener('drop', (e) => {
    dropOverlay.classList.add('hidden');
    const partType = e.dataTransfer.getData('text/breadbox-part');
    if (!partType) return;
    e.preventDefault();

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    const isDroppingCase = isCasePartType(partType);
    let dropPt = null;
    let hitPart = null;

    if (!isDroppingCase) {
      const hits = intersectPartsPrioritized(raycaster);
      if (hits.length > 0) {
        dropPt = hits[0].point.clone();
        hitPart = partsById.get(hits[0].object.userData.partId) || null;
      }
    }

    if (!dropPt) {
      const floorY = isDroppingCase
        ? 0
        : appState.cyberCase
          ? appState.cyberCase.getInnerFloorY()
          : 0;
      const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
      const pt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(floorPlane, pt)) {
        dropPt = pt;
      }
    }

    const spawned = dropPt ? actions.spawnPartAtWorldPoint(partType, dropPt) : actions.spawnPart(partType);

    if (hitPart && isBreadboardPart(hitPart) && isBreadboardPluggable(spawned)) {
      actions.startBreadboardPlugMode(spawned);
    }
    appState.simDirty = true;
    actions.scheduleSessionSave?.();
  });

  renderer.domElement.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button === 0) leftDownPos = { x: e.clientX, y: e.clientY };
      if (e.button === 2) rightDownPos = { x: e.clientX, y: e.clientY };

      flyNav.handlePointerDown(e);

      if (
        e.button === 0 &&
        appState.simPowerEnabled &&
        !appState.holeMode &&
        !appState.measureMode &&
        !appState.pendingCableDraft &&
        !appState.pendingPlugDraft &&
        !appState.bbPlugDraft
      ) {
        updatePointerFromEvent(e);
        raycaster.setFromCamera(pointer, camera);
        const partHits = intersectPartsPrioritized(raycaster);
        if (partHits.length > 0 && partHits[0].object?.userData?.isInteractiveTact) {
          const p = partsById.get(partHits[0].object.userData.partId);
          if (p && p.type === 'tactswitch') {
            activeMomentaryTact = p;
            p.dims.pressed = true;
            p.rebuildVisual();
            if (appState.selectedParts.includes(p)) p.setSelected(true, appState.selectedPart === p);
            appState.simDirty = true;
          }
        }
      }

      if (!appState.holeMode || e.button !== 0) return;

      updatePointerFromEvent(e);
      raycaster.setFromCamera(pointer, camera);
      actions.handleHolePointerDown(e, raycaster);
    },
    { capture: true }
  );

  window.addEventListener('pointermove', (e) => {
    if (appState.currentView !== 'workbench') return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '?' || (e.key === '/' && e.shiftKey))) {
      e.preventDefault();
      const shortcutsModal = document.getElementById('shortcutsModalOverlay');
      if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
        actions.closeShortcutsModal?.();
      } else {
        actions.openShortcutsModal?.();
      }
      return;
    }
    if (flyNav.handlePointerMove(e)) return;

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    if (actions.handleHolePointerMove(e, raycaster)) {
      pinHoverRing.visible = false;
      appState.renderDirty = true;
      return;
    }

    if (actions.handleMeasurePointerMove?.(raycaster)) {
      pinHoverRing.visible = false;
      portTooltip.classList.add('hidden');
      appState.renderDirty = true;
      return;
    }

    const wasRingVisible = pinHoverRing.visible;
    const portHits = !appState.bbPlugDraft ? raycaster.intersectObjects(getAllPortMeshes(), false) : [];
    if (portHits.length > 0) {
      const hitMesh = portHits[0].object;
      const { partId, portId, portLabel, portKind, noIdleSphere } = hitMesh.userData;
      const rect = container.getBoundingClientRect();
      if (noIdleSphere || wasRingVisible) appState.renderDirty = true;

      if (noIdleSphere) {
        const partObj = partsById.get(partId);
        const t = partObj?.getPortWorldTransform(portId);
        if (t) {
          pinHoverRing.position.copy(t.pos).addScaledVector(t.dir, 0.2);
          pinHoverRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t.dir);
          let ringHex = 0x38bdf8;
          if (appState.pendingCableDraft) {
            if (!isPortCompatible(portKind, appState.pendingCableDraft.toKind)) {
              ringHex = 0xef4444;
            } else if (
              getPreWireSafetyWarning(
                appState.pendingCableDraft.fromPartId,
                appState.pendingCableDraft.fromPortId,
                partId,
                portId
              )
            ) {
              ringHex = 0xf59e0b;
            }
          }
          pinHoverRing.material.color.setHex(ringHex);
          pinHoverRing.visible = true;
        }
      } else {
        pinHoverRing.visible = false;
      }

      portTooltip.classList.remove('is-warn', 'is-err');

      if (appState.pendingPlugDraft) {
        const isSelf = appState.pendingPlugDraft.partId === partId;
        const acceptKinds = appState.pendingPlugDraft.acceptKinds || ['usbc', 'usba'];
        const compat = !isSelf && acceptKinds.includes(portKind);
        const needNames = acceptKinds.map((k) => CONNECTOR_LABELS[k] || k).join(' / ');
        const gotName = CONNECTOR_LABELS[portKind] || portKind;
        portTooltip.textContent = isSelf
          ? `Source Part (Click a compatible ${needNames} port on another part)`
          : compat
            ? `Plug Directly Into ${portLabel} (${gotName} — No Wire)`
            : `Incompatible (needs ${needNames}, port is ${gotName})`;
        if (!isSelf && !compat) portTooltip.classList.add('is-err');
        renderer.domElement.style.cursor = compat ? 'pointer' : 'not-allowed';
      } else if (appState.pendingCableDraft) {
        const isSource =
          appState.pendingCableDraft.fromPartId === partId &&
          appState.pendingCableDraft.fromPortId === portId;
        const compat = !isSource && isPortCompatible(portKind, appState.pendingCableDraft.toKind);
        const needName = CONNECTOR_LABELS[appState.pendingCableDraft.toKind] || 'Connector';
        const gotName = CONNECTOR_LABELS[portKind] || 'Port';
        const wireWarn =
          compat &&
          getPreWireSafetyWarning(
            appState.pendingCableDraft.fromPartId,
            appState.pendingCableDraft.fromPortId,
            partId,
            portId
          );
        portTooltip.textContent = isSource
          ? 'Source Port (Click another port or empty space)'
          : compat
            ? wireWarn
              ? `${wireWarn} · ${portLabel}`
              : `Connect ${needName} → ${portLabel}`
            : `Incompatible (needs ${needName}, port is ${gotName})`;
        if (wireWarn) portTooltip.classList.add('is-warn');
        else if (!isSource && !compat) portTooltip.classList.add('is-err');
        renderer.domElement.style.cursor = compat ? 'pointer' : 'not-allowed';
      } else {
        const partObj = partsById.get(partId);
        const portMetaObj = partObj?.ports?.find((p) => p.id === portId);
        const roleTag = formatPortRoleTag(portMetaObj);
        const roleSuffix =
          roleTag && !portLabel.toUpperCase().includes(roleTag.toUpperCase()) ? ` · ${roleTag}` : '';
        const pSim = appState.simPowerEnabled && partObj?._sim?.powered ? ` · ${partObj._sim.voltage.toFixed(2)}V` : '';
        portTooltip.textContent = `${portLabel}${roleSuffix}${pSim} (Click to plug / wire)`;
        renderer.domElement.style.cursor = 'pointer';
      }

      portTooltip.style.left = `${e.clientX - rect.left}px`;
      portTooltip.style.top = `${e.clientY - rect.top}px`;
      portTooltip.classList.remove('hidden');
      return;
    }

    portTooltip.classList.remove('is-warn', 'is-err');

    if (wasRingVisible) appState.renderDirty = true;
    pinHoverRing.visible = false;

    if (actions.handleBreadboardPointerMove?.(e, raycaster)) {
      appState.renderDirty = true;
      return;
    }

    // Live Hover Multimeter Probe for Cables & Powered Components
    if (
      appState.simPowerEnabled &&
      !appState.pendingCableDraft &&
      !appState.pendingPlugDraft &&
      !appState.bbPlugDraft &&
      !appState.bbWireDraft &&
      !appState.popupSource &&
      !transformControls.dragging
    ) {
      const rect = container.getBoundingClientRect();
      const cableHits = raycaster.intersectObjects(cableManager.getAllTubeMeshes(), false);
      const partHits = intersectPartsPrioritized(raycaster);
      const bestCable = cableHits[0];
      const bestPart = partHits[0];

      if (bestCable && (!bestPart || bestCable.distance < bestPart.distance)) {
        const cObj = cableManager.cables.find((c) => c.id === bestCable.object.userData.cableId);
        const msg = formatCableProbeTooltip(cObj);
        if (msg) {
          portTooltip.textContent = msg;
          portTooltip.style.left = `${e.clientX - rect.left}px`;
          portTooltip.style.top = `${e.clientY - rect.top}px`;
          portTooltip.classList.remove('hidden');
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
      } else if (bestPart) {
        const found = partsById.get(bestPart.object.userData.partId);
        if (
          bestPart.object.userData?.isInteractiveSwitch ||
          bestPart.object.userData?.isInteractiveTact ||
          bestPart.object.userData?.isInteractivePowerBank
        ) {
          const simText = formatPartProbeTooltip(found);
          portTooltip.textContent = simText
            ? `${simText} (Click to toggle)`
            : `${found.name} (Click to toggle)`;
          portTooltip.style.left = `${e.clientX - rect.left}px`;
          portTooltip.style.top = `${e.clientY - rect.top}px`;
          portTooltip.classList.remove('hidden');
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        const msg = formatPartProbeTooltip(found);
        if (msg) {
          portTooltip.textContent = msg;
          portTooltip.style.left = `${e.clientX - rect.left}px`;
          portTooltip.style.top = `${e.clientY - rect.top}px`;
          portTooltip.classList.remove('hidden');
          renderer.domElement.style.cursor = 'default';
          return;
        }
      }
    }

    portTooltip.classList.add('hidden');
    renderer.domElement.style.cursor =
      appState.pendingCableDraft || appState.pendingPlugDraft || appState.bbPlugDraft || appState.bbWireDraft
        ? 'crosshair'
        : 'default';
  });

  window.addEventListener(
    'pointerup',
    (e) => {
      if (activeMomentaryTact) {
        const p = activeMomentaryTact;
        activeMomentaryTact = null;
        p.dims.pressed = false;
        p.rebuildVisual();
        if (appState.selectedParts.includes(p)) p.setSelected(true, appState.selectedPart === p);
        appState.simDirty = true;
      }

      if (flyNav.handlePointerUp(e)) {
        actions.scheduleSessionSave?.(350);
        return;
      }
      actions.handleHolePointerUp(e);
    },
    { capture: true }
  );

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (appState.currentView !== 'workbench') return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '?' || (e.key === '/' && e.shiftKey))) {
      e.preventDefault();
      const shortcutsModal = document.getElementById('shortcutsModalOverlay');
      if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
        actions.closeShortcutsModal?.();
      } else {
        actions.openShortcutsModal?.();
      }
      return;
    }

    if (e.button === 2) {
      const distR = Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y);
      if (distR > 5 || flyNav.wasFlyDragged() || appState.holeMode || transformControls.dragging) return;

      if (appState.measureMode) {
        actions.setMeasureMode?.(false);
        return;
      }

      updatePointerFromEvent(e);
      raycaster.setFromCamera(pointer, camera);

      const portHits = raycaster.intersectObjects(getAllPortMeshes(), false);
      if (portHits.length > 0) {
        actions.showPortContextMenu(portHits[0].object.userData, e.clientX, e.clientY);
        return;
      }

      const wpHits = raycaster.intersectObjects(cableManager.getSelectedWaypointMeshes(), false);
      if (wpHits.length > 0) {
        const { cableId, waypointIdx } = wpHits[0].object.userData;
        actions.showCableContextMenu(cableId, waypointIdx, false, e.clientX, e.clientY);
        return;
      }

      const freeEndHits = raycaster.intersectObjects(cableManager.getAllFreeEndMeshes(), false);
      if (freeEndHits.length > 0) {
        actions.showCableContextMenu(freeEndHits[0].object.userData.cableId, 0, true, e.clientX, e.clientY);
        return;
      }

      const partHits = intersectPartsPrioritized(raycaster);
      const cableHits = raycaster.intersectObjects(cableManager.getAllTubeMeshes(), false);

      const bestPart = partHits[0];
      const bestCable = cableHits[0];

      if (bestCable && (!bestPart || bestCable.distance < bestPart.distance)) {
        actions.showCableContextMenu(bestCable.object.userData.cableId, 0, false, e.clientX, e.clientY);
      } else if (bestPart) {
        const found = partsById.get(bestPart.object.userData.partId);
        if (found) actions.showPartContextMenu(found, e.clientX, e.clientY);
        else actions.showViewportContextMenu(e.clientX, e.clientY);
      } else {
        actions.showViewportContextMenu(e.clientX, e.clientY);
      }
      return;
    }

    if (appState.holeMode || e.button !== 0) return;
    const dist = Math.hypot(e.clientX - leftDownPos.x, e.clientY - leftDownPos.y);
    if (dist > 5 || transformControls.dragging) return;

    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    if (appState.measureMode) {
      actions.handleMeasurePointerClick?.(raycaster);
      return;
    }

    const portHits = !appState.bbPlugDraft ? raycaster.intersectObjects(getAllPortMeshes(), false) : [];

    if (appState.pendingPlugDraft) {
      if (portHits.length > 0) {
        const { partId, portId, portKind } = portHits[0].object.userData;
        const acceptKinds = appState.pendingPlugDraft.acceptKinds || ['usbc', 'usba'];
        if (partId !== appState.pendingPlugDraft.partId && acceptKinds.includes(portKind)) {
          const sourcePart = partsById.get(appState.pendingPlugDraft.partId);
          const targetPart = partsById.get(partId);
          appState.pendingPlugDraft = null;
          document.getElementById('cablePickBanner').classList.add('hidden');
          renderer.domElement.style.cursor = 'default';
          if (sourcePart && targetPart) {
            actions.plugPartIntoTargetPort(sourcePart, targetPart, portId, portKind);
            actions.selectPart(sourcePart);
          }
        }
      } else {
        actions.cancelPlugPick();
      }
      return;
    }

    if (appState.pendingCableDraft) {
      if (portHits.length > 0) {
        const { partId, portId, portKind } = portHits[0].object.userData;
        actions.completeCableToPort(partId, portId, portKind);
        appState.simDirty = true;
        return;
      }
      if (actions.handleBreadboardPointerUp?.(e, raycaster)) {
        appState.simDirty = true;
        return;
      }
      actions.completeCableToAir(raycaster);
      appState.simDirty = true;
      return;
    }

    if (appState.popupSource && portHits.length === 0) {
      actions.closePortPopup();
      return;
    }

    if (portHits.length > 0) {
      const { partId, portId, portLabel, portKind } = portHits[0].object.userData;
      actions.openPortPopup(partId, portId, portLabel, portKind, e.clientX, e.clientY);
      return;
    }

    if (actions.handleBreadboardPointerUp?.(e, raycaster)) {
      appState.simDirty = true;
      return;
    }

    const wpHits = raycaster.intersectObjects(cableManager.getSelectedWaypointMeshes(), false);
    if (wpHits.length > 0) {
      const { cableId, waypointIdx } = wpHits[0].object.userData;
      actions.selectCable(cableId, waypointIdx, 'waypoint');
      return;
    }

    const freeEndHits = raycaster.intersectObjects(cableManager.getAllFreeEndMeshes(), false);
    if (freeEndHits.length > 0) {
      const { cableId } = freeEndHits[0].object.userData;
      actions.selectCable(cableId, 0, 'freeEnd');
      return;
    }

    const partHits = intersectPartsPrioritized(raycaster);
    const cableHits = raycaster.intersectObjects(cableManager.getAllTubeMeshes(), false);

    const bestPart = partHits[0];
    const bestCable = cableHits[0];

    if (bestCable && (!bestPart || bestCable.distance < bestPart.distance)) {
      actions.selectCable(bestCable.object.userData.cableId, 0, 'waypoint');
    } else if (bestPart) {
      const found = partsById.get(bestPart.object.userData.partId);
      if (found) {
        // Tactile switch was already pressed on pointerdown (momentary click); don't auto-latch unless user clicks Latch or toggles rocker/battery
        if (!bestPart.object.userData?.isInteractiveTact) {
          actions.togglePartInteractive3D?.(found, bestPart.object);
        }
        actions.selectPart(found, { additive: e.shiftKey });
      }
    } else if (!e.shiftKey) {
      actions.selectPart(null);
      actions.selectCable(null);
    }
  });

  document.getElementById('btnCancelCablePick').addEventListener('click', () => {
    actions.cancelBreadboardPlugMode?.({ restore: true });
    actions.cancelBreadboardWireMode?.();
  });

  window.addEventListener('blur', () => {
    if (activeMomentaryTact) {
      activeMomentaryTact.dims.pressed = false;
      activeMomentaryTact.rebuildVisual();
      activeMomentaryTact = null;
      appState.simDirty = true;
    }
    flyNav.handleBlur();
  });
  window.addEventListener('keyup', (e) => {
    flyNav.handleKeyUp(normalizeSingleKey(e.key));
    if (appState.currentView === 'workbench' && appState.cameraMode === 'fly') {
      actions.scheduleSessionSave?.(450);
    }
  });

  window.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    const isTextInput =
      activeEl &&
      (activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        (activeEl.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'color'].includes(activeEl.type)));
    if (isTextInput) return;

    if (matchesKeybind(e, 'openSettings')) {
      e.preventDefault();
      actions.setAppView?.('settings');
      return;
    }

    const k = e.key.toLowerCase();

    if (matchesKeybind(e, 'saveProject')) {
      e.preventDefault();
      if (appState.currentView === 'workbench') actions.saveCurrentProjectToFolder();
      return;
    }
    if (matchesKeybind(e, 'copyPart')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        actions.copySelectedPart();
      }
      return;
    }
    if (matchesKeybind(e, 'pastePart')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        actions.pasteCopiedPart();
      }
      return;
    }
    if (matchesKeybind(e, 'undo')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        undo();
        appState.simDirty = true;
      }
      return;
    }
    if (matchesKeybind(e, 'redo') || ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'z')) {
      if (appState.currentView === 'workbench') {
        e.preventDefault();
        redo();
        appState.simDirty = true;
      }
      return;
    }

    if (k === 'escape') {
      actions.hideContextMenu?.();
      const shortcutsModal = document.getElementById('shortcutsModalOverlay');
      const caseModal = document.getElementById('caseModalOverlay');
      if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
        actions.closeShortcutsModal?.();
      } else if (caseModal && !caseModal.classList.contains('hidden')) {
        actions.closeCaseModal();
      } else if (appState.bbPlugDraft) {
        actions.cancelBreadboardPlugMode({ restore: true });
      } else if (appState.bbWireDraft) {
        actions.cancelBreadboardWireMode();
      } else if (appState.holeDrag) {
        actions.cancelHoleDrag();
      } else if (appState.holeMode) {
        actions.setHoleMode(false);
      } else if (appState.measureMode) {
        actions.setMeasureMode?.(false);
      } else if (appState.popupSource) {
        actions.closePortPopup();
      } else if (appState.pendingPlugDraft) {
        actions.cancelPlugPick();
      } else if (appState.pendingCableDraft) {
        actions.cancelCablePick();
      } else if (appState.cameraMode === 'fly') {
        flyNav.setCameraMode('orbit');
      } else {
        actions.selectPart(null);
        actions.selectCable(null);
      }
      return;
    }

    if (appState.currentView !== 'workbench') return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '?' || (e.key === '/' && e.shiftKey))) {
      e.preventDefault();
      const shortcutsModal = document.getElementById('shortcutsModalOverlay');
      if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
        actions.closeShortcutsModal?.();
      } else {
        actions.openShortcutsModal?.();
      }
      return;
    }

    if (flyNav.handleKeyDown(k, e)) return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey && ['1', '2', '3', '4', '5', '6'].includes(k)) {
      const idx = Number(k) - 1;
      if (DUPONT_WIRE_COLORS[idx]) {
        actions.setActiveWireColor?.(DUPONT_WIRE_COLORS[idx].key);
        return;
      }
    }

    if (matchesKeybind(e, 'rotateBbDraft') && appState.bbPlugDraft) {
      e.preventDefault();
      actions.rotateBreadboardDraft();
      return;
    }
    if (matchesKeybind(e, 'toggleHoleMode')) {
      e.preventDefault();
      actions.setHoleMode(!appState.holeMode);
      return;
    }
    if (matchesKeybind(e, 'toggleMeasure')) {
      e.preventDefault();
      actions.setMeasureMode?.(!appState.measureMode);
      return;
    }
    if (matchesKeybind(e, 'focusSelection')) {
      e.preventDefault();
      focusCameraOnSelection();
      return;
    }
    if (matchesKeybind(e, 'gizmoMove')) {
      e.preventDefault();
      actions.setGizmoMode('translate');
      actions.scheduleSessionSave?.();
      return;
    }
    if (matchesKeybind(e, 'gizmoRotate')) {
      e.preventDefault();
      actions.setGizmoMode('rotate');
      actions.scheduleSessionSave?.();
      return;
    }
    if (matchesKeybind(e, 'gizmoSpace')) {
      e.preventDefault();
      const sel = document.getElementById('gizmoSpaceSelect');
      const next = sel.value === 'local' ? 'world' : 'local';
      sel.value = next;
      transformControls.setSpace(next);
      actions.scheduleSessionSave?.();
      return;
    }
    if (
      matchesKeybind(e, 'deleteSelection') ||
      (getActiveKeybind('deleteSelection') === 'delete' && !e.ctrlKey && !e.metaKey && !e.altKey && k === 'backspace')
    ) {
      if (appState.selectedPart || appState.selectedParts.length > 0) {
        actions.deleteSelectedPart();
        appState.simDirty = true;
      } else if (cableManager.selectedCableId) {
        cableManager.removeCable(cableManager.selectedCableId);
        actions.selectCable(null);
        actions.renderCablesList();
        appState.simDirty = true;
        recordHistory();
      }
    }
  });

  Object.assign(actions, {
    setCameraMode: flyNav.setCameraMode,
    setFlySpeed: flyNav.setFlySpeed,
    updateCameraFly: flyNav.updateCameraFly,
    focusCameraOnSelection,
    setSimPowerEnabled,
    setSimXrayEnabled,
    setSimFlowMode,
    setSimProtectedMode,
    resetAllFriedParts,
    syncSimControlsUi,
  });
}