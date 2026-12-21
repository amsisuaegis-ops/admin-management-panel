export const NUMERIC_ROW_HEIGHT = 30;
export const NUMERIC_WINDOW_SIZE = 13;
export const NUMERIC_WINDOW_OVERSCAN = 4;

export function createNumericStepValues(minimum: number, maximum: number, step = 1): number[] {
  if (
    !Number.isFinite(minimum) ||
    !Number.isFinite(maximum) ||
    !Number.isFinite(step) ||
    step <= 0 ||
    maximum < minimum
  ) {
    return [];
  }

  const stepCount = Math.max(0, Math.ceil((maximum - minimum) / step - 1e-8));
  return Array.from({ length: stepCount + 1 }, (_, index) =>
    Number((index === stepCount ? maximum : minimum + index * step).toFixed(4))
  );
}

export function getNumericStepIndex(scrollTop: number, rowHeight: number, itemCount: number): number {
  if (
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(rowHeight) ||
    rowHeight <= 0 ||
    !Number.isInteger(itemCount) ||
    itemCount <= 0
  ) {
    return 0;
  }

  return Math.min(itemCount - 1, Math.max(0, Math.round(scrollTop / rowHeight)));
}

export function getNumericWindowStart(
  activeIndex: number,
  itemCount: number,
  windowSize = NUMERIC_WINDOW_SIZE,
  overscan = NUMERIC_WINDOW_OVERSCAN
): number {
  if (!Number.isInteger(itemCount) || itemCount <= 0) return 0;

  const safeIndex = Math.min(itemCount - 1, Math.max(0, Math.round(activeIndex)));
  const safeWindowSize = Math.max(1, Math.floor(windowSize));
  const safeOverscan = Math.max(0, Math.floor(overscan));
  const maximumStart = Math.max(0, itemCount - safeWindowSize);

  return Math.min(maximumStart, Math.max(0, safeIndex - safeOverscan));
}
