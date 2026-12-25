import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

test("only JSON objects are accepted as request bodies", () => {
  const output = execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", `
    const { readJsonObject } = await import('./lib/http/read-json.ts');
    const read = body => readJsonObject(new Request('http://x.test', { method: 'POST', body })).then(value => value, error => error.status);
    console.log(JSON.stringify(await Promise.all(['{"a":1}', 'null', '[]', '"x"', '{', ''].map(read))));
  `], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(output), [{ a: 1 }, 400, 400, 400, 400, 400]);
});
