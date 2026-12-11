import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  Aperture,
  ArrowDownToLine,
  Eye,
  ImagePlus,
  Loader2,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { DEFAULT_PARAMS, PARAM_KEYS, PARAM_META, type ParamKey } from './types';
import { PRESET_GROUPS, PRESETS, type Preset, type PresetGroupId } from './lib/presets';
import { addEdit, createHistory, ORIGINAL_EDIT, presetEdit, redoEdit, undoEdit } from './lib/editorHistory';
import { analyzeScene } from './lib/sceneAnalysis';
import {
  canExportOriginal,
  createImageDataAtSize,
  createWorkingImageData,
  decodeImageFile,
  drawImageData,
  encodeImageData,
  getExportSize,
  getSourceSize,
  IMAGE_ACCEPT,
  MAX_EXPORT_PIXELS,
  MAX_ORIGINAL_EDGE,
  processImage,
  releaseImage,
  type DecodedImage,
  type ExportFormat,
  type ExportSettings,
  type ImageSize,
} from './lib/imageEngine';
import { renderExport } from './lib/renderExport';
import { saveImage } from './lib/saveImage';
import { pickNativePhoto, usesNativePhotoPicker } from './lib/pickPhoto';

type Tab = 'presets' | 'adjust' | 'export';
type PreviewPreset = Preset & { thumbnail: string };
type EditorImage = {
  preview: ImageData;
  presetSample: ImageData;
  automaticPreset: Preset;
  size: ImageSize;
  name: string;
  format: ExportFormat;
};

const TABS = [
  { id: 'presets', label: '预设', Icon: Sparkles },
  { id: 'adjust', label: '调整', Icon: SlidersHorizontal },
  { id: 'export', label: '导出', Icon: ArrowDownToLine },
] as const;
const ADJUSTMENTS = [
  { id: 'light', label: '光线' },
  { id: 'color', label: '色彩' },
  { id: 'detail', label: '细节' },
] as const;
const SIZES = [
  { value: '4096', label: '高清 4K' },
  { value: 'original', label: '原始分辨率' },
  { value: '1080', label: '长边 1080' },
  { value: '720', label: '长边 720' },
] as const;
const FORMATS = ['jpeg', 'png', 'webp'] as const;
const DEFAULT_QUALITY = 0.96;

const neutralPreset: Preset = { id: 'original', name: '原片', description: '恢复开始时的画面', params: DEFAULT_PARAMS };

function formatLabel(format: ExportFormat): string {
  return format === 'webp' ? 'WebP' : format.toUpperCase();
}

function exportDefaults(format: ExportFormat): ExportSettings {
  return { size: '4096', format, quality: DEFAULT_QUALITY };
}

function createPresetPreviews(sample: ImageData, presets: readonly Preset[]): PreviewPreset[] {
  const canvas = document.createElement('canvas');
  try {
    return presets.map((preset) => {
      const { params } = preset;
      drawImageData(canvas, processImage(sample, params, params.aiEnhance));
      return { ...preset, thumbnail: canvas.toDataURL('image/png') };
    });
  } finally {
    canvas.width = 0;
  }
}

type ValueSetter = (value: number, gesture?: symbol) => void;
type RangeProps = {
  id: string;
  label: string;
  low: number;
  high: number;
  step?: number;
  value: number;
  display: string;
  disabled?: boolean;
  onChange: ValueSetter;
  reset?: () => void;
};

