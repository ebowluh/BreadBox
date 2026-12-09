// src/cables/cableCatalog.js
import * as THREE from 'three';

export const CONNECTOR_LABELS = {
  usbc: 'USB-C',
  usba: 'USB-A',
  microusb: 'Micro-USB',
  hdmi: 'HDMI',
  microhdmi: 'Micro-HDMI',
  trs35: '3.5mm Aux',
  dupont: 'DuPont / Breadboard Pin',
  pwm: 'PWM Fan Header',
  spk_wire: 'Speaker / JST 2-Pin',
  jst4: '4-Pin JST 1.25mm',
  sma: 'SMA / RP-SMA Coax',
  barrel_dc: 'DC Barrel (5.5×2.1mm)',
  header_2x4: '2×4 Socket / Ribbon',
  generic: 'Connector',
};

export const DUPONT_WIRE_COLORS = [
  { key: 'dupont_red', label: 'Red (VCC)', hex: '#ef4444' },
  { key: 'dupont_blk', label: 'Black (GND)', hex: '#181a1f' },
  { key: 'dupont_yel', label: 'Yellow', hex: '#facc15' },
  { key: 'dupont_grn', label: 'Green', hex: '#22c55e' },
  { key: 'dupont_blu', label: 'Blue', hex: '#3b82f6' },
  { key: 'dupont_org', label: 'Orange', hex: '#f97316' },
];

export const CABLE_COLOR_PRESETS = [
  { label: 'Red', hex: '#ef4444' },
  { label: 'Black', hex: '#181a1f' },
  { label: 'Yellow', hex: '#facc15' },
  { label: 'Green', hex: '#22c55e' },
  { label: 'Blue', hex: '#3b82f6' },
  { label: 'Orange', hex: '#f97316' },
  { label: 'Slate', hex: '#475569' },
];

export function inferPortKind(portId = '', portLabel = '') {
  const s = `${portId} ${portLabel}`.toLowerCase();
  if (
    s.includes('uart_jst') ||
    s.includes('spi_jst') ||
    s.includes('io_jst') ||
    s.includes('jst4') ||
    s.includes('4-pin jst')
  ) {
    return 'jst4';
  }
  if (s.includes('sma') || s.includes('mclk') || s.includes('rf_out') || s.includes('rf_sma')) {
    return 'sma';
  }
  if (s.includes('dc_in') || s.includes('barrel')) {
    return 'barrel_dc';
  }
  if (s.includes('nrf_socket') || s.includes('nrf_header') || s.includes('header_2x4')) {
    return 'header_2x4';
  }
  if (s.includes('micro_hdmi') || s.includes('micro-hdmi') || s.includes('microhdmi')) return 'microhdmi';
  if (s.includes('hdmi')) return 'hdmi';
  if (
    s.includes('usbc') ||
    s.includes('usb-c') ||
    s.includes('usb_c') ||
    s.includes('type-c') ||
    s.includes('typec')
  ) {
    return 'usbc';
  }
  if (s.includes('micro_in') || s.includes('micro-usb') || s.includes('microusb') || s.includes('micro')) {
    return 'microusb';
  }
  if (
    s.includes('usba') ||
    s.includes('usb-a') ||
    s.includes('usb2') ||
    s.includes('usb3') ||
    s.includes('usb_out') ||
    s.includes('usb')
  ) {
    return 'usba';
  }
  if (s.includes('aux') || s.includes('audio') || s.includes('3.5') || s.includes('trs') || s.includes('headphone')) {
    return 'trs35';
  }
  if (
    s.includes('gpio_') ||
    s.includes('pwm_5v') ||
    s.includes('pwm_gnd') ||
    s.includes('pwm_txd') ||
    s.includes('dupont') ||
    s.includes('bb_') ||
    s.includes('pin_') ||
    s.includes('dbg_') ||
    s.includes('pwr_vcc') ||
    s.includes('pwr_gnd') ||
    s.includes('pwr_pos') ||
    s.includes('pwr_neg') ||
    s.includes('oled_') ||
    s.includes('pot_') ||
    s.includes('sw_') ||
    s.includes('buz_') ||
    s.includes('cap_') ||
    s.includes('lead_') ||
    s.includes('anode') ||
    s.includes('cathode')
  ) {
    return 'dupont';
  }
  if (s.includes('pwr_in')) return 'usbc';
  if (s.includes('pwm') || s.includes('fan')) return 'pwm';
  if (s.includes('spk_') || s.includes('wire_out') || s.includes('speaker') || s.includes('jst')) return 'spk_wire';
  return 'generic';
}

export function isPortCompatible(portKind, requiredKind) {
  if (!requiredKind || requiredKind === 'generic' || portKind === 'generic') return true;
  return portKind === requiredKind;
}

