import type { MoodType, CompletedSession } from './timerStorage';
import { loadCompletedSessions } from './timerStorage';

export interface StatScores {
  hp:            number;  // 0-100  Health Points
  mp:            number;  // 0-100  Focus Quality
  strength:      number;  // 0-100  STR – manages distractions/breaks
  motivation:    number;  // 0-100  MOT – mood balance
  wisdom:        number;  // 0-100  WIS – checklist completion
  determination: number;  // 0-100  DET – sum of STR+MOT+WIS
  overall:       number;  // 0-100  Weighted
  powerUps:      PowerUp[];
  grade:         string;  // S / A / B / C / D
}

export interface PowerUp {
  id:          string;
  name:        string;
  emoji:       string;
  color:       string;
  description: string;
}

// ── helpers ───────────────────────────────────────────────────────────────────
function isToday(ts: number) {
  const d = new Date(ts), now = new Date();
  return d.getDate() === now.getDate() &&
         d.getMonth() === now.getMonth() &&
         d.getFullYear() === now.getFullYear();
}
function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

const MOOD_SCORE: Record<MoodType, number> = {
  happy: 100, neutral: 70, bored: 40, bad: 20,
};

// ── main scoring ──────────────────────────────────────────────────────────────
export function calculateScore(session: CompletedSession): StatScores {
  const {
    focusDurationSeconds, completedTaskIds, totalTasks,
    mood, timerMode, pomodoroRounds,
    // Real telemetry tracked during the session — fed into the stats below so each
    // matches its description on the "overall score metrics" screen.
    distractedSeconds = 0, pauseCount = 0, hpBonus = 0, wasStopped = false,
  } = session;
  const focusMin   = focusDurationSeconds / 60;
  const taskRate   = totalTasks > 0 ? completedTaskIds.length / totalTasks : 0;
  // Share of on-clock time lost to distraction (paused) — drives STR and MP.
  const activeSeconds  = focusDurationSeconds + distractedSeconds;
  const distractRatio  = activeSeconds > 0 ? distractedSeconds / activeSeconds : 0;
  const allSessions = loadCompletedSessions();
  const todaySessions = allSessions.filter(s => isToday(s.timestamp));

  // ── HP: Health Points ─────────────────────────────────────────────────────
  // Balance between health habits: proper session length, rest, not over-working
  let hp = 0;
  // Heavy penalty for very short sessions (< 20 min = bad HP)
  if      (focusMin < 5)   hp = 5;
  else if (focusMin < 10)  hp = 15;
  else if (focusMin < 20)  hp = 30;   // < 20 min = low HP as specified
  else if (focusMin < 45)  hp = 60;
  else if (focusMin <= 90) hp = 80;
  else if (focusMin <= 120) hp = 70;  // too long = slight drain
  else                      hp = 50;  // very long = unhealthy

  if (timerMode === 'pomodoro') hp = clamp(hp + 15); // built-in breaks = healthy
  if (pomodoroRounds >= 2)      hp = clamp(hp + 5);
  // Confirmed health reminders (hydration, stretching, resting your eyes) are exactly
  // the "sleep, hydration, exercise, stretchs" the metric describes — +12 HP each,
  // capped, so answering them actually improves your health score.
  hp = clamp(hp + Math.round(hpBonus * 0.25));
  hp = clamp(hp);

  // ── MP: Focus Quality ─────────────────────────────────────────────────────
  // How well you balanced work, rest and distractions
  let mp = 0;
  if      (focusMin < 5)   mp = 5;
  else if (focusMin < 10)  mp = 15;
  else if (focusMin < 20)  mp = 28;   // < 20 min = low MP
  else if (focusMin < 45)  mp = 55;
  else if (focusMin <= 90) mp = 80;
  else                      mp = 65;

  mp += Math.round(taskRate * 20); // task completion adds to focus quality
  if (timerMode === 'pomodoro') mp = clamp(mp + 10);
  // "quality of work, rest and distractions balance": time lost to distraction drags
  // MP down proportionally.
  mp = clamp(mp - Math.round(distractRatio * 25));
  mp = clamp(mp);

  // ── STR: Strength – how well you manage distractions/breaks ──────────────
  let strength = 10;
  if (focusMin >= 20)           strength += 20;
  if (focusMin >= 45)           strength += 15;
  if (timerMode === 'pomodoro') strength += 15;
  if (pomodoroRounds >= 3)      strength += 10;
  if (todaySessions.length >= 2) strength += 10;
  if (todaySessions.length >= 4) strength += 10;
  // Heavy penalty for short sessions (suggests distraction / gave up early)
  if (focusMin < 20) strength = clamp(strength - 30);
  // STR is literally "how well you manage your distractions or breaks": pauses and
  // time spent distracted pull it down; hitting STOP early costs as well.
  strength = clamp(strength - Math.round(distractRatio * 25) - Math.min(15, pauseCount * 3));
  if (wasStopped) strength = clamp(strength - 10);
  strength = clamp(strength);

  // ── MOT: Motivation – mood balance ───────────────────────────────────────
  let motivation = mood ? MOOD_SCORE[mood] : 50;
  if (completedTaskIds.length > 0) motivation = clamp(motivation + 5);
  if (taskRate >= 1 && totalTasks > 0) motivation = clamp(motivation + 10); // all tasks done
  if (focusMin < 20) motivation = clamp(motivation - 15); // short session = low motivation signal
  motivation = clamp(motivation);

  // ── WIS: Wisdom – how well you finish all tasks in the checklist ──────────
  let wisdom = 0;
  if (totalTasks === 0) {
    // No checklist = partial wisdom (they didn't plan)
    wisdom = focusMin >= 20 ? 50 : 25;
  } else {
    wisdom = Math.round(taskRate * 100);
    if (focusMin < 20) wisdom = clamp(wisdom - 20); // short = likely didn't finish
  }
  wisdom = clamp(wisdom);

  // ── DET: Determination = STR + MOT + WIS ─────────────────────────────────
  const determination = clamp((strength + motivation + wisdom) / 3);

  // ── Overall weighted ──────────────────────────────────────────────────────
  // HP and MP have equal weight as stars (mood quality = HP+MP in image)
  // STR, MOT, WIS, DET as per image description
  const overall = clamp(
    (hp * 1.2 + mp * 1.2 + strength * 1.0 + motivation * 1.0 + wisdom * 1.2 + determination * 1.0) / 6.6
  );

  // ── Grade ─────────────────────────────────────────────────────────────────
  const grade = overall >= 90 ? 'S'
              : overall >= 75 ? 'A'
              : overall >= 60 ? 'B'
              : overall >= 45 ? 'C'
              : 'D';

  // ── Power-ups ─────────────────────────────────────────────────────────────
  // Based exactly on image criteria
  const powerUps: PowerUp[] = [];

  // 😊 Good Mood First Task – ending first task with good mood
  if (completedTaskIds.length >= 1 && (mood === 'happy' || mood === 'neutral')) {
    powerUps.push({
      id: 'gm', name: 'Good Mood Task', emoji: '😊',
      color: '#FFD700',
      description: 'Ended your first task with a good mood!',
    });
  }

  // ⭐ Great MP Balance – great balance of MP in first task
  if (mp >= 70 && completedTaskIds.length >= 1) {
    powerUps.push({
      id: 'mpb', name: 'Great MP Balance', emoji: '⭐',
      color: '#feee00',
      description: 'Great balance of MP in your first task!',
    });
  }

  // ⚡ Fast & Successful – ending tasks fast and successfully
  if (taskRate >= 1 && totalTasks > 0 && focusMin <= 60) {
    powerUps.push({
      id: 'fs', name: 'Fast & Successful', emoji: '⚡',
      color: '#00EDFF',
      description: 'Ended your tasks fast and successfully!',
    });
  }

  // 🏆 Great HP Balance – great balance of HP in first task
  if (hp >= 70 && completedTaskIds.length >= 1) {
    powerUps.push({
      id: 'hpb', name: 'Great HP Balance', emoji: '🏆',
      color: '#1AD866',
      description: 'Great balance of HP in your first task!',
    });
  }

  // 🎯 Checklist Champion – completing all checklist with good and balanced mood
  if (taskRate >= 1 && totalTasks > 0 && (mood === 'happy' || mood === 'neutral')) {
    powerUps.push({
      id: 'cc', name: 'Checklist Champion', emoji: '🎯',
      color: '#FF8A57',
      description: 'Completed all tasks with a good and balanced mood!',
    });
  }

  // ❓ Super Rare Box – finish ALL tasks, no distraction (no short session), balanced HP+MP
  if (taskRate >= 1 && totalTasks > 0 && focusMin >= 20 && hp >= 65 && mp >= 65) {
    powerUps.push({
      id: 'srb', name: 'Super Rare Box', emoji: '❓',
      color: '#FF48F6',
      description: 'Super rare! Finished all tasks without distraction with balanced HP & MP!',
    });
  }

  // Bonus: Deep Work (45+ min)
  if (focusMin >= 45) {
    powerUps.push({
      id: 'dw', name: 'Deep Work', emoji: '🔥',
      color: '#FF8110',
      description: '45+ minutes of deep focused work!',
    });
  }

  // Bonus: Consistency (3+ sessions today)
  if (todaySessions.length >= 3) {
    powerUps.push({
      id: 'con', name: 'Consistency', emoji: '💪',
      color: '#8203F7',
      description: '3 or more sessions today!',
    });
  }

  return { hp, mp, strength, motivation, wisdom, determination, overall, grade, powerUps };
}

export function getTodaysRecords(): Array<CompletedSession & { scores: StatScores }> {
  return loadCompletedSessions()
    .filter(s => isToday(s.timestamp))
    .map(s => ({ ...s, scores: calculateScore(s) }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

/** Every saved session, newest first — the Figma frame is called "all records". */
export function getAllRecords(): Array<CompletedSession & { scores: StatScores }> {
  return loadCompletedSessions()
    .map(s => ({ ...s, scores: calculateScore(s) }))
    .sort((a, b) => b.timestamp - a.timestamp);
}