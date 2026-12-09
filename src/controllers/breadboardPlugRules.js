export const BREADBOARD_TYPES = new Set(['breadboard400', 'breadboard830', 'breadboard170']);
export const MAX_BB_LIFT = 22.0;
export const PITCH = 2.54;

function makeDualRowPins(countPerSide, dzHalf) {
  const arr = [];
  const xHalf = (countPerSide - 1) * 0.5;
  for (let i = 0; i < countPerSide; i++) {
    arr.push({ portId: `pin_t_${i}`, dx: i - xHalf, dz: -dzHalf });
    arr.push({ portId: `pin_b_${i}`, dx: i - xHalf, dz: dzHalf });
  }
  return arr;
}

const PICO_FOOTPRINT_PINS = makeDualRowPins(20, 3.5);

export const PLUG_RULES = {
  led: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['anode', 'cathode'], label: '5mm LED' },
  resistor: { mode: 'two_hole', minMm: 7.0, maxMm: 35.0, pinYOffset: 4.0, portIds: ['lead_a', 'lead_b'], label: '1/4W Resistor' },
  capacitor: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['cap_pos', 'cap_neg'], label: 'Electrolytic Cap' },
  ceramic_cap: { mode: 'two_hole', minMm: 2.0, maxMm: 22.0, pinYOffset: 4.0, portIds: ['lead_a', 'lead_b'], label: 'Ceramic Cap' },

  buzzer: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'Piezo Buzzer',
    allowAllRotations: true,
    pins: [
      { portId: 'buz_pos', dx: -1.5, dz: 0 },
      { portId: 'buz_neg', dx: 1.5, dz: 0 },
    ],
    anchorShift: { dx: 1.5, dz: 0 },
  },

  esp32: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32 DevKitV1',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    pins: makeDualRowPins(15, 4.5),
  },

  esp32_wroom32: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32-DevKitC WROOM-32',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    pinOffsetX: -54.4 / 2 + 5.8 + 9 * PITCH,
    pins: makeDualRowPins(19, 4.5),
  },

  esp32_s3: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32-S3-DevKitC-1',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    pinOffsetX: -69.0 / 2 + 8.6 + 10.5 * PITCH,
    pins: makeDualRowPins(22, 4.5),
  },

  esp32_c6: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32-C6-DevKitC-1',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    pinOffsetX: -19.2 + 7.5 * PITCH,
    pins: makeDualRowPins(16, 4.5),
  },

  esp32_c3_supermini: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'ESP32-C3 SuperMini',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    straddleHalfStepZ: true,
    pins: makeDualRowPins(8, 3.0),
  },

  pico: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'Raspberry Pi Pico',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    straddleMaxShift: 1,
    pins: PICO_FOOTPRINT_PINS,
  },

  picow: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'Raspberry Pi Pico W',
    allowRotSteps: [0, 2],
    requiresTrenchStraddle: true,
    halfStepX: true,
    straddleMaxShift: 1,
    pins: PICO_FOOTPRINT_PINS,
  },

  nrf24: {
    mode: 'footprint',
    pinYOffset: 3.7,
    label: 'nRF24L01+ PA+LNA',
    allowAllRotations: true,
    allowSharedNet: true,
    halfStepX: true,
    halfStepZ: true,
    pinOffsetX: -41.0 / 2 + 2.2 + 0.5 * PITCH,
    pins: (() => {
      const ids = [
        ['gnd', 'ce', 'sck', 'miso'],
        ['vcc', 'csn', 'mosi', 'irq'],
      ];
      const arr = [];
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 4; r++) {
          arr.push({ portId: `pin_${ids[c][r]}`, dx: c - 0.5, dz: r - 1.5 });
        }
      }
      return arr;
    })(),
    anchorShift: { dx: 0.5, dz: 1.5 },
  },

  tactswitch: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'Tactile Button',
    allowAllRotations: true,
    pins: [
      { portId: 'sw_1a', dx: -1, dz: -1.5 },
      { portId: 'sw_1b', dx: 1, dz: -1.5 },
      { portId: 'sw_2a', dx: -1, dz: 1.5 },
      { portId: 'sw_2b', dx: 1, dz: 1.5 },
    ],
    anchorShift: { dx: 1, dz: 1.5 },
  },

  oled: {
    mode: 'footprint',
    pinYOffset: 3.8,
    label: '0.96" OLED',
    allowAllRotations: true,
    pinOffsetZ: -(27.8 / 2 - 2.2),
    pins: [
      { portId: 'oled_gnd', dx: -1.5, dz: 0 },
      { portId: 'oled_vcc', dx: -0.5, dz: 0 },
      { portId: 'oled_scl', dx: 0.5, dz: 0 },
      { portId: 'oled_sda', dx: 1.5, dz: 0 },
    ],
    anchorShift: { dx: 1.5, dz: 0 },
  },

  transistor: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: 'TO-92 Transistor',
    allowAllRotations: true,
    pins: [
      { portId: 'pin_e', dx: -1, dz: 0 },
      { portId: 'pin_b', dx: 0, dz: 0 },
      { portId: 'pin_c', dx: 1, dz: 0 },
    ],
    anchorShift: { dx: 0, dz: 0 },
  },

  potentiometer: {
    mode: 'footprint',
    pinYOffset: 4.0,
    label: '10kΩ Trim Pot',
    allowAllRotations: true,
    pins: [
      { portId: 'pot_1', dx: -1, dz: 0 },
      { portId: 'pot_w', dx: 0, dz: 0 },
      { portId: 'pot_3', dx: 1, dz: 0 },
    ],
    anchorShift: { dx: 0, dz: 0 },
  },
};

export function isBreadboardPart(part) {
  return Boolean(part && BREADBOARD_TYPES.has(part.type));
}

export function isBreadboardPluggable(part) {
  return Boolean(part && PLUG_RULES[part.type]);
}

export function rotateGridOffset(dx, dz, rotSteps) {
  const s = ((rotSteps % 4) + 4) % 4;
  if (s === 0) return { x: dx, z: dz };
  if (s === 1) return { x: -dz, z: dx };
  if (s === 2) return { x: -dx, z: -dz };
  return { x: dz, z: -dx };
}