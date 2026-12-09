// src/core/sim/circuitTelemetry.js
import { appState } from '../state.js';
import {
  LED_VF_MAP,
  parseResistorOhms,
  computeLedBrightness,
  resolveBreadboardHoleNet,
  isGndPort,
  is5vRailPort,
  is33vRailPort,
} from './circuitModels.js';

function handleThermalLimit(part, overAmount, reason, dtStep) {
  if (appState.simProtectedMode) {
    part._simThermal = Math.min(0.85, (part._simThermal || 0) + dtStep * 0.8);
    return false;
  }
  part._simThermal = (part._simThermal || 0) + dtStep * Math.max(0.7, overAmount * 1.4);
  if (part._simThermal >= 1.0 && !part._simFried) {
    part._simFried = true;
    part._simFryReason = reason;
    part._simSmokeRemaining = 5.5;
    appState.simDirty = true;
    return true;
  }
  return false;
}

export function extractPartTelemetry(ctx, emptyResult, dtStep) {
  const { placedParts, sources, activeLoads, V, idxOf } = ctx;
  let totalWatts = 0;
  let totalCurrentMa = 0;
  let activeSources = 0;
  let friedCount = 0;
  let brownoutCount = 0;

  sources.forEach((src) => {
    const vOut = V[src.nPos] - V[src.nNeg];
    const amps = Math.max(0, (src.voc - vOut) / src.rInt);
    if (amps > 0.0001 || src.voc > 0.1) activeSources++;
    const watts = Math.max(0, vOut * amps);
    totalWatts += watts;
    totalCurrentMa += amps * 1000;

    const pSim = {
      powered: src.voc > 0.1,
      voltage: vOut,
      currentMa: amps * 1000,
      watts,
      brightness: 1,
      brownout: vOut < src.voc * 0.82 && amps > src.iMax * 0.85,
      fried: Boolean(src.part._simFried),
      fryReason: src.part._simFryReason || null,
      thermal: Math.min(1, amps / Math.max(0.1, src.iMax)),
      overheat: 0,
    };
    if (pSim.brownout) brownoutCount++;
    src.part._sim = pSim;
    emptyResult.parts.set(src.part.id, pSim);
  });

  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart) return;
    if (emptyResult.parts.has(part.id)) return;

    if (part._simFried) {
      friedCount++;
      const pSim = {
        powered: false,
        voltage: 0,
        currentMa: 0,
        watts: 0,
        brightness: 0,
        brownout: false,
        fried: true,
        fryReason: part._simFryReason || 'Component damaged by overvoltage/overcurrent',
        thermal: 1,
        overheat: 1,
      };
      part._sim = pSim;
      emptyResult.parts.set(part.id, pSim);
      return;
    }

    let voltage = 0;
    let amps = 0;
    let watts = 0;
    let brightness = 0;
    let brownout = false;
    let thermal = 0;

    if (part.type === 'resistor') {
      const ohms = parseResistorOhms(part.dims.ohms);
      const dV = V[idxOf(`port:${part.id}:lead_a`)] - V[idxOf(`port:${part.id}:lead_b`)];
      voltage = Math.abs(dV);
      amps = voltage / ohms;
      watts = voltage * amps;
      thermal = Math.min(1, watts / 0.25);
      if (watts > 0.34) {
        handleThermalLimit(
          part,
          watts / 0.34,
          `Burned out: ${watts.toFixed(2)}W dissipated (> 0.25W 1/4W limit)`,
          dtStep
        );
      } else {
        part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.4);
      }
    } else if (part.type === 'led') {
      const colKey = String(part.dims.color || '#ef4444').toLowerCase();
      const vf = LED_VF_MAP[colKey] || 2.0;
      const vd = V[idxOf(`port:${part.id}:anode`)] - V[idxOf(`port:${part.id}:cathode`)];
      voltage = vd;
      if (vd > vf) {
        amps = (vd - vf) / 18;
        watts = vd * amps;
        const ma = amps * 1000;
        brightness = computeLedBrightness(ma);
        thermal = Math.min(1, ma / 35);
        if (ma > 38) {
          handleThermalLimit(
            part,
            ma / 38,
            `LED fried: ${ma.toFixed(0)}mA forward current (> 35mA max — add a series resistor!)`,
            dtStep
          );
        } else {
          part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.6);
        }
      } else if (vd < -5.5) {
        handleThermalLimit(
          part,
          Math.abs(vd) / 5.5,
          `LED fried: Reverse breakdown (${vd.toFixed(1)}V < -5V max)`,
          dtStep
        );
      } else {
        part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.6);
      }
    } else if (part.type === 'buzzer') {
      const vd = V[idxOf(`port:${part.id}:buz_pos`)] - V[idxOf(`port:${part.id}:buz_neg`)];
      voltage = vd;
      if (vd > 1.5) {
        amps = (vd - 1.5) / 140;
        watts = vd * amps;
        brightness = Math.min(1, (vd - 1.8) / 3.2);
      }
    } else if (part.type === 'potentiometer') {
      const w = Math.max(0.005, Math.min(0.995, part.dims.wiper ?? 0.5));
      const r1 = Math.max(5, w * 10000);
      const r2 = Math.max(5, (1 - w) * 10000);
      const v1 = V[idxOf(`port:${part.id}:pot_1`)];
      const vW = V[idxOf(`port:${part.id}:pot_w`)];
      const v3 = V[idxOf(`port:${part.id}:pot_3`)];
      const i1 = Math.abs(v1 - vW) / r1;
      const i2 = Math.abs(vW - v3) / r2;
      voltage = Math.max(Math.abs(v1 - vW), Math.abs(vW - v3));
      amps = Math.max(i1, i2);
      watts = Math.abs(v1 - vW) * i1 + Math.abs(vW - v3) * i2;
    } else if (part.type === 'switch') {
      const on = part.dims.poweredOn !== false;
      const vIn = V[idxOf(`port:${part.id}:pwr_in`)];
      const vOut = V[idxOf(`port:${part.id}:pwr_out`)];
      voltage = Math.max(Math.abs(vIn), Math.abs(vOut));
      amps = on ? Math.abs(vIn - vOut) / 0.04 : 0;
      watts = voltage * amps;
    } else if (part.type === 'tactswitch') {
      const pressed = Boolean(part.dims.pressed || part.dims.latched);
      const vA = V[idxOf(`port:${part.id}:sw_1a`)];
      const vB = V[idxOf(`port:${part.id}:sw_2a`)];
      voltage = Math.max(Math.abs(vA), Math.abs(vB));
      amps = pressed ? Math.abs(vA - vB) / 0.06 : 0;
      watts = voltage * amps;
    } else if (part.type === 'transistor') {
      const vbe = V[idxOf(`port:${part.id}:pin_b`)] - V[idxOf(`port:${part.id}:pin_e`)];
      const vce = V[idxOf(`port:${part.id}:pin_c`)] - V[idxOf(`port:${part.id}:pin_e`)];
      const ib = vbe > 0.65 ? (vbe - 0.65) / 180 : 0;
      const rCe = ib > 0 && vce > 0.05 ? Math.max(1.5, 0.25 / Math.max(1e-5, ib * 95)) : 1e6;
      const ic = vce > 0.05 ? vce / rCe : 0;
      voltage = vce;
      amps = ic + ib;
      watts = Math.max(0, vce * ic + vbe * ib);
      if (ic > 0.75 || watts > 0.7) {
        handleThermalLimit(
          part,
          Math.max(ic / 0.75, watts / 0.7),
          '2N2222 Transistor fried: Collector overcurrent (> 750mA)',
          dtStep
        );
      } else {
        part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.5);
      }
    } else if (part.type === 'capacitor' || part.type === 'ceramic_cap') {
      const nPos = idxOf(`port:${part.id}:${part.type === 'capacitor' ? 'cap_pos' : 'lead_a'}`);
      const nNeg = idxOf(`port:${part.id}:${part.type === 'capacitor' ? 'cap_neg' : 'lead_b'}`);
      voltage = V[nPos] - V[nNeg];
      if (part.type === 'capacitor' && voltage < -1.8) {
        handleThermalLimit(
          part,
          Math.abs(voltage) / 1.8,
          'Electrolytic capacitor exploded: Reverse polarity!',
          dtStep
        );
      }
    } else if (part.type === 'heatsink') {
      const vd = V[idxOf(`port:${part.id}:pwm_5v`)] - V[idxOf(`port:${part.id}:pwm_gnd`)];
      voltage = vd;
      amps = vd > 0.5 ? vd / 28 : 0;
      watts = Math.max(0, vd * amps);
      brightness = vd >= 3.2 ? Math.min(1.2, vd / 5.0) : 0;
      brownout = vd > 0.6 && vd < 3.2;
    } else if (part.type === 'pi5_cooler') {
      const vd = V[idxOf(`fan_vcc:${part.id}`)] - V[idxOf(`fan_gnd:${part.id}`)];
      const enabled = part.dims.fanEnabled !== false;
      voltage = vd;
      amps = enabled && vd > 0.5 ? vd / 26 : 0;
      watts = Math.max(0, vd * amps);
      brightness = enabled && vd >= 4.4 ? Math.min(1.2, vd / 5.0) : enabled && vd >= 3.0 ? 0.35 : 0;
      brownout = enabled && vd > 0.6 && vd < 4.4;
    } else {
      const al = activeLoads.find((a) => a.part === part);
      if (al) {
        const vd = V[al.nPos] - V[al.nNeg];
        voltage = vd;
        amps = vd > 1.2 ? vd / al.profile.rLoad : 0;
        watts = Math.max(0, vd * amps);
        if (vd > al.profile.maxV + 0.6) {
          handleThermalLimit(
            part,
            vd / al.profile.maxV,
            `Overvoltage fried ${part.name}: ${vd.toFixed(1)}V > ${al.profile.maxV}V max!`,
            dtStep
          );
        } else if (vd > 0.8 && vd < al.profile.minV) {
          brownout = true;
          brightness = Math.max(0.15, ((vd - 0.8) / (al.profile.minV - 0.8)) * 0.55);
          part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.5);
        } else if (vd >= al.profile.minV) {
          brightness = 1.0;
          part._simThermal = Math.max(0, (part._simThermal || 0) - dtStep * 0.5);
        }
      }
    }

    if (brownout) brownoutCount++;

    const pSim = {
      powered: voltage > 0.4 || amps > 0.00001,
      voltage,
      currentMa: amps * 1000,
      watts,
      brightness,
      brownout,
      fried: Boolean(part._simFried),
      fryReason: part._simFryReason || null,
      thermal,
      overheat: Math.min(1, part._simThermal || 0),
    };
    part._sim = pSim;
    emptyResult.parts.set(part.id, pSim);
  });

  emptyResult.totalWatts = totalWatts;
  emptyResult.totalCurrentMa = totalCurrentMa;
  emptyResult.activeSources = activeSources;
  emptyResult.friedCount = friedCount;
  emptyResult.brownoutCount = brownoutCount;
}

