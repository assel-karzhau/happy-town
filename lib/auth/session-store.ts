import { prisma } from "../db/prisma";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export async function createAuthSession(userId: string) {
  const now = new Date();
  await prisma.authSession.deleteMany({ where: { userId, expiresAt: { lte: now } } });
  const session = await prisma.authSession.create({
    data: { userId, expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000) },
    select: { id: true },
  });
  return session.id;
}

export async function isAuthSessionActive(id: string) {
  return Boolean(await prisma.authSession.findFirst({ where: { id, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } }));
}

export async function revokeAuthSession(id: string) {
  await prisma.authSession.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
}
