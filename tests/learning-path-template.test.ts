import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveTemplatePathTitle } from "../lib/learning-path-template.ts";

describe("learning roadmap template title handling", () => {
  it("uses the template name when the default title was not edited", () => {
    assert.equal(resolveTemplatePathTitle("برنامه یادگیری جدید", false, "Plan 1"), "Plan 1");
  });

  it("preserves a manually entered title when loading a template", () => {
    assert.equal(resolveTemplatePathTitle("برنامه اختصاصی Network+", true, "Plan 1"), "برنامه اختصاصی Network+");
  });

  it("preserves an intentionally cleared title for validation instead of silently replacing it", () => {
    assert.equal(resolveTemplatePathTitle("", true, "Plan 1"), "");
  });
});
