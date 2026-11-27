import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import {
  CONNECTOR_LABELS,
  getCableOptionsForPortKind,
  getPlugFreeEndQuaternion,
  isPortCompatible,
} from '../cables/cableCatalog.js';

function isAntennaPart(part) {
  return Boolean(part && part.type && part.type.startsWith('antenna24g'));
}

export function initCablePickController() {
  const { container, renderer, scene, camera, transformControls, actions } = appState;

  const portCablePopup = document.getElementById('portCablePopup');
  const portCablePopupTitle = document.getElementById('portCablePopupTitle');
  const portCablePopupBadge = document.getElementById('portCablePopupBadge');
  const portCablePopupList = document.getElementById('portCablePopupList');
  const cablePickBanner = document.getElementById('cablePickBanner');
  const cablePickBannerText = document.getElementById('cablePickBannerText');
  const btnBannerSkipWire = document.getElementById('btnBannerSkipWire');

  function refreshPortVisuals() {
    if (appState.pendingPlugDraft) {
      const srcPort = appState.pendingPlugDraft.sourcePortId || 'usb_plug';
      const activeKey = `${appState.pendingPlugDraft.partId}::${srcPort}`;
      appState.placedParts.forEach((p) =>
        p.setPortsHighlightMode('pickDest', {
          activePortKey: activeKey,
          requiredKind: appState.pendingPlugDraft.targetKind,
        })
      );
    } else if (appState.pendingCableDraft) {
      const activeKey = `${appState.pendingCableDraft.fromPartId}::${appState.pendingCableDraft.fromPortId}`;
      appState.placedParts.forEach((p) =>
        p.setPortsHighlightMode('pickDest', {
          activePortKey: activeKey,
          requiredKind: appState.pendingCableDraft.toKind,
        })
      );
    } else if (appState.popupSource) {
      const activeKey = `${appState.popupSource.partId}::${appState.popupSource.portId}`;
      appState.placedParts.forEach((p) => p.setPortsHighlightMode('idle', { activePortKey: activeKey }));
    } else {
      appState.placedParts.forEach((p) => p.setPortsHighlightMode('idle'));
    }
  }

  function closePortPopup() {
    appState.popupSource = null;
    portCablePopup.classList.add('hidden');
    refreshPortVisuals();
  }

  function clearBannerButtons() {
    if (btnBannerSkipWire) btnBannerSkipWire.classList.add('hidden');
    actions.updateBannerExtras?.({});
  }

  function cancelCablePick() {
    if (!appState.pendingCableDraft) return;
    appState.pendingCableDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    refreshPortVisuals();

    if (appState.selectedPart && !appState.holeMode && !appState.pendingPlugDraft && !appState.selectedPart.dims.bbMount) {
      transformControls.attach(appState.selectedPart.group);
    } else if (appState.cableManager.selectedCableId && !appState.holeMode && !appState.pendingPlugDraft) {
      actions.selectCable(
        appState.cableManager.selectedCableId,
        appState.cableManager.selectedWaypointIdx,
        appState.cableGizmoTarget
      );
    }
  }

  function cancelPlugPick() {
    if (!appState.pendingPlugDraft) return;
    appState.pendingPlugDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    refreshPortVisuals();

    if (appState.selectedPart && !appState.holeMode && !appState.pendingCableDraft && !appState.selectedPart.dims.bbMount) {
      transformControls.attach(appState.selectedPart.group);
    }
  }

  function startPlugPick3D(targetKind, partOverride = null) {
    const part = partOverride || appState.selectedPart;
    if (!part) return;

    let sourcePortId = null;
    let acceptKinds = null;
    let promptText = '';

    if (part.type === 'dongle' || part.type === 'alfa') {
      sourcePortId = 'usb_plug';
      acceptKinds = ['usbc', 'usba'];
      const kindLabel = targetKind === 'usbc' ? 'USB-C' : 'USB-A';
      promptText = `Plug ${part.name} directly (no wire): Click any green ${kindLabel} port (or any USB-A/USB-C port)`;
    } else if (isAntennaPart(part)) {
      sourcePortId = 'sma_base';
      acceptKinds = ['sma'];
      promptText = `Screw ${part.name} onto SMA port (no wire): Click any green SMA port`;
    } else if (part.type === 'nrf24') {
      sourcePortId = 'nrf_header_2x4';
      acceptKinds = ['header_2x4'];
      promptText = `Seat ${part.name} into nRF24 Socket: Click the green 2×4 Socket port on the breakout board`;
    } else {
      return;
    }

    closePortPopup();
    cancelCablePick();
    if (appState.holeMode) actions.setHoleMode(false);
    transformControls.detach();

    appState.pendingPlugDraft = {
      partId: part.id,
      sourcePortId,
      targetKind: targetKind || acceptKinds[0],
      acceptKinds,
    };

    clearBannerButtons();
    cablePickBannerText.textContent = promptText;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    refreshPortVisuals();
  }

  function plugPartIntoTargetPort(part, targetPart, targetPortId, targetPortKind = null) {
    if (!part || !targetPart || part.id === targetPart.id) return false;
    scene.updateMatrixWorld(true);
    const t = targetPart.getPortWorldTransform(targetPortId);
    if (!t) return false;

    const portObj = targetPart.ports.find((pt) => pt.id === targetPortId);
    const kind = targetPortKind || portObj?.mesh?.userData?.portKind || 'usba';

    if (part.mountTarget !== targetPart.mountTarget) {
      part.mountTarget = targetPart.mountTarget;
      actions.getMountGroup(targetPart.mountTarget).attach(part.group);
    }

    // 1. Direct Antenna -> SMA Port Snapping
    if (isAntennaPart(part) && kind === 'sma') {
      const oldSmaCables = appState.cableManager.cables
        .filter(
          (c) =>
            (c.fromPartId === part.id && c.fromPortId === 'sma_base') ||
            (c.toPartId === part.id && c.toPortId === 'sma_base')
        )
        .map((c) => c.id);
      oldSmaCables.forEach((cid) => appState.cableManager.removeCable(cid));
      if (oldSmaCables.length > 0) actions.renderCablesList();

      const smaPort = part.ports.find((p) => p.id === 'sma_base');
      const localPos = smaPort ? smaPort.localPos.clone() : new THREE.Vector3(-13.2, 4.8, 0);
      const localDir = smaPort ? smaPort.localDir.clone() : new THREE.Vector3(-1, 0, 0);

      let xAxis;
      let yAxis;
      let zAxis;

      if (localDir.y < -0.5) {
        // Straight / Stubby vertical mast: align +Y outward along target SMA axis
        yAxis = t.dir.clone().normalize();
        zAxis = (t.up ? t.up.clone() : new THREE.Vector3(0, 1, 0)).normalize();
        zAxis.addScaledVector(yAxis, -zAxis.dot(yAxis));
        if (zAxis.lengthSq() < 1e-4) {
          zAxis = Math.abs(yAxis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
          zAxis.addScaledVector(yAxis, -zAxis.dot(yAxis));
        }
        zAxis.normalize();
        xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
      } else {
        // Articulated / Paddle / High-gain: SMA base faces -X, so +X points outward from SMA port
        xAxis = t.dir.clone().normalize();
        yAxis = (t.up ? t.up.clone() : new THREE.Vector3(0, 1, 0)).normalize();
        yAxis.addScaledVector(xAxis, -yAxis.dot(xAxis));
        if (yAxis.lengthSq() < 1e-4) {
          yAxis = Math.abs(xAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
          yAxis.addScaledVector(xAxis, -yAxis.dot(xAxis));
        }
        yAxis.normalize();
        zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
      }

      const worldQuat = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
      );
      part.group.parent.updateWorldMatrix(true, false);
      const parentWorldQuat = new THREE.Quaternion();
      part.group.parent.getWorldQuaternion(parentWorldQuat);
      part.group.quaternion.copy(parentWorldQuat.invert().multiply(worldQuat));

      const seatDepth = 3.0;
      const offsetWorld = xAxis
        .clone()
        .multiplyScalar(localPos.x)
        .addScaledVector(yAxis, localPos.y)
        .addScaledVector(zAxis, localPos.z);

      const worldTargetPos = t.pos
        .clone()
        .addScaledVector(t.dir.clone().normalize(), -seatDepth)
        .sub(offsetWorld);

      part.group.parent.worldToLocal(worldTargetPos);
      part.group.position.copy(worldTargetPos);

      refreshPortVisuals();
      actions.updateInspectorValues();
      actions.renderPartsList();
      appState.cablesDirty = true;
      recordHistory();
      return true;
    }

    // 2. Direct nRF24L01+ <-> nRF24 Socket Breakout Snapping
    if (part.type === 'nrf24' && kind === 'header_2x4') {
      const oldHdrCables = appState.cableManager.cables
        .filter(
          (c) =>
            (c.fromPartId === part.id && c.fromPortId === 'nrf_header_2x4') ||
            (c.toPartId === part.id && c.toPortId === 'nrf_header_2x4')
        )
        .map((c) => c.id);
      oldHdrCables.forEach((cid) => appState.cableManager.removeCable(cid));
      if (oldHdrCables.length > 0) actions.renderCablesList();

      const localPos = new THREE.Vector3(-41.0 / 2 + 2.2 + 0.5 * 2.54, 3.7, 0);

      // Seat upright (+Y aligned with target socket +Y), rotated 180 deg around Y so SMA overhangs -X cleanly
      const yAxis = t.dir.clone().normalize();
      let targetX = new THREE.Vector3(1, 0, 0);
      targetPart.group.updateWorldMatrix(true, false);
      const tQuat = new THREE.Quaternion();
      targetPart.group.getWorldQuaternion(tQuat);
      targetX.applyQuaternion(tQuat).negate();
      targetX.addScaledVector(yAxis, -targetX.dot(yAxis));
      if (targetX.lengthSq() < 1e-4) targetX.set(-1, 0, 0);
      targetX.normalize();
      const zAxis = new THREE.Vector3().crossVectors(targetX, yAxis).normalize();

      const worldQuat = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(targetX, yAxis, zAxis)
      );
      part.group.parent.updateWorldMatrix(true, false);
      const parentWorldQuat = new THREE.Quaternion();
      part.group.parent.getWorldQuaternion(parentWorldQuat);
      part.group.quaternion.copy(parentWorldQuat.invert().multiply(worldQuat));

      const seatDepth = 0.0;
      const offsetWorld = targetX
        .clone()
        .multiplyScalar(localPos.x)
        .addScaledVector(yAxis, localPos.y)
        .addScaledVector(zAxis, localPos.z);

      const worldTargetPos = t.pos
        .clone()
        .addScaledVector(yAxis, -seatDepth)
        .sub(offsetWorld);

      part.group.parent.worldToLocal(worldTargetPos);
      part.group.position.copy(worldTargetPos);

      refreshPortVisuals();
      actions.updateInspectorValues();
      actions.renderPartsList();
      appState.cablesDirty = true;
      recordHistory();
      return true;
    }

    // 3. Direct USB Dongle / ALFA Snapping
    if (part.type === 'dongle') {
      const oldPlugCables = appState.cableManager.cables
        .filter(
          (c) =>
            (c.fromPartId === part.id && c.fromPortId === 'usb_plug') ||
            (c.toPartId === part.id && c.toPortId === 'usb_plug')
        )
        .map((c) => c.id);
      oldPlugCables.forEach((cid) => appState.cableManager.removeCable(cid));
      if (oldPlugCables.length > 0) actions.renderCablesList();
    }

    if (part.type === 'dongle' && (kind === 'usbc' || kind === 'usba')) {
      if (part.dims.connector !== kind) {
        part.dims.connector = kind;
        part.rebuildVisual();
        if (appState.selectedPart === part) part.setSelected(true);
      }
    }

    const xAxis = t.dir.clone().normalize();
    let yAxis = (t.up ? t.up.clone() : new THREE.Vector3(0, 1, 0)).normalize();
    yAxis.addScaledVector(xAxis, -yAxis.dot(xAxis));
    if (yAxis.lengthSq() < 1e-4) {
      yAxis = Math.abs(xAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      yAxis.addScaledVector(xAxis, -yAxis.dot(xAxis));
    }
    yAxis.normalize();
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();

    const worldQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
    );
    part.group.parent.updateWorldMatrix(true, false);
    const parentWorldQuat = new THREE.Quaternion();
    part.group.parent.getWorldQuaternion(parentWorldQuat);
    part.group.quaternion.copy(parentWorldQuat.invert().multiply(worldQuat));

    let plugOverlap = -8;
    if (part.type === 'dongle') {
      const seatDepth = kind === 'usbc' ? 6.2 : 9.0;
      plugOverlap = part.dims.w / 2 - seatDepth;
    }

    const worldTargetPos = t.pos
      .clone()
      .addScaledVector(xAxis, plugOverlap)
      .addScaledVector(yAxis, -part.dims.h / 2);

    part.group.parent.worldToLocal(worldTargetPos);
    part.group.position.copy(worldTargetPos);

    refreshPortVisuals();
    actions.updateInspectorValues();
    actions.renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
    return true;
  }

  function advanceHarnessQueue(queue) {
    if (!queue || queue.length === 0) {
      appState.pendingCableDraft = null;
      cablePickBanner.classList.add('hidden');
      clearBannerButtons();
      renderer.domElement.style.cursor = 'default';
      refreshPortVisuals();
      return;
    }

    const next = queue[0];
    const remaining = queue.slice(1);
    const branchNum = 4 - remaining.length;

    appState.pendingCableDraft = {
      mode: 'attachFreeEnd',
      cableId: next.id,
      fromPartId: next.fromPartId,
      fromPortId: next.fromPortId,
      toKind: 'dupont',
      harnessQueue: remaining,
      label: next.branchLabel || `Wire ${branchNum}`,
    };

    clearBannerButtons();
    if (btnBannerSkipWire) btnBannerSkipWire.classList.remove('hidden');
    cablePickBannerText.textContent = `4-Pin Breakout (${branchNum}/4 · ${next.branchLabel}): Click ANY ESP32 pin, Pi pin, or Breadboard hole`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    refreshPortVisuals();
  }

  function startCablePickDest(cableOption) {
    if (!appState.popupSource) return;
    const src = { ...appState.popupSource };
    closePortPopup();
    actions.selectPart(null);
    actions.selectCable(null);
    transformControls.detach();

    if (cableOption.isSplitter4) {
      scene.updateMatrixWorld(true);
      const branches = appState.cableManager.addHarness4({
        fromPartId: src.partId,
        fromPortId: src.portId,
        type: cableOption.key,
        partsById: appState.partsById,
      });
      appState.cableManager.updateAll(appState.partsById);
      actions.renderCablesList();
      recordHistory();
      advanceHarnessQueue(branches);
      return;
    }

    const destLabel = CONNECTOR_LABELS[cableOption.toKind] || 'Connector';
    appState.pendingCableDraft = {
      mode: 'new',
      fromPartId: src.partId,
      fromPortId: src.portId,
      cableType: cableOption.key,
      toKind: cableOption.toKind,
      label: cableOption.label,
    };

    clearBannerButtons();
    actions.updateBannerExtras?.({ showWireColors: cableOption.toKind === 'dupont' });
    cablePickBannerText.textContent = `${cableOption.label}: Click a green ${destLabel} port to plug in, or click empty space for a floating ${destLabel} end`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    refreshPortVisuals();
  }

  function addDirectOptionBtn(label, dotColor, onClick) {
    const btn = document.createElement('button');
    btn.className = 'port-popup-opt';
    btn.style.borderColor = '#22c55e';
    btn.style.background = 'rgba(34, 197, 94, 0.14)';
    btn.innerHTML = `<span class="port-popup-dot" style="background:${dotColor};"></span><span>${label}</span>`;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      onClick();
    });
    portCablePopupList.appendChild(btn);
  }

  function openPortPopup(partId, portId, portLabel, portKind, clientX, clientY) {
    cancelCablePick();
    cancelPlugPick();
    appState.popupSource = { partId, portId, portLabel, portKind };
    refreshPortVisuals();

    const shortTitle = portLabel.includes(':') ? portLabel.split(':').slice(1).join(':').trim() : portLabel;
    portCablePopupTitle.textContent = shortTitle;
    portCablePopupBadge.textContent = CONNECTOR_LABELS[portKind] || 'Port';
    portCablePopupList.innerHTML = '';

    const clickedPart = appState.partsById.get(partId);
    const isDonglePlugPort =
      clickedPart && (clickedPart.type === 'dongle' || clickedPart.type === 'alfa') && portId === 'usb_plug';
    const isAntennaBasePort = isAntennaPart(clickedPart) && portId === 'sma_base';
    const isNrf24HeaderPort = clickedPart && clickedPart.type === 'nrf24' && portId === 'nrf_header_2x4';

    let addedDirectOptions = false;

    if (isDonglePlugPort) {
      addDirectOptionBtn('Plug Into USB-C Port (No Wire)', '#38bdf8', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('usbc', clickedPart);
      });
      addDirectOptionBtn('Plug Into USB-A Port (No Wire)', '#3b82f6', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('usba', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'usbc' || portKind === 'usba') {
      const pluggables = appState.placedParts.filter(
        (p) => p.id !== partId && (p.type === 'dongle' || p.type === 'alfa')
      );
      pluggables.forEach((dp) => {
        addDirectOptionBtn(`Plug "${dp.name}" Here (No Wire)`, '#22c55e', () => {
          closePortPopup();
          plugPartIntoTargetPort(dp, clickedPart, portId, portKind);
          actions.selectPart(dp);
        });
        addedDirectOptions = true;
      });
    } else if (isAntennaBasePort) {
      addDirectOptionBtn('Screw Onto SMA Port (No Wire)', '#facc15', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('sma', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'sma') {
      const antennas = appState.placedParts.filter((p) => p.id !== partId && isAntennaPart(p));
      antennas.forEach((ant) => {
        addDirectOptionBtn(`Screw "${ant.name}" Here (No Wire)`, '#facc15', () => {
          closePortPopup();
          plugPartIntoTargetPort(ant, clickedPart, portId, 'sma');
          actions.selectPart(ant);
        });
        addedDirectOptions = true;
      });
    } else if (isNrf24HeaderPort) {
      addDirectOptionBtn('Plug Into nRF24 Socket (No Wire)', '#38bdf8', () => {
        closePortPopup();
        actions.selectPart(clickedPart);
        startPlugPick3D('header_2x4', clickedPart);
      });
      addedDirectOptions = true;
    } else if (portKind === 'header_2x4') {
      const nrfs = appState.placedParts.filter((p) => p.id !== partId && p.type === 'nrf24');
      nrfs.forEach((nrf) => {
        addDirectOptionBtn(`Seat "${nrf.name}" Into Socket (No Wire)`, '#38bdf8', () => {
          closePortPopup();
          plugPartIntoTargetPort(nrf, clickedPart, portId, 'header_2x4');
          actions.selectPart(nrf);
        });
        addedDirectOptions = true;
      });
    }

    if (addedDirectOptions) {
      const divider = document.createElement('div');
      divider.className = 'port-popup-sub';
      divider.style.marginTop = '5px';
      divider.style.marginBottom = '2px';
      divider.textContent = 'Or connect with a cable:';
      portCablePopupList.appendChild(divider);
    }

    const options = getCableOptionsForPortKind(portKind);
    if (options.length === 0 && !addedDirectOptions) {
      portCablePopupList.innerHTML = '<div class="empty-msg">No matching cables for this port.</div>';
    } else {
      options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = 'port-popup-opt';
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        const dotHtml = opt.isSplitter4
          ? `<span class="port-popup-dot" style="background:linear-gradient(135deg,#ef4444 25%,#facc15 50%,#22c55e 75%,#181a1f 100%);"></span>`
          : `<span class="port-popup-dot" style="background:${hex};"></span>`;
        btn.innerHTML = `${dotHtml}<span>${opt.label}</span>`;
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          startCablePickDest(opt);
        });
        portCablePopupList.appendChild(btn);
      });
    }

    const wrapRect = container.getBoundingClientRect();
    portCablePopup.classList.remove('hidden');
    const popW = portCablePopup.offsetWidth || 235;
    const popH = portCablePopup.offsetHeight || 160;
    let left = clientX - wrapRect.left + 14;
    let top = clientY - wrapRect.top - 18;
    left = Math.max(10, Math.min(left, wrapRect.width - popW - 10));
    top = Math.max(10, Math.min(top, wrapRect.height - popH - 52));
    portCablePopup.style.left = `${left}px`;
    portCablePopup.style.top = `${top}px`;
  }

  function startAttachFreeEnd(cableId) {
    const cable = appState.cableManager.cables.find((c) => c.id === cableId);
    if (!cable || !cable.freeEndGroup) return;
    closePortPopup();
    cancelPlugPick();
    transformControls.detach();

    const destLabel = CONNECTOR_LABELS[cable.freeEndKind] || 'Connector';
    appState.pendingCableDraft = {
      mode: 'attachFreeEnd',
      cableId: cable.id,
      fromPartId: cable.fromPartId,
      fromPortId: cable.fromPortId,
      toKind: cable.freeEndKind,
      label: destLabel,
    };

    clearBannerButtons();
    cablePickBannerText.textContent = `Plug floating ${destLabel} end: Click a green compatible ${destLabel} port`;
    cablePickBanner.classList.remove('hidden');
    renderer.domElement.style.cursor = 'crosshair';
    refreshPortVisuals();
  }

  function computeAirFloatingTransform(fromPartId, fromPortId, raycaster) {
    const partA = appState.partsById.get(fromPartId);
    const tA = partA?.getPortWorldTransform(fromPortId);
    const fallbackPos = tA
      ? tA.pos.clone().addScaledVector(tA.dir, 40)
      : new THREE.Vector3(0, (appState.cyberCase?.getInnerFloorY() ?? 0) + 14, 0);

    if (!tA) {
      return { position: fallbackPos.toArray(), rotation: [0, 0, 0] };
    }

    const planeAnchor = tA.pos.clone().addScaledVector(tA.dir, 35);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const airPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, planeAnchor);
    const hitPt = new THREE.Vector3();
    const gotHit = raycaster.ray.intersectPlane(airPlane, hitPt);

    let spawnPos = gotHit && hitPt.distanceTo(tA.pos) < 350 ? hitPt : fallbackPos;
    if (spawnPos.distanceTo(tA.pos) < 18) {
      spawnPos = tA.pos.clone().addScaledVector(tA.dir, 28);
    }

    const outDir = spawnPos.clone().sub(tA.pos);
    if (outDir.lengthSq() < 0.01) outDir.copy(tA.dir);
    else outDir.normalize();

    const quat = getPlugFreeEndQuaternion(outDir, tA.up || new THREE.Vector3(0, 1, 0));
    const euler = new THREE.Euler().setFromQuaternion(quat);
    return {
      position: spawnPos.toArray(),
      rotation: [euler.x, euler.y, euler.z],
    };
  }

  function completeCableToAir(raycaster) {
    if (!appState.pendingCableDraft) return;
    if (appState.pendingCableDraft.mode === 'attachFreeEnd') {
      if (appState.pendingCableDraft.harnessQueue) {
        advanceHarnessQueue(appState.pendingCableDraft.harnessQueue);
        return;
      }
      cancelCablePick();
      return;
    }

    const draft = { ...appState.pendingCableDraft };
    const freeEnd = computeAirFloatingTransform(draft.fromPartId, draft.fromPortId, raycaster);

    const cable = appState.cableManager.addCable({
      fromPartId: draft.fromPartId,
      fromPortId: draft.fromPortId,
      type: draft.cableType,
      freeEndKind: draft.toKind,
      freeEnd,
    });

    appState.pendingCableDraft = null;
    cablePickBanner.classList.add('hidden');
    clearBannerButtons();
    renderer.domElement.style.cursor = 'default';
    refreshPortVisuals();

    scene.updateMatrixWorld(true);
    appState.cableManager.updateAll(appState.partsById);
    actions.selectCable(cable.id, 0, 'freeEnd');
    actions.renderCablesList();
    recordHistory();
  }

  function completeCableToPort(partId, portId, portKind) {
    if (!appState.pendingCableDraft) return;
    if (
      appState.pendingCableDraft.fromPartId === partId &&
      appState.pendingCableDraft.fromPortId === portId
    ) {
      return;
    }
    if (!isPortCompatible(portKind, appState.pendingCableDraft.toKind)) {
      return;
    }

    const draft = { ...appState.pendingCableDraft };
    const queue = draft.harnessQueue;
    appState.pendingCableDraft = null;

    let targetCableId = null;
    if (draft.mode === 'attachFreeEnd') {
      appState.cableManager.attachFreeEndToPort(draft.cableId, partId, portId);
      targetCableId = draft.cableId;
    } else {
      const cable = appState.cableManager.addCable({
        fromPartId: draft.fromPartId,
        fromPortId: draft.fromPortId,
        toPartId: partId,
        toPortId: portId,
        type: draft.cableType,
      });
      targetCableId = cable.id;
    }

    scene.updateMatrixWorld(true);
    appState.cableManager.updateAll(appState.partsById);
    actions.renderCablesList();
    recordHistory();

    if (queue && queue.length > 0) {
      advanceHarnessQueue(queue);
    } else {
      cablePickBanner.classList.add('hidden');
      clearBannerButtons();
      renderer.domElement.style.cursor = 'default';
      refreshPortVisuals();
      actions.selectCable(targetCableId, 0, 'waypoint');
    }
  }

  if (btnBannerSkipWire) {
    btnBannerSkipWire.addEventListener('click', (e) => {
      e.stopPropagation();
      if (appState.pendingCableDraft?.harnessQueue) {
        advanceHarnessQueue(appState.pendingCableDraft.harnessQueue);
      } else {
        cancelCablePick();
      }
    });
  }

  document.getElementById('btnClosePortPopup').addEventListener('click', (e) => {
    e.stopPropagation();
    closePortPopup();
  });
  document.getElementById('btnCancelCablePick').addEventListener('click', (e) => {
    e.stopPropagation();
    cancelCablePick();
    cancelPlugPick();
  });
  portCablePopup.addEventListener('pointerdown', (e) => e.stopPropagation());
  portCablePopup.addEventListener('pointerup', (e) => e.stopPropagation());

  Object.assign(actions, {
    refreshPortVisuals,
    closePortPopup,
    cancelCablePick,
    cancelPlugPick,
    startPlugPick3D,
    plugPartIntoTargetPort,
    openPortPopup,
    startAttachFreeEnd,
    completeCableToAir,
    completeCableToPort,
  });
}