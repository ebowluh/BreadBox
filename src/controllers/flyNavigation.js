// src/controllers/flyNavigation.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { matchesKeybind, matchesFlyKey, normalizeSingleKey } from '../core/settings.js';

const FLY_ACTIONS = ['flyForward', 'flyBackward', 'flyLeft', 'flyRight', 'flyUp', 'flyDown'];

export function createFlyNavigation() {
  const { renderer, camera, orbitControls, transformControls, actions } = appState;

  const flyKeys = new Set();
  let rmbDown = false;
  let rmbUsedForFly = false;
  let flyMouseLooking = false;
  let flyLookDragged = false;
  let lastLookPos = { x: 0, y: 0 };
  const flyEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _move = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);

  function isKeyAssignedToFly(normKey) {
    if (FLY_ACTIONS.some((act) => matchesFlyKey(normKey, act))) return true;
    return normKey === 'e' || normKey === 'q';
  }

  function isFlyActionPressed(actionId, fallbackKey = null) {
    for (const k of flyKeys) {
      if (matchesFlyKey(k, actionId)) return true;
    }
    if (fallbackKey && flyKeys.has(fallbackKey) && !FLY_ACTIONS.some((act) => matchesFlyKey(fallbackKey, act))) {
      return true;
    }
    return false;
  }

  function syncOrbitTargetFromCamera() {
    const dist = Math.max(80, Math.min(420, camera.position.distanceTo(orbitControls.target) || 220));
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    orbitControls.target.copy(camera.position).addScaledVector(_fwd, dist);
  }

  function setCameraMode(mode) {
    const next = mode === 'fly' ? 'fly' : 'orbit';
    if (appState.cameraMode === next) return;
    appState.cameraMode = next;

    if (next === 'fly') {
      flyEuler.setFromQuaternion(camera.quaternion, 'YXZ');
      orbitControls.enabled = false;
    } else {
      flyKeys.clear();
      flyMouseLooking = false;
      flyLookDragged = false;
      rmbUsedForFly = false;
      syncOrbitTargetFromCamera();
      orbitControls.enabled = !transformControls.dragging;
    }

    actions.syncSceneSettingsUi?.();
  }

  function setFlySpeed(speed) {
    appState.flySpeed = Math.max(40, Math.min(800, Number(speed) || 220));
    actions.syncSceneSettingsUi?.();
  }

  function isTempRmbFlyActive() {
    return appState.cameraMode === 'orbit' && rmbDown && rmbUsedForFly;
  }

  function isFlyControlsActive() {
    return appState.cameraMode === 'fly' || isTempRmbFlyActive();
  }

  function updateCameraFly(dt) {
    if (!isFlyControlsActive()) return;

    let fwdAmt = 0;
    let rightAmt = 0;
    let upAmt = 0;

    if (isFlyActionPressed('flyForward')) fwdAmt += 1;
    if (isFlyActionPressed('flyBackward')) fwdAmt -= 1;
    if (isFlyActionPressed('flyRight')) rightAmt += 1;
    if (isFlyActionPressed('flyLeft')) rightAmt -= 1;
    if (isFlyActionPressed('flyUp', 'e')) upAmt += 1;
    if (isFlyActionPressed('flyDown', 'q')) upAmt -= 1;

    if (fwdAmt === 0 && rightAmt === 0 && upAmt === 0) return;

    const boost = flyKeys.has('shift') ? 2.4 : 1.0;
    const speed = (appState.flySpeed || 220) * boost * dt;

    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();

    _move.set(0, 0, 0);
    _move.addScaledVector(_fwd, fwdAmt);
    _move.addScaledVector(_right, rightAmt);
    _move.addScaledVector(_worldUp, upAmt);

    if (_move.lengthSq() > 0) {
      _move.normalize().multiplyScalar(speed);
      camera.position.add(_move);
      return true;
    }
    return false;
  }

  function snapCameraToView(pos, target) {
    camera.position.set(...pos);
    orbitControls.target.set(...target);
    camera.lookAt(...target);
    flyEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    appState.renderDirty = true;
  }

  document.getElementById('btnCamIso').addEventListener('click', () => {
    snapCameraToView([220, 210, 260], [0, 50, 0]);
  });
  document.getElementById('btnCamTop').addEventListener('click', () => {
    snapCameraToView([0, 340, 1], [0, 40, 0]);
  });
  document.getElementById('btnCamFront').addEventListener('click', () => {
    snapCameraToView([0, 100, 320], [0, 60, 0]);
  });
  document.getElementById('btnCamSide').addEventListener('click', () => {
    snapCameraToView([320, 90, 0], [0, 60, 0]);
  });

  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      if (appState.currentView !== 'workbench') return;
      if (appState.cameraMode === 'fly') {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        setFlySpeed(Math.round((appState.flySpeed || 220) * factor));
      }
    },
    { passive: false }
  );

  function handlePointerDown(e) {
    if (e.button === 2) {
      rmbDown = true;
      rmbUsedForFly = false;
      flyLookDragged = false;
    }

    if (appState.cameraMode === 'fly' && !appState.holeMode && !transformControls.dragging) {
      if (e.button === 2 || e.button === 0) {
        flyMouseLooking = true;
        flyLookDragged = false;
        lastLookPos = { x: e.clientX, y: e.clientY };
        flyEuler.setFromQuaternion(camera.quaternion, 'YXZ');
      }
    } else if (e.button === 2) {
      lastLookPos = { x: e.clientX, y: e.clientY };
    }
  }

  function handlePointerMove(e) {
    if ((flyMouseLooking || isTempRmbFlyActive()) && !transformControls.dragging) {
      const dx = e.clientX - lastLookPos.x;
      const dy = e.clientY - lastLookPos.y;
      lastLookPos = { x: e.clientX, y: e.clientY };
      if (Math.hypot(dx, dy) > 0) {
        flyLookDragged = true;
        const sens = 0.0028;
        flyEuler.y -= dx * sens;
        flyEuler.x = Math.max(-1.48, Math.min(1.48, flyEuler.x - dy * sens));
        camera.quaternion.setFromEuler(flyEuler);
        appState.renderDirty = true;
      }
      renderer.domElement.style.cursor = 'grabbing';
      return true;
    }
    return false;
  }

  function handlePointerUp(e) {
    if (e.button === 2) {
      rmbDown = false;
      if (rmbUsedForFly) {
        rmbUsedForFly = false;
        flyLookDragged = false;
        if (appState.cameraMode === 'orbit') {
          syncOrbitTargetFromCamera();
          orbitControls.enabled = !transformControls.dragging;
        }
        flyKeys.clear();
        e.stopPropagation();
        return true;
      }
    }
    if (flyMouseLooking && (e.button === 0 || e.button === 2)) {
      flyMouseLooking = false;
    }
    return false;
  }

  function handleKeyDown(k, e) {
    const normKey = normalizeSingleKey(k);
    if (normKey === 'shift') {
      flyKeys.add('shift');
      return false;
    }
    if (matchesKeybind(e, 'toggleFly')) {
      e.preventDefault();
      setCameraMode(appState.cameraMode === 'fly' ? 'orbit' : 'fly');
      return true;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && isKeyAssignedToFly(normKey)) {
      if (appState.cameraMode === 'fly') {
        e.preventDefault();
        flyKeys.add(normKey);
        return true;
      }
      if (rmbDown) {
        e.preventDefault();
        if (!rmbUsedForFly) {
          rmbUsedForFly = true;
          flyEuler.setFromQuaternion(camera.quaternion, 'YXZ');
          orbitControls.enabled = false;
        }
        flyKeys.add(normKey);
        return true;
      }
    }
    return false;
  }

  function handleKeyUp(k) {
    const normKey = normalizeSingleKey(k);
    flyKeys.delete(normKey);
    if (normKey === 'shift') flyKeys.delete('shift');
  }

  function handleBlur() {
    flyKeys.clear();
    rmbDown = false;
    rmbUsedForFly = false;
    flyMouseLooking = false;
    flyLookDragged = false;
    if (appState.cameraMode === 'orbit') {
      orbitControls.enabled = !transformControls.dragging;
    }
  }

  return {
    setCameraMode,
    setFlySpeed,
    updateCameraFly,
    isTempRmbFlyActive,
    wasFlyDragged: () => flyLookDragged,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleKeyDown,
    handleKeyUp,
    handleBlur,
  };
}