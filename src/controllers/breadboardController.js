import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { DUPONT_WIRE_COLORS } from '../cables/cableCatalog.js';
import {
  BREADBOARD_TYPES,
  MAX_BB_LIFT,
  PLUG_RULES,
  isBreadboardPart,
  isBreadboardPluggable,
} from './breadboardPlugRules.js';
import {
  getHoleOccupancyMap,
  getBreadboardHit,
  evaluateFootprint,
  applyMountedPose,
  seatTwoHoleComponent,
  seatFootprintComponent,
  syncPluggedPartLift,
  updatePluggedPartLiftFromWorldPos,
  syncPluggedPartsForBreadboard,
  unplugPartFromBreadboard,
} from './breadboardPlacement.js';

export { BREADBOARD_TYPES, MAX_BB_LIFT, PLUG_RULES, isBreadboardPart, isBreadboardPluggable };

export function initBreadboardController() {
  const { scene, renderer, container, transformControls, partsById, actions } = appState;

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