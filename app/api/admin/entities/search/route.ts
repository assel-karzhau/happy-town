import { readJsonObject } from "../../../../../lib/http/read-json";
import { z } from "zod";
import { requireAdmin } from "../../../../../lib/auth/authorization";
import { apiError } from "../../../../../lib/http/api-response";
import { listAdminEntities } from "../../../../../lib/repositories/admin.repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const searchSchema = z.object({
  kind: z.enum(["parents", "teachers", "students", "groups"]),
  query: z.string().max(200).default(""),
  status: z.enum(["active", "archived"]).default("active"),
  sort: z.enum(["newest", "name"]).default("newest"),
  page: z.number().int().min(1).max(100000).default(1),
  pageSize: z.number().int().min(1).max(50).default(8),
});

// POST keeps the search text (names, emails, phones) out of URLs and access logs.
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const { kind, ...options } = searchSchema.parse(await readJsonObject(request));
    return Response.json({ ok: true, ...(await listAdminEntities(kind, options)) }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
