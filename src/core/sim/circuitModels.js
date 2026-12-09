// src/core/sim/circuitModels.js
export const MIN_ACTIVE_AMPS = 0.00001; // 0.01 mA (10 uA)

export const RESISTOR_OHM_MAP = {
  '10': 10,
  '47': 47,
  '100': 100,
  '220': 220,
  '330': 330,
  '470': 470,
  '1k': 1000,
  '2.2k': 2200,
  '4.7k': 4700,
  '10k': 10000,
  '100k': 100000,
};

export const LED_VF_MAP = {
  '#ef4444': 1.9,
  '#eab308': 2.1,
  '#22c55e': 2.2,
  '#3b82f6': 3.0,
  '#f8fafc': 3.1,
};

export const MODULE_LOAD_PROFILES = {
  pi5: { nomV: 5.0, minV: 4.55, maxV: 5.5, idleW: 3.4, rLoad: 7.4, reg33V: 0.65 },
  pi4: { nomV: 5.0, minV: 4.5, maxV: 5.5, idleW: 2.6, rLoad: 9.6, reg33V: 0.5 },
  esp32: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.35, rLoad: 65, reg33V: 0.5 },
  esp32_wroom32: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.38, rLoad: 62, reg33V: 0.5 },
  esp32_s3: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.45, rLoad: 54, reg33V: 0.5 },
  esp32_c6: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.32, rLoad: 70, reg33V: 0.5 },
  esp32_c3_supermini: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.25, rLoad: 90, reg33V: 0.35 },
  pico: { nomV: 5.0, minV: 1.8, maxV: 5.5, idleW: 0.16, rLoad: 140, reg33V: 0.3 },
  picow: { nomV: 5.0, minV: 1.8, maxV: 5.5, idleW: 0.28, rLoad: 85, reg33V: 0.3 },
  cyd: { nomV: 5.0, minV: 4.2, maxV: 5.5, idleW: 0.95, rLoad: 26, reg33V: 0.35 },
  lcd5: { nomV: 5.0, minV: 4.3, maxV: 5.5, idleW: 2.4, rLoad: 10.4 },
  lcd7: { nomV: 5.0, minV: 4.4, maxV: 5.5, idleW: 3.6, rLoad: 6.9 },
  oled: { nomV: 3.3, minV: 2.6, maxV: 5.5, idleW: 0.08, rLoad: 145 },
  nrf24: { nomV: 3.3, minV: 1.9, maxV: 3.6, idleW: 0.045, rLoad: 240 },
  nrf24_socket: { nomV: 5.0, minV: 3.0, maxV: 5.5, idleW: 0.06, rLoad: 400, reg33V: 0.15 },
  alfa: { nomV: 5.0, minV: 4.4, maxV: 5.5, idleW: 1.4, rLoad: 17.8 },
  dongle: { nomV: 5.0, minV: 4.3, maxV: 5.5, idleW: 0.25, rLoad: 100 },
  minispeaker: { nomV: 5.0, minV: 4.2, maxV: 5.5, idleW: 0.8, rLoad: 31 },
  adf4351: { nomV: 5.0, minV: 4.3, maxV: 5.5, idleW: 0.55, rLoad: 45 },
};

export const COMPUTE_TYPES = new Set([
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
]);

export function parseResistorOhms(val) {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  const s = String(val || '220').trim().toLowerCase();
  if (RESISTOR_OHM_MAP[s]) return RESISTOR_OHM_MAP[s];
  if (s.endsWith('k')) {
    const n = parseFloat(s.slice(0, -1));
    if (Number.isFinite(n) && n > 0) return n * 1000;
  }
  if (s.endsWith('m')) {
    const n = parseFloat(s.slice(0, -1));
    if (Number.isFinite(n) && n > 0) return n * 1e6;
  }
  const num = parseFloat(s);
  return Number.isFinite(num) && num > 0 ? num : 220;
}

