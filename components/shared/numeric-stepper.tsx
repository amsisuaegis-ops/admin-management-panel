"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useLayoutEffect, type PointerEvent, type WheelEvent, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import { useDocumentScrollLock } from "@/components/shared/use-document-scroll-lock";
import { normalizeWheelDelta } from "@/lib/numeric-wheel";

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
const MAX_FLICK_VELOCITY = 1.15;
const INERTIA_DECAY = 0.84;

export default function NumericStepper({
  label, value, min, max, step = 1, required = false, placeholder = "انتخاب عدد", popoverClassName = "", onChange
}: NumericStepperProps) {
  const [open, setOpen] = useState(false);
  const [wheelMoving, setWheelMoving] = useState(false);
  const drag = useRef({ startTime: 0, startY: 0, lastY: 0, lastTime: 0, pendingDelta: 0, distance: 0, velocity: 0, remainder: 0, startRemainder: 0, moved: false, tapValue: null as number | null });
  const valueRef = useRef(min);
  const frameRef = useRef<number | null>(null);
  const inputFrameRef = useRef<number | null>(null);
  const wheelSettleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const styledRowsRef = useRef<Set<HTMLElement>>(new Set());
  const pointerActiveRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const id = useId().replace(/:/g, "");
  const parsed = value === "" ? min : Number(value);
  const current = Math.min(max, Math.max(min, Number.isFinite(parsed) ? parsed : min));

  const stepCount = Math.max(0, Math.ceil((max - min) / step - 1e-8));
  const currentIndex = Math.min(stepCount, Math.max(0, Math.round((current - min) / step)));
  // The open wheel owns its live value until it closes. This prevents a delayed
  // controlled-parent render from briefly restoring a stale virtual window.
  const [wheelValue, setWheelValue] = useState(current);
  const activeValue = open ? wheelValue : current;
  const activeIndex = Math.min(stepCount, Math.max(0, Math.round((activeValue - min) / step)));
  // Render only the nine rows surrounding the current value. The previous
  // implementation mounted the entire range (up to 86,400 DOM nodes for a
  // duration picker), which made the form unresponsive on mobile devices.
  const visibleValues = useMemo(() => {
    const first = Math.max(0, activeIndex - 4);
    const last = Math.min(stepCount, activeIndex + 4);
    return Array.from({ length: last - first + 1 }, (_, slot) => {
      const index = first + slot;
      return {
        value: Number((index === stepCount ? max : min + index * step).toFixed(4)),
        index,
        slot
      };
    });
  }, [activeIndex, max, min, step, stepCount]);

  // Keep the imperative wheel position synchronized with the controlled value
  // during render; an effect here leaves one frame where the track uses stale data.
  valueRef.current = activeValue;

  useLayoutEffect(() => {
    if (!open) return;
    // Radix mounts the popup in a portal. Measure after that portal has been
    // laid out, otherwise the first measurement can be zero and leave the
    // selected value at the top while the centre guide sits several rows below.
    const frame = requestAnimationFrame(() => {
      valueRef.current = wheelValue;
      setTrackOffset(-drag.current.remainder);
    });
    return () => cancelAnimationFrame(frame);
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
    const index = Math.min(stepCount, Math.max(0, Math.round((valueRef.current - min) / step)));
    const viewport = track.parentElement;
    const viewportHeight = viewport?.getBoundingClientRect().height || 184;
    // Use the rendered viewport geometry (not a stale clientHeight from the
    // pre-portal layout) and align the selected 28px row to its true centre.
    const centeredTop = Math.max(0, (viewportHeight - 28) / 2);
    const first = Math.max(0, index - 4);
    track.style.transform = `translate3d(0, ${centeredTop - (index - first) * ROW_HEIGHT + offset}px, 0)`;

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
      const distance = Math.abs((rowIndex - index) * ROW_HEIGHT + offset);
      const progress = Math.min(1, distance / (ROW_HEIGHT * 4));
      // Smoothstep provides a continuous, non-linear ramp with no threshold
      // jump: every visual property is interpolated from the same distance.
      const eased = progress * progress * (3 - 2 * progress);
      const scale = 1.12 - eased * 0.40;
      const fontSize = 19 - eased * 8;
      const fontWeight = 850 - eased * 300;
      const strokeWidth = (1 - eased) * 0.22;
      const opacity = 1 - eased * 0.82;
      row.style.transform = `scale(${scale.toFixed(4)})`;
      row.style.fontSize = `${fontSize.toFixed(3)}px`;
      row.style.fontWeight = fontWeight.toFixed(1);
      // Text stroke provides genuinely continuous perceived thickness even
      // when the active font only ships static (non-variable) weight files.
      row.style.setProperty("-webkit-text-stroke-width", `${strokeWidth.toFixed(3)}px`);
      row.style.setProperty("-webkit-text-stroke-color", "currentColor");
      row.style.opacity = opacity.toFixed(4);
      row.style.zIndex = progress < 0.5 ? "2" : "0";
    }
    for (const row of styledRowsRef.current) {
      if (nextStyledRows.has(row)) continue;
      row.style.removeProperty("transform");
      row.style.removeProperty("font-size");
      row.style.removeProperty("font-weight");
      row.style.removeProperty("-webkit-text-stroke-width");
      row.style.removeProperty("-webkit-text-stroke-color");
      row.style.removeProperty("opacity");
      row.style.removeProperty("z-index");
    }
    styledRowsRef.current = nextStyledRows;
  }

  function normalize(next: number) {
    if (next <= min) return min;
    if (next >= max) return max;
    const stepped = min + Math.round((next - min) / step) * step;
    return Number(Math.min(max, Math.max(min, stepped)).toFixed(4));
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
    if ((currentValue <= min && nextRemainder < 0) || (currentValue >= max && nextRemainder > 0)) {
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

  function startInertia() {
    let velocity = Math.max(-MAX_FLICK_VELOCITY, Math.min(MAX_FLICK_VELOCITY, drag.current.velocity));
    let previous = performance.now();
    if (Math.abs(velocity) < 0.035) {
      setWheelMoving(false);
      return;
    }

    setWheelMoving(true);
    const tick = (now: number) => {
      const elapsed = Math.min(32, Math.max(1, now - previous));
      previous = now;
      const beforeValue = valueRef.current;
      const beforeRemainder = drag.current.remainder;

      applyDelta(velocity * elapsed);

      // If the range boundary rejected this frame's movement, stop immediately
      // rather than repeatedly pushing against the edge.
      const hitBoundary =
        valueRef.current === beforeValue &&
        drag.current.remainder === beforeRemainder &&
        ((valueRef.current <= min && velocity < 0) || (valueRef.current >= max && velocity > 0));

      velocity *= Math.pow(INERTIA_DECAY, elapsed / 16.67);
      if (!hitBoundary && Math.abs(velocity) > 0.018) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = null;
        setWheelMoving(false);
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
      state.pendingDelta += delta;
      state.distance = Math.abs(state.startY - event.clientY);
      if (state.distance < 8) {
        // Preserve the existing fractional wheel position and follow the finger
        // from its exact down-point; never snap the track to pointer coordinates.
        setTrackOffset(-(state.startRemainder + state.startY - event.clientY));
        return;
      }
      state.moved = true;
      state.velocity = (state.startY - event.clientY) / Math.max(1, now - state.startTime);
      const initialDelta = state.startY - event.clientY;
      state.pendingDelta = 0;
      queueInputDelta(initialDelta);
      return;
    }
    if (Math.abs(delta) > 0.25) {
      const instantVelocity = delta / elapsed;
      const smoothing = 1 - Math.exp(-elapsed / 45);
      state.velocity += (instantVelocity - state.velocity) * smoothing;
      queueInputDelta(delta);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    pointerActiveRef.current = false;
    const state = drag.current;
    flushInputDelta();

    // Pointer capture can retarget pointerup to the list itself. Resolve the
    // actual release coordinate so the exact visible row under the finger wins.
    const releaseTarget = document.elementFromPoint(event.clientX, event.clientY);
    const releaseOption = releaseTarget instanceof HTMLElement
      ? releaseTarget.closest<HTMLElement>("[data-wheel-value]")
      : null;
    const releasedValue = releaseOption && event.currentTarget.contains(releaseOption)
      ? Number(releaseOption.dataset.wheelValue)
      : state.tapValue;

    if (!state.moved && releasedValue !== null && Number.isFinite(releasedValue)) choose(releasedValue);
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
      // Keep the exact fractional wheel offset while idle; no snap-to-row.
      setWheelMoving(false);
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
      choose(min);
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
            <strong key={`${activeIndex}-${value === "" ? "empty" : "value"}`} className="numeric-wheel-value-roll">{value === "" ? placeholder : activeValue.toLocaleString("fa-IR", { maximumFractionDigits: 3 })}</strong>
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
                  key={index}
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
