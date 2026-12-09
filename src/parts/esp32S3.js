import { getSignalPinColor } from './pinColors.js';
import { buildEsp32FamilyBoard } from './esp32Shared.js';

export const meta = {
  type: 'esp32_s3',
  label: 'ESP32-S3-DevKitC-1 (44-Pin)',
  defaultName: 'ESP32-S3-DevKitC-1',
  defaultMount: 'base',
  dims: { w: 69.0, d: 25.4, h: 13.0 },
};

// Top edge (-Z), antenna (-X) to USB-C (+X): 22 pins
export const ESP32_S3_TOP_PINS = [
  { label: 'G', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: 'TX', signal: 'UART_TX', gpio: 43, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX', signal: 'UART_RX', gpio: 44, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: '1', signal: 'ANALOG_IN', gpio: 1, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '2', signal: 'ANALOG_IN', gpio: 2, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '42', signal: 'GPIO', gpio: 42, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '41', signal: 'GPIO', gpio: 41, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '40', signal: 'GPIO', gpio: 40, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '39', signal: 'GPIO', gpio: 39, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '38', signal: 'GPIO', gpio: 38, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '37', signal: 'GPIO', gpio: 37, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '36', signal: 'GPIO', gpio: 36, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '35', signal: 'GPIO', gpio: 35, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '0', signal: 'GPIO', gpio: 0, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '45', signal: 'GPIO', gpio: 45, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '48', signal: 'GPIO', gpio: 48, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '47', signal: 'GPIO', gpio: 47, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '21', signal: 'I2C_SDA', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: '20', signal: 'GPIO', gpio: 20, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '19', signal: 'GPIO', gpio: 19, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'G', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: 'G', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
];

// Bottom edge (+Z), antenna (-X) to USB-C (+X): 22 pins
export const ESP32_S3_BOT_PINS = [
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: 'RST', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { label: '4', signal: 'ANALOG_IN', gpio: 4, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '5', signal: 'ANALOG_IN', gpio: 5, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '6', signal: 'ANALOG_IN', gpio: 6, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '7', signal: 'ANALOG_IN', gpio: 7, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '15', signal: 'GPIO', gpio: 15, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '16', signal: 'GPIO', gpio: 16, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '17', signal: 'UART_TX', gpio: 17, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: '18', signal: 'UART_RX', gpio: 18, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: '8', signal: 'I2C_SDA', gpio: 8, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: '3', signal: 'GPIO', gpio: 3, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '46', signal: 'GPIO', gpio: 46, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '9', signal: 'I2C_SCL', gpio: 9, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: '10', signal: 'SPI_CS', gpio: 10, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { label: '11', signal: 'SPI_MOSI', gpio: 11, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: '12', signal: 'SPI_SCK', gpio: 12, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { label: '13', signal: 'SPI_MISO', gpio: 13, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { label: '14', signal: 'GPIO', gpio: 14, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '5V', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
  { label: 'G', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
];

export const ESP32_S3_CFG = {
  variant: 'esp32_s3',
  w: 69.0,
  d: 25.4,
  pcbStartX: -69.0 / 2 + 4.7,
  cornerR: 1.2,
  maskHex: '#121419',
  edgeHex: '#1a1d24',
  pourHex: '#181c23',
  traceHex: '#283140',
  rfKeepoutMm: 2.0,
  pinsPerSide: 22,
  pinStartX: -69.0 / 2 + 8.6,
  rowHalfZ: (9 * 2.54) / 2,
  bbRowHalfZ: 4.5,
  pinLabelZ: 9.55,
  pinLabelFont: '700 19px monospace',
  pinLabelRot: -90,
  pinViaFanout: true,
  mountHoles: [],
  extraTraces: [
    { pts: [[29.4, 4.7], [25.6, 4.7], [20.5, 1.5], [16.8, 1.5]], w: 2.0 },
    { pts: [[29.4, 5.6], [25.6, 5.6], [20.5, 2.3], [16.8, 2.3]], w: 2.0 },
    { pts: [[29.4, -4.7], [25.0, -4.7], [21.0, -7.2], [14.5, -7.2]], endVia: true, w: 2.0 },
    { pts: [[29.4, -5.6], [25.0, -5.6], [21.0, -8.0], [14.5, -8.0]], endVia: true, w: 2.0 },
    { pts: [[26.8, 2.0], [24.0, 2.0], [19.0, 3.8], [-2.0, 4.0]], w: 2.3 },
    { pts: [[-3.0, -1.4], [-3.0, -6.0], [-6.8, -2.0], [-9.2, -2.0]], w: 2.2 },
    { pts: [[12.0, 0.0], [8.6, 0.0], [5.2, -0.8], [5.2, -4.6]], w: 1.9 },
    { pts: [[12.0, -1.8], [8.6, -4.0], [1.0, -4.0], [-9.2, -4.0]], w: 1.9 },
    { pts: [[12.2, 4.8], [8.6, 4.8], [5.4, 4.8]], w: 1.9 },
    { pts: [[22.8, 4.8], [19.8, 3.0], [16.8, 0.5]], w: 1.9 },
    { pts: [[22.8, -4.8], [19.8, -3.0], [16.8, -0.5]], w: 1.9 },
  ],
  vias: [
    [-6.2, 1.8], [-6.2, -5.5], [1.2, 1.2], [11.2, 4.5], [11.2, -4.5], [19.0, 1.2], [19.0, -1.2],
  ],
  topPins: ESP32_S3_TOP_PINS,
  botPins: ESP32_S3_BOT_PINS,
  topSilk: [
    { text: 'RGB@IO48', x: 2.0, z: 4.6, font: '700 22px monospace', rot: -90 },
    { text: 'BOOT', x: 19.6, z: 4.8, font: '700 26px monospace', rot: -90 },
    { text: 'RESET', x: 19.6, z: -4.8, font: '700 26px monospace', rot: -90 },
    { text: 'UART', x: 28.0, z: 5.2, font: '700 26px monospace', rot: -90 },
    { text: 'USB', x: 28.0, z: -5.2, font: '700 26px monospace', rot: -90 },
  ],
  botSilk: [
    { text: 'ESP32-S3-DevKitC-1 v1.1', x: 2.0, z: -1.5, font: '700 32px system-ui, sans-serif', rot: 90 },
    { text: 'Dual-Core LX7 · USB OTG · 44-Pin', x: 2.0, z: 2.2, font: '600 22px monospace', rot: 90 },
  ],
};

export function build({ dims, group, addPort }) {
  buildEsp32FamilyBoard({ cfg: ESP32_S3_CFG, dims, group, addPort });
}