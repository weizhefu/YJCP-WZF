import { DEFAULT_PARAMS, PARAM_KEYS, type Params } from '../types';
import type { ColorEdit } from './colorPresets';

export interface Edit {
  params: Params;
  preset: string;
  strength: number;
  color?: ColorEdit;
}

interface EditHistory {
  past: Edit[];
  current: Edit;
  future: Edit[];
  gesture?: symbol;
}

const HISTORY_LIMIT = 40;
export const ORIGINAL_EDIT: Edit = { params: DEFAULT_PARAMS, preset: 'original', strength: 100 };

export function createHistory(): EditHistory {
  return { past: [], current: ORIGINAL_EDIT, future: [] };
}

export function presetEdit(id: string, params: Params, strength = 100): Edit {
  const scaled = { ...DEFAULT_PARAMS };
  for (const key of PARAM_KEYS) scaled[key] = Math.round(params[key] * strength / 100);
  return { params: scaled, preset: id, strength };
}

export function addEdit(history: EditHistory, edit: Edit, gesture?: symbol): EditHistory {
  const current = history.current;
  if (current.preset === edit.preset && current.strength === edit.strength &&
    current.color?.preset.id === edit.color?.preset.id && current.color?.strength === edit.color?.strength &&
    PARAM_KEYS.every((key) => edit.params[key] === current.params[key])) {
    return history;
  }

  const past = gesture && history.gesture === gesture
    ? history.past
    : [...history.past.slice(1 - HISTORY_LIMIT), current];
  return { past, current: edit, future: [], gesture };
}

export function undoEdit(history: EditHistory): EditHistory {
  const previous = history.past[history.past.length - 1];
  if (!previous) return history;
  return { past: history.past.slice(0, -1), current: previous, future: [history.current, ...history.future] };
}

export function redoEdit(history: EditHistory): EditHistory {
  const [next, ...future] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.current], current: next, future };
}
