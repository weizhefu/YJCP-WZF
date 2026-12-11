/**
 * Heuristic scene recognition based purely on Canvas pixel statistics.
 * No network calls, no models, no placeholders: every number below is measured
 * from a downsampled grid of the actual image and drives the suggested params.
 */
import { clamp, PARAM_BOUNDS, type Params } from '../types';

export interface SceneMetrics {
  /** Mean Rec.709 luminance, 0 .. 255. */
  avgBrightness: number;
  /** Mean HSV-like saturation, 0 .. 1. */
  avgSaturation: number;
  /** Standard deviation of sampled luminance; a proxy for dynamic range. */
  contrast: number;
  skyRatio: number;
  cloudRatio: number;
  skinRatio: number;
  greenRatio: number;
  buildingRatio: number;
  darkRatio: number;
  warmRatio: number;
  /** Mean luminance delta across strong grid edges. */
  edgeStrength: number;
}

export interface SceneAnalysisResult {
  scenes: string[];
  tags: string[];
  suggestedParams: Partial<Params>;
  description: string;
  metrics: SceneMetrics;
}

interface BucketCounters {
  sky: number;
  cloud: number;
  skin: number;
  green: number;
  dark: number;
  warm: number;
  upper: number;
  mid: number;
  midBuilding: number;
  edgeSum: number;
  edgeCount: number;
  sumLuminance: number;
  sumSaturation: number;
}

function addSuggestion(target: Partial<Params>, key: keyof Params, delta: number): void {
  const [min, max] = PARAM_BOUNDS[key];
  target[key] = clamp((target[key] ?? 0) + delta, min, max);
}

/**
 * Analyze pixel content and produce scene labels plus a recommended parameter patch.
 * Sampling uses a stride grid (~14k samples) so analysis stays fast on large photos.
 */
