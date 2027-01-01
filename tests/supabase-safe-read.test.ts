import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeRead } from "../lib/supabase/safe-read.ts";

describe("safeRead", () => {
  it("preserves successful Supabase read data", async () => {
    const rows = [{ id: "row-1" }];
    const result = await safeRead(Promise.resolve({ data: rows, error: null }));
    assert.deepEqual(result, { data: rows, error: null });
  });

  it("preserves returned Supabase errors without discarding response data", async () => {
    const error = new Error("permission denied");
    const result = await safeRead(Promise.resolve({ data: null, error }));
    assert.equal(result.data, null);
    assert.equal(result.error, error);
  });

  it("converts rejected network reads into recoverable results", async () => {
    const error = new TypeError("Failed to fetch");
    const result = await safeRead(Promise.reject(error));
    assert.equal(result.data, null);
    assert.equal(result.error, error);
  });
});
