import { createHash } from "node:crypto";

export const EUROPEAN_DEMO_MARKER = "HT-EURO-DEMO-V1";
export const EUROPEAN_DEMO_PERIOD = {
  name: "2026-2027 European Demo Year",
  startDate: "2026-09-01",
  endDate: "2027-06-30",
} as const;

type GroupKey = "little" | "young" | "discoverers" | "advanced";

type PersonSeed = {
  studentFirstName: string;
  studentLastName: string;
  guardianFirstName: string;
  guardianLastName: string;
  relationType: "MOTHER" | "FATHER" | "GUARDIAN";
  dateOfBirth: string;
  group: GroupKey;
};

const people: PersonSeed[] = [
  { studentFirstName: "Oliver", studentLastName: "Smith", guardianFirstName: "Hannah", guardianLastName: "Smith", relationType: "MOTHER", dateOfBirth: "2019-03-14", group: "little" },
  { studentFirstName: "Sofia", studentLastName: "Rossi", guardianFirstName: "Marco", guardianLastName: "Rossi", relationType: "FATHER", dateOfBirth: "2018-07-22", group: "little" },
  { studentFirstName: "Lucas", studentLastName: "Martin", guardianFirstName: "Claire", guardianLastName: "Martin", relationType: "MOTHER", dateOfBirth: "2020-01-09", group: "little" },
  { studentFirstName: "Emilia", studentLastName: "Schneider", guardianFirstName: "Anna", guardianLastName: "Schneider", relationType: "MOTHER", dateOfBirth: "2017-11-18", group: "little" },
  { studentFirstName: "Noah", studentLastName: "Fischer", guardianFirstName: "Laura", guardianLastName: "Fischer", relationType: "GUARDIAN", dateOfBirth: "2019-09-03", group: "little" },

  { studentFirstName: "Amelia", studentLastName: "Clarke", guardianFirstName: "James", guardianLastName: "Clarke", relationType: "FATHER", dateOfBirth: "2016-04-11", group: "young" },
  { studentFirstName: "Mateo", studentLastName: "García", guardianFirstName: "Elena", guardianLastName: "García", relationType: "MOTHER", dateOfBirth: "2015-08-27", group: "young" },
  { studentFirstName: "Léa", studentLastName: "Dubois", guardianFirstName: "Julien", guardianLastName: "Dubois", relationType: "FATHER", dateOfBirth: "2017-02-16", group: "young" },
  { studentFirstName: "Mila", studentLastName: "Petrova", guardianFirstName: "Nikolai", guardianLastName: "Petrova", relationType: "FATHER", dateOfBirth: "2014-12-05", group: "young" },
  { studentFirstName: "Finn", studentLastName: "Andersen", guardianFirstName: "Ingrid", guardianLastName: "Andersen", relationType: "MOTHER", dateOfBirth: "2016-09-29", group: "young" },
  { studentFirstName: "Zofia", studentLastName: "Kowalska", guardianFirstName: "Piotr", guardianLastName: "Kowalski", relationType: "FATHER", dateOfBirth: "2015-05-20", group: "young" },
  { studentFirstName: "Dániel", studentLastName: "Kovács", guardianFirstName: "Eszter", guardianLastName: "Kovács", relationType: "MOTHER", dateOfBirth: "2017-06-08", group: "young" },

  { studentFirstName: "Isla", studentLastName: "Campbell", guardianFirstName: "Fiona", guardianLastName: "Campbell", relationType: "MOTHER", dateOfBirth: "2013-10-19", group: "discoverers" },
  { studentFirstName: "Leonardo", studentLastName: "Bianchi", guardianFirstName: "Giulia", guardianLastName: "Bianchi", relationType: "MOTHER", dateOfBirth: "2012-03-25", group: "discoverers" },
  { studentFirstName: "Elise", studentLastName: "Janssen", guardianFirstName: "Thomas", guardianLastName: "Janssen", relationType: "FATHER", dateOfBirth: "2014-01-13", group: "discoverers" },
  { studentFirstName: "Jakub", studentLastName: "Novák", guardianFirstName: "Petra", guardianLastName: "Novák", relationType: "MOTHER", dateOfBirth: "2011-12-02", group: "discoverers" },
  { studentFirstName: "Freja", studentLastName: "Nielsen", guardianFirstName: "Mikkel", guardianLastName: "Nielsen", relationType: "FATHER", dateOfBirth: "2013-07-07", group: "discoverers" },
  { studentFirstName: "Tiago", studentLastName: "Silva", guardianFirstName: "Ana", guardianLastName: "Silva", relationType: "MOTHER", dateOfBirth: "2012-09-30", group: "discoverers" },

  { studentFirstName: "Alice", studentLastName: "Brown", guardianFirstName: "Robert", guardianLastName: "Brown", relationType: "FATHER", dateOfBirth: "2010-05-17", group: "advanced" },
  { studentFirstName: "Maximilian", studentLastName: "Weber", guardianFirstName: "Julia", guardianLastName: "Weber", relationType: "MOTHER", dateOfBirth: "2009-11-23", group: "advanced" },
  { studentFirstName: "Camille", studentLastName: "Bernard", guardianFirstName: "Laurent", guardianLastName: "Bernard", relationType: "FATHER", dateOfBirth: "2011-02-04", group: "advanced" },
  { studentFirstName: "Nora", studentLastName: "Horváth", guardianFirstName: "Katalin", guardianLastName: "Horváth", relationType: "MOTHER", dateOfBirth: "2009-08-15", group: "advanced" },
  { studentFirstName: "Aleksander", studentLastName: "Nowak", guardianFirstName: "Marta", guardianLastName: "Nowak", relationType: "MOTHER", dateOfBirth: "2010-12-28", group: "advanced" },
  { studentFirstName: "Inês", studentLastName: "Ferreira", guardianFirstName: "Miguel", guardianLastName: "Ferreira", relationType: "FATHER", dateOfBirth: "2009-04-09", group: "advanced" },
  { studentFirstName: "Elsa", studentLastName: "Lindström", guardianFirstName: "Karin", guardianLastName: "Lindström", relationType: "MOTHER", dateOfBirth: "2011-06-21", group: "advanced" },
  { studentFirstName: "Marko", studentLastName: "Jovanović", guardianFirstName: "Jelena", guardianLastName: "Jovanović", relationType: "MOTHER", dateOfBirth: "2008-10-12", group: "advanced" },
];

