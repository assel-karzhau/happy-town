import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

test("European demo offline plan has the requested people, groups and learning records", () => {
  const output = execFileSync("./node_modules/.bin/tsx", ["scripts/production-demo-data.ts", "--offline-plan"], { cwd: root, encoding: "utf8" });
  const report = JSON.parse(output);
  assert.equal(report.mode, "offline-plan");
  assert.equal(report.writes, false);
  assert.equal(report.summary.teachers, 2);
  assert.equal(report.summary.guardians, 26);
  assert.equal(report.summary.students, 26);
  assert.equal(report.summary.groups, 4);
  assert.equal(report.summary.teacherAssignments, 4);
  assert.equal(report.summary.parentRelations, 26);
  assert.equal(report.summary.enrollments, 26);
  assert.equal(report.summary.lessons, 16);
  assert.equal(report.summary.attendance, 104);
  assert.equal(report.summary.homeworks, 4);
  assert.equal(report.summary.testResults, 26);
  assert.equal(report.summary.monthlyAssessments, 26);
  assert.equal(report.summary.monthlySkillScores, 104);
  assert.equal(report.summary.teacherReviews, 26);
});

test("European demo plan uses exact group sizes, age bands and unique synthetic identifiers", async () => {
  const { buildEuropeanDemoPlan } = await import("../scripts/european-demo-plan.ts");
  const plan = buildEuropeanDemoPlan();
  const expected = new Map([
    ["Little Explorers", { count: 5, min: 6, max: 8 }],
    ["Young Learners", { count: 7, min: 9, max: 11 }],
    ["English Discoverers", { count: 6, min: 12, max: 14 }],
    ["English Advanced", { count: 8, min: 15, max: 17 }],
  ]);
  for (const group of plan.groups) {
    const rule = expected.get(group.name);
    assert.ok(rule);
    const students = plan.students.filter(item => item.groupKey === group.key);
    assert.equal(students.length, rule.count);
    for (const student of students) {
      const birth = new Date(`${student.dateOfBirth}T00:00:00.000Z`);
      const reference = new Date("2026-09-01T00:00:00.000Z");
      let age = reference.getUTCFullYear() - birth.getUTCFullYear();
      if (reference.getUTCMonth() < birth.getUTCMonth() || (reference.getUTCMonth() === birth.getUTCMonth() && reference.getUTCDate() < birth.getUTCDate())) age--;
      assert.ok(age >= rule.min && age <= rule.max, `${student.firstName} ${student.lastName} age ${age}`);
    }
  }
  const identifiers = [...plan.teachers, ...plan.guardians].map(item => item.iin);
  assert.equal(new Set(identifiers).size, 28);
  assert.ok(identifiers.every(value => /^990000\d{6}$/.test(value)));
});

test("production demo executor is gated and cannot target localhost or log secrets", () => {
  const script = read("scripts/production-demo-data.ts");
  assert.match(script, /PRODUCTION_DEMO_DATABASE_URL/);
  assert.match(script, /Production demo script refuses localhost/);
  assert.match(script, /accepts only a verified Neon hostname/);
  assert.match(script, /EXPECTED_PRODUCTION_DATABASE_FINGERPRINT/);
  assert.match(script, /PRODUCTION_DEMO_BACKUP_REFERENCE/);
  assert.match(script, /INSERT_HT_EURO_DEMO_V1/);
  assert.match(script, /isolationLevel: "Serializable"/);
  assert.match(script, /hash\(teacherPassword, 12\)/);
  assert.match(script, /hash\(parentPassword, 12\)/);
  assert.doesNotMatch(script, /console\.log\([^\n]*(connectionString|teacherPassword|parentPassword)/);
});
