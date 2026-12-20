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
