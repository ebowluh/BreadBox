// START OF FILE src/parts/index.js
import * as pi4 from './pi4.js';
import * as pi5 from './pi5.js';
import * as heatsink from './heatsink.js';
import * as pi5Cooler from './pi5Cooler.js';
import * as esp32 from './esp32.js';
import * as esp32Wroom32 from './esp32Wroom32.js';
import * as esp32S3 from './esp32S3.js';
import * as esp32C6 from './esp32C6.js';
import * as esp32C3SuperMini from './esp32C3SuperMini.js';
import * as pico from './pico.js';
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
  pi5,
  heatsink,
  pi5Cooler,
  esp32,
  esp32Wroom32,
  esp32S3,
  esp32C6,
  esp32C3SuperMini,
  pico,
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
  All: '#d8c48a',
  Cases: '#c2b0e0',
  Compute: '#d4a6c2',
  Displays: '#dfa88e',
  Prototyping: '#9ec4a6',
  Power: '#b4cc98',
  'Input & Audio': '#e0b892',
  Wireless: '#d49696',
  Mounts: '#d8c48a',
};

const CATALOG_EXTRAS = {
  pi4: {
    category: 'Compute',
    mountKind: 'base',
    mountBadge: 'Base (M2.5)',
    mountable: false,
    usbPower: true,
    desc: 'Quad-core ARM single-board computer for Linux cyberdecks.',
    specs: { Power: '5V / 3A (USB-C)', Memory: '2 / 4 / 8 GB LPDDR4', Ports: '2× Micro-HDMI, 4× USB, GbE, GPIO', Mount: 'Base (M2.5)' },
  },
  pi5: {
    category: 'Compute',
    mountKind: 'base',
    mountBadge: 'Base (M2.5)',
    mountable: false,
    usbPower: true,
    desc: 'BCM2712 quad-core Cortex-A76 SBC with RP1 I/O, PCIe 2.0 FFC, RTC, PWM fan, and USB-C PD.',
    specs: { Power: '5V / 5A PD (USB-C)', Memory: '4 / 8 / 16 GB LPDDR4X', Ports: '2× Micro-HDMI, 4× USB, GbE, PCIe', Mount: 'Base (M2.5)' },
  },
  heatsink: {
    category: 'Compute',
    mountKind: 'snap',
    mountBadge: 'Snaps: Pi 4B',
    mountable: true,
    desc: 'Low-profile anodized aluminum block with PWM cooling fan.',
    specs: { Power: '5V PWM (GPIO)', Cooling: 'Active Fan + CNC Fins', Compat: 'Raspberry Pi 4B', Mount: 'Snaps onto Pi 4B' },
  },
  pi5_cooler: {
    category: 'Compute',
    mountKind: 'snap',
    mountBadge: 'Snaps: Pi 5',
    mountable: true,
    desc: 'GeeekPi Low-Profile Plus 4-heatpipe tower cooler with 50mm PWM fan and optional Armor Bottom Case.',
    specs: { Power: '5V 4-Pin JST-SH PWM', Cooling: '4× 5mm Copper Pipes + 50×11mm Fan', Compat: 'Raspberry Pi 5', Footprint: '54×50×49mm (60mm w/ Armor)' },
  },
  esp32: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'NodeMCU ESP32-DEVKITV1 (30-pin HW-463) with ESP-WROOM-32, CP2102, and Micro-USB.',
    specs: { Power: '5V Micro-USB / VIN', CPU: 'Dual-Core LX6 @ 240MHz', Memory: '520KB SRAM + 4MB Flash', Radio: 'Wi-Fi 802.11n + BLE 4.2' },
  },
  esp32_wroom32: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'Espressif ESP32-DevKitC-32E (38-pin WROOM-32) exposing full SPI flash & GPIO headers.',
    specs: { Power: '5V Micro-USB / 5V Pin', CPU: 'Dual-Core LX6 @ 240MHz', Memory: '520KB SRAM + 4MB Flash', IO: '38-Pin Breadboard Header' },
  },
  esp32_s3: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'ESP32-S3-DevKitC-1 (44-pin) with dual USB-C (OTG + UART), WS2812 RGB, and AI/vector LX7.',
    specs: { Power: '5V Dual USB-C / 5V Pin', CPU: 'Dual-Core LX7 @ 240MHz', Memory: '512KB SRAM + Octal PSRAM', Radio: 'Wi-Fi 802.11n + BLE 5.0' },
  },
  esp32_c6: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'ESP32-C6-DevKitC-1 (32-pin) RISC-V board with Wi-Fi 6, Zigbee/Thread 802.15.4, and dual USB-C.',
    specs: { Power: '5V Dual USB-C / 5V Pin', CPU: 'RISC-V 32-Bit @ 160MHz', Radio: 'Wi-Fi 6 + BLE 5.3 + 802.15.4', IO: '32-Pin + RGB LED' },
  },
  esp32_c3_supermini: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'Ultra-compact 16-pin ESP32-C3 SuperMini with USB-C, ceramic chip antenna, and RISC-V core.',
    specs: { Power: '5V USB-C / 5V Pin', CPU: 'RISC-V 32-Bit @ 160MHz', Memory: '400KB SRAM + 4MB Flash', Footprint: '22.5 × 18.0mm (16-Pin)' },
  },
  pico: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'Raspberry Pi Pico (RP2040) with 40-pin header, castellated pads, BOOTSEL, and edge SWD debug.',
    specs: { Power: '5V VBUS / 1.8–5.5V VSYS', CPU: 'Dual-Core Cortex-M0+ @ 133MHz', Memory: '264KB SRAM + 2MB Flash', IO: '26× GPIO, PIO, SPI, I2C, UART' },
  },
  picow: {
    category: 'Compute',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    usbPower: true,
    desc: 'Raspberry Pi Pico W (RP2040 + CYW43439) with 40-pin header, castellations, and onboard 2.4GHz antenna.',
    specs: { Power: '5V VBUS / 1.8–5.5V VSYS', CPU: 'Dual-Core Cortex-M0+ @ 133MHz', Memory: '264KB SRAM + 2MB Flash', Radio: '2.4GHz Wi-Fi + BLE 5.2' },
  },
  cyd: {
    category: 'Displays',
    mountKind: 'base',
    mountBadge: 'Base / Panel',
    mountable: false,
    usbPower: true,
    desc: 'ESP32-2432S028R ("Cheap Yellow Display") 2.8" touchscreen with built-in ESP32-32E.',
    specs: { Power: '5V USB-C / BAT JST', Display: '2.8" 240×320 Touch', Memory: '520KB SRAM + 4MB Flash', IO: 'USB-C, UART, SPI, Speaker, IO' },
  },
  lcd5: {
    category: 'Displays',
    mountKind: 'panel',
    mountBadge: 'Lid / Panel',
    mountable: true,
    usbPower: true,
    desc: '5-inch 800×480 IPS capacitive touchscreen panel.',
    specs: { Power: '5V (Micro-USB)', Display: '5.0" 800×480 IPS', Ports: 'HDMI, Touch USB, 3.5mm Aux', Mount: 'Lid or Panel' },
  },
  lcd7: {
    category: 'Displays',
    mountKind: 'panel',
    mountBadge: 'Lid / Panel',
    mountable: true,
    usbPower: true,
    desc: 'Large 7-inch IPS HDMI touchscreen for field-case cyberdecks.',
    specs: { Power: '5V (Micro-USB)', Display: '7.0" IPS Touch', Ports: 'HDMI, Touch USB, 3.5mm Aux', Mount: 'Field Case 1170 Lid' },
  },
  oled: {
    category: 'Displays',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '0.96" SSD1306 I2C 128×64 OLED module with 2.54mm breadboard header.',
    specs: { Power: '3.3V–5V (20mA)', Display: '0.96" 128×64 OLED', Interface: 'I2C (GND, VCC, SCL, SDA)', Mount: 'Breadboard / Panel' },
  },
  breadboard400: {
    category: 'Prototyping',
    mountKind: 'base',
    mountBadge: 'BB Host',
    mountable: false,
    breadboardReady: true,
    desc: 'Half-size 400-tie solderless breadboard with dual power rails and dovetail tabs.',
    specs: { Pitch: '2.54mm (0.1")', TiePoints: '300 Matrix + 100 Rails', Contact: 'Phosphor Bronze Clips', Feature: 'Plug Parts & Wires' },
  },
  breadboard830: {
    category: 'Prototyping',
    mountKind: 'base',
    mountBadge: 'BB Host',
    mountable: false,
    breadboardReady: true,
    desc: 'Full-size 830-tie solderless breadboard for large MCU and sensor circuits.',
    specs: { Pitch: '2.54mm (0.1")', TiePoints: '630 Matrix + 200 Rails', Contact: 'Phosphor Bronze Clips', Feature: 'Fits ESP32 / Pico W' },
  },
  breadboard170: {
    category: 'Prototyping',
    mountKind: 'base',
    mountBadge: 'BB Host',
    mountable: false,
    breadboardReady: true,
    desc: 'Ultra-compact 170-tie mini breadboard for pocket cyberdecks.',
    specs: { Pitch: '2.54mm (0.1")', TiePoints: '170 Matrix (17×10)', Feature: 'Fits Pocket Deck 1040', Mount: 'Self-Adhesive Backing' },
  },
  led: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: 'Standard 5mm translucent epoxy LED with realistic anode/cathode lead span.',
    specs: { ForwardV: '1.8V–3.3V (20mA)', Span: '2.0–22.0mm (1–8 Holes)', Colors: 'Red, Grn, Blu, Yel, Wht', Note: 'Y-lift extendable pins' },
  },
  resistor: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '1/4W axial film resistor with accurate EIA 4-band color rings.',
    specs: { Rating: '0.25W ±5% Tolerance', Values: '220Ω to 100kΩ', Span: '7.0–35.0mm (3–13 Holes)', Leads: 'Auto-bent & Liftable' },
  },
  capacitor: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: 'Polarized 100µF 25V radial aluminum electrolytic decoupling capacitor.',
    specs: { Rating: '100µF / 25V (105°C)', Polarity: 'Red (+) / Blue (-)', Span: '2.0–22.0mm (1–8 Holes)', Use: 'Power Rail Filtering' },
  },
  ceramic_cap: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '0.1µF (104) ceramic disc decoupling capacitor.',
    specs: { Rating: '0.1µF (100nF) / 50V', Polarity: 'Non-Polarized', Span: '2.0–22.0mm (1–8 Holes)', Use: 'IC High-Freq Bypass' },
  },
  transistor: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '2N2222 NPN general-purpose switching transistor in TO-92 package.',
    specs: { Type: 'NPN BJT (40V / 600mA)', Pinout: 'E - B - C Inline', Footprint: '3 Inline BB Holes', Use: 'Switch Relays, LEDs' },
  },
  tactswitch: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '6×6mm 4-pin momentary tactile push button (straddles breadboard trench).',
    specs: { Rating: '12V / 50mA Momentary', Action: 'SPST Normally Open', Footprint: '5.08 × 7.62mm (Straddle)', Mount: 'Breadboard / PCB' },
  },
  potentiometer: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '10kΩ breadboard-friendly single-turn trim potentiometer.',
    specs: { Resistance: '10 kΩ Linear', Pinout: 'VCC - Wiper - GND', Footprint: '3 Inline BB Holes', Use: 'Analog ADC / Dimming' },
  },
  buzzer: {
    category: 'Prototyping',
    mountKind: 'bb',
    mountBadge: '2.54mm BB',
    mountable: true,
    breadboardReady: true,
    desc: '5V active piezo electromagnetic buzzer module.',
    specs: { Power: '3.3V–5V DC (30mA)', Output: '85dB @ 2.3kHz Tone', Span: '7.62mm (3 BB Holes)', Polarity: 'Red (+) / Blue (-)' },
  },
  minispeaker: {
    category: 'Input & Audio',
    mountKind: 'panel',
    mountBadge: 'Lid / Wall',
    mountable: true,
    desc: 'Compact enclosed acoustic speaker module.',
    specs: { Power: '5V USB (via Amp Pod)', Output: '3W Full-Range Driver', Cable: '2-Pin Speaker Lead', Mount: 'Lid or Side Wall' },
  },
  volpod: {
    category: 'Input & Audio',
    mountKind: 'panel',
    mountBadge: 'Panel / Lid',
    mountable: true,
    usbPower: true,
    desc: 'Inline stereo amplifier with physical volume thumbwheel.',
    specs: { Power: '5V USB-A Pass-through', Control: 'Analog Thumbwheel', Ports: '3.5mm Aux, Dual Spk', Mount: 'Lid or Base' },
  },
  keyboard: {
    category: 'Input & Audio',
    mountKind: 'base',
    mountBadge: 'Top Deck',
    mountable: false,
    usbPower: true,
    desc: 'Compact backlit wireless keyboard with integrated trackpad.',
    specs: { Power: '5V USB-C Rechargeable', Radio: '2.4GHz RF / Bluetooth', Layout: 'QWERTY + Trackpad', Mount: 'Top Deck / Acrylic' },
  },
  dongle: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'USB Plug-In',
    mountable: true,
    usbPower: true,
    desc: 'Sub-miniature 2.4GHz USB receiver (supports USB-A or USB-C).',
    specs: { Power: '5V USB Bus', Radio: '2.4GHz Low-Latency RF', Plug: 'USB-A / USB-C Switch', Mount: 'Direct Port Plug-in' },
  },
  alfa: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'USB Plug-In',
    mountable: true,
    usbPower: true,
    desc: 'Dual-band AC600 USB WiFi adapter with articulated dipole antenna.',
    specs: { Power: '5V USB Bus', Radio: '2.4GHz + 5GHz 802.11ac', Antenna: 'RP-SMA Swivel Dipole', Mount: 'Direct USB or Cable' },
  },
  nrf24: {
    category: 'Wireless',
    mountKind: 'bb',
    mountBadge: 'BB / Socket',
    mountable: true,
    breadboardReady: true,
    desc: 'Long-range 2.4GHz nRF24L01+ PA+LNA transceiver module with gold SMA connector.',
    specs: { Power: '3.3V (115mA TX Peak)', Interface: 'SPI (2×4 Header)', RF: '2.4GHz ISM (+20dBm)', Connector: 'Edge SMA Female' },
  },
  nrf24_socket: {
    category: 'Wireless',
    mountKind: 'base',
    mountBadge: 'nRF24 Dock',
    mountable: false,
    desc: '8-pin nRF24L01+ breakout adapter with onboard AMS1117 3.3V regulator and decoupling.',
    specs: { Input: '5V / 3.3V (Onboard LDO)', Socket: '2×4 Female nRF24 Dock', IO: '2×4 Male SPI + Power', Mount: '2× M2.5 Corner Holes' },
  },
  antenna24g: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'RP-SMA Plug',
    mountable: true,
    desc: 'Swivel 90° articulated 2.4GHz RP-SMA rubber-duck whip antenna (108mm).',
    specs: { Band: '2400–2500 MHz', Gain: '2–3 dBi Omnidirectional', Connector: 'RP-SMA Swivel Knuckle', Length: '108 mm' },
  },
  antenna24g_straight: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'RP-SMA Plug',
    mountable: true,
    desc: 'Straight inline 2.4GHz RP-SMA whip antenna (108mm).',
    specs: { Band: '2400–2500 MHz', Gain: '2–3 dBi Omnidirectional', Connector: 'RP-SMA Straight', Length: '108 mm' },
  },
  antenna24g_stubby: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'RP-SMA Plug',
    mountable: true,
    desc: 'Ultra-compact ribbed 2.4GHz stubby antenna (50mm) for tight enclosures.',
    specs: { Band: '2400–2500 MHz', Gain: '2 dBi Omnidirectional', Connector: 'RP-SMA Compact', Length: '50 mm' },
  },
  antenna24g_paddle: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'RP-SMA Plug',
    mountable: true,
    desc: 'Sculpted high-gain 2.4GHz flat blade dipole antenna with articulated swivel base.',
    specs: { Band: '2400–2500 MHz', Gain: '3–5 dBi Blade Dipole', Connector: 'RP-SMA Articulated', Length: '115 mm' },
  },
  antenna24g_highgain: {
    category: 'Wireless',
    mountKind: 'port',
    mountBadge: 'RP-SMA Plug',
    mountable: true,
    desc: 'Tall 5dBi 2.4GHz high-gain whip antenna with phasing coil bulge (195mm).',
    specs: { Band: '2400–2500 MHz', Gain: '5 dBi Collinear', Connector: 'RP-SMA Swivel Knuckle', Length: '195 mm' },
  },
  adf4351: {
    category: 'Wireless',
    mountKind: 'base',
    mountBadge: 'Base (RF)',
    mountable: false,
    usbPower: true,
    desc: 'ADF4351 wideband PLL frequency synthesizer / hopper eval board (35MHz–4.4GHz).',
    specs: { Range: '35 MHz – 4.4 GHz PLL', Power: '5–9V DC Barrel / 3.3V', RF: 'OUT+, OUT-, MCLK (SMA)', Control: '2×5 SPI Header' },
  },
  battery: {
    category: 'Power',
    mountKind: 'base',
    mountBadge: 'Base Floor',
    mountable: false,
    usbPower: true,
    desc: 'Rugged 49,800mAh power bank with solar panel and multi-port bay.',
    specs: { Power: '5V / 3A (22.5W Max)', Capacity: '49,800mAh Li-Polymer', Ports: 'USB-A, USB-C, Micro, Qi', Mount: 'Base Floor' },
  },
  aa2_holder: {
    category: 'Power',
    mountKind: 'base',
    mountBadge: 'Base / Screw',
    mountable: false,
    usbPower: true,
    desc: '2-slot AA battery holder with Duracell cells, ON/OFF slide switch, and red (+3V) / blue (GND) jumper leads.',
    specs: { Output: '3.0V DC (2× 1.5V AA)', Switch: 'Integrated ON / OFF', Leads: 'Red (+3V) & Blue (GND)', Mount: 'Base Floor (Screws)' },
  },
  aa4_holder: {
    category: 'Power',
    mountKind: 'base',
    mountBadge: 'Base / Screw',
    mountable: false,
    usbPower: true,
    desc: '4-slot AA battery holder with Duracell cells, ON/OFF slide switch, and red (+5V) / blue (GND) jumper leads.',
    specs: { Output: '5.0V DC (4× AA Pack)', Switch: 'Integrated ON / OFF', Leads: 'Red (+5V) & Blue (GND)', Mount: 'Base Floor (Screws)' },
  },
  switch: {
    category: 'Power',
    mountKind: 'panel',
    mountBadge: 'Panel Cutout',
    mountable: true,
    usbPower: true,
    desc: 'Inline illuminated rocker switch for clean master power cutoff.',
    specs: { Rating: '5V / Up to 5A', Action: 'Latching Rocker', Ports: 'Inline Power In / Out', Mount: 'Case Wall / Panel' },
  },
  standoff: {
    category: 'Mounts',
    mountKind: 'standoff',
    mountBadge: 'M3 Spacer',
    mountable: true,
    desc: 'Threaded M3 hexagonal spacer post with adjustable height presets.',
    specs: { Thread: 'M3 Female–Female', Heights: '15–45mm (Custom)', Material: 'Hex Brass / Nylon', Mount: 'Base Floor' },
  },
  acrylic: {
    category: 'Mounts',
    mountKind: 'standoff',
    mountBadge: 'Standoff Deck',
    mountable: true,
    desc: 'Clear laser-cuttable deck plate with customizable corner radius.',
    specs: { Thickness: '3.0mm Cast Acrylic', Feature: 'Cuttable Openings', Corners: '0–25mm Radius', Mount: 'M3 Standoffs' },
  },
  duallock: {
    category: 'Mounts',
    mountKind: 'pad',
    mountBadge: 'Mount Pad',
    mountable: true,
    desc: 'Heavy-duty reclosable mushroom-stem fastener strip.',
    specs: { Material: '3M SJ3560 Polyolefin', Thickness: '5.7mm Mated Height', Feature: 'Removable Hold', Mount: 'Base or Lid' },
  },
  circle: {
    category: 'Mounts',
    mountKind: 'base',
    mountBadge: 'Parametric',
    mountable: false,
    desc: 'Parametric circular spacer, grommet, button cap, or foot.',
    specs: { Feature: 'Custom Diameter & Color', Material: 'Parametric Disc', Shape: 'Cylindrical', Mount: 'Base or Lid' },
  },
  custom: {
    category: 'Mounts',
    mountKind: 'base',
    mountBadge: 'Generic I/O',
    mountable: false,
    desc: 'Generic resizable hardware block with two configurable I/O ports.',
    specs: { Feature: 'Resizable W×D×H', Ports: '2 Generic I/O Nodes', Use: 'Placeholder / Custom', Mount: 'Base or Lid' },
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

const CASE_CATALOG_ITEMS = CASE_PART_METAS.map((meta) => ({
  ...meta,
  mountKind: meta.mountKind || 'case',
  mountBadge: meta.mountBadge || 'Enclosure',
  mountable: false,
  breadboardReady: false,
  usbPower: false,
}));

const MODULE_CATALOG = PART_MODULES.map((m) => {
  const extra = CATALOG_EXTRAS[m.meta.type] || {};
  return {
    ...m.meta,
    category: m.meta.category || extra.category || 'Mounts',
    desc: m.meta.desc || extra.desc || '',
    specs: m.meta.specs || extra.specs || { Mount: (m.meta.defaultMount || 'base').toUpperCase() },
    mountKind: m.meta.mountKind || extra.mountKind || 'base',
    mountBadge: m.meta.mountBadge || extra.mountBadge || (m.meta.defaultMount || 'base').toUpperCase(),
    mountable: Boolean(m.meta.mountable ?? extra.mountable),
    breadboardReady: Boolean(m.meta.breadboardReady ?? extra.breadboardReady),
    usbPower: Boolean(m.meta.usbPower ?? extra.usbPower),
  };
});

export const PART_CATALOG = [...CASE_CATALOG_ITEMS, ...MODULE_CATALOG];

export const PART_BUILDERS = Object.fromEntries(
  PART_MODULES.map((m) => [m.meta.type, m.build])
);