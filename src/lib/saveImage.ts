import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ExportFormat } from './imageEngine';

type NativeLocation = 'gallery' | 'document' | 'cancelled';
type SaveLocation = NativeLocation | 'download';
interface ImageExportPlugin {
  save(options: { filename: string; mime: string; data: string }): Promise<{ location: NativeLocation }>;
}

const ImageExport = registerPlugin<ImageExportPlugin>('ImageExport');

const FORMATS: Record<string, { format: ExportFormat; extension: string }> = {
  'image/jpeg': { format: 'jpeg', extension: 'jpg' },
  'image/png': { format: 'png', extension: 'png' },
  'image/webp': { format: 'webp', extension: 'webp' },
};

function readBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '');
    reader.onerror = () => reject(new Error('无法读取已导出的图片。'));
    reader.readAsDataURL(blob);
  });
}

export async function saveImage(blob: Blob, originalName: string): Promise<{ location: SaveLocation; format: ExportFormat }> {
  const info = FORMATS[blob.type];
  if (!info) throw new Error('当前设备未能生成支持的图片格式。');
  const sourceName = originalName
    .replace(/\.[^/.]+$/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_')
    .trim()
    .slice(0, 85) || 'photo';
  // Android's photo picker may expose an opaque media ID instead of the original name.
  const android = Capacitor.getPlatform() === 'android';
  const safeName = android && /^\d{8,}$/.test(sourceName) ? '照片' : sourceName;
  const filename = safeName + '_一键修图.' + info.extension;

  if (android) {
    if (blob.size > 54_000_000) throw new Error('文件超出 Android 单次保存大小，请改用 JPEG、WebP 或较小尺寸。');
    const result = await ImageExport.save({ filename, mime: blob.type, data: await readBase64(blob) });
    return { location: result.location, format: info.format };
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return { location: 'download', format: info.format };
}
