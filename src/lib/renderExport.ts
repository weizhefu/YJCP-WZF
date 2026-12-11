import { processImage } from './imageEngine';
import type { Params } from '../types';

export function renderExport(source: ImageData, params: Params): Promise<ImageData> {
  let worker: Worker;
  try {
    worker = new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return Promise.resolve(processImage(source, params, params.aiEnhance));
  }

  return new Promise((resolve, reject) => {
    const fail = () => {
      worker.terminate();
      reject(new Error('无法处理图片，请尝试较小的导出尺寸。'));
    };
    worker.onmessage = ({ data }: MessageEvent<ImageData>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    try {
      worker.postMessage({ source, params }, [source.data.buffer]);
    } catch {
      fail();
    }
  });
}
