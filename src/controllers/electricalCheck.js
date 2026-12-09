// src/controllers/electricalCheck.js
import { appState } from '../core/state.js';

const ACTIVE_MODULE_TYPES = new Set([
  'pi4',
  'pi5',
  'esp32',
  'esp32_wroom32',
  'esp32_s3',
  'esp32_c6',
  'esp32_c3_supermini',
  'pico',
  'picow',
  'cyd',
  'oled',
  'nrf24',
  'nrf24_socket',
  'aa2_holder',
  'aa4_holder',
  'battery',
  'adf4351',
  'lcd5',
  'lcd7',
]);

function createUnionFind() {
  const parent = new Map();

  function find(x) {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) {
      root = parent.get(root);
    }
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

  return { find, union, keys: () => parent.keys() };
}

function isSingleConductorCable(c) {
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

function resolveBreadboardHoleNet(bbPart, holeId) {
  const layout = bbPart?.getBreadboardLayout?.();
  if (layout?.holes) {
    const hit = layout.holes.find((h) => h.id === holeId);
    if (hit) return hit.netId;
  }
  const port = bbPart?.ports?.find((p) => p.id === `bb_${holeId}`);
  return port?.pinMeta?.netId || holeId;
}

function resolveEndpointNode(part, portId) {
  if (!part || !portId) return null;
  if (portId.startsWith('bb_')) {
    const netId = resolveBreadboardHoleNet(part, portId.slice(3));
    return `bb:${part.id}:${netId}`;
  }
  return `port:${part.id}:${portId}`;
}

function classifyPort(part, port) {
  const meta = port?.pinMeta || {};
  const sig = String(meta.signal || '').toUpperCase();
  const volt = meta.voltage;

  const isGnd =
    sig === 'GND' ||
    ((part.type === 'aa2_holder' || part.type === 'aa4_holder') && port.id === 'pwr_neg');

  const is5VSource =
    !isGnd &&
    sig !== 'USB_POWER_DATA' &&
    (sig === 'VCC_5V' || Number(volt) === 5);

  const is33VSource =
    !isGnd &&
    !is5VSource &&
    (sig === 'VCC_3V3' ||
      (part.type === 'aa2_holder' && port.id === 'pwr_pos' && meta.poweredOn !== false && Number(volt) > 0));

  const is33VPin =
    !isGnd &&
    !is5VSource &&
    !is33VSource &&
    volt != null &&
    Number(volt) > 0 &&
    Number(volt) <= 3.3 &&
    sig !== 'LED_ANODE' &&
    sig !== 'LED_CATHODE' &&
    sig !== 'PASSIVE';

  return {
    part,
    port,
    sig,
    volt: volt != null ? Number(volt) : null,
    isGnd,
    is5VSource,
    is33VSource,
    is33VPin,
    label: `${part.name} (${port.label || port.id})`,
  };
}

export function runElectricalCheck() {
  const { placedParts, partsById, cableManager } = appState;
  const findings = [];

  // Live DC Solver faults (fried parts, brownouts, thermal overloads)
  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart) return;
    const sim = part._sim;
    if (sim?.fried) {
      findings.push({
        level: 'err',
        title: `Fried Component: ${part.name}`,
        desc: sim.fryReason || 'Damaged by overvoltage or overcurrent. Fix wiring and click Replace Fried Parts.',
        part,
      });
    } else if (sim?.brownout) {
      findings.push({
        level: 'warn',
        title: `Brownout / Undervoltage: ${part.name}`,
        desc: `Receiving ${sim.voltage.toFixed(2)}V (insufficient for full operation; check battery switch, sag, or series resistance).`,
        part,
      });
    } else if (sim && sim.thermal > 0.75) {
      findings.push({
        level: 'warn',
        title: `High Thermal Load: ${part.name}`,
        desc: `Dissipating ${(sim.watts).toFixed(2)}W (${Math.round(sim.thermal * 100)}% of limit).`,
        part,
      });
    }
  });

  const uf = createUnionFind();
  const activePorts = new Map();
  const activePartsSet = new Set();

  function registerPortNode(part, portId) {
    if (!part || !portId || portId.startsWith('bb_')) return;
    const port = part.ports?.find((pt) => pt.id === portId);
    if (!port) return;
    const key = `port:${part.id}:${port.id}`;
    uf.find(key);
    activePorts.set(key, { part, port });
    activePartsSet.add(part);
  }

  placedParts.forEach((part) => {
    if (part.isHidden || part.isCasePart) return;
    const m = part.dims?.bbMount;
    if (!m || !Array.isArray(m.pins)) return;
    const bb = partsById.get(m.breadboardId);
    if (!bb || bb.isHidden) return;

    m.pins.forEach((pin) => {
      registerPortNode(part, pin.portId);
      const pNode = `port:${part.id}:${pin.portId}`;
      const bNode = `bb:${bb.id}:${pin.netId}`;
      uf.union(pNode, bNode);
    });
  });

  cableManager.cables.forEach((c) => {
    if (!isSingleConductorCable(c)) return;
    const pA = partsById.get(c.fromPartId);
    const pB = partsById.get(c.toPartId);
    if (!pA || !pB || pA.isHidden || pB.isHidden) return;

    registerPortNode(pA, c.fromPortId);
    registerPortNode(pB, c.toPortId);

    const nA = resolveEndpointNode(pA, c.fromPortId);
    const nB = resolveEndpointNode(pB, c.toPortId);
    if (nA && nB) uf.union(nA, nB);
  });

  const nets = new Map();
  for (const [nodeKey, entry] of activePorts.entries()) {
    const root = uf.find(nodeKey);
    if (!nets.has(root)) nets.set(root, []);
    nets.get(root).push(classifyPort(entry.part, entry.port));
  }

  const netInfoMap = new Map();
  for (const [root, items] of nets.entries()) {
    const gndItems = items.filter((i) => i.isGnd);
    const v5Items = items.filter((i) => i.is5VSource);
    const v33Items = items.filter((i) => i.is33VSource);
    const pin33Items = items.filter((i) => i.is33VPin);
    netInfoMap.set(root, { items, gndItems, v5Items, v33Items, pin33Items });

    const uniqueParts = [...new Set(items.map((i) => i.part))];

    if ((v5Items.length > 0 || v33Items.length > 0) && gndItems.length > 0) {
      const rail = v5Items.length > 0 ? '5V' : '3.3V';
      const src = v5Items[0] || v33Items[0];
      const gnd = gndItems[0];
      findings.push({
        level: 'err',
        title: `Short Circuit: ${rail} Tied to GND`,
        desc: `${src.label} is shorted directly to ${gnd.label}.`,
        parts: uniqueParts,
      });
    }

    if (v5Items.length > 0 && v33Items.length > 0) {
      findings.push({
        level: 'err',
        title: 'Rail Conflict: 5V Shorted to 3.3V',
        desc: `${v5Items[0].label} is tied directly to 3.3V rail ${v33Items[0].label}.`,
        parts: uniqueParts,
      });
    }

    if (v5Items.length > 0 && pin33Items.length > 0) {
      findings.push({
        level: 'err',
        title: `Overvoltage: 5V Into 3.3V Pin (${pin33Items[0].label})`,
        desc: `${v5Items[0].label} drives 5V directly into ${pin33Items.length} 3.3V-rated GPIO/logic pin(s).`,
        parts: uniqueParts,
      });
    }
  }

  const twoPinTypes = new Set(['led', 'resistor', 'capacitor', 'ceramic_cap', 'buzzer']);
  placedParts.forEach((part) => {
    if (part.isHidden || !twoPinTypes.has(part.type)) return;
    if (part.ports.length < 2) return;
    const p0Key = `port:${part.id}:${part.ports[0].id}`;
    const p1Key = `port:${part.id}:${part.ports[1].id}`;
    if (!activePorts.has(p0Key) || !activePorts.has(p1Key)) return;

    const r0 = uf.find(p0Key);
    const r1 = uf.find(p1Key);
    if (r0 === r1) {
      findings.push({
        level: 'err',
        title: `Shorted Component: ${part.name}`,
        desc: `Both leads (${part.ports[0].label} & ${part.ports[1].label}) are connected to the same breadboard/wire net.`,
        part,
      });
      return;
    }

    if (part.type === 'led') {
      const anodeKey = `port:${part.id}:anode`;
      const cathodeKey = `port:${part.id}:cathode`;
      if (!activePorts.has(anodeKey) || !activePorts.has(cathodeKey)) return;
      const aInfo = netInfoMap.get(uf.find(anodeKey));
      const cInfo = netInfoMap.get(uf.find(cathodeKey));
      if (!aInfo || !cInfo) return;

      const aHasPower = aInfo.v5Items.length > 0 || aInfo.v33Items.length > 0;
      const aHasGnd = aInfo.gndItems.length > 0;
      const cHasPower = cInfo.v5Items.length > 0 || cInfo.v33Items.length > 0;
      const cHasGnd = cInfo.gndItems.length > 0;

      if (aHasGnd && cHasPower) {
        findings.push({
          level: 'warn',
          title: `Reverse Polarity: ${part.name}`,
          desc: 'LED Anode (+) is tied to GND and Cathode (-) is tied to positive voltage.',
          part,
        });
      } else if (aHasPower && cHasGnd) {
        const rail = aInfo.v5Items.length > 0 ? '5V' : '3.3V';
        findings.push({
          level: 'warn',
          title: `Unprotected LED: ${part.name}`,
          desc: `Connected directly across ${rail} and GND without a series current-limiting resistor.`,
          part,
        });
      }
    }
  });

  const gndUf = createUnionFind();
  const interactionUf = createUnionFind();

  for (const nodeKey of uf.keys()) {
    const root = uf.find(nodeKey);
    gndUf.union(`net:${root}`, `net:${root}`);
  }

  cableManager.cables.forEach((c) => {
    if (c.freeEndGroup || !c.fromPartId || !c.toPartId) return;
    const pA = partsById.get(c.fromPartId);
    const pB = partsById.get(c.toPartId);
    if (!pA || !pB || pA.isHidden || pB.isHidden) return;
    interactionUf.union(`part:${pA.id}`, `part:${pB.id}`);
    if (!isSingleConductorCable(c)) {
      gndUf.union(`partgnd:${pA.id}`, `partgnd:${pB.id}`);
    }
  });

  for (const [root, items] of nets.entries()) {
    if (items.length < 2) continue;
    const firstNonGnd = items.find((i) => !i.isGnd);
    if (firstNonGnd) {
      items.forEach((item) => {
        if (!item.isGnd) {
          interactionUf.union(`part:${firstNonGnd.part.id}`, `part:${item.part.id}`);
        }
      });
    }
    items.forEach((item) => {
      if (item.isGnd) {
        gndUf.union(`partgnd:${item.part.id}`, `net:${root}`);
      }
    });
  }

  const activeModules = placedParts.filter(
    (p) => !p.isHidden && ACTIVE_MODULE_TYPES.has(p.type) && activePartsSet.has(p)
  );

  const reportedGndPairs = new Set();
  for (let i = 0; i < activeModules.length; i++) {
    const a = activeModules[i];
    const hasGndA = a.ports.some((pt) => classifyPort(a, pt).isGnd);
    if (!hasGndA) continue;
    for (let j = i + 1; j < activeModules.length; j++) {
      const b = activeModules[j];
      const hasGndB = b.ports.some((pt) => classifyPort(b, pt).isGnd);
      if (!hasGndB) continue;

      if (interactionUf.find(`part:${a.id}`) !== interactionUf.find(`part:${b.id}`)) {
        continue;
      }
      if (gndUf.find(`partgnd:${a.id}`) === gndUf.find(`partgnd:${b.id}`)) {
        continue;
      }

      const pairKey = [a.id, b.id].sort().join('::');
      if (reportedGndPairs.has(pairKey)) continue;
      reportedGndPairs.add(pairKey);

      findings.push({
        level: 'warn',
        title: `Missing Shared Ground: ${a.name} & ${b.name}`,
        desc: 'These modules share signal/power wiring without a common GND reference. Connect their GND pins.',
        parts: [a, b],
      });
    }
  }

  if (findings.length === 0 && activePartsSet.size > 0) {
    findings.push({
      level: 'ok',
      title: 'Electrical & Breadboard Check OK',
      desc: `Verified ${nets.size} wired net(s) across ${activePartsSet.size} active part(s): no shorts, rail clashes, or missing shared grounds.`,
    });
  }

  return findings;
}