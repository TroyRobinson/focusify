const AUTH_BASE = "https://accounts.spotify.com";
const API_BASE = "https://api.spotify.com/v1";

export const SPOTIFY_SCOPES = [
  "user-read-email",
  "playlist-read-private",
  "playlist-read-collaborative",
  "streaming",
  "user-modify-playback-state",
  "user-read-playback-state",
].join(" ");

export function getRedirectURI() {
  // Prefer explicit env if provided to avoid host/protocol mismatches
  if (process.env.SPOTIFY_REDIRECT_URI) {
    return process.env.SPOTIFY_REDIRECT_URI;
  }
  // Fallback: build from the current request host
  const base = process.env.NEXT_PUBLIC_BASE_URL || "http://127.0.0.1:3000";
  return `${base}/api/callback`;
}

export type SpotifyTokens = {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch ms
  scope?: string;
  token_type?: string;
};

export const COOKIE_NAME = "spotify_tokens";
export const STATE_COOKIE = "spotify_auth_state";

export function parseTokens(raw?: string | null) {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SpotifyTokens;
  } catch {
    return null;
  }
}

export function isExpired(tokens: SpotifyTokens) {
  return Date.now() > tokens.expires_at;
}

export async function exchangeCodeForTokens(code: string, redirectUri: string) {
  const clientId = process.env.SPOTIFY_CLIENT_ID!;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET!;
  const body = new URLSearchParams();
  body.set("grant_type", "authorization_code");
  body.set("code", code);
  body.set("redirect_uri", redirectUri);
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);

  const res = await fetch(`${AUTH_BASE}/api/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token exchange failed: ${res.status} ${text}`);
  }
  const json = await res.json();
  const expires_at = Date.now() + (json.expires_in ? json.expires_in * 1000 : 3600_000) - 60_000; // minus 60s buffer
  const tokens: SpotifyTokens = {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at,
    scope: json.scope,
    token_type: json.token_type,
  };
  return tokens;
}

export async function refreshTokens(refreshToken: string) {
  const clientId = process.env.SPOTIFY_CLIENT_ID!;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET!;
  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("refresh_token", refreshToken);
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);

  const res = await fetch(`${AUTH_BASE}/api/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Refresh failed: ${res.status} ${text}`);
  }
  const json = await res.json();
  const expires_at = Date.now() + (json.expires_in ? json.expires_in * 1000 : 3600_000) - 60_000;
  const tokens: SpotifyTokens = {
    access_token: json.access_token,
    refresh_token: json.refresh_token || refreshToken, // may omit new refresh token
    expires_at,
    scope: json.scope,
    token_type: json.token_type,
  };
  return tokens;
}

export async function spotifyFetchWithToken(token: string, path: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": init?.body ? "application/json" : undefined as any,
    },
    cache: "no-store",
  });
  return res;
}

export function ensureSecrets() {
  if (!process.env.SPOTIFY_CLIENT_ID || !process.env.SPOTIFY_CLIENT_SECRET) {
    throw new Error("Missing SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET envs");
  }
}

export { API_BASE };
