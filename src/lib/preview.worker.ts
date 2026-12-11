import type { Params } from '../types';
import type { ColorEdit } from './colorPresets';
import { renderPhoto } from './selectiveColor';

export type PreviewJob = { id: number; fast: boolean; params: Params; color?: ColorEdit };

type PreviewMessage =
  | { kind: 'source'; full: ImageData; draft: ImageData }
  | { kind: 'render'; job: PreviewJob };

export type PreviewFrame = Pick<PreviewJob, 'id' | 'fast'> & { result: ImageData };

let full: ImageData | undefined;
let draft: ImageData | undefined;

self.onmessage = ({ data }: MessageEvent<PreviewMessage>) => {
  if (data.kind === 'source') {
    full = data.full;
    draft = data.draft;
    return;
  }

  const { id, fast, params, color } = data.job;
  const source = fast ? draft : full;
  if (!source) return;
  const rendered = renderPhoto(source, params, color);
  // The worker keeps the source buffers for subsequent revisions.
  const result = rendered === source
    ? new ImageData(new Uint8ClampedArray(source.data), source.width, source.height)
    : rendered;
  self.postMessage({ id, fast, result } satisfies PreviewFrame, { transfer: [result.data.buffer] });
};
