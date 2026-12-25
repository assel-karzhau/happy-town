import assert from "node:assert/strict";
import test from "node:test";
import { isCrossOriginWrite } from "../lib/http/same-origin.ts";

test("only writes coming from another origin are rejected", () => {
  assert.equal(isCrossOriginWrite("POST", "http://evil.test", "app.test"), true);
  assert.equal(isCrossOriginWrite("DELETE", "null", "app.test"), true);
  assert.equal(isCrossOriginWrite("POST", "https://app.test", "app.test"), false);
  assert.equal(isCrossOriginWrite("POST", null, "app.test"), false);
  assert.equal(isCrossOriginWrite("GET", "http://evil.test", "app.test"), false);
});
