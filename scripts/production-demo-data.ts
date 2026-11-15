import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { buildEuropeanDemoPlan, stableUuid, summarizeEuropeanDemoPlan } from "./european-demo-plan";

const CONNECTION_TIMEOUT_MS = 10_000;
const QUERY_TIMEOUT_MS = 20_000;
const TRANSACTION_TIMEOUT_MS = 120_000;
const APPLY_CONFIRMATION = "INSERT_HT_EURO_DEMO_V1";

type Mode = "offline-plan" | "dry-run" | "apply";

function modeFromArgs(): Mode {
  const args = new Set(process.argv.slice(2));
  if (args.has("--apply")) return "apply";
  if (args.has("--offline-plan")) return "offline-plan";
  return "dry-run";
}

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function connectionInfo(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("PRODUCTION_DEMO_DATABASE_URL is not a valid URL");
  }
  const hostname = url.hostname.toLowerCase();
  if (["localhost", "127.0.0.1", "::1"].includes(hostname)) throw new Error("Production demo script refuses localhost");
  if (!(hostname === "neon.tech" || hostname.endsWith(".neon.tech"))) throw new Error("Production demo script accepts only a verified Neon hostname");
  const fingerprint = createHash("sha256").update(`${hostname}|${url.pathname}|${url.username}`).digest("hex").slice(0, 16);
  return { hostname, fingerprint, pooled: hostname.includes("pooler") };
}

function createClient(connectionString: string) {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      statement_timeout: QUERY_TIMEOUT_MS,
      query_timeout: QUERY_TIMEOUT_MS,
      idleTimeoutMillis: 5_000,
      allowExitOnIdle: true,
      max: 3,
    }),
  });
}

function safeMessage(error: unknown) {
  return (error instanceof Error ? error.message : "Unknown error")
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted database URL]")
    .replace(/\b\d{12}\b/g, "[redacted demo identifier]");
}

function expectedIds() {
  const plan = buildEuropeanDemoPlan();
  return {
    users: [...plan.teachers.map(item => item.id), ...plan.guardians.map(item => item.id)],
    teacherProfiles: plan.teachers.map(item => stableUuid(`teacher-profile:${item.key}`)),
    parentProfiles: plan.guardians.map((_, index) => stableUuid(`parent-profile:${index + 1}`)),
    students: plan.students.map(item => item.id),
    courses: [plan.course.id], books: [plan.book.id], courseBooks: [stableUuid("course-book")],
    units: plan.groups.map(item => item.unit.id), topics: plan.groups.map(item => item.topic.id), periods: [plan.period.id],
    skills: plan.skills.map(item => item.id), courseSkills: plan.skills.map(item => stableUuid(`course-skill:${item.code}`)),
    groups: plan.groups.map(item => item.id), teacherAssignments: plan.teacherAssignments.map(item => item.id),
    enrollments: plan.enrollments.map(item => item.id), relations: plan.relations.map(item => item.id),
    lessons: plan.lessons.map(item => item.id), attendance: plan.attendance.map(item => item.id),
    homeworks: plan.homeworks.map(item => item.id), homeworkStatuses: plan.homeworkStatuses.map(item => item.id),
    tests: plan.tests.map(item => item.id), testResults: plan.testResults.map(item => item.id),
    assessments: plan.assessments.map(item => item.id), monthlyScores: plan.assessments.flatMap(item => item.scores.map(score => score.id)),
    reviews: plan.reviews.map(item => item.id), history: plan.history.map(item => item.id), auditLogs: [stableUuid("audit-log")],
  };
}

