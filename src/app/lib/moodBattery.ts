/**
 * Mood battery — the Figma artwork is a 5-bar battery, so it must read as five
 * discrete pink bars, never a smoothly sliding fill.
 *
 * These stops are measured from the real asset (battery_full.png, 104px wide):
 * the pink bars occupy px 19-27, 33-42, 47-56, 61-70, 75-84. Clipping at a raw
 * percentage would slice a bar in half, so each stop sits in the gap AFTER the
 * corresponding bar. Index = number of bars showing (0..5).
 */
const CLIP_STOPS = [0, 28.8, 42.8, 56.3, 69.7, 100];

export const MOOD_BATTERY_BARS = 5;

/** How many pink bars a 0-100 battery value shows. */
export function moodBatteryBars(pct: number): number {
  const clamped = Math.max(0, Math.min(100, pct));
  return Math.max(0, Math.min(MOOD_BATTERY_BARS, Math.round(clamped / 20)));
}

/** CSS clip-path that reveals exactly that many whole bars of the full-battery art. */
export function moodBatteryClipPath(pct: number): string {
  const stop = CLIP_STOPS[moodBatteryBars(pct)];
  return `inset(0 ${100 - stop}% 0 0)`;
}

/**
 * Mood battery change when a task is finished with a given mood. One bar = 20.
 * A bad or bored task drains a bar; a happy one wins it back.
 */
export const MOOD_BATTERY_DELTA: Record<string, number> = {
  happy: 20,
  neutral: 0,
  bored: -20,
  bad: -20,
};
