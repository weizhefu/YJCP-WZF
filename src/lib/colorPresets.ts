export const COLOR_BANDS = {
  red:     { name: '红色', swatch: '#c94c52', center: 0,   radius: 22 },
  orange:  { name: '橙色', swatch: '#dc8434', center: 30,  radius: 21 },
  yellow:  { name: '黄色', swatch: '#c6a32a', center: 58,  radius: 23 },
  green:   { name: '绿色', swatch: '#488a43', center: 120, radius: 47 },
  cyan:    { name: '青色', swatch: '#279c98', center: 175, radius: 35 },
  blue:    { name: '蓝色', swatch: '#456bc0', center: 225, radius: 38 },
  purple:  { name: '紫色', swatch: '#8270b9', center: 270, radius: 32 },
  magenta: { name: '洋红', swatch: '#b7578b', center: 320, radius: 40 },
} as const;

export type ColorBand = keyof typeof COLOR_BANDS;
export type HslChange = readonly [hue: number, saturation: number, lightness: number];
export type ColorMix = Readonly<Partial<Record<ColorBand, HslChange>>>;

export interface ColorRecipe {
  id: string;
  name: string;
  mix: ColorMix;
}

export interface ColorVariant extends ColorRecipe {
  recipeId: string;
  variant: string;
}

export interface ColorEdit {
  preset: ColorVariant;
  strength: number;
}

function recipe(id: string, name: string, mix: ColorMix): ColorRecipe {
  return { id, name, mix };
}

