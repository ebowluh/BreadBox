import { buildPicoFamilyBoard, PICO_TOP_PINS, PICO_BOT_PINS } from './picoShared.js';

export { PICO_TOP_PINS, PICO_BOT_PINS };

export const meta = {
  type: 'pico',
  label: 'Raspberry Pi Pico',
  defaultName: 'Pi Pico',
  defaultMount: 'base',
  dims: { w: 51.0, d: 21.0, h: 11.5 },
};

export function build({ dims, group, addPort }) {
  buildPicoFamilyBoard({ variant: 'pico', dims, group, addPort });
}