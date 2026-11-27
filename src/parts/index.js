import * as pi4 from './pi4.js';
import * as heatsink from './heatsink.js';
import * as esp32 from './esp32.js';
import * as picow from './picow.js';
import * as cyd from './cyd.js';
import * as lcd5 from './lcd5.js';
import * as lcd7 from './lcd7.js';
import * as oled from './oled.js';
import * as breadboard from './breadboard.js';
import * as breadboard830 from './breadboard830.js';
import * as breadboard170 from './breadboard170.js';
import * as led from './led.js';
import * as resistor from './resistor.js';
import * as capacitor from './capacitor.js';
import * as ceramicCap from './ceramicCap.js';
import * as transistor from './transistor.js';
import * as tactswitch from './tactswitch.js';
import * as potentiometer from './potentiometer.js';
import * as buzzer from './buzzer.js';
import * as minispeaker from './minispeaker.js';
import * as volpod from './volpod.js';
import * as keyboard from './keyboard.js';
import * as dongle from './dongle.js';
import * as battery from './battery.js';
import * as aa2Holder from './aa2Holder.js';
import * as aa4Holder from './aa4Holder.js';
import * as alfa from './alfa.js';
import * as nrf24 from './nrf24.js';
import * as nrf24Socket from './nrf24_socket.js';
import * as antenna24g from './antenna24g.js';
import * as adf4351 from './adf4351.js';
import * as standoff from './standoff.js';
import * as acrylic from './acrylic.js';
import * as duallock from './duallock.js';
import * as circle from './circle.js';
import * as pwrSwitch from './switch.js';
import * as custom from './custom.js';
import { CASE_PART_METAS } from './casePart.js';

function makeAntennaVariantModule(type, variant, defaultName) {
  const v = antenna24g.ANTENNA_VARIANTS[variant];
  return {
    meta: {
      type,
      label: v.label,
      defaultName,
      defaultMount: 'base',
      dims: { w: v.w, d: v.d, h: v.h, variant, hingeDeg: 90, rpSma: true },
    },
    build: antenna24g.build,
  };
}

const ANTENNA_VARIANT_MODULES = [
  antenna24g,
  makeAntennaVariantModule('antenna24g_straight', 'straight', '2.4GHz Straight Antenna'),
  makeAntennaVariantModule('antenna24g_stubby', 'stubby', '2.4GHz Stubby Antenna'),
  makeAntennaVariantModule('antenna24g_paddle', 'paddle', '2.4GHz Paddle Antenna'),
  makeAntennaVariantModule('antenna24g_highgain', 'highgain', '2.4GHz 5dBi Antenna'),
];

const PART_MODULES = [
  pi4,
  heatsink,
  esp32,
  picow,
  cyd,
  lcd5,
  lcd7,
  oled,
  breadboard,
  breadboard830,
  breadboard170,
  led,
  resistor,
  capacitor,
  ceramicCap,
  transistor,
  tactswitch,
  potentiometer,
  buzzer,
  minispeaker,
  volpod,
  keyboard,
  dongle,
  battery,
  aa2Holder,
  aa4Holder,
  alfa,
  nrf24,
  nrf24Socket,
  ...ANTENNA_VARIANT_MODULES,
  adf4351,
  standoff,
  acrylic,
  duallock,
  circle,
  pwrSwitch,
  custom,
];

export const CATEGORY_PASTELS = {
  All: '#94b8d0',
  Cases: '#b4a7d6',
  Compute: '#b4a7d6',
  Displays: '#94b8d0',
  Prototyping: '#94bfa2',
  Power: '#a6c49f',
  'Input & Audio': '#d9ae94',
  Wireless: '#cc9595',
  Mounts: '#cfc08e',
};

