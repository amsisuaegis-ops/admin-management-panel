"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import {
  NUMERIC_ROW_HEIGHT,
  NUMERIC_WINDOW_OVERSCAN,
  NUMERIC_WINDOW_SIZE,
  createNumericStepValues,
  getNumericStepIndex,
  getNumericWindowStart
} from "@/lib/numeric-stepper";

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

export default function NumericStepper({
  label,
  value,
  min,
  max,
  step = 1,
  required = false,
  placeholder = "انتخاب عدد",
  popoverClassName = "",
  onChange
}: NumericStepperProps) {
  const minimum = Math.min(max, Math.max(0, min));
  const parsed = value === "" ? minimum : Number(value);
  const current = Math.min(max, Math.max(minimum, Number.isFinite(parsed) ? parsed : minimum));

  const values = useMemo(
    () => createNumericStepValues(minimum, max, step),
    [minimum, max, step]
  );
  const stepCount = Math.max(0, values.length - 1);

  const [open, setOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(current);
  const [windowStart, setWindowStart] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef(current);
  const windowStartRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const setWindowForIndex = useCallback((index: number) => {
    const nextStart = getNumericWindowStart(
      index,
      values.length,
      NUMERIC_WINDOW_SIZE,
      NUMERIC_WINDOW_OVERSCAN
    );
    if (nextStart === windowStartRef.current) return;
    windowStartRef.current = nextStart;
    setWindowStart(nextStart);
  }, [values.length]);

  const activeValue = open ? wheelValue : current;
  const activeIndex = values.length
    ? Math.min(stepCount, Math.max(0, Math.round((activeValue - minimum) / step)))
    : 0;
  const windowEnd = Math.min(values.length, windowStart + NUMERIC_WINDOW_SIZE);
  const visibleValues = values.slice(windowStart, windowEnd);
  const topSpacerHeight = windowStart * NUMERIC_ROW_HEIGHT;
  const bottomSpacerHeight = (values.length - windowEnd) * NUMERIC_ROW_HEIGHT;

  useLayoutEffect(() => {
    if (!open) return;
    valueRef.current = wheelValue;
    const index = getNumericStepIndex(
      Math.round((valueRef.current - minimum) / step) * NUMERIC_ROW_HEIGHT,
      NUMERIC_ROW_HEIGHT,
      values.length
    );
    setWindowForIndex(index);
    if (listRef.current) listRef.current.scrollTop = index * NUMERIC_ROW_HEIGHT;
  }, [open, minimum, step, values.length, setWindowForIndex]);

  const commitIndex = useCallback((index: number) => {
    if (!values.length) return;
    const safeIndex = Math.min(stepCount, Math.max(0, index));
    const next = values[safeIndex] ?? minimum;
    valueRef.current = next;
    setWheelValue(next);
    setWindowForIndex(safeIndex);
    onChangeRef.current(String(Number(next.toFixed(4))));
  }, [minimum, stepCount, values, setWindowForIndex]);

  function handleScroll() {
    const list = listRef.current;
    if (!list || !values.length) return;

    const index = getNumericStepIndex(list.scrollTop, NUMERIC_ROW_HEIGHT, values.length);
    setWindowForIndex(index);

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
      setWindowForIndex(Math.round((current - minimum) / step));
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
    if (listRef.current) listRef.current.scrollTop = safeIndex * NUMERIC_ROW_HEIGHT;
  }

  return (
    <div className="numeric-stepper-field">
      <span className="numeric-stepper-label" id={`numeric-label-${id}`}>
        {label}{required ? " *" : ""}
      </span>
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
              {value === ""
                ? placeholder
                : (open ? wheelValue : current).toLocaleString("fa-IR", { maximumFractionDigits: 3 })}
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
            aria-activedescendant={values.length ? `numeric-wheel-option-${id}-${activeIndex}` : undefined}
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
          >
            <div className="numeric-wheel-track">
              {topSpacerHeight > 0 && (
                <div aria-hidden="true" className="numeric-wheel-spacer" style={{ height: topSpacerHeight }} />
              )}
              {visibleValues.map((number, offset) => {
                const index = windowStart + offset;
                return (
                  <div
                    id={`numeric-wheel-option-${id}-${index}`}
                    key={index}
                    role="option"
                    aria-selected={index === activeIndex}
                    aria-posinset={index + 1}
                    aria-setsize={values.length}
                    className={`numeric-wheel-option ${index === activeIndex ? "is-current" : ""}`}
                    onClick={() => {
                      commitIndex(index);
                      if (listRef.current) listRef.current.scrollTop = index * NUMERIC_ROW_HEIGHT;
                      setOpen(false);
                    }}
                  >
                    <span>{number.toLocaleString("fa-IR", { maximumFractionDigits: 3 })}</span>
                  </div>
                );
              })}
              {bottomSpacerHeight > 0 && (
                <div aria-hidden="true" className="numeric-wheel-spacer" style={{ height: bottomSpacerHeight }} />
              )}
            </div>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  );
}
