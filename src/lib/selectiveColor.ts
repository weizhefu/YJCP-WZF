import { clamp, type Params } from '../types';
import { COLOR_BANDS, type ColorBand, type ColorEdit } from './colorPresets';
import { processImage } from './imageEngine';

const HUE_STEPS = 720;

function hueDistance(a: number, b: number): number {
  return Math.abs((a - b + 540) % 360 - 180);
}

function hueWeight(hue: number, center: number, radius: number): number {
  const distance = hueDistance(hue, center);
  const x = clamp((radius - distance) / (radius * 0.55), 0, 1);
  return x * x * (3 - 2 * x);
}

function makeColorTable(edit: ColorEdit): Float32Array {
  const table = new Float32Array(HUE_STEPS * 3);
  const totals = new Float32Array(HUE_STEPS);
  const strength = clamp(edit.strength, 0, 100) / 100;
  for (const band of Object.keys(edit.preset.mix) as ColorBand[]) {
    const adjustment = edit.preset.mix[band];
    if (!adjustment) continue;
    const { center, radius } = COLOR_BANDS[band];
    for (let bin = 0; bin < HUE_STEPS; bin += 1) {
      const weight = hueWeight(bin * 360 / HUE_STEPS, center, radius);
      table[bin * 3] += adjustment[0] * weight;
      table[bin * 3 + 1] += adjustment[1] * weight / 100;
      table[bin * 3 + 2] += adjustment[2] * weight / 100;
      totals[bin] += weight;
    }
  }
  for (let bin = 0; bin < HUE_STEPS; bin += 1) {
    const factor = strength / Math.max(1, totals[bin]);
    table[bin * 3] *= factor;
    table[bin * 3 + 1] *= factor;
    table[bin * 3 + 2] *= factor;
  }
  return table;
}

function shift01(value: number, amount: number): number {
  return clamp(value + amount * (amount < 0 ? value : 1 - value), 0, 1);
}

function hslChannel(channel: number, hue: number, lightness: number, delta: number): number {
  const k = (channel + hue / 30) % 12;
  return 255 * (lightness - delta * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
}

export function applySelectiveColor(source: ImageData, edit?: ColorEdit): ImageData {
  if (!edit || !edit.strength) return source;
  const table = makeColorTable(edit);
  const output = new Uint8ClampedArray(source.data);
  for (let i = 0; i < output.length; i += 4) {
    if (!output[i + 3]) continue;
    const r = output[i];
    const g = output[i + 1];
    const b = output[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    if (chroma <= 8) continue;

    let hue = max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
    if (hue < 0) hue += 6;
    const index = Math.min(HUE_STEPS - 1, Math.floor(hue * HUE_STEPS / 6)) * 3;
    const hueShift = table[index];
    const saturationShift = table[index + 1];
    const lightnessShift = table[index + 2];
    if (hueShift === 0 && saturationShift === 0 && lightnessShift === 0) continue;

    // Preserve neutral areas and feather corrections near the edges of each hue range.
    const chromaWeight = clamp((chroma - 8) / 22, 0, 1);
    const lightness = (max + min) / 510;
    const saturation = chroma / (255 - Math.abs(max + min - 255));
    hue = (hue * 60 + hueShift * chromaWeight + 360) % 360;
    const nextLightness = shift01(lightness, lightnessShift * chromaWeight);
    const nextSaturation = shift01(saturation, saturationShift * chromaWeight);
    const delta = nextSaturation * Math.min(nextLightness, 1 - nextLightness);
    output[i] = hslChannel(0, hue, nextLightness, delta);
    output[i + 1] = hslChannel(8, hue, nextLightness, delta);
    output[i + 2] = hslChannel(4, hue, nextLightness, delta);
  }
  return new ImageData(output, source.width, source.height);
}

export function renderPhoto(source: ImageData, params: Params, color?: ColorEdit): ImageData {
  return applySelectiveColor(processImage(source, params, params.aiEnhance), color);
}
