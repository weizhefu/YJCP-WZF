/**
 * Pure front-end image engine. All processing operates on ImageData pixel arrays,
 * so the on-screen preview and the exported file use exactly the same algorithm.
 */
import { clamp, PARAM_KEYS, type Params } from '../types';

export type ExportFormat = 'jpeg' | 'png' | 'webp';

export interface ExportSettings {
  /** Keeping source resolution is available within the shared canvas budget. */
  size: 'original' | '4096' | '1080' | '720';
  format: ExportFormat;
  /** 0.1 .. 1, applies to lossy formats. */
  quality: number;
}

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
const MAX_INPUT_BYTES = 32 * 1024 * 1024;
const MAX_INPUT_PIXELS = 50_000_000;
export const MAX_EXPORT_PIXELS = 4096 * 4096;
export const MAX_ORIGINAL_EDGE = 8192;

export type DecodedImage = ImageBitmap | HTMLImageElement;
export interface ImageSize { width: number; height: number }

async function detectFormat(file: File): Promise<ExportFormat> {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if ([255, 216, 255].every((byte, i) => header[i] === byte)) return 'jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => header[i] === byte)) return 'png';
  const signature = String.fromCharCode(...header);
  if (signature.startsWith('RIFF') && signature.slice(8) === 'WEBP') return 'webp';
  throw new Error('请选择可读取的 JPG、PNG 或 WebP 图片。');
}

export function releaseImage(source: DecodedImage | null): void {
  if (source && 'close' in source) source.close();
}

export function getSourceSize(source: DecodedImage): ImageSize {
  return 'naturalWidth' in source
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

export async function decodeImageFile(file: File): Promise<{ image: DecodedImage; format: ExportFormat }> {
  if (file.size > MAX_INPUT_BYTES) throw new Error('单张图片最多 32 MB，请选一张较小的图片。');
  const format = await detectFormat(file);
  const blob = file.slice(0, file.size, `image/${format}`);
  const bitmap = typeof createImageBitmap === 'function'
    ? await createImageBitmap(blob).catch(() => null)
    : null;
  const image = bitmap ?? await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const element = new Image();
    element.onload = () => { URL.revokeObjectURL(url); resolve(element); };
    element.onerror = () => { URL.revokeObjectURL(url); reject(new Error('这张图片无法解码，请换一张。')); };
    element.src = url;
  });
  const { width, height } = getSourceSize(image);
  if (!width || !height || width * height > MAX_INPUT_PIXELS || Math.max(width, height) > 16384) {
    releaseImage(image);
    throw new Error('图片像素过大或尺寸无效，请缩小后再试。');
  }
  return { image, format };
}

function fitSize({ width, height }: ImageSize, maxSide: number, maxPixels = Infinity): ImageSize {
  const scale = Math.min(1, maxSide / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale + 1e-8)), height: Math.max(1, Math.floor(height * scale + 1e-8)) };
}

export function canExportOriginal({ width, height }: ImageSize): boolean {
  return width * height <= MAX_EXPORT_PIXELS && Math.max(width, height) <= MAX_ORIGINAL_EDGE;
}

export function getExportSize(source: ImageSize, option: ExportSettings['size']): ImageSize | null {
  if (option === 'original') return canExportOriginal(source) ? source : null;
  return fitSize(source, Number(option), MAX_EXPORT_PIXELS);
}

export function createImageDataAtSize(source: DecodedImage, size: ImageSize): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('无法读取图片像素。');
  try {
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, size.width, size.height);
    return context.getImageData(0, 0, size.width, size.height);
  } finally {
    canvas.width = 0;
  }
}

export function createWorkingImageData(source: DecodedImage, maxSide: number): ImageData {
  return createImageDataAtSize(source, fitSize(getSourceSize(source), maxSide));
}

/** Resize the display canvas if needed and paint the given ImageData. */
export function drawImageData(canvas: HTMLCanvasElement, imageData: ImageData): void {
  if (canvas.width !== imageData.width) canvas.width = imageData.width;
  if (canvas.height !== imageData.height) canvas.height = imageData.height;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.putImageData(imageData, 0, 0);
}

