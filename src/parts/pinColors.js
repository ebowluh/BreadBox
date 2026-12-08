import * as THREE from 'three';
import { getSettings } from '../core/settings.js';

export const REALISTIC_SILVER_PIN_HEX = 0xdde3eb;
export const REALISTIC_GOLD_PIN_HEX = REALISTIC_SILVER_PIN_HEX;

export const SIGNAL_PIN_COLORS = {
  VCC_5V: 0xef4444,      // Red (+)
  VCC_3V3: 0xf97316,     // Orange (3.3V)
  GND: 0x2563eb,         // Blue (-)
  GPIO: 0x22c55e,        // Green (General GPIO)
  GPIO_IN: 0x22c55e,     // Green (Input GPIO)
  PWM: 0x10b981,         // Emerald (PWM)
  UART_TX: 0x06b6d4,     // Cyan (Data Out)
  UART_RX: 0xfacc15,     // Yellow (Data In)
  I2C_SCL: 0xa855f7,     // Purple (I2C Clock)
  I2C_SDA: 0xc084fc,     // Violet (I2C Data)
  I2C_EEPROM: 0x94a3b8,  // Slate (ID EEPROM)
  SPI_MOSI: 0xec4899,    // Pink (SPI MOSI)
  SPI_MISO: 0x8b5cf6,    // Indigo (SPI MISO)
  SPI_SCK: 0xeab308,     // Amber (SPI Clock)
  SPI_CS: 0x14b8a6,      // Teal (SPI Chip Select)
  ANALOG_IN: 0xfacc15,   // Yellow (Analog)
  RESET: 0xe2e8f0,       // Silver/White (EN / Reset)
  PASSIVE: 0xeab308,     // Warm Amber/Brass (Non-polarized passive)
};

export function isColoredPinsEnabled() {
  return Boolean(getSettings()?.coloredPins);
}

export function getSignalPinColor(signal, fallback = 0xd8dee6) {
  return SIGNAL_PIN_COLORS[signal] ?? fallback;
}

export function getEffectivePinColor(signalColorHex) {
  return isColoredPinsEnabled() ? signalColorHex : REALISTIC_SILVER_PIN_HEX;
}

export function createPinMaterial(colorHex) {
  const colored = isColoredPinsEnabled();
  return new THREE.MeshStandardMaterial({
    color: colored ? colorHex : REALISTIC_SILVER_PIN_HEX,
    metalness: colored ? 0.35 : 0.92,
    roughness: colored ? 0.3 : 0.19,
  });
}