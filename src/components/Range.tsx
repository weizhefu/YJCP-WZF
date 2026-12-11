import { useRef } from 'react';
import { RotateCcw } from 'lucide-react';

type ValueSetter = (value: number, gesture?: symbol) => void;
type RangeProps = {
  id: string;
  label: string;
  low: number;
  high: number;
  step?: number;
  value: number;
  display: string;
  disabled?: boolean;
  onChange: ValueSetter;
  reset?: () => void;
};

export function Range({
  id, label, low, high, step = 1, value, display, disabled, onChange, reset,
}: RangeProps) {
  const gesture = useRef<symbol>();
  const endGesture = () => { gesture.current = undefined; };
  const percentage = (value - low) / (high - low) * 100;

  return (
    <div className="pt-1">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">{label}</label>
        <div className="flex items-center gap-1">
          <span className="min-w-9 text-right text-xs tabular-nums text-slate-700">{display}</span>
          {reset && (
            <button
              type="button"
              title={'重置' + label}
              aria-label={'重置' + label}
              disabled={value === 0}
              onClick={reset}
              className="grid h-11 w-11 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <RotateCcw size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={low}
        max={high}
        step={step}
        value={value}
        disabled={disabled}
        onPointerDown={() => { gesture.current = Symbol(); }}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onLostPointerCapture={endGesture}
        onKeyDown={endGesture}
        onBlur={endGesture}
        onChange={(event) => onChange(Number(event.target.value), gesture.current)}
        className="range-input h-11 w-full cursor-pointer rounded-full disabled:opacity-40"
        style={{ background: 'linear-gradient(to right, #4f46e5 ' + percentage + '%, #cbd5e1 ' +
          percentage + '%) center / 100% 5px no-repeat' }}
      />
    </div>
  );
}
