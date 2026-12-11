import { renderPhoto } from './selectiveColor';
import type { ColorEdit } from './colorPresets';
import type { Params } from '../types';

self.onmessage = ({ data }: MessageEvent<{ source: ImageData; params: Params; color?: ColorEdit }>) => {
  const output = renderPhoto(data.source, data.params, data.color);
  self.postMessage(output, { transfer: [output.data.buffer] });
};
