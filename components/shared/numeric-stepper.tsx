"use client";

import { useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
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
  const dragY = useRef<number | null>(null);
  const dragRemainder = useRef(0);
  const wheelRemainder = useRef(0);
  const parsed = value === "" ? min : Number(value);
  const current = Math.min(max, Math.max(min, Number.isFinite(parsed) ? parsed : min));

  const labelId = label.replace(/\s+/g, "-");

  // Keep a stable nine-row wheel around the selected value instead of rendering
  // thousands of options for long-duration fields.
  const visibleValues = useMemo(() => {
    const values: number[] = [];
    for (let offset = -4; offset <= 4; offset += 1) {
      const next = current + offset * step;
      if (next >= min && next <= max) values.push(Number(next.toFixed(4)));
    }
    return values;
  }, [current, min, max, step]);

  function choose(next: number) {
    onChange(String(Number(Math.min(max, Math.max(min, next)).toFixed(4))));
  }

  function move(direction: number, amount = 1) {
    choose(current + direction * step * amount);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    dragY.current = event.clientY;
    dragRemainder.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragY.current === null) return;
    const delta = dragY.current - event.clientY;
    dragY.current = event.clientY;
    dragRemainder.current += delta;
    const steps = Math.trunc(dragRemainder.current / 24);
    if (steps !== 0) {
      move(steps > 0 ? 1 : -1, Math.abs(steps));
      dragRemainder.current -= steps * 24;
    }
  }

  function handlePointerUp() {
    dragY.current = null;
    dragRemainder.current = 0;
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    wheelRemainder.current += event.deltaY;
    const steps = Math.trunc(wheelRemainder.current / 34);
    if (steps !== 0) {
      move(steps > 0 ? 1 : -1, Math.abs(steps));
      wheelRemainder.current -= steps * 34;
    }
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
            aria-activedescendant={`numeric-wheel-${labelId}-${current}`}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={event => {
              if (event.key === "ArrowDown") { event.preventDefault(); move(1); }
              if (event.key === "ArrowUp") { event.preventDefault(); move(-1); }
              if (event.key === "PageDown") { event.preventDefault(); move(1, 5); }
              if (event.key === "PageUp") { event.preventDefault(); move(-1, 5); }
            }}
            tabIndex={0}
          >
            {visibleValues.map((number, index) => (
              <button
                type="button"
                role="option"
                id={`numeric-wheel-${labelId}-${number}`}
                aria-selected={number === current}
                key={number}
                className={`numeric-wheel-option ${number === current ? "is-current" : ""} ${index === 0 || index === visibleValues.length - 1 ? "is-edge" : ""}`}
                onClick={() => choose(number)}
                tabIndex={-1}
              >
                {number.toLocaleString("fa-IR")}
                {number === current && <Check size={14}/>}
              </button>
            ))}
          </div>
          <div className="numeric-wheel-hint">برای چرخاندن، فهرست را آرام بالا یا پایین بکشید.</div>
          <div className="numeric-wheel-actions">
            <button type="button" onClick={() => setOpen(false)}>تأیید</button>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  );
}
