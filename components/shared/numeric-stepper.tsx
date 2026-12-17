"use client";

import { Minus, Plus } from "lucide-react";

type NumericStepperProps = {
  label: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  required?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
};

export default function NumericStepper({
  label, value, min, max, step = 1, required = false, placeholder, onChange
}: NumericStepperProps) {
  const numeric = value === "" ? min : Number(value);
  const safeValue = Number.isFinite(numeric) ? numeric : min;
  const change = (next: number) => onChange(String(Math.min(max, Math.max(min, next))));
  return (
    <label className="numeric-stepper-field">
      <span>{label}</span>
      <div className="numeric-stepper-control" dir="ltr">
        <button type="button" aria-label={label + " کمتر"} disabled={safeValue <= min} onClick={() => change(safeValue - step)}><Minus size={15}/></button>
        <input
          type="number" inputMode="decimal" min={min} max={max} step={step}
          required={required} placeholder={placeholder} value={value}
          aria-label={label}
          onChange={event => onChange(event.target.value)}
          onBlur={() => { if (value !== "") change(safeValue); }}
        />
        <button type="button" aria-label={label + " بیشتر"} disabled={safeValue >= max} onClick={() => change(safeValue + step)}><Plus size={15}/></button>
      </div>
    </label>
  );
}
