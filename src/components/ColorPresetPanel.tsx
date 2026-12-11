import { useMemo, useState } from 'react';
import { COLOR_BANDS, COLOR_GROUPS, getColorVariants, type ColorBand, type ColorEdit, type ColorGroupId, type ColorVariant } from '../lib/colorPresets';
import { drawImageData } from '../lib/imageEngine';
import { applySelectiveColor } from '../lib/selectiveColor';
import { Range } from './Range';

interface ColorPresetPanelProps {
  sample: ImageData;
  current?: ColorEdit;
  onApply: (edit: ColorEdit | undefined, gesture?: symbol) => void;
}

function signed(value: number): string {
  return value > 0 ? '+' + value : String(value);
}

function thumbnails(sample: ImageData, variants: ColorVariant[]) {
  const canvas = document.createElement('canvas');
  try {
    return variants.map((preset) => {
      drawImageData(canvas, applySelectiveColor(sample, { preset, strength: 100 }));
      return { preset, image: canvas.toDataURL('image/png') };
    });
  } finally {
    canvas.width = 0;
  }
}

export function ColorPresetPanel({ sample, current, onApply }: ColorPresetPanelProps) {
  const [groupId, setGroupId] = useState<ColorGroupId>(() =>
    COLOR_GROUPS.find((group) => group.recipes.some((recipe) => recipe.id === current?.preset.recipeId))?.id ?? 'daily');
  const [recipeId, setRecipeId] = useState(current?.preset.recipeId ?? 'red-blue');
  const group = COLOR_GROUPS.find((item) => item.id === groupId) ?? COLOR_GROUPS[0];
  const recipe = group.recipes.find((item) => item.id === recipeId) ?? group.recipes[0];
  const previews = useMemo(() => thumbnails(sample, getColorVariants(recipe)), [sample, recipe]);

  return (
    <section aria-label="分色预设" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div role="group" aria-label="分色预设分类" className="preset-strip flex gap-1 overflow-x-auto border-b border-slate-100 px-2 py-1">
        {COLOR_GROUPS.map(({ id, name }) => (
          <button
            type="button"
            key={id}
            aria-pressed={groupId === id}
            onClick={() => { setGroupId(id); setRecipeId(''); }}
            className={'min-h-11 min-w-11 shrink-0 rounded-lg px-2 text-sm font-medium ' +
              (groupId === id ? 'bg-indigo-100 text-indigo-800' : 'text-slate-700 hover:bg-slate-100')}
          >
            {name}
          </button>
        ))}
      </div>

      <div key={group.id} role="group" aria-label="色彩配方" className="preset-strip flex gap-1.5 overflow-x-auto px-2.5 pt-1.5">
        {group.recipes.map(({ id, name }) => (
          <button
            type="button"
            key={id}
            aria-pressed={recipe.id === id}
            onClick={() => setRecipeId(id)}
            className={'min-h-11 shrink-0 rounded-lg px-2.5 text-xs font-medium ' +
              (recipe.id === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100')}
          >
            {name}
          </button>
        ))}
      </div>

      <div key={recipe.id} role="group" aria-label="配方变体" className="preset-strip flex gap-2 overflow-x-auto p-2.5">
        {previews.map(({ preset, image }) => (
          <button
            type="button"
            key={preset.id}
            aria-pressed={current?.preset.id === preset.id}
            onClick={() => onApply({ preset, strength: current?.preset.id === preset.id ? current.strength : 100 })}
            className={'w-[70px] shrink-0 rounded-lg border p-1 text-xs font-medium sm:w-[88px] ' +
              (current?.preset.id === preset.id
                ? 'border-indigo-600 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-600'
                : 'border-slate-200 text-slate-700 hover:border-slate-400')}
          >
            <img src={image} alt="" className="photo-preview aspect-[4/3] w-full rounded object-cover" />
            <span className="block py-1.5">{preset.variant}</span>
          </button>
        ))}
      </div>

      {current && (
        <div className="mx-3 border-t border-slate-100 pb-2">
          <div className="flex min-h-11 items-center justify-between gap-2 text-xs text-slate-700">
            <span>{current.preset.name} · {current.preset.variant}</span>
            <button type="button" onClick={() => onApply(undefined)}
              className="min-h-11 shrink-0 px-2 font-medium text-indigo-800">重置分色</button>
          </div>
          <Range id="color-strength" label="色彩预设强度" low={0} high={100} value={current.strength}
            display={current.strength + '%'} onChange={(strength, gesture) => onApply({ ...current, strength }, gesture)} />
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-indigo-800">
              查看分色参数
            </summary>
            <table className="w-full text-left text-xs tabular-nums text-slate-700">
              <thead className="bg-slate-100">
                <tr><th scope="col" className="p-2">颜色</th><th scope="col">色相</th><th scope="col">饱和度</th><th scope="col">明度</th></tr>
              </thead>
              <tbody>
                {(Object.keys(COLOR_BANDS) as ColorBand[]).map((band) => {
                  const delta = current.preset.mix[band];
                  if (!delta) return null;
                  const { name, swatch } = COLOR_BANDS[band];
                  return (
                    <tr key={band} className="border-t border-slate-100">
                      <th scope="row" className="p-2 font-medium">
                        <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: swatch }} aria-hidden="true" />{name}
                      </th>
                      {delta.map((value, index) => <td key={index}>{signed(Math.round(value * current.strength / 100))}{index === 0 ? '°' : ''}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </details>
        </div>
      )}
    </section>
  );
}