export function analyzeScene(imageData: ImageData): SceneAnalysisResult {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;

  function emptyAnalysis(): SceneAnalysisResult {
    return {
      scenes: ['整体画面'],
      tags: ['空图像'],
      suggestedParams: {},
      description: '未找到可分析的不透明像素，可以手动调整。',
      metrics: {
        avgBrightness: 0, avgSaturation: 0, contrast: 0, skyRatio: 0, cloudRatio: 0,
        skinRatio: 0, greenRatio: 0, buildingRatio: 0, darkRatio: 0, warmRatio: 0, edgeStrength: 0,
      },
    };
  }

  const targetSamples = 14000;
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / targetSamples)));
  const gridWidth = Math.max(1, Math.floor(width / step));
  const gridHeight = Math.max(1, Math.floor(height / step));
  const sampleCount = gridWidth * gridHeight;

  const luminance = new Float32Array(sampleCount).fill(NaN);
  let visibleSamples = 0;
  const counters: BucketCounters = {
    sky: 0, cloud: 0, skin: 0, green: 0, dark: 0, warm: 0,
    upper: 0, mid: 0, midBuilding: 0, edgeSum: 0, edgeCount: 0,
    sumLuminance: 0, sumSaturation: 0,
  };

  // Pass 1: per-pixel color statistics on the sampling grid.
  for (let gy = 0; gy < gridHeight; gy += 1) {
    const py = Math.min(height - 1, gy * step);
    for (let gx = 0; gx < gridWidth; gx += 1) {
      const px = Math.min(width - 1, gx * step);
      const index = (py * width + px) * 4;
      if (!data[index + 3]) continue;
      visibleSamples += 1;
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];
      const maximum = Math.max(r, g, b);
      const minimum = Math.min(r, g, b);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const saturation = maximum === 0 ? 0 : (maximum - minimum) / maximum;
      const gridIndex = gy * gridWidth + gx;

      luminance[gridIndex] = luma;
      counters.sumLuminance += luma;
      counters.sumSaturation += saturation;

      if (luma < 70) counters.dark += 1;
      if (r > b * 1.12 && r > g * 1.05) counters.warm += 1;

      // Skin heuristic: red dominant, green above blue, moderate chroma.
      if (
        r > 95 && g > 40 && b > 20 &&
        r > g && g > b &&
        maximum - minimum > 15 && Math.abs(r - g) > 15
      ) {
        counters.skin += 1;
      }

      // Sky and clouds are measured only in the upper 55% of the frame.
      if (py < height * 0.55) {
        counters.upper += 1;
        if (b > r * 1.15 && b > g * 1.05 && b > 120) counters.sky += 1;
        if (luma > 190 && saturation < 0.14) counters.cloud += 1;
      }

      // Vegetation: green clearly dominates both other channels.
      if (g > r * 1.1 && g > b * 1.1 && g > 60) counters.green += 1;

      // Candidate architectural pixels: mid-tone, low saturation, central band.
      if (py > height * 0.18 && py < height * 0.88 && saturation < 0.30 && luma > 65 && luma < 215) {
        counters.mid += 1;
      }
    }
  }

  if (!visibleSamples) return emptyAnalysis();

  // Pass 2: edge detection on the luminance grid. Buildings have many mid-tone strong edges.
  for (let gy = 1; gy < gridHeight - 1; gy += 1) {
    for (let gx = 1; gx < gridWidth - 1; gx += 1) {
      const gridIndex = gy * gridWidth + gx;
      const delta =
        Math.abs(luminance[gridIndex] - luminance[gridIndex + 1]) +
        Math.abs(luminance[gridIndex] - luminance[gridIndex + gridWidth]);
      if (!Number.isFinite(delta) || delta <= 24) continue;

      counters.edgeSum += delta;
      counters.edgeCount += 1;

      const px = Math.min(width - 1, gx * step);
      const py = Math.min(height - 1, gy * step);
      const index = (py * width + px) * 4;
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];
      const maximum = Math.max(r, g, b);
      const minimum = Math.min(r, g, b);
      const luma = luminance[gridIndex];
      const saturation = maximum === 0 ? 0 : (maximum - minimum) / maximum;
      if (py > height * 0.18 && py < height * 0.88 && saturation < 0.30 && luma > 65 && luma < 215) {
        counters.midBuilding += 1;
      }
    }
  }

  const avgBrightness = counters.sumLuminance / visibleSamples;
  const avgSaturation = counters.sumSaturation / visibleSamples;
  let variance = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    if (Number.isFinite(luminance[i])) variance += (luminance[i] - avgBrightness) ** 2;
  }
  const contrast = Math.sqrt(variance / visibleSamples);

  const metrics: SceneMetrics = {
    avgBrightness,
    avgSaturation,
    contrast,
    skyRatio: counters.upper > 0 ? counters.sky / counters.upper : 0,
    cloudRatio: counters.upper > 0 ? counters.cloud / counters.upper : 0,
    skinRatio: counters.skin / visibleSamples,
    greenRatio: counters.green / visibleSamples,
    buildingRatio: counters.mid > 0 ? counters.midBuilding / counters.mid : 0,
    darkRatio: counters.dark / visibleSamples,
    warmRatio: counters.warm / visibleSamples,
    edgeStrength: counters.edgeCount > 0 ? counters.edgeSum / counters.edgeCount : 0,
  };

  // Scene classification with explicit, measurable thresholds.
  const scenes: string[] = [];
  if (metrics.skyRatio > 0.15 || (metrics.skyRatio > 0.08 && metrics.cloudRatio > 0.10)) {
    scenes.push('偏蓝色调');
  }
  // Strong linear textures (e.g. sparse vertical facades) need less area to be a building.
  const buildingRatioThreshold = metrics.edgeStrength > 80 ? 0.09 : 0.18;
  if (metrics.buildingRatio > buildingRatioThreshold && metrics.edgeStrength > 26) {
    scenes.push('纹理丰富');
  }
  if (metrics.skinRatio > 0.05) {
    scenes.push('存在肤色相近的颜色');
  }
  if (metrics.avgBrightness < 70) {
    scenes.push('画面偏暗');
  }
  if (metrics.greenRatio > 0.15) {
    scenes.push('绿色偏多');
  }
  if (metrics.warmRatio > 0.42 && metrics.skyRatio < 0.06 && metrics.avgBrightness < 150) {
    scenes.push('暖色偏多');
  }
  if (scenes.length === 0) {
    scenes.push('整体画面');
  }

  // Build a suggested patch: baseline correction first, then scene-specific correction.
  const suggestedParams: Partial<Params> = {};
  addSuggestion(suggestedParams, 'contrast', 4);
  addSuggestion(suggestedParams, 'saturation', 3);
  addSuggestion(suggestedParams, 'sharpen', 5);

  if (scenes.includes('偏蓝色调')) {
    addSuggestion(suggestedParams, 'saturation', 14);
    addSuggestion(suggestedParams, 'contrast', 8);
    addSuggestion(suggestedParams, 'temperature', -12);
    addSuggestion(suggestedParams, 'exposure', 4);
  }
  if (scenes.includes('纹理丰富')) {
    addSuggestion(suggestedParams, 'brightness', 8);
    addSuggestion(suggestedParams, 'sharpen', 18);
    addSuggestion(suggestedParams, 'saturation', 8);
    addSuggestion(suggestedParams, 'contrast', 6);
  }
  if (scenes.includes('存在肤色相近的颜色')) {
    addSuggestion(suggestedParams, 'temperature', -8);
    addSuggestion(suggestedParams, 'brightness', 7);
    addSuggestion(suggestedParams, 'contrast', -10);
    addSuggestion(suggestedParams, 'saturation', 2);
  }
  if (scenes.includes('画面偏暗')) {
    addSuggestion(suggestedParams, 'exposure', 14);
    addSuggestion(suggestedParams, 'brightness', 3);
    addSuggestion(suggestedParams, 'contrast', -5);
  }
  if (scenes.includes('绿色偏多')) {
    addSuggestion(suggestedParams, 'saturation', 14);
    addSuggestion(suggestedParams, 'temperature', -6);
    addSuggestion(suggestedParams, 'contrast', 6);
  }
  if (scenes.includes('暖色偏多')) {
    addSuggestion(suggestedParams, 'brightness', 10);
    addSuggestion(suggestedParams, 'exposure', 8);
    addSuggestion(suggestedParams, 'contrast', 6);
  }

  // Data-driven refinement on top of the scene rules.
  if (metrics.avgBrightness < 90) {
    addSuggestion(suggestedParams, 'exposure', 5);
  } else if (metrics.avgBrightness > 185) {
    addSuggestion(suggestedParams, 'exposure', -10);
  }
  if (metrics.contrast < 34) {
    addSuggestion(suggestedParams, 'contrast', 4);
  }
  if (metrics.avgSaturation < 0.18) {
    addSuggestion(suggestedParams, 'saturation', 4);
  }
  if (metrics.edgeStrength > 30) {
    addSuggestion(suggestedParams, 'sharpen', 4);
  }

  // Several color hints can overlap in one photo. Limit their combined effect.
  suggestedParams.saturation = clamp(suggestedParams.saturation ?? 0, -12, 20);
  suggestedParams.temperature = clamp(suggestedParams.temperature ?? 0, -14, 14);
  suggestedParams.brightness = clamp(suggestedParams.brightness ?? 0, -8, 8);
  suggestedParams.contrast = clamp(suggestedParams.contrast ?? 0, -8, 14);
  suggestedParams.sharpen = clamp(suggestedParams.sharpen ?? 0, 0, 24);

  // Enhancement strength follows how much correction the histogram needs.
  const enhancementNeed =
    clamp((90 - metrics.avgBrightness) / 2, 0, 24) +
    clamp((40 - metrics.contrast) / 2, 0, 18) +
    clamp((0.22 - metrics.avgSaturation) * 90, 0, 14);
  suggestedParams.aiEnhance = clamp(Math.round(8 + enhancementNeed / 2), 0, 40);

  const tags = [
    `平均亮度 ${Math.round(avgBrightness)}`,
    `平均饱和 ${Math.round(avgSaturation * 100)}%`,
    `动态范围 ${Math.round(contrast)}`,
    `蓝天 ${Math.round(metrics.skyRatio * 100)}%`,
    `肤色 ${Math.round(metrics.skinRatio * 100)}%`,
    `纹理 ${Math.round(metrics.buildingRatio * 100)}%`,
  ];

  const description = metrics.avgBrightness < 90
    ? '建议适度提亮，保留暗部氛围。'
    : metrics.avgBrightness > 185
      ? '建议适当降低曝光，避免亮处继续变白。'
      : '建议微调对比度、色彩和清晰度。';

  return {
    scenes,
    tags,
    suggestedParams,
    description,
    metrics,
  };
}
