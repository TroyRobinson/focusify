import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, parseTokens, isExpired, refreshTokens } from "@/lib/spotify";

export async function GET() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  const tokens = parseTokens(raw);
  if (!tokens) return new NextResponse("Unauthorized", { status: 401 });
  let access_token = tokens.access_token;
  let updated = null as null | typeof tokens;
  if (isExpired(tokens)) {
    const refreshed = await refreshTokens(tokens.refresh_token);
    access_token = refreshed.access_token;
    updated = refreshed;
  }
  const res = NextResponse.json({ access_token });
  if (updated) {
    res.cookies.set(COOKIE_NAME, JSON.stringify(updated), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return res;
}
