import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, parseTokens, isExpired, refreshTokens } from "@/lib/spotify";

export async function GET() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  const tokens = parseTokens(raw);
  if (!tokens) return new NextResponse("Unauthorized", { status: 401 });
  let token = tokens.access_token;
  let updated: any = null;
  if (isExpired(tokens)) {
    const refreshed = await refreshTokens(tokens.refresh_token);
    token = refreshed.access_token;
    updated = refreshed;
  }
  const res = await fetch("https://api.spotify.com/v1/me/player", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 204) {
    const out = new NextResponse(null, { status: 204 });
    if (updated) {
      out.cookies.set(COOKIE_NAME, JSON.stringify(updated), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return out;
  }
  const text = await res.text();
  const out = new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("content-type") || "application/json" },
  });
  if (updated) {
    out.cookies.set(COOKIE_NAME, JSON.stringify(updated), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return out;
}