async function inspect(client: PrismaClient) {
  const plan = buildEuropeanDemoPlan();
  const ids = expectedIds();
  const [databaseMeta, migrationMeta, existingTotals, idCounts, iinConflicts, emailConflicts, groupNameConflicts, curriculumConflicts, periodConflict, studentConflicts, skillConflicts] = await Promise.all([
    client.$queryRaw<Array<{ database: string; user_name: string; version: string }>>`SELECT current_database() AS database, current_user AS user_name, version() AS version`,
    client.$queryRaw<Array<{ total: bigint; applied: bigint; failed: bigint }>>`SELECT count(*)::bigint AS total, count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::bigint AS applied, count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::bigint AS failed FROM public._prisma_migrations`,
    Promise.all([client.user.count(), client.student.count(), client.group.count(), client.lesson.count(), client.attendance.count(), client.homework.count(), client.test.count(), client.teacherReview.count()]),
    Promise.all([
      client.user.count({ where: { id: { in: ids.users } } }), client.teacherProfile.count({ where: { id: { in: ids.teacherProfiles } } }), client.parentProfile.count({ where: { id: { in: ids.parentProfiles } } }),
      client.student.count({ where: { id: { in: ids.students } } }), client.course.count({ where: { id: { in: ids.courses } } }), client.book.count({ where: { id: { in: ids.books } } }), client.courseBook.count({ where: { id: { in: ids.courseBooks } } }),
      client.unit.count({ where: { id: { in: ids.units } } }), client.topic.count({ where: { id: { in: ids.topics } } }), client.academicPeriod.count({ where: { id: { in: ids.periods } } }),
      client.skillCategory.count({ where: { id: { in: ids.skills } } }), client.courseSkillCategory.count({ where: { id: { in: ids.courseSkills } } }), client.group.count({ where: { id: { in: ids.groups } } }),
      client.teacherGroupAssignment.count({ where: { id: { in: ids.teacherAssignments } } }), client.studentGroupEnrollment.count({ where: { id: { in: ids.enrollments } } }), client.parentStudentRelation.count({ where: { id: { in: ids.relations } } }),
      client.lesson.count({ where: { id: { in: ids.lessons } } }), client.attendance.count({ where: { id: { in: ids.attendance } } }), client.homework.count({ where: { id: { in: ids.homeworks } } }),
      client.studentHomeworkStatus.count({ where: { id: { in: ids.homeworkStatuses } } }), client.test.count({ where: { id: { in: ids.tests } } }), client.testResult.count({ where: { id: { in: ids.testResults } } }),
      client.monthlyAssessment.count({ where: { id: { in: ids.assessments } } }), client.monthlySkillScore.count({ where: { id: { in: ids.monthlyScores } } }), client.teacherReview.count({ where: { id: { in: ids.reviews } } }),
      client.learningHistoryEvent.count({ where: { id: { in: ids.history } } }), client.auditLog.count({ where: { id: { in: ids.auditLogs } } }),
    ]),
    client.user.findMany({ where: { iin: { in: [...plan.teachers.map(item => item.iin), ...plan.guardians.map(item => item.iin)] }, id: { notIn: ids.users } }, select: { role: true } }),
    client.user.findMany({ where: { email: { in: plan.teachers.map(item => item.email) }, id: { notIn: ids.users } }, select: { role: true } }),
    client.group.findMany({ where: { name: { in: plan.groups.map(item => item.name) }, id: { notIn: ids.groups } }, select: { name: true } }),
    Promise.all([client.course.findFirst({ where: { name: plan.course.name, id: { not: plan.course.id } }, select: { id: true } }), client.book.findFirst({ where: { name: plan.book.name, publisher: plan.book.publisher, id: { not: plan.book.id } }, select: { id: true } })]),
    client.academicPeriod.findFirst({ where: { name: plan.period.name, startDate: new Date(plan.period.startDate), endDate: new Date(plan.period.endDate), id: { not: plan.period.id } }, select: { id: true } }),
    client.student.findMany({ where: { OR: plan.students.map(item => ({ firstName: item.firstName, lastName: item.lastName, dateOfBirth: new Date(item.dateOfBirth) })), id: { notIn: ids.students } }, select: { id: true } }),
    client.skillCategory.findMany({ where: { code: { in: plan.skills.map(item => item.code) }, id: { notIn: ids.skills } }, select: { code: true } }),
  ]);

  const expectedCounts = Object.values(ids).map(item => item.length);
  const existingDemoRows = idCounts.reduce((sum, count) => sum + count, 0);
  const expectedDemoRows = expectedCounts.reduce((sum, count) => sum + count, 0);
  const fullDatasetPresent = idCounts.every((count, index) => count === expectedCounts[index]);
  const conflicts = {
    iins: iinConflicts.length,
    emails: emailConflicts.length,
    groupNames: groupNameConflicts.length,
    curriculum: curriculumConflicts.filter(Boolean).length,
    academicPeriod: periodConflict ? 1 : 0,
    matchingStudents: studentConflicts.length,
    skillCodes: skillConflicts.length,
  };
  const conflictCount = Object.values(conflicts).reduce((sum, count) => sum + count, 0);
  if (existingDemoRows > 0 && !fullDatasetPresent) throw new Error(`Partial ${plan.marker} dataset detected (${existingDemoRows}/${expectedDemoRows} deterministic rows); refusing to continue`);
  if (!fullDatasetPresent && conflictCount > 0) throw new Error(`Production conflicts detected (${conflictCount}); no writes are allowed until reviewed`);
  if (fullDatasetPresent) {
    const [users, groups, assignments, enrollments, relations] = await Promise.all([
      client.user.findMany({ where: { id: { in: ids.users } }, select: { id: true, iin: true, role: true, status: true, archivedAt: true } }),
      client.group.findMany({ where: { id: { in: ids.groups } }, select: { id: true, name: true, archivedAt: true } }),
      client.teacherGroupAssignment.findMany({ where: { id: { in: ids.teacherAssignments } }, select: { id: true, teacherId: true, groupId: true, isCurrent: true, endedAt: true } }),
      client.studentGroupEnrollment.findMany({ where: { id: { in: ids.enrollments } }, select: { id: true, studentId: true, groupId: true, status: true, endedAt: true } }),
      client.parentStudentRelation.findMany({ where: { id: { in: ids.relations } }, select: { id: true, parentId: true, studentId: true, relationType: true, isPrimary: true, archivedAt: true } }),
    ]);
    const usersById = new Map(users.map(item => [item.id, item]));
    const groupsById = new Map(groups.map(item => [item.id, item]));
    const assignmentsById = new Map(assignments.map(item => [item.id, item]));
    const enrollmentsById = new Map(enrollments.map(item => [item.id, item]));
    const relationsById = new Map(relations.map(item => [item.id, item]));
    const usersValid = [...plan.teachers.map(item => ({ ...item, role: "TEACHER" })), ...plan.guardians.map(item => ({ ...item, role: "PARENT" }))].every(expected => {
      const actual = usersById.get(expected.id);
      return actual?.iin === expected.iin && actual.role === expected.role && actual.status === "ACTIVE" && !actual.archivedAt;
    });
    const groupsValid = plan.groups.every(expected => { const actual = groupsById.get(expected.id); return actual?.name === expected.name && !actual.archivedAt; });
    const assignmentsValid = plan.teacherAssignments.every(expected => { const actual = assignmentsById.get(expected.id); return actual?.teacherId === expected.teacherId && actual.groupId === expected.groupId && actual.isCurrent && !actual.endedAt; });
    const enrollmentsValid = plan.enrollments.every(expected => { const actual = enrollmentsById.get(expected.id); return actual?.studentId === expected.studentId && actual.groupId === expected.groupId && actual.status === "ACTIVE" && !actual.endedAt; });
    const relationsValid = plan.relations.every(expected => { const actual = relationsById.get(expected.id); return actual?.parentId === expected.parentId && actual.studentId === expected.studentId && actual.relationType === expected.relationType && actual.isPrimary && !actual.archivedAt; });
    if (!usersValid || !groupsValid || !assignmentsValid || !enrollmentsValid || !relationsValid) throw new Error(`Existing ${plan.marker} rows failed relationship or identity validation; refusing to continue`);
  }

  return {
    database: { fingerprintOnly: true, postgres: databaseMeta[0]?.version.includes("PostgreSQL") ?? false },
    migrations: { total: Number(migrationMeta[0]?.total ?? 0), applied: Number(migrationMeta[0]?.applied ?? 0), failed: Number(migrationMeta[0]?.failed ?? 0) },
    existingProduction: { users: existingTotals[0], students: existingTotals[1], groups: existingTotals[2], lessons: existingTotals[3], attendance: existingTotals[4], homeworks: existingTotals[5], tests: existingTotals[6], reviews: existingTotals[7] },
    demo: { expectedRows: expectedDemoRows, existingRows: existingDemoRows, alreadyApplied: fullDatasetPresent, conflicts },
  };
}