function Range({
  id, label, low, high, step = 1, value, display, disabled, onChange, reset,
}: RangeProps) {
  const gesture = useRef<symbol>();
  const endGesture = () => { gesture.current = undefined; };
  const percentage = (value - low) / (high - low) * 100;

  return (
    <div className="pt-1">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
        <div className="flex items-center gap-1">
          <span className="min-w-9 text-right text-xs tabular-nums text-slate-700">{display}</span>
          {reset && (
            <button
              type="button"
              title={'重置' + label}
              aria-label={'重置' + label}
              disabled={value === 0}
              onClick={reset}
              className="grid h-11 w-11 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <RotateCcw size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={low}
        max={high}
        step={step}
        value={value}
        disabled={disabled}
        onPointerDown={() => { gesture.current = Symbol(); }}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onLostPointerCapture={endGesture}
        onKeyDown={endGesture}
        onBlur={endGesture}
        onChange={(event) => onChange(Number(event.target.value), gesture.current)}
        className="range-input h-11 w-full cursor-pointer rounded-full disabled:opacity-40"
        style={{ background: 'linear-gradient(to right, #4f46e5 ' + percentage + '%, #cbd5e1 ' +
          percentage + '%) center / 100% 5px no-repeat' }}
      />
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fullSourceRef = useRef<DecodedImage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const operationRef = useRef(false);

  const [image, setImage] = useState<EditorImage | null>(null);
  const [history, setHistory] = useState(createHistory);
  const [tab, setTab] = useState<Tab>('presets');
  const [presetGroup, setPresetGroup] = useState<PresetGroupId>('daily');
  const [showOriginal, setShowOriginal] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'exporting'>('idle');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [settings, setSettings] = useState(() => exportDefaults('jpeg'));

  const { current: { params, preset: activePreset, strength } } = history;
  const styledPreset = activePreset === 'automatic'
    ? image?.automaticPreset
    : PRESETS.find((preset) => preset.id === activePreset);
  const category = PRESET_GROUPS.find(({ id }) => id === presetGroup) ?? PRESET_GROUPS[0];
  const presetPreviews = useMemo(() => {
    if (!image) return [];
    const base = category.id === 'daily' ? [neutralPreset, image.automaticPreset] : [neutralPreset];
    return createPresetPreviews(image.presetSample, [...base, ...category.presets]);
  }, [category, image]);
  const busy = phase !== 'idle';
  const exporting = phase === 'exporting';
  const source = image?.preview;
  const exportSize = image ? getExportSize(image.size, settings.size) : null;
  const originalAvailable = image ? canExportOriginal(image.size) : false;

  function notify(message: string) {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4200);
  }

  useEffect(() => () => {
    releaseImage(fullSourceRef.current);
    fullSourceRef.current = null;
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    if (!source) return;
    const frame = window.requestAnimationFrame(() => {
      if (canvasRef.current) {
        const visible = showOriginal ? source : processImage(source, params, params.aiEnhance);
        drawImageData(canvasRef.current, visible);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [source, params, showOriginal]);

  const loadFile = async (file: File): Promise<void> => {
    if (operationRef.current) return;
    operationRef.current = true;
    setPhase('loading');
    setError('');
    setToast('');
    let decoded: DecodedImage | null = null;
    try {
      const result = await decodeImageFile(file);
      decoded = result.image;
      const preview = createWorkingImageData(decoded, 1600);
      const next: EditorImage = {
        preview,
        presetSample: createWorkingImageData(decoded, 112),
        automaticPreset: {
          id: 'automatic',
          name: '自动',
          description: '按当前照片调整光线和色彩',
          params: { ...DEFAULT_PARAMS, ...analyzeScene(preview).suggestedParams },
        },
        size: getSourceSize(decoded),
        name: file.name,
        format: result.format,
      };

      releaseImage(fullSourceRef.current);
      fullSourceRef.current = decoded;
      decoded = null;
      setImage(next);
      setHistory(createHistory());
      setTab('presets');
      setPresetGroup('daily');
      setShowOriginal(false);
      setSettings(exportDefaults(next.format));
    } catch (cause) {
      setError('无法读取照片。' + (cause instanceof Error ? cause.message : '请换一张照片再试。'));
    } finally {
      releaseImage(decoded);
      operationRef.current = false;
      setPhase('idle');
    }
  };

  const choosePhoto = async (): Promise<void> => {
    if (operationRef.current) return;
    if (!usesNativePhotoPicker) {
      fileInputRef.current?.click();
      return;
    }

    operationRef.current = true;
    setPhase('loading');
    setError('');
    let file: File | null = null;
    try {
      file = await pickNativePhoto();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法打开所选照片，请重试。');
    } finally {
      operationRef.current = false;
      setPhase('idle');
    }
    if (file) await loadFile(file);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void loadFile(file);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const applyPreset = (preset: Preset, value = 100, gesture?: symbol) => {
    setHistory((previous) => addEdit(previous,
      preset.id === 'original' ? ORIGINAL_EDIT : presetEdit(preset.id, preset.params, value),
      gesture));
    setShowOriginal(false);
  };

  const updateParam = (key: ParamKey, value: number, gesture?: symbol) => {
    setHistory((previous) => {
      if (previous.current.params[key] === value) return previous;
      return addEdit(previous, {
        params: { ...previous.current.params, [key]: value },
        preset: 'custom',
        strength: 100,
      }, gesture);
    });
    setShowOriginal(false);
  };

  const moveHistory = (action: typeof undoEdit) => {
    setHistory(action);
    setShowOriginal(false);
  };

  const handleExport = async (): Promise<void> => {
    const decoded = fullSourceRef.current;
    if (!image || !exportSize || !decoded || showOriginal || operationRef.current) return;
    operationRef.current = true;
    setPhase('exporting');
    setError('');
    try {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.setTimeout(resolve, 0)));
      const base = createImageDataAtSize(decoded, exportSize);
      const processed = await renderExport(base, params);
      const blob = await encodeImageData(processed, settings.format, settings.quality);
      const result = await saveImage(blob, image.name);
      const messages = {
        gallery: '已保存到相册「一键修图」',
        document: '已保存到所选文件夹',
        download: '已发起下载，请查看浏览器下载记录',
        cancelled: '已取消保存',
      };
      const fallback = result.location !== 'cancelled' && result.format !== settings.format
        ? '，已改用 ' + formatLabel(result.format)
        : '';
      notify(messages[result.location] + fallback);
    } catch (cause) {
      setError('保存失败。' + (cause instanceof Error ? cause.message : '请试试更小的输出尺寸。'));
    } finally {
      operationRef.current = false;
      setPhase('idle');
    }
  };

  return (
    <div className="editor-shell min-h-screen bg-slate-50 font-sans text-slate-900">
      <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={onFileChange} />
      <header className="editor-header sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-1.5">
          <div className="flex min-h-11 items-center gap-2.5">
            <Aperture className="text-indigo-700" size={21} aria-hidden="true" />
            <h1 className="text-base font-semibold">一键修图</h1>
          </div>
          {image && (
            <button type="button" disabled={busy} onClick={() => void choosePhoto()}
              className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50">
              <ImagePlus size={17} aria-hidden="true" /> {phase === 'loading' ? '读图中…' : '换图'}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-3">
        {!image ? (
          <section
            onDragOver={(event) => { event.preventDefault(); if (!busy) setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={'mt-7 rounded-2xl border-2 border-dashed px-6 py-12 text-center ' +
              (dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white')}
          >
            <ImagePlus className="mx-auto text-indigo-700" size={28} aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold">选择一张照片</h2>
            <p className="mt-2 text-sm text-slate-600">选好照片后，点预设即可查看效果。</p>
            <button type="button" disabled={busy} onClick={() => void choosePhoto()}
              className="mt-5 min-h-11 rounded-xl bg-indigo-700 px-6 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? '正在打开照片…' : '选择照片'}
            </button>
            <p className="mt-3 text-xs text-slate-600">支持 JPG、PNG、WebP，单张最多 32 MB。</p>
          </section>
        ) : (
          <fieldset disabled={busy} className="min-w-0 space-y-2.5">
            <div className={tab === 'adjust' ? 'editor-sticky space-y-2.5 pb-1' : 'space-y-2.5'}>
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex min-h-28 items-center justify-center bg-zinc-900">
                  <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label={showOriginal ? '原片预览' : '照片效果预览'}
                    className="photo-preview editor-canvas block"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 px-2 py-1 text-slate-700">
                  <button type="button" aria-pressed={showOriginal} onClick={() => setShowOriginal((value) => !value)}
                    className={'flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ' +
                      (showOriginal ? 'bg-indigo-100 text-indigo-800' : 'hover:bg-slate-100')}>
                    <Eye size={16} aria-hidden="true" /> 对比原片
                  </button>
                  <button type="button" disabled={!history.past.length} onClick={() => moveHistory(undoEdit)}
                    className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs hover:bg-slate-100 disabled:opacity-40">
                    <Undo2 size={16} aria-hidden="true" /> 撤销
                  </button>
                  <button type="button" disabled={!history.future.length} onClick={() => moveHistory(redoEdit)}
                    className="flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs hover:bg-slate-100 disabled:opacity-40">
                    <Redo2 size={16} aria-hidden="true" /> 重做
                  </button>
                </div>
              </section>

              <nav aria-label="照片编辑工具" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/80 p-1">
                {TABS.map(({ id, label, Icon }) => (
                  <button type="button" key={id} onClick={() => setTab(id)} aria-pressed={tab === id}
                    className={'flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg text-sm font-medium ' +
                      (tab === id ? 'bg-white text-indigo-800 shadow-sm' : 'text-slate-700')}>
                    <Icon size={16} aria-hidden="true" /> {label}
                  </button>
                ))}
              </nav>
            </div>

            {tab === 'presets' && (
              <section aria-label="照片预设" className="rounded-xl border border-slate-200 bg-white">
                <div role="group" aria-label="预设分类"
                  className="preset-strip flex gap-1 overflow-x-auto border-b border-slate-100 px-2.5 py-1">
                  {PRESET_GROUPS.map((group) => (
                    <button
                      type="button"
                      key={group.id}
                      aria-pressed={category.id === group.id}
                      onClick={() => setPresetGroup(group.id)}
                      className={'min-h-11 min-w-11 shrink-0 rounded-lg px-2 text-sm font-medium ' +
                        (category.id === group.id ? 'bg-indigo-100 text-indigo-800' : 'text-slate-700 hover:bg-slate-100')}
                    >
                      {group.name}
                    </button>
                  ))}
                </div>
                <div key={category.id} role="group" aria-label={category.name + '预设'}
                  className="preset-strip flex gap-2 overflow-x-auto p-2.5">
                  {presetPreviews.map((preset) => (
                    <button
                      type="button"
                      key={preset.id}
                      data-preset={preset.id}
                      title={preset.description}
                      onClick={() => applyPreset(preset, preset.id === activePreset ? strength : 100)}
                      aria-pressed={activePreset === preset.id}
                      className={'w-[70px] flex-none rounded-lg border p-1 text-center text-xs font-medium sm:w-[92px] ' +
                        (activePreset === preset.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-600'
                          : 'border-slate-200 text-slate-700 hover:border-slate-400')}
                    >
                      <img src={preset.thumbnail} alt="" className="photo-preview aspect-[4/3] w-full rounded object-cover" />
                      <span className="block py-1.5">{preset.name}</span>
                    </button>
                  ))}
                </div>
                {styledPreset && (
                  <div className="mx-3 border-t border-slate-100 pt-2">
                    <p className="text-xs text-slate-600">
                      <span className="font-medium text-slate-800">{styledPreset.name}</span>
                      {' · ' + styledPreset.description}
                    </p>
                    <Range id="preset-strength" label="预设强度" low={0} high={100} value={strength}
                      display={strength + '%'} onChange={(value, gesture) => applyPreset(styledPreset, value, gesture)} />
                  </div>
                )}
                {activePreset === 'custom' && <p className="px-3 pb-3 text-xs text-slate-600">当前为手动调整。</p>}
              </section>
            )}

            {tab === 'adjust' && (
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">调整参数</h2>
                  <button type="button" onClick={() => applyPreset(neutralPreset)}
                    className="min-h-11 px-2 text-xs font-medium text-indigo-800">恢复原片</button>
                </div>
                {ADJUSTMENTS.map((group) => (
                  <div key={group.id} className="mt-3 border-t border-slate-200 pt-3">
                    <h3 className="text-sm font-semibold text-slate-800">{group.label}</h3>
                    <div className="grid gap-x-6 sm:grid-cols-2">
                      {PARAM_KEYS.filter((key) => PARAM_META[key].group === group.id).map((key) => {
                        const meta = PARAM_META[key];
                        const value = params[key];
                        return <Range key={key} id={key} label={meta.label} low={meta.min} high={meta.max}
                          value={value} display={meta.min < 0 && value > 0 ? '+' + value : String(value)}
                          onChange={(next, gesture) => updateParam(key, next, gesture)}
                          reset={() => updateParam(key, 0)} />;
                      })}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {tab === 'export' && (
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">导出设置</h2>
                  <button type="button" className="min-h-11 px-1 text-xs font-medium text-indigo-800"
                    onClick={() => setSettings(exportDefaults(image.format))}>恢复导出设置</button>
                </div>
                <h3 className="mt-2 text-xs font-semibold text-slate-700">输出尺寸</h3>
                <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SIZES.map(({ value, label }) => (
                    <button type="button" key={value} disabled={value === 'original' && !originalAvailable}
                      aria-pressed={settings.size === value}
                      className="export-option min-h-11 rounded-lg px-2 text-xs font-medium"
                      onClick={() => setSettings((previous) => ({ ...previous, size: value }))}>{label}</button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  原片 {image.size.width} × {image.size.height} 像素。
                  {originalAvailable
                    ? ' 高清 4K 的长边最高 4096 像素，小图按原尺寸保存。'
                    : ' 原片超过 ' + Math.round(MAX_EXPORT_PIXELS / 10000) +
                      ' 万像素或长边 ' + MAX_ORIGINAL_EDGE + ' 像素的导出上限，可选高清 4K。'}
                </p>

                <h3 className="mt-4 text-xs font-semibold text-slate-700">图片格式</h3>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {FORMATS.map((format) => (
                    <button type="button" key={format} aria-pressed={settings.format === format}
                      className="export-option min-h-11 rounded-lg px-2 text-xs font-medium"
                      onClick={() => setSettings((previous) => ({ ...previous, format }))}>{formatLabel(format)}</button>
                  ))}
                </div>
                <Range id="export-quality" label="压缩质量" low={0.1} high={1} step={0.01}
                  value={settings.quality} display={settings.format === 'png' ? '无损' : Math.round(settings.quality * 100) + '%'}
                  disabled={settings.format === 'png'}
                  onChange={(quality) => setSettings((previous) => ({ ...previous, quality }))} />
                <p className="text-xs leading-relaxed text-slate-600">
                  {settings.format === 'jpeg'
                    ? 'JPEG 会用白色填充透明区域。'
                    : '透明区域会保留。设备无法导出 WebP 时会改用 PNG。'}
                </p>
              </section>
            )}
          </fieldset>
        )}
      </main>

      {exportSize && (
        <div className="editor-footer fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 pt-2">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
            <div className="min-w-0 text-xs">
              <p className="font-semibold tabular-nums">{exportSize.width} × {exportSize.height} 像素 · {formatLabel(settings.format)}</p>
              <p className="mt-0.5 text-slate-600">{showOriginal ? '返回修图预览后保存' : '另存一份'}</p>
            </div>
            <button type="button" disabled={busy || showOriginal} onClick={() => void handleExport()}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 text-sm font-semibold text-white disabled:opacity-50">
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <ArrowDownToLine size={16} />}
              {exporting ? '保存中…' : '保存图片'}
            </button>
          </div>
        </div>
      )}

      {(error || toast) && (
        <div key={error ? 'error' : 'status'} role={error ? 'alert' : 'status'}
          className="editor-feedback fixed inset-x-3 z-50 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl bg-slate-900 px-3 text-sm text-white shadow-lg">
          <span className="py-3">{error || toast}</span>
          {error && <button type="button" onClick={() => setError('')} className="min-h-11 shrink-0 px-2 underline">关闭</button>}
        </div>
      )}
    </div>
  );
}
