export interface VernierSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  onChange: (value: number) => void;
  accent?: 'yellow' | 'mint';
}

const TICK_INDICES = Array.from({ length: 11 }, (_, idx) => idx);

function formatReadout(val: number, step: number, decimals?: number): string {
  const inferredDecimals =
    typeof decimals === 'number'
      ? decimals
      : step < 0.01
        ? 3
        : step < 0.1
          ? 2
          : step < 1
            ? 1
            : 0;
  return Number.isFinite(val) ? val.toFixed(inferredDecimals) : '0';
}

export function VernierSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  decimals,
  onChange,
  accent = 'yellow',
}: VernierSliderProps) {
  const safeVal = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  const span = max - min;
  const pct = span > 0 ? Math.min(100, Math.max(0, ((safeVal - min) / span) * 100)) : 0;
  const formatted = formatReadout(safeVal, step, decimals);

  return (
    <div className="vernier-row">
      <div className="vernier-row__head">
        <label htmlFor={id}>{label}</label>
        <span
          className={`vernier-readout${
            accent === 'mint' ? ' vernier-readout--mint' : ''
          }`}
        >
          {formatted}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>

      <div className="vernier-track-wrap">
        <div className="vernier-ticks" aria-hidden="true">
          {TICK_INDICES.map((idx) => {
            const isMajor = idx === 0 || idx === 5 || idx === 10;
            return (
              <span
                key={idx}
                className={`vernier-tick${isMajor ? ' vernier-tick--major' : ''}`}
              />
            );
          })}
        </div>

        <div className="vernier-track" aria-hidden="true">
          <div
            className={`vernier-fill${accent === 'mint' ? ' vernier-fill--mint' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div
          className={`vernier-thumb${accent === 'mint' ? ' vernier-thumb--mint' : ''}`}
          style={{ left: `${pct}%` }}
          aria-hidden="true"
        >
          <span className="vernier-thumb__hairline" />
        </div>

        <input
          id={id}
          type="range"
          className="vernier-input"
          min={min}
          max={max}
          step={step}
          value={safeVal}
          onChange={(e) => {
            const nextVal = Number(e.target.value);
            if (Number.isFinite(nextVal)) {
              onChange(nextVal);
            }
          }}
        />
      </div>
    </div>
  );
}
