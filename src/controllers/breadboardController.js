import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { DUPONT_WIRE_COLORS } from '../cables/cableCatalog.js';

export const BREADBOARD_TYPES = new Set(['breadboard400', 'breadboard830', 'breadboard170']);
export const MAX_BB_LIFT = 22.0;
const PITCH = 2.54;

export const PLUG_RULES = {
  led: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['anode', 'cathode'], label: '5mm LED' },
  resistor: { mode: 'two_hole', minMm: 7.0, maxMm: 35.0, pinYOffset: 4.0, portIds: ['lead_a', 'lead_b'], label: '1/4W Resistor' },
  capacitor: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['cap_pos', 'cap_neg'], label: 'Electrolytic Cap' },
  ceramic_cap: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['lead_a', 'lead_b'], label: 'Ceramic Cap' },

  buzzer: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'Piezo Buzzer',
    allowAllRotations: true,
    pins: [
      { portId: 'buz_pos', dx: -1.5, dz: 0 },
      { portId: 'buz_neg', dx: 1.5, dz: 0 },
    ],
    anchorShift: { dx: 1.5, dz: 0 },
  },

  esp32: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32 DevKitV1',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    pins: (() => {
      const arr = [];
      for (let i = 0; i < 15; i++) {
        arr.push({ portId: `pin_t_${i}`, dx: i - 7, dz: -4.5 });
        arr.push({ portId: `pin_b_${i}`, dx: i - 7, dz: 4.5 });
      }
      return arr;
    })(),
  },

  picow: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'Raspberry Pi Pico W',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    straddleMaxShift: 1,
    pins: (() => {
      const arr = [];
      for (let i = 0; i < 20; i++) {
        arr.push({ portId: `pin_t_${i}`, dx: i - 9.5, dz: -3.5 });
        arr.push({ portId: `pin_b_${i}`, dx: i - 9.5, dz: 3.5 });
      }
      return arr;
    })(),
  },

  nrf24: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'nRF24L01+ PA+LNA',
    allowAllRotations: true,
    allowSharedNet: true,
    halfStepX: true,
    halfStepZ: true,
    pinOffsetX: -41.0 / 2 + 2.2 + 0.5 * PITCH,
    pins: (() => {
      const ids = [
        ['gnd', 'ce', 'sck', 'miso'],
        ['vcc', 'csn', 'mosi', 'irq'],
      ];
      const arr = [];
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 4; r++) {
          arr.push({ portId: `pin_${ids[c][r]}`, dx: c - 0.5, dz: r - 1.5 });
        }
      }
      return arr;
    })(),
    anchorShift: { dx: 0.5, dz: 1.5 },
  },

  tactswitch: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'Tactile Button',
    allowAllRotations: true,
    pins: [
      { portId: 'sw_1a', dx: -1, dz: -1.5 },
      { portId: 'sw_1b', dx: 1, dz: -1.5 },
      { portId: 'sw_2a', dx: -1, dz: 1.5 },
      { portId: 'sw_2b', dx: 1, dz: 1.5 },
    ],
    anchorShift: { dx: 1, dz: 1.5 },
  },

  oled: {
    mode: 'footprint',
    pinYOffset: 3.8,
    label: '0.96" OLED',
    allowAllRotations: true,
    pinOffsetZ: -(27.8 / 2 - 2.2),
    pins: [
      { portId: 'oled_gnd', dx: -1.5, dz: 0 },
      { portId: 'oled_vcc', dx: -0.5, dz: 0 },
      { portId: 'oled_scl', dx: 0.5, dz: 0 },
      { portId: 'oled_sda', dx: 1.5, dz: 0 },
    ],
    anchorShift: { dx: 1.5, dz: 0 },
  },

  transistor: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'TO-92 Transistor',
    allowAllRotations: true,
    pins: [
      { portId: 'pin_e', dx: -1, dz: 0 },
      { portId: 'pin_b', dx: 0, dz: 0 },
      { portId: 'pin_c', dx: 1, dz: 0 },
    ],
    anchorShift: { dx: 0, dz: 0 },
  },

  potentiometer: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: '10kΩ Trim Pot',
    allowAllRotations: true,
    pins: [
      { portId: 'pot_1', dx: -1, dz: 0 },
      { portId: 'pot_w', dx: 0, dz: 0 },
      { portId: 'pot_3', dx: 1, dz: 0 },
    ],
    anchorShift: { dx: 0, dz: 0 },
  },
};

export function isBreadboardPart(part) {
  return Boolean(part && BREADBOARD_TYPES.has(part.type));
}

export function isBreadboardPluggable(part) {
  return Boolean(part && PLUG_RULES[part.type]);
}

