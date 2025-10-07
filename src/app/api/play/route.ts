import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, parseTokens, isExpired, refreshTokens } from "@/lib/spotify";

export async function POST(req: Request) {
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
  const { context_uri, device_id } = await req.json();
  if (!context_uri) return new NextResponse("Missing context_uri", { status: 400 });
  const params = new URLSearchParams();
  if (device_id) params.set("device_id", device_id);
  const res = await fetch(`https://api.spotify.com/v1/me/player/play?${params.toString()}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ context_uri }),
  });
  if (!res.ok) {
    const text = await res.text();
    return new NextResponse(text || "Failed to start playback", { status: res.status });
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
