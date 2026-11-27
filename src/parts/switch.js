import { addBox } from './helpers.js';

export const meta = {
  type: 'switch',
  label: 'USB Power Switch',
  defaultName: 'Power Switch',
  defaultMount: 'base',
  dims: { w: 26.0, d: 16.0, h: 16.0 },
};

export function build({ dims, group: g, addPort }) {
  const { w, d, h } = dims;
  addBox(g, w, h * 0.75, d, 0x18181b, 0, h * 0.375, 0);
  addBox(g, w * 0.55, h * 0.3, d * 0.6, 0xdc2626, 0, h * 0.85, 0, {
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.4,
  });
  addPort('pwr_in', 'Power In', 0xef4444, [-w / 2, h * 0.4, 0], [-1, 0, 0]);
  addPort('pwr_out', 'Power Out', 0xef4444, [w / 2, h * 0.4, 0], [1, 0, 0]);
}