const groupSeeds = {
  little: { name: "Little Explorers", level: "Beginner", capacity: 8, teacher: "emma", schedule: "Monday and Wednesday, 16:00-17:00", dates: ["2026-10-28T16:00:00.000Z", "2026-11-02T16:00:00.000Z", "2026-11-04T16:00:00.000Z", "2026-11-09T16:00:00.000Z"] },
  young: { name: "Young Learners", level: "Elementary", capacity: 10, teacher: "emma", schedule: "Tuesday and Thursday, 16:30-17:30", dates: ["2026-10-29T16:30:00.000Z", "2026-11-03T16:30:00.000Z", "2026-11-05T16:30:00.000Z", "2026-11-10T16:30:00.000Z"] },
  discoverers: { name: "English Discoverers", level: "Pre-Intermediate", capacity: 8, teacher: "sophie", schedule: "Monday and Wednesday, 17:30-18:45", dates: ["2026-10-28T17:30:00.000Z", "2026-11-02T17:30:00.000Z", "2026-11-04T17:30:00.000Z", "2026-11-09T17:30:00.000Z"] },
  advanced: { name: "English Advanced", level: "Intermediate / Upper-Intermediate", capacity: 12, teacher: "sophie", schedule: "Tuesday and Thursday, 18:00-19:30", dates: ["2026-10-29T18:00:00.000Z", "2026-11-03T18:00:00.000Z", "2026-11-05T18:00:00.000Z", "2026-11-10T18:00:00.000Z"] },
} as const;

