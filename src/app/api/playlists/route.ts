import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, parseTokens, isExpired, refreshTokens, spotifyFetchWithToken } from "@/lib/spotify";

export async function GET() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  const tokens = parseTokens(raw);
  if (!tokens) return new NextResponse("Unauthorized", { status: 401 });
  let access = tokens.access_token;
  let updated: any = null;
  if (isExpired(tokens)) {
    const refreshed = await refreshTokens(tokens.refresh_token);
    access = refreshed.access_token;
    updated = refreshed;
  }
  const res = await spotifyFetchWithToken(access, `/me/playlists?limit=50`);
  const bodyText = await res.text();
  const out = new NextResponse(bodyText, {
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
