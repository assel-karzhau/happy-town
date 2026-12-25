import { NextResponse, type NextRequest } from "next/server";
import { isCrossOriginWrite } from "./lib/http/same-origin";

export function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (isCrossOriginWrite(request.method, request.headers.get("origin"), host)) {
    return NextResponse.json({ ok: false, error: "Запрос с чужого сайта отклонён", code: "FORBIDDEN" }, { status: 403 });
  }
  return NextResponse.next();
}

// /api/auth has its own CSRF token check.
export const config = { matcher: ["/api/((?!auth/).*)"] };
