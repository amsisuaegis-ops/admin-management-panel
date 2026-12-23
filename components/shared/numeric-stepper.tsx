"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import {
  NUMERIC_ROW_HEIGHT,
  NUMERIC_WINDOW_OVERSCAN,
  NUMERIC_WINDOW_SIZE,
  getNumericStepCount,
  getNumericStepIndex,
  getNumericStepValue,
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
  const stepCount = getNumericStepCount(minimum, max, step);
  const itemCount = stepCount === null ? 0 : stepCount + 1;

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

  // Keep the wheel's internal cursor aligned with externally controlled values.
  // This matters when a course's chapter count is changed outside the open wheel.
  useEffect(() => {
    valueRef.current = current;
    setWheelValue(current);
  }, [current]);

  const setWindowForIndex = useCallback((index: number) => {
    const nextStart = getNumericWindowStart(
      index,
      itemCount,
      NUMERIC_WINDOW_SIZE,
      NUMERIC_WINDOW_OVERSCAN
    );
    if (nextStart === windowStartRef.current) return;
    windowStartRef.current = nextStart;
    setWindowStart(nextStart);
  }, [itemCount]);

  const activeValue = open ? wheelValue : current;
  const activeIndex = itemCount
    ? Math.min(itemCount - 1, Math.max(0, Math.round((activeValue - minimum) / step)))
    : 0;
  const windowEnd = Math.min(itemCount, windowStart + NUMERIC_WINDOW_SIZE);
  const visibleIndices = Array.from(
    { length: Math.max(0, windowEnd - windowStart) },
    (_, offset) => windowStart + offset
  );
  const topSpacerHeight = windowStart * NUMERIC_ROW_HEIGHT;
  const bottomSpacerHeight = (itemCount - windowEnd) * NUMERIC_ROW_HEIGHT;

  useLayoutEffect(() => {
    if (!open || stepCount === null) return;
    const index = getNumericStepIndex(
      Math.round((valueRef.current - minimum) / step) * NUMERIC_ROW_HEIGHT,
      NUMERIC_ROW_HEIGHT,
      itemCount
    );
    setWindowForIndex(index);
    if (listRef.current) listRef.current.scrollTop = index * NUMERIC_ROW_HEIGHT;
  }, [open, minimum, step, stepCount, itemCount, setWindowForIndex]);

  const commitIndex = useCallback((index: number) => {
    if (stepCount === null) return;
    const safeIndex = Math.min(stepCount, Math.max(0, index));
    const next = getNumericStepValue(safeIndex, stepCount, minimum, max, step);
    if (next === null) return;

    valueRef.current = next;
    setWheelValue(next);
    setWindowForIndex(safeIndex);
    onChangeRef.current(String(next));
  }, [minimum, max, step, stepCount, setWindowForIndex]);

  function handleScroll() {
    const list = listRef.current;
    if (!list || stepCount === null) return;

    const index = getNumericStepIndex(list.scrollTop, NUMERIC_ROW_HEIGHT, itemCount);
    setWindowForIndex(index);

    const next = getNumericStepValue(index, stepCount, minimum, max, step);
    if (next === null || next === valueRef.current) return;
    valueRef.current = next;
    setWheelValue(next);
    onChangeRef.current(String(next));
  }

  function handleOpenChange(next: boolean) {
    if (next && stepCount !== null) {
      valueRef.current = current;
      setWheelValue(current);
      setWindowForIndex(Math.round((current - minimum) / step));
    }
    setOpen(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (stepCount === null) return;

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
            aria-activedescendant={itemCount ? `numeric-wheel-option-${id}-${activeIndex}` : undefined}
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
          >
            <div className="numeric-wheel-track">
              {topSpacerHeight > 0 && (
                <div aria-hidden="true" className="numeric-wheel-spacer" style={{ height: topSpacerHeight }} />
              )}
              {visibleIndices.map(index => {
                const number = getNumericStepValue(index, stepCount ?? 0, minimum, max, step);
                if (number === null) return null;

                return (
                  <div
                    id={`numeric-wheel-option-${id}-${index}`}
                    key={index}
                    role="option"
                    aria-selected={index === activeIndex}
                    aria-posinset={index + 1}
                    aria-setsize={itemCount}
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
