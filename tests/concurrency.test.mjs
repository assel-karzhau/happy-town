import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const body = (source, name) => {
  const start = source.indexOf(`export async function ${name}(`);
  assert.notEqual(start, -1, name);
  return source.slice(start, source.indexOf("\n}\n", start));
};

test("a group is locked before its free places or teacher are checked", async () => {
  for (const [path, name] of [
    ["lib/services/admin-relations.service.ts", "addStudentsToGroup"],
    ["lib/services/admin-relations.service.ts", "assignTeacherToGroup"],
    ["lib/services/student.service.ts", "transferStudent"],
    ["lib/services/management.service.ts", "createStudentWithRelations"],
    ["lib/services/management.service.ts", "updateGroup"],
  ]) {
    const source = body(await read(path), name);
    const lock = source.indexOf("lockGroup(tx"), check = source.indexOf("tx.group.findFirst");
    assert.ok(lock !== -1 && lock < check, `${name} must lock the group first`);
  }
});

test("pages send signed-out visitors to the sign-in form, the API answers with a status", async () => {
  const source = await read("lib/auth/authorization.ts");
  assert.match(source, /requireTeacher = \(\) => requirePageRole\("TEACHER"/);
  assert.match(source, /requireParent = \(\) => requirePageRole\("PARENT"/);
  for (const route of ["actions", "options"]) assert.match(await read(`app/api/teacher/${route}/route.ts`), /requireRole\("TEACHER"\)/);
});