const CATALOG_EXTRAS = {
  pi4: {
    category: 'Compute',
    desc: 'Quad-core ARM single-board computer for Linux cyberdecks.',
    specs: { Power: '5V / 3A (USB-C)', Memory: '2 / 4 / 8 GB LPDDR4', Ports: '2× Micro-HDMI, 4× USB, GbE, GPIO', Mount: 'Base (M2.5)' },
  },
  heatsink: {
    category: 'Compute',
    desc: 'Low-profile anodized aluminum block with PWM cooling fan.',
    specs: { Power: '5V PWM (GPIO)', Cooling: 'Active Fan + CNC Fins', Compat: 'Raspberry Pi 4B', Mount: 'Snaps onto Pi 4B' },
  },
  esp32: {
    category: 'Compute',
    desc: 'NodeMCU ESP32-DEVKITV1 (30-pin HW-463). Straddles standard breadboards.',
    specs: { Power: '5V Micro-USB / VIN (3.3V Logic)', CPU: 'Dual-Core LX6 @ 240MHz', Memory: '520KB SRAM + 4MB Flash', Radio: 'Wi-Fi 802.11n + BLE 4.2' },
  },
  picow: {
    category: 'Compute',
    desc: 'Raspberry Pi Pico W (RP2040 + CYW43439) with 40-pin header, castellations, and onboard 2.4GHz antenna.',
    specs: { Power: '5V VBUS / 1.8–5.5V VSYS', CPU: 'Dual-Core Cortex-M0+ @ 133MHz', Memory: '264KB SRAM + 2MB Flash', Radio: '2.4GHz 802.11n Wi-Fi + BLE 5.2' },
  },
  cyd: {
    category: 'Displays',
    desc: 'ESP32-2432S028R ("Cheap Yellow Display") 2.8" touchscreen with built-in ESP32-32E.',
    specs: { Power: '5V USB-C / BAT JST (3.3V Logic)', Display: '2.8" 240×320 Resistive Touch', Memory: '520KB SRAM + 4MB Flash + SD', IO: 'USB-C, UART, SPI, Speaker, IO' },
  },
  lcd5: {
    category: 'Displays',
    desc: '5-inch 800×480 IPS capacitive touchscreen panel.',
    specs: { Power: '5V (Micro-USB)', Display: '5.0" 800×480 IPS', Ports: 'HDMI In, Touch USB, 3.5mm Aux', Mount: 'Lid or Panel' },
  },
  lcd7: {
    category: 'Displays',
    desc: 'Large 7-inch IPS HDMI touchscreen for field-case cyberdecks.',
    specs: { Power: '5V (Micro-USB)', Display: '7.0" IPS Capacitive Touch', Ports: 'HDMI, Touch USB, 3.5mm Aux', Mount: 'Field Case 1170 Lid' },
  },
  oled: {
    category: 'Displays',
    desc: '0.96" SSD1306 I2C 128×64 OLED module with 2.54mm breadboard header.',
    specs: { Power: '3.3V–5V (20mA)', Display: '0.96" 128×64 Dual-Zone OLED', Interface: 'I2C (GND, VCC, SCL, SDA)', Mount: 'Breadboard / Panel' },
  },
  breadboard400: {
    category: 'Prototyping',
    desc: 'Half-size 400-tie solderless breadboard with dual power rails and dovetail tabs.',
    specs: { Pitch: '2.54mm (0.1") Standard', TiePoints: '300 Matrix + 100 Power Rails', Contact: 'Phosphor Bronze Spring Clips', Feature: 'Click Holes to Plug Parts / Wires' },
  },
  breadboard830: {
    category: 'Prototyping',
    desc: 'Full-size 830-tie solderless breadboard for large MCU and sensor circuits.',
    specs: { Pitch: '2.54mm (0.1") Standard', TiePoints: '630 Matrix + 200 Power Rails', Contact: 'Phosphor Bronze Spring Clips', Feature: 'Fits ESP32 / Pico W + Modules' },
  },
  breadboard170: {
    category: 'Prototyping',
    desc: 'Ultra-compact 170-tie mini breadboard for pocket cyberdecks.',
    specs: { Pitch: '2.54mm (0.1") Standard', TiePoints: '170 Matrix (17×10)', Feature: 'Fits Pocket Deck 1040', Mount: 'Self-Adhesive Backing' },
  },
  led: {
    category: 'Prototyping',
    desc: 'Standard 5mm translucent epoxy LED with realistic anode/cathode lead span.',
    specs: { ForwardV: '1.8V–3.3V (20mA)', Span: '2.0–22.0mm (1–8 BB Holes)', Colors: 'Red, Green, Blue, Yellow, White', Note: 'Drag Y-axis to lift & extend pins' },
  },
  resistor: {
    category: 'Prototyping',
    desc: '1/4W axial film resistor with accurate EIA 4-band color rings.',
    specs: { Rating: '0.25W ±5% Tolerance', Values: '220Ω, 330Ω, 1kΩ, 4.7kΩ, 10kΩ, 100kΩ', Span: '7.0–35.0mm (3–13 BB Holes)', Leads: 'Auto-bent & Lift-extendable' },
  },
  capacitor: {
    category: 'Prototyping',
    desc: 'Polarized 100µF 25V radial aluminum electrolytic decoupling capacitor.',
    specs: { Rating: '100µF / 25V (105°C)', Polarity: 'Red (+) / Blue (-)', Span: '2.0–22.0mm (1–8 BB Holes)', Use: 'Power Rail Filtering' },
  },
  ceramic_cap: {
    category: 'Prototyping',
    desc: '0.1µF (104) ceramic disc decoupling capacitor.',
    specs: { Rating: '0.1µF (100nF) / 50V', Polarity: 'Non-Polarized', Span: '2.0–22.0mm (1–8 BB Holes)', Use: 'IC High-Freq Bypass' },
  },
  transistor: {
    category: 'Prototyping',
    desc: '2N2222 NPN general-purpose switching transistor in TO-92 package.',
    specs: { Type: 'NPN BJT (40V / 600mA)', Pinout: 'E (Blue) - B (Yel) - C (Red)', Footprint: '3 Inline BB Holes', Use: 'Switch Relays, Buzzers, LEDs' },
  },
  tactswitch: {
    category: 'Prototyping',
    desc: '6×6mm 4-pin momentary tactile push button (straddles breadboard trench).',
    specs: { Rating: '12V / 50mA Momentary', Action: 'SPST Normally Open', Footprint: '5.08 × 7.62mm (Straddles Gap)', Mount: 'Breadboard / PCB' },
  },
  potentiometer: {
    category: 'Prototyping',
    desc: '10kΩ breadboard-friendly single-turn trim potentiometer.',
    specs: { Resistance: '10 kΩ Linear Taper', Pinout: 'VCC (Red) - Wiper (Yel) - GND (Blue)', Footprint: '3 Inline BB Holes', Use: 'Analog ADC / Brightness Control' },
  },
  buzzer: {
    category: 'Prototyping',
    desc: '5V active piezo electromagnetic buzzer module.',
    specs: { Power: '3.3V–5V DC (30mA)', Output: '85dB @ 2.3kHz Tone', Span: '7.62mm (3 BB Holes)', Polarity: 'Red (+) / Blue (-)' },
  },
  minispeaker: {
    category: 'Input & Audio',
    desc: 'Compact enclosed acoustic speaker module.',
    specs: { Power: '5V USB (via Amp Pod)', Output: '3W Full-Range Driver', Cable: '2-Pin Speaker Lead', Mount: 'Lid or Side Wall' },
  },
  volpod: {
    category: 'Input & Audio',
    desc: 'Inline stereo amplifier with physical volume thumbwheel.',
    specs: { Power: '5V USB-A Pass-through', Control: 'Analog Rotary Potentiometer', Ports: '3.5mm Aux, Dual Speaker Inputs', Mount: 'Lid or Base' },
  },
  keyboard: {
    category: 'Input & Audio',
    desc: 'Compact backlit wireless keyboard with integrated trackpad.',
    specs: { Power: '5V USB-C Rechargeable', Radio: '2.4GHz RF / Bluetooth', Layout: 'Compact QWERTY + D-Pad', Mount: 'Top Deck / Acrylic' },
  },
  dongle: {
    category: 'Wireless',
    desc: 'Sub-miniature 2.4GHz USB receiver (supports USB-A or USB-C).',
    specs: { Power: '5V USB Bus', Radio: '2.4GHz Low-Latency RF', Plug: 'USB-A / USB-C Switchable', Mount: 'Direct Port Plug-in' },
  },
  alfa: {
    category: 'Wireless',
    desc: 'Dual-band AC600 USB WiFi adapter with articulated dipole antenna.',
    specs: { Power: '5V USB Bus', Radio: '2.4GHz + 5GHz 802.11ac', Antenna: 'RP-SMA Swivel Dipole', Mount: 'Direct USB or Cable' },
  },
  nrf24: {
    category: 'Wireless',
    desc: 'Long-range 2.4GHz nRF24L01+ PA+LNA transceiver module with gold SMA connector.',
    specs: { Power: '3.3V (115mA TX Peak)', Interface: 'SPI (CE, CSN, SCK, MOSI, MISO, IRQ)', RF: '2.4GHz ISM (+20dBm PA/LNA)', Connector: 'Edge SMA Female' },
  },
  nrf24_socket: {
    category: 'Wireless',
    desc: '8-pin nRF24L01+ breakout adapter with onboard AMS1117 3.3V regulator and decoupling.',
    specs: { Input: '5V / 3.3V (Onboard 3.3V LDO)', Socket: '2×4 Female nRF24 Header', IO: '2×4 Male SPI + 2-Pin Power', Mount: '2× M2.5 Corner Holes' },
  },
  antenna24g: {
    category: 'Wireless',
    desc: 'Swivel 90° articulated 2.4GHz RP-SMA rubber-duck whip antenna (108mm).',
    specs: { Band: '2400–2500 MHz (Wi-Fi / nRF24)', Gain: '2–3 dBi Omnidirectional', Connector: 'RP-SMA Swivel Knuckle', Length: '108 mm' },
  },
  antenna24g_straight: {
    category: 'Wireless',
    desc: 'Straight inline 2.4GHz RP-SMA whip antenna (108mm).',
    specs: { Band: '2400–2500 MHz', Gain: '2–3 dBi Omnidirectional', Connector: 'RP-SMA Straight', Length: '108 mm' },
  },
  antenna24g_stubby: {
    category: 'Wireless',
    desc: 'Ultra-compact ribbed 2.4GHz stubby antenna (50mm) for tight enclosures.',
    specs: { Band: '2400–2500 MHz', Gain: '2 dBi Omnidirectional', Connector: 'RP-SMA Compact', Length: '50 mm' },
  },
  antenna24g_paddle: {
    category: 'Wireless',
    desc: 'Sculpted high-gain 2.4GHz flat blade dipole antenna with articulated swivel base.',
    specs: { Band: '2400–2500 MHz', Gain: '3–5 dBi Blade Dipole', Connector: 'RP-SMA Articulated', Length: '115 mm' },
  },
  antenna24g_highgain: {
    category: 'Wireless',
    desc: 'Tall 5dBi 2.4GHz high-gain whip antenna with phasing coil bulge (195mm).',
    specs: { Band: '2400–2500 MHz', Gain: '5 dBi Collinear', Connector: 'RP-SMA Swivel Knuckle', Length: '195 mm' },
  },
  adf4351: {
    category: 'Wireless',
    desc: 'ADF4351 wideband PLL frequency synthesizer / hopper eval board (35MHz–4.4GHz).',
    specs: { Range: '35 MHz – 4.4 GHz Fractional-N PLL', Power: '5–9V DC Barrel / 3.3V Header', RF: 'OUT+, OUT-, MCLK (Edge SMA)', Control: '2×5 SPI (CE, LE, CLK, DAT, LD)' },
  },
  battery: {
    category: 'Power',
    desc: 'Rugged 49,800mAh power bank with solar panel and multi-port bay.',
    specs: { Power: '5V / 3A (22.5W Max)', Capacity: '49,800mAh Li-Polymer', Ports: 'USB-A, USB-C In/Out, Micro-USB, Qi', Mount: 'Base Floor' },
  },
  aa2_holder: {
    category: 'Power',
    desc: '2-slot AA battery holder with Duracell cells, ON/OFF slide switch, and red (+3V) / blue (GND) jumper leads.',
    specs: { Output: '3.0V DC (2× 1.5V AA)', Switch: 'Integrated ON / OFF', Leads: 'Red (+3V) & Blue (GND) DuPont', Mount: 'Base Floor (Screw Holes)' },
  },
  aa4_holder: {
    category: 'Power',
    desc: '4-slot AA battery holder with Duracell cells, ON/OFF slide switch, and red (+5V) / blue (GND) jumper leads.',
    specs: { Output: '5.0V DC (4× AA Pack)', Switch: 'Integrated ON / OFF', Leads: 'Red (+5V) & Blue (GND) DuPont', Mount: 'Base Floor (Screw Holes)' },
  },
  switch: {
    category: 'Power',
    desc: 'Inline illuminated rocker switch for clean master power cutoff.',
    specs: { Rating: '5V / Up to 5A', Action: 'Latching Rocker', Ports: 'Inline Power In / Out', Mount: 'Case Wall / Panel' },
  },
  standoff: {
    category: 'Mounts',
    desc: 'Threaded M3 hexagonal spacer post with adjustable height presets.',
    specs: { Thread: 'M3 Female–Female', Heights: '15–45mm (Custom)', Material: 'Hex Brass / Nylon', Mount: 'Base Floor' },
  },
  acrylic: {
    category: 'Mounts',
    desc: 'Clear laser-cuttable deck plate with customizable corner radius.',
    specs: { Thickness: '3.0mm Cast Acrylic', Feature: 'Cuttable Rectangular Openings', Corners: '0–25mm Adjustable Radius', Mount: 'M3 Standoffs' },
  },
  duallock: {
    category: 'Mounts',
    desc: 'Heavy-duty reclosable mushroom-stem fastener strip.',
    specs: { Material: '3M SJ3560 Clear Polyolefin', Thickness: '5.7mm Mated Height', Feature: 'Removable Component Hold', Mount: 'Base or Lid' },
  },
  circle: {
    category: 'Mounts',
    desc: 'Parametric circular spacer, grommet, button cap, or foot.',
    specs: { Feature: 'Custom Diameter & Color', Material: 'Parametric Disc', Shape: 'Cylindrical', Mount: 'Base or Lid' },
  },
  custom: {
    category: 'Mounts',
    desc: 'Generic resizable hardware block with two configurable I/O ports.',
    specs: { Feature: 'Fully Resizable W×D×H', Ports: '2 Generic I/O Nodes', Use: 'Placeholder / Custom PCB', Mount: 'Base or Lid' },
  },
};

export const PART_CATEGORIES = [
  'All',
  'Cases',
  'Compute',
  'Displays',
  'Prototyping',
  'Power',
  'Input & Audio',
  'Wireless',
  'Mounts',
];

const MODULE_CATALOG = PART_MODULES.map((m) => {
  const extra = CATALOG_EXTRAS[m.meta.type] || {};
  return {
    ...m.meta,
    category: m.meta.category || extra.category || 'Mounts',
    desc: m.meta.desc || extra.desc || '',
    specs: m.meta.specs || extra.specs || { Mount: (m.meta.defaultMount || 'base').toUpperCase() },
  };
});

export const PART_CATALOG = [...CASE_PART_METAS, ...MODULE_CATALOG];

export const PART_BUILDERS = Object.fromEntries(
  PART_MODULES.map((m) => [m.meta.type, m.build])
);