/** Spread luminance gently between its 1st and 99th percentiles. */
function applyAiEnhance(data: Uint8ClampedArray, strength: number): void {
  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    histogram[Math.round(luma)] += 1;
    count += 1;
  }
  if (!count) return;

  const threshold = Math.max(1, Math.ceil(count * 0.01));
  let low = 0;
  let high = 255;
  let countBelow = histogram[low];
  let countAbove = histogram[high];
  while (countBelow < threshold) countBelow += histogram[++low];
  while (countAbove < threshold) countAbove += histogram[--high];

  const range = high - low;
  const scale = clamp(230 / Math.max(range, 1), 1, 1.45);
  const blend = strength * clamp((range - 24) / 48, 0, 1);
  const midpoint = (low + high) / 2;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    const offset = ((luma - midpoint) * (scale - 1) + 3) * blend;
    for (let channel = 0; channel < 3; channel += 1) {
      data[i + channel] += offset + (data[i + channel] - luma) * 0.12 * blend;
    }
  }
}

/** 3x3 unsharp mask: kernel [0,-k,0; -k,1+4k,-k; 0,-k,0]. */
function applySharpen(data: Uint8ClampedArray, width: number, height: number, strength: number): void {
  if (width < 3 || height < 3) return;
  const source = new Uint8ClampedArray(data);
  const k = (clamp(strength, 0, 100) / 100) * 0.85;
  const rowStride = width * 4;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = (y * width + x) * 4;
      if (!source[index + 3]) continue;
      const left = index - 4;
      const right = index + 4;
      const top = index - rowStride;
      const bottom = index + rowStride;
      for (let channel = 0; channel < 3; channel += 1) {
        const center = source[index + channel];
        const delta =
          (center - source[left + channel]) * source[left + 3] +
          (center - source[right + channel]) * source[right + 3] +
          (center - source[top + channel]) * source[top + 3] +
          (center - source[bottom + channel]) * source[bottom + 3];
        data[index + channel] = center + (k / 255) * delta;
      }
    }
  }
}

/** Radial luminance falloff toward the corners. */
function applyVignette(data: Uint8ClampedArray, width: number, height: number, strength: number): void {
  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;
  const maxDistance = Math.sqrt(centerX * centerX + centerY * centerY) || 1;
  const amount = (clamp(strength, 0, 100) / 100) * 0.6;

  for (let y = 0; y < height; y += 1) {
    const ny = (y - centerY) / maxDistance;
    for (let x = 0; x < width; x += 1) {
      const nx = (x - centerX) / maxDistance;
      const distance = Math.sqrt(nx * nx + ny * ny);
      const t = clamp((distance - 0.42) / 0.58, 0, 1);
      const factor = 1 - amount * t * t;
      const index = (y * width + x) * 4;
      data[index] *= factor;
      data[index + 1] *= factor;
      data[index + 2] *= factor;
    }
  }
}

/**
 * Apply the complete parameter stack.
 * Apply brightness and contrast, then tonal ranges, color, and detail.
 */
