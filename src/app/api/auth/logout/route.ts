import { NextResponse } from "next/server";
import { SESSION_COOKIE, isHttpsRequest, sessionCookieOptions } from "@/lib/auth";

function clearSessionAndRedirect(req: Request) {
  const res = NextResponse.redirect(new URL("/login", req.url));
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
