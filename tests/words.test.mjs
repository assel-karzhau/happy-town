import assert from "node:assert/strict";
import test from "node:test";
import { parseWordLines } from "../lib/words.ts";

test("hyphenated words stay whole and lines without a translation are reported", () => {
  assert.deepEqual(parseWordLines("T-shirt — футболка\nfamily - семья\r\nkind–добрый\nice-cream\n\n"), {
    words: [{ english: "T-shirt", translation: "футболка" }, { english: "family", translation: "семья" }, { english: "kind", translation: "добрый" }],
    invalid: ["ice-cream"],
  });
});
