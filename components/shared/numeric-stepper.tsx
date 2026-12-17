"use client";

import { useMemo, useRef, useState, type TouchEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";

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
  label, value, min, max, step = 1, required = false, placeholder = "انتخاب عدد", onChange
}: NumericStepperProps) {
  const [open, setOpen] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const parsed = value === "" ? min : Number(value);
  const current = Math.min(max, Math.max(min, Number.isFinite(parsed) ? parsed : min));
  const visibleValues = useMemo(() => {
    const count = 7;
    const half = Math.floor(count / 2);
    const values: number[] = [];
    for (let offset = -half; offset <= half; offset += 1) {
      const next = current + offset * step;
      if (next >= min && next <= max) values.push(Number(next.toFixed(4)));
    }
    return values;
  }, [current, min, max, step]);

  function choose(next: number) {
    onChange(String(Math.min(max, Math.max(min, next))));
  }

  function move(direction: number, amount = 1) {
    choose(current + direction * step * amount);
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (touchStartY.current === null) return;
    const delta = touchStartY.current - event.changedTouches[0].clientY;
    touchStartY.current = null;
    if (Math.abs(delta) < 10) return;
    const amount = Math.max(1, Math.round(Math.abs(delta) / 26));
    move(delta > 0 ? 1 : -1, amount);
  }

  return (
    <div className="numeric-stepper-field">
      <span className="numeric-stepper-label">{label}{required ? " *" : ""}</span>
      <AnchoredPopover
        open={open}
        onOpenChange={setOpen}
        className="numeric-wheel-popover"
        side="bottom"
        align="start"
        sideOffset={5}
        trigger={
          <button
            type="button"
            className="numeric-wheel-trigger"
            aria-label={label}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-required={required}
          >
            <strong>{value === "" ? placeholder : current.toLocaleString("fa-IR")}</strong>
            <ChevronDown size={15} aria-hidden="true"/>
          </button>
        }
      >
        <div className="numeric-wheel-panel" dir="rtl">
          <div className="numeric-wheel-caption">{label}</div>
          <div
            className="numeric-wheel-list"
            role="listbox"
            aria-label={label}
            onWheel={event => {
              event.preventDefault();
              move(event.deltaY > 0 ? 1 : -1);
            }}
            onTouchStart={event => { touchStartY.current = event.touches[0].clientY; }}
            onTouchEnd={handleTouchEnd}
            onKeyDown={event => {
              if (event.key === "ArrowDown") { event.preventDefault(); move(1); }
              if (event.key === "ArrowUp") { event.preventDefault(); move(-1); }
            }}
            tabIndex={0}
          >
            {visibleValues.map((number, index) => (
              <button
                type="button"
                role="option"
                aria-selected={number === current}
                key={number}
                className={`numeric-wheel-option ${number === current ? "is-current" : ""} ${index === 0 || index === visibleValues.length - 1 ? "is-edge" : ""}`}
                onClick={() => choose(number)}
              >
                {number.toLocaleString("fa-IR")}
                {number === current && <Check size={14}/>}
              </button>
            ))}
          </div>
          <div className="numeric-wheel-hint">برای تغییر عدد، فهرست را بالا یا پایین بکشید.</div>
          <div className="numeric-wheel-actions">
            <button type="button" onClick={() => setOpen(false)}>تأیید</button>
          </div>
        </div>
      </AnchoredPopover>
      <input className="numeric-wheel-value" type="hidden" value={value} required={required}/>
    </div>
  );
}
