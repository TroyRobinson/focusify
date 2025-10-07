import { NextResponse } from "next/server";
import { ensureSecrets, getRedirectURI, SPOTIFY_SCOPES } from "@/lib/spotify";

export async function GET(req: Request) {
  ensureSecrets();

  const clientId = process.env.SPOTIFY_CLIENT_ID!;
  const redirectUri = getRedirectURI();
  const state = Math.random().toString(36).slice(2);
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SPOTIFY_SCOPES,
    redirect_uri: redirectUri,
    state,
    show_dialog: "false", // do not force re-consent after the first grant
  });
  const url = `https://accounts.spotify.com/authorize?${params.toString()}`;
  const res = NextResponse.redirect(url);
  res.cookies.set("spotify_auth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 300,
  });
  return res;
}
