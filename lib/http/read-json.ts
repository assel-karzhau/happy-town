import { AppError } from "../errors/app-error";

/** Reads a JSON object from the request; anything else is the caller's mistake, not a server error. */
export async function readJsonObject(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new AppError("VALIDATION_ERROR", "Некорректные данные", 400);
  // Handlers validate every field themselves.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return body as Record<string, any>;
}