export function computeLedBrightness(ma) {
  if (!Number.isFinite(ma) || ma < 0.01) return 0;
  const norm = ma / 20;
  const boost = ma > 20 ? 1 + Math.min(0.45, (ma - 20) * 0.012) : 1;
  return Math.max(0, Math.min(1.65, Math.pow(norm, 0.56) * boost));
}

export function createUnionFind() {
  const parent = new Map();
  function find(x) {
    if (!parent.has(x)) parent.set(x, x);
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r);
    let c = x;
    while (c !== r) {
      const n = parent.get(c);
      parent.set(c, r);
      c = n;
    }
    return r;
  }
  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  }
  return { find, union, keys: () => parent.keys() };
}

export function solveLinearSystem(A, b) {
  const n = b.length;
  if (n === 0) return new Float64Array(0);
  const M = A.map((row, i) => {
    const r = new Float64Array(n + 1);
    r.set(row);
    r[n] = b[i];
    return r;
  });

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) continue;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const diag = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / diag;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    const diag = M[r][r];
    if (Math.abs(diag) < 1e-12) {
      x[r] = 0;
      continue;
    }
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    const val = sum / diag;
    x[r] = Number.isFinite(val) ? val : 0;
  }
  return x;
}

export function isSingleConductorCable(c) {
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

export function resolveBreadboardHoleNet(bbPart, holeId) {
  const layout = bbPart?.getBreadboardLayout?.();
  if (layout?.holes) {
    const hit = layout.holes.find((h) => h.id === holeId);
    if (hit) return hit.netId;
  }
  const port = bbPart?.ports?.find((p) => p.id === `bb_${holeId}`);
  return port?.pinMeta?.netId || holeId;
}

export function isGndPort(part, port) {
  const sig = String(port?.pinMeta?.signal || '').toUpperCase();
  if (sig === 'GND' || sig === 'GROUND') return true;
  if ((part.type === 'aa2_holder' || part.type === 'aa4_holder') && port.id === 'pwr_neg') return true;
  const idLow = String(port.id || '').toLowerCase();
  if (idLow.includes('gnd') && !idLow.includes('pwm_')) return true;
  if (port.id === 'pwm_gnd' || port.id === 'oled_gnd') return true;
  return false;
}

export function is5vRailPort(part, port) {
  const sig = String(port?.pinMeta?.signal || '').toUpperCase();
  if (sig === 'VCC_5V' || sig === '5V') return true;
  const idLow = String(port.id || '').toLowerCase();
  if (idLow === 'gpio_5v' || idLow === 'gpio_pin_2' || idLow === 'gpio_pin_4' || idLow === 'vin' || idLow === '5v') {
    return true;
  }
  return false;
}

export function is33vRailPort(part, port) {
  const sig = String(port?.pinMeta?.signal || '').toUpperCase();
  if (sig === 'VCC_3V3' || sig === '3V3') return true;
  const idLow = String(port.id || '').toLowerCase();
  if (idLow === 'gpio_3v3' || idLow === '3v3' || idLow === 'pin_3v3') return true;
  return false;
}

export function isUsbPowerPort(port) {
  return port.kind === 'usbc' || port.kind === 'usba' || port.kind === 'microusb' || port.kind === 'barrel_dc';
}

export function is5vUsbInputPort(part, port) {
  if (part.type === 'battery') return false;
  if (COMPUTE_TYPES.has(part.type)) {
    return port.kind === 'usbc' || port.kind === 'microusb';
  }
  if (part.type === 'lcd5' || part.type === 'lcd7') {
    return port.id === 'usb_pwr' || port.id === 'usb_touch';
  }
  if (part.type === 'alfa' || part.type === 'dongle' || part.type === 'minispeaker') {
    return port.kind === 'usba' || port.kind === 'usbc' || port.kind === 'microusb';
  }
  return false;
}

export function getOrCreateSimNode(uf, key) {
  uf.find(key);
  return key;
}