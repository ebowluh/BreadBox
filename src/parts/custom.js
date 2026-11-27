import { addBox } from './helpers.js';

export const meta = {
  type: 'custom',
  label: 'Custom Part / Mini Amp',
  defaultName: 'Custom Part',
  defaultMount: 'base',
  dims: { w: 32.0, d: 24.0, h: 12.0 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  addBox(g, w, h, d, 0x475569, 0, h / 2, 0);
  addPort('io_a', 'Port A', 0x38bdf8, [-w / 2, h / 2, 0], [-1, 0, 0]);
  addPort('io_b', 'Port B', 0xa855f7, [w / 2, h / 2, 0], [1, 0, 0]);
}