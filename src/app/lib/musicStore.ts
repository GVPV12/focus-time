// ── Shared music player state ─────────────────────────────────────────────────
// The music player is drawn on more than one screen (Main View, Timer), and every
// screen swap unmounts the whole React tree. So both the state *and* the hidden
// YouTube iframe live here, outside React: the iframe is appended to <body> once
// and never torn down, which means a song keeps playing while you move between
// screens and only stops when you hit pause on a player — any player. Because the
// embed is never reloaded on a pause, resuming picks up exactly where it stopped.
import { useSyncExternalStore } from 'react';

export const TRACKS = [
  { title: 'Focus Time Music', ytId: 'X4VbdwhkE10' },
  { title: 'Vaporwave Chill',  ytId: 'tU2vmz-ibS8'  },
  { title: 'Chill Synth FM',   ytId: '4xDzrJKXOOY'  },
  { title: 'Rain Sounds 🌧',   ytId: 's4bQnkgrnR4'  },
];

const FAVORITES_KEY = 'focustime_favorite_tracks';
function loadFavorites(): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(ids) ? ids.filter(id => id >= 0 && id < TRACKS.length) : [];
  } catch { return []; }
}
function saveFavorites(ids: number[]) {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids)); } catch {}
}

export interface MusicState {
  track: number;
  playing: boolean;
  volume: number;
  muted: boolean;
  showPlaylist: boolean;
  favorites: number[];
}

let state: MusicState = {
  track: 0,
  playing: false,
  volume: 70,
  muted: false,
  showPlaylist: false,
  favorites: loadFavorites(),
};

const listeners = new Set<() => void>();
function emit(patch: Partial<MusicState>) {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
function snapshot() { return state; }

/** Subscribe a component to the one shared player. */
export function useMusic(): MusicState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function getMusicState(): MusicState { return state; }

// ── The single, persistent embed ──────────────────────────────────────────────
let iframe: HTMLIFrameElement | null = null;
let retryTimers: number[] = [];

// enablejsapi lets us drive the embed over postMessage, so play/pause/volume all
// act on the live player instead of reloading it (a reload would lose the position).
function srcFor(track: number, autoplay: boolean) {
  return `https://www.youtube.com/embed/${TRACKS[track].ytId}`
    + `?autoplay=${autoplay ? 1 : 0}&mute=0&controls=0&modestbranding=1&enablejsapi=1&playsinline=1`;
}

function post(func: string, args: (number | string)[] = []) {
  iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
}

/** Handshake that makes the embed start reporting onReady / onStateChange back to us. */
function listen() {
  iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'focustime' }), '*');
}

function mountIframe(track: number) {
  iframe = document.createElement('iframe');
  iframe.title = 'music';
  iframe.setAttribute('allow', 'autoplay');
  // Parked off-screen rather than display:none — hidden iframes can get their
  // playback throttled by the browser.
  iframe.style.cssText = 'position:fixed; left:-9999px; top:-9999px; width:0; height:0; border:0; opacity:0; pointer-events:none;';
  iframe.src = srcFor(track, true);
  document.body.appendChild(iframe);
}

/** The embed isn't ready the instant it loads, so re-send the command for a while. */
function retry(fn: () => void) {
  retryTimers.forEach(clearTimeout);
  retryTimers = [];
  const step = () => { listen(); fn(); };
  step();
  retryTimers = [150, 450, 1000, 1800, 3000].map(d => window.setTimeout(step, d));
}

function applyVolume() {
  post('setVolume', [state.volume]);
  if (state.muted || state.volume === 0) post('mute'); else post('unMute');
}

// Retries alone can still lose a command sent while the embed wasn't listening yet
// (press play then pause straight away, and autoplay could win). So whenever the
// player reports its own state, re-assert what the user actually asked for.
if (typeof window !== 'undefined') {
  window.addEventListener('message', e => {
    if (!iframe || e.source !== iframe.contentWindow) return;
    let msg: { event?: string; info?: unknown };
    try { msg = JSON.parse(typeof e.data === 'string' ? e.data : ''); } catch { return; }
    if (msg?.event !== 'onReady' && msg?.event !== 'onStateChange') return;
    applyVolume();
    const ytState = typeof msg.info === 'number' ? msg.info : null;  // 0 ended, 1 playing, 2 paused
    if (ytState === 0) emit({ playing: false });
    else if (ytState === 1 && !state.playing) post('pauseVideo');
    else if (ytState === 2 && state.playing) post('playVideo');
  });
}

/** Play / pause the shared player. Pausing keeps the position for any other screen. */
export function togglePlay() {
  if (state.playing) {
    emit({ playing: false });
    retry(() => { if (!state.playing) post('pauseVideo'); });
    return;
  }
  emit({ playing: true });
  if (!iframe) mountIframe(state.track);   // first play — autoplay starts it
  retry(() => { if (state.playing) { post('playVideo'); applyVolume(); } });
}

/** Switch track. A different song starts from its beginning, so reloading is fine. */
export function selectTrack(next: number) {
  const track = (next + TRACKS.length) % TRACKS.length;
  if (track === state.track) return;
  emit({ track });
  if (!iframe) return;                     // nothing loaded yet; play will pick it up
  iframe.src = srcFor(track, state.playing);
  if (state.playing) retry(applyVolume);
}

export function stepTrack(delta: number) { selectTrack(state.track + delta); }

export function setVolume(volume: number) {
  emit({ volume });
  applyVolume();
}

export function setMuted(muted: boolean) {
  if (state.muted === muted) return;
  emit({ muted });
  applyVolume();
}

export function setShowPlaylist(showPlaylist: boolean) { emit({ showPlaylist }); }

export function toggleFavorite(track = state.track) {
  const favorites = state.favorites.includes(track)
    ? state.favorites.filter(t => t !== track)
    : [...state.favorites, track];
  saveFavorites(favorites);
  emit({ favorites });
}
