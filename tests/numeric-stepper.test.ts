import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NUMERIC_ROW_HEIGHT,
  NUMERIC_WINDOW_SIZE,
  getNumericStepCount,
  getNumericStepIndex,
  getNumericStepValue,
  getNumericWindowStart
} from "../lib/numeric-stepper.ts";

describe("numeric step range", () => {
  it("counts an inclusive integer range", () => {
    assert.equal(getNumericStepCount(1, 5), 4);
    assert.equal(getNumericStepValue(0, 4, 1, 5, 1), 1);
    assert.equal(getNumericStepValue(4, 4, 1, 5, 1), 5);
  });

  it("preserves fractional steps and the configured maximum", () => {
    const count = getNumericStepCount(0, 2, 0.25);
    assert.equal(count, 8);
    assert.equal(getNumericStepValue(3, count!, 0, 2, 0.25), 0.75);
    assert.equal(getNumericStepValue(8, count!, 0, 2, 0.25), 2);

    const unevenCount = getNumericStepCount(0, 1, 0.3);
    assert.equal(unevenCount, 4);
    assert.deepEqual(
      Array.from({ length: unevenCount! + 1 }, (_, index) =>
        getNumericStepValue(index, unevenCount!, 0, 1, 0.3)
      ),
      [0, 0.3, 0.6, 0.9, 1]
    );
  });

  it("rejects invalid ranges and non-positive steps", () => {
    assert.equal(getNumericStepCount(5, 1), null);
    assert.equal(getNumericStepCount(1, 5, 0), null);
    assert.equal(getNumericStepCount(1, 5, -1), null);
    assert.equal(getNumericStepCount(Number.NaN, 5), null);
    assert.equal(getNumericStepValue(-1, 4, 1, 5, 1), null);
  });
});

describe("native numeric scroll indexing", () => {
  it("maps scroll positions to the nearest fixed-height row", () => {
    assert.equal(getNumericStepIndex(0, NUMERIC_ROW_HEIGHT, 10), 0);
    assert.equal(getNumericStepIndex(30, NUMERIC_ROW_HEIGHT, 10), 1);
    assert.equal(getNumericStepIndex(44, NUMERIC_ROW_HEIGHT, 10), 1);
    assert.equal(getNumericStepIndex(46, NUMERIC_ROW_HEIGHT, 10), 2);
  });

  it("clamps scroll positions to the available range", () => {
    assert.equal(getNumericStepIndex(-100, NUMERIC_ROW_HEIGHT, 10), 0);
    assert.equal(getNumericStepIndex(10000, NUMERIC_ROW_HEIGHT, 10), 9);
  });

  it("returns a safe index for invalid geometry", () => {
    assert.equal(getNumericStepIndex(100, 0, 10), 0);
    assert.equal(getNumericStepIndex(Number.NaN, NUMERIC_ROW_HEIGHT, 10), 0);
    assert.equal(getNumericStepIndex(100, NUMERIC_ROW_HEIGHT, 0), 0);
  });
});

describe("numeric option virtualization", () => {
  it("keeps only a bounded render window for the 17,281-value duration range", () => {
    const count = getNumericStepCount(0, 86400, 5);
    assert.equal(count, 17280);

    for (const activeIndex of [0, 1, 4, 5, 100, 9000, 17276, 17280]) {
      const start = getNumericWindowStart(activeIndex, count! + 1);
      assert.ok(start <= activeIndex);
      assert.ok(activeIndex < start + NUMERIC_WINDOW_SIZE);
      assert.ok(start >= 0);
      assert.ok(start + NUMERIC_WINDOW_SIZE <= count! + 1);
    }
  });

  it("keeps the virtual window inside both range boundaries", () => {
    assert.equal(getNumericWindowStart(0, 100), 0);
    assert.equal(getNumericWindowStart(99, 100), 87);
    assert.equal(getNumericWindowStart(20, 5), 0);
    assert.equal(getNumericWindowStart(0, 0), 0);
  });
});
