"use client";

import { GAP_PRESETS, clampGapSeconds, formatGap } from "@/lib/gap";
import { inputCls, labelCls } from "@/components/ui";

/**
 * Gap picker in seconds: preset chips (0/10/20/30/60/120/300) + custom value.
 * The user chooses the gap; nothing is fixed.
 */
export default function GapSelector({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (seconds: number) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {GAP_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              value === preset
                ? "border-transparent bg-gradient-to-r from-[#1877f2] to-[#7c5cff] text-white shadow"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {preset === 0 ? "0 (no gap)" : preset < 60 ? `${preset} sec` : `${preset / 60} min`}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={86400}
          step={1}
          className={inputCls}
          value={value}
          onChange={(e) => onChange(clampGapSeconds(e.target.value, 0))}
          aria-label="Custom gap in seconds"
        />
        <span className="shrink-0 text-sm text-slate-500">seconds</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Selected: <strong>{formatGap(value)}</strong>
        {hint ? <> · {hint}</> : null}
      </p>
      {value < 10 && (
        <p className="mt-1 text-xs text-amber-700">
          Boht chhota gap hai — posts foran ek ke baad ek jayengi, spam restriction ka
          risk barh jata hai. Phir bhi chalana hai to aap ki marzi, software rokega nahi.
        </p>
      )}
    </div>
  );
}
