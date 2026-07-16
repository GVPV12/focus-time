export type AvatarType = 'human' | 'animal' | 'default';

export interface UserProfile {
  avatarType: AvatarType;
  avatarId: number;
  hearts: number;
  moodBattery: number;
  currentRoomIndex: number;
  powerUps: PowerUp[];
  createdAt: number;
}

export interface PowerUp {
  id: string;
  type: 'focus-boost' | 'heart-refill' | 'mood-restore';
  name: string;
  count: number;
}

export type PinboardType =
  | 'images-only'
  | 'notes-only'
  | 'checklist-only'
  | 'mixed'
  | 'vision-board';

export type PinboardItemType = 'image' | 'note' | 'checklist' | 'bullet' | 'sticker';

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
  completedAt?: number;
  moodBefore?: number;
  moodAfter?: number;
  timerSessionId?: string;
}

export interface PinboardItem {
  id: string;
  type: PinboardItemType;
  content: string;
  tasks?: Task[];
  position: { x: number; y: number };
  size?: { width: number; height: number };
  color?: string;
  rotation?: number;
  createdAt: number;
}

export interface Pinboard {
  id: string;
  name: string;
  type: PinboardType;
  items: PinboardItem[];
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
  renderWithoutTexture?: boolean; // if true, the Timer preview shows a solid color instead of the cork texture
  // Size of the editor board when this pinboard was last edited. Item positions are
  // absolute within that space, so previews need it to lay the board out faithfully.
  boardSize?: { width: number; height: number };
}

export interface TimerSession {
  id: string;
  pinboardId: string;
  startedAt: number;
  endedAt?: number;
  completedTaskIds: string[];
  moodBefore?: number;
  moodAfter?: number;
  focusMinutes?: number;
}

export interface FocusRecord {
  id: string;
  date: number;
  type: 'timer' | 'pinboard-complete';
  pinboardId: string;
  sessionId?: string;
  score?: number;
  moodBefore?: number;
  moodAfter?: number;
  tasksCompleted: number;
  totalTasks: number;
}