export function stableUuid(key: string) {
  const hex = createHash("sha256").update(`${EUROPEAN_DEMO_MARKER}:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function syntheticIin(sequence: number) {
  return `990000${String(sequence).padStart(6, "0")}`;
}

export function buildEuropeanDemoPlan() {
  const teachers = [
    { key: "emma", id: stableUuid("teacher:emma"), iin: syntheticIin(1), firstName: "Emma", lastName: "Wilson", email: "emma.wilson@demo.happytown.example", bio: `${EUROPEAN_DEMO_MARKER}: Young learner and beginner English teacher.` },
    { key: "sophie", id: stableUuid("teacher:sophie"), iin: syntheticIin(2), firstName: "Sophie", lastName: "Müller", email: "sophie.mueller@demo.happytown.example", bio: `${EUROPEAN_DEMO_MARKER}: Teen and upper-level English teacher.` },
  ] as const;
  const teacherByKey = new Map(teachers.map(item => [item.key, item]));

  const guardians = people.map((person, index) => ({
    id: stableUuid(`guardian:${index + 1}`),
    iin: syntheticIin(1001 + index),
    firstName: person.guardianFirstName,
    lastName: person.guardianLastName,
    relationType: person.relationType,
    preferredContact: "Email",
  }));

  const students = people.map((person, index) => ({
    id: stableUuid(`student:${index + 1}`),
    firstName: person.studentFirstName,
    lastName: person.studentLastName,
    dateOfBirth: person.dateOfBirth,
    currentLevel: groupSeeds[person.group].level,
    groupKey: person.group,
    guardianId: guardians[index].id,
    relationType: person.relationType,
  }));

  const course = { id: stableUuid("course"), name: "Happy Town European English Programme (Demo)", level: "Beginner to Upper-Intermediate", description: `${EUROPEAN_DEMO_MARKER}: isolated production demo curriculum.` };
  const book = { id: stableUuid("book"), name: "Happy Town European English Demo Workbook", publisher: "Happy Town Demo", author: "Happy Town Academic Team", level: "A0-B2", description: `${EUROPEAN_DEMO_MARKER}: fictional workbook for demo records only.` };
  const period = { id: stableUuid("period"), ...EUROPEAN_DEMO_PERIOD };
  const skills = ["Speaking", "Listening", "Reading", "Writing"].map((name, index) => ({ id: stableUuid(`skill:${name.toLowerCase()}`), code: `EU_DEMO_${name.toUpperCase()}`, name, orderOffset: index, description: `${EUROPEAN_DEMO_MARKER}: demo ${name.toLowerCase()} score.` }));

  const groups = (Object.entries(groupSeeds) as Array<[GroupKey, (typeof groupSeeds)[GroupKey]]>).map(([key, seed], index) => {
    const teacher = teacherByKey.get(seed.teacher)!;
    const unitId = stableUuid(`unit:${key}`);
    const topicId = stableUuid(`topic:${key}`);
    return {
      key,
      id: stableUuid(`group:${key}`),
      name: seed.name,
      level: seed.level,
      capacity: seed.capacity,
      schedule: seed.schedule,
      teacherId: teacher.id,
      unitId,
      topicId,
      unit: { id: unitId, name: `${seed.level} Foundations`, order: index + 1, description: `${EUROPEAN_DEMO_MARKER}: ${seed.name} curriculum unit.` },
      topic: { id: topicId, name: `${seed.level} Communication`, order: 1, grammarGoals: "Age-appropriate sentence patterns and question forms", vocabularyGoals: "Everyday communication and classroom vocabulary" },
      lessonDates: [...seed.dates],
    };
  });
  const groupByKey = new Map(groups.map(item => [item.key, item]));

  const relations = students.map((student, index) => ({ id: stableUuid(`relation:${index + 1}`), parentId: student.guardianId, studentId: student.id, relationType: student.relationType }));
  const enrollments = students.map((student, index) => ({ id: stableUuid(`enrollment:${index + 1}`), studentId: student.id, groupId: groupByKey.get(student.groupKey)!.id }));
  const teacherAssignments = groups.map(group => ({ id: stableUuid(`teacher-assignment:${group.key}`), teacherId: group.teacherId, groupId: group.id }));

  const lessons = groups.flatMap(group => group.lessonDates.map((lessonDate, index) => ({
    id: stableUuid(`lesson:${group.key}:${index + 1}`), groupId: group.id, bookId: book.id, unitId: group.unitId, topicId: group.topicId, teacherId: group.teacherId, academicPeriodId: period.id, lessonDate,
    title: ["Welcome and introductions", "Everyday communication", "Vocabulary in context", "Progress review"][index],
    studiedContent: ["Introductions and classroom language", "Questions, answers and speaking practice", "Topic vocabulary and guided reading", "Review activities and formative assessment"][index],
    grammar: ["Subject pronouns and be", "Present simple questions", "Adjectives and common collocations", "Revision of current structures"][index],
    parentComment: "Please review the lesson vocabulary for ten minutes.",
  })));

  const attendance = lessons.flatMap((lesson, lessonIndex) => students.filter(student => groupByKey.get(student.groupKey)!.id === lesson.groupId).map((student, studentIndex) => ({
    id: stableUuid(`attendance:${lesson.id}:${student.id}`), lessonId: lesson.id, studentId: student.id, markedById: groupByKey.get(student.groupKey)!.teacherId,
    status: (studentIndex + lessonIndex) % 17 === 0 ? "ABSENT" : (studentIndex + lessonIndex) % 9 === 0 ? "LATE" : "PRESENT",
    comment: (studentIndex + lessonIndex) % 17 === 0 ? "Family notified the school." : null,
  })));

  const homeworks = groups.map(group => {
    const lastLesson = lessons.filter(lesson => lesson.groupId === group.id).at(-1)!;
    return { id: stableUuid(`homework:${group.key}`), lessonId: lastLesson.id, groupId: group.id, title: `${group.level} vocabulary practice`, bookId: book.id, bookName: book.name, page: "12-13", exercises: "1-4", description: "Review the lesson vocabulary and write five original sentences.", dueDate: group.key === "little" || group.key === "discoverers" ? "2026-11-11" : "2026-11-12", createdById: group.teacherId };
  });
  const homeworkStatuses = students.map((student, index) => {
    const group = groupByKey.get(student.groupKey)!;
    const homework = homeworks.find(item => item.groupId === group.id)!;
    return { id: stableUuid(`homework-status:${student.id}`), homeworkId: homework.id, studentId: student.id, status: index % 8 === 0 ? "PARTIALLY_COMPLETED" : "CHECKED", teacherComment: index % 8 === 0 ? "Good start; please complete the final exercise." : "Completed carefully.", checkedById: group.teacherId };
  });

  const tests = groups.map(group => ({ id: stableUuid(`test:${group.key}`), groupId: group.id, unitId: group.unitId, title: `${group.level} November Progress Check`, testDate: group.key === "little" || group.key === "discoverers" ? "2026-11-09" : "2026-11-10", maxScore: "40", createdById: group.teacherId }));
  const testResults = students.map((student, index) => {
    const group = groupByKey.get(student.groupKey)!;
    const test = tests.find(item => item.groupId === group.id)!;
    return { id: stableUuid(`test-result:${student.id}`), testId: test.id, studentId: student.id, score: String(29 + (index % 10)), maxScore: "40", teacherComment: index % 5 === 0 ? "Good progress; practise accuracy in longer answers." : "Confident progress across the unit.", assessedById: group.teacherId };
  });

  const assessments = students.map((student, index) => {
    const group = groupByKey.get(student.groupKey)!;
    return { id: stableUuid(`assessment:${student.id}`), studentId: student.id, groupId: group.id, teacherId: group.teacherId, academicPeriodId: period.id, year: 2026, month: 11, scores: skills.map((skill, skillIndex) => ({ id: stableUuid(`monthly-score:${student.id}:${skill.code}`), skillCategoryId: skill.id, score: 7 + ((index + skillIndex) % 3), teacherComment: "Steady progress demonstrated in class activities." })) };
  });
  const reviews = students.map((student, index) => {
    const group = groupByKey.get(student.groupKey)!;
    return { id: stableUuid(`review:${student.id}`), studentId: student.id, groupId: group.id, teacherId: group.teacherId, academicPeriodId: period.id, year: 2026, month: 11, achievements: "Participates positively and uses new vocabulary with growing confidence.", improvements: index % 2 ? "Continue developing writing accuracy." : "Practise speaking in complete sentences.", recommendations: "Read or listen to English for ten minutes on four days each week.", generalComment: "A positive start to the academic year with consistent engagement.", progressLevel: index % 7 === 0 ? "SIGNIFICANT" : "STABLE" };
  });
  const history = students.flatMap((student, index) => {
    const group = groupByKey.get(student.groupKey)!;
    return [
      { id: stableUuid(`history:parent:${student.id}`), studentId: student.id, eventType: "PARENT_LINKED", eventDate: "2026-09-01T09:00:00.000Z", groupId: null, teacherId: null, bookId: null, title: "Demo guardian linked", description: EUROPEAN_DEMO_MARKER },
      { id: stableUuid(`history:enrollment:${student.id}`), studentId: student.id, eventType: "GROUP_ENROLLED", eventDate: "2026-09-07T09:00:00.000Z", groupId: group.id, teacherId: group.teacherId, bookId: book.id, title: `Enrolled in ${group.name}`, description: `${EUROPEAN_DEMO_MARKER}: initial demo enrollment ${index + 1}.` },
    ];
  });

  return { marker: EUROPEAN_DEMO_MARKER, teachers, guardians, students, course, book, period, skills, groups, relations, enrollments, teacherAssignments, lessons, attendance, homeworks, homeworkStatuses, tests, testResults, assessments, reviews, history };
}

export function summarizeEuropeanDemoPlan() {
  const plan = buildEuropeanDemoPlan();
  return {
    marker: plan.marker,
    teachers: plan.teachers.length,
    guardians: plan.guardians.length,
    students: plan.students.length,
    groups: plan.groups.length,
    teacherAssignments: plan.teacherAssignments.length,
    parentRelations: plan.relations.length,
    enrollments: plan.enrollments.length,
    lessons: plan.lessons.length,
    attendance: plan.attendance.length,
    homeworks: plan.homeworks.length,
    homeworkStatuses: plan.homeworkStatuses.length,
    tests: plan.tests.length,
    testResults: plan.testResults.length,
    monthlyAssessments: plan.assessments.length,
    monthlySkillScores: plan.assessments.reduce((sum, item) => sum + item.scores.length, 0),
    teacherReviews: plan.reviews.length,
    historyEvents: plan.history.length,
  };
}
