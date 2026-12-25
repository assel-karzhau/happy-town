import assert from "node:assert/strict";
import test from "node:test";
import { LIST_PAGE, listLimit } from "../lib/http/list-limit.ts";

test("list limit from the address bar is always a sane number", () => {
  for (const value of [undefined, "abc", "-5", "0", "1.5", ["100", "200"], "Infinity"]) assert.equal(listLimit(value), LIST_PAGE);
  assert.equal(listLimit("150"), 150);
  assert.equal(listLimit("999999999"), 5000);
});
