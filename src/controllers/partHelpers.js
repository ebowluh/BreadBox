// src/controllers/partHelpers.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';

const PI5_GND_PORT_IDS = [
  'gpio_gnd',
  'gpio_pin_9',
  'gpio_pin_14',
  'gpio_pin_20',
  'gpio_pin_25',
  'gpio_pin_30',
  'gpio_pin_34',
  'gpio_pin_39',
];

function createNetUnionFind() {
  const parent = new Map();
  function find(x) {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    let cur = x;
    while (cur !== root) {
      const nxt = parent.get(cur);
      parent.set(cur, root);
      cur = nxt;
    }
    return root;
  }
  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  }
  return { find, union };
}

function isSingleConductorWire(c) {
  if (!c || c.freeEndGroup || !c.fromPartId || !c.toPartId) return false;
  return Boolean(
    c.fromPortId?.startsWith('bb_') ||
      c.toPortId?.startsWith('bb_') ||
      c.fromKind === 'dupont' ||
      c.toKind === 'dupont' ||
      c.fromKind === 'spk_wire' ||
      c.type === 'dc_barrel_dupont' ||
      c.type === 'dupont_dc_barrel'
  );
}

function resolveBbNetId(bbPart, holeId) {
  const layout = bbPart?.getBreadboardLayout?.();
  if (layout?.holes) {
    const hit = layout.holes.find((h) => h.id === holeId);
    if (hit) return hit.netId;
  }
  const port = bbPart?.ports?.find((p) => p.id === `bb_${holeId}`);
  return port?.pinMeta?.netId || holeId;
}

function resolveWireNode(part, portId) {
  if (!part || !portId) return null;
  if (portId.startsWith('bb_')) {
    return `bb:${part.id}:${resolveBbNetId(part, portId.slice(3))}`;
  }
  return `port:${part.id}:${portId}`;
}

