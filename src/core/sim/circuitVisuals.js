// src/core/sim/circuitVisuals.js
import * as THREE from 'three';
import { appState } from '../state.js';
import { MIN_ACTIVE_AMPS } from './circuitModels.js';
import { solveCircuitNow } from './circuitSolver.js';

/**
 * Watts -> Color ramp:
 * - Static energized (0 A): muted warm sand/amber (#b8a876)
 * - Micro-watts (<0.08W): soft sage-mint (#6ee7b7 -> #9ce384)
 * - Moderate watts (0.08W–3.5W, e.g. ~3W): greenish-yellow (#b9e54b -> #d8de42)
 * - High watts (3.5W–15W, e.g. 5V @ 3A = 15W): gold -> vivid orange (#eab308 -> #f97316)
 * - Overload / Short (>18W or fault): hot red-orange -> crimson (#ef4444)
 */
export function wattsToFlowColor(watts, { energized = false, fault = false, currentAmps = 0 } = {}) {
  const c = new THREE.Color();
  if (fault) {
    return c.setHex(0xef4444);
  }
  const absW = Math.abs(watts || 0);
  const absI = Math.abs(currentAmps || 0);
  if (absI < MIN_ACTIVE_AMPS) {
    return energized ? c.setHex(0xb8a876) : c.setHex(0x2a2d34);
  }

  const cSage = new THREE.Color(0x74dfa2);
  const cGrnYel = new THREE.Color(0xc4e64a);
  const cGold = new THREE.Color(0xebb02d);
  const cOrange = new THREE.Color(0xf97316);
  const cRed = new THREE.Color(0xef4444);

  if (absW <= 0.08) {
    const t = Math.min(1, absW / 0.08);
    return c.copy(cSage).lerp(cGrnYel, t * 0.45);
  }
  if (absW <= 3.5) {
    const t = (absW - 0.08) / (3.5 - 0.08);
    return c.copy(cSage).lerp(cGrnYel, 0.45 + t * 0.55);
  }
  if (absW <= 9.0) {
    const t = (absW - 3.5) / (9.0 - 3.5);
    return c.copy(cGrnYel).lerp(cGold, t);
  }
  if (absW <= 16.0) {
    const t = (absW - 9.0) / (16.0 - 9.0);
    return c.copy(cGold).lerp(cOrange, t);
  }
  const t = Math.min(1, (absW - 16.0) / 14.0);
  return c.copy(cOrange).lerp(cRed, t);
}

export function voltsToFlowSpeed(absVolts, absAmps = null) {
  const v = Math.abs(absVolts || 0);
  if (v < 0.12) return 0;
  const vBase = 14 + Math.min(14, v) * 11.5;
  if (absAmps == null) return vBase;
  const absI = Math.abs(absAmps);
  if (absI < MIN_ACTIVE_AMPS) return 0;
  const ma = absI * 1000;
  const iScale = Math.max(0.22, Math.min(1.3, 0.22 + Math.log10(1 + ma * 12) * 0.27));
  return vBase * iScale;
}

const FLOW_CORE_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOW_CORE_FRAGMENT = `
  uniform vec3 uColor;
  uniform float uPhase;
  uniform float uDirection;
  uniform float uLengthMm;
  uniform float uActive;
  uniform float uEnergized;
  uniform float uFault;
  uniform float uOpacityScale;
  varying vec2 vUv;

  void main() {
    float dist = vUv.x * max(1.0, uLengthMm);
    vec3 col = uColor;
    float alpha = 0.0;

    if (uActive > 0.5) {
      float period = 6.2;
      float p = fract((dist - uPhase * uDirection) / period);
      float dotShape = smoothstep(0.08, 0.34, p) * (1.0 - smoothstep(0.62, 0.88, p));
      float baseLine = 0.28;
      float boost = dotShape * 0.72;
      alpha = (baseLine + boost) * uOpacityScale;
      col = mix(uColor * 0.72, uColor * 1.48, dotShape);
      if (uFault > 0.5) {
        float flash = 0.72 + 0.28 * sin(uPhase * 0.18);
        alpha *= flash;
        col *= 1.25;
      }
    } else if (uEnergized > 0.5) {
      float p = fract(dist / 6.2);
      float dotShape = smoothstep(0.22, 0.44, p) * (1.0 - smoothstep(0.56, 0.78, p));
      alpha = (0.24 + dotShape * 0.54) * uOpacityScale;
      col = mix(uColor * 0.85, uColor * 1.25, dotShape);
    } else {
      discard;
    }

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
  }
`;

