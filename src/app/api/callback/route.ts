import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeCodeForTokens, getRedirectURI } from "@/lib/spotify";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const error = searchParams.get("error");
  if (error) {
    return new NextResponse(`Spotify auth error: ${error}`, { status: 400 });
  }
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const store = await cookies();
  const expected = store.get("spotify_auth_state")?.value;
  const isProd = process.env.NODE_ENV === "production";
  if (!code) {
    return new NextResponse("Missing code", { status: 400 });
  }
  if (isProd) {
    if (!state || !expected || state !== expected) {
      return new NextResponse("Invalid state or code", { status: 400 });
    }
  }
  try {
    const redirectUri = getRedirectURI();
    const tokens = await exchangeCodeForTokens(code, redirectUri);
    const res = NextResponse.redirect(new URL("/", req.url));
    // Clear state cookie and set token cookie on the response
    res.cookies.delete("spotify_auth_state");
    res.cookies.set("spotify_tokens", JSON.stringify(tokens), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (e: any) {
    return new NextResponse(e?.message || "Token exchange failed", { status: 500 });
  }
}