export function initPartHelpers() {
  const { actions, cableManager, placedParts, partsById, scene } = appState;

  const acrylicRadiusInput = document.getElementById('acrylicRadiusInput');
  const acrylicRadiusVal = document.getElementById('acrylicRadiusVal');
  const partColorInput = document.getElementById('partColorInput');
  const circleDiamInput = document.getElementById('circleDiamInput');
  const dimPartW = document.getElementById('dimPartW');
  const dimPartD = document.getElementById('dimPartD');
  const targetUsbPortSelect = document.getElementById('targetUsbPortSelect');
  const potWiperSlider = document.getElementById('potWiperSlider');
  const potWiperVal = document.getElementById('potWiperVal');

  function notifyMissingTarget(title, message) {
    actions.showNotification?.({
      id: `helper-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      tone: 'sand',
      title,
      message,
      duration: 4200,
    });
  }

  function getConnectedPi5ForCooler(coolerPart) {
    if (!coolerPart || coolerPart.isHidden) return null;
    for (let i = 0; i < cableManager.cables.length; i++) {
      const c = cableManager.cables[i];
      if (c.freeEndGroup || !c.fromPartId || !c.toPartId) continue;
      let candidateId = null;
      if (c.fromPartId === coolerPart.id && c.fromPortId === 'fan_pwm' && c.toPortId === 'fan_pwm') {
        candidateId = c.toPartId;
      } else if (c.toPartId === coolerPart.id && c.toPortId === 'fan_pwm' && c.fromPortId === 'fan_pwm') {
        candidateId = c.fromPartId;
      }
      if (!candidateId) continue;
      const target = partsById.get(candidateId);
      if (target && !target.isHidden && target.type === 'pi5') return target;
    }
    return null;
  }

  function evaluatePi5PowerState(pi5Part) {
    if (!pi5Part || pi5Part.isHidden) {
      return { ok: false, code: 'no_pi5', status: 'Pi 5 Missing' };
    }

    const hasUsbPower = cableManager.cables.some((c) => {
      if (c.freeEndGroup || !c.fromPartId || !c.toPartId) return false;
      let otherId = null;
      let otherPort = null;
      if (c.fromPartId === pi5Part.id && c.fromPortId === 'usbc_pwr') {
        otherId = c.toPartId;
        otherPort = c.toPortId;
      } else if (c.toPartId === pi5Part.id && c.toPortId === 'usbc_pwr') {
        otherId = c.fromPartId;
        otherPort = c.fromPortId;
      }
      if (!otherId) return false;
      const other = partsById.get(otherId);
      if (!other || other.isHidden) return false;
      return (
        other.type === 'battery' &&
        other.dims?.poweredOn !== false &&
        (otherPort === 'usba_1' || otherPort === 'usbc_out')
      );
    });

    const uf = createNetUnionFind();
    const pi5Rail5v = `pi5:${pi5Part.id}:rail_5v`;
    const pi5RailGnd = `pi5:${pi5Part.id}:rail_gnd`;
    uf.union(pi5Rail5v, `port:${pi5Part.id}:gpio_pin_2`);
    uf.union(pi5Rail5v, `port:${pi5Part.id}:gpio_5v`);
    PI5_GND_PORT_IDS.forEach((pid) => {
      uf.union(pi5RailGnd, `port:${pi5Part.id}:${pid}`);
    });

    placedParts.forEach((part) => {
      if (part.isHidden || part.isCasePart) return;
      const m = part.dims?.bbMount;
      if (!m || !Array.isArray(m.pins)) return;
      const bb = partsById.get(m.breadboardId);
      if (!bb || bb.isHidden) return;
      m.pins.forEach((pin) => {
        uf.union(`port:${part.id}:${pin.portId}`, `bb:${bb.id}:${pin.netId}`);
      });
    });

    cableManager.cables.forEach((c) => {
      if (!isSingleConductorWire(c)) return;
      const pA = partsById.get(c.fromPartId);
      const pB = partsById.get(c.toPartId);
      if (!pA || !pB || pA.isHidden || pB.isHidden) return;
      const nA = resolveWireNode(pA, c.fromPortId);
      const nB = resolveWireNode(pB, c.toPortId);
      if (nA && nB) uf.union(nA, nB);
    });

    const r5v = uf.find(pi5Rail5v);
    const rGnd = uf.find(pi5RailGnd);

    if (r5v === rGnd) {
      return { ok: false, code: 'short', status: 'Short Circuit (5V ↔ GND)' };
    }

    let switchOff = false;
    let missingGnd = false;
    let brownout3v = false;
    let valid5vGpio = false;

    for (let i = 0; i < placedParts.length; i++) {
      const p = placedParts[i];
      if (p.isHidden || p.isCasePart) continue;

      if (p.type === 'aa4_holder') {
        const posRoot = uf.find(`port:${p.id}:pwr_pos`);
        const negRoot = uf.find(`port:${p.id}:pwr_neg`);
        if (posRoot === rGnd) {
          return { ok: false, code: 'short', status: 'Reverse Polarity (Brownout)' };
        }
        if (posRoot === r5v) {
          if (p.dims?.poweredOn === false) {
            switchOff = true;
          } else if (negRoot !== rGnd) {
            missingGnd = true;
          } else {
            valid5vGpio = true;
          }
        }
      } else if (p.type === 'aa2_holder') {
        const posRoot = uf.find(`port:${p.id}:pwr_pos`);
        if (posRoot === r5v && p.dims?.poweredOn !== false) {
          brownout3v = true;
        }
      }
    }

    if (!valid5vGpio && !brownout3v) {
      for (let i = 0; i < placedParts.length; i++) {
        const p = placedParts[i];
        if (p.isHidden || p.isCasePart || p === pi5Part) continue;
        for (let j = 0; j < (p.ports?.length || 0); j++) {
          const pt = p.ports[j];
          const meta = pt.pinMeta;
          if (!meta) continue;
          const sig = String(meta.signal || '').toUpperCase();
          if (sig === 'VCC_3V3' || (meta.voltage != null && Number(meta.voltage) > 0 && Number(meta.voltage) < 4.75)) {
            if (uf.find(`port:${p.id}:${pt.id}`) === r5v) {
              brownout3v = true;
              break;
            }
          }
        }
        if (brownout3v) break;
      }
    }

    if (valid5vGpio || hasUsbPower) {
      return { ok: true, code: 'ok', status: 'Spinning (5V PWM Active)' };
    }
    if (brownout3v) {
      return { ok: false, code: 'brownout', status: 'Brownout (< 5V Supply)' };
    }
    if (switchOff) {
      return { ok: false, code: 'switch_off', status: 'Battery Switch OFF (0V)' };
    }
    if (missingGnd) {
      return { ok: false, code: 'no_gnd', status: 'Missing GND Return' };
    }
    return { ok: false, code: 'unpowered', status: 'No 5V Power on Pi 5' };
  }

  function evaluatePi5CoolerFanState(coolerPart) {
    if (!coolerPart || coolerPart.type !== 'pi5_cooler') {
      return { spinning: false, status: 'Unplugged', wired: false, enabled: false, speedScale: 0 };
    }
    const enabled = coolerPart.dims.fanEnabled !== false;
    const pi5 = getConnectedPi5ForCooler(coolerPart);
    if (!pi5) {
      return {
        spinning: false,
        wired: false,
        enabled,
        speedScale: 0,
        status: 'Unplugged (Wire to Pi 5 PWM)',
      };
    }
    if (!enabled) {
      return {
        spinning: false,
        wired: true,
        enabled: false,
        speedScale: 0,
        status: 'OFF (PWM Disabled)',
      };
    }

    if (appState.simPowerEnabled && coolerPart._sim) {
      if (coolerPart._sim.fried) {
        return { spinning: false, wired: true, enabled: true, speedScale: 0, status: 'FRIED' };
      }
      if (coolerPart._sim.brownout) {
        return {
          spinning: (coolerPart._sim.voltage || 0) >= 3.0,
          wired: true,
          enabled: true,
          speedScale: Math.max(0.25, Math.min(0.6, (coolerPart._sim.voltage || 0) / 5.0)),
          status: `Brownout (${(coolerPart._sim.voltage || 0).toFixed(2)}V < 5V)`,
        };
      }
      if (coolerPart._sim.powered && (coolerPart._sim.voltage || 0) >= 4.4) {
        return {
          spinning: true,
          wired: true,
          enabled: true,
          speedScale: Math.min(1.15, coolerPart._sim.voltage / 5.0),
          status: `Spinning (${coolerPart._sim.voltage.toFixed(2)}V PWM Active)`,
        };
      }
    }

    const pwr = evaluatePi5PowerState(pi5);
    return {
      spinning: appState.simPowerEnabled && pwr.ok,
      wired: true,
      enabled: true,
      speedScale: pwr.ok ? 1.0 : 0,
      powerCode: pwr.code,
      status: !appState.simPowerEnabled ? 'Paused (Power Sim OFF)' : pwr.status,
    };
  }

  function syncPi5CoolerFanUi(part) {
    if (!part || part.type !== 'pi5_cooler') return;
    const statusEl = document.getElementById('pi5CoolerFanStatus');
    const btnEl = document.getElementById('btnTogglePi5Fan');
    const state = evaluatePi5CoolerFanState(part);
    part._lastFanUiStatus = state.status;

    if (statusEl) {
      statusEl.textContent = `Fan Status: ${state.status}`;
    }
    if (btnEl) {
      const enabled = part.dims.fanEnabled !== false;
      btnEl.textContent = enabled ? 'Turn Fan OFF' : 'Turn Fan ON';
      btnEl.classList.toggle('btn-sage', !enabled);
      btnEl.classList.toggle('btn-rose', enabled);
      btnEl.classList.remove('btn-sand');
    }
  }

  function updatePartAnimations(dt) {
    let anyActive = false;
    for (let i = 0; i < placedParts.length; i++) {
      const part = placedParts[i];
      if (part.type !== 'pi5_cooler' || part.isHidden) continue;

      part._fanEvalTimer = (part._fanEvalTimer ?? 0) - dt;
      if (part._fanEvalTimer <= 0 || appState.cablesDirty || part._fanStateDirty) {
        part._fanEvalTimer = 0.14;
        part._fanStateDirty = false;
        part._cachedFanState = evaluatePi5CoolerFanState(part);

        if (
          appState.selectedPart === part &&
          part._cachedFanState.status !== part._lastFanUiStatus
        ) {
          syncPi5CoolerFanUi(part);
        }
      }

      const targetVel = part._cachedFanState?.spinning
        ? 24.0 * (part._cachedFanState.speedScale || 1.0)
        : 0.0;
      let vel = part._fanSpinVel ?? 0;
      if (vel < targetVel) {
        vel = Math.min(targetVel, vel + 18.0 * dt);
      } else if (vel > targetVel) {
        vel = Math.max(targetVel, vel - 11.0 * dt);
      }
      part._fanSpinVel = vel;

      if (vel > 0.001 || Math.abs(vel - targetVel) > 0.001) {
        anyActive = true;
        if (vel > 0.001) {
          part.dims._fanAngle = ((part.dims._fanAngle || 0) + vel * dt) % (Math.PI * 2);
          const impeller = part.visualGroup?.userData?.coolerImpeller;
          if (impeller) {
            impeller.rotation.y = part.dims._fanAngle;
          }
        }
      }
    }
    return anyActive;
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

  function snapPi5CoolerOntoPi5(coolerPart, pi5Part) {
    if (coolerPart.mountTarget !== pi5Part.mountTarget) {
      coolerPart.mountTarget = pi5Part.mountTarget;
      actions.getMountGroup(pi5Part.mountTarget).attach(coolerPart.group);
    }

    const hasArmor = coolerPart.dims.includeArmorBase !== false;
    const nominalH = hasArmor ? 60.0 : 54.0;
    const coolerSy = (coolerPart.dims.h || nominalH) / nominalH;
    const pcbBottomY = (hasArmor ? 5.8 : 0.6) * coolerSy;

    if (hasArmor) {
      const floorY = pi5Part.isCasePart ? 0 : actions.getFloorYForMount(pi5Part.mountTarget);
      if (pi5Part.group.position.y < floorY + pcbBottomY - 0.1) {
        pi5Part.group.position.y = floorY + pcbBottomY;
      }
    }

    pi5Part.group.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3(0, -pcbBottomY, 0).applyMatrix4(pi5Part.group.matrixWorld);

    coolerPart.group.parent.updateWorldMatrix(true, false);
    coolerPart.group.parent.worldToLocal(worldPos);
    coolerPart.group.position.copy(worldPos);

    const piWorldQuat = new THREE.Quaternion();
    pi5Part.group.getWorldQuaternion(piWorldQuat);
    const parentWorldQuat = new THREE.Quaternion();
    coolerPart.group.parent.getWorldQuaternion(parentWorldQuat);
    coolerPart.group.quaternion.copy(parentWorldQuat.invert().multiply(piWorldQuat));
  }

  function toggleSwitchPart(part) {
    if (!part || part.type !== 'switch') return;
    part.dims.poweredOn = part.dims.poweredOn === false;
    part.rebuildVisual();
    if (appState.selectedParts.includes(part)) {
      part.setSelected(true, appState.selectedPart === part);
    }
    actions.refreshPortVisuals?.();
    actions.updateInspectorValues?.();
    appState.simDirty = true;
    recordHistory();
  }

  function toggleBatteryPower(part) {
    if (!part || part.type !== 'battery') return;
    part.dims.poweredOn = part.dims.poweredOn === false;
    part.rebuildVisual();
    if (appState.selectedParts.includes(part)) {
      part.setSelected(true, appState.selectedPart === part);
    }
    actions.refreshPortVisuals?.();
    actions.updateInspectorValues?.();
    appState.simDirty = true;
    recordHistory();
  }

  function toggleTactLatch(part) {
    if (!part || part.type !== 'tactswitch') return;
    part.dims.latched = !Boolean(part.dims.latched);
    part.rebuildVisual();
    if (appState.selectedParts.includes(part)) {
      part.setSelected(true, appState.selectedPart === part);
    }
    actions.refreshPortVisuals?.();
    actions.updateInspectorValues?.();
    appState.simDirty = true;
    recordHistory();
  }

  function togglePartInteractive3D(part, hitObj) {
    if (!part || !hitObj || !appState.simPowerEnabled) return false;
    if (hitObj.userData?.isInteractiveSwitch && part.type === 'switch') {
      toggleSwitchPart(part);
      return true;
    }
    if (hitObj.userData?.isInteractiveTact && part.type === 'tactswitch') {
      toggleTactLatch(part);
      return true;
    }
    if (hitObj.userData?.isInteractivePowerBank && part.type === 'battery') {
      toggleBatteryPower(part);
      return true;
    }
    return false;
  }

  document.getElementById('btnPartReplaceFried')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part) return;
    part.resetElectricalState();
    if (appState.selectedParts.includes(part)) {
      part.setSelected(true, true);
    }
    appState.simDirty = true;
    actions.updateSimTelemetryUi?.();
  });

  document.getElementById('btnToggleMainSwitch')?.addEventListener('click', () => {
    if (appState.selectedPart?.type === 'switch') {
      toggleSwitchPart(appState.selectedPart);
    }
  });

  const btnHoldTact = document.getElementById('btnHoldTactSwitch');
  if (btnHoldTact) {
    const setMomentary = (down) => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'tactswitch') return;
      if (Boolean(part.dims.pressed) === down) return;
      part.dims.pressed = down;
      part.rebuildVisual();
      if (appState.selectedParts.includes(part)) {
        part.setSelected(true, appState.selectedPart === part);
      }
      actions.refreshPortVisuals?.();
      appState.simDirty = true;
    };
    btnHoldTact.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setMomentary(true);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => {
      btnHoldTact.addEventListener(ev, () => setMomentary(false));
    });
  }

  document.getElementById('btnLatchTactSwitch')?.addEventListener('click', () => {
    if (appState.selectedPart?.type === 'tactswitch') {
      toggleTactLatch(appState.selectedPart);
    }
  });

  if (potWiperSlider) {
    potWiperSlider.addEventListener('input', (e) => {
      const part = appState.selectedPart;
      if (!part || part.type !== 'potentiometer') return;
      const w = Math.max(0, Math.min(1, (parseFloat(e.target.value) || 0) / 100));
      part.dims.wiper = w;
      const rotor = part.visualGroup?.userData?.potRotor;
      if (rotor) {
        rotor.rotation.y = (0.5 - w) * THREE.MathUtils.degToRad(270);
      }
      if (potWiperVal) {
        const r1 = ((w * 10000) / 1000).toFixed(1);
        const r2 = (((1 - w) * 10000) / 1000).toFixed(1);
        potWiperVal.textContent = `${Math.round(w * 100)}% (${r1}kΩ / ${r2}kΩ)`;
      }
      appState.simDirty = true;
    });
    potWiperSlider.addEventListener('change', () => recordHistory());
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
    appState.simDirty = true;
    recordHistory();
  });

  document.getElementById('btnSnapPi5Cooler')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'pi5_cooler') return;
    const pi5 = placedParts.find((p) => p.type === 'pi5');
    if (!pi5) {
      notifyMissingTarget('Raspberry Pi 5 Needed', 'Place a Raspberry Pi 5 in the scene first.');
      return;
    }
    snapPi5CoolerOntoPi5(part, pi5);
    actions.updateInspectorValues();
    actions.renderPartsList();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnWirePi5Cooler')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'pi5_cooler') return;
    const pi5 = placedParts.find((p) => p.type === 'pi5');
    if (!pi5) {
      notifyMissingTarget('Raspberry Pi 5 Needed', 'Place a Raspberry Pi 5 in the scene first.');
      return;
    }

    snapPi5CoolerOntoPi5(part, pi5);
    scene.updateMatrixWorld(true);

    const exists = cableManager.cables.some(
      (c) =>
        (c.fromPartId === part.id && c.fromPortId === 'fan_pwm' && c.toPartId === pi5.id && c.toPortId === 'fan_pwm') ||
        (c.toPartId === part.id && c.toPortId === 'fan_pwm' && c.fromPartId === pi5.id && c.fromPortId === 'fan_pwm')
    );

    if (!exists) {
      const piWorldQuat = new THREE.Quaternion();
      pi5.group.getWorldQuaternion(piWorldQuat);
      const archOffset = new THREE.Vector3(8.0, 9.0, -2.0).applyQuaternion(piWorldQuat);
      cableManager.addCable({
        fromPartId: part.id,
        fromPortId: 'fan_pwm',
        toPartId: pi5.id,
        toPortId: 'fan_pwm',
        type: 'pwm_4pin',
        plugLength: 6.2,
        exitLead: 6.0,
        waypoints: [{ t: 0.28, offset: [archOffset.x, archOffset.y, archOffset.z] }],
      });
    }

    part.dims.fanEnabled = true;
    part._fanStateDirty = true;

    cableManager.updateAll(partsById);
    actions.updateInspectorValues();
    actions.renderPartsList();
    actions.renderCablesList();
    appState.cablesDirty = false;
    appState.simDirty = true;
    recordHistory();
  });

  document.getElementById('btnTogglePi5ArmorBase')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'pi5_cooler') return;
    const nextArmor = part.dims.includeArmorBase === false;
    part.dims.includeArmorBase = nextArmor;
    if (nextArmor && Math.abs((part.dims.h || 54.0) - 54.0) < 0.25) {
      part.dims.h = 60.0;
    } else if (!nextArmor && Math.abs((part.dims.h || 60.0) - 60.0) < 0.25) {
      part.dims.h = 54.0;
    }

    part.rebuildVisual();
    part.setSelected(true, true);

    const pi5 = placedParts.find(
      (p) =>
        p.type === 'pi5' &&
        p.mountTarget === part.mountTarget &&
        Math.hypot(p.group.position.x - part.group.position.x, p.group.position.z - part.group.position.z) < 2.0
    );
    if (pi5) {
      snapPi5CoolerOntoPi5(part, pi5);
    }

    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    appState.cablesDirty = true;
    recordHistory();
  });

  document.getElementById('btnTogglePi5Fan')?.addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'pi5_cooler') return;
    part.dims.fanEnabled = part.dims.fanEnabled === false;
    part._fanStateDirty = true;
    appState.simDirty = true;

    const state = evaluatePi5CoolerFanState(part);
    syncPi5CoolerFanUi(part);

    if (part.dims.fanEnabled && !state.spinning) {
      notifyMissingTarget(
        'Pi 5 Cooler Fan Needs 5V Power',
        state.wired
          ? `Cannot spin yet (${state.status}). Connect a 5V source + GND to Pi 5 (less than 5V causes brownout).`
          : 'Wire the cooler 4-pin PWM lead to a 5V-powered Raspberry Pi 5 first.'
      );
    }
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

  document.getElementById('btnToggleBatteryPower')?.addEventListener('click', () => {
    if (appState.selectedPart?.type === 'battery') {
      toggleBatteryPower(appState.selectedPart);
    }
  });

  document.getElementById('btnToggleAaPower').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || (part.type !== 'aa2_holder' && part.type !== 'aa4_holder')) return;
    part.dims.poweredOn = part.dims.poweredOn === false;
    part.rebuildVisual();
    part.setSelected(true, true);
    actions.refreshPortVisuals();
    actions.updateInspectorValues();
    appState.simDirty = true;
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

  Object.assign(actions, {
    syncPi5CoolerFanUi,
    updatePartAnimations,
    togglePartInteractive3D,
  });
}