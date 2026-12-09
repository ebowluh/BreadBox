import { getSignalPinColor } from './pinColors.js';
import { buildEsp32FamilyBoard } from './esp32Shared.js';

export const meta = {
  type: 'esp32',
  label: 'ESP32 DevKitV1 (30-Pin)',
  defaultName: 'ESP32 DevKitV1',
  defaultMount: 'base',
  dims: { w: 51.5, d: 28.0, h: 13.0 },
};

export const ESP32_TOP_PINS = [
  { label: 'D23', signal: 'SPI_MOSI', gpio: 23, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: 'D22', signal: 'I2C_SCL', gpio: 22, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: 'TX0', signal: 'UART_TX', gpio: 1, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX0', signal: 'UART_RX', gpio: 3, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: 'D21', signal: 'I2C_SDA', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: 'D19', signal: 'SPI_MISO', gpio: 19, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { label: 'D18', signal: 'SPI_SCK', gpio: 18, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { label: 'D5', signal: 'SPI_CS', gpio: 5, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { label: 'TX2', signal: 'UART_TX', gpio: 17, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX2', signal: 'UART_RX', gpio: 16, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: 'D4', signal: 'GPIO', gpio: 4, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D2', signal: 'GPIO', gpio: 2, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D15', signal: 'GPIO', gpio: 15, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
];

export const ESP32_BOT_PINS = [
  { label: 'EN', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { label: 'VP', signal: 'ANALOG_IN', gpio: 36, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'VN', signal: 'ANALOG_IN', gpio: 39, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'D34', signal: 'GPIO_IN', gpio: 34, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: 'D35', signal: 'GPIO_IN', gpio: 35, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: 'D32', signal: 'GPIO', gpio: 32, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D33', signal: 'GPIO', gpio: 33, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D25', signal: 'GPIO', gpio: 25, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D26', signal: 'GPIO', gpio: 26, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D27', signal: 'GPIO', gpio: 27, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D14', signal: 'GPIO', gpio: 14, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D12', signal: 'GPIO', gpio: 12, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'D13', signal: 'GPIO', gpio: 13, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: 'VIN', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

export const ESP32_DEVKITV1_CFG = {
  variant: 'esp32',
  w: 51.5,
  d: 28.0,
  cornerR: 1.8,
  maskHex: '#13151a',
  edgeHex: '#1a1d24',
  pourHex: '#181c23',
  traceHex: '#283140',
  rfKeepoutMm: 7.2,
  pinsPerSide: 15,
  pinStartX: -51.5 / 2 + 7.9,
  rowHalfZ: (9 * 2.54) / 2,
  bbRowHalfZ: 4.5,
  pinLabelZ: 13.08,
  pinLabelFont: '700 26px monospace',
  pinLabelRot: 180,
  pinViaFanout: true,
  mountHoles: [
    [-23.35, -11.6, 0.95],
    [23.35, -11.6, 0.95],
    [-23.35, 11.6, 0.95],
    [23.35, 11.6, 0.95],
  ],
  extraTraces: [
    { pts: [[22.6, -0.45], [19.4, -0.45], [16.5, -3.4], [14.8, -3.4]], w: 2.0 },
    { pts: [[22.6, 0.45], [19.4, 0.45], [16.5, -2.5], [14.8, -2.5]], w: 2.0 },
    { pts: [[17.7, 11.43], [16.0, 9.6], [14.0, 7.6], [13.0, 6.8]], w: 2.5 },
    { pts: [[13.0, 3.0], [10.4, 3.0], [7.4, 5.8], [2.8, 6.9]], w: 2.3 },
    { pts: [[17.7, -11.43], [15.5, -9.2], [11.0, -9.2], [9.0, -7.2]], endVia: true, w: 2.3 },
    { pts: [[11.0, -4.8], [9.2, -3.2], [7.6, 0.4]], w: 1.9 },
    { pts: [[10.8, -3.6], [8.8, -1.8], [6.2, -1.8], [2.8, -0.9]], w: 1.9 },
    { pts: [[10.8, -5.8], [6.2, -5.8], [2.8, -4.5]], w: 1.9 },
    { pts: [[15.2, -5.8], [18.0, -5.8], [18.0, -6.8]], w: 1.9 },
    { pts: [[22.0, 7.4], [20.2, 7.4], [18.0, 6.8]], w: 2.0 },
    { pts: [[22.0, -7.4], [20.2, -7.4], [18.0, -6.8]], w: 2.0 },
    { pts: [[-0.2, -4.5], [1.4, -4.5], [2.8, -4.5]], w: 1.8 },
    { pts: [[-0.2, -2.7], [1.4, -2.7], [2.8, -2.7]], w: 1.8 },
    { pts: [[-0.2, -0.9], [1.4, -0.9], [2.8, -0.9]], w: 1.8 },
    { pts: [[-0.2, 0.9], [1.4, 0.9], [2.8, 0.9]], w: 1.8 },
    { pts: [[-0.2, 2.7], [1.4, 2.7], [2.8, 2.7]], w: 1.8 },
    { pts: [[-0.2, 4.7], [1.4, 4.7], [2.8, 4.7]], w: 1.8 },
  ],
  vias: [
    [5.4, 2.8], [5.4, -4.8], [10.2, 1.8], [10.2, -7.4], [16.0, 1.8], [20.0, 2.4], [20.0, -2.4],
  ],
  topSilkBoxes: [
    [2.8, 4.7, 1.5, 1.8],
    [2.8, 2.7, 1.5, 1.1],
    [2.8, 0.9, 1.5, 1.1],
    [2.8, -0.9, 1.5, 1.1],
    [2.8, -2.7, 1.5, 1.1],
    [2.8, -4.5, 1.5, 1.1],
    [2.8, -6.3, 1.5, 1.8],
  ],
  topPins: ESP32_TOP_PINS,
  botPins: ESP32_BOT_PINS,
  topSilk: [
    { text: 'EN', x: 22.0, z: 4.85, font: '700 28px monospace', rot: 180 },
    { text: 'BOOT', x: 22.0, z: -4.85, font: '700 28px monospace', rot: 180 },
  ],
  botSilk: [
    { text: 'DOIT ESP32 DEVKIT V1', x: -1.0, z: -1.6, font: '700 34px system-ui, sans-serif', rot: 90 },
    { text: 'ESP-WROOM-32  ·  HW-463', x: -1.0, z: 2.2, font: '600 24px monospace', rot: 90 },
  ],
};

export function build({ dims, group, addPort }) {
  buildEsp32FamilyBoard({ cfg: ESP32_DEVKITV1_CFG, dims, group, addPort });
}