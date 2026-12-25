import assert from "node:assert/strict";
import test from "node:test";
import { safeRedirectPath } from "../lib/auth/safe-redirect.ts";

test("keeps local paths", () => {
  assert.equal(safeRedirectPath("/admin/students?x=1", "/f"), "/admin/students?x=1");
});

test("rejects every form that leaves the origin", () => {
  for (const value of ["//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "https://evil.test", "evil.test", "/..//evil.test", "", null]) {
    assert.equal(safeRedirectPath(value, "/f"), "/f", JSON.stringify(value));
  }
});
