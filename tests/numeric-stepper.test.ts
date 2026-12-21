import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NUMERIC_ROW_HEIGHT,
  NUMERIC_WINDOW_SIZE,
  createNumericStepValues,
  getNumericStepIndex,
  getNumericWindowStart
} from "../lib/numeric-stepper.ts";

describe("numeric step values", () => {
  it("builds an inclusive integer range", () => {
    assert.deepEqual(createNumericStepValues(1, 5), [1, 2, 3, 4, 5]);
  });

  it("preserves fractional steps and the configured maximum", () => {
    assert.deepEqual(createNumericStepValues(0, 2, 0.25), [
      0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2
    ]);
    assert.deepEqual(createNumericStepValues(0, 1, 0.3), [0, 0.3, 0.6, 0.9, 1]);
  });

  it("rejects invalid ranges and non-positive steps", () => {
    assert.deepEqual(createNumericStepValues(5, 1), []);
    assert.deepEqual(createNumericStepValues(1, 5, 0), []);
    assert.deepEqual(createNumericStepValues(1, 5, -1), []);
    assert.deepEqual(createNumericStepValues(Number.NaN, 5), []);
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
  it("keeps the active row inside a bounded render window for large ranges", () => {
    const total = createNumericStepValues(0, 86400, 5).length;
    assert.equal(total, 17281);

    for (const activeIndex of [0, 1, 4, 5, 100, 9000, 17276, 17280]) {
      const start = getNumericWindowStart(activeIndex, total);
      assert.ok(start <= activeIndex);
      assert.ok(activeIndex < start + NUMERIC_WINDOW_SIZE);
      assert.ok(start >= 0);
      assert.ok(start + NUMERIC_WINDOW_SIZE <= total);
    }
  });

  it("keeps the virtual window inside both range boundaries", () => {
    assert.equal(getNumericWindowStart(0, 100), 0);
    assert.equal(getNumericWindowStart(99, 100), 87);
    assert.equal(getNumericWindowStart(20, 5), 0);
    assert.equal(getNumericWindowStart(0, 0), 0);
  });
});