async function insert(client: PrismaClient, teacherPassword: string, parentPassword: string, backupReference: string) {
  const plan = buildEuropeanDemoPlan();
  const [teacherPasswordHash, parentPasswordHash] = await Promise.all([hash(teacherPassword, 12), hash(parentPassword, 12)]);
  await client.$transaction(async tx => {
    const maxSkillOrder = (await tx.skillCategory.aggregate({ _max: { order: true } }))._max.order ?? 0;
    await tx.course.create({ data: { id: plan.course.id, name: plan.course.name, level: plan.course.level, description: plan.course.description } });
    await tx.book.create({ data: { id: plan.book.id, name: plan.book.name, author: plan.book.author, publisher: plan.book.publisher, level: plan.book.level, description: plan.book.description } });
    await tx.courseBook.create({ data: { id: stableUuid("course-book"), courseId: plan.course.id, bookId: plan.book.id, isPrimary: true } });
    await tx.academicPeriod.create({ data: { id: plan.period.id, name: plan.period.name, type: "ACADEMIC_YEAR", startDate: new Date(plan.period.startDate), endDate: new Date(plan.period.endDate), status: "CURRENT", isCurrent: false } });
    await tx.skillCategory.createMany({ data: plan.skills.map((item, index) => ({ id: item.id, code: item.code, name: item.name, description: item.description, order: maxSkillOrder + index + 1 })) });
    await tx.courseSkillCategory.createMany({ data: plan.skills.map((item, index) => ({ id: stableUuid(`course-skill:${item.code}`), courseId: plan.course.id, skillCategoryId: item.id, order: index + 1 })) });
    await tx.unit.createMany({ data: plan.groups.map(item => ({ id: item.unit.id, bookId: plan.book.id, name: item.unit.name, description: item.unit.description, order: item.unit.order })) });
    await tx.topic.createMany({ data: plan.groups.map(item => ({ id: item.topic.id, unitId: item.unitId, name: item.topic.name, grammarGoals: item.topic.grammarGoals, vocabularyGoals: item.topic.vocabularyGoals, order: item.topic.order })) });
    for (const teacher of plan.teachers) await tx.user.create({ data: { id: teacher.id, iin: teacher.iin, email: teacher.email, firstName: teacher.firstName, lastName: teacher.lastName, role: "TEACHER", status: "ACTIVE", passwordHash: teacherPasswordHash, teacherProfile: { create: { id: stableUuid(`teacher-profile:${teacher.key}`), bio: teacher.bio, hiredAt: new Date("2026-09-01") } } } });
    for (const [index, guardian] of plan.guardians.entries()) await tx.user.create({ data: { id: guardian.id, iin: guardian.iin, firstName: guardian.firstName, lastName: guardian.lastName, role: "PARENT", status: "ACTIVE", passwordHash: parentPasswordHash, parentProfile: { create: { id: stableUuid(`parent-profile:${index + 1}`), preferredContact: guardian.preferredContact } } } });
    await tx.student.createMany({ data: plan.students.map(item => ({ id: item.id, firstName: item.firstName, lastName: item.lastName, dateOfBirth: new Date(item.dateOfBirth), startedAt: new Date("2026-09-07"), status: "ACTIVE", currentLevel: item.currentLevel, note: `${plan.marker}: fictional European demo student.` })) });
    await tx.group.createMany({ data: plan.groups.map(item => ({ id: item.id, name: item.name, level: item.level, courseId: plan.course.id, bookId: plan.book.id, academicPeriodId: plan.period.id, capacity: item.capacity, startDate: new Date("2026-09-07"), status: "ACTIVE", note: `${plan.marker}; schedule: ${item.schedule}` })) });
    await tx.parentStudentRelation.createMany({ data: plan.relations.map(item => ({ ...item, isPrimary: true })) });
    await tx.teacherGroupAssignment.createMany({ data: plan.teacherAssignments.map(item => ({ ...item, startedAt: new Date("2026-09-01"), isCurrent: true })) });
    await tx.studentGroupEnrollment.createMany({ data: plan.enrollments.map(item => ({ ...item, startedAt: new Date("2026-09-07"), status: "ACTIVE" })) });
    await tx.lesson.createMany({ data: plan.lessons.map(item => ({ ...item, lessonDate: new Date(item.lessonDate), lessonType: "REGULAR", status: "COMPLETED" })) });
    await tx.attendance.createMany({ data: plan.attendance.map(item => ({ ...item, status: item.status as "PRESENT" | "ABSENT" | "LATE" })) });
    await tx.homework.createMany({ data: plan.homeworks.map(item => ({ ...item, dueDate: new Date(item.dueDate) })) });
    await tx.studentHomeworkStatus.createMany({ data: plan.homeworkStatuses.map(item => ({ ...item, status: item.status as "CHECKED" | "PARTIALLY_COMPLETED", checkedAt: new Date("2026-11-14T12:00:00.000Z") })) });
    await tx.test.createMany({ data: plan.tests.map(item => ({ ...item, testDate: new Date(item.testDate), status: "COMPLETED" })) });
    await tx.testResult.createMany({ data: plan.testResults });
    await tx.monthlyAssessment.createMany({ data: plan.assessments.map(item => ({ id: item.id, studentId: item.studentId, groupId: item.groupId, teacherId: item.teacherId, academicPeriodId: item.academicPeriodId, year: item.year, month: item.month, status: "PUBLISHED", publishedAt: new Date("2026-11-14T12:00:00.000Z") })) });
    await tx.monthlySkillScore.createMany({ data: plan.assessments.flatMap(item => item.scores.map(score => ({ ...score, assessmentId: item.id }))) });
    await tx.teacherReview.createMany({ data: plan.reviews.map(item => ({ ...item, progressLevel: item.progressLevel as "SIGNIFICANT" | "STABLE", status: "PUBLISHED", publishedAt: new Date("2026-11-14T12:00:00.000Z") })) });
    await tx.learningHistoryEvent.createMany({ data: plan.history.map(item => ({ ...item, eventType: item.eventType as "PARENT_LINKED" | "GROUP_ENROLLED", eventDate: new Date(item.eventDate) })) });
    await tx.auditLog.create({ data: { id: stableUuid("audit-log"), action: "CREATE", entityType: "ProductionDemoDataset", entityId: plan.marker, metadata: { marker: plan.marker, backupReference, summary: summarizeEuropeanDemoPlan() } } });
  }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: TRANSACTION_TIMEOUT_MS });
}

