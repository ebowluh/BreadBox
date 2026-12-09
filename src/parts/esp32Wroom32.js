import { getSignalPinColor } from './pinColors.js';
import { buildEsp32FamilyBoard } from './esp32Shared.js';

export const meta = {
  type: 'esp32_wroom32',
  label: 'ESP32-DevKitC WROOM-32 (38-Pin)',
  defaultName: 'ESP32 WROOM-32 (38-Pin)',
  defaultMount: 'base',
  dims: { w: 54.4, d: 27.9, h: 13.0 },
};

// Top edge (-Z), antenna end (-X) to USB end (+X): Pins 38 down to 20
export const WROOM32_TOP_PINS = [
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '23', signal: 'SPI_MOSI', gpio: 23, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: '22', signal: 'I2C_SCL', gpio: 22, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: 'TX0', signal: 'UART_TX', gpio: 1, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX0', signal: 'UART_RX', gpio: 3, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: '21', signal: 'I2C_SDA', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: 'NC', signal: 'GPIO_IN', voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: '19', signal: 'SPI_MISO', gpio: 19, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { label: '18', signal: 'SPI_SCK', gpio: 18, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { label: '5', signal: 'SPI_CS', gpio: 5, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { label: '17', signal: 'UART_TX', gpio: 17, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: '16', signal: 'UART_RX', gpio: 16, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: '4', signal: 'GPIO', gpio: 4, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '0', signal: 'GPIO', gpio: 0, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '2', signal: 'GPIO', gpio: 2, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '15', signal: 'GPIO', gpio: 15, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'SD1', signal: 'GPIO', gpio: 8, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'SD0', signal: 'GPIO', gpio: 7, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'CLK', signal: 'GPIO', gpio: 6, voltage: 3.3, color: getSignalPinColor('GPIO') },
];

// Bottom edge (+Z), antenna end (-X) to USB end (+X): Pins 1 to 19
export const WROOM32_BOT_PINS = [
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: 'EN', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { label: 'VP', signal: 'ANALOG_IN', gpio: 36, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'VN', signal: 'ANALOG_IN', gpio: 39, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '34', signal: 'GPIO_IN', gpio: 34, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: '35', signal: 'GPIO_IN', gpio: 35, voltage: 3.3, color: getSignalPinColor('GPIO_IN') },
  { label: '32', signal: 'GPIO', gpio: 32, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '33', signal: 'GPIO', gpio: 33, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '25', signal: 'GPIO', gpio: 25, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '26', signal: 'GPIO', gpio: 26, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '27', signal: 'GPIO', gpio: 27, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '14', signal: 'GPIO', gpio: 14, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '12', signal: 'GPIO', gpio: 12, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '13', signal: 'GPIO', gpio: 13, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'SD2', signal: 'GPIO', gpio: 9, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'SD3', signal: 'GPIO', gpio: 10, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'CMD', signal: 'GPIO', gpio: 11, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '5V', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

export const ESP32_WROOM32_CFG = {
  variant: 'esp32_wroom32',
  w: 54.4,
  d: 27.9,
  cornerR: 1.4,
  maskHex: '#13161b',
  edgeHex: '#1a1d24',
  pourHex: '#181c23',
  traceHex: '#283140',
  rfKeepoutMm: 7.4,
  pinsPerSide: 19,
  pinStartX: -54.4 / 2 + 5.8,
  rowHalfZ: (9 * 2.54) / 2,
  bbRowHalfZ: 4.5,
  pinLabelZ: 13.05,
  pinLabelFont: '700 25px monospace',
  pinLabelRot: 180,
  pinViaFanout: true,
  mountHoles: [],
  extraTraces: [
    { pts: [[23.6, -0.45], [18.5, -0.45], [16.2, -0.45]], w: 2.0 },
    { pts: [[23.6, 0.45], [18.5, 0.45], [16.2, 0.45]], w: 2.0 },
    { pts: [[24.3, 11.43], [21.5, 8.6], [16.4, 6.6]], w: 2.4 },
    { pts: [[16.4, 6.6], [11.4, 6.6], [6.2, 6.4], [6.2, -2.5]], w: 2.3 },
    { pts: [[4.5, 1.5], [4.5, -2.8], [6.2, -4.8]], w: 2.2 },
    { pts: [[13.8, -2.2], [11.8, -6.0], [15.8, -6.0]], w: 1.9 },
    { pts: [[11.6, 0.0], [8.5, 0.0], [4.5, 1.5]], endVia: true, w: 1.9 },
    { pts: [[22.8, 7.4], [20.0, 7.4], [18.8, 5.2]], endVia: true, w: 1.9 },
    { pts: [[22.8, -7.4], [20.0, -7.4], [18.8, -3.5]], w: 1.9 },
  ],
  vias: [
    [3.0, 0.2], [9.8, -6.5], [10.6, 2.0], [16.8, 2.0], [19.8, -2.2], [19.8, 2.2],
  ],
  topPins: WROOM32_TOP_PINS,
  botPins: WROOM32_BOT_PINS,
  topSilk: [
    { text: 'EN', x: 22.8, z: 4.85, font: '700 26px monospace', rot: 180 },
    { text: 'BOOT', x: 22.8, z: -4.85, font: '700 26px monospace', rot: 180 },
  ],
  botSilk: [
    { text: 'ESP32-DevKitC-32E (38-Pin)', x: 0, z: -1.6, font: '700 32px system-ui, sans-serif', rot: 90 },
    { text: 'Espressif WROOM-32E', x: 0, z: 2.2, font: '600 24px monospace', rot: 90 },
  ],
};

export function build({ dims, group, addPort }) {
  buildEsp32FamilyBoard({ cfg: ESP32_WROOM32_CFG, dims, group, addPort });
}