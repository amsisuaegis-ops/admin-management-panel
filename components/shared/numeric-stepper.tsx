"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import { useDocumentScrollLock } from "@/components/shared/use-document-scroll-lock";

type NumericStepperProps = {
  label: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  required?: boolean;
  placeholder?: string;
  popoverClassName?: string;
  onChange: (value: string) => void;
};

const ROW_HEIGHT = 30;

export default function NumericStepper({
  label, value, min, max, step = 1, required = false,
  placeholder = "انتخاب عدد", popoverClassName = "", onChange
}: NumericStepperProps) {
  const minimum = Math.min(max, Math.max(0, min));
  const parsed = value === "" ? minimum : Number(value);
  const current = Math.min(max, Math.max(minimum, Number.isFinite(parsed) ? parsed : minimum));
  const stepCount = Math.max(0, Math.ceil((max - minimum) / step - 1e-8));
  const currentIndex = Math.min(stepCount, Math.max(0, Math.round((current - minimum) / step)));

  const [open, setOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(current);
  const listRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef(current);
  const onChangeRef = useRef(onChange);
  const id = useId().replace(/:/g, "");

  const values = useMemo(
    () => Array.from({ length: stepCount + 1 }, (_, index) =>
      Number((index === stepCount ? max : minimum + index * step).toFixed(4))
    ),
    [max, minimum, step, stepCount]
  );

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const activeValue = open ? wheelValue : current;
  const activeIndex = Math.min(stepCount, Math.max(0, Math.round((activeValue - minimum) / step)));

  useLayoutEffect(() => {
    if (!open) return;
    valueRef.current = wheelValue;
    const list = listRef.current;
    if (list) list.scrollTop = Math.round((wheelValue - minimum) / step) * ROW_HEIGHT;
  }, [open, minimum, step]);

  const commitIndex = useCallback((index: number) => {
    const safeIndex = Math.min(stepCount, Math.max(0, index));
    const next = values[safeIndex] ?? minimum;
    valueRef.current = next;
    setWheelValue(next);
    onChangeRef.current(String(Number(next.toFixed(4))));
  }, [minimum, stepCount, values]);

  function handleScroll() {
    const list = listRef.current;
    if (!list) return;
    const index = Math.min(stepCount, Math.max(0, Math.round(list.scrollTop / ROW_HEIGHT)));
    const next = values[index] ?? minimum;
    if (next === valueRef.current) return;
    valueRef.current = next;
    setWheelValue(next);
    onChangeRef.current(String(Number(next.toFixed(4))));
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      valueRef.current = current;
      setWheelValue(current);
    }
    setOpen(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") nextIndex = activeIndex + 1;
    else if (event.key === "ArrowUp") nextIndex = activeIndex - 1;
    else if (event.key === "PageDown") nextIndex = activeIndex + 5;
    else if (event.key === "PageUp") nextIndex = activeIndex - 5;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = stepCount;
    else if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      handleOpenChange(false);
      return;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const safeIndex = Math.min(stepCount, Math.max(0, nextIndex));
    commitIndex(safeIndex);
    if (listRef.current) listRef.current.scrollTop = safeIndex * ROW_HEIGHT;
  }

  useDocumentScrollLock(open);

  return (
    <div className="numeric-stepper-field">
      <span className="numeric-stepper-label" id={`numeric-label-${id}`}>{label}{required ? " *" : ""}</span>
      <AnchoredPopover
        open={open}
        onOpenChange={handleOpenChange}
        className={`numeric-wheel-popover ${popoverClassName}`.trim()}
        side="bottom"
        align="start"
        sideOffset={7}
        collisionPadding={12}
        trigger={
          <button
            type="button"
            className="numeric-wheel-trigger"
            aria-label={label}
            aria-labelledby={`numeric-label-${id}`}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={`numeric-wheel-list-${id}`}
          >
            <strong className="numeric-wheel-value-roll">
              {value === "" ? placeholder : (open ? wheelValue : current).toLocaleString("fa-IR", { maximumFractionDigits: 3 })}
            </strong>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        }
      >
        <div className="numeric-wheel-panel">
          <div className="numeric-wheel-caption">{label}</div>
          <div
            ref={listRef}
            id={`numeric-wheel-list-${id}`}
            className="numeric-wheel-list"
            role="listbox"
            aria-label={label}
            aria-activedescendant={`numeric-wheel-option-${id}-${activeIndex}`}
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
          >
            <div className="numeric-wheel-track">
              {values.map((number, index) => (
                <div
                  id={`numeric-wheel-option-${id}-${index}`}
                  key={index}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`numeric-wheel-option ${index === activeIndex ? "is-current" : ""}`}
                  onClick={() => {
                    commitIndex(index);
                    if (listRef.current) listRef.current.scrollTop = index * ROW_HEIGHT;
                  }}
                >
                  <span>{number.toLocaleString("fa-IR", { maximumFractionDigits: 3 })}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  );
}
