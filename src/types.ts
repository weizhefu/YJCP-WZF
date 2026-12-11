/** All image adjustments use zero as their neutral value. */
export interface Params {
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  temperature: number;
  tint: number;
  saturation: number;
  vibrance: number;
  hue: number;
  sharpen: number;
  vignette: number;
  aiEnhance: number;
}

export type ParamKey = keyof Params;

export const DEFAULT_PARAMS: Params = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
  hue: 0,
  sharpen: 0,
  vignette: 0,
  aiEnhance: 0,
};

export const PARAM_KEYS = Object.keys(DEFAULT_PARAMS) as ParamKey[];
type ParamGroup = 'light' | 'color' | 'detail';

interface ParamMeta {
  label: string;
  min: number;
  max: number;
  group: ParamGroup;
}

export const PARAM_META: Record<ParamKey, ParamMeta> = {
  exposure: { label: '曝光', min: -100, max: 100, group: 'light' },
  brightness: { label: '亮度', min: -100, max: 100, group: 'light' },
  contrast: { label: '对比度', min: -100, max: 100, group: 'light' },
  highlights: { label: '高光', min: -100, max: 100, group: 'light' },
  shadows: { label: '阴影', min: -100, max: 100, group: 'light' },
  whites: { label: '白色色阶', min: -100, max: 100, group: 'light' },
  blacks: { label: '黑色色阶', min: -100, max: 100, group: 'light' },
  temperature: { label: '色温', min: -100, max: 100, group: 'color' },
  tint: { label: '色调', min: -100, max: 100, group: 'color' },
  saturation: { label: '饱和度', min: -100, max: 100, group: 'color' },
  vibrance: { label: '自然饱和度', min: -100, max: 100, group: 'color' },
  hue: { label: '色相', min: -180, max: 180, group: 'color' },
  sharpen: { label: '锐化', min: 0, max: 100, group: 'detail' },
  vignette: { label: '暗角', min: 0, max: 100, group: 'detail' },
  aiEnhance: { label: '增强强度', min: 0, max: 100, group: 'detail' },
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
