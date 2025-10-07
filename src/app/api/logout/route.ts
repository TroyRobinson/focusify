import { NextResponse } from "next/server";

function doLogout(req: Request) {
  const res = NextResponse.redirect(new URL("/", req.url));
  res.cookies.delete("spotify_tokens");
  res.cookies.delete("spotify_auth_state");
  return res;
}

export async function POST(req: Request) {
  return doLogout(req);
}

export async function GET(req: Request) {
  return doLogout(req);
}
