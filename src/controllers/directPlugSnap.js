import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';

export function isAntennaPart(part) {
  return Boolean(part && part.type && part.type.startsWith('antenna24g'));
}

export function createDirectPlugSnap({ clearBannerButtons }) {
  const { renderer, scene, transformControls, actions } = appState;
  const cablePickBanner = document.getElementById('cablePickBanner');
  const cablePickBannerText = document.getElementById('cablePickBannerText');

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

    actions.closePortPopup();
    actions.cancelCablePick();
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
    actions.refreshPortVisuals();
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

      actions.refreshPortVisuals();
      actions.updateInspectorValues();
      actions.renderPartsList();
      appState.cablesDirty = true;
      recordHistory();
      return true;
    }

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

      actions.refreshPortVisuals();
      actions.updateInspectorValues();
      actions.renderPartsList();
      appState.cablesDirty = true;
      recordHistory();
      return true;
    }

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

    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    actions.renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
    return true;
  }

  return { startPlugPick3D, plugPartIntoTargetPort };
}