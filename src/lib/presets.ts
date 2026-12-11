import { DEFAULT_PARAMS, type Params } from '../types';

export interface Preset {
  id: string;
  name: string;
  description: string;
  params: Params;
}

function make(id: string, name: string, description: string, params: Partial<Params>): Preset {
  return { id, name, description, params: { ...DEFAULT_PARAMS, ...params } };
}

export const PRESETS: Preset[] = [
  make('natural', '自然', '提亮阴影，保留高光', {
    shadows: 13, highlights: -14, contrast: 4, vibrance: 10, sharpen: 8,
  }),
  make('warm', '暖调', '柔和暖色', {
    temperature: 24, vibrance: 12, shadows: 8, highlights: -8, contrast: 6,
  }),
  make('cool', '冷调', '偏蓝通透', {
    temperature: -26, saturation: 6, shadows: 8, contrast: 10, sharpen: 9,
  }),
  make('fresh', '清新', '明亮清透的色彩', {
    brightness: 8, contrast: 5, vibrance: 22, temperature: -9, highlights: -10, sharpen: 9,
  }),
  make('mono', '黑白', '清晰的黑白层次', {
    contrast: 24, saturation: -100, shadows: 6, sharpen: 15, vignette: 12,
  }),
  make('japan', '日系', '明亮、低对比', {
    brightness: 12, contrast: -16, saturation: -11, temperature: 7, highlights: -12,
  }),
  make('film', '胶片', '柔化高光，抬起黑位', {
    contrast: -7, blacks: 19, highlights: -18, saturation: -13, temperature: 11, vignette: 13,
  }),
  make('vintage', '复古', '低饱和暖色，轻暗角', {
    temperature: 22, saturation: -23, blacks: 9, contrast: -10, exposure: -4, vignette: 24,
  }),
  make('cinema', '电影感', '较深阴影，冷绿色调', {
    contrast: 23, shadows: -9, saturation: -9, temperature: -12, tint: -7, sharpen: 15, vignette: 29,
  }),
];
