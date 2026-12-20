/**
 * Convert browser wheel deltas into smooth picker movement.
 *
 * Pixel-mode trackpads retain fine-grained motion. A conventional 100px
 * mouse-wheel notch maps to one row, and no single event can skip multiple
 * values. Line/page modes are normalized before applying the same scale.
 */
export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  rowHeight = 30
): number {
  if (!Number.isFinite(deltaY) || !Number.isFinite(rowHeight) || rowHeight <= 0) {
    return 0;
  }

  const multiplier = deltaMode === 1 ? 16 : deltaMode === 2 ? 120 : 1;
  const scaled = deltaY * multiplier * 0.3;
  if (!Number.isFinite(scaled) || scaled === 0) return 0;

  return Math.sign(scaled) * Math.min(Math.abs(scaled), rowHeight);
}

/**
 * Build a fixed nine-slot wheel window with the active value pinned to slot 4.
 * Empty edge slots preserve the centre row's physical position at range bounds.
 */
export function getNumericWheelSlots(
  activeIndex: number,
  stepCount: number,
  minimum: number,
  max: number,
  step: number
): Array<{ value: number | null; index: number | null; slot: number }> {
  return Array.from({ length: 9 }, (_, slot) => {
    const index = activeIndex + slot - 4;
    if (index < 0 || index > stepCount) return { value: null, index: null, slot };
    return {
      value: Number((index === stepCount ? max : minimum + index * step).toFixed(4)),
      index,
      slot
    };
  });
}