async function main() {
  const mode = modeFromArgs();
  if (mode === "offline-plan") {
    console.log(JSON.stringify({ mode, writes: false, summary: summarizeEuropeanDemoPlan() }, null, 2));
    return;
  }
  const connectionString = required("PRODUCTION_DEMO_DATABASE_URL");
  const target = connectionInfo(connectionString);
  const client = createClient(connectionString);
  try {
    const inspection = await inspect(client);
    const report = { mode, writes: mode === "apply", target: { provider: "Neon", fingerprint: target.fingerprint, pooled: target.pooled }, ...inspection, planned: summarizeEuropeanDemoPlan() };
    if (inspection.migrations.failed > 0) throw new Error("Production has an unfinished migration; refusing to continue");
    if (mode === "dry-run") {
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    if (inspection.demo.alreadyApplied) {
      console.log(JSON.stringify({ ...report, result: "already-applied-no-op" }, null, 2));
      return;
    }
    if (process.env.PRODUCTION_DEMO_WRITE_APPROVED !== APPLY_CONFIRMATION) throw new Error(`PRODUCTION_DEMO_WRITE_APPROVED must equal ${APPLY_CONFIRMATION}`);
    if (required("EXPECTED_PRODUCTION_DATABASE_FINGERPRINT") !== target.fingerprint) throw new Error("Expected production database fingerprint does not match the connected Neon database");
    const backupReference = required("PRODUCTION_DEMO_BACKUP_REFERENCE");
    if (backupReference.length < 8) throw new Error("PRODUCTION_DEMO_BACKUP_REFERENCE must identify a verified Neon restore point or branch");
    const teacherPassword = required("EURO_DEMO_TEACHER_PASSWORD");
    const parentPassword = required("EURO_DEMO_PARENT_PASSWORD");
    if (teacherPassword.length < 14 || parentPassword.length < 14) throw new Error("Demo passwords must contain at least 14 characters");
    await insert(client, teacherPassword, parentPassword, backupReference);
    const verification = await inspect(client);
    if (!verification.demo.alreadyApplied) throw new Error("Post-insert verification failed");
    console.log(JSON.stringify({ ...report, result: "inserted-and-verified", inserted: summarizeEuropeanDemoPlan() }, null, 2));
  } finally {
    await client.$disconnect();
  }
}

main().catch(error => {
  console.error(`[production-demo] ${safeMessage(error)}`);
  process.exitCode = 1;
});
