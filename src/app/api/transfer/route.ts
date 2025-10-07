import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, parseTokens, isExpired, refreshTokens } from "@/lib/spotify";

export async function PUT(req: Request) {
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
  const { device_id, play } = await req.json();
  if (!device_id) return new NextResponse("Missing device_id", { status: 400 });
  const res = await fetch("https://api.spotify.com/v1/me/player", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ device_ids: [device_id], play: !!play }),
  });
  if (!res.ok) {
    const text = await res.text();
    return new NextResponse(text || "Failed to transfer playback", { status: res.status });
  }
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