// Each row gives hue degrees, saturation, and lightness separately for a named range.
export const COLOR_GROUPS = [
  {
    id: 'daily', name: '日常', recipes: [
      recipe('red-blue', '红蓝分明', { red: [-4, 19, -14], orange: [1, -10, 6], blue: [-7, 15, 17] }),
      recipe('daylight', '日光提彩', { red: [0, 8, 2], green: [-4, 13, 7], blue: [-3, 9, 4] }),
      recipe('warm-room', '室内去黄', { orange: [-4, -10, 6], yellow: [3, -22, 2], blue: [-2, 7, 5] }),
      recipe('quiet-day', '日常低彩', { red: [2, -11, 4], green: [2, -17, 3], magenta: [-2, -13, 2] }),
      recipe('sunny-day', '暖意日常', { red: [4, 8, 3], orange: [1, 14, 7], yellow: [-6, 5, 5], blue: [-4, -5, 3] }),
      recipe('airy-day', '清爽日常', { orange: [-1, -8, 6], green: [-3, 6, 11], cyan: [-3, 12, 10], blue: [-6, 7, 13] }),
      recipe('soft-accent', '轻柔对色', { red: [-3, -16, 10], orange: [-3, -9, 9], cyan: [4, -6, 6], purple: [3, -9, 7] }),
      recipe('neutral-vivid', '自然浓彩', { red: [1, 14, -3], yellow: [3, 11, 4], green: [-2, 16, -5], blue: [3, 15, -4] }),
    ],
  },
  {
    id: 'portrait', name: '人像', recipes: [
      recipe('skin-air', '肤色通透', { red: [2, -12, 6], orange: [-1, -5, 13], yellow: [1, -5, 4] }),
      recipe('skin-warm', '暖肤冷景', { orange: [-4, 12, 9], yellow: [-6, 4, 3], cyan: [1, 11, -8], blue: [-5, 7, -5] }),
      recipe('skin-olive', '橄榄背景', { orange: [0, -5, 9], yellow: [4, -12, 0], green: [-18, -12, -6] }),
      recipe('skin-coast', '海边人像', { red: [3, -4, 7], orange: [-3, 6, 10], cyan: [-10, 11, 7], blue: [-8, 8, 13] }),
      recipe('skin-night', '室内人像', { red: [5, -4, 4], orange: [-4, -10, 9], yellow: [0, -25, -1], purple: [2, -5, 5] }),
      recipe('skin-sunset', '夕阳人像', { orange: [-6, 10, 8], yellow: [-11, 7, -4], red: [5, 9, -3], blue: [-2, -11, 2] }),
      recipe('skin-outdoor', '户外人像', { orange: [-1, 4, 8], green: [-7, -10, 1], blue: [1, 6, -7] }),
      recipe('skin-rose', '玫瑰人像', { red: [-4, -7, 9], orange: [-3, -4, 7], magenta: [5, 12, 6], purple: [2, -7, 6] }),
    ],
  },
  {
    id: 'landscape', name: '风景', recipes: [
      recipe('sky-clear', '晴空蓝', { blue: [3, 21, -8], cyan: [-4, 13, 5], green: [-5, 5, 1] }),
      recipe('water-teal', '青绿海水', { cyan: [-13, 22, 14], blue: [-15, 13, 5], yellow: [-3, -8, 13] }),
      recipe('pine', '深林', { green: [9, 25, -14], yellow: [7, -11, 3], cyan: [-3, -13, -4] }),
      recipe('field', '草地与蓝天', { green: [-13, 21, 7], yellow: [5, 11, -2], blue: [-4, 10, 4] }),
      recipe('autumn', '秋叶', { red: [4, 17, -4], orange: [-4, 23, 3], yellow: [-16, 14, -3], green: [-16, -16, -4] }),
      recipe('ice', '雪景冷光', { cyan: [5, 7, 14], blue: [-7, -12, 17], purple: [-1, -13, 9] }),
      recipe('lake', '湖面倒影', { green: [3, -1, -8], cyan: [6, 24, 2], blue: [-9, 15, -4], orange: [1, -10, 5] }),
      recipe('haze', '山间薄雾', { green: [1, -16, 12], cyan: [6, -14, 14], blue: [-7, -19, 15], purple: [-8, -10, 12] }),
    ],
  },
  {
    id: 'film', name: '胶片', recipes: [
      recipe('gold-film', '暖金胶片', { orange: [-4, 13, 5], yellow: [-14, 9, 1], green: [-16, -18, -3], blue: [-1, -12, 9] }),
      recipe('blue-film', '蓝灰胶片', { orange: [2, -10, 2], green: [6, -13, 7], cyan: [11, -4, 7], blue: [-6, -19, 14] }),
      recipe('sage-film', '浅绿色胶片', { orange: [-2, -6, 5], green: [-9, -9, 11], yellow: [12, -18, 5], blue: [-7, -12, 8] }),
      recipe('brown-film', '复古棕', { red: [7, -5, -6], orange: [3, 3, -9], yellow: [-20, -14, -7], green: [-23, -28, -5] }),
      recipe('teal-film', '橙青胶片', { orange: [-4, 15, 1], cyan: [-5, 10, -7], blue: [-17, 9, -4] }),
      recipe('quiet-film', '低彩胶片', { red: [3, -20, 6], yellow: [-8, -22, 12], green: [0, -26, 5], blue: [-3, -19, 8] }),
      recipe('dusk-film', '暮色胶片', { red: [4, 12, -10], orange: [0, 10, -5], blue: [4, -5, 8], purple: [9, 7, -5] }),
      recipe('fresh-film', '清亮胶片', { orange: [-3, -3, 9], yellow: [7, -14, 8], green: [4, 9, 10], cyan: [3, 6, 12] }),
    ],
  },
  {
    id: 'cinema', name: '电影', recipes: [
      recipe('cinema-teal', '青橙', { orange: [-6, 21, 5], cyan: [-7, 16, -12], blue: [-19, 13, -9] }),
      recipe('cinema-neon', '霓虹蓝紫', { cyan: [9, 20, -4], blue: [17, 19, -6], magenta: [-4, 23, 3] }),
      recipe('cinema-blue', '暮蓝', { orange: [2, 7, -5], cyan: [15, 9, -11], blue: [-7, 16, -17], purple: [4, -7, -6] }),
      recipe('cinema-green', '暗绿', { yellow: [8, -17, -1], green: [13, 22, -15], cyan: [-18, 8, -9], blue: [-11, -11, -2] }),
      recipe('cinema-heat', '暖黄灯光', { red: [9, -9, -12], orange: [2, 15, 4], yellow: [-18, 16, -3], blue: [-18, 7, -12] }),
      recipe('cinema-night', '午夜蓝', { orange: [1, 2, -4], cyan: [20, 11, -14], blue: [0, 22, -21], purple: [-14, 6, -6] }),
      recipe('cinema-pink', '紫红夜景', { red: [-13, 15, -6], blue: [16, 9, -9], purple: [14, 22, -4], magenta: [-3, 14, -3] }),
      recipe('cinema-gray', '冷灰城市', { orange: [-3, -18, 3], yellow: [-8, -27, -2], cyan: [6, -3, -6], blue: [-6, -6, -9] }),
    ],
  },
  {
    id: 'food', name: '美食', recipes: [
      recipe('food-red', '莓果与奶油', { red: [-4, 20, -3], orange: [0, -5, 10], magenta: [-7, 15, 4] }),
      recipe('food-leaf', '清鲜蔬菜', { yellow: [9, 11, 4], green: [8, 21, 7], orange: [-3, 3, 9] }),
      recipe('food-bread', '烘焙暖色', { red: [5, 7, -5], orange: [-4, 18, 4], yellow: [-13, 15, 3] }),
      recipe('food-milk', '浅色甜品', { red: [-6, -5, 12], orange: [2, -12, 13], yellow: [-4, -11, 10], magenta: [7, -3, 9] }),
      recipe('food-coffee', '焦糖咖啡', { red: [12, 1, -12], orange: [-5, 16, -13], yellow: [-14, -7, -6] }),
      recipe('food-cold', '清透冷饮', { yellow: [12, -6, 6], green: [4, 11, 8], cyan: [5, 15, 13], blue: [-10, 7, 11] }),
      recipe('food-market', '鲜亮餐桌', { red: [3, 19, 3], orange: [-2, 12, 4], green: [1, 18, 5], blue: [-3, -6, 5] }),
      recipe('food-peach', '蜜桃色', { red: [13, 9, 8], orange: [-9, 16, 11], yellow: [-12, -8, 9], magenta: [13, -4, 7] }),
    ],
  },
  {
    id: 'street', name: '街拍', recipes: [
      recipe('street-blue', '街头蓝橙', { orange: [-4, 18, 4], yellow: [-10, 8, 1], cyan: [3, 9, -7], blue: [-11, 15, -10] }),
      recipe('street-stone', '石墙建筑', { orange: [-7, -13, 6], yellow: [-8, -18, 5], blue: [-9, 12, -8] }),
      recipe('street-rain', '雨后街头', { red: [2, 8, -3], cyan: [5, 16, -3], blue: [-7, 11, -4], magenta: [-3, 9, 0] }),
      recipe('street-sun', '阳光街道', { red: [4, 16, -7], yellow: [-10, 16, -4], blue: [2, 13, -7] }),
      recipe('street-sign', '傍晚店招', { red: [-3, 18, -2], orange: [2, 22, 9], blue: [2, -13, -7], purple: [-6, -6, -1] }),
      recipe('street-shade', '绿荫街角', { orange: [-1, 5, 6], yellow: [9, -12, 3], green: [-9, -8, 8], cyan: [-8, 9, -5] }),
      recipe('street-wall', '蓝墙', { orange: [0, 9, 4], cyan: [14, 13, 3], blue: [-2, 22, 5] }),
      recipe('street-red', '深红招牌', { red: [-7, 26, -15], orange: [2, -5, 2], blue: [-4, -14, 5], magenta: [16, 3, -6] }),
    ],
  },
] as const;

