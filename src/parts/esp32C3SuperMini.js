import { getSignalPinColor } from './pinColors.js';
import { buildEsp32FamilyBoard } from './esp32Shared.js';

export const meta = {
  type: 'esp32_c3_supermini',
  label: 'ESP32-C3 SuperMini (16-Pin)',
  defaultName: 'ESP32-C3 SuperMini',
  defaultMount: 'base',
  dims: { w: 22.5, d: 18.0, h: 10.5 },
};

// Top edge (-Z), antenna (-X) to USB-C (+X): 8 pins
export const ESP32_C3_TOP_PINS = [
  { label: '0', signal: 'ANALOG_IN', gpio: 0, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '1', signal: 'ANALOG_IN', gpio: 1, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '2', signal: 'ANALOG_IN', gpio: 2, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '3', signal: 'ANALOG_IN', gpio: 3, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '4', signal: 'I2C_SDA', gpio: 4, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: '5', signal: 'I2C_SCL', gpio: 5, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: '6', signal: 'SPI_MOSI', gpio: 6, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: '7', signal: 'SPI_CS', gpio: 7, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
];

// Bottom edge (+Z), antenna (-X) to USB-C (+X): 8 pins
export const ESP32_C3_BOT_PINS = [
  { label: '10', signal: 'GPIO', gpio: 10, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '9', signal: 'GPIO', gpio: 9, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '8', signal: 'GPIO', gpio: 8, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'RX', signal: 'UART_RX', gpio: 20, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: 'TX', signal: 'UART_TX', gpio: 21, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '5V', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

export const ESP32_C3_SUPERMINI_CFG = {
  variant: 'esp32_c3_supermini',
  w: 22.5,
  d: 18.0,
  cornerR: 0.9,
  maskHex: '#131418',
  pourHex: '#191b22',
  traceHex: '#262b35',
  rfKeepoutMm: 4.0,
  castellatedPins: true,
  pinsPerSide: 8,
  pinStartX: -((7 * 2.54) / 2),
  rowHalfZ: 3.0 * 2.54,
  bbRowHalfZ: 3.0,
  pinLabelZ: 5.85,
  pinLabelFont: '700 13px monospace',
  pinLabelRot: -90,
  mountHoles: [],
  extraTraces: [
    [[6.5, -0.4], [3.5, -0.4], [1.4, -0.2]],
    [[6.5, 0.4], [3.5, 0.4], [1.4, 0.3]],
  ],
  vias: [
    [-7.4, -2.5], [-7.4, -1.5], [-7.4, -0.5], [-7.4, 0.5], [-7.4, 1.5], [-7.4, 2.5],
    [2.5, 2.0], [2.5, -2.0],
  ],
  topPins: ESP32_C3_TOP_PINS,
  botPins: ESP32_C3_BOT_PINS,
  topSilk: [
    { text: 'BOOT', x: 6.4, z: 2.35, font: '700 13px monospace', rot: -90 },
    { text: 'RST', x: 6.4, z: -2.35, font: '700 13px monospace', rot: -90 },
  ],
  botSilkBadges: [
    { text: 'ESP32-C3', x: -1.4, z: 0, w: 2.5, d: 8.6, font: '700 28px system-ui, sans-serif' },
    { text: 'Super Mini', x: 2.2, z: 0, w: 2.7, d: 10.2, font: '700 26px system-ui, sans-serif' },
  ],
};

export function build({ dims, group, addPort }) {
  buildEsp32FamilyBoard({ cfg: ESP32_C3_SUPERMINI_CFG, dims, group, addPort });
}