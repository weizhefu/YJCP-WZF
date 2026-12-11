import { useEffect, useRef, type RefObject } from 'react';
import { PARAM_KEYS, type Params } from '../types';
import type { ColorEdit } from './colorPresets';
import { drawImageData } from './imageEngine';
import { renderPhoto } from './selectiveColor';
import type { PreviewFrame, PreviewJob } from './preview.worker';

const SETTLE_MS = 125;

function createRenderer(canvas: HTMLCanvasElement, full: ImageData, draft: ImageData) {
  let worker: Worker | null = null;
  let frame = 0;
  let busy = false;
  let revision = 0;
  let lastSubmitted = 0;
  let directRevision = 0;
  let desired: PreviewJob | null = null;

  function accept({ id, fast, result }: PreviewFrame) {
    busy = false;
    // A direct original preview supersedes outstanding jobs. During a drag a newer
    // draft can wait behind one job, while completed drafts still keep the view moving.
    if (desired && id > directRevision && (fast || !desired.fast)) drawImageData(canvas, result);
    queue();
  }

  function resetWorker() {
    worker?.terminate();
    worker = null;
    busy = false;
    lastSubmitted = 0;
    queue();
  }

  function queue() {
    if (frame || busy || !desired || desired.id === lastSubmitted) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const job = desired;
      if (!job || job.id === lastSubmitted) return;
      lastSubmitted = job.id;
      if (worker) {
        try {
          busy = true;
          worker.postMessage({ kind: 'render', job });
        } catch {
          resetWorker();
        }
      } else {
        const photo = renderPhoto(job.fast ? draft : full, job.params, job.color);
        drawImageData(canvas, photo);
      }
    });
  }

  try {
    worker = new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<PreviewFrame>) => accept(data);
    worker.onerror = resetWorker;
    worker.onmessageerror = resetWorker;
    const fullCopy = new ImageData(new Uint8ClampedArray(full.data), full.width, full.height);
    const draftCopy = new ImageData(new Uint8ClampedArray(draft.data), draft.width, draft.height);
    worker.postMessage({ kind: 'source', full: fullCopy, draft: draftCopy }, [fullCopy.data.buffer, draftCopy.data.buffer]);
  } catch {
    resetWorker();
  }

  return {
    update(params: Params, color: ColorEdit | undefined, fast: boolean) {
      desired = { id: ++revision, fast, params, color };
      queue();
    },
    original() {
      desired = null;
      directRevision = ++revision;
      drawImageData(canvas, full);
    },
    dispose() {
      desired = null;
      if (frame) window.cancelAnimationFrame(frame);
      worker?.terminate();
    },
  };
}

export function usePhotoPreview(
  canvas: RefObject<HTMLCanvasElement>,
  source: ImageData | undefined,
  draft: ImageData | undefined,
  params: Params,
  color: ColorEdit | undefined,
  showOriginal: boolean,
): void {
  const renderer = useRef<ReturnType<typeof createRenderer>>();

  useEffect(() => {
    if (!canvas.current || !source || !draft) return;
    const controller = createRenderer(canvas.current, source, draft);
    renderer.current = controller;
    return () => {
      controller.dispose();
      renderer.current = undefined;
    };
  }, [canvas, source, draft]);

  useEffect(() => {
    const controller = renderer.current;
    if (!controller) return;
    if (showOriginal || (!color?.strength && PARAM_KEYS.every((key) => params[key] === 0))) {
      controller.original();
      return;
    }
    controller.update(params, color, true);
    const timer = window.setTimeout(() => controller.update(params, color, false), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [source, draft, params, color, showOriginal]);
}
