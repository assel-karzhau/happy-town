import type { Prisma } from "../../generated/prisma/client";

/**
 * Makes parallel changes to the same group wait for each other, so that the
 * checks that follow (free places, current teacher) see the latest data.
 * Always lock the group before the students, in this order, to avoid deadlocks.
 */
export async function lockGroup(tx: Prisma.TransactionClient, groupId: string) {
  await tx.$queryRaw`SELECT "id" FROM "groups" WHERE "id" = ${groupId}::uuid FOR NO KEY UPDATE`;
}

export async function lockStudents(tx: Prisma.TransactionClient, studentIds: string[]) {
  for (const id of [...new Set(studentIds)].sort()) await tx.$queryRaw`SELECT "id" FROM "students" WHERE "id" = ${id}::uuid FOR NO KEY UPDATE`;
}
