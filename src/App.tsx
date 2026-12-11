/** Main UI: upload, live Canvas preview, parameter editor, presets, smart analysis, export. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  Aperture,
  ArrowDownToLine,
  Check,
  Eye,
  ImagePlus,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
  Undo2,
  Wand2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DEFAULT_PARAMS, PARAM_META, type ParamKey, type Params } from './types';
import { PRESETS } from './lib/presets';
import { analyzeScene, type SceneAnalysisResult } from './lib/sceneAnalysis';
import {
  createImageDataAtSize,
  createWorkingImageData,
  decodeImageFile,
  drawImageData,
  encodeImageData,
  getExportSize,
  getSourceSize,
  IMAGE_ACCEPT,
  processImage,
  releaseImage,
  type DecodedImage,
  type ExportSettings,
  type ImageSize,
} from './lib/imageEngine';
import { renderExport } from './lib/renderExport';
import { saveImage } from './lib/saveImage';
import { pickNativePhoto, usesNativePhotoPicker } from './lib/pickPhoto';


type EditorImage = { preview: ImageData; size: ImageSize; name: string };
type Edit = { params: Params; preset: string };

function formatLabel(format: ExportSettings['format']): string {
  return format === 'webp' ? 'WebP' : format.toUpperCase();
}

type Tab = 'color' | 'filter' | 'enhance' | 'export';

interface TabItem {
  id: Tab;
  label: string;
  icon: LucideIcon;
}

const TABS: TabItem[] = [
  { id: 'color', label: '调色', icon: SlidersHorizontal },
  { id: 'filter', label: '滤镜', icon: Sparkles },
  { id: 'enhance', label: '增强', icon: Wand2 },
  { id: 'export', label: '导出', icon: ArrowDownToLine },
];

const COLOR_KEYS: ParamKey[] = ['brightness', 'contrast', 'saturation', 'temperature', 'exposure', 'hue'];
const DETAIL_KEYS: ParamKey[] = ['sharpen', 'vignette'];

interface SliderRowProps {
  paramKey: ParamKey;
  value: number;
  onChange: (value: number) => void;
}

/** Labeled range input with live value and per-parameter reset. */
function SliderRow({ paramKey, value, onChange }: SliderRowProps) {
  const meta = PARAM_META[paramKey];
  const percentage = ((value - meta.min) / (meta.max - meta.min)) * 100;
  const sign = meta.min < 0 && value > 0 ? '+' : '';
  return (
    <div className="py-2">
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={meta.key} className="text-sm font-medium text-slate-700">{meta.label}</label>
        <div className="flex items-center gap-2">
          <span className="w-9 text-right text-xs tabular-nums text-slate-500">{sign}{value}</span>
          <button
            type="button"
            title={`重置${meta.label}`}
            aria-label={`重置${meta.label}`}
            onClick={() => onChange(DEFAULT_PARAMS[paramKey])}
            className="grid h-11 w-11 place-items-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-indigo-600"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>
      <input
        id={meta.key}
        type="range"
        min={meta.min}
        max={meta.max}
        step={meta.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="range-input h-11 w-full cursor-pointer rounded-full"
        style={{
          background: `linear-gradient(to right, #6366f1 0%, #8b5cf6 ${percentage}%, #e2e8f0 ${percentage}%, #e2e8f0 100%) center / 100% 6px no-repeat`,
        }}
      />
    </div>
  );
}

interface MetricBarProps {
  label: string;
  ratio: number;
}

function MetricBar({ label, ratio }: MetricBarProps) {
  const percentage = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-[10px] text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums">{percentage}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/80">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fullSourceRef = useRef<DecodedImage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const operationRef = useRef(false);

  const [image, setImage] = useState<EditorImage | null>(null);
  const source = image?.preview ?? null;
  const [params, setParams] = useState<Params>({ ...DEFAULT_PARAMS });
  const [analysis, setAnalysis] = useState<SceneAnalysisResult | null>(null);
  const [undoEdit, setUndoEdit] = useState<Edit | null>(null);
  const [activePreset, setActivePreset] = useState('original');
  const [tab, setTab] = useState<Tab>('color');
  const [showOriginal, setShowOriginal] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'exporting'>('idle');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [settings, setSettings] = useState<ExportSettings>({
    size: 'original',
    format: 'jpeg',
    quality: 0.92,
  });
  const busy = phase !== 'idle';
  const exporting = phase === 'exporting';
  const exportSize = image ? getExportSize(image.size, settings.size) : null;

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4500);
  }, []);

  useEffect(() => {
    return () => {
      releaseImage(fullSourceRef.current);
      fullSourceRef.current = null;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Debounced requestAnimationFrame render: preview and export share processImage().
  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    let frame = 0;
    const timer = window.setTimeout(() => {
      frame = window.requestAnimationFrame(() => {
        if (cancelled || !canvasRef.current) return;
        const rendered = showOriginal ? source : processImage(source, params, params.aiEnhance);
        drawImageData(canvasRef.current, rendered);
      });
    }, 35);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [source, params, showOriginal]);

  const loadFile = useCallback(async (file: File) => {
    if (operationRef.current) return;
    operationRef.current = true;
    setPhase('loading');
    setError('');
    let decoded: DecodedImage | null = null;
    try {
      const result = await decodeImageFile(file);
      decoded = result.image;
      const preview = createWorkingImageData(decoded, 1600);
      const suggested = analyzeScene(preview);
      const hasSuggestion = Object.keys(suggested.suggestedParams).length > 0;

      releaseImage(fullSourceRef.current);
      fullSourceRef.current = decoded;
      setImage({ preview, size: getSourceSize(decoded), name: file.name });
      decoded = null;
      setAnalysis(suggested);
      setParams({ ...DEFAULT_PARAMS, ...suggested.suggestedParams });
      setActivePreset(hasSuggestion ? 'automatic' : 'original');
      setUndoEdit(hasSuggestion ? { params: DEFAULT_PARAMS, preset: 'original' } : null);
      setShowOriginal(false);
      setSettings({ size: 'original', format: result.format, quality: 0.92 });
      setTab('color');
      notify(hasSuggestion ? '已应用自动修正，可对比原图或撤销' : '照片已打开，可手动调整');
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : '请换一张照片再试。';
      setError('无法读取照片。' + detail);
    } finally {
      releaseImage(decoded);
      operationRef.current = false;
      setPhase('idle');
    }
  }, [notify]);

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file) void loadFile(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLElement>): void => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const applyEdit = (nextParams: Params, preset: string): void => {
    setUndoEdit({ params, preset: activePreset });
    setParams(nextParams);
    setActivePreset(preset);
    setShowOriginal(false);
  };

  const runAnalysis = (): void => {
    if (!analysis || activePreset === 'automatic') return;
    applyEdit({ ...DEFAULT_PARAMS, ...analysis.suggestedParams }, 'automatic');
    notify('已应用自动修正，可撤销');
  };

  const updateParam = (key: ParamKey, value: number): void => {
    setParams((previous) => ({ ...previous, [key]: value }));
    setActivePreset('');
    setUndoEdit(null);
    setShowOriginal(false);
  };

  const applyPreset = (id: string): void => {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset || id === activePreset) return;
    applyEdit(preset.params, id);
    notify('已应用' + preset.name + '滤镜');
  };

  const resetAll = (): void => {
    if (activePreset === 'original') return;
    applyEdit(DEFAULT_PARAMS, 'original');
    notify('已恢复原图参数');
  };

  const undo = (): void => {
    if (!undoEdit) return;
    setParams(undoEdit.params);
    setActivePreset(undoEdit.preset);
    setShowOriginal(false);
    setUndoEdit(null);
    notify('已恢复上一步');
  };

  const handleExport = async (): Promise<void> => {
    const decoded = fullSourceRef.current;
    if (!image || !exportSize || !decoded || operationRef.current) return;
    operationRef.current = true;
    setPhase('exporting');
    setError('');
    try {
      // Let the busy state paint before allocating the full output canvas.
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
      const detail = cause instanceof Error ? cause.message : '请试试更小的输出尺寸。';
      setError('保存失败。' + detail);
    } finally {
      operationRef.current = false;
      setPhase('idle');
    }
  };

  const metrics = analysis?.metrics;

  return (
    <div className="editor-shell min-h-screen bg-slate-50 font-sans text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={handleFileChange}
      />

      <header className="editor-header sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-brand">
              <Aperture size={19} />
            </div>
            <div>
              <h1 className="text-[15px] font-bold leading-tight tracking-wide">一键修图</h1>
              <p className="text-xs text-slate-600">照片在设备上处理</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4">
        {!image ? (
          <section
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={'mt-6 flex flex-col items-center rounded-3xl border-2 border-dashed px-6 py-12 text-center shadow-card ' +
              (dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white')}
          >
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-indigo-50 text-indigo-600" aria-hidden="true">
              {busy ? <Loader2 size={30} className="animate-spin" /> : <UploadCloud size={30} />}
            </div>
            <h2 className="mt-5 text-lg font-bold">选择一张照片</h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
              选好照片后会自动修正。你可以对比原图，再决定是否保存。
            </p>
            <button
              type="button"
              onClick={() => void choosePhoto()}
              disabled={busy}
              className="mt-5 min-h-11 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? '正在打开照片…' : '选择照片'}
            </button>
            <p className="mt-3 text-xs text-slate-600">支持 JPG、PNG、WebP，单张最多 32 MB，也可拖入照片</p>
          </section>
        ) : (
          <>
            <section className="overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-200/70">
              <div className="relative flex min-h-[220px] items-center justify-center bg-slate-900">
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={showOriginal ? "原图预览" : "处理后的照片预览"}
                  className="photo-preview mx-auto block max-h-[52vh] w-auto max-w-full object-contain"
                />
                {showOriginal && (
                  <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-[11px] text-white">
                    正在查看原图
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3 sm:flex sm:flex-wrap">
                <button
                  type="button"
                  aria-pressed={showOriginal}
                  onClick={() => setShowOriginal((show) => !show)}
                  className={'flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-medium ' +
                    (showOriginal ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700')}
                >
                  <Eye size={15} /> 对比原图
                </button>
                <button
                  type="button"
                  onClick={() => void choosePhoto()}
                  disabled={busy}
                  className="flex min-h-11 items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs text-slate-700 disabled:opacity-60"
                >
                  <ImagePlus size={15} /> {phase === 'loading' ? '读图中…' : '换图'}
                </button>
                {undoEdit && (
                  <button
                    type="button"
                    onClick={undo}
                    title="恢复套用前的参数"
                    className="flex min-h-11 items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs text-slate-700"
                  >
                    <Undo2 size={15} /> 撤销套用
                  </button>
                )}
                {analysis && Object.keys(analysis.suggestedParams).length > 0 && (
                  <button
                    type="button"
                    onClick={runAnalysis}
                    disabled={activePreset === 'automatic'}
                    className="flex min-h-11 items-center gap-1 rounded-lg bg-indigo-50 px-3 text-xs font-medium text-indigo-700"
                  >
                    <Sparkles size={15} /> {activePreset === 'automatic' ? '已自动修正' : '一键修正'}
                  </button>
                )}
              </div>
            </section>

            {analysis && metrics && (
              <details className="mt-3 rounded-xl bg-indigo-50 px-4 text-slate-800">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">查看修正依据</summary>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analysis.scenes.map((scene) => (
                    <span
                      key={scene}
                      className="rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-1 text-[11px] font-medium text-white"
                    >
                      {scene}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{analysis.description} 场景提示依据颜色和纹理估算。</p>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
                  <MetricBar label="蓝天占比" ratio={metrics.skyRatio} />
                  <MetricBar label="肤色占比" ratio={metrics.skinRatio} />
                  <MetricBar label="建筑纹理" ratio={metrics.buildingRatio} />
                  <MetricBar label="绿植占比" ratio={metrics.greenRatio} />
                  <MetricBar label="暗部占比" ratio={metrics.darkRatio} />
                  <MetricBar label="暖色占比" ratio={metrics.warmRatio} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-indigo-100 pb-3 pt-2.5">
                  {analysis.tags.map((tag) => (
                    <span key={tag} className="rounded-md bg-white/80 px-2 py-1 text-[10px] text-slate-500">
                      {tag}
                    </span>
                  ))}
                </div>
              </details>
            )}

            <div className="no-scrollbar mt-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1">
              {TABS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-pressed={tab === item.id}
                    className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition ${
                      tab === item.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    <Icon size={14} /> {item.label}
                  </button>
                );
              })}
            </div>

            <section className="mt-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-200/70">
              {tab === 'color' && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">基础调色</h3>
                    <button type="button" onClick={resetAll} className="min-h-11 px-2 text-xs text-indigo-700">
                      全部重置
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {COLOR_KEYS.map((key) => (
                      <SliderRow key={key} paramKey={key} value={params[key]} onChange={(value) => updateParam(key, value)} />
                    ))}
                  </div>
                </div>
              )}

              {tab === 'filter' && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold">风格滤镜</h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id)}
                        aria-pressed={activePreset === preset.id}
                        className={`relative overflow-hidden rounded-xl border p-1.5 text-left transition active:scale-95 ${
                          activePreset === preset.id ? 'border-indigo-500 ring-2 ring-indigo-100' : 'border-slate-200'
                        }`}
                      >
                        <div className="h-12 rounded-lg" style={{ background: preset.gradient }} />
                        <div className="mt-1.5 flex items-center justify-between px-0.5 pb-0.5">
                          <span className="text-[11px] font-semibold text-slate-700">{preset.name}</span>
                          {activePreset === preset.id && <Check size={13} className="text-indigo-600" />}
                        </div>
                        <p className="truncate px-0.5 pb-0.5 text-[9px] text-slate-400">{preset.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'enhance' && (
                <div>
                  <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 p-3">
                    <div className="flex items-center gap-2">
                      <Wand2 size={17} className="text-indigo-600" />
                      <h3 className="text-sm font-semibold">智能增强</h3>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                      增强色彩和清晰度。可以从较低强度开始，对比原图后再调整。
                    </p>
                  </div>
                  <div className="mt-3 divide-y divide-slate-100">
                    <SliderRow
                      paramKey="aiEnhance"
                      value={params.aiEnhance}
                      onChange={(value) => updateParam('aiEnhance', value)}
                    />
                    {DETAIL_KEYS.map((key) => (
                      <SliderRow key={key} paramKey={key} value={params[key]} onChange={(value) => updateParam(key, value)} />
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {[0, 30, 60, 100].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => updateParam('aiEnhance', value)}
                        className={`rounded-lg py-2 text-[11px] font-medium transition ${
                          params.aiEnhance === value
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 active:bg-slate-200'
                        }`}
                      >
                        {value}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'export' && (
                <div>
                  <h3 className="text-sm font-semibold">导出设置</h3>
                  <p className="mt-2 text-[11px] font-medium text-slate-500">输出尺寸</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {([
                      { value: 'original', label: '最大可用尺寸' },
                      { value: '1080', label: '最长 1080' },
                      { value: '720', label: '最长 720' },
                    ] as const).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSettings((previous) => ({ ...previous, size: option.value }))}
                        aria-pressed={settings.size === option.value}
                        className={`min-h-11 rounded-lg px-1 text-[11px] font-medium transition ${
                          settings.size === option.value
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 active:bg-slate-200'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                    原图 {image.size.width} × {image.size.height} 像素。最大输出为长边 4096 像素、约 1200 万像素。
                  </p>

                  <p className="mt-4 text-[11px] font-medium text-slate-500">图片格式</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {([
                      { value: 'jpeg', label: 'JPEG' },
                      { value: 'png', label: 'PNG' },
                      { value: 'webp', label: 'WebP' },
                    ] as const).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSettings((previous) => ({ ...previous, format: option.value }))}
                        aria-pressed={settings.format === option.value}
                        className={`min-h-11 rounded-lg px-1 text-[11px] font-semibold transition ${
                          settings.format === option.value
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 active:bg-slate-200'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between">
                      <label htmlFor="export-quality" className="text-xs font-medium text-slate-600">压缩质量（PNG 不适用）</label>
                      <span className="text-[11px] tabular-nums text-slate-500">{Math.round(settings.quality * 100)}%</span>
                    </div>
                    <input
                      id="export-quality"
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.01}
                      disabled={settings.format === 'png'}
                      value={settings.quality}
                      onChange={(event) => setSettings((previous) => ({ ...previous, quality: Number(event.target.value) }))}
                      className="range-input h-11 w-full cursor-pointer rounded-full disabled:opacity-40"
                      style={{
                        background: `linear-gradient(to right, #6366f1 0%, #8b5cf6 ${settings.quality * 100}%, #e2e8f0 ${settings.quality * 100}%, #e2e8f0 100%) center / 100% 6px no-repeat`,
                      }}
                    />
                  </div>
                  <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[10px] leading-relaxed text-slate-400">
                    {settings.format === 'jpeg' ? 'JPEG 会用白色填充透明区域。' : 'PNG 和 WebP 可保留透明区域。设备无法导出 WebP 时会使用 PNG。'}
                  </p>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {exportSize && (
        <div className="editor-footer fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-700">
                {exportSize.width} × {exportSize.height} 像素 · {formatLabel(settings.format)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">另存一份，保留原图</p>
            </div>
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-brand transition active:scale-95 disabled:opacity-60"
            >
              {exporting ? <Loader2 size={17} className="animate-spin" /> : <ArrowDownToLine size={17} />}
              {exporting ? '导出中…' : '保存图片'}
            </button>
          </div>
        </div>
      )}

      {(error || toast) && (
        <div
          key={error ? 'error' : 'status'}
          role={error ? 'alert' : 'status'}
          className="editor-feedback fixed inset-x-3 z-50 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl bg-slate-900 px-3 text-sm text-white shadow-lg"
        >
          <span className="py-3">{error || toast}</span>
          {error && (
            <button type="button" onClick={() => setError('')} className="min-h-11 shrink-0 px-2 underline">
              关闭
            </button>
          )}
        </div>
      )}
    </div>
  );
}
