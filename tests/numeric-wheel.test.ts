import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeWheelDelta } from "../lib/numeric-wheel.ts";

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