function rotateGridOffset(dx, dz, rotSteps) {
  const s = ((rotSteps % 4) + 4) % 4;
  if (s === 0) return { x: dx, z: dz };
  if (s === 1) return { x: -dz, z: dx };
  if (s === 2) return { x: -dx, z: -dz };
  return { x: dz, z: -dx };
}

export function initBreadboardController() {
  const { scene, renderer, container, transformControls, cableManager, partsById, actions } = appState;

  const cablePickBanner = document.getElementById('cablePickBanner');
  const cablePickBannerText = document.getElementById('cablePickBannerText');
  const btnBannerRotateBB = document.getElementById('btnBannerRotateBB');
  const bannerWireColors = document.getElementById('bannerWireColors');
  const portTooltip = document.getElementById('portTooltip');

  const previewGroup = new THREE.Group();
  previewGroup.visible = false;
  scene.add(previewGroup);

  const ringGeo = new THREE.RingGeometry(0.62, 1.08, 22);
  ringGeo.rotateX(-Math.PI / 2);

  if (bannerWireColors && bannerWireColors.children.length === 0) {
    DUPONT_WIRE_COLORS.forEach((wc, idx) => {
      const dot = document.createElement('button');
      dot.className = `banner-color-dot ${wc.key === appState.activeWireColor ? 'active' : ''}`;
      dot.style.background = wc.hex;
      dot.title = `${wc.label} (Key ${idx + 1})`;
      dot.dataset.wireKey = wc.key;
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        setActiveWireColor(wc.key);
      });
      bannerWireColors.appendChild(dot);
    });
  }

  function setActiveWireColor(wireKey) {
    appState.activeWireColor = wireKey;
    if (bannerWireColors) {
      bannerWireColors.querySelectorAll('.banner-color-dot').forEach((d) => {
        d.classList.toggle('active', d.dataset.wireKey === wireKey);
      });
    }
    if (appState.pendingCableDraft?.fromPortId?.startsWith('bb_') && !appState.pendingCableDraft.harnessId) {
      appState.pendingCableDraft.cableType = wireKey;
    }
    if (appState.bbWireDraft) {
      appState.bbWireDraft.wireType = wireKey;
    }
  }

  function updateBannerExtras({ showRotate = false, showWireColors = false } = {}) {
    if (btnBannerRotateBB) btnBannerRotateBB.classList.toggle('hidden', !showRotate);
    if (bannerWireColors) bannerWireColors.classList.toggle('hidden', !showWireColors);
  }

  function setBanner(text, extras = {}) {
    cablePickBannerText.textContent = text;
    cablePickBanner.classList.remove('hidden');
    updateBannerExtras(extras);
  }

  function clearPreview() {
    while (previewGroup.children.length > 0) {
      const m = previewGroup.children[0];
      previewGroup.remove(m);
      m.material.dispose();
    }
    previewGroup.visible = false;
  }

  function showHoleRings(bbPart, holes, colorHex = 0x38bdf8) {
    clearPreview();
    if (!bbPart || !holes || holes.length === 0) return;

    bbPart.group.updateWorldMatrix(true, false);
    const worldQuat = new THREE.Quaternion();
    bbPart.group.getWorldQuaternion(worldQuat);

    holes.forEach((h) => {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        depthTest: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      const wp = new THREE.Vector3(h.x, h.y + 0.14, h.z).applyMatrix4(bbPart.group.matrixWorld);
      mesh.position.copy(wp);
      mesh.quaternion.copy(worldQuat);
      previewGroup.add(mesh);
    });
    previewGroup.visible = true;
  }

  function getHoleOccupancyMap(bbPart, excludePartId = null) {
    const map = new Map();
    if (!bbPart) return map;

    appState.placedParts.forEach((p) => {
      if (p.id === excludePartId) return;
      const m = p.dims.bbMount;
      if (m && m.breadboardId === bbPart.id && Array.isArray(m.pins)) {
        m.pins.forEach((pin) => {
          map.set(pin.holeId, { kind: 'part', partId: p.id, label: `${p.name} (${pin.portId})` });
        });
      }
    });

    cableManager.cables.forEach((c) => {
      if (c.fromPartId === bbPart.id && c.fromPortId?.startsWith('bb_')) {
        const hid = c.fromPortId.slice(3);
        map.set(hid, { kind: 'wire', cableId: c.id, label: 'Jumper Wire' });
      }
      if (c.toPartId === bbPart.id && c.toPortId?.startsWith('bb_')) {
        const hid = c.toPortId.slice(3);
        map.set(hid, { kind: 'wire', cableId: c.id, label: 'Jumper Wire' });
      }
    });

    return map;
  }

  function getBreadboardHit(raycaster, maxRadiusMm = 1.15, excludePartId = null, mainOnly = false) {
    const bbs = appState.placedParts.filter(isBreadboardPart);
    if (bbs.length === 0) return null;
    const hits = raycaster.intersectObjects(bbs.map((b) => b.visualGroup), true);
    if (hits.length === 0) return null;

    const hit = hits[0];

    const occluders = appState.placedParts
      .filter((p) => !isBreadboardPart(p) && !p.isCasePart && p.id !== excludePartId)
      .map((p) => p.visualGroup);
    if (occluders.length > 0) {
      const occHits = raycaster.intersectObjects(occluders, true);
      if (occHits.length > 0 && occHits[0].distance < hit.distance - 0.1) {
        return null;
      }
    }

    const bbPart = partsById.get(hit.object.userData.partId);
    const layout = bbPart?.getBreadboardLayout();
    if (!bbPart || !layout) return null;

    bbPart.group.updateWorldMatrix(true, false);
    const localPt = bbPart.group.worldToLocal(hit.point.clone());

    let bestHole = null;
    let bestDistSq = Infinity;
    for (const h of layout.holes) {
      if (mainOnly && h.kind !== 'main') continue;
      const dx = localPt.x - h.x;
      const dz = localPt.z - h.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestHole = h;
      }
    }
    if (!bestHole || bestDistSq > maxRadiusMm * maxRadiusMm) return null;
    return { bbPart, layout, hole: bestHole, localPt };
  }

  function findHoleAtLocalXZ(layout, targetX, targetZ, tol = 0.42) {
    for (const h of layout.holes) {
      if (Math.abs(h.x - targetX) <= tol && Math.abs(h.z - targetZ) <= tol) {
        return h;
      }
    }
    return null;
  }

  function evaluateFootprint(bbPart, layout, anchorHole, rule, rotSteps = 0, excludePartId = null, localPt = null) {
    const occMap = getHoleOccupancyMap(bbPart, excludePartId);

    let centerX;
    let centerZ;
    if (rule.requiresTrenchStraddle) {
      centerX = anchorHole.x + (rule.halfStepX ? 0.5 * PITCH : 0);
      const refZ = localPt ? localPt.z : anchorHole.z;
      const maxShift = rule.straddleMaxShift ?? 1;
      if (refZ < -2.0 * PITCH) centerZ = -maxShift * PITCH;
      else if (refZ > 2.0 * PITCH) centerZ = maxShift * PITCH;
      else centerZ = 0;
    } else {
      const shift = rule.anchorShift || { dx: 0, dz: 0 };
      const rotShift = rotateGridOffset(shift.dx, shift.dz, rotSteps);
      centerX = anchorHole.x + rotShift.x * PITCH;
      centerZ = anchorHole.z + rotShift.z * PITCH;
      if (rule.halfStepX && Math.abs(Math.round(centerX / PITCH) - centerX / PITCH) > 0.25 && !rule.anchorShift) {
        centerX += 0.5 * PITCH;
      }
      if (rule.halfStepZ && Math.abs(Math.round(centerZ / PITCH) - centerZ / PITCH) > 0.25 && !rule.anchorShift) {
        centerZ += 0.5 * PITCH;
      }
    }

    const matched = [];
    const pins = [];
    let outOfBounds = false;
    let nonMain = false;

    for (const pin of rule.pins) {
      const rOff = rotateGridOffset(pin.dx, pin.dz, rotSteps);
      const px = centerX + rOff.x * PITCH;
      const pz = centerZ + rOff.z * PITCH;
      const hole = findHoleAtLocalXZ(layout, px, pz);
      if (!hole) {
        outOfBounds = true;
        continue;
      }
      pins.push(hole);
      if (hole.kind !== 'main') {
        nonMain = true;
        continue;
      }
      matched.push({ portId: pin.portId, hole });
    }

    if (outOfBounds) {
      return { valid: false, reason: 'Pins extend past breadboard holes!', pins, matched, centerX, centerZ, rotSteps };
    }
    if (nonMain) {
      return { valid: false, reason: 'Place IC/module pins on main matrix (a–j)', pins, matched, centerX, centerZ, rotSteps };
    }

    for (const m of matched) {
      if (occMap.has(m.hole.id)) {
        const occ = occMap.get(m.hole.id);
        return {
          valid: false,
          reason: `Hole ${m.hole.id} occupied by ${occ.label}`,
          pins,
          matched,
          centerX,
          centerZ,
          rotSteps,
        };
      }
    }

    if (rule.pins.length >= 2 && !rule.allowSharedNet) {
      const usedNets = new Set();
      for (const m of matched) {
        if (usedNets.has(m.hole.netId)) {
          return {
            valid: false,
            reason: 'Shorts multiple pins into the same connected row! Press R to rotate 90°',
            pins,
            matched,
            centerX,
            centerZ,
            rotSteps,
          };
        }
        usedNets.add(m.hole.netId);
      }
    }

    return { valid: true, pins, matched, centerX, centerZ, rotSteps };
  }

  function applyMountedPose(part, bbPart, localX, localZ, yaw, pinYOffset, liftY = 0) {
    if (part.mountTarget !== bbPart.mountTarget) {
      part.mountTarget = bbPart.mountTarget;
      actions.getMountGroup(bbPart.mountTarget).attach(part.group);
    }

    bbPart.group.updateWorldMatrix(true, false);
    const bbWorldQuat = new THREE.Quaternion();
    bbPart.group.getWorldQuaternion(bbWorldQuat);

    const localPos = new THREE.Vector3(localX, bbPart.dims.h - pinYOffset + liftY, localZ);
    const worldPos = localPos.applyMatrix4(bbPart.group.matrixWorld);
    part.group.parent.updateWorldMatrix(true, false);
    part.group.parent.worldToLocal(worldPos);
    part.group.position.copy(worldPos);

    const parentWorldQuat = new THREE.Quaternion();
    part.group.parent.getWorldQuaternion(parentWorldQuat);
    const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    part.group.quaternion.copy(parentWorldQuat.invert().multiply(bbWorldQuat).multiply(yawQuat));
  }

  function seatTwoHoleComponent(part, bbPart, hole1, hole2, rule, flipped = false) {
    const hA = flipped ? hole2 : hole1;
    const hB = flipped ? hole1 : hole2;
    const p1 = new THREE.Vector3(hA.x, bbPart.dims.h, hA.z);
    const p2 = new THREE.Vector3(hB.x, bbPart.dims.h, hB.z);
    const span = p1.distanceTo(p2);

    part.dims.leadSpan = Number(span.toFixed(2));
    part.dims.pinLift = 0;
    part.dims.bbMount = {
      breadboardId: bbPart.id,
      mode: 'two_hole',
      flipped,
      pinYOffset: rule.pinYOffset ?? 4.0,
      liftY: 0,
      pins: [
        { portId: rule.portIds[0], holeId: hA.id, netId: hA.netId },
        { portId: rule.portIds[1], holeId: hB.id, netId: hB.netId },
      ],
    };
    part.rebuildVisual();
    if (appState.selectedPart === part) part.setSelected(true);

    applyMountedPose(
      part,
      bbPart,
      (p1.x + p2.x) * 0.5,
      (p1.z + p2.z) * 0.5,
      Math.atan2(-(p2.z - p1.z), p2.x - p1.x),
      rule.pinYOffset ?? 4.0,
      0
    );
  }

  function seatFootprintComponent(part, bbPart, evalRes, rule) {
    const { matched, centerX, centerZ, rotSteps } = evalRes;
    const yaw = -rotSteps * (Math.PI / 2);
    const offsetVec = new THREE.Vector3(rule.pinOffsetX || 0, 0, rule.pinOffsetZ || 0).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      yaw
    );

    part.dims.pinLift = 0;
    part.dims.bbMount = {
      breadboardId: bbPart.id,
      mode: 'footprint',
      rotSteps,
      centerX: centerX - offsetVec.x,
      centerZ: centerZ - offsetVec.z,
      yaw,
      pinYOffset: rule.pinYOffset ?? 4.0,
      liftY: 0,
      pins: matched.map((m) => ({
        portId: m.portId,
        holeId: m.hole.id,
        netId: m.hole.netId,
      })),
    };
    part.rebuildVisual();
    if (appState.selectedPart === part) part.setSelected(true);

    applyMountedPose(
      part,
      bbPart,
      centerX - offsetVec.x,
      centerZ - offsetVec.z,
      yaw,
      rule.pinYOffset ?? 4.0,
      0
    );
  }

  function getPluggedAnchorXZAndYaw(part, bbPart) {
    const m = part?.dims.bbMount;
    if (!m || !bbPart) return null;
    const layout = bbPart.getBreadboardLayout();
    if (!layout) return null;
    const rule = PLUG_RULES[part.type];
    const pinYOffset = m.pinYOffset ?? rule?.pinYOffset ?? 4.0;

    if (m.mode === 'two_hole' && Array.isArray(m.pins) && m.pins.length === 2) {
      const h1 = layout.holes.find((h) => h.id === m.pins[0].holeId);
      const h2 = layout.holes.find((h) => h.id === m.pins[1].holeId);
      if (!h1 || !h2) return null;
      return {
        localX: (h1.x + h2.x) * 0.5,
        localZ: (h1.z + h2.z) * 0.5,
        yaw: Math.atan2(-(h2.z - h1.z), h2.x - h1.x),
        pinYOffset,
      };
    }

    return {
      localX: m.centerX ?? 0,
      localZ: m.centerZ ?? 0,
      yaw: m.yaw ?? 0,
      pinYOffset,
    };
  }

  function syncPluggedPartLift(part, rawLiftY, { rebuild = true } = {}) {
    const m = part?.dims.bbMount;
    if (!m) return false;
    const bbPart = partsById.get(m.breadboardId);
    if (!bbPart) return false;
    const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
    if (!anchor) return false;

    const liftY = Math.max(0, Math.min(MAX_BB_LIFT, Number((rawLiftY || 0).toFixed(2))));
    m.liftY = liftY;
    part.dims.pinLift = liftY;

    applyMountedPose(
      part,
      bbPart,
      anchor.localX,
      anchor.localZ,
      anchor.yaw,
      anchor.pinYOffset,
      liftY
    );

    if (rebuild) {
      part.rebuildVisual();
      if (appState.selectedPart === part) part.setSelected(true);
    }
    return true;
  }

  function updatePluggedPartLiftFromWorldPos(part) {
    const m = part?.dims.bbMount;
    if (!m) return false;
    const bbPart = partsById.get(m.breadboardId);
    if (!bbPart) return false;
    const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
    if (!anchor) return false;

    part.group.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3();
    part.group.getWorldPosition(worldPos);
    bbPart.group.updateWorldMatrix(true, false);
    const bbLocal = bbPart.group.worldToLocal(worldPos);
    const rawLift = bbLocal.y - (bbPart.dims.h - anchor.pinYOffset);

    return syncPluggedPartLift(part, rawLift, { rebuild: true });
  }

  function syncPluggedPartsForBreadboard(bbPart) {
    if (!bbPart) return;
    appState.placedParts.forEach((part) => {
      const m = part.dims.bbMount;
      if (!m || m.breadboardId !== bbPart.id) return;
      const anchor = getPluggedAnchorXZAndYaw(part, bbPart);
      if (!anchor) return;
      applyMountedPose(
        part,
        bbPart,
        anchor.localX,
        anchor.localZ,
        anchor.yaw,
        anchor.pinYOffset,
        m.liftY || 0
      );
    });
  }

  function unplugPartFromBreadboard(part, liftY = 8, record = true) {
    if (!part || !part.dims.bbMount) return false;
    delete part.dims.bbMount;
    part.dims.pinLift = 0;
    part.rebuildVisual();
    part.group.position.y += liftY;
    if (appState.selectedPart === part) {
      part.setSelected(true);
      if (!appState.holeMode) {
        transformControls.showX = true;
        transformControls.showY = true;
        transformControls.showZ = true;
        transformControls.attach(part.group);
      }
    }
    actions.updateInspectorValues?.();
    actions.renderPartsList?.();
    appState.cablesDirty = true;
    if (record) recordHistory();
    return true;
  }

  function startBreadboardPlugMode(part) {
    const rule = PLUG_RULES[part?.type];
    if (!rule) return;

    const hasBreadboard = appState.placedParts.some(isBreadboardPart);
    if (!hasBreadboard) {
      alert('Place a Breadboard in the workbench first!');
      return;
    }

    actions.closePortPopup();
    actions.cancelCablePick();
    actions.cancelPlugPick();
    cancelBreadboardWireMode();
    if (appState.holeMode) actions.setHoleMode(false);
    transformControls.detach();

    appState.bbPlugDraft = {
      partId: part.id,
      rule,
      bbPartId: null,
      hole1: null,
      rotSteps: part.dims.bbMount?.rotSteps ?? 0,
      flipped: Boolean(part.dims.bbMount?.flipped),
      savedTransform: {
        mountTarget: part.mountTarget,
        pos: part.group.position.clone(),
        quat: part.group.quaternion.clone(),
        pinLift: part.dims.pinLift ?? 0,
        bbMount: part.dims.bbMount ? JSON.parse(JSON.stringify(part.dims.bbMount)) : null,
      },
      lastHoverHit: null,
    };

    if (rule.mode === 'two_hole') {
      setBanner(`Plug ${rule.label} Pin 1: Click any open breadboard hole (R to flip polarity, Esc to cancel)`, {
        showRotate: true,
      });
    } else {
      setBanner(`Plug ${rule.label}: Hover a breadboard & click a green spot (R to rotate 90°, Esc to cancel)`, {
        showRotate: true,
      });
    }
    renderer.domElement.style.cursor = 'crosshair';
  }

  function cancelBreadboardPlugMode({ restore = true } = {}) {
    const draft = appState.bbPlugDraft;
    if (!draft) return;

    if (restore && draft.savedTransform) {
      const part = partsById.get(draft.partId);
      if (part) {
        if (part.mountTarget !== draft.savedTransform.mountTarget) {
          part.mountTarget = draft.savedTransform.mountTarget;
          actions.getMountGroup(part.mountTarget).attach(part.group);
        }
        part.group.position.copy(draft.savedTransform.pos);
        part.group.quaternion.copy(draft.savedTransform.quat);
        part.dims.pinLift = draft.savedTransform.pinLift ?? 0;
        if (draft.savedTransform.bbMount) part.dims.bbMount = draft.savedTransform.bbMount;
        else delete part.dims.bbMount;
      }
    }

    appState.bbPlugDraft = null;
    clearPreview();
    cablePickBanner.classList.add('hidden');
    updateBannerExtras();
    portTooltip.classList.add('hidden');
    renderer.domElement.style.cursor = 'default';

    if (appState.selectedPart && !appState.holeMode) {
      actions.selectPart(appState.selectedPart);
    }
  }

  function startBreadboardWireMode(wireType = null) {
    const hasBreadboard = appState.placedParts.some(isBreadboardPart);
    if (!hasBreadboard) {
      alert('Place a Breadboard in the workbench first!');
      return;
    }
    const chosen = wireType || appState.activeWireColor || 'dupont_red';
    setActiveWireColor(chosen);

    actions.closePortPopup();
    actions.cancelCablePick();
    actions.cancelPlugPick();
    cancelBreadboardPlugMode({ restore: true });
    if (appState.holeMode) actions.setHoleMode(false);
    transformControls.detach();

    appState.bbWireDraft = { wireType: chosen };
    setBanner('Jumper Wire: Click any open breadboard hole to start wire (Keys 1–6 change color)', {
      showWireColors: true,
    });
    renderer.domElement.style.cursor = 'crosshair';
  }

  function cancelBreadboardWireMode() {
    if (!appState.bbWireDraft) return;
    appState.bbWireDraft = null;
    clearPreview();
    cablePickBanner.classList.add('hidden');
    updateBannerExtras();
    portTooltip.classList.add('hidden');
    renderer.domElement.style.cursor = 'default';
  }

  function updateFootprintLivePreview(hit, draft) {
    const part = partsById.get(draft.partId);
    if (!part || !hit) return;
    const { bbPart, layout, hole, localPt } = hit;
    const rule = draft.rule;

    const evalRes = evaluateFootprint(bbPart, layout, hole, rule, draft.rotSteps, part.id, localPt);
    const ringColor = evalRes.valid ? 0x22c55e : 0xef4444;
    showHoleRings(bbPart, evalRes.pins.length > 0 ? evalRes.pins : [hole], ringColor);

    if (evalRes.centerX != null && evalRes.centerZ != null) {
      const yaw = -draft.rotSteps * (Math.PI / 2);
      const offsetVec = new THREE.Vector3(rule.pinOffsetX || 0, 0, rule.pinOffsetZ || 0).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        yaw
      );
      applyMountedPose(
        part,
        bbPart,
        evalRes.centerX - offsetVec.x,
        evalRes.centerZ - offsetVec.z,
        yaw,
        rule.pinYOffset ?? 4.0,
        0
      );
    }

    portTooltip.textContent = evalRes.valid
      ? `Seat ${rule.label} at ${hole.label} (${draft.rotSteps * 90}° — R to rotate)`
      : evalRes.reason;
    renderer.domElement.style.cursor = evalRes.valid ? 'pointer' : 'not-allowed';
  }

  function handleBreadboardPointerMove(e, raycaster) {
    const rect = container.getBoundingClientRect();

    if (appState.bbPlugDraft) {
      const draft = appState.bbPlugDraft;
      const isStraddle = Boolean(draft.rule.requiresTrenchStraddle);
      const hit = getBreadboardHit(raycaster, isStraddle ? 5.5 : 1.8, draft.partId, isStraddle);
      draft.lastHoverHit = hit;
      if (!hit) {
        clearPreview();
        portTooltip.classList.add('hidden');
        renderer.domElement.style.cursor = 'crosshair';
        return true;
      }

      const { bbPart, hole } = hit;
      const rule = draft.rule;
      const occMap = getHoleOccupancyMap(bbPart, draft.partId);

      if (rule.mode === 'two_hole') {
        if (!draft.hole1) {
          const occupied = occMap.has(hole.id);
          showHoleRings(bbPart, [hole], occupied ? 0xef4444 : 0x22c55e);
          portTooltip.textContent = occupied
            ? `${hole.label} occupied by ${occMap.get(hole.id).label}`
            : `Pin 1 (${draft.flipped ? '-' : '+'}): ${hole.label}`;
          renderer.domElement.style.cursor = occupied ? 'not-allowed' : 'pointer';
        } else if (draft.bbPartId !== bbPart.id) {
          showHoleRings(bbPart, [hole], 0xef4444);
          portTooltip.textContent = 'Both pins must be on the same breadboard!';
          renderer.domElement.style.cursor = 'not-allowed';
        } else {
          const dist = Math.hypot(hole.x - draft.hole1.x, hole.z - draft.hole1.z);
          const sameHole = hole.id === draft.hole1.id;
          const occupied = occMap.has(hole.id);
          const tooShort = dist < rule.minMm;
          const tooFar = dist > rule.maxMm;
          const valid = !sameHole && !occupied && !tooShort && !tooFar;

          showHoleRings(bbPart, [draft.hole1, hole], valid ? 0x22c55e : 0xef4444);
          if (sameHole) portTooltip.textContent = 'Pick a different hole for Pin 2!';
          else if (occupied) portTooltip.textContent = `${hole.label} occupied by ${occMap.get(hole.id).label}`;
          else if (tooShort) portTooltip.textContent = `Too close! (${dist.toFixed(1)}mm — needs ≥ ${rule.minMm}mm)`;
          else if (tooFar) portTooltip.textContent = `Too far! (${dist.toFixed(1)}mm — max ${rule.maxMm}mm)`;
          else portTooltip.textContent = `Valid span: ${dist.toFixed(2)}mm (${hole.label})`;
          renderer.domElement.style.cursor = valid ? 'pointer' : 'not-allowed';
        }
      } else {
        updateFootprintLivePreview(hit, draft);
      }

      portTooltip.style.left = `${e.clientX - rect.left}px`;
      portTooltip.style.top = `${e.clientY - rect.top}px`;
      portTooltip.classList.remove('hidden');
      return true;
    }

    if (appState.pendingCableDraft?.toKind === 'dupont') {
      const hit = getBreadboardHit(raycaster, 1.15);
      if (!hit) {
        clearPreview();
        return false;
      }
      const occMap = getHoleOccupancyMap(hit.bbPart);
      const isSelf =
        appState.pendingCableDraft.fromPartId === hit.bbPart.id &&
        appState.pendingCableDraft.fromPortId === `bb_${hit.hole.id}`;
      const occ = occMap.get(hit.hole.id);
      const valid = !isSelf && !occ;

      showHoleRings(hit.bbPart, [hit.hole], valid ? 0x38bdf8 : 0xef4444);
      portTooltip.textContent = isSelf
        ? 'Source Hole (Click another hole or pin)'
        : occ
          ? `${hit.hole.label} occupied by ${occ.label}`
          : `Plug Jumper Wire → ${hit.bbPart.name}: ${hit.hole.label}`;
      portTooltip.style.left = `${e.clientX - rect.left}px`;
      portTooltip.style.top = `${e.clientY - rect.top}px`;
      portTooltip.classList.remove('hidden');
      renderer.domElement.style.cursor = valid ? 'pointer' : 'not-allowed';
      return true;
    }

    if (!appState.holeMode && !appState.pendingPlugDraft && !appState.popupSource) {
      const hit = getBreadboardHit(raycaster, 1.08);
      if (!hit) {
        clearPreview();
        if (appState.bbWireDraft) {
          portTooltip.classList.add('hidden');
          renderer.domElement.style.cursor = 'crosshair';
          return true;
        }
        return false;
      }

      const occMap = getHoleOccupancyMap(hit.bbPart);
      const occ = occMap.get(hit.hole.id);

      if (occ) {
        clearPreview();
        portTooltip.textContent = `${hit.hole.label} — Occupied (${occ.label})`;
        portTooltip.style.left = `${e.clientX - rect.left}px`;
        portTooltip.style.top = `${e.clientY - rect.top}px`;
        portTooltip.classList.remove('hidden');
        renderer.domElement.style.cursor = 'default';
        return true;
      }

      showHoleRings(hit.bbPart, [hit.hole], 0x38bdf8);
      portTooltip.textContent = `${hit.bbPart.name}: ${hit.hole.label} (Click to start jumper wire)`;
      portTooltip.style.left = `${e.clientX - rect.left}px`;
      portTooltip.style.top = `${e.clientY - rect.top}px`;
      portTooltip.classList.remove('hidden');
      renderer.domElement.style.cursor = 'pointer';
      return true;
    }

    clearPreview();
    return false;
  }

  function handleBreadboardPointerUp(e, raycaster) {
    if (e.button !== 0) return false;

    if (appState.pendingCableDraft?.toKind === 'dupont') {
      const hit = getBreadboardHit(raycaster, 1.15);
      if (!hit) return false;
      const occMap = getHoleOccupancyMap(hit.bbPart);
      if (occMap.has(hit.hole.id)) return true;
      const holePort = hit.bbPart.ensureBreadboardHolePort(hit.hole);
      clearPreview();
      actions.completeCableToPort(hit.bbPart.id, holePort.id, 'dupont');
      return true;
    }

    if (appState.bbPlugDraft) {
      const draft = appState.bbPlugDraft;
      const isStraddle = Boolean(draft.rule.requiresTrenchStraddle);
      const hit = getBreadboardHit(raycaster, isStraddle ? 5.5 : 1.8, draft.partId, isStraddle);
      if (!hit) {
        cancelBreadboardPlugMode({ restore: true });
        return true;
      }

      const part = partsById.get(draft.partId);
      if (!part) {
        cancelBreadboardPlugMode({ restore: true });
        return true;
      }

      const { bbPart, layout, hole, localPt } = hit;
      const rule = draft.rule;
      const occMap = getHoleOccupancyMap(bbPart, part.id);

      if (rule.mode === 'two_hole') {
        if (!draft.hole1) {
          if (occMap.has(hole.id)) return true;
          draft.bbPartId = bbPart.id;
          draft.hole1 = hole;
          setBanner(
            `Plug ${rule.label} Pin 2: Click a green hole within ${rule.minMm}–${rule.maxMm}mm (R to flip, Esc to cancel)`,
            { showRotate: true }
          );
          showHoleRings(bbPart, [hole], 0x22c55e);
          return true;
        }

        if (draft.bbPartId !== bbPart.id || occMap.has(hole.id)) return true;
        const dist = Math.hypot(hole.x - draft.hole1.x, hole.z - draft.hole1.z);
        if (hole.id === draft.hole1.id || dist < rule.minMm || dist > rule.maxMm) {
          return true;
        }

        seatTwoHoleComponent(part, bbPart, draft.hole1, hole, rule, draft.flipped);
        cancelBreadboardPlugMode({ restore: false });
        actions.selectPart(part);
        actions.refreshPortVisuals();
        appState.cablesDirty = true;
        recordHistory();
        return true;
      }

      const evalRes = evaluateFootprint(bbPart, layout, hole, rule, draft.rotSteps, part.id, localPt);
      if (!evalRes.valid) return true;

      seatFootprintComponent(part, bbPart, evalRes, rule);
      cancelBreadboardPlugMode({ restore: false });
      actions.selectPart(part);
      actions.refreshPortVisuals();
      appState.cablesDirty = true;
      recordHistory();
      return true;
    }

    if (!appState.holeMode && !appState.pendingPlugDraft && !appState.popupSource) {
      const hit = getBreadboardHit(raycaster, 1.08);
      if (!hit) return false;

      const occMap = getHoleOccupancyMap(hit.bbPart);
      if (occMap.has(hit.hole.id)) return true;

      const wireType = appState.bbWireDraft?.wireType || appState.activeWireColor || 'dupont_red';
      const holePort = hit.bbPart.ensureBreadboardHolePort(hit.hole);
      appState.bbWireDraft = null;
      clearPreview();
      actions.selectPart(null);
      actions.selectCable(null);
      transformControls.detach();

      appState.pendingCableDraft = {
        mode: 'new',
        fromPartId: hit.bbPart.id,
        fromPortId: holePort.id,
        cableType: wireType,
        toKind: 'dupont',
        label: 'DuPont Jumper Wire',
      };
      setBanner(`Jumper Wire from ${hit.hole.label}: Click a 2nd open hole or green GPIO/ESP32 pin (Keys 1–6 color)`, {
        showWireColors: true,
      });
      actions.refreshPortVisuals();
      return true;
    }

    return false;
  }

  function rotateBreadboardDraft() {
    const draft = appState.bbPlugDraft;
    if (!draft) return false;
    const rule = draft.rule;

    if (rule.mode === 'two_hole') {
      draft.flipped = !draft.flipped;
      return true;
    }

    if (Array.isArray(rule.allowRotSteps) && rule.allowRotSteps.length > 0) {
      const idx = rule.allowRotSteps.indexOf(draft.rotSteps);
      draft.rotSteps = rule.allowRotSteps[(idx + 1) % rule.allowRotSteps.length];
    } else {
      draft.rotSteps = (draft.rotSteps + 1) % 4;
    }

    if (draft.lastHoverHit) {
      updateFootprintLivePreview(draft.lastHoverHit, draft);
    }
    return true;
  }

  if (btnBannerRotateBB) {
    btnBannerRotateBB.addEventListener('click', (e) => {
      e.stopPropagation();
      rotateBreadboardDraft();
    });
  }

  Object.assign(actions, {
    startBreadboardPlugMode,
    cancelBreadboardPlugMode,
    startBreadboardWireMode,
    cancelBreadboardWireMode,
    handleBreadboardPointerMove,
    handleBreadboardPointerUp,
    rotateBreadboardDraft,
    syncPluggedPartsForBreadboard,
    syncPluggedPartLift,
    updatePluggedPartLiftFromWorldPos,
    unplugPartFromBreadboard,
    setActiveWireColor,
    updateBannerExtras,
  });
}