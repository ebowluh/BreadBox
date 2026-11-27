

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

  document.getElementById('btnPlace4Standoffs').addEventListener('click', () => {
    const cCase = appState.cyberCase;
    const usable = cCase ? cCase.getUsableDimensions() : { width: 190, depth: 95 };
    const floorY = cCase ? cCase.getInnerFloorY() : 0;
    const offsetX = Math.max(20, usable.width / 2 - 12);
    const offsetZ = Math.max(15, usable.depth / 2 - 12);
    const corners = [
      [-offsetX, -offsetZ, 'Standoff BL'],
      [offsetX, -offsetZ, 'Standoff BR'],
      [-offsetX, offsetZ, 'Standoff FL'],
      [offsetX, offsetZ, 'Standoff FR'],
    ];
    corners.forEach(([x, z, label]) => {
      const s = actions.spawnPart('standoff', null, false);
      s.name = label;
      s.group.position.set(x, floorY, z);
    });
    actions.renderPartsList();
    actions.updateInspectorValues();
    recordHistory();
  });

  document.getElementById('btnPlaceSpeakerKit').addEventListener('click', () => {
    actions.closePortPopup();
    actions.cancelCablePick();
    actions.cancelPlugPick();
    if (appState.holeMode) actions.setHoleMode(false);

    const cCase = appState.cyberCase;
    const hasCase = Boolean(cCase);
    const outD = cCase ? cCase.getOuterDepth() : 104.1;
    const lidY = cCase ? cCase.config.lidInnerHeight - 1 : 28;
    const usable = cCase ? cCase.getUsableDimensions() : { width: 190, depth: 95 };
    const sideX = Math.min(76, Math.max(55, usable.width / 2 - 25));
    const targetMount = hasCase ? 'lid' : 'world';

    const spkL = actions.createPartInstance('minispeaker');
    spkL.name = 'Speaker L';
    spkL.mountTarget = targetMount;
    actions.getMountGroup(targetMount).add(spkL.group);
    spkL.group.position.set(-sideX, hasCase ? lidY : 0, hasCase ? outD / 2 : 0);
    spkL.group.rotation.set(hasCase ? Math.PI : 0, 0, 0);

    const spkR = actions.createPartInstance('minispeaker');
    spkR.name = 'Speaker R';
    spkR.mountTarget = targetMount;
    actions.getMountGroup(targetMount).add(spkR.group);
    spkR.group.position.set(sideX, hasCase ? lidY : 0, hasCase ? outD / 2 : 0);
    spkR.group.rotation.set(hasCase ? Math.PI : 0, Math.PI, 0);

    const volPod = actions.createPartInstance('volpod');
    volPod.name = 'Volume Adjuster';
    volPod.mountTarget = targetMount;
    actions.getMountGroup(targetMount).add(volPod.group);
    volPod.group.position.set(0, hasCase ? lidY : 0, hasCase ? 16 : 0);
    volPod.group.rotation.set(hasCase ? Math.PI : 0, 0, 0);

    scene.updateMatrixWorld(true);

    cableManager.addCable({
      fromPartId: spkL.id,
      fromPortId: 'wire_out',
      toPartId: volPod.id,
      toPortId: 'spk_in_l',
      type: 'spk_wire',
      waypoints: [{ t: 0.5, offset: [0, hasCase ? -10 : 10, 0] }],
    });

    cableManager.addCable({
      fromPartId: spkR.id,
      fromPortId: 'wire_out',
      toPartId: volPod.id,
      toPortId: 'spk_in_r',
      type: 'spk_wire',
      waypoints: [{ t: 0.5, offset: [0, hasCase ? -10 : 10, 0] }],
    });

    const lcd = placedParts.find((p) => p.type === 'lcd5');
    if (lcd && lcd.getPortWorldTransform('audio_out')) {
      cableManager.addCable({
        fromPartId: volPod.id,
        fromPortId: 'aux_out',
        toPartId: lcd.id,
        toPortId: 'audio_out',
        type: 'audio35',
        waypoints: [{ t: 0.5, offset: [14, -8, 10] }],
      });
    } else {
      const tAux = volPod.getPortWorldTransform('aux_out');
      const freePos = tAux
        ? tAux.pos.clone().add(new THREE.Vector3(38, hasCase ? -10 : 10, 12))
        : new THREE.Vector3(35, 10, 30);
      cableManager.addCable({
        fromPartId: volPod.id,
        fromPortId: 'aux_out',
        type: 'audio35free',
        freeEndKind: 'trs35',
        freeEnd: { position: freePos.toArray(), rotation: [0, 0, 0] },
        waypoints: [{ t: 0.5, offset: [0, hasCase ? -10 : 10, 0] }],
      });
    }

    const pi = placedParts.find((p) => p.type === 'pi4');
    let openUsbSlot = null;
    if (pi) {
      const usbSlots = ['usb2_bot', 'usb2_top', 'usb3_bot', 'usb3_top'];
      const usedByCable = new Set(
        cableManager.cables
          .flatMap((c) => [
            c.fromPartId === pi.id ? c.fromPortId : null,
            c.toPartId === pi.id ? c.toPortId : null,
          ])
          .filter(Boolean)
      );
      openUsbSlot = usbSlots.find((slotId) => {
        if (usedByCable.has(slotId)) return false;
        const t = pi.getPortWorldTransform(slotId);
        if (!t) return false;
        return !placedParts.some((other) => {
          if (other.type !== 'dongle' && other.type !== 'alfa') return false;
          const box = new THREE.Box3().setFromObject(other.visualGroup);
          box.expandByScalar(3);
          return box.containsPoint(t.pos);
        });
      });
    }

    if (pi && openUsbSlot) {
      cableManager.addCable({
        fromPartId: volPod.id,
        fromPortId: 'usb_out',
        toPartId: pi.id,
        toPortId: openUsbSlot,
        type: 'usbspeaker',
        waypoints: [{ t: 0.5, offset: [18, 10, -8] }],
      });
    } else {
      const tUsb = volPod.getPortWorldTransform('usb_out');
      const freePos = tUsb
        ? tUsb.pos.clone().add(new THREE.Vector3(38, hasCase ? -22 : 10, 0))
        : new THREE.Vector3(35, 10, 0);
      cableManager.addCable({
        fromPartId: volPod.id,
        fromPortId: 'usb_out',
        type: 'usbspeakerfree',
        freeEndKind: 'usba',
        freeEnd: { position: freePos.toArray(), rotation: [0, 0, -Math.PI / 2] },
        waypoints: [{ t: 0.5, offset: [8, 0, 8] }],
      });
    }

    actions.refreshPortVisuals();
    scene.updateMatrixWorld(true);
    cableManager.updateAll(partsById);
    actions.selectPart(volPod);
    actions.renderPartsList();
    actions.renderCablesList();
    appState.cablesDirty = false;
    recordHistory();
  });

  document.getElementById('btnSnapHeatsinkPi').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'heatsink') return;
    const pi = placedParts.find((p) => p.type === 'pi4');
    if (!pi) {
      alert('Place a Raspberry Pi 4B first!');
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
      alert('Place a Raspberry Pi 4B first!');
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
    part.setSelected(true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    recordHistory();
  });

  document.getElementById('btnToggleAaPower').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || (part.type !== 'aa2_holder' && part.type !== 'aa4_holder')) return;
    part.dims.poweredOn = part.dims.poweredOn === false;
    part.rebuildVisual();
    part.setSelected(true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    recordHistory();
  });

  partColorInput.addEventListener('input', (e) => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'circle') return;
    part.dims.color = e.target.value;
    part.rebuildVisual();
    part.setSelected(true);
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
    part.setSelected(true);
    recordHistory();
  });

  document.querySelectorAll('#standoffHelpers .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'standoff') return;
      part.dims.h = Number(btn.dataset.h);
      part.rebuildVisual();
      part.setSelected(true);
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
    part.setSelected(true);
  });
  acrylicRadiusInput.addEventListener('change', () => recordHistory());

  document.getElementById('btnSnapAcrylicStandoffs').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') return;
    const standoffs = placedParts.filter((p) => p.type === 'standoff' && p.mountTarget === part.mountTarget);
    if (standoffs.length === 0) {
      alert('Place some Standoffs first (or click "+ 4 Corner Standoffs").');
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
      alert('Place an Enclosure / Case first to fit its interior dimensions.');
      return;
    }
    const usable = appState.cyberCase.getUsableDimensions();
    part.dims.w = Math.max(10, Number((usable.width - 4).toFixed(1)));
    part.dims.d = Math.max(10, Number((usable.depth - 4).toFixed(1)));
    part.rebuildVisual();
    part.setSelected(true);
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
    part.setSelected(true);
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
      alert('Place a device with a USB-C or USB-A port first!');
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

