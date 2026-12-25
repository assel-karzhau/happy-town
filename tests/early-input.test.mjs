import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL(`../components/${path}`, import.meta.url), "utf8");

test("text typed while the page is still loading is not lost", async () => {
  const login = await read("login-form.tsx");
  assert.doesNotMatch(login, /value=\{(iin|password)\}/, "the browser must keep the sign-in values");
  assert.match(login, /disabled=\{loading\|\|!ready\}/);
  const reporting = await read("teacher-reporting-workspaces.tsx");
  assert.doesNotMatch(reporting, /<(textarea|input) (?!disabled=\{!ready\})/);
  assert.match(await read("teacher-workflows.tsx"), /<select disabled=\{!ready\} aria-label=\{`\$\{t\("Статус"\)/);
});
