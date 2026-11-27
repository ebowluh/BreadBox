import * as THREE from 'three';
import { buildRectSlabWithHoles, buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { CASE_SURFACE_LABELS } from './caseConfig.js';
import { buildRoundedProfileStack, buildWallRingCorners } from './caseGeometry.js';

export function buildCaseLiner(
  caseObj,
  {
    inW,
    inD,
    botInW,
    botInD,
    rIn,
    rInBot,
    splitY,
    chamferH,
    chamferInset,
    filletSteps,
    wall,
    wallMargin,
    linerT,
    ribDepth,
  }
) {
  const linerGap = 0.4;
  const linerOutW = inW - linerGap * 2;
  const linerOutD = inD - linerGap * 2;
  const linerInW = linerOutW - linerT * 2;
  const linerInD = linerOutD - linerT * 2;
  const linerROut = Math.max(linerT + 1.5, rIn - linerGap);
  const linerRIn = Math.max(2.0, linerROut - linerT);
  const linerFlatHalfW = Math.max(1, linerOutW / 2 - linerROut);
  const linerFlatHalfD = Math.max(1, linerOutD / 2 - linerROut);
  const linerWallTop = splitY - 1.5;

  const linerBotOutW = botInW - linerGap * 2;
  const linerBotOutD = botInD - linerGap * 2;
  const linerBotROut = Math.max(linerT + 1.0, rInBot - linerGap);

  const linerFloorGeo = buildRoundedPlateWithHoles({
    width: linerBotOutW,
    depth: linerBotOutD,
    yMin: wall,
    yMax: wall + linerT,
    radius: linerBotROut,
    holes: caseObj._getHoles('liner_floor'),
  });
  caseObj._addLinerMesh(linerFloorGeo, [0, 0, 0], 0, true, {
    kind: 'liner',
    surfaceKey: 'liner_floor',
    label: CASE_SURFACE_LABELS.liner_floor,
    axis: 'y',
    uMin: -linerBotOutW / 2,
    uMax: linerBotOutW / 2,
    vMin: -linerBotOutD / 2,
    vMax: linerBotOutD / 2,
    tMin: wall,
    tMax: wall + linerT,
  });

  const linerChamferTopY = wall + linerT + chamferH;
  const linerFilletTiers = [];
  for (let k = 0; k <= filletSteps; k++) {
    const a = (k / filletSteps) * (Math.PI * 0.5);
    const inset = chamferInset * (1 - Math.sin(a));
    const y = wall + linerT + chamferH * (1 - Math.cos(a));
    const curOutW = linerOutW - inset * 2;
    const curOutD = linerOutD - inset * 2;
    const curROut = Math.max(linerT + 1.0, linerROut - inset);
    linerFilletTiers.push({
      y,
      outW: curOutW,
      outD: curOutD,
      rOut: curROut,
      inW: curOutW - linerT * 2,
      inD: curOutD - linerT * 2,
      rIn: Math.max(1.5, curROut - linerT),
    });
  }
  const linerChamferGeo = buildRoundedProfileStack(linerFilletTiers);
  caseObj._addLinerMesh(linerChamferGeo, [0, 0, 0], 0, true);

  const linerWallDefs = [
    { key: 'liner_front', rotY: 0, halfU: linerFlatHalfW, tMin: linerInD / 2, tMax: linerOutD / 2 },
    { key: 'liner_back', rotY: Math.PI, halfU: linerFlatHalfW, tMin: linerInD / 2, tMax: linerOutD / 2 },
    { key: 'liner_right', rotY: Math.PI / 2, halfU: linerFlatHalfD, tMin: linerInW / 2, tMax: linerOutW / 2 },
    { key: 'liner_left', rotY: -Math.PI / 2, halfU: linerFlatHalfD, tMin: linerInW / 2, tMax: linerOutW / 2 },
  ];
  linerWallDefs.forEach((w) => {
    const geo = buildRectSlabWithHoles({
      uMin: -w.halfU,
      uMax: w.halfU,
      vMin: linerChamferTopY,
      vMax: linerWallTop,
      tMin: w.tMin,
      tMax: w.tMax,
      holes: caseObj._getHoles(w.key),
      skipBoundary: { uMin: true, uMax: true },
    });
    caseObj._addLinerMesh(geo, [0, 0, 0], w.rotY, true, {
      kind: 'liner',
      surfaceKey: w.key,
      label: CASE_SURFACE_LABELS[w.key],
      axis: 'z',
      uMin: -w.halfU + wallMargin,
      uMax: w.halfU - wallMargin,
      vMin: linerChamferTopY,
      vMax: linerWallTop,
      tMin: w.tMin,
      tMax: w.tMax,
    });
  });

  buildWallRingCorners(
    linerRIn,
    linerROut,
    linerFlatHalfW,
    linerFlatHalfD,
    linerChamferTopY,
    linerWallTop,
    null,
    (geo) => caseObj._addLinerMesh(geo, [0, 0, 0], 0, true)
  );

  const fluteV0 = linerChamferTopY + 1.5;
  const fluteV1 = linerWallTop - 2.0;
  const fluteH = fluteV1 - fluteV0;
  if (fluteH > 2 && ribDepth > 0.2) {
    const fluteR = Math.max(1.4, ribDepth);
    const fluteGeo = new THREE.CylinderGeometry(fluteR, fluteR, fluteH, 10);
    const fluteMidY = (fluteV0 + fluteV1) * 0.5;
    const flutePitch = 13.5;

    const fbCount = Math.max(1, Math.floor((linerFlatHalfW * 2 - 8) / flutePitch));
    for (let i = -fbCount / 2; i <= fbCount / 2; i++) {
      const u = i * flutePitch;
      if (!caseObj._isBlockedByHole('liner_front', u - fluteR, u + fluteR, fluteV0, fluteV1)) {
        caseObj._addLinerMesh(fluteGeo.clone(), [u, fluteMidY, linerInD / 2 - 0.1], 0, false);
      }
      if (!caseObj._isBlockedByHole('liner_back', -u - fluteR, -u + fluteR, fluteV0, fluteV1)) {
        caseObj._addLinerMesh(fluteGeo.clone(), [u, fluteMidY, -linerInD / 2 + 0.1], 0, false);
      }
    }

    const lrCount = Math.max(1, Math.floor((linerFlatHalfD * 2 - 8) / flutePitch));
    for (let i = -lrCount / 2; i <= lrCount / 2; i++) {
      const z = i * flutePitch;
      if (!caseObj._isBlockedByHole('liner_right', -z - fluteR, -z + fluteR, fluteV0, fluteV1)) {
        caseObj._addLinerMesh(fluteGeo.clone(), [linerInW / 2 - 0.1, fluteMidY, z], 0, false);
      }
      if (!caseObj._isBlockedByHole('liner_left', z - fluteR, z + fluteR, fluteV0, fluteV1)) {
        caseObj._addLinerMesh(fluteGeo.clone(), [-linerInW / 2 + 0.1, fluteMidY, z], 0, false);
      }
    }

    const cornerCenters = [
      [linerFlatHalfW, linerFlatHalfD, 0],
      [-linerFlatHalfW, linerFlatHalfD, Math.PI * 0.5],
      [-linerFlatHalfW, -linerFlatHalfD, Math.PI],
      [linerFlatHalfW, -linerFlatHalfD, Math.PI * 1.5],
    ];
    cornerCenters.forEach(([cx, cz, a0]) => {
      [0.33, 0.67].forEach((frac) => {
        const ang = a0 + frac * (Math.PI * 0.5);
        const fx = cx + (linerRIn - 0.1) * Math.cos(ang);
        const fz = cz + (linerRIn - 0.1) * Math.sin(ang);
        caseObj._addLinerMesh(fluteGeo.clone(), [fx, fluteMidY, fz], 0, false);
      });
    });

    fluteGeo.dispose();
  }
}