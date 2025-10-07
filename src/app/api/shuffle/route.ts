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
  const { state, device_id } = await req.json().catch(() => ({}));
  if (typeof state !== "boolean") {
    return new NextResponse("Missing body { state: boolean }", { status: 400 });
  }
  const qs = new URLSearchParams();
  qs.set("state", String(state));
  if (device_id) qs.set("device_id", device_id);
  const res = await fetch(`https://api.spotify.com/v1/me/player/shuffle?${qs}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    return new NextResponse(text || "Failed to toggle shuffle", { status: res.status });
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
