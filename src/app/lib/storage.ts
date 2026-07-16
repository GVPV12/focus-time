import type { UserProfile, Pinboard, TimerSession, FocusRecord } from './types';

const KEYS = {
  USER: 'focustime_user',
  PINBOARDS: 'focustime_pinboards',
  SESSIONS: 'focustime_sessions',
  RECORDS: 'focustime_records',
  DARK_MODE: 'focustime_darkmode',
};

const DEFAULT_USER: UserProfile = {
  avatarType: 'default',
  avatarId: 0,
  hearts: 5,
  moodBattery: 100,
  currentRoomIndex: 0,
  powerUps: [
    { id: 'pu1', type: 'focus-boost',  name: 'Focus Boost',   count: 2 },
    { id: 'pu2', type: 'heart-refill', name: 'Heart Refill',  count: 1 },
    { id: 'pu3', type: 'mood-restore', name: 'Mood Restore',  count: 3 },
  ],
  createdAt: Date.now(),
};

function get<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function set<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('localStorage quota exceeded, skipping save:', key);
  }
}

export function loadUser(): UserProfile {
  // Merge over the defaults: a profile saved by an older build can be missing newer
  // fields (powerUps, moodBattery…), and reading one of those as undefined white-screens
  // whatever screen touches it.
  return { ...DEFAULT_USER, ...get(KEYS.USER, DEFAULT_USER) };
}

export function saveUser(user: UserProfile): void {
  set(KEYS.USER, user);
}

export function loadPinboards(): Pinboard[] {
  return get(KEYS.PINBOARDS, []);
}

export function savePinboards(pinboards: Pinboard[]): void {
  set(KEYS.PINBOARDS, pinboards);
}

export function loadSessions(): TimerSession[] {
  return get(KEYS.SESSIONS, []);
}

export function saveSessions(sessions: TimerSession[]): void {
  set(KEYS.SESSIONS, sessions);
}

export function loadRecords(): FocusRecord[] {
  return get(KEYS.RECORDS, []);
}

export function saveRecords(records: FocusRecord[]): void {
  set(KEYS.RECORDS, records);
}

export function hasCompletedOnboarding(): boolean {
  return localStorage.getItem(KEYS.USER) !== null;
}

// ── Dark mode preference (shared by every screen that has the dark-mode toggle) ──
export function loadDarkMode(): boolean {
  return get(KEYS.DARK_MODE, false);
}

export function saveDarkMode(enabled: boolean): void {
  set(KEYS.DARK_MODE, enabled);
}

// ── Settings: wipe every bit of app state and start from zero ───────────────────
// Removes ALL focustime_* localStorage keys (profile, pinboards, sessions, records,
// dark-mode pref, favourite tracks, and anything else namespaced the same way), so
// the app reloads back into the first-run onboarding.
export function clearAllData(): void {
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('focustime')) toRemove.push(key);
  }
  toRemove.forEach((key) => localStorage.removeItem(key));
}

export function getAllTasks() {
  return loadPinboards()
    .flatMap((pb) => pb.items)
    .filter((i) => i.type === 'checklist')
    .flatMap((i) => i.tasks ?? []);
}

// ── Settings: export/import all focustime_* data as a portable JSON backup ─────
export function exportAllData(): string {
  const data: Record<string, unknown> = {};
  for (const key of Object.values(KEYS)) {
    const raw = localStorage.getItem(key);
    if (raw !== null) data[key] = JSON.parse(raw);
  }
  return JSON.stringify({ app: 'focustime', exportedAt: Date.now(), data }, null, 2);
}

export function importAllData(json: string): void {
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'focustime' || typeof parsed.data !== 'object') {
    throw new Error('Invalid FOCUS TIME backup file');
  }
  const validKeys = new Set(Object.values(KEYS));
  for (const [key, value] of Object.entries(parsed.data)) {
    if (validKeys.has(key)) set(key, value);
  }
}
