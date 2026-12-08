import { buildPicoFamilyBoard, PICO_TOP_PINS, PICO_BOT_PINS } from './picoShared.js';

export { PICO_TOP_PINS, PICO_BOT_PINS };

export const meta = {
  type: 'picow',
  label: 'Raspberry Pi Pico W',
  defaultName: 'Pi Pico W',
  defaultMount: 'base',
  dims: { w: 51.0, d: 21.0, h: 11.5 },
};

export function build({ dims, group, addPort }) {
  buildPicoFamilyBoard({ variant: 'picow', dims, group, addPort });
}