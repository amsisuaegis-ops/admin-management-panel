"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useLayoutEffect, type PointerEvent, type WheelEvent, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import { useDocumentScrollLock } from "@/components/shared/use-document-scroll-lock";
import { getNumericWheelSlots, normalizeWheelDelta } from "@/lib/numeric-wheel";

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

// Final responsive wheel styles render 28px rows with a 2px gap.
// Keep the full option column stationary and move it continuously beneath the viewport.
const ROW_HEIGHT = 30;
const MAX_FLICK_VELOCITY = 0.16;
const INERTIA_DECAY = 0.90;

export default function NumericStepper({
  label, value, min, max, step = 1, required = false, placeholder = "انتخاب عدد", popoverClassName = "", onChange
}: NumericStepperProps) {
  const minimum = Math.min(max, Math.max(0, min));
  const [open, setOpen] = useState(false);
  const [wheelMoving, setWheelMoving] = useState(false);
  const drag = useRef({ startTime: 0, startY: 0, lastY: 0, lastTime: 0, pendingDelta: 0, distance: 0, velocity: 0, remainder: 0, startRemainder: 0, moved: false, tapValue: null as number | null });
  const valueRef = useRef(minimum);
  const frameRef = useRef<number | null>(null);
  const inputFrameRef = useRef<number | null>(null);
  const wheelSettleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const styledRowsRef = useRef<Set<HTMLElement>>(new Set());
  const pointerActiveRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const id = useId().replace(/:/g, "");
  const parsed = value === "" ? minimum : Number(value);
  const current = Math.min(max, Math.max(minimum, Number.isFinite(parsed) ? parsed : minimum));

  const stepCount = Math.max(0, Math.ceil((max - minimum) / step - 1e-8));
  const currentIndex = Math.min(stepCount, Math.max(0, Math.round((current - minimum) / step)));
  // The open wheel owns its live value until it closes. This prevents a delayed
  // controlled-parent render from briefly restoring a stale virtual window.
  const [wheelValue, setWheelValue] = useState(current);
  const activeValue = open ? wheelValue : current;
  const activeIndex = Math.min(stepCount, Math.max(0, Math.round((activeValue - minimum) / step)));
  // The active value remains pinned to the centre DOM slot.
  const visibleValues = useMemo(
    () => getNumericWheelSlots(activeIndex, stepCount, minimum, max, step),
    [activeIndex, max, minimum, step, stepCount]
  );

  // Keep the imperative wheel position synchronized with the controlled value
  // during render; an effect here leaves one frame where the track uses stale data.
  valueRef.current = activeValue;

  useLayoutEffect(() => {
    if (!open) return;
    // Apply geometry and distance-based styling synchronously after React has
    // committed the virtual rows. A deferred RAF left one frame of stale rows
    // whenever the active value crossed into the next virtual window.
    valueRef.current = wheelValue;
    setTrackOffset(-drag.current.remainder);
  }, [open, current, wheelValue, visibleValues.length]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  function emitChange(next: number) {
    // Update the controlled value on the same input frame; do not add a second RAF of latency.
    onChangeRef.current(String(Number(next.toFixed(4))));
  }

  function setTrackOffset(offset: number) {
    const track = trackRef.current;
    if (!track) return;
    const index = Math.min(stepCount, Math.max(0, Math.round((valueRef.current - minimum) / step)));
    // The track's first row is anchored at the viewport centre. Slot 4 is
    // always the selected value, so only the fractional drag offset is applied.
    track.style.transform = `translate3d(0, ${-4 * ROW_HEIGHT + offset}px, 0)`;

    // The track contains only the nine visible rows. Their data-index keeps
    // styling tied to the absolute value index, not the small DOM slot index.
    const rows = track.children;
    const nextStyledRows = new Set<HTMLElement>();
    for (let slot = 0; slot < rows.length; slot += 1) {
      const row = rows.item(slot) as HTMLElement | null;
      if (!row || row.classList.contains("is-empty")) continue;
      const rowIndex = Number(row.dataset.wheelIndex);
      if (!Number.isFinite(rowIndex)) continue;
      nextStyledRows.add(row);
      // Include fractional drag offset for truly continuous styling.
      const signedDistance = (rowIndex - index) * ROW_HEIGHT + offset;
      const distance = Math.abs(signedDistance);
      const progress = Math.min(1, distance / (ROW_HEIGHT * 4));
      // Smoothstep drives a continuous cylindrical roller profile: rows above
      // and below the centre rotate away from the viewer instead of moving as
      // a flat list. The centre remains face-on and perfectly readable.
      const eased = progress * progress * (3 - 2 * progress);
      const rotation = Math.max(-66, Math.min(66, -signedDistance * 0.58));
      const scale = 1.10 - eased * 0.34;
      const fontSize = 17 - eased * 6;
      const fontWeight = 800 - eased * 260;
      const opacity = 1 - eased * 0.76;
      row.style.transform = `perspective(260px) rotateX(${rotation.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      row.style.fontSize = `${fontSize.toFixed(3)}px`;
      row.style.fontWeight = fontWeight.toFixed(1);

      row.style.opacity = opacity.toFixed(4);
      row.style.zIndex = progress < 0.5 ? "2" : "0";
    }
    for (const row of styledRowsRef.current) {
      if (nextStyledRows.has(row)) continue;
      row.style.removeProperty("transform");
      row.style.removeProperty("font-size");
      row.style.removeProperty("font-weight");
      row.style.removeProperty("opacity");
      row.style.removeProperty("z-index");
    }
    styledRowsRef.current = nextStyledRows;
  }

  function normalize(next: number) {
    if (next <= minimum) return minimum;
    if (next >= max) return max;
    const stepped = minimum + Math.round((next - minimum) / step) * step;
    return Number(Math.min(max, Math.max(minimum, stepped)).toFixed(4));
  }

  function choose(next: number) {
    cancelInertia();
    const safe = normalize(next);
    valueRef.current = safe;
    setWheelValue(safe);
    drag.current.remainder = 0;
    drag.current.pendingDelta = 0;
    setTrackOffset(0);
    setWheelMoving(false);
    onChangeRef.current(String(Number(safe.toFixed(4))));
    // A direct tap on a number commits the selection and dismisses the picker.
    setOpen(false);
  }

  const cancelInertia = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (inputFrameRef.current !== null) {
      cancelAnimationFrame(inputFrameRef.current);
      inputFrameRef.current = null;
    }
    if (wheelSettleTimeoutRef.current !== null) {
      clearTimeout(wheelSettleTimeoutRef.current);
      wheelSettleTimeoutRef.current = null;
    }
  }, []);

  function flushInputDelta() {
    if (inputFrameRef.current !== null) {
      cancelAnimationFrame(inputFrameRef.current);
      inputFrameRef.current = null;
    }
    const delta = drag.current.pendingDelta;
    drag.current.pendingDelta = 0;
    if (delta) applyDelta(delta);
  }

  function queueInputDelta(delta: number) {
    drag.current.pendingDelta += delta;
    if (inputFrameRef.current !== null) return;
    inputFrameRef.current = requestAnimationFrame(() => {
      inputFrameRef.current = null;
      const pending = drag.current.pendingDelta;
      drag.current.pendingDelta = 0;
      if (pending) applyDelta(pending);
    });
  }

  function applyDelta(delta: number) {
    const state = drag.current;
    const nextRemainder = state.remainder + delta;
    const currentValue = valueRef.current;

    // Clamp only motion that points beyond an actual end of the range. This
    // prevents a rubber-band overshoot followed by a snap at the first edge.
    if ((currentValue <= minimum && nextRemainder < 0) || (currentValue >= max && nextRemainder > 0)) {
      state.remainder = 0;
      setTrackOffset(0);
      return;
    }

    state.remainder = nextRemainder;
    const steps = Math.sign(state.remainder) * Math.floor(Math.abs(state.remainder) / ROW_HEIGHT);
    if (steps) {
      const before = valueRef.current;
      const after = normalize(before + steps * step);
      state.remainder -= steps * ROW_HEIGHT;
      if (after !== before) {
        valueRef.current = after;
        setWheelValue(after);
        emitChange(after);
      } else {
        // A non-step-aligned maximum can be reached before the nominal index.
        state.remainder = 0;
      }
    }
    setTrackOffset(-state.remainder);
  }

  // Finish every drag or wheel gesture on an exact row boundary. The
  // previous implementation left sub-row remainders in place when a slow
  // gesture ended, so the whole number column could remain visibly displaced.
  // First commit the nearest value while preserving the current visual
  // position, then ease the remaining few pixels back to the centre.
  function settleWheel() {
    const startOffset = drag.current.remainder;
    if (Math.abs(startOffset) < 0.01) {
      drag.current.remainder = 0;
      setTrackOffset(0);
      setWheelMoving(false);
      return;
    }

    const nearestSteps = Math.round(startOffset / ROW_HEIGHT);
    const nextValue = normalize(valueRef.current + nearestSteps * step);
    const appliedSteps = Math.round((nextValue - valueRef.current) / step);
    const targetOffset = startOffset - appliedSteps * ROW_HEIGHT;

    if (nextValue !== valueRef.current) {
      valueRef.current = nextValue;
      setWheelValue(nextValue);
      emitChange(nextValue);
    }

    const startedAt = performance.now();
    const duration = 145;
    const animate = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      const offset = startOffset + (targetOffset - startOffset) * eased;
      drag.current.remainder = offset;
      setTrackOffset(-offset);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      } else {
        frameRef.current = null;
        drag.current.remainder = 0;
        setTrackOffset(0);
        setWheelMoving(false);
      }
    };

    setWheelMoving(true);
    frameRef.current = requestAnimationFrame(animate);
  }

  function startInertia() {
    let velocity = Math.max(-MAX_FLICK_VELOCITY, Math.min(MAX_FLICK_VELOCITY, drag.current.velocity));
    let previous = performance.now();
    if (Math.abs(velocity) < 0.035) {
      settleWheel();
      return;
    }

    setWheelMoving(true);
    const tick = (now: number) => {
      const elapsed = Math.min(32, Math.max(1, now - previous));
      previous = now;
      const beforeValue = valueRef.current;
      const beforeRemainder = drag.current.remainder;

      applyDelta(velocity * elapsed);

      const hitBoundary =
        valueRef.current === beforeValue &&
        drag.current.remainder === beforeRemainder &&
        ((valueRef.current <= minimum && velocity < 0) || (valueRef.current >= max && velocity > 0));

      velocity *= Math.pow(INERTIA_DECAY, elapsed / 16.67);
      if (!hitBoundary && Math.abs(velocity) > 0.004) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
        settleWheel();
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }

  function handleOpenChange(next: boolean) {
    if (next) setWheelValue(current);
    setOpen(next);
    if (!next) {
      pointerActiveRef.current = false;
      cancelInertia();
      drag.current.remainder = 0;
      drag.current.pendingDelta = 0;
      drag.current.velocity = 0;
      setTrackOffset(0);
      setWheelMoving(false);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    flushInputDelta();
    cancelInertia();
    // Keep the current visual position on pointer-down. Re-centering here
    // moves the rows under the finger before we can tell a tap from a drag.
    const startRemainder = drag.current.remainder;
    drag.current.pendingDelta = 0;
    pointerActiveRef.current = true;
    setWheelMoving(true);
    const target = event.target instanceof HTMLElement
      ? event.target.closest<HTMLElement>("[data-wheel-value]")
      : null;
    drag.current = {
      startTime: performance.now(),
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      pendingDelta: 0,
      distance: 0,
      velocity: 0,
      remainder: startRemainder,
      startRemainder,
      moved: false,
      tapValue: target ? Number(target.dataset.wheelValue) : null
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const state = drag.current;
    const now = performance.now();
    const delta = state.lastY - event.clientY;
    const elapsed = Math.max(1, now - state.lastTime);
    state.lastY = event.clientY;
    state.lastTime = now;
    if (!state.moved) {
      state.distance = Math.abs(state.startY - event.clientY);
      // A large dead zone made touch input feel delayed before the wheel
      // started tracking the finger. Keep only a tiny movement threshold.
      if (state.distance < 2) {
        setTrackOffset(-(state.startRemainder + state.startY - event.clientY));
        return;
      }
      state.moved = true;
      const initialDelta = state.startY - event.clientY;
      state.velocity = initialDelta / Math.max(1, now - state.startTime);
      // Pointer events already arrive at display-frame cadence. Applying them
      // directly avoids an extra RAF queue and removes one frame of latency.
      applyDelta(initialDelta);
      return;
    }
    if (Math.abs(delta) > 0.25) {
      const instantVelocity = delta / elapsed;
      const smoothing = 1 - Math.exp(-elapsed / 45);
      state.velocity += (instantVelocity - state.velocity) * smoothing;
      applyDelta(delta);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    pointerActiveRef.current = false;
    const state = drag.current;
    flushInputDelta();

    // A tap selects the row where the pointer-down began. Pointer capture
    // retargets pointer-up to the list, and tiny finger drift must not select a
    // neighboring row or turn a tap into an unexpected value jump.
    const tappedValue = state.tapValue;

    if (!state.moved && tappedValue !== null && Number.isFinite(tappedValue)) choose(tappedValue);
    else if (state.moved) startInertia();
    else setWheelMoving(false);
    state.tapValue = null;
  }

  function handlePointerCancel() {
    pointerActiveRef.current = false;
    cancelInertia();
    drag.current.moved = false;
    drag.current.remainder = 0;
    drag.current.pendingDelta = 0;
    drag.current.distance = 0;
    drag.current.velocity = 0;
    setTrackOffset(0);
    setWheelMoving(false);
    cancelInertia();
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (wheelSettleTimeoutRef.current !== null) clearTimeout(wheelSettleTimeoutRef.current);
    // Scale pixel-based trackpad input continuously, while mapping a standard
    // mouse-wheel notch to one row. A single notch must not leave the picker
    // stranded between values; larger events are capped to one row per frame.
    queueInputDelta(normalizeWheelDelta(event.deltaY, event.deltaMode, ROW_HEIGHT));
    setWheelMoving(true);
    wheelSettleTimeoutRef.current = setTimeout(() => {
      wheelSettleTimeoutRef.current = null;
      flushInputDelta();
      settleWheel();
    }, 120);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", "Enter"].includes(event.key)) {
      cancelInertia();
      drag.current.remainder = 0;
      setTrackOffset(0);
      setWheelMoving(false);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      choose(current + (event.key === "ArrowDown" ? 1 : -1) * step);
    } else if (event.key === "PageDown" || event.key === "PageUp") {
      event.preventDefault();
      choose(current + (event.key === "PageDown" ? 1 : -1) * step * 5);
    } else if (event.key === "Home") {
      event.preventDefault();
      choose(minimum);
    } else if (event.key === "End") {
      event.preventDefault();
      choose(max);
    } else if (event.key === "Enter") {
      event.preventDefault();
      handleOpenChange(false);
    }
  }

  useDocumentScrollLock(open);

  useEffect(() => () => {
    cancelInertia();
  }, [cancelInertia]);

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
            <strong className="numeric-wheel-value-roll">{value === "" ? placeholder : activeValue.toLocaleString("fa-IR", { maximumFractionDigits: 3 })}</strong>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        }
      >
        <div className="numeric-wheel-panel">
          <div className="numeric-wheel-caption">{label}</div>
          <div
            id={`numeric-wheel-list-${id}`}
            className={`numeric-wheel-list ${wheelMoving ? "is-moving" : ""}`}
            role="listbox"
            aria-label={label}
            aria-activedescendant={`numeric-wheel-option-${id}-${currentIndex}`}
            tabIndex={0}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={() => {
              if (!pointerActiveRef.current) return;
              pointerActiveRef.current = false;
              cancelInertia();
              drag.current.moved = false;
              drag.current.remainder = 0;
              drag.current.pendingDelta = 0;
              drag.current.distance = 0;
              drag.current.velocity = 0;
              setTrackOffset(0);
              setWheelMoving(false);
              cancelInertia();
            }}
            onKeyDown={handleKeyDown}
          >
            <div ref={trackRef} className="numeric-wheel-track">
              {visibleValues.map(({ value: number, index, slot }) => number === null || index === null ? (
                <div key={`empty-${slot}`} className="numeric-wheel-option is-empty" aria-hidden="true" />
              ) : (
                <div
                  id={`numeric-wheel-option-${id}-${index}`}
                  key={slot}
                  data-wheel-value={number}
                  data-wheel-index={index}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`numeric-wheel-option ${index === activeIndex ? "is-current" : ""} ${index === 0 || index === stepCount ? "is-edge" : ""}`}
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
