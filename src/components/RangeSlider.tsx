import { Info } from 'lucide-react';
import Tooltip from './Tooltip';

interface RangeSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  minLabel: string;
  maxLabel: string;
  onChange: (value: number) => void;
  /** Texto explicativo exibido no ícone de informação "(i)" ao lado do rótulo */
  tooltip?: string;
}

export default function RangeSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  minLabel,
  maxLabel,
  onChange,
  tooltip,
}: RangeSliderProps) {
  const valueId = `${id}-value`;

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1">
          <label htmlFor={id} className="text-sm font-medium text-gray-700">
            {label}
          </label>
          {tooltip && (
            <Tooltip text={tooltip} placement="top">
              <button
                type="button"
                aria-label={tooltip}
                className="p-1 text-gray-400 hover:text-orange-600 focus-visible:ring-2 focus-visible:ring-orange-500 rounded transition-colors"
              >
                <Info className="w-4 h-4" aria-hidden="true" />
              </button>
            </Tooltip>
          )}
        </div>
        <span id={valueId} className="text-sm font-bold text-orange-600">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-describedby={valueId}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
      />
      <div className="flex justify-between text-xs text-gray-400 mt-1">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}
