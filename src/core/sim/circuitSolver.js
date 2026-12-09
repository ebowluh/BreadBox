// src/core/sim/circuitSolver.js
import { appState } from '../state.js';
import {
  LED_VF_MAP,
  MODULE_LOAD_PROFILES,
  COMPUTE_TYPES,
  parseResistorOhms,
  createUnionFind,
  solveLinearSystem,
  isSingleConductorCable,
  resolveBreadboardHoleNet,
  isGndPort,
  is5vRailPort,
  is33vRailPort,
  isUsbPowerPort,
  is5vUsbInputPort,
  getOrCreateSimNode,
} from './circuitModels.js';
import {
  extractPartTelemetry,
  extractCableFlows,
  extractBreadboardCopperFlows,
} from './circuitTelemetry.js';

function buildCircuitGraph() {
  const { placedParts, partsById, cableManager } = appState;
  const uf = createUnionFind();
  const bbTaps = new Map();

  function recordBbTap(bbPart, holeId, nodeKey, sourceLabel) {
    const layout = bbPart?.getBreadboardLayout?.();
    const hole = layout?.holes?.find((h) => h.id === holeId);
    if (!hole) return;
    if (!bbTaps.has(bbPart.id)) bbTaps.set(bbPart.id, new Map());
    const netMap = bbTaps.get(bbPart.id);
    if (!netMap.has(hole.netId)) netMap.set(hole.netId, []);
    netMap.get(hole.netId).push({
      holeId: hole.id,
      netId: hole.netId,
      kind: hole.kind,
      x: hole.x,
      z: hole.z,
      nodeKey,
      sourceLabel,
    });
  }

  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart) return;
    if (part.type === 'tactswitch') {
      uf.union(`port:${part.id}:sw_1a`, `port:${part.id}:sw_1b`);
      uf.union(`port:${part.id}:sw_2a`, `port:${part.id}:sw_2b`);
    }

    const gndPorts = part.ports.filter((pt) => !pt.id.startsWith('bb_') && isGndPort(part, pt));
    if (gndPorts.length > 1) {
      for (let i = 1; i < gndPorts.length; i++) {
        uf.union(`port:${part.id}:${gndPorts[0].id}`, `port:${part.id}:${gndPorts[i].id}`);
      }
    }

    if (COMPUTE_TYPES.has(part.type)) {
      const p5 = part.ports.filter((pt) => is5vRailPort(part, pt));
      for (let i = 1; i < p5.length; i++) {
        uf.union(`port:${part.id}:${p5[0].id}`, `port:${part.id}:${p5[i].id}`);
      }
      const p33 = part.ports.filter((pt) => is33vRailPort(part, pt));
      for (let i = 1; i < p33.length; i++) {
        uf.union(`port:${part.id}:${p33[0].id}`, `port:${part.id}:${p33[i].id}`);
      }
      part.ports.forEach((pt) => {
        if (isUsbPowerPort(pt)) {
          const vbusKey = getOrCreateSimNode(uf, `usb_vbus:${part.id}:${pt.id}`);
          const gndKey = getOrCreateSimNode(uf, `usb_gnd:${part.id}:${pt.id}`);
          if (gndPorts[0]) uf.union(gndKey, `port:${part.id}:${gndPorts[0].id}`);
          if (p5[0] && is5vUsbInputPort(part, pt)) {
            uf.union(vbusKey, `port:${part.id}:${p5[0].id}`);
          }
        }
      });
    }

    const m = part.dims?.bbMount;
    if (m && Array.isArray(m.pins)) {
      const bb = partsById.get(m.breadboardId);
      if (bb && !bb.isHidden) {
        m.pins.forEach((pin) => {
          const pKey = `port:${part.id}:${pin.portId}`;
          const bKey = `bb:${bb.id}:${pin.netId}`;
          uf.union(pKey, bKey);
          recordBbTap(bb, pin.holeId, pKey, `${part.name}:${pin.portId}`);
        });
      }
    }
  });

  const wireBranches = [];
  const multiCableLinks = [];

  cableManager?.cables?.forEach((cable) => {
    if (cable.freeEndGroup || !cable.fromPartId || !cable.toPartId) return;
    const pA = partsById.get(cable.fromPartId);
    const pB = partsById.get(cable.toPartId);
    if (!pA || !pB || pA.isHidden || pB.isHidden) return;

    if (isSingleConductorCable(cable)) {
      const resolveEnd = (part, portId) => {
        if (portId.startsWith('bb_')) {
          const holeId = portId.slice(3);
          const netId = resolveBreadboardHoleNet(part, holeId);
          const bKey = `bb:${part.id}:${netId}`;
          const tapKey = `wiretap:${cable.id}:${part.id}:${holeId}`;
          recordBbTap(part, holeId, tapKey, cable.id);
          uf.find(bKey);
          return bKey;
        }
        const key = `port:${part.id}:${portId}`;
        uf.find(key);
        return key;
      };

      const nA = resolveEnd(pA, cable.fromPortId);
      const nB = resolveEnd(pB, cable.toPortId);
      wireBranches.push({
        cable,
        nodeA: nA,
        nodeB: nB,
        fromHoleId: cable.fromPortId.startsWith('bb_') ? cable.fromPortId.slice(3) : null,
        toHoleId: cable.toPortId.startsWith('bb_') ? cable.toPortId.slice(3) : null,
        fromBbId: cable.fromPortId.startsWith('bb_') ? pA.id : null,
        toBbId: cable.toPortId.startsWith('bb_') ? pB.id : null,
        rWire: 0.06,
      });
      return;
    }

    const portA = pA.ports.find((pt) => pt.id === cable.fromPortId);
    const portB = pB.ports.find((pt) => pt.id === cable.toPortId);
    if (!portA || !portB) return;

    if (
      cable.fromKind === 'usbc' ||
      cable.fromKind === 'usba' ||
      cable.fromKind === 'microusb' ||
      cable.fromKind === 'barrel_dc' ||
      cable.toKind === 'usbc' ||
      cable.toKind === 'usba' ||
      cable.toKind === 'microusb' ||
      cable.toKind === 'barrel_dc'
    ) {
      const vbusA = getOrCreateSimNode(uf, `usb_vbus:${pA.id}:${portA.id}`);
      const gndA = getOrCreateSimNode(uf, `usb_gnd:${pA.id}:${portA.id}`);
      const vbusB = getOrCreateSimNode(uf, `usb_vbus:${pB.id}:${portB.id}`);
      const gndB = getOrCreateSimNode(uf, `usb_gnd:${pB.id}:${portB.id}`);
      multiCableLinks.push({ cable, kind: 'usb', pA, portA, pB, portB, vbusA, gndA, vbusB, gndB });
    } else if (cable.type === 'pwm_4pin' || cable.fromKind === 'pwm') {
      const isCoolerA = pA.type === 'pi5_cooler';
      const cooler = isCoolerA ? pA : pB.type === 'pi5_cooler' ? pB : null;
      const host = isCoolerA ? pB : pA;
      if (cooler && host) {
        const host5v = host.ports.find((pt) => is5vRailPort(host, pt));
        const hostGnd = host.ports.find((pt) => isGndPort(host, pt));
        const fan5v = getOrCreateSimNode(uf, `fan_vcc:${cooler.id}`);
        const fanGnd = getOrCreateSimNode(uf, `fan_gnd:${cooler.id}`);
        if (host5v && hostGnd) {
          multiCableLinks.push({
            cable,
            kind: 'pwm_4pin',
            cooler,
            host,
            vbusA: `port:${host.id}:${host5v.id}`,
            gndA: `port:${host.id}:${hostGnd.id}`,
            vbusB: fan5v,
            gndB: fanGnd,
          });
        }
      }
    }
  });

  placedParts.forEach((p) => {
    if (p.isHidden || p.isCasePart) return;
    p.ports.forEach((pt) => {
      if (!pt.id.startsWith('bb_')) uf.find(`port:${p.id}:${pt.id}`);
    });
  });

  const rootToIdx = new Map();
  const nodes = [];
  for (const k of uf.keys()) {
    const r = uf.find(k);
    if (!rootToIdx.has(r)) {
      rootToIdx.set(r, nodes.length);
      nodes.push(r);
    }
  }
  const idxOf = (key) => rootToIdx.get(uf.find(key));

  return {
    placedParts,
    partsById,
    cableManager,
    bbTaps,
    wireBranches,
    multiCableLinks,
    nodes,
    idxOf,
  };
}

function solveNodalVoltages(graph, dtStep) {
  const { placedParts, wireBranches, multiCableLinks, nodes, idxOf } = graph;
  const N = nodes.length;
  if (N === 0) return null;

  let gndRefIdx = -1;
  for (const p of placedParts) {
    if (p.isHidden || p.isCasePart) continue;
    if (p.type === 'aa2_holder' || p.type === 'aa4_holder') {
      gndRefIdx = idxOf(`port:${p.id}:pwr_neg`);
      break;
    }
    if (p.type === 'battery') {
      const usbOut = p.ports.find((pt) => pt.id === 'usba_1' || pt.id === 'usbc_out');
      if (usbOut) {
        gndRefIdx = idxOf(`usb_gnd:${p.id}:${usbOut.id}`);
        break;
      }
    }
  }
  if (gndRefIdx < 0) {
    for (const p of placedParts) {
      if (p.isHidden || p.isCasePart) continue;
      const gp = p.ports.find((pt) => !pt.id.startsWith('bb_') && isGndPort(p, pt));
      if (gp) {
        gndRefIdx = idxOf(`port:${p.id}:${gp.id}`);
        break;
      }
    }
  }

  const sources = [];
  const linearResistors = [];
  const leds = [];
  const bjts = [];
  const caps = [];
  const activeLoads = [];

  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart) return;
    const isFried = Boolean(part._simFried);

    if (part.type === 'aa2_holder' || part.type === 'aa4_holder') {
      const on = part.dims.poweredOn !== false;
      const voc = on ? (part.type === 'aa2_holder' ? 3.0 : 5.0) : 0;
      const rInt = part.type === 'aa2_holder' ? 0.6 : 0.42;
      const nPos = idxOf(`port:${part.id}:pwr_pos`);
      const nNeg = idxOf(`port:${part.id}:pwr_neg`);
      if (on) {
        sources.push({ part, nPos, nNeg, voc, rInt, iMax: part.type === 'aa2_holder' ? 1.8 : 2.5 });
      }
    } else if (part.type === 'battery') {
      const on = part.dims.poweredOn !== false;
      if (on) {
        ['usba_1', 'usbc_out'].forEach((pid) => {
          const nPos = idxOf(`usb_vbus:${part.id}:${pid}`);
          const nNeg = idxOf(`usb_gnd:${part.id}:${pid}`);
          sources.push({ part, portId: pid, nPos, nNeg, voc: 5.05, rInt: 0.14, iMax: pid === 'usbc_out' ? 4.5 : 3.0 });
        });
      }
    } else if (part.type === 'resistor') {
      if (isFried) return;
      const ohms = parseResistorOhms(part.dims.ohms);
      linearResistors.push({
        part,
        nA: idxOf(`port:${part.id}:lead_a`),
        nB: idxOf(`port:${part.id}:lead_b`),
        g: 1 / ohms,
        ohms,
      });
    } else if (part.type === 'potentiometer') {
      const w = Math.max(0.005, Math.min(0.995, part.dims.wiper ?? 0.5));
      const r1 = Math.max(5, w * 10000);
      const r2 = Math.max(5, (1 - w) * 10000);
      const n1 = idxOf(`port:${part.id}:pot_1`);
      const nW = idxOf(`port:${part.id}:pot_w`);
      const n3 = idxOf(`port:${part.id}:pot_3`);
      linearResistors.push({ part, tag: 'pot_a', nA: n1, nB: nW, g: 1 / r1, ohms: r1 });
      linearResistors.push({ part, tag: 'pot_b', nA: nW, nB: n3, g: 1 / r2, ohms: r2 });
    } else if (part.type === 'switch') {
      if (part.dims.poweredOn !== false) {
        linearResistors.push({
          part,
          nA: idxOf(`port:${part.id}:pwr_in`),
          nB: idxOf(`port:${part.id}:pwr_out`),
          g: 1 / 0.04,
          ohms: 0.04,
        });
      }
    } else if (part.type === 'tactswitch') {
      if (Boolean(part.dims.pressed || part.dims.latched)) {
        linearResistors.push({
          part,
          nA: idxOf(`port:${part.id}:sw_1a`),
          nB: idxOf(`port:${part.id}:sw_2a`),
          g: 1 / 0.06,
          ohms: 0.06,
        });
      }
    } else if (part.type === 'led') {
      if (!isFried) {
        const colKey = String(part.dims.color || '#ef4444').toLowerCase();
        leds.push({
          part,
          nAnode: idxOf(`port:${part.id}:anode`),
          nCathode: idxOf(`port:${part.id}:cathode`),
          vf: LED_VF_MAP[colKey] || 2.0,
          rOn: 18,
        });
      }
    } else if (part.type === 'transistor') {
      if (!isFried) {
        bjts.push({
          part,
          nB: idxOf(`port:${part.id}:pin_b`),
          nC: idxOf(`port:${part.id}:pin_c`),
          nE: idxOf(`port:${part.id}:pin_e`),
        });
      }
    } else if (part.type === 'capacitor' || part.type === 'ceramic_cap') {
      if (!isFried) {
        const nPos = idxOf(`port:${part.id}:${part.type === 'capacitor' ? 'cap_pos' : 'lead_a'}`);
        const nNeg = idxOf(`port:${part.id}:${part.type === 'capacitor' ? 'cap_neg' : 'lead_b'}`);
        caps.push({ part, nPos, nNeg, capF: part.type === 'capacitor' ? 0.0012 : 0.00002 });
      }
    } else if (part.type === 'buzzer') {
      if (!isFried) {
        leds.push({
          part,
          isBuzzer: true,
          nAnode: idxOf(`port:${part.id}:buz_pos`),
          nCathode: idxOf(`port:${part.id}:buz_neg`),
          vf: 1.5,
          rOn: 140,
        });
      }
    } else if (part.type === 'heatsink') {
      if (!isFried) {
        linearResistors.push({
          part,
          nA: idxOf(`port:${part.id}:pwm_5v`),
          nB: idxOf(`port:${part.id}:pwm_gnd`),
          g: 1 / 28,
          ohms: 28,
        });
      }
    } else if (part.type === 'pi5_cooler') {
      if (!isFried && part.dims.fanEnabled !== false) {
        linearResistors.push({
          part,
          nA: idxOf(`fan_vcc:${part.id}`),
          nB: idxOf(`fan_gnd:${part.id}`),
          g: 1 / 26,
          ohms: 26,
        });
      }
    }

    const profile = MODULE_LOAD_PROFILES[part.type];
    if (profile && !isFried) {
      let nPos = -1;
      let nNeg = -1;
      const gndPort = part.ports.find((pt) => !pt.id.startsWith('bb_') && isGndPort(part, pt));
      const p5 = part.ports.find((pt) => is5vRailPort(part, pt));
      const p33 = part.ports.find((pt) => is33vRailPort(part, pt));

      if (gndPort) nNeg = idxOf(`port:${part.id}:${gndPort.id}`);
      else {
        const usbP = part.ports.find((pt) => isUsbPowerPort(pt));
        if (usbP) nNeg = idxOf(`usb_gnd:${part.id}:${usbP.id}`);
      }

      if (p5) nPos = idxOf(`port:${part.id}:${p5.id}`);
      else if (p33) nPos = idxOf(`port:${part.id}:${p33.id}`);
      else {
        const usbP = part.ports.find((pt) => isUsbPowerPort(pt) && is5vUsbInputPort(part, pt));
        if (usbP) nPos = idxOf(`usb_vbus:${part.id}:${usbP.id}`);
      }

      if (nPos >= 0 && nNeg >= 0) {
        activeLoads.push({ part, nPos, nNeg, profile });
      }
    }
  });

  wireBranches.forEach((wb) => {
    wb.nA = idxOf(wb.nodeA);
    wb.nB = idxOf(wb.nodeB);
    linearResistors.push({ wireBranch: wb, nA: wb.nA, nB: wb.nB, g: 1 / wb.rWire, ohms: wb.rWire });
  });

  multiCableLinks.forEach((ml) => {
    ml.nVbusA = idxOf(ml.vbusA);
    ml.nVbusB = idxOf(ml.vbusB);
    ml.nGndA = idxOf(ml.gndA);
    ml.nGndB = idxOf(ml.gndB);
    linearResistors.push({ multiLink: ml, channel: 'vbus', nA: ml.nVbusA, nB: ml.nVbusB, g: 1 / 0.08, ohms: 0.08 });
    linearResistors.push({ multiLink: ml, channel: 'gnd', nA: ml.nGndA, nB: ml.nGndB, g: 1 / 0.08, ohms: 0.08 });
  });

  let V = new Float64Array(N);
  const ledOn = new Uint8Array(leds.length);
  const bjtActive = new Uint8Array(bjts.length);
  const MAX_ITERS = 16;

  for (let iter = 0; iter < MAX_ITERS; iter++) {
    const G = Array.from({ length: N }, () => new Float64Array(N));
    const I = new Float64Array(N);

    const addCond = (a, b, g) => {
      if (a < 0 || b < 0 || a === b || !Number.isFinite(g) || g <= 0) return;
      G[a][a] += g;
      G[b][b] += g;
      G[a][b] -= g;
      G[b][a] -= g;
    };
    const addCurr = (a, b, curr) => {
      // Positive current leaves b and enters a, forcing V[a] - V[b] = curr / g
      if (!Number.isFinite(curr)) return;
      if (a >= 0) I[a] += curr;
      if (b >= 0) I[b] -= curr;
    };

    for (let k = 0; k < N; k++) G[k][k] += 1e-9;
    if (gndRefIdx >= 0) G[gndRefIdx][gndRefIdx] += 1e6;

    sources.forEach((src) => {
      let rEff = src.rInt;
      if (iter > 0) {
        const vDiff = V[src.nPos] - V[src.nNeg];
        const iDraw = (src.voc - vDiff) / rEff;
        if (iDraw > src.iMax) {
          const overloadRatio = iDraw / src.iMax;
          rEff = src.rInt * Math.min(18, overloadRatio * overloadRatio);
        }
      }
      const gSrc = 1 / rEff;
      addCond(src.nPos, src.nNeg, gSrc);
      addCurr(src.nPos, src.nNeg, src.voc * gSrc);
    });

    linearResistors.forEach((lr) => addCond(lr.nA, lr.nB, lr.g));

    activeLoads.forEach((al) => {
      const vSupply = iter > 0 ? V[al.nPos] - V[al.nNeg] : al.profile.nomV;
      addCond(al.nPos, al.nNeg, vSupply > 1.2 ? 1 / al.profile.rLoad : 1e-5);

      if (al.profile.reg33V && vSupply >= 3.4) {
        const p33 = al.part.ports.find((pt) => is33vRailPort(al.part, pt));
        if (p33) {
          const n33 = idxOf(`port:${al.part.id}:${p33.id}`);
          const vOut33 = Math.min(3.3, vSupply - 0.15);
          const gReg = 1 / 0.35;
          addCond(n33, al.nNeg, gReg);
          addCurr(n33, al.nNeg, vOut33 * gReg);
        }
      }

      if (COMPUTE_TYPES.has(al.part.type) && vSupply >= 2.8 && al.part.dims?.gpioHighPorts) {
        Object.entries(al.part.dims.gpioHighPorts).forEach(([pid, isHigh]) => {
          if (!isHigh) return;
          const nGpio = idxOf(`port:${al.part.id}:${pid}`);
          const gGpio = 1 / 38;
          addCond(nGpio, al.nNeg, gGpio);
          addCurr(nGpio, al.nNeg, 3.3 * gGpio);
        });
      }
    });

    // Piecewise-linear LED & Buzzer diodes: V[nAnode] - V[nCathode] = Vf + I * rOn when conducting
    for (let i = 0; i < leds.length; i++) {
      const led = leds[i];
      if (ledOn[i]) {
        const gLed = 1 / (led.rOn || 18);
        addCond(led.nAnode, led.nCathode, gLed);
        addCurr(led.nAnode, led.nCathode, led.vf * gLed);
      } else {
        addCond(led.nAnode, led.nCathode, 1e-8);
      }
    }

    // NPN BJT Transistors (2N2222): V[nB] - V[nE] = 0.65 + Ib * 180 when active
    for (let i = 0; i < bjts.length; i++) {
      const bjt = bjts[i];
      if (bjtActive[i]) {
        const gBe = 1 / 180;
        addCond(bjt.nB, bjt.nE, gBe);
        addCurr(bjt.nB, bjt.nE, 0.65 * gBe);

        const vbe = V[bjt.nB] - V[bjt.nE];
        const vce = V[bjt.nC] - V[bjt.nE];
        const ib = Math.max(0, (vbe - 0.65) / 180);
        if (vce > 0.05 && ib > 1e-6) {
          const rCe = Math.max(1.5, 0.25 / Math.max(1e-5, ib * 95));
          addCond(bjt.nC, bjt.nE, 1 / rCe);
        } else {
          addCond(bjt.nC, bjt.nE, 1e-6);
        }
      } else {
        addCond(bjt.nB, bjt.nE, 1e-8);
        addCond(bjt.nC, bjt.nE, 1e-8);
      }
    }

    caps.forEach((cap) => {
      const vPrev = cap.part._simCapV || 0;
      const gCap = cap.capF / dtStep;
      addCond(cap.nPos, cap.nNeg, gCap);
      addCurr(cap.nPos, cap.nNeg, gCap * vPrev);
    });

    const nextV = solveLinearSystem(G, I);

    let stateFlipped = false;
    for (let i = 0; i < leds.length; i++) {
      const led = leds[i];
      const vd = nextV[led.nAnode] - nextV[led.nCathode];
      const wantOn = vd > led.vf + 1e-6 ? 1 : 0;
      if (wantOn !== ledOn[i]) {
        ledOn[i] = wantOn;
        stateFlipped = true;
      }
    }
    for (let i = 0; i < bjts.length; i++) {
      const bjt = bjts[i];
      const vbe = nextV[bjt.nB] - nextV[bjt.nE];
      const wantAct = vbe > 0.65 + 1e-6 ? 1 : 0;
      if (wantAct !== bjtActive[i]) {
        bjtActive[i] = wantAct;
        stateFlipped = true;
      }
    }

    const damp = stateFlipped && iter >= 6 ? 0.55 : 1.0;
    let maxDelta = 0;
    for (let k = 0; k < N; k++) {
      const blended = iter === 0 || damp >= 1.0 ? nextV[k] : V[k] + (nextV[k] - V[k]) * damp;
      maxDelta = Math.max(maxDelta, Math.abs(blended - V[k]));
      V[k] = blended;
    }

    if (iter >= 1 && !stateFlipped && maxDelta < 1e-7) break;
  }

  caps.forEach((cap) => {
    const vNow = V[cap.nPos] - V[cap.nNeg];
    cap.part._simCapV = Number.isFinite(vNow) ? vNow : 0;
  });

  return { V, sources, activeLoads };
}

export function solveCircuitNow(dt = 0.016) {
  const { placedParts, cableManager } = appState;
  const flowSign = appState.simFlowMode === 'electron' ? -1 : 1;

  const emptyResult = {
    powered: Boolean(appState.simPowerEnabled),
    totalWatts: 0,
    totalCurrentMa: 0,
    activeSources: 0,
    friedCount: 0,
    brownoutCount: 0,
    parts: new Map(),
    cables: new Map(),
    breadboards: new Map(),
    diagnostics: [],
  };

  if (!appState.simPowerEnabled || placedParts.length === 0) {
    placedParts.forEach((p) => {
      p._sim = {
        powered: false,
        voltage: 0,
        currentMa: 0,
        watts: 0,
        brightness: 0,
        brownout: false,
        fried: Boolean(p._simFried),
        fryReason: p._simFryReason || null,
        thermal: 0,
        overheat: 0,
      };
      emptyResult.parts.set(p.id, p._sim);
    });
    cableManager?.cables?.forEach((c) => {
      c._sim = {
        volts: 0,
        amps: 0,
        watts: 0,
        energized: false,
        fault: false,
        direction: flowSign,
        strands: [],
      };
      emptyResult.cables.set(c.id, c._sim);
    });
    appState.simResult = emptyResult;
    return emptyResult;
  }

  const graph = buildCircuitGraph();
  const dtStep = Math.max(0.005, Math.min(0.16, dt));
  const solved = solveNodalVoltages(graph, dtStep);
  if (!solved) {
    appState.simResult = emptyResult;
    return emptyResult;
  }

  const ctx = { ...graph, ...solved };
  extractPartTelemetry(ctx, emptyResult, dtStep);
  extractCableFlows(ctx, emptyResult, flowSign);
  extractBreadboardCopperFlows(ctx, emptyResult, flowSign);

  appState.simResult = emptyResult;
  return emptyResult;
}