const VARIANTS = [
  { id: 'balanced', name: '均衡' },
  { id: 'warm', name: '偏暖' },
  { id: 'cool', name: '偏冷' },
  { id: 'soft', name: '柔和' },
  { id: 'vivid', name: '鲜明' },
  { id: 'pastel', name: '浅彩' },
] as const;

type VariantId = (typeof VARIANTS)[number]['id'];
type ColorGroupId = (typeof COLOR_GROUPS)[number]['id'];
export type { ColorGroupId };

function vary([hue, saturation, lightness]: HslChange, variant: VariantId, band: ColorBand): HslChange {
  const warm = band === 'red' || band === 'orange' || band === 'yellow' || band === 'magenta';
  switch (variant) {
    case 'balanced':
      return [hue, saturation, lightness];
    case 'warm':
      return warm ? [hue * 1.14, saturation * 1.22 + 4, lightness * 1.12 + 2]
        : [hue * 0.76, saturation * 0.7 - 4, lightness * 0.75];
    case 'cool':
      return warm ? [hue * 0.72, saturation * 0.7 - 4, lightness * 0.78]
        : [hue * 1.12, saturation * 1.22 + 5, lightness * 1.13 + 3];
    case 'soft':
      return [hue * 0.78, saturation * 0.46 - (warm ? 7 : 10), lightness * 0.72 + 3];
    case 'vivid':
      return [hue * 1.10, saturation * 1.2 + (warm ? 7 : 9), lightness * 0.98 - 2];
    case 'pastel':
      return [hue * 0.74, saturation * 0.52 - (warm ? 6 : 8), lightness * 0.53 + (warm ? 9 : 13)];
  }
}

export function getColorVariants(base: ColorRecipe): ColorVariant[] {
  return VARIANTS.map(({ id, name }) => {
    const mix: Partial<Record<ColorBand, HslChange>> = {};
    for (const band of Object.keys(base.mix) as ColorBand[]) {
      const adjust = base.mix[band]!;
      const [h, s, l] = vary(adjust, id, band);
      mix[band] = [Math.round(h), Math.round(s), Math.round(l)];
    }
    return { id: base.id + '-' + id, recipeId: base.id, name: base.name, variant: name, mix };
  });
}
