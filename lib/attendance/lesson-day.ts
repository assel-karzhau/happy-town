import { localDateBoundary } from "../analytics/period";

const DAY_MS = 86_400_000;

/**
 * Bounds of the lesson's calendar day in the school's time zone. Enrollments and assignments are
 * compared by day, so a record created later on the lesson day still counts.
 */
export function lessonDayBounds(lessonDate: Date) {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Aqtau" }).format(lessonDate).split("-").map(Number);
  const start = localDateBoundary(year, month - 1, day);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

export function memberOnDay(row: { startedAt: Date; endedAt: Date | null }, lessonDate: Date) {
  const { start, end } = lessonDayBounds(lessonDate);
  return row.startedAt < end && (!row.endedAt || row.endedAt >= start);
}
