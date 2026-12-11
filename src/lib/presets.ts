/** One-tap style presets. Each preset is a complete, absolute parameter set. */
import { DEFAULT_PARAMS, type Params } from '../types';

export interface Preset {
  id: string;
  name: string;
  description: string;
  gradient: string;
  params: Params;
}

function make(partial: Partial<Params>): Params {
  return { ...DEFAULT_PARAMS, ...partial };
}

export const PRESETS: Preset[] = [
  {
    id: 'original',
    name: '原图',
    description: '还原未经处理的画面',
    gradient: 'linear-gradient(135deg,#e2e8f0 0%,#94a3b8 100%)',
    params: make({}),
  },
  {
    id: 'vintage',
    name: '复古',
    description: '暖黄低饱和，带轻暗角',
    gradient: 'linear-gradient(135deg,#d6b38a 0%,#8b5e3c 100%)',
    params: make({ brightness: 4, contrast: -8, saturation: -22, temperature: 26, exposure: -4, sharpen: 6, vignette: 32 }),
  },
  {
    id: 'mono',
    name: '黑白',
    description: '高对比经典黑白',
    gradient: 'linear-gradient(135deg,#f1f5f9 0%,#334155 100%)',
    params: make({ brightness: 2, contrast: 28, saturation: -100, exposure: 2, sharpen: 22, vignette: 18 }),
  },
  {
    id: 'japan',
    name: '日系',
    description: '高亮度低对比的清新感',
    gradient: 'linear-gradient(135deg,#fde7d9 0%,#a7c7d8 100%)',
    params: make({ brightness: 18, contrast: -16, saturation: -6, temperature: 8, exposure: 12, sharpen: 4, vignette: 6 }),
  },
  {
    id: 'film',
    name: '胶片',
    description: '柔和褪色与颗粒氛围',
    gradient: 'linear-gradient(135deg,#e8c39a 0%,#63776b 100%)',
    params: make({ brightness: 6, contrast: 14, saturation: -12, temperature: 16, exposure: 2, sharpen: 14, vignette: 24 }),
  },
  {
    id: 'cool',
    name: '冷调',
    description: '偏蓝通透，适合天空',
    gradient: 'linear-gradient(135deg,#b9e2f5 0%,#3b6ea8 100%)',
    params: make({ brightness: 4, contrast: 16, saturation: 10, temperature: -30, exposure: 6, sharpen: 16, vignette: 8 }),
  },
  {
    id: 'warm',
    name: '暖调',
    description: '金色阳光氛围',
    gradient: 'linear-gradient(135deg,#ffe0a3 0%,#c1693c 100%)',
    params: make({ brightness: 6, contrast: 10, saturation: 16, temperature: 32, exposure: 6, sharpen: 12, vignette: 10 }),
  },
  {
    id: 'fresh',
    name: '清新',
    description: '明亮通透，突出绿植',
    gradient: 'linear-gradient(135deg,#d8f3c6 0%,#4fa38f 100%)',
    params: make({ brightness: 10, contrast: 12, saturation: 22, temperature: -12, exposure: 10, sharpen: 18, vignette: 4 }),
  },
  {
    id: 'cinema',
    name: '电影感',
    description: '压暗四角，强对比冷绿',
    gradient: 'linear-gradient(135deg,#6b7f7a 0%,#16232b 100%)',
    params: make({ brightness: -6, contrast: 30, saturation: -6, temperature: -10, exposure: -6, hue: -6, sharpen: 20, vignette: 38, aiEnhance: 24 }),
  },
];
