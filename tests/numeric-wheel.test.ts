import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getNumericWheelSlots, normalizeWheelDelta } from "../lib/numeric-wheel.ts";

describe("numeric wheel input normalization", () => {
  it("maps one standard mouse-wheel notch to exactly one row", () => {
    assert.equal(normalizeWheelDelta(100, 0, 30), 30);
    assert.equal(normalizeWheelDelta(-100, 0, 30), -30);
  });

  it("preserves fine-grained trackpad movement", () => {
    assert.equal(normalizeWheelDelta(4, 0, 30), 1.2);
    assert.equal(normalizeWheelDelta(-2, 0, 30), -0.6);
  });

  it("normalizes line-mode input without skipping values", () => {
    assert.ok(Math.abs(normalizeWheelDelta(3, 1, 30) - 14.4) < 1e-9);
    assert.ok(Math.abs(normalizeWheelDelta(-3, 1, 30) + 14.4) < 1e-9);
  });

  it("caps large events at one row", () => {
    assert.equal(normalizeWheelDelta(500, 0, 30), 30);
    assert.equal(normalizeWheelDelta(-500, 0, 30), -30);
  });

  it("returns zero for invalid input or invalid row height", () => {
    assert.equal(normalizeWheelDelta(Number.NaN, 0, 30), 0);
    assert.equal(normalizeWheelDelta(100, 0, 0), 0);
  });
});


describe("numeric wheel fixed virtual slots", () => {
  it("keeps the selected value in the centre slot while moving past 3", () => {
    for (const activeIndex of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 22, 23, 24]) {
      const slots = getNumericWheelSlots(activeIndex, 30, 1, 31, 1);
      assert.equal(slots.length, 9);
      assert.equal(slots[4].index, activeIndex);
      assert.equal(slots[4].value, activeIndex + 1);
      assert.equal(slots[4].slot, 4);
    }
  });

  it("pads both range edges without moving the selected slot", () => {
    const first = getNumericWheelSlots(0, 4, 1, 5, 1);
    assert.deepEqual(first.slice(0, 4).map((slot) => slot.value), [null, null, null, null]);
    assert.equal(first[4].value, 1);

    const last = getNumericWheelSlots(4, 4, 1, 5, 1);
    assert.equal(last[4].value, 5);
    assert.deepEqual(last.slice(5).map((slot) => slot.value), [null, null, null, null]);
  });

  it("preserves fractional steps and the exact configured maximum", () => {
    const slots = getNumericWheelSlots(4, 8, 0, 2, 0.25);
    assert.equal(slots[4].value, 1);
    assert.equal(slots[8].value, 2);
  });
});
