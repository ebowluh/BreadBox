import { getSignalPinColor } from './pinColors.js';
import { buildEsp32FamilyBoard } from './esp32Shared.js';

export const meta = {
  type: 'esp32_c6',
  label: 'ESP32-C6-DevKitC-1 (32-Pin)',
  defaultName: 'ESP32-C6-DevKitC-1',
  defaultMount: 'base',
  dims: { w: 51.8, d: 25.4, h: 13.0 },
};

// Top edge (-Z), antenna (-X) to USB-C (+X): 16 pins matching Img 3
export const ESP32_C6_TOP_PINS = [
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '2', signal: 'ANALOG_IN', gpio: 2, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '3', signal: 'ANALOG_IN', gpio: 3, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: 'TX', signal: 'UART_TX', gpio: 16, voltage: 3.3, color: getSignalPinColor('UART_TX') },
  { label: 'RX', signal: 'UART_RX', gpio: 17, voltage: 3.3, color: getSignalPinColor('UART_RX') },
  { label: '15', signal: 'SPI_CS', gpio: 15, voltage: 3.3, color: getSignalPinColor('SPI_CS') },
  { label: '23', signal: 'GPIO', gpio: 23, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '22', signal: 'I2C_SCL', gpio: 22, voltage: 3.3, color: getSignalPinColor('I2C_SCL') },
  { label: '21', signal: 'I2C_SDA', gpio: 21, voltage: 3.3, color: getSignalPinColor('I2C_SDA') },
  { label: '20', signal: 'SPI_MOSI', gpio: 20, voltage: 3.3, color: getSignalPinColor('SPI_MOSI') },
  { label: '19', signal: 'SPI_MISO', gpio: 19, voltage: 3.3, color: getSignalPinColor('SPI_MISO') },
  { label: '18', signal: 'SPI_SCK', gpio: 18, voltage: 3.3, color: getSignalPinColor('SPI_SCK') },
  { label: '9', signal: 'GPIO', gpio: 9, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '5V', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

// Bottom edge (+Z), antenna (-X) to USB-C (+X): 16 pins matching Img 3
export const ESP32_C6_BOT_PINS = [
  { label: 'GND', signal: 'GND', voltage: 0, color: getSignalPinColor('GND') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: '3V3', signal: 'VCC_3V3', voltage: 3.3, color: getSignalPinColor('VCC_3V3') },
  { label: 'RST', signal: 'RESET', voltage: 3.3, color: getSignalPinColor('RESET') },
  { label: '4', signal: 'ANALOG_IN', gpio: 4, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '5', signal: 'ANALOG_IN', gpio: 5, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '6', signal: 'ANALOG_IN', gpio: 6, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '7', signal: 'GPIO', gpio: 7, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '0', signal: 'ANALOG_IN', gpio: 0, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '1', signal: 'ANALOG_IN', gpio: 1, voltage: 3.3, color: getSignalPinColor('ANALOG_IN') },
  { label: '8', signal: 'GPIO', gpio: 8, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '10', signal: 'GPIO', gpio: 10, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '11', signal: 'GPIO', gpio: 11, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '12', signal: 'GPIO', gpio: 12, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '13', signal: 'GPIO', gpio: 13, voltage: 3.3, color: getSignalPinColor('GPIO') },
  { label: '5V', signal: 'VCC_5V', voltage: 5.0, color: getSignalPinColor('VCC_5V') },
];

export const ESP32_C6_CFG = {
  variant: 'esp32_c6',
  w: 51.8,
  d: 25.4,
  pcbStartX: -51.8 / 2 + 4.5,
  cornerR: 1.2,
  maskHex: '#121419',
  edgeHex: '#1a1d24',
  pourHex: '#181c23',
  traceHex: '#283140',
  rfKeepoutMm: 2.0,
  pinsPerSide: 16,
  pinStartX: -19.2,
  rowHalfZ: (9 * 2.54) / 2,
  bbRowHalfZ: 4.5,
  pinLabelZ: 9.56,
  pinLabelFont: '700 20px monospace',
  pinLabelRot: 180,
  pinViaFanout: true,
  mountHoles: [],
  extraTraces: [
    { pts: [[20.8, 4.7], [17.8, 4.7], [17.8, 2.0], [11.2, 2.0], [9.4, 0.8]], w: 2.0 },
    { pts: [[20.8, 5.6], [18.6, 5.6], [18.6, 2.8], [11.2, 2.8], [9.4, 1.5]], w: 2.0 },
    { pts: [[20.8, -4.7], [17.8, -4.7], [17.8, -2.0], [11.5, -2.0], [6.4, -5.2]], endVia: true, w: 2.0 },
    { pts: [[20.8, -5.6], [18.6, -5.6], [18.6, -2.8], [11.5, -2.8], [6.4, -6.0]], endVia: true, w: 2.0 },
    { pts: [[18.9, 11.43], [16.8, 9.2], [14.0, 0.0]], w: 2.3 },
    { pts: [[14.0, 0.0], [10.4, 0.0], [7.4, 0.2], [1.8, 0.0]], w: 2.1 },
    { pts: [[1.8, 0.0], [1.8, 4.4], [-1.9, 4.4]], w: 1.9 },
    { pts: [[15.2, 6.2], [13.8, 4.4], [8.2, 3.9]], w: 1.9 },
    { pts: [[15.2, -6.2], [13.8, -4.4], [8.2, -3.9]], w: 1.9 },
  ],
  vias: [
    [-0.5, 3.8], [-0.5, -3.8], [5.4, 2.8], [5.4, -2.8], [11.5, 0.2], [11.5, -2.8],
  ],
  topPins: ESP32_C6_TOP_PINS,
  botPins: ESP32_C6_BOT_PINS,
  topSilk: [
    { text: 'BOOT', x: 12.4, z: 6.2, font: '700 22px monospace', rot: -90 },
    { text: 'RST', x: 12.4, z: -6.2, font: '700 22px monospace', rot: -90 },
    { text: 'COM', x: 19.6, z: 5.2, font: '700 26px monospace', rot: -90 },
    { text: 'USB', x: 19.6, z: -5.2, font: '700 26px monospace', rot: -90 },
  ],
  botSilk: [
    { text: 'ESP32-C6 v1.0', x: 2.0, z: -1.4, font: '700 30px system-ui, sans-serif', rot: 90 },
    { text: 'Wi-Fi 6 · Zigbee · Thread', x: 2.0, z: 2.0, font: '600 20px monospace', rot: 90 },
  ],
};

export function build({ dims, group, addPort }) {
  buildEsp32FamilyBoard({ cfg: ESP32_C6_CFG, dims, group, addPort });
}