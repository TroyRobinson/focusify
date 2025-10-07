"use client";

import React from "react";

type Playlist = {
  id: string;
  name: string;
  images?: { url: string }[];
  uri: string;
};

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: any;
  }
}

export default function SpotifyPage() {
  const [isAuthed, setIsAuthed] = React.useState<boolean | null>(null);
  const [playlists, setPlaylists] = React.useState<Playlist[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [deviceId, setDeviceId] = React.useState<string | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const playerRef = React.useRef<any>(null);
  const [shuffle, setShuffle] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        // probe for access token (401 => not authed)
        const tokenRes = await fetch("/api/access-token");
        if (!tokenRes.ok) {
          setIsAuthed(false);
          return;
        }
        setIsAuthed(true);
        await loadWebPlaybackSDK();
        await fetchAndSetPlaylists();
      } catch (e: any) {
        setError(e?.message || "Failed to initialize");
      }
    }
    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  async function fetchAndSetPlaylists() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/playlists");
      if (!res.ok) throw new Error("Failed to load playlists");
      const data = await res.json();
      const items = (data.items || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        images: p.images,
        uri: p.uri,
      }));
      setPlaylists(items);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchPlayerState() {
    try {
      const res = await fetch("/api/player");
      if (res.status === 204) return; // no active device/state
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data?.shuffle_state === "boolean") setShuffle(data.shuffle_state);
      if (typeof data?.is_playing === "boolean") setIsPlaying(data.is_playing);
    } catch {}
  }

  async function loadWebPlaybackSDK() {
    if (window.Spotify) return; // already loaded
    // Assign the ready handler before injecting the script to avoid race conditions
    window.onSpotifyWebPlaybackSDKReady = async () => {
      const player = new window.Spotify.Player({
        name: "Focusify Web Player",
        getOAuthToken: async (cb: (token: string) => void) => {
          try {
            const r = await fetch("/api/access-token");
            if (!r.ok) return;
            const { access_token } = await r.json();
            cb(access_token);
          } catch (e) {}
        },
        volume: 0.5,
      });

      player.addListener("ready", ({ device_id }: any) => {
        setDeviceId(device_id);
      });
      player.addListener("not_ready", () => {
        setDeviceId(null);
      });
      player.addListener("player_state_changed", (state: any) => {
        setIsPlaying(!!state && !state.paused);
      });

      playerRef.current = player;
      player.connect();
    };
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.scdn.co/spotify-player.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Spotify SDK"));
      document.body.appendChild(script);
    });
  }

  function login() {
    window.location.href = "/api/login";
  }

  async function activatePlayer() {
    try {
      await playerRef.current?.activateElement?.();
    } catch {}
  }

  async function playPlaylist(uri: string) {
    setError(null);
    try {
      // Activate the audio element in response to this user action
      await activatePlayer();

      // If our Web SDK has a device, make it the active device first
      if (deviceId) {
        await fetch("/api/transfer", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device_id: deviceId, play: true }),
        });
      }
      const body: any = { context_uri: uri, device_id: deviceId || undefined };
      const res = await fetch("/api/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || "Failed to start playback");
      }
      setIsPlaying(true);
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function pause() {
    try {
      const res = await fetch("/api/pause", { method: "PUT" });
      if (!res.ok) throw new Error("Failed to pause");
      setIsPlaying(false);
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function resume() {
    try {
      await activatePlayer();
      const res = await fetch("/api/resume", { method: "PUT" });
      if (!res.ok) throw new Error("Failed to resume");
      setIsPlaying(true);
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function nextTrack() {
    try {
      await activatePlayer();
      const res = await fetch("/api/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId || undefined }),
      });
      if (!res.ok) throw new Error("Failed to skip next");
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function prevTrack() {
    try {
      await activatePlayer();
      const res = await fetch("/api/previous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId || undefined }),
      });
      if (!res.ok) throw new Error("Failed to skip previous");
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function toggleShuffle() {
    const next = !shuffle;
    try {
      await activatePlayer();
      const res = await fetch("/api/shuffle", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next, device_id: deviceId || undefined }),
      });
      if (!res.ok) throw new Error("Failed to set shuffle");
      setShuffle(next);
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-3xl mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-semibold">Focusify</h1>
          {isAuthed && (
            <button
              onClick={() => (window.location.href = "/api/logout")}
              className="text-sm rounded border border-gray-300 px-3 py-1 bg-white hover:bg-gray-100"
              title="Logout"
            >
              Logout
            </button>
          )}
        </div>
        {isAuthed === false && (
          <div className="rounded border border-gray-300 p-6 bg-white">
            <p className="mb-4">Connect your Spotify to view playlists.</p>
            <button
              onClick={login}
              className="inline-flex items-center rounded bg-green-600 text-white px-4 py-2 hover:bg-green-700"
            >
              Log in with Spotify
            </button>
          </div>
        )}

        {isAuthed && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <button
                onClick={prevTrack}
                className="rounded border border-gray-300 bg-white px-3 py-1 hover:bg-gray-100"
                title="Previous"
              >
                Prev
              </button>
              <button
                onClick={() => (isPlaying ? pause() : resume())}
                className="rounded border border-gray-300 bg-white px-3 py-1 hover:bg-gray-100"
              >
                {isPlaying ? "Pause" : "Play"}
              </button>
              <button
                onClick={nextTrack}
                className="rounded border border-gray-300 bg-white px-3 py-1 hover:bg-gray-100"
                title="Next"
              >
                Next
              </button>
              <button
                onClick={toggleShuffle}
                className={`rounded border px-3 py-1 ${shuffle ? "border-green-600 bg-green-50" : "border-gray-300 bg-white hover:bg-gray-100"}`}
                title="Toggle Shuffle"
              >
                {shuffle ? "Shuffle On" : "Shuffle Off"}
              </button>
              <span className="text-sm text-gray-500">
                {deviceId ? "Web Player ready" : "Select a device or wait for player"}
              </span>
            </div>

            <div className="rounded border border-gray-300 bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-medium">Your Playlists</h2>
                <button
                  onClick={fetchAndSetPlaylists}
                  className="text-sm rounded border border-gray-300 px-2 py-1 hover:bg-gray-50"
                >
                  Refresh
                </button>
              </div>
              {loading && <div className="text-sm text-gray-500">Loading…</div>}
              {error && (
                <div className="text-sm text-red-600 whitespace-pre-wrap">{error}</div>
              )}
              {!loading && !error && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {playlists.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-3 p-2 rounded border border-gray-200 hover:bg-gray-50 cursor-pointer"
                      onClick={() => playPlaylist(p.uri)}
                      title="Play on your active device"
                    >
                      {p.images && p.images[0] ? (
                        <img
                          src={p.images[0].url}
                          alt="cover"
                          className="h-12 w-12 object-cover rounded"
                        />)
                        : (
                        <div className="h-12 w-12 rounded bg-gray-200" />
                      )}
                      <div className="flex-1 truncate">{p.name}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
