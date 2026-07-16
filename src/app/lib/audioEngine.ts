// ── Shared retro audio engine (Web Audio API, zero dependencies) ──────────────
import { useRef, useCallback } from 'react';

export function createAudioCtx(): AudioContext | null {
  try { return new (window.AudioContext || (window as any).webkitAudioContext)(); }
  catch { return null; }
}

function playTone(
  ctx: AudioContext, type: OscillatorType,
  freq: number, duration: number, volume: number,
  freqEnd?: number, startOffset = 0,
) {
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  osc.type = type;
  const t = ctx.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd !== undefined) osc.frequency.linearRampToValueAtTime(freqEnd, t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t); osc.stop(t + duration);
}

/** Generic nav / button click */
export function playNavClick(ctx: AudioContext) {
  playTone(ctx, 'square', 440, 0.06, 0.07);
  playTone(ctx, 'square', 660, 0.07, 0.05, undefined, 0.04);
}

/** Lighter click — toolbar / small buttons */
export function playSmallClick(ctx: AudioContext) {
  playTone(ctx, 'square', 520, 0.04, 0.055);
}

/** Back / cancel — descending */
export function playBack(ctx: AudioContext) {
  playTone(ctx, 'square', 550, 0.06, 0.07);
  playTone(ctx, 'square', 360, 0.07, 0.05, undefined, 0.04);
}

/** Window close (X button) */
export function playClose(ctx: AudioContext) {
  playTone(ctx, 'square', 700, 0.03, 0.06);
  playTone(ctx, 'square', 300, 0.04, 0.04, undefined, 0.025);
}

/** Toggle / switch snap */
export function playSwitchSnap(ctx: AudioContext, on: boolean) {
  playTone(ctx, 'square', on ? 300 : 500, 0.03, 0.08);
  playTone(ctx, 'square', on ? 600 : 250, 0.04, 0.06, undefined, 0.025);
}

/** Checkbox tick */
export function playCheck(ctx: AudioContext) {
  playTone(ctx, 'square', 800, 0.03, 0.05);
  playTone(ctx, 'square', 1000, 0.025, 0.04, undefined, 0.025);
}

/** Task complete — ascending arpeggio */
export function playTaskComplete(ctx: AudioContext) {
  [523, 659, 784].forEach((freq, i) =>
    playTone(ctx, 'square', freq, 0.09, 0.07, undefined, i * 0.09)
  );
}

/** Victory / power-up */
export function playVictory(ctx: AudioContext) {
  [523, 659, 784, 1047].forEach((freq, i) =>
    playTone(ctx, 'square', freq, 0.1, 0.07, undefined, i * 0.1)
  );
}

/** Mute toggle — single tone, no extra params so it fits (ctx) => void */
export function playMuteToggle(ctx: AudioContext) {
  playTone(ctx, 'square', 440, 0.07, 0.06);
}

// ── Hook ─────────────────────────────────────────────────────────────────────
export function useAudio(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback((): AudioContext | null => {
    if (!ctxRef.current) ctxRef.current = createAudioCtx();
    return ctxRef.current;
  }, []);

  const play = useCallback((fn: (ctx: AudioContext) => void) => {
    if (muted) return;
    const ctx = getCtx();
    if (ctx) fn(ctx);
  }, [muted, getCtx]);

  return { play };
}