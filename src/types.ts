/** Shared parameter and type definitions for the image editor. */

/** All editable image parameters. Numeric values are intentionally simple for pixel processing. */
export interface Params {
  /** -100 .. 100, additive RGB offset. */
  brightness: number;
  /** -100 .. 100, mapped to a 0 .. 2 multiplier around middle gray. */
  contrast: number;
  /** -100 .. 100, mapped to a 0 .. 2 saturation multiplier. */
  saturation: number;
  /** -100 .. 100, positive = warmer (red up / blue down). */
  temperature: number;
  /** -100 .. 100, mapped to 2^(exposure/50) stops. */
  exposure: number;
  /** -180 .. 180 degrees of hue rotation. */
  hue: number;
  /** 0 .. 100, strength of the 3x3 unsharp convolution. */
  sharpen: number;
  /** 0 .. 100, corner darkening strength. */
  vignette: number;
  /** 0 .. 100, local AI-style enhancement strength. */
  aiEnhance: number;
}

export type ParamKey = keyof Params;

/** Neutral values: rendering with these parameters returns the source pixels unchanged. */
export const DEFAULT_PARAMS: Params = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  exposure: 0,
  hue: 0,
  sharpen: 0,
  vignette: 0,
  aiEnhance: 0,
};

export interface ParamMeta {
  key: ParamKey;
  label: string;
  min: number;
  max: number;
  step: number;
  group: 'color' | 'detail' | 'ai';
}

/** Slider metadata, also used as the single source of truth for valid ranges. */
export const PARAM_META: Record<ParamKey, ParamMeta> = {
  brightness: { key: 'brightness', label: '亮度', min: -100, max: 100, step: 1, group: 'color' },
  contrast: { key: 'contrast', label: '对比度', min: -100, max: 100, step: 1, group: 'color' },
  saturation: { key: 'saturation', label: '饱和度', min: -100, max: 100, step: 1, group: 'color' },
  temperature: { key: 'temperature', label: '色温（暖/冷）', min: -100, max: 100, step: 1, group: 'color' },
  exposure: { key: 'exposure', label: '曝光', min: -100, max: 100, step: 1, group: 'color' },
  hue: { key: 'hue', label: '色相', min: -180, max: 180, step: 1, group: 'color' },
  sharpen: { key: 'sharpen', label: '锐化', min: 0, max: 100, step: 1, group: 'detail' },
  vignette: { key: 'vignette', label: '暗角', min: 0, max: 100, step: 1, group: 'detail' },
  aiEnhance: { key: 'aiEnhance', label: '增强强度', min: 0, max: 100, step: 1, group: 'ai' },
};

/** Parameter bounds used when scene analysis merges suggested values. */
export const PARAM_BOUNDS: Record<ParamKey, readonly [number, number]> = {
  brightness: [-100, 100],
  contrast: [-100, 100],
  saturation: [-100, 100],
  temperature: [-100, 100],
  exposure: [-100, 100],
  hue: [-180, 180],
  sharpen: [0, 100],
  vignette: [0, 100],
  aiEnhance: [0, 100],
};

/** Clamp a number into an inclusive interval. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
