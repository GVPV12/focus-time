import type { TimerSession, FocusRecord } from './types';
import { loadSessions, saveSessions, loadRecords, saveRecords } from './storage';

export type MoodType = 'happy' | 'neutral' | 'bad' | 'bored';

export interface TaskMoodEntry {
  taskId:    string;
  mood:      MoodType;
  timestamp: number;
}

export interface HealthCheckEntry {
  message:   string;       // the reminder text shown
  didIt:     boolean;      // user confirmed they did it
  timestamp: number;
}

/** What a single task actually cost: active focus, pauses taken, wall-clock total. */
export interface TaskTiming {
  taskId:       string;
  text:         string;
  focusSeconds: number;  // time the timer was actually running
  pauses:       number;  // pauses taken while working on it
  totalSeconds: number;  // wall-clock, i.e. focus + time spent paused
}

export interface CompletedSession {
  id: string;
  pinboardId: string;
  pinboardName: string;
  startedAt: number;
  endedAt: number;
  focusDurationSeconds: number;
  completedTaskIds: string[];
  totalTasks: number;
  mood: MoodType | null;
  timerMode: 'standard' | 'pomodoro';
  pomodoroRounds: number;
  timestamp: number;
  // Per-task mood tracking
  taskMoods:      TaskMoodEntry[];
  // HP health checks (reminders confirmed)
  healthChecks:   HealthCheckEntry[];
  // Bonus HP points earned from health checks (0-100)
  hpBonus:        number;
  // True when the user hit STOP (cut the session short) rather than DONE.
  // Stopping costs a heart, per the penalty rules.
  wasStopped?:    boolean;
  // Real time tracked during the session, in seconds.
  distractedSeconds?: number;
  restSeconds?:       number;
  // How many times the session was paused.
  pauseCount?:        number;
  // Per-task breakdown, feeding the Final Score receipt table.
  taskTimings?:       TaskTiming[];
  // Every task on the checklist, finished or not — so the score screen can show you
  // *which* ones you left undone instead of an anonymous "not finished" row.
  allTasks?:          { id: string; text: string }[];
  scoreData: {
    tasksCompletionRate: number;
    focusMinutes:        number;
    moodScore:           number;
    pomodoroRounds:      number;
  };
}

const KEY = 'focustime_completed_sessions';

export function loadCompletedSessions(): CompletedSession[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function saveCompletedSession(session: CompletedSession): void {
  const all = loadCompletedSessions();
  all.push(session);
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function moodToScore(mood: MoodType): number {
  return { happy: 4, neutral: 3, bored: 2, bad: 1 }[mood];
}