export function processImage(source: ImageData, params: Params, aiStrength: number): ImageData {
  if (aiStrength === 0 && PARAM_KEYS.every((key) => params[key] === 0)) return source;

  const width = source.width;
  const height = source.height;
  const output = new Uint8ClampedArray(source.data);

  const exposureFactor = Math.pow(2, clamp(params.exposure, -100, 100) / 50);
  const brightnessDelta = clamp(params.brightness, -100, 100) * 1.4;
  const contrastFactor = (clamp(params.contrast, -100, 100) + 100) / 100;
  const temperatureRed = clamp(params.temperature, -100, 100) * 0.65;
  const temperatureBlue = -temperatureRed;
  const saturationFactor = (clamp(params.saturation, -100, 100) + 100) / 100;
  const tint = clamp(params.tint, -100, 100) * 0.46;
  const vibrance = clamp(params.vibrance, -100, 100) * 0.008;
  const highlights = clamp(params.highlights, -100, 100) * 0.7;
  const shadows = clamp(params.shadows, -100, 100) * 0.78;
  const whites = clamp(params.whites, -100, 100) * 0.82;
  const blacks = clamp(params.blacks, -100, 100) * 0.72;
  const hasTonalAdjustment = highlights !== 0 || shadows !== 0 || whites !== 0 || blacks !== 0;

  const hueRadians = (clamp(params.hue, -180, 180) * Math.PI) / 180;
  const rotateHue = Math.abs(params.hue) > 0.5;
  const cos = Math.cos(hueRadians);
  const sin = Math.sin(hueRadians);
  const hueMatrix = [
    0.213 + cos * 0.787 - sin * 0.213,
    0.715 - cos * 0.715 - sin * 0.715,
    0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143,
    0.715 + cos * 0.285 + sin * 0.14,
    0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787,
    0.715 - cos * 0.715 + sin * 0.715,
    0.072 + cos * 0.928 + sin * 0.072,
  ];

  for (let i = 0; i < output.length; i += 4) {
    if (!output[i + 3]) continue;
    let r = output[i] * exposureFactor + brightnessDelta;
    let g = output[i + 1] * exposureFactor + brightnessDelta;
    let b = output[i + 2] * exposureFactor + brightnessDelta;

    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    if (hasTonalAdjustment) {
      const tone = clamp((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, 0, 1);
      const shadowWeight = clamp(1 - tone / 0.52, 0, 1);
      const highlightWeight = clamp((tone - 0.48) / 0.52, 0, 1);
      const blackWeight = clamp(1 - tone / 0.32, 0, 1) ** 2;
      const whiteWeight = clamp((tone - 0.68) / 0.32, 0, 1) ** 2;
      const lift = shadows * shadowWeight * Math.min(1, tone * 9) +
        highlights * highlightWeight + blacks * blackWeight + whites * whiteWeight;
      r += lift;
      g += lift;
      b += lift;
    }

    r += temperatureRed + tint * 0.45;
    g -= tint;
    b += temperatureBlue + tint * 0.45;

    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const maxChannel = Math.max(r, g, b);
    const minChannel = Math.min(r, g, b);
    const chroma = clamp((maxChannel - minChannel) / Math.max(1, maxChannel), 0, 1);
    const saturation = saturationFactor * (1 + vibrance * (1 - chroma));
    r = gray + (r - gray) * saturation;
    g = gray + (g - gray) * saturation;
    b = gray + (b - gray) * saturation;

    if (rotateHue) {
      const nextR = hueMatrix[0] * r + hueMatrix[1] * g + hueMatrix[2] * b;
      const nextG = hueMatrix[3] * r + hueMatrix[4] * g + hueMatrix[5] * b;
      const nextB = hueMatrix[6] * r + hueMatrix[7] * g + hueMatrix[8] * b;
      r = nextR;
      g = nextG;
      b = nextB;
    }

    output[i] = r;
    output[i + 1] = g;
    output[i + 2] = b;
  }

  const ai = clamp(aiStrength, 0, 100) / 100;
  if (ai > 0) applyAiEnhance(output, ai);

  const effectiveSharpen = clamp(clamp(params.sharpen, 0, 100) + ai * 45, 0, 100);
  if (effectiveSharpen > 0.5) applySharpen(output, width, height, effectiveSharpen);

  if (params.vignette > 0.5) applyVignette(output, width, height, params.vignette);

  return new ImageData(output, width, height);
}

/** Encode a flattened JPEG or an alpha-preserving PNG/WebP. */
export async function encodeImageData(
  imageData: ImageData,
  format: ExportFormat,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const mime = `image/${format}`;
  const encode = (type: string) => new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('图片编码失败，请尝试小尺寸或其他格式。')),
      type,
      clamp(quality, 0.1, 1),
    );
  });
  try {
    drawImageData(canvas, imageData);
    if (format === 'jpeg') {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('无法生成图片。');
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    // Browsers that do not encode WebP return PNG, retaining transparency.
    return await encode(mime);
  } finally {
    canvas.width = 0;
  }
}
