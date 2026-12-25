import { notFound } from "next/navigation";
import { AppError } from "../errors/app-error";

/** Page data that does not exist, or belongs to someone else, is shown as a 404 page. */
export function notFoundOrThrow(error: unknown): never {
  if (error instanceof AppError && error.status === 404) notFound();
  throw error;
}