export function createFlowCoreShaderMaterial(initial = {}) {
  const hasStencilRef = initial.stencilRef != null;
  const mat = new THREE.ShaderMaterial({
    vertexShader: FLOW_CORE_VERTEX,
    fragmentShader: FLOW_CORE_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(initial.colorHex ?? 0x74dfa2) },
      uPhase: { value: 0 },
      uDirection: { value: initial.direction ?? 1 },
      uLengthMm: { value: Math.max(1, initial.lengthMm ?? 20) },
      uActive: { value: initial.active ? 1 : 0 },
      uEnergized: { value: initial.energized ? 1 : 0 },
      uFault: { value: initial.fault ? 1 : 0 },
      uOpacityScale: { value: initial.opacityScale ?? 1.0 },
    },
    transparent: true,
    depthTest: initial.depthTest ?? false,
    depthWrite: false,
    blending: THREE.NormalBlending,
    stencilWrite: hasStencilRef,
    stencilRef: initial.stencilRef ?? 0,
    stencilFunc: hasStencilRef ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.KeepStencilOp,
  });
  return mat;
}

export function configureXrayFlowMesh(mesh, stencilRef = 1) {
  mesh.renderOrder = stencilRef === 2 ? 9 : 10;
  mesh.raycast = () => {};
  mesh.onBeforeRender = (renderer, _scene, _camera, _geo, mat) => {
    const hasStencil = Boolean(renderer?.getContext?.()?.getContextAttributes?.()?.stencil);
    if (mat.stencilWrite !== hasStencil) {
      mat.stencilWrite = hasStencil;
    }
  };
}

export function applyFlowStateToShader(mat, state, timePhaseOverride = null) {
  if (!mat?.uniforms) return;
  const col = wattsToFlowColor(state.watts, {
    energized: state.energized,
    fault: state.fault,
    currentAmps: state.currentAmps,
  });
  mat.uniforms.uColor.value.copy(col);
  mat.uniforms.uDirection.value = state.direction >= 0 ? 1 : -1;
  mat.uniforms.uActive.value = Math.abs(state.currentAmps || 0) >= MIN_ACTIVE_AMPS ? 1 : 0;
  mat.uniforms.uEnergized.value = state.energized ? 1 : 0;
  mat.uniforms.uFault.value = state.fault ? 1 : 0;
  if (state.lengthMm != null) {
    mat.uniforms.uLengthMm.value = Math.max(1, state.lengthMm);
  }
  if (timePhaseOverride != null) {
    mat.uniforms.uPhase.value = timePhaseOverride;
  }
}

// --- REALISTIC WISPY SMOKE PLUME POOL ---
const smokeState = {
  group: null,
  puffs: [],
  tex: null,
};

function createSmokeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const lobes = [
    { x: 64, y: 64, r: 54, a: 0.48 },
    { x: 50, y: 54, r: 36, a: 0.32 },
    { x: 78, y: 58, r: 34, a: 0.28 },
    { x: 60, y: 78, r: 38, a: 0.26 },
  ];
  lobes.forEach((l) => {
    const grad = ctx.createRadialGradient(l.x, l.y, l.r * 0.06, l.x, l.y, l.r);
    grad.addColorStop(0, `rgba(225, 222, 214, ${l.a})`);
    grad.addColorStop(0.45, `rgba(185, 180, 172, ${l.a * 0.55})`);
    grad.addColorStop(1, 'rgba(150, 146, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ensureSmokeGroup() {
  if (!appState.scene) return null;
  if (!smokeState.group) {
    smokeState.group = new THREE.Group();
    smokeState.group.name = 'BreadBoxSimSmoke';
    smokeState.tex = createSmokeTexture();
    appState.scene.add(smokeState.group);
  }
  return smokeState.group;
}

function spawnSmokePuff(worldPos) {
  const grp = ensureSmokeGroup();
  if (!grp || smokeState.puffs.length > 48) return;
  const mat = new THREE.SpriteMaterial({
    map: smokeState.tex,
    color: 0xbcb6ac,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    rotation: Math.random() * Math.PI * 2,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.copy(worldPos);
  sprite.position.x += (Math.random() - 0.5) * 1.4;
  sprite.position.z += (Math.random() - 0.5) * 1.4;
  sprite.scale.setScalar(2.4 + Math.random() * 1.2);
  sprite.raycast = () => {};
  grp.add(sprite);

  smokeState.puffs.push({
    sprite,
    age: 0,
    maxAge: 1.7 + Math.random() * 1.0,
    vx: (Math.random() - 0.5) * 2.4,
    vy: 8.5 + Math.random() * 4.5,
    vz: (Math.random() - 0.5) * 2.4,
    rotSpeed: (Math.random() - 0.5) * 1.1,
    swayPhase: Math.random() * Math.PI * 2,
    startScale: sprite.scale.x,
  });
}

function updateSmokeParticles(dt) {
  for (let i = smokeState.puffs.length - 1; i >= 0; i--) {
    const p = smokeState.puffs[i];
    p.age += dt;
    if (p.age >= p.maxAge) {
      smokeState.group?.remove(p.sprite);
      p.sprite.material.dispose();
      smokeState.puffs.splice(i, 1);
      continue;
    }
    const t = p.age / p.maxAge;
    const sway = Math.sin(p.swayPhase + p.age * 3.4) * 1.6;
    p.sprite.position.x += (p.vx + sway) * dt;
    p.sprite.position.y += p.vy * (1 - t * 0.35) * dt;
    p.sprite.position.z += (p.vz - sway * 0.6) * dt;
    p.sprite.scale.setScalar(p.startScale + t * 8.5);
    p.sprite.material.rotation += p.rotSpeed * dt;
    const fadeIn = Math.min(1, t * 5.0);
    const fadeOut = (1 - t) * (1 - t);
    p.sprite.material.opacity = 0.38 * fadeIn * fadeOut;
  }
}

function getSmokeOrigin(part) {
  const pos = new THREE.Vector3();
  part.group.updateWorldMatrix(true, false);
  part.group.getWorldPosition(pos);
  if (part.type === 'led') {
    pos.y += 11.2;
  } else {
    pos.y += Math.max(2.0, (part.dims?.h || 6) * 0.72);
  }
  return pos;
}

export function resetFriedParts() {
  appState.placedParts.forEach((p) => {
    delete p._simFried;
    delete p._simFryReason;
    delete p._simThermal;
    delete p._simCapV;
    delete p._simSmokeRemaining;
    if (p._simAppliedChar) {
      delete p._simAppliedChar;
      p.rebuildVisual();
      if (appState.selectedParts.includes(p)) {
        p.setSelected(true, appState.selectedPart === p);
      }
    }
  });
  appState.simDirty = true;
}

function applyPartElectricalVisuals(part, sim, dt, timeSec) {
  if (!part?.visualGroup || part.isHidden || part.isCasePart) return;
  const vg = part.visualGroup;
  const ud = vg.userData;

  if (sim?.fried && (part._simSmokeRemaining || 0) > 0) {
    part._simSmokeRemaining -= dt;
    part._simSmokeTimer = (part._simSmokeTimer || 0) - dt;
    if (part._simSmokeTimer <= 0) {
      part._simSmokeTimer = 0.09 + Math.random() * 0.09;
      spawnSmokePuff(getSmokeOrigin(part));
    }
  }

  if (sim?.fried && !part._simAppliedChar && part.type !== 'led') {
    part._simAppliedChar = true;
    vg.traverse((obj) => {
      if (!obj.isMesh || obj === part.selectionOutline || !obj.material) return;
      if (obj.material.userData?.shared) return;
      if (obj.material.color) {
        obj.material.color.lerp(new THREE.Color(0x1e1a18), 0.72);
      }
      if (obj.material.emissive) {
        obj.material.emissive.setHex(0x000000);
        obj.material.emissiveIntensity = 0;
      }
    });
  }

  // 1. LED Real Light Source, Die Illumination & Realistic Burnout
  if (part.type === 'led' && ud.ledDieMat && ud.ledEpoxyMat) {
    const colHex = part.dims.color || '#ef4444';

    if (sim?.fried) {
      if (!part._simAppliedChar) {
        part._simAppliedChar = true;
        ud.ledDieMat.color.setHex(0x141212);
        ud.ledDieMat.emissive.setHex(0x000000);
        ud.ledDieMat.emissiveIntensity = 0;
        ud.ledEpoxyMat.color.lerp(new THREE.Color(0x3b312c), 0.62);
        ud.ledEpoxyMat.emissive.setHex(0x000000);
        ud.ledEpoxyMat.emissiveIntensity = 0;
        ud.ledEpoxyMat.roughness = 0.44;
        ud.ledEpoxyMat.opacity = 0.72;
        if (ud.ledCharCore) ud.ledCharCore.visible = true;
      }
      if (ud.ledLight) {
        ud.ledLight.intensity = 0;
        ud.ledLight.visible = false;
      }
    } else if (!appState.simPowerEnabled) {
      ud.ledDieMat.color.set(colHex);
      ud.ledDieMat.emissive.set(colHex);
      ud.ledDieMat.emissiveIntensity = 0.01;
      ud.ledEpoxyMat.emissiveIntensity = 0;
      if (ud.ledCharCore) ud.ledCharCore.visible = false;
      if (ud.ledLight) {
        ud.ledLight.intensity = 0;
        ud.ledLight.visible = false;
      }
    } else {
      const b = sim?.brightness || 0;
      const overheat = sim?.overheat || 0;
      // Only sputter/flicker right before catastrophic thermal burnout (overheat > 0.45)
      const flicker = overheat > 0.45 ? 0.68 + 0.32 * Math.sin(timeSec * 44) : 1.0;
      const lit = b * flicker;

      ud.ledDieMat.color.set(colHex);
      ud.ledDieMat.emissive.set(colHex);
      ud.ledDieMat.emissiveIntensity = 0.03 + lit * 4.2;
      ud.ledEpoxyMat.emissive.set(colHex);
      ud.ledEpoxyMat.emissiveIntensity = 0.01 + lit * 0.45;
      if (ud.ledCharCore) ud.ledCharCore.visible = false;
      if (ud.ledLight) {
        ud.ledLight.color.set(colHex);
        ud.ledLight.visible = lit > 0.005;
        ud.ledLight.intensity = lit > 0.005 ? Math.pow(lit, 1.15) * 62 : 0;
      }
    }
  }

  // 2. Resistor Thermal Tint
  if (part.type === 'resistor' && ud.resistorBodyMat && !sim?.fried) {
    const heat = appState.simPowerEnabled ? Math.min(1, sim?.thermal || 0) : 0;
    const baseCol = new THREE.Color(0xd6b88d);
    const hotCol = new THREE.Color(0xc95a2b);
    ud.resistorBodyMat.color.copy(baseCol).lerp(hotCol, heat * 0.75);
    ud.resistorBodyMat.emissive.setHex(0xea580c);
    ud.resistorBodyMat.emissiveIntensity = heat > 0.45 ? (heat - 0.45) * 1.1 : 0;
  }

  // 3. Buzzer Acoustic Rings + Micro-Vibration
  if (part.type === 'buzzer') {
    const active = appState.simPowerEnabled && !sim?.fried && (sim?.brightness || 0) > 0.08;
    if (ud.buzzerRings) {
      ud.buzzerRings.forEach((ring, idx) => {
        ring.visible = active;
        if (!active) return;
        const t = (timeSec * 2.4 + idx * 0.33) % 1.0;
        const s = 0.55 + t * 1.85;
        ring.scale.set(s, s, 1);
        ring.position.y = 13.7 + t * 5.2;
        ring.material.opacity = (1 - t) * 0.58 * Math.min(1, sim.brightness);
      });
    }
    if (ud.buzzerBodyGroup) {
      ud.buzzerBodyGroup.position.x = active ? Math.sin(timeSec * 85) * 0.12 : 0;
    }
  }

  // 4. Heatsink (Pi 4B) Fan Rotation
  if (part.type === 'heatsink' && ud.coolerImpeller) {
    const targetVel =
      !appState.simPowerEnabled
        ? 0
        : sim?.fried
          ? 0
          : sim?.powered && (sim?.brightness || 0) > 0.1
            ? 22.0 * Math.min(1.15, sim.brightness)
            : 0;
    let vel = part._fanSpinVel ?? 0;
    vel = vel < targetVel ? Math.min(targetVel, vel + 18 * dt) : Math.max(targetVel, vel - 11 * dt);
    part._fanSpinVel = vel;
    if (vel > 0.001) {
      part.dims._fanAngle = ((part.dims._fanAngle || 0) + vel * dt) % (Math.PI * 2);
      ud.coolerImpeller.rotation.y = part.dims._fanAngle;
    }
  }

  // 5. Screens (OLED, CYD, LCD5, LCD7)
  if (ud.screenMat) {
    const nom = ud.screenMat.userData?.nominalEmissive ?? 0.5;
    if (!appState.simPowerEnabled) {
      ud.screenMat.emissiveIntensity = nom;
      ud.screenMat.color.setHex(0xffffff);
    } else if (sim?.fried) {
      ud.screenMat.emissiveIntensity = 0;
      ud.screenMat.color.setHex(0x18181b);
    } else if (!sim?.powered || (sim?.brightness || 0) < 0.05) {
      ud.screenMat.emissiveIntensity = 0.02;
      ud.screenMat.color.setHex(0x282a30);
    } else if (sim.brownout) {
      const flicker = 0.72 + 0.28 * Math.sin(timeSec * 28);
      ud.screenMat.emissiveIntensity = nom * sim.brightness * flicker;
      ud.screenMat.color.setHex(0xb8b8be);
    } else {
      ud.screenMat.emissiveIntensity = nom;
      ud.screenMat.color.setHex(0xffffff);
    }
  }
}

let simTimer = 0;
let simAccumDt = 0;
let totalSimTime = 0;

export function updateCircuitSimulation(dt) {
  if (appState.placedParts.length === 0 && smokeState.puffs.length === 0) {
    if (appState.simDirty) {
      appState.simDirty = false;
      solveCircuitNow(dt);
      return true;
    }
    return false;
  }

  totalSimTime += dt;
  simTimer -= dt;
  simAccumDt += dt;

  const hasTransientCap = appState.placedParts.some(
    (p) => (p.type === 'capacitor' || p.type === 'ceramic_cap') && Math.abs(p._simCapV || 0) > 0.05
  );
  const hasThermal = appState.placedParts.some((p) => (p._simThermal || 0) > 0.02 && !p._simFried);

  let needsRender = false;

  if (appState.simDirty || appState.cablesDirty || simTimer <= 0 || hasTransientCap || hasThermal) {
    simTimer = hasTransientCap || hasThermal ? 0.03 : 0.14;
    const prevDirty = appState.simDirty;
    const elapsed = Math.max(dt, simAccumDt);
    simAccumDt = 0;
    appState.simDirty = false;
    solveCircuitNow(elapsed);

    if (prevDirty) {
      needsRender = true;
      if (appState.selectedPart) {
        appState.actions.updateSimTelemetryUi?.();
      }
    }
  }

  const pwrOn = Boolean(appState.simPowerEnabled);
  const xrayOn = Boolean(appState.simXrayEnabled);

  for (let i = 0; i < appState.placedParts.length; i++) {
    const p = appState.placedParts[i];
    applyPartElectricalVisuals(p, p._sim, dt, totalSimTime);

    if (pwrOn) {
      const sim = p._sim;
      if (
        (p.type === 'heatsink' && (p._fanSpinVel || 0) > 0.001) ||
        (p.type === 'buzzer' && !sim?.fried && (sim?.brightness || 0) > 0.08) ||
        (sim?.brownout && p.visualGroup?.userData?.screenMat) ||
        (p.type === 'led' && (sim?.overheat || 0) > 0.45 && !sim?.fried) ||
        (sim?.fried && (p._simSmokeRemaining || 0) > 0)
      ) {
        needsRender = true;
      }
    }

    if (p.isBreadboard?.() && p.visualGroup?.userData?.updateCopperFlow) {
      const bbSim = appState.simResult?.breadboards?.get(p.id) || null;
      p.visualGroup.userData.updateCopperFlow(
        bbSim,
        Boolean(pwrOn && xrayOn),
        totalSimTime,
        dt
      );
      if (pwrOn && xrayOn && bbSim && bbSim.segments && bbSim.segments.length > 0) {
        needsRender = true;
      }
    }
  }

  if (pwrOn && xrayOn && appState.cableManager?.cables?.length) {
    appState.cableManager.updateFlowVisuals(totalSimTime, dt);
    const cables = appState.cableManager.cables;
    for (let i = 0; i < cables.length; i++) {
      const s = cables[i]._sim;
      if (!s) continue;
      if (
        s.amps >= MIN_ACTIVE_AMPS ||
        (s.strands && s.strands.some((st) => Math.abs(st.currentAmps || 0) >= MIN_ACTIVE_AMPS))
      ) {
        needsRender = true;
        break;
      }
    }
  }

  if (smokeState.puffs.length > 0) {
    updateSmokeParticles(dt);
    needsRender = true;
  }

  return needsRender || hasTransientCap || hasThermal;
}