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

export const PRESET_GROUPS = [
  {
    id: 'daily',
    name: '日常',
    presets: [
      make('natural', '自然', '提亮阴影，保留高光', {
        shadows: 13, highlights: -14, contrast: 4, vibrance: 10, sharpen: 8,
      }),
      make('warm', '暖调', '柔和暖色', {
        temperature: 24, vibrance: 12, shadows: 8, highlights: -8, contrast: 6,
      }),
      make('fresh', '清新', '提高明度，色彩清透', {
        brightness: 8, contrast: 5, vibrance: 22, temperature: -9, highlights: -10, sharpen: 9,
      }),
      make('cool', '冷调', '偏蓝通透', {
        temperature: -26, saturation: 6, shadows: 8, contrast: 10, sharpen: 9,
      }),
    ],
  },
  {
    id: 'monochrome',
    name: '黑白',
    presets: [
      make('mono-cool', '清冷', '淡蓝灰调，柔化亮部', {
        saturation: -96, temperature: -65, highlights: -22, shadows: 18, contrast: 7, sharpen: 12,
      }),
      make('mono', '高反差', '深黑与亮白，强化线条', {
        saturation: -100, contrast: 42, blacks: -14, whites: 15, sharpen: 19, vignette: 14,
      }),
      make('mono-soft', '柔灰', '抬起黑位，降低反差', {
        saturation: -100, contrast: -20, blacks: 18, highlights: -12, shadows: 11,
      }),
      make('mono-bright', '亮调', '整体提亮，保留浅灰层次', {
        saturation: -100, exposure: 12, brightness: 7, shadows: 17, highlights: -18, contrast: -5,
      }),
    ],
  },
  {
    id: 'portrait',
    name: '人像',
    presets: [
      make('portrait-soft', '柔光', '压低亮部反差，保留肤色', {
        contrast: -13, highlights: -24, shadows: 15, temperature: 5, saturation: -5,
      }),
      make('portrait-airy', '通透', '提亮暗部，保留肤色层次', {
        exposure: 8, blacks: 6, shadows: 19, whites: 4, highlights: -18, vibrance: 7,
      }),
      make('portrait-warm', '暖肤', '轻微偏暖，压低浓重色彩', {
        temperature: 16, tint: 4, saturation: -8, highlights: -12, shadows: 9, contrast: 3,
      }),
    ],
  },
  {
    id: 'film',
    name: '胶片',
    presets: [
      make('film', '褪色', '柔化高光，抬起黑位', {
        contrast: -7, blacks: 19, highlights: -18, saturation: -13, temperature: 11, vignette: 13,
      }),
      make('vintage', '暖复古', '低饱和暖色，带轻微暗角', {
        temperature: 22, saturation: -23, blacks: 9, contrast: -10, exposure: -4, vignette: 24,
      }),
      make('japan', '日系', '明亮、低对比', {
        brightness: 12, contrast: -16, saturation: -11, temperature: 7, highlights: -12,
      }),
      make('film-blue', '蓝调胶片', '蓝灰色调，柔化黑位', {
        temperature: -22, blacks: 20, saturation: -19, highlights: -15, contrast: -9, vignette: 8,
      }),
    ],
  },
  {
    id: 'landscape',
    name: '风景',
    presets: [
      make('landscape-sky', '蓝天', '偏冷、色彩通透，保留云层高光', {
        temperature: -22, highlights: -25, whites: 5, vibrance: 18, contrast: 11, sharpen: 13,
      }),
      make('landscape-green', '森系', '微绿低饱和，保留植被层次', {
        tint: -12, temperature: -7, saturation: -9, vibrance: 9, shadows: 14, highlights: -16, sharpen: 10,
      }),
      make('landscape-gold', '金色时刻', '加强日落暖感，压住亮部', {
        temperature: 28, tint: 3, highlights: -25, shadows: 10, vibrance: 16, contrast: 8,
      }),
    ],
  },
  {
    id: 'cinema',
    name: '电影',
    presets: [
      make('cinema', '冷绿', '压深阴影，整体偏冷绿色', {
        contrast: 23, shadows: -9, saturation: -9, temperature: -12, tint: -7, sharpen: 15, vignette: 29,
      }),
      make('cinema-dusk', '暖暮', '暖棕低饱和，拉开明暗', {
        temperature: 21, saturation: -15, blacks: -12, highlights: -16, contrast: 19, vignette: 24,
      }),
      make('cinema-night', '夜街', '压住灯光，保留暗处细节', {
        exposure: -7, highlights: -28, shadows: 18, temperature: -18, tint: 7, contrast: 14, sharpen: 8,
      }),
    ],
  },
  {
    id: 'food',
    name: '美食',
    presets: [
      make('food-vivid', '鲜亮', '增强鲜艳度，保留亮部细节', {
        vibrance: 25, saturation: 9, highlights: -13, shadows: 8, contrast: 9, sharpen: 12,
      }),
      make('food-warm', '暖食', '偏暖并加深对比，适合烘焙和熟食', {
        temperature: 21, contrast: 14, saturation: 7, highlights: -10, blacks: -5, sharpen: 12,
      }),
      make('food-dessert', '清甜', '提亮并降低反差，适合浅色甜品', {
        exposure: 8, shadows: 14, highlights: -19, contrast: -9, temperature: 6, tint: 6, vibrance: 8,
      }),
    ],
  },
] as const;

export type PresetGroupId = (typeof PRESET_GROUPS)[number]['id'];
export const PRESETS = PRESET_GROUPS.flatMap(({ presets }) => presets);
