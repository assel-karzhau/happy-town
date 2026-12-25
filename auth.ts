import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "./lib/db/prisma";
import type { UserRole } from "./generated/prisma/enums";
import { getToken } from "next-auth/jwt";
import { clientAddress, registerLoginAttempt, registerLoginSuccess } from "./lib/auth/login-rate-limit";
import { createAuthSession, isAuthSessionActive, revokeAuthSession, SESSION_MAX_AGE_SECONDS } from "./lib/auth/session-store";

const credentialsSchema = z.object({
  iin: z.string().transform(value=>value.replace(/\s/g,"")).pipe(z.string().regex(/^\d{12}$/)),
  password: z.string().min(1).max(200),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  providers: [
    Credentials({
      name: "IIN and password",
      credentials: { iin: { type: "text" }, password: { type: "password" } },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) {
          await recordLogin("LOGIN_FAILED", null, "INVALID_INPUT");
          return null;
        }
        const address = clientAddress(request.headers);
        if (!(await registerLoginAttempt(parsed.data.iin, address))) {
          await recordLogin("LOGIN_FAILED", null, "RATE_LIMITED");
          return null;
        }
        const user = await prisma.user.findUnique({
          where: { iin: parsed.data.iin },
          select: { id: true, email: true, firstName: true, lastName: true, role: true, status: true, archivedAt: true, passwordHash: true },
        });
        if (!user?.passwordHash || user.status !== "ACTIVE" || user.archivedAt) {
          await recordLogin("LOGIN_FAILED", user?.id ?? null, "ACCOUNT_UNAVAILABLE");
          return null;
        }
        const valid = await compare(parsed.data.password, user.passwordHash);
        if (!valid) {
          await recordLogin("LOGIN_FAILED", user.id, "INVALID_CREDENTIALS");
          return null;
        }
        await registerLoginSuccess(parsed.data.iin, address);
        await revokePreviousSession(request);
        await recordLogin("LOGIN", user.id, "SUCCESS");
        return { id: user.id, email: user.email, name: `${user.firstName} ${user.lastName}`, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) { token.userId = user.id; token.role = user.role as UserRole; token.sid = await createAuthSession(user.id); return token; }
      // Returning null signs the browser out: the session was revoked or predates server-side sessions.
      return token.sid && await isAuthSessionActive(token.sid) ? token : null;
    },
    session({ session, token }) {
      if (session.user) { session.user.id = String(token.userId ?? token.sub); session.user.role = token.role as UserRole; }
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.sid) await revokeAuthSession(message.token.sid);
    },
  },
});

/** Signing in again from the same browser ends the session it replaces. */
async function revokePreviousSession(request: Request) {
  const secureCookie = request.headers.get("cookie")?.includes("__Secure-authjs.session-token") ?? false;
  const previous = await getToken({ req: request, secret: process.env.AUTH_SECRET, secureCookie });
  if (previous?.sid) await revokeAuthSession(previous.sid);
}

async function recordLogin(action: "LOGIN" | "LOGIN_FAILED", actorUserId: string | null, result: string) {
  try {
    await prisma.auditLog.create({ data: { actorUserId, action, entityType: "Authentication", entityId: actorUserId ?? "credentials", metadata: { result } } });
  } catch (error) {
    console.error("Unable to write authentication audit event", error instanceof Error ? error.message : "Unknown error");
  }
}
