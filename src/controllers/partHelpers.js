// src/controllers/partHelpers.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';

export function initPartHelpers() {
  const { actions, cableManager, placedParts, partsById, scene } = appState;

  const acrylicRadiusInput = document.getElementById('acrylicRadiusInput');
  const acrylicRadiusVal = document.getElementById('acrylicRadiusVal');
  const partColorInput = document.getElementById('partColorInput');
  const circleDiamInput = document.getElementById('circleDiamInput');
  const dimPartW = document.getElementById('dimPartW');
  const dimPartD = document.getElementById('dimPartD');
  const targetUsbPortSelect = document.getElementById('targetUsbPortSelect');

  function notifyMissingTarget(title, message) {
    actions.showNotification?.({
      id: `helper-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      tone: 'sand',
      title,
      message,
      duration: 4200,
    });
  }

  function snapHeatsinkOntoPi(heatsinkPart, piPart) {
    if (heatsinkPart.mountTarget !== piPart.mountTarget) {
      heatsinkPart.mountTarget = piPart.mountTarget;
      actions.getMountGroup(piPart.mountTarget).attach(heatsinkPart.group);
    }

    piPart.group.updateWorldMatrix(true, false);
    const piSx = piPart.dims.w / 85.0;
    const piSy = piPart.dims.h / 17.0;
    const worldPos = new THREE.Vector3(-10.0 * piSx, 1.5 + 2.2 * piSy, 0).applyMatrix4(
      piPart.group.matrixWorld
    );

    heatsinkPart.group.parent.updateWorldMatrix(true, false);
    heatsinkPart.group.parent.worldToLocal(worldPos);
    heatsinkPart.group.position.copy(worldPos);

    const piWorldQuat = new THREE.Quaternion();
    piPart.group.getWorldQuaternion(piWorldQuat);
    const parentWorldQuat = new THREE.Quaternion();
    heatsinkPart.group.parent.getWorldQuaternion(parentWorldQuat);
    heatsinkPart.group.quaternion.copy(parentWorldQuat.invert().multiply(piWorldQuat));
  }

  document.getElementById('btnSnapHeatsinkPi').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'heatsink') return;
    const pi = placedParts.find((p) => p.type === 'pi4');
    if (!pi) {
      notifyMissingTarget('Raspberry Pi 4B Needed', 'Place a Raspberry Pi 4B in the scene first.');
      return;
    }
    snapHeatsinkOntoPi(part, pi);
    actions.updateInspectorValues();
    actions.renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnWireHeatsinkPi').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'heatsink') return;
    const pi = placedParts.find((p) => p.type === 'pi4');
    if (!pi) {
      notifyMissingTarget('Raspberry Pi 4B Needed', 'Place a Raspberry Pi 4B in the scene first.');
      return;
    }

    snapHeatsinkOntoPi(part, pi);
    scene.updateMatrixWorld(true);

    const wirePairs = [
      { fromPort: 'pwm_5v', toPort: 'gpio_5v', type: 'fan_5v', offset: [-2.0, 5.5, -1.0] },
      { fromPort: 'pwm_gnd', toPort: 'gpio_gnd', type: 'fan_gnd', offset: [0.0, 6.5, -1.0] },
      { fromPort: 'pwm_txd', toPort: 'gpio_txd', type: 'fan_pwm', offset: [2.0, 5.5, -1.0] },
    ];

    wirePairs.forEach((wp) => {
      const exists = cableManager.cables.some(
        (c) =>
          (c.fromPartId === part.id && c.fromPortId === wp.fromPort && c.toPartId === pi.id && c.toPortId === wp.toPort) ||
          (c.toPartId === part.id && c.toPortId === wp.fromPort && c.fromPartId === pi.id && c.fromPortId === wp.toPort)
      );
      if (!exists) {
        cableManager.addCable({
          fromPartId: part.id,
          fromPortId: wp.fromPort,
          toPartId: pi.id,
          toPortId: wp.toPort,
          type: wp.type,
          exitLead: 1.5,
          waypoints: [{ t: 0.5, offset: wp.offset }],
        });
      }
    });

    cableManager.updateAll(partsById);
    actions.updateInspectorValues();
    actions.renderPartsList();
    actions.renderCablesList();
    appState.cablesDirty = false;
    recordHistory();
  });

  document.getElementById('btnToggleBatteryCover').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'battery') return;
    part.dims.coverOpen = !part.dims.coverOpen;
    part.rebuildVisual();
    part.setSelected(true, true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    recordHistory();
  });

  document.getElementById('btnToggleAaPower').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || (part.type !== 'aa2_holder' && part.type !== 'aa4_holder')) return;
    part.dims.poweredOn = part.dims.poweredOn === false;
    part.rebuildVisual();
    part.setSelected(true, true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    recordHistory();
  });

  partColorInput.addEventListener('input', (e) => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'circle') return;
    part.dims.color = e.target.value;
    part.rebuildVisual();
    part.setSelected(true, true);
  });
  partColorInput.addEventListener('change', () => recordHistory());

  circleDiamInput.addEventListener('change', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'circle') return;
    const diam = Math.max(2, parseFloat(circleDiamInput.value) || part.dims.w);
    part.dims.w = diam;
    part.dims.d = diam;
    dimPartW.value = diam;
    dimPartD.value = diam;
    part.rebuildVisual();
    part.setSelected(true, true);
    recordHistory();
  });

  document.querySelectorAll('#standoffHelpers .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'standoff') return;
      part.dims.h = Number(btn.dataset.h);
      part.rebuildVisual();
      part.setSelected(true, true);
      actions.updateInspectorValues();
      recordHistory();
    });
  });

  acrylicRadiusInput.addEventListener('input', (e) => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') return;
    const r = Number(e.target.value);
    part.dims.r = r;
    acrylicRadiusVal.textContent = `${r.toFixed(1)} mm`;
    part.rebuildVisual();
    part.setSelected(true, true);
  });
  acrylicRadiusInput.addEventListener('change', () => recordHistory());

  document.getElementById('btnSnapAcrylicStandoffs').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') return;
    const standoffs = placedParts.filter((p) => p.type === 'standoff' && p.mountTarget === part.mountTarget);
    if (standoffs.length === 0) {
      notifyMissingTarget('Standoffs Needed', 'Place some Standoffs from Parts Storage first.');
      return;
    }
    const maxTopY = Math.max(...standoffs.map((s) => s.group.position.y + s.dims.h));
    part.group.position.set(0, maxTopY, 0);
    part.group.rotation.set(0, 0, 0);
    actions.updateInspectorValues();
    recordHistory();
  });

  document.getElementById('btnFitAcrylicCase').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') return;
    if (!appState.cyberCase) {
      notifyMissingTarget('Enclosure Needed', 'Place an Enclosure / Case first to fit its interior dimensions.');
      return;
    }
    const usable = appState.cyberCase.getUsableDimensions();
    part.dims.w = Math.max(10, Number((usable.width - 4).toFixed(1)));
    part.dims.d = Math.max(10, Number((usable.depth - 4).toFixed(1)));
    part.rebuildVisual();
    part.setSelected(true, true);
    part.group.position.x = 0;
    part.group.position.z = 0;
    actions.updateInspectorValues();
    recordHistory();
  });

  function setDongleConnector(mode) {
    const part = appState.selectedPart;
    if (!part || part.type !== 'dongle') return;
    if (part.dims.connector === mode) return;
    part.dims.connector = mode;
    part.rebuildVisual();
    part.setSelected(true, true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  }

  document.getElementById('btnDongleUsbA').addEventListener('click', () => setDongleConnector('usba'));
  document.getElementById('btnDongleUsbC').addEventListener('click', () => setDongleConnector('usbc'));

  document.getElementById('btnPlugIntoPort').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part) return;
    const raw = targetUsbPortSelect.value;
    if (!raw) {
      notifyMissingTarget('USB Port Needed', 'Place a device with a USB-C or USB-A port first.');
      return;
    }
    const [partId, portId, portKind] = raw.split('::');
    const targetPart = partsById.get(partId);
    if (!targetPart) return;
    actions.plugPartIntoTargetPort(part, targetPart, portId, portKind);
  });

  document.getElementById('btnPickUsbC3D').addEventListener('click', () => actions.startPlugPick3D('usbc'));
  document.getElementById('btnPickUsbA3D').addEventListener('click', () => actions.startPlugPick3D('usba'));

  document.getElementById('btnStackBelow').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.mountTarget === 'lid' || part.isCasePart) return;
    scene.updateMatrixWorld(true);
    const myBox = new THREE.Box3().setFromObject(part.visualGroup);
    let targetY = actions.getFloorYForMount(part.mountTarget);

    placedParts.forEach((other) => {
      if (other === part || other.isCasePart || other.mountTarget !== part.mountTarget || other.type === 'alfa') {
        return;
      }
      const oBox = new THREE.Box3().setFromObject(other.visualGroup);
      const overlapX = Math.min(myBox.max.x, oBox.max.x) - Math.max(myBox.min.x, oBox.min.x);
      const overlapZ = Math.min(myBox.max.z, oBox.max.z) - Math.max(myBox.min.z, oBox.min.z);
      if (overlapX > 1 && overlapZ > 1) {
        targetY = Math.max(targetY, oBox.max.y);
      }
    });

    part.group.position.y = targetY;
    actions.updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  });
}