// src/cables/cableRouting.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { CABLE_TYPES, plugStyleForKind } from './cableCatalog.js';
import { buildPlugStub } from './stubMeshes.js';
import {
  createFlowCoreShaderMaterial,
  configureXrayFlowMesh,
  applyFlowStateToShader,
  voltsToFlowSpeed,
} from '../core/circuitSim.js';

export function getEndpointTransforms(cable, partsById) {
  const partA = partsById.get(cable.fromPartId);
  if (!partA) return null;
  const portA = partA.ports?.find((p) => p.id === cable.fromPortId);
  const rawTA = partA.getPortWorldTransform(cable.fromPortId);
  if (!rawTA) return null;

  const housingTA = {
    pos: rawTA.pos.clone(),
    dir: rawTA.dir.clone(),
    up: rawTA.up.clone(),
  };
  const tA = {
    pos: rawTA.pos.clone(),
    dir: rawTA.dir.clone(),
    up: rawTA.up.clone(),
  };

  if (cable.harnessId && cable.branchCount === 4 && cable.branchIndex != null) {
    const sideAxis = new THREE.Vector3().crossVectors(tA.dir, tA.up).normalize();
    const pinOffsetMm = (cable.branchIndex - 1.5) * 1.25;
    tA.pos.addScaledVector(sideAxis, pinOffsetMm);
  }

  let tB = null;
  let partB = null;
  let portB = null;
  let hasFreeEnd = false;
  if (cable.freeEndGroup) {
    hasFreeEnd = true;
    cable.freeEndGroup.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3(cable.freeEndWireLocalX ?? -11.5, 0, 0).applyMatrix4(
      cable.freeEndGroup.matrixWorld
    );
    const quat = new THREE.Quaternion();
    cable.freeEndGroup.getWorldQuaternion(quat);
    const dir = new THREE.Vector3(-1, 0, 0).applyQuaternion(quat).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    tB = { pos, dir, up };
  } else {
    partB = partsById.get(cable.toPartId);
    if (!partB) return null;
    portB = partB.ports?.find((p) => p.id === cable.toPortId);
    tB = partB.getPortWorldTransform(cable.toPortId);
  }
  if (!tB) return null;

  const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
  const styleA = plugStyleForKind(cable.fromKind, spec.plugStyle);
  const styleB = plugStyleForKind(cable.toKind, spec.plugStyle);
  const distDirect = tA.pos.distanceTo(tB.pos);

  let plugLenA = Math.min(cable.plugLength, Math.max(3, distDirect * 0.3));
  let plugLenB = hasFreeEnd ? 0 : Math.min(cable.plugLength, Math.max(3, distDirect * 0.3));

  const isSolderedA = Boolean(cable.fromPortId?.startsWith('pwm_') || portA?.pinMeta?.solderedLead);
  const isSolderedB = Boolean(cable.toPortId?.startsWith('pwm_') || portB?.pinMeta?.solderedLead);

  if (styleA === 'jst4') {
    plugLenA = cable.plugLength || 7.4;
  } else if (styleA === 'pwm_4pin' && isSolderedA) {
    plugLenA = 0;
  } else if (styleA === 'pwm_4pin') {
    plugLenA = cable.plugLength || 6.2;
  } else if (styleA === 'dupont') {
    plugLenA = isSolderedA
      ? 1.2
      : Math.min(cable.plugLength, Math.max(4.5, distDirect * 0.6));
  }

  if (!hasFreeEnd && styleB === 'pwm_4pin' && isSolderedB) {
    plugLenB = 0;
  } else if (!hasFreeEnd && styleB === 'pwm_4pin') {
    plugLenB = cable.plugLength || 6.2;
  } else if (!hasFreeEnd && styleB === 'dupont') {
    plugLenB = isSolderedB
      ? 1.2
      : Math.min(cable.plugLength, Math.max(4.5, distDirect * 0.6));
  }

  const p0Out = tA.pos.clone().addScaledVector(tA.dir, plugLenA);
  const p1Out = tB.pos.clone().addScaledVector(tB.dir, plugLenB);

  return { tA, housingTA, tB, hasFreeEnd, plugLenA, plugLenB, p0Out, p1Out, isSolderedA, isSolderedB };
}

export function clearCableGroup(cable) {
  cable.flowCoreEntries = [];
  const disposeRec = (node) => {
    while (node.children.length > 0) {
      const child = node.children[0];
      node.remove(child);
      disposeRec(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material && child.userData?.disposeMaterial) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  };
  disposeRec(cable.group);
}

export function disposeWaypointMesh(mesh, waypointsGroup) {
  if (!mesh) return;
  waypointsGroup?.remove(mesh);
  mesh.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export function rebuildWaypointMeshes(cable, waypointsGroup, selectedCableId) {
  cable.waypoints.forEach((wp) => {
    if (wp.mesh) {
      disposeWaypointMesh(wp.mesh, waypointsGroup);
      wp.mesh = null;
    }
  });

  cable.waypoints.forEach((wp, idx) => {
    const geo = new THREE.SphereGeometry(3.2, 18, 14);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x050506,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.34,
      metalness: 0.08,
      transparent: false,
      opacity: 1.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 22;
    mesh.userData.cableId = cable.id;
    mesh.userData.waypointIdx = idx;
    mesh.visible = cable.id === selectedCableId;

    const collarGeo = new THREE.TorusGeometry(4.25, 0.34, 10, 32);
    const collarMat = new THREE.MeshBasicMaterial({
      color: 0xdfa88e,
      transparent: false,
      opacity: 1.0,
      depthTest: false,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.visible = false;
    collar.renderOrder = 23;
    collar.userData.isWaypointCollar = true;
    collar.userData.cableId = cable.id;
    collar.userData.waypointIdx = idx;
    mesh.add(collar);

    waypointsGroup.add(mesh);
    wp.mesh = mesh;
  });
}

function getStubLateralAxis(dir, up) {
  const yAxis = dir.clone().normalize();
  let refUp = up ? up.clone().normalize() : new THREE.Vector3(0, 1, 0);
  if (Math.abs(yAxis.dot(refUp)) > 0.96) {
    refUp = Math.abs(yAxis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  }
  return new THREE.Vector3().crossVectors(yAxis, refUp).normalize();
}

function applyOpaqueCableStencilState(mat, xrayActive) {
  if (!mat) return;
  if (mat.transparent || mat.opacity !== 1.0 || !mat.depthWrite) {
    mat.transparent = false;
    mat.opacity = 1.0;
    mat.depthWrite = true;
    mat.roughness = 0.42;
    mat.needsUpdate = true;
  }
  mat.stencilWrite = Boolean(xrayActive);
  mat.stencilRef = 1;
  mat.stencilFunc = THREE.AlwaysStencilFunc;
  mat.stencilFail = THREE.KeepStencilOp;
  mat.stencilZFail = THREE.KeepStencilOp;
  mat.stencilZPass = xrayActive ? THREE.ReplaceStencilOp : THREE.KeepStencilOp;
}

function addFiberCoreMesh(cable, curve, segments, coreRadius, strandIdx, curveLen) {
  const mat = createFlowCoreShaderMaterial({
    lengthMm: curveLen,
    opacityScale: 0.98,
    depthTest: false,
    stencilRef: 1,
  });
  const coreGeo = new THREE.TubeGeometry(curve, segments, coreRadius, 8, false);
  const coreMesh = new THREE.Mesh(coreGeo, mat);
  configureXrayFlowMesh(coreMesh, 1);
  coreMesh.userData.cableId = cable.id;
  coreMesh.userData.disposeMaterial = true;
  cable.group.add(coreMesh);

  if (!Array.isArray(cable.flowCoreEntries)) cable.flowCoreEntries = [];
  cable.flowCoreEntries.push({
    mat,
    strandIdx,
    lengthMm: curveLen,
    phase: 0,
  });
}

function isMultiStrandJacketCable(cable, spec) {
  const fk = cable.fromKind || spec.fromKind;
  const tk = cable.toKind || spec.toKind;
  if (fk === 'dupont' && tk === 'dupont') return false;
  if (fk === 'spk_wire' && tk === 'spk_wire') return false;
  if (cable.type === 'dc_barrel_dupont' || cable.type === 'dupont_dc_barrel') return false;
  return ['usbc', 'usba', 'microusb', 'hdmi', 'microhdmi', 'jst4', 'header_2x4', 'barrel_dc'].includes(fk) ||
    ['usbc', 'usba', 'microusb', 'hdmi', 'microhdmi', 'jst4', 'header_2x4', 'barrel_dc'].includes(tk);
}

function buildOffsetStrandCurves(curve, basePtsCount, offsets) {
  const pts = curve.getPoints(basePtsCount);
  const frames = curve.computeFrenetFrames(basePtsCount, false);
  return offsets.map(([nOff, bOff]) => {
    const out = pts.map((p, i) =>
      p
        .clone()
        .addScaledVector(frames.normals[i], nOff)
        .addScaledVector(frames.binormals[i], bOff)
    );
    return new THREE.CatmullRomCurve3(out, false, 'centripetal');
  });
}

function addPwm4WireRibbon(cable, curve, segments, sideAxis, sharedPlugMats, xrayActive) {
  const wireMats = [
    sharedPlugMats.sharedDarkAccentMat,
    sharedPlugMats.sharedRedWireMat,
    sharedPlugMats.sharedBlueWireMat,
    sharedPlugMats.sharedYellowWireMat,
  ];
  const basePts = curve.getPoints(Math.max(20, Math.round(segments * 0.7)));

  for (let w = 0; w < 4; w++) {
    const latOff = (w - 1.5) * 1.0;
    const strandPts = basePts.map((pt) => pt.clone().addScaledVector(sideAxis, latOff));
    const strandCurve = new THREE.CatmullRomCurve3(strandPts, false, 'centripetal');
    const tubeGeo = new THREE.TubeGeometry(strandCurve, segments, 0.33, 8, false);

    const usingSharedMat = cable.color == null;
    let jacketMat = usingSharedMat ? wireMats[w] : cable.tubeMat;
    let disposeJacket = false;
    if (xrayActive && usingSharedMat) {
      jacketMat = jacketMat.clone();
      disposeJacket = true;
    }
    if (!usingSharedMat || xrayActive) {
      applyOpaqueCableStencilState(jacketMat, xrayActive);
    }

    const mesh = new THREE.Mesh(tubeGeo, jacketMat);
    mesh.userData.cableId = cable.id;
    mesh.userData.isCableTube = true;
    mesh.userData.disposeMaterial = disposeJacket;
    mesh.renderOrder = xrayActive ? 5 : 0;
    cable.group.add(mesh);

    if (xrayActive) {
      addFiberCoreMesh(cable, strandCurve, segments, 0.145, w, strandCurve.getLength());
    }
  }
}

export function updateCableFlowUniforms(cable, dt) {
  if (!cable?.flowCoreEntries?.length) return;
  const sim = cable._sim;
  const strands = sim?.strands || [];
  for (let i = 0; i < cable.flowCoreEntries.length; i++) {
    const entry = cable.flowCoreEntries[i];
    const st = strands[entry.strandIdx] || strands[0] || {
      volts: 0,
      currentAmps: 0,
      watts: 0,
      energized: false,
      fault: false,
      direction: 1,
    };
    const speed =
      Math.abs(st.currentAmps || 0) >= 0.00001
        ? voltsToFlowSpeed(st.volts, st.currentAmps)
        : 0;
    entry.phase = (entry.phase + speed * dt) % 620.0;
    applyFlowStateToShader(
      entry.mat,
      {
        ...st,
        lengthMm: entry.lengthMm,
      },
      entry.phase
    );
  }
}

export function updateSingleCableVisuals(
  cable,
  partsById,
  sharedPlugMats,
  builtHarnessHousings,
  skipMeshSyncFor = null
) {
  clearCableGroup(cable);

  const ep = getEndpointTransforms(cable, partsById);
  if (!ep) return;

  const { tA, housingTA, tB, hasFreeEnd, plugLenA, plugLenB, p0Out, p1Out } = ep;
  const spec = CABLE_TYPES[cable.type] || CABLE_TYPES.hdmi;
  const styleA = plugStyleForKind(cable.fromKind, spec.plugStyle);
  const styleB = plugStyleForKind(cable.toKind, spec.plugStyle);
  const fromIsBb = Boolean(cable.fromPortId?.startsWith('bb_'));
  const toIsBb = Boolean(cable.toPortId?.startsWith('bb_'));
  const xrayActive = Boolean(appState.simPowerEnabled && appState.simXrayEnabled);

  applyOpaqueCableStencilState(cable.tubeMat, xrayActive);

  const skipHousing =
    (cable.harnessId && styleA === 'jst4' && builtHarnessHousings.has(cable.harnessId)) ||
    plugLenA <= 0.01;

  if (!skipHousing) {
    if (cable.harnessId && styleA === 'jst4') {
      builtHarnessHousings.add(cable.harnessId);
    }
    cable.group.add(
      buildPlugStub({
        pos: styleA === 'jst4' ? housingTA.pos : tA.pos,
        dir: styleA === 'jst4' ? housingTA.dir : tA.dir,
        up: styleA === 'jst4' ? housingTA.up : tA.up,
        length: plugLenA,
        radius: spec.radius,
        mat: cable.plugMat,
        cableId: cable.id,
        plugStyle: styleA,
        isBreadboardHole: fromIsBb,
        sharedMats: sharedPlugMats,
      })
    );
  }

  if (!hasFreeEnd && plugLenB > 0.01) {
    const plugMatB =
      styleA === 'jst4' && styleB === 'dupont'
        ? sharedPlugMats.sharedBootMat
        : cable.plugMat;
    cable.group.add(
      buildPlugStub({
        pos: tB.pos,
        dir: tB.dir,
        up: tB.up,
        length: plugLenB,
        radius: spec.radius,
        mat: plugMatB,
        cableId: cable.id,
        plugStyle: styleB,
        isBreadboardHole: toIsBb,
        sharedMats: sharedPlugMats,
      })
    );
  }

  const outDist = p0Out.distanceTo(p1Out);

  const wpWorldPoints = cable.waypoints.map((wp) => {
    const anchor = p0Out.clone().lerp(p1Out, wp.t);
    const worldPt = anchor.add(new THREE.Vector3(...wp.offset));
    if (wp.mesh && wp.mesh !== skipMeshSyncFor) {
      wp.mesh.position.copy(worldPt);
    }
    return wp.mesh === skipMeshSyncFor ? wp.mesh.position.clone() : worldPt;
  });

  const p0Tube =
    styleA === 'pwm_4pin' && plugLenA > 0.8
      ? tA.pos.clone().addScaledVector(tA.dir, Math.max(3.8, plugLenA * 0.76) - 0.15)
      : plugLenA > 0.8
        ? tA.pos.clone().addScaledVector(tA.dir, plugLenA - 0.6)
        : p0Out.clone();

  const p1Tube =
    !hasFreeEnd && styleB === 'pwm_4pin' && plugLenB > 0.8
      ? tB.pos.clone().addScaledVector(tB.dir, Math.max(3.8, plugLenB * 0.76) - 0.15)
      : !hasFreeEnd && plugLenB > 0.8
        ? tB.pos.clone().addScaledVector(tB.dir, plugLenB - 0.6)
        : p1Out.clone();

  let curve;
  if (outDist < 3) {
    if (p0Tube.distanceTo(p1Tube) < 0.05) {
      cable.totalLengthMm = plugLenA + plugLenB;
      return;
    }
    curve = new THREE.LineCurve3(p0Tube, p1Tube);
  } else {
    const lead = Math.min(cable.exitLead ?? 2, outDist * 0.25);
    const rawPts = [p0Tube];
    if (lead > 0.25) rawPts.push(p0Out.clone().addScaledVector(tA.dir, lead));
    rawPts.push(...wpWorldPoints);
    if (lead > 0.25) rawPts.push(p1Out.clone().addScaledVector(tB.dir, lead));
    rawPts.push(p1Tube);

    const cleanPts = [];
    rawPts.forEach((pt) => {
      if (cleanPts.length === 0 || cleanPts[cleanPts.length - 1].distanceToSquared(pt) > 0.01) {
        cleanPts.push(pt);
      }
    });

    if (cleanPts.length < 2) {
      cable.totalLengthMm = plugLenA + plugLenB;
      return;
    }

    curve =
      cleanPts.length === 2
        ? new THREE.LineCurve3(cleanPts[0], cleanPts[1])
        : new THREE.CatmullRomCurve3(cleanPts, false, 'centripetal');
  }

  const curveLen = curve.getLength();
  if (!Number.isFinite(curveLen) || curveLen < 0.01) {
    cable.totalLengthMm = plugLenA + plugLenB;
    return;
  }

  cable.totalLengthMm = plugLenA + plugLenB + curveLen;

  const segments = Math.max(28, Math.min(110, Math.round(cable.totalLengthMm * 0.65)));

  if (cable.type === 'pwm_4pin' || styleA === 'pwm_4pin' || styleB === 'pwm_4pin') {
    const refDir = !hasFreeEnd && plugLenB > 0.1 ? tB.dir : tA.dir;
    const refUp = !hasFreeEnd && plugLenB > 0.1 ? tB.up : tA.up;
    const sideAxis = getStubLateralAxis(refDir, refUp);
    addPwm4WireRibbon(cable, curve, segments, sideAxis, sharedPlugMats, xrayActive);
    updateCableFlowUniforms(cable, 0);
    return;
  }

  const tubeGeo = new THREE.TubeGeometry(curve, segments, spec.radius, 12, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, cable.tubeMat);
  tubeMesh.userData.cableId = cable.id;
  tubeMesh.userData.isCableTube = true;
  tubeMesh.renderOrder = xrayActive ? 5 : 0;
  cable.group.add(tubeMesh);

  if (xrayActive) {
    if (isMultiStrandJacketCable(cable, spec) && curveLen > 2.5) {
      const spread = Math.max(0.28, spec.radius * 0.36);
      const offsets = [
        [0, spread],
        [-spread * 0.86, -spread * 0.5],
        [spread * 0.86, -spread * 0.5],
      ];
      const subCurves = buildOffsetStrandCurves(curve, Math.max(16, Math.round(segments * 0.6)), offsets);
      const subRad = Math.max(0.16, spec.radius * 0.21);
      subCurves.forEach((sc, idx) => {
        addFiberCoreMesh(cable, sc, segments, subRad, idx, curveLen);
      });
    } else {
      const singleRad = Math.max(0.18, spec.radius * 0.42);
      addFiberCoreMesh(cable, curve, segments, singleRad, 0, curveLen);
    }
    updateCableFlowUniforms(cable, 0);
  }
}