export const CABLE_TYPES = {
  // --- RF Coaxial SMA / RP-SMA Cables ---
  sma_sma: {
    label: 'SMA Coax Pigtail (RG316 Gold)',
    fromKind: 'sma',
    toKind: 'sma',
    color: 0xd97706,
    plugColor: 0xeab308,
    radius: 1.0,
    plugLength: 10.5,
    plugStyle: 'sma',
  },
  sma_sma_blk: {
    label: 'SMA Coax Jumper (RG174 Black)',
    fromKind: 'sma',
    toKind: 'sma',
    color: 0x181a1f,
    plugColor: 0xeab308,
    radius: 1.15,
    plugLength: 10.5,
    plugStyle: 'sma',
  },

  // --- DC 5.5x2.1mm Barrel Power Cables ---
  dc_barrel_usba: {
    label: 'DC Barrel 5.5mm → USB-A Power',
    fromKind: 'barrel_dc',
    toKind: 'usba',
    color: 0x181a1f,
    plugColor: 0x151821,
    radius: 1.55,
    plugLength: 13.0,
    plugStyle: 'barrel_dc',
  },
  dc_barrel_dupont: {
    label: 'DC Barrel 5.5mm → DuPont Power',
    fromKind: 'barrel_dc',
    toKind: 'dupont',
    color: 0xef4444,
    plugColor: 0x151821,
    radius: 1.15,
    plugLength: 12.0,
    plugStyle: 'barrel_dc',
  },
  dupont_dc_barrel: {
    label: 'DuPont Power → DC Barrel 5.5mm',
    fromKind: 'dupont',
    toKind: 'barrel_dc',
    color: 0xef4444,
    plugColor: 0x151821,
    radius: 1.15,
    plugLength: 12.0,
    plugStyle: 'dupont',
    hiddenInPopup: true,
  },

  // --- 2x4 Header / nRF24 Breakout Ribbon ---
  header2x4_ribbon: {
    label: '2×4 Pin Ribbon (nRF24 ↔ Breakout)',
    fromKind: 'header_2x4',
    toKind: 'header_2x4',
    color: 0x334155,
    plugColor: 0x111317,
    radius: 1.4,
    plugLength: 8.5,
    plugStyle: 'header_2x4',
  },

  // --- 4-Pin JST 1.25mm Breakout & Patch Cables ---
  jst4_dupont: {
    label: 'JST 1.25mm 4-Pin → 4× DuPont Splitter',
    fromKind: 'jst4',
    toKind: 'dupont',
    isSplitter4: true,
    branchColors: [0xef4444, 0xfacc15, 0x22c55e, 0x181a1f],
    branchLabels: ['Pin 1 (Red)', 'Pin 2 (Yellow)', 'Pin 3 (Green)', 'Pin 4 (Black)'],
    color: 0xfacc15,
    plugColor: 0xf1f5f9,
    radius: 0.56,
    plugLength: 7.4,
    plugStyle: 'jst4',
  },
  jst4_jst4: {
    label: 'JST 1.25mm 4-Pin → 4-Pin JST Cable',
    fromKind: 'jst4',
    toKind: 'jst4',
    color: 0xe2e8f0,
    plugColor: 0xf1f5f9,
    radius: 1.05,
    plugLength: 7.4,
    plugStyle: 'jst4',
  },

  // --- USB-C Cables ---
  usbc: {
    label: 'USB-C → USB-C (Red Power)',
    fromKind: 'usbc',
    toKind: 'usbc',
    color: 0xef4444,
    plugColor: 0x151821,
    radius: 1.7,
    plugLength: 13,
    plugStyle: 'usbc',
  },
  usbc_usbc_blk: {
    label: 'USB-C → USB-C (Black)',
    fromKind: 'usbc',
    toKind: 'usbc',
    color: 0x181c24,
    plugColor: 0x151821,
    radius: 1.7,
    plugLength: 13,
    plugStyle: 'usbc',
  },
  usbc_usba: {
    label: 'USB-C → USB-A (Data/Power)',
    fromKind: 'usbc',
    toKind: 'usba',
    color: 0x3b82f6,
    plugColor: 0x1a202c,
    radius: 1.75,
    plugLength: 13,
  },
  usbc_micro: {
    label: 'USB-C → Micro-USB',
    fromKind: 'usbc',
    toKind: 'microusb',
    color: 0x1e293b,
    plugColor: 0x151821,
    radius: 1.6,
    plugLength: 12,
  },

  // --- USB-A Cables ---
  usba_usbc: {
    label: 'USB-A → USB-C (Red Power)',
    fromKind: 'usba',
    toKind: 'usbc',
    color: 0xef4444,
    plugColor: 0x151821,
    radius: 1.75,
    plugLength: 13,
  },
  usbdata: {
    label: 'USB-A → USB-A (Blue Data)',
    fromKind: 'usba',
    toKind: 'usba',
    color: 0x3b82f6,
    plugColor: 0x1a202c,
    radius: 1.8,
    plugLength: 14,
    plugStyle: 'usba',
  },
  usba_micro: {
    label: 'USB-A → Micro-USB',
    fromKind: 'usba',
    toKind: 'microusb',
    color: 0x1e293b,
    plugColor: 0x151821,
    radius: 1.6,
    plugLength: 13,
  },
  usba_green: {
    label: 'USB-A → USB-A (Green Pigtail)',
    fromKind: 'usba',
    toKind: 'usba',
    color: 0x22c55e,
    plugColor: 0x151821,
    radius: 1.8,
    plugLength: 13,
    plugStyle: 'usba',
  },
  usbspeaker: {
    label: 'USB-A → USB-A (Black)',
    fromKind: 'usba',
    toKind: 'usba',
    color: 0x15171c,
    plugColor: 0x1c1e24,
    radius: 1.45,
    plugLength: 15,
    plugStyle: 'usba',
  },
  usba_dc_barrel: {
    label: 'USB-A → DC 5.5mm Barrel Power',
    fromKind: 'usba',
    toKind: 'barrel_dc',
    color: 0x181a1f,
    plugColor: 0x151821,
    radius: 1.55,
    plugLength: 13,
    plugStyle: 'usba',
  },

  // --- Micro-USB Cables ---
  micro_usba: {
    label: 'Micro-USB → USB-A',
    fromKind: 'microusb',
    toKind: 'usba',
    color: 0x1e293b,
    plugColor: 0x151821,
    radius: 1.6,
    plugLength: 13,
  },
  micro_usbc: {
    label: 'Micro-USB → USB-C',
    fromKind: 'microusb',
    toKind: 'usbc',
    color: 0xef4444,
    plugColor: 0x151821,
    radius: 1.6,
    plugLength: 12,
  },

  // --- HDMI Cables ---
  hdmi: {
    label: 'HDMI → Micro-HDMI',
    fromKind: 'hdmi',
    toKind: 'microhdmi',
    color: 0x1b2230,
    plugColor: 0x262f3f,
    radius: 2.15,
    plugLength: 16,
  },
  hdmi_hdmi: {
    label: 'HDMI → HDMI',
    fromKind: 'hdmi',
    toKind: 'hdmi',
    color: 0x1b2230,
    plugColor: 0x262f3f,
    radius: 2.25,
    plugLength: 17,
  },
  microhdmi_hdmi: {
    label: 'Micro-HDMI → HDMI',
    fromKind: 'microhdmi',
    toKind: 'hdmi',
    color: 0x1b2230,
    plugColor: 0x262f3f,
    radius: 2.15,
    plugLength: 16,
  },
  microhdmi_microhdmi: {
    label: 'Micro-HDMI → Micro-HDMI',
    fromKind: 'microhdmi',
    toKind: 'microhdmi',
    color: 0x1b2230,
    plugColor: 0x262f3f,
    radius: 1.85,
    plugLength: 14,
  },

  // --- Audio ---
  audio35: {
    label: '3.5mm Aux → 3.5mm Aux',
    fromKind: 'trs35',
    toKind: 'trs35',
    color: 0x15171c,
    plugColor: 0x1f242d,
    radius: 1.25,
    plugLength: 16,
    plugStyle: 'trs35',
  },

  // --- Breadboard & GPIO DuPont Jumper Wires ---
  dupont_red: {
    label: 'DuPont Jumper Wire (Red / VCC)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0xef4444,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },
  dupont_blk: {
    label: 'DuPont Jumper Wire (Black / GND)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0x181a1f,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },
  dupont_yel: {
    label: 'DuPont Jumper Wire (Yellow)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0xfacc15,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },
  dupont_grn: {
    label: 'DuPont Jumper Wire (Green)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0x22c55e,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },
  dupont_blu: {
    label: 'DuPont Jumper Wire (Blue)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0x3b82f6,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },
  dupont_org: {
    label: 'DuPont Jumper Wire (Orange)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0xf97316,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 9.0,
    plugStyle: 'dupont',
  },

  // --- Fan / GPIO DuPont Wires (Legacy aliases) ---
  fan_5v: {
    label: '5V DuPont Wire (Red)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0xef4444,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 8.5,
    plugStyle: 'dupont',
    hiddenInPopup: true,
  },
  fan_gnd: {
    label: 'GND DuPont Wire (Black)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0x181a1f,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 8.5,
    plugStyle: 'dupont',
    hiddenInPopup: true,
  },
  fan_pwm: {
    label: 'Signal / PWM DuPont (Blue)',
    fromKind: 'dupont',
    toKind: 'dupont',
    color: 0x60a5fa,
    plugColor: 0x111317,
    radius: 0.58,
    plugLength: 8.5,
    plugStyle: 'dupont',
    hiddenInPopup: true,
  },

  // --- PWM & Speaker ---
  pwm_4pin: {
    label: '4-Pin JST-SH PWM Fan Cable',
    fromKind: 'pwm',
    toKind: 'pwm',
    color: 0xfacc15,
    plugColor: 0xf1f5f9,
    radius: 0.85,
    plugLength: 6.5,
    plugStyle: 'pwm_4pin',
  },
  pwm: {
    label: '3-Pin PWM Fan Wire',
    fromKind: 'pwm',
    toKind: 'pwm',
    color: 0xf59e0b,
    plugColor: 0x151821,
    radius: 0.9,
    plugLength: 8,
  },
  spk_wire: {
    label: 'Speaker / JST Wire (Black)',
    fromKind: 'spk_wire',
    toKind: 'spk_wire',
    color: 0x15171c,
    plugColor: 0x111317,
    radius: 1.0,
    plugLength: 7,
  },
  speaker: {
    label: 'Speaker 2-Pin JST (Red)',
    fromKind: 'spk_wire',
    toKind: 'spk_wire',
    color: 0xdc2626,
    plugColor: 0xe2e8f0,
    radius: 1.0,
    plugLength: 7.5,
  },

  // --- Legacy Aliases ---
  usbfree: {
    label: 'Green USB Pigtail (Free USB End)',
    fromKind: 'usba',
    toKind: 'usba',
    color: 0x22c55e,
    plugColor: 0x111827,
    radius: 1.8,
    plugLength: 12,
    hasFreeUsbEnd: true,
    freeEndKind: 'usba',
    hiddenInPopup: true,
  },
  audio35free: {
    label: '3.5mm TRS Audio (Free Plug)',
    fromKind: 'trs35',
    toKind: 'trs35',
    color: 0x15171c,
    plugColor: 0x1c1e24,
    radius: 1.25,
    plugLength: 14,
    hasFreeUsbEnd: true,
    freeEndKind: 'trs35',
    hiddenInPopup: true,
  },
  usbspeakerfree: {
    label: 'USB-A Speaker Power (Free Plug)',
    fromKind: 'usba',
    toKind: 'usba',
    color: 0x15171c,
    plugColor: 0x1c1e24,
    radius: 1.45,
    plugLength: 15,
    hasFreeUsbEnd: true,
    freeEndKind: 'usba',
    hiddenInPopup: true,
  },
};

const REVERSE_CABLE_TYPE = {
  usbc_usba: 'usba_usbc',
  usba_usbc: 'usbc_usba',
  usbc_micro: 'micro_usbc',
  micro_usbc: 'usbc_micro',
  usba_micro: 'micro_usba',
  micro_usba: 'usba_micro',
  hdmi: 'microhdmi_hdmi',
  microhdmi_hdmi: 'hdmi',
  dc_barrel_usba: 'usba_dc_barrel',
  usba_dc_barrel: 'dc_barrel_usba',
  dc_barrel_dupont: 'dupont_dc_barrel',
  dupont_dc_barrel: 'dc_barrel_dupont',
};

export function getReversedCableType(type) {
  return REVERSE_CABLE_TYPE[type] || type;
}

export function getCableOptionsForPortKind(portKind) {
  const entries = Object.entries(CABLE_TYPES).filter(([, spec]) => !spec.hiddenInPopup);
  if (!portKind || portKind === 'generic') {
    return entries.map(([key, spec]) => ({ key, ...spec }));
  }
  return entries
    .filter(([, spec]) => spec.fromKind === portKind)
    .map(([key, spec]) => ({ key, ...spec }));
}

export function plugStyleForKind(kind, fallback = null) {
  if (kind === 'usba') return 'usba';
  if (kind === 'usbc') return 'usbc';
  if (kind === 'microusb') return 'microusb';
  if (kind === 'microhdmi') return 'microhdmi';
  if (kind === 'hdmi') return 'hdmi';
  if (kind === 'trs35') return 'trs35';
  if (kind === 'dupont') return 'dupont';
  if (kind === 'pwm') return fallback === 'pwm_4pin' ? 'pwm_4pin' : 'pwm';
  if (kind === 'spk_wire') return 'spk_wire';
  if (kind === 'jst4') return 'jst4';
  if (kind === 'sma') return 'sma';
  if (kind === 'barrel_dc') return 'barrel_dc';
  if (kind === 'header_2x4') return 'header_2x4';
  return fallback;
}

export function getPlugFreeEndQuaternion(tipDir, refUp = new THREE.Vector3(0, 1, 0)) {
  const xAxis = tipDir.clone().normalize();
  let up = refUp.clone().normalize();
  if (Math.abs(xAxis.dot(up)) > 0.96) {
    up = Math.abs(xAxis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  }
  const zAxis = new THREE.Vector3().crossVectors(xAxis, up).normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  );
}