export function extractCableFlows(ctx, emptyResult, flowSign) {
  const { partsById, cableManager, wireBranches, multiCableLinks, V, idxOf } = ctx;

  cableManager?.cables?.forEach((cable) => {
    const wb = wireBranches.find((w) => w.cable === cable);
    if (wb) {
      const vA = V[wb.nA];
      const vB = V[wb.nB];
      const amps = (vA - vB) / wb.rWire;
      const volts = Math.max(Math.abs(vA), Math.abs(vB));
      const watts = volts * Math.abs(amps);
      const energized = volts > 0.15;
      const dir = (amps >= 0 ? 1 : -1) * flowSign;
      const fault = Math.abs(amps) > 4.2;
      cable._sim = {
        volts,
        amps: Math.abs(amps),
        signedAmps: amps,
        watts,
        energized,
        fault,
        direction: dir,
        strands: [
          {
            label: cable.label || 'Conductor',
            volts,
            currentAmps: Math.abs(amps),
            watts,
            energized,
            fault,
            direction: dir,
          },
        ],
      };
      emptyResult.cables.set(cable.id, cable._sim);
      return;
    }

    const ml = multiCableLinks.find((m) => m.cable === cable);
    if (ml) {
      const vVbus = Math.max(Math.abs(V[ml.nVbusA]), Math.abs(V[ml.nVbusB]));
      const iVbus = (V[ml.nVbusA] - V[ml.nVbusB]) / 0.08;
      const iGnd = (V[ml.nGndA] - V[ml.nGndB]) / 0.08;
      const mainAmps = Math.max(Math.abs(iVbus), Math.abs(iGnd));
      const watts = vVbus * mainAmps;
      const energized = vVbus > 0.15;
      const vbusDir = (iVbus >= 0 ? 1 : -1) * flowSign;
      const gndDir = Math.abs(iGnd) > 0.0002 ? (iGnd >= 0 ? 1 : -1) * flowSign : -vbusDir;
      const fault = mainAmps > 5.0;

      if (ml.kind === 'pwm_4pin') {
        const fanActive = ml.cooler?._sim?.powered && (ml.cooler?._sim?.brightness || 0) > 0.1;
        cable._sim = {
          volts: vVbus,
          amps: mainAmps,
          watts,
          energized,
          fault,
          direction: vbusDir,
          strands: [
            {
              label: 'GND Return',
              volts: vVbus,
              currentAmps: Math.abs(iGnd),
              watts: vVbus * Math.abs(iGnd) * 0.45,
              energized,
              fault,
              direction: gndDir,
            },
            {
              label: '5V Supply',
              volts: vVbus,
              currentAmps: Math.abs(iVbus),
              watts,
              energized,
              fault,
              direction: vbusDir,
            },
            {
              label: 'Tach RPM',
              volts: fanActive ? 3.3 : 0,
              currentAmps: fanActive ? 0.004 : 0,
              watts: fanActive ? 0.015 : 0,
              energized: fanActive,
              fault: false,
              direction: -vbusDir,
            },
            {
              label: 'PWM Control',
              volts: fanActive ? 3.3 : 0,
              currentAmps: fanActive ? 0.003 : 0,
              watts: fanActive ? 0.012 : 0,
              energized: fanActive,
              fault: false,
              direction: vbusDir,
            },
          ],
        };
      } else {
        cable._sim = {
          volts: vVbus,
          amps: mainAmps,
          watts,
          energized,
          fault,
          direction: vbusDir,
          strands: [
            {
              label: 'VBUS (+5V)',
              volts: vVbus,
              currentAmps: Math.abs(iVbus),
              watts,
              energized,
              fault,
              direction: vbusDir,
            },
            {
              label: 'Data / Sense',
              volts: energized && mainAmps > 0.005 ? 3.3 : 0,
              currentAmps: energized && mainAmps > 0.005 ? 0.012 : 0,
              watts: energized && mainAmps > 0.005 ? 0.04 : 0,
              energized: energized && mainAmps > 0.005,
              fault: false,
              direction: vbusDir,
            },
            {
              label: 'GND Return',
              volts: vVbus,
              currentAmps: Math.abs(iGnd),
              watts: watts * 0.55,
              energized,
              fault,
              direction: gndDir,
            },
          ],
        };
      }
      emptyResult.cables.set(cable.id, cable._sim);
      return;
    }

    const pA = partsById.get(cable.fromPartId);
    let endAVolts = 0;
    if (pA) {
      if (cable.fromPortId?.startsWith('bb_')) {
        const netId = resolveBreadboardHoleNet(pA, cable.fromPortId.slice(3));
        const nIdx = idxOf(`bb:${pA.id}:${netId}`);
        if (nIdx != null) endAVolts = Math.abs(V[nIdx]);
      } else {
        const nPort = idxOf(`port:${pA.id}:${cable.fromPortId}`);
        const nUsb = idxOf(`usb_vbus:${pA.id}:${cable.fromPortId}`);
        endAVolts = Math.max(
          nPort != null ? Math.abs(V[nPort]) : 0,
          nUsb != null ? Math.abs(V[nUsb]) : 0
        );
      }
    }
    const energized = endAVolts > 0.2;
    cable._sim = {
      volts: endAVolts,
      amps: 0,
      watts: 0,
      energized,
      fault: false,
      direction: flowSign,
      strands: [
        {
          label: 'Open Circuit',
          volts: endAVolts,
          currentAmps: 0,
          watts: 0,
          energized,
          fault: false,
          direction: flowSign,
        },
      ],
    };
    emptyResult.cables.set(cable.id, cable._sim);
  });
}

export function extractBreadboardCopperFlows(ctx, emptyResult, flowSign) {
  const { placedParts, bbTaps, wireBranches, V, idxOf } = ctx;
  const portInjectionAmps = new Map();
  const addPortInj = (partId, portId, ampsEnteringBb) => {
    const k = `port:${partId}:${portId}`;
    portInjectionAmps.set(k, (portInjectionAmps.get(k) || 0) + ampsEnteringBb);
  };

  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart || !part.dims?.bbMount) return;
    const sim = emptyResult.parts.get(part.id);
    if (!sim || part._simFried) return;

    if (part.type === 'resistor') {
      const ohms = parseResistorOhms(part.dims.ohms);
      const iAB = (V[idxOf(`port:${part.id}:lead_a`)] - V[idxOf(`port:${part.id}:lead_b`)]) / ohms;
      addPortInj(part.id, 'lead_a', -iAB);
      addPortInj(part.id, 'lead_b', iAB);
    } else if (part.type === 'led') {
      const colKey = String(part.dims.color || '#ef4444').toLowerCase();
      const vf = LED_VF_MAP[colKey] || 2.0;
      const vd = V[idxOf(`port:${part.id}:anode`)] - V[idxOf(`port:${part.id}:cathode`)];
      const iLed = vd > vf ? (vd - vf) / 18 : 0;
      addPortInj(part.id, 'anode', -iLed);
      addPortInj(part.id, 'cathode', iLed);
    } else if (part.type === 'buzzer') {
      const vd = V[idxOf(`port:${part.id}:buz_pos`)] - V[idxOf(`port:${part.id}:buz_neg`)];
      const iBuz = vd > 1.5 ? (vd - 1.5) / 140 : 0;
      addPortInj(part.id, 'buz_pos', -iBuz);
      addPortInj(part.id, 'buz_neg', iBuz);
    } else if (part.type === 'potentiometer') {
      const w = Math.max(0.005, Math.min(0.995, part.dims.wiper ?? 0.5));
      const r1 = Math.max(5, w * 10000);
      const r2 = Math.max(5, (1 - w) * 10000);
      const i1W = (V[idxOf(`port:${part.id}:pot_1`)] - V[idxOf(`port:${part.id}:pot_w`)]) / r1;
      const iW3 = (V[idxOf(`port:${part.id}:pot_w`)] - V[idxOf(`port:${part.id}:pot_3`)]) / r2;
      addPortInj(part.id, 'pot_1', -i1W);
      addPortInj(part.id, 'pot_w', i1W - iW3);
      addPortInj(part.id, 'pot_3', iW3);
    } else if (part.type === 'tactswitch' && (part.dims.pressed || part.dims.latched)) {
      const iAB = (V[idxOf(`port:${part.id}:sw_1a`)] - V[idxOf(`port:${part.id}:sw_2a`)]) / 0.06;
      addPortInj(part.id, 'sw_1a', -iAB);
      addPortInj(part.id, 'sw_2a', iAB);
    } else if (part.type === 'transistor') {
      const vbe = V[idxOf(`port:${part.id}:pin_b`)] - V[idxOf(`port:${part.id}:pin_e`)];
      const vce = V[idxOf(`port:${part.id}:pin_c`)] - V[idxOf(`port:${part.id}:pin_e`)];
      const ib = vbe > 0.65 ? (vbe - 0.65) / 180 : 0;
      const rCe = ib > 0 && vce > 0.05 ? Math.max(1.5, 0.25 / Math.max(1e-5, ib * 95)) : 1e6;
      const ic = vce > 0.05 ? vce / rCe : 0;
      addPortInj(part.id, 'pin_b', -ib);
      addPortInj(part.id, 'pin_c', -ic);
      addPortInj(part.id, 'pin_e', ic + ib);
    } else {
      const iMod = (sim.currentMa || 0) / 1000;
      if (iMod > 0.00001) {
        part.dims.bbMount.pins.forEach((pin) => {
          const pt = part.ports.find((p) => p.id === pin.portId);
          if (!pt) return;
          if (isGndPort(part, pt)) addPortInj(part.id, pin.portId, iMod);
          else if (is5vRailPort(part, pt) || is33vRailPort(part, pt)) addPortInj(part.id, pin.portId, -iMod);
        });
      }
    }
  });

  const wireTapInj = new Map();
  wireBranches.forEach((wb) => {
    const amps = (V[wb.nA] - V[wb.nB]) / wb.rWire;
    if (wb.fromBbId && wb.fromHoleId) {
      wireTapInj.set(`wiretap:${wb.cable.id}:${wb.fromBbId}:${wb.fromHoleId}`, -amps);
    }
    if (wb.toBbId && wb.toHoleId) {
      wireTapInj.set(`wiretap:${wb.cable.id}:${wb.toBbId}:${wb.toHoleId}`, amps);
    }
  });

  placedParts.forEach((bbPart) => {
    if (!bbPart.isBreadboard?.() || bbPart.isHidden) return;
    const netMap = bbTaps.get(bbPart.id);
    const netsOut = new Map();

    if (netMap) {
      for (const [netId, taps] of netMap.entries()) {
        const nIdx = idxOf(`bb:${bbPart.id}:${netId}`);
        const volts = nIdx != null ? Math.abs(V[nIdx]) : 0;
        const enrichedTaps = taps.map((t) => {
          const amps = portInjectionAmps.get(t.nodeKey) ?? wireTapInj.get(t.nodeKey) ?? 0;
          return { ...t, amps };
        });

        const maxTapAmps = enrichedTaps.reduce((mx, t) => Math.max(mx, Math.abs(t.amps)), 0);
        const watts = volts * maxTapAmps;
        const fault = maxTapAmps > 4.2;

        netsOut.set(netId, {
          netId,
          kind: enrichedTaps[0]?.kind || 'main',
          volts,
          maxAmps: maxTapAmps,
          watts,
          energized: volts > 0.15,
          fault,
          directionSign: flowSign,
          taps: enrichedTaps,
        });
      }
    }

    emptyResult.breadboards.set(bbPart.id, { nets: netsOut });
  });
}