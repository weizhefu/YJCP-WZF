import { processImage } from './imageEngine';
import type { Params } from '../types';

self.onmessage = ({ data }: MessageEvent<{ source: ImageData; params: Params }>) => {
  const output = processImage(data.source, data.params, data.params.aiEnhance);
  self.postMessage(output, { transfer: [output.data.buffer] });
};
