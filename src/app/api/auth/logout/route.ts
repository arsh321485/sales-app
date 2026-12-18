import { NextResponse } from "next/server";
import { SESSION_COOKIE, isHttpsRequest, sessionCookieOptions } from "@/lib/auth";

function clearSessionAndRedirect(req: Request) {
  // 303 so form POSTs become a GET to /login (307 would stay on this URL)
  const res = NextResponse.redirect(new URL("/login", req.url), 303);
  res.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(0, isHttpsRequest(req)),
    maxAge: 0,
  });
  return res;
}

/** Form Sign out posts here — clear cookie and send user to login. */
export async function POST(req: Request) {
  return clearSessionAndRedirect(req);
}

export async function GET(req: Request) {
  return clearSessionAndRedirect(req);
}
