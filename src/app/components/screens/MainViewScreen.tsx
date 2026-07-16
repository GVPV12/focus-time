import { useEffect, useRef, useState, useCallback } from 'react';
import { MetricsInfoScreen } from './MetricsInfoScreen';
import roomCreamDefault  from '../../../assets/rooms/bedroom_cream_default.png';
import roomDeskOffice    from '../../../assets/rooms/desk_office.png';
import roomVanityDresser from '../../../assets/rooms/vanity_dresser.png';
import roomBathroomTeal  from '../../../assets/rooms/bathroom_teal.png';
import roomPurple        from '../../../assets/rooms/bedroom_purple.png';
import roomBluePink      from '../../../assets/rooms/bedroom_bluepink.png';
import roomGreen         from '../../../assets/rooms/bedroom_green.png';
import roomPinkTanLoft   from '../../../assets/rooms/bedroom_pinktan_loft.png';
import roomDarkGray      from '../../../assets/rooms/bedroom_darkgray.png';
import roomPink          from '../../../assets/rooms/bedroom_pink.png';
import roomBlueChild     from '../../../assets/rooms/bedroom_blue_child.png';
import roomPeach         from '../../../assets/rooms/bedroom_peach.png';
import roomCreamWhite    from '../../../assets/rooms/bedroom_cream_white.png';
import btnChangeRoom from '../../../assets/btn_change_room.png';
import btnMoodboard  from '../../../assets/btn_moodboard.png';
import btnStartTimer from '../../../assets/btn_start_timer.png';
import btnRecords    from '../../../assets/btn_records.png';
import hotspotMoodboard from '../../../assets/mainview/hotspot_moodboard.png';
import hotspotRecords   from '../../../assets/mainview/hotspot_records.png';
import hotspotTimer     from '../../../assets/mainview/hotspot_timer.png';
import darkModeOn    from '../../../assets/mainview/darkmode_on.png';
import darkModeOff   from '../../../assets/mainview/darkmode_off.png';
import defaultAvatar from '../../../assets/mainview/default_avatar.png';
import heartIcon      from '../../../assets/mainview/heart_icon.png';
import moodHeartIcon   from '../../../assets/mainview/icon_mood_heart.png';
import batteryFull     from '../../../assets/mainview/battery_full.png';
import batteryEmpty    from '../../../assets/mainview/battery_empty.png';
import musicPlayerFull from '../../../assets/mainview/musicplayer_full.png';
import volumeHandle     from '../../../assets/mainview/volume_handle.png';
import helpIconPinboard from '../../../assets/mainview/help_icon_pinboard.png';
import helpIconTimer    from '../../../assets/mainview/help_icon_timer.png';
import createPinboardArrow from '../../../assets/mainview/create_pinboard_arrow.png';
// Mood-meter face icons + power-up icons (real Figma exports) for the full-stats panel.
import moodFaceHappy   from '../../../assets/timer/mood_happy.png';
import moodFaceNeutral from '../../../assets/timer/mood_neutral.png';
import moodFaceBad     from '../../../assets/timer/mood_bad.png';
import moodFaceBored   from '../../../assets/timer/mood_bored.png';
import puHp        from '../../../assets/score/metrics/pu_hp.png';
import puMood      from '../../../assets/score/metrics/pu_mood.png';
import puFast      from '../../../assets/score/metrics/pu_fast.png';
import puMp        from '../../../assets/score/metrics/pu_mp.png';
import puChecklist from '../../../assets/score/metrics/pu_checklist.png';
import puMystery   from '../../../assets/score/metrics/pu_mystery.png';
import { loadUser, saveUser, loadPinboards, exportAllData, importAllData, clearAllData, loadDarkMode, saveDarkMode } from '../../lib/storage';
import { getAllRecords } from '../../lib/scoring';
import { moodBatteryClipPath, moodBatteryBars, MOOD_BATTERY_BARS } from '../../lib/moodBattery';
import { avatarSrc } from '../../lib/avatar';

const CANVAS_W = 1440;
const CANVAS_H = 1075;
const ROOM_AREA       = { top: 59, left: 20,  width: 1231, height: 955 };
const BTN_CHANGE_ROOM = { top: 22, left: 452, width: 128, height: 40 };
const BTN_MOODBOARDS  = { top: 22, left: 592, width: 121, height: 40 };
const BTN_START_TIMER = { top: 20, left: 725, width: 134, height: 40 };
const BTN_RECORDS     = { top: 20, left: 868, width: 121, height: 40 };

// Shortcut icons — Figma "main view with full stats" stacks them in a column on the
// top-left, below the hearts, mood battery and the mood meters. Full baked image each,
// shown a bit smaller than the source art.
const HOTSPOT_TIMER     = { top: 312, left: 29, width: 55, height: 53, img: hotspotTimer };
const HOTSPOT_MOODBOARD = { top: 400, left: 30, width: 54, height: 54, img: hotspotMoodboard };
const HOTSPOT_RECORDS   = { top: 490, left: 29, width: 54, height: 54, img: hotspotRecords };

// Figma's own room frames, if they've been exported. Drop `room_default.png`,
// `room_2.png` … `room_12.png` into src/assets/rooms/ and they replace the placeholder
// set below automatically — `room default` is always the one shown first.
const figmaRoomModules = import.meta.glob('../../../assets/rooms/room_*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const FIGMA_ROOMS = Object.keys(figmaRoomModules)
  .map(path => ({ path, file: path.split('/').pop()! }))
  .sort((a, b) => {
    // "room default" first, then room_2 … room_12 in numeric order.
    const n = (f: string) => (f.includes('default') ? 0 : parseInt(f.replace(/\D+/g, ''), 10) || 99);
    return n(a.file) - n(b.file);
  })
  .map(({ path, file }) => ({
    svg: figmaRoomModules[path],
    name: file.includes('default') ? 'Default Room' : `Room ${file.replace(/\D+/g, '')}`,
  }));

const PLACEHOLDER_ROOMS = [
  { svg: roomCreamDefault,  name: 'Default Room'  },
  { svg: roomDeskOffice,    name: 'Office'         },
  { svg: roomVanityDresser, name: 'Vanity'         },
  { svg: roomBathroomTeal,  name: 'Teal Bathroom'  },
  { svg: roomPurple,        name: 'Purple Room'    },
  { svg: roomBluePink,      name: 'Blue & Pink'    },
  { svg: roomGreen,         name: 'Green Room'     },
  { svg: roomPinkTanLoft,   name: 'Loft'           },
  { svg: roomDarkGray,      name: 'Dark Room'      },
  { svg: roomPink,          name: 'Pink Room'      },
  { svg: roomBlueChild,     name: 'Blue Room'      },
  { svg: roomPeach,         name: 'Peach Room'     },
  { svg: roomCreamWhite,    name: 'Cream & White'  },
];

const ROOMS = FIGMA_ROOMS.length ? FIGMA_ROOMS : PLACEHOLDER_ROOMS;


// ── Sound engine ──────────────────────────────────────────────────────────────
function createAudioCtx(): AudioContext | null {
  try { return new (window.AudioContext || (window as any).webkitAudioContext)(); }
  catch { return null; }
}
function playTone(ctx: AudioContext, type: OscillatorType, freq: number, duration: number, volume: number, freqEnd?: number) {
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination); osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (freqEnd !== undefined) osc.frequency.linearRampToValueAtTime(freqEnd, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.start(ctx.currentTime); osc.stop(ctx.currentTime + duration);
}
function playNavClick(ctx: AudioContext) {
  playTone(ctx, 'square', 440, 0.06, 0.07);
  setTimeout(() => playTone(ctx, 'square', 660, 0.07, 0.05), 40);
}
function playSwitchSnap(ctx: AudioContext, on: boolean) {
  playTone(ctx, 'square', on ? 300 : 500, 0.03, 0.08);
  setTimeout(() => playTone(ctx, 'square', on ? 600 : 250, 0.04, 0.06), 25);
}
function playSmallClick(ctx: AudioContext) {
  playTone(ctx, 'square', 520, 0.04, 0.055);
}
function playClose(ctx: AudioContext) {
  playTone(ctx, 'square', 700, 0.03, 0.06);
  setTimeout(() => playTone(ctx, 'square', 300, 0.04, 0.04), 25);
}

const font = (size: number) => ({ fontFamily: "'Press Start 2P', monospace", fontSize: `${size}px`, letterSpacing: '0.5px' });
const fira = (size: number) => ({ fontFamily: "'Fira Mono', monospace", fontSize: `${size}px` });

// ── Nav overlay (top button row, exact Figma positions) ────────────────────────
function NavOverlay({ scale, onChangeRoom, onMoodboard, onStartTimer, onRecords }: {
  scale: number;
  onChangeRoom: () => void; onMoodboard: () => void;
  onStartTimer: () => void; onRecords: () => void;
}) {
  const btns = [
    { rect: BTN_CHANGE_ROOM, img: btnChangeRoom, label: 'CHANGE ROOM', onClick: onChangeRoom },
    { rect: BTN_MOODBOARDS,  img: btnMoodboard,  label: 'MOODBOARD',   onClick: onMoodboard  },
    { rect: BTN_START_TIMER, img: btnStartTimer, label: 'START TIMER', onClick: onStartTimer },
    { rect: BTN_RECORDS,     img: btnRecords,    label: 'RECORDS',     onClick: onRecords    },
  ];
  return (
    <>
      {btns.map(b => (
        <button key={b.label} onClick={b.onClick} title={b.label}
          style={{ position: 'absolute', top: b.rect.top * scale, left: b.rect.left * scale, width: b.rect.width * scale, height: b.rect.height * scale, zIndex: 30, background: 'none', border: 'none', padding: 0, cursor: 'pointer', transition: 'transform 0.08s, filter 0.08s' }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.06)'; e.currentTarget.style.filter = 'brightness(1.1)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.filter = ''; }}
          onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.95)'; e.currentTarget.style.filter = 'brightness(0.88)'; }}
          onMouseUp={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.filter = ''; }}
        >
          <img src={b.img} alt={b.label} style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
          {/* paddingBottom lifts the label off the button's baked shadow so it reads centred on the pill. */}
          <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 5 * scale, ...font(8 * scale), color: '#000', pointerEvents: 'none' }}>{b.label}</span>
        </button>
      ))}
    </>
  );
}

// ── Hover stat card shown when the mouse is over a room hotspot ────────────────
const PINBOARD_TYPE_LABEL: Record<string, string> = {
  mixed: 'Pinboard', 'vision-board': 'Manifestation', 'images-only': 'Only pics',
  'checklist-only': 'Notes & to-dos', 'notes-only': 'Notes & to-dos',
};

function fmtDuration(sec: number): string {
  if (sec >= 3600) { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return m ? `${h}h ${m}m` : `${h}h`; }
  if (sec >= 60) return `${Math.round(sec / 60)}m`;
  return `${sec}s`;
}

function HotspotTooltip({ kind, rect, scale }: { kind: 'timer' | 'records' | 'moodboard'; rect: { top: number; left: number; width: number; height: number }; scale: number }) {
  const px = (v: number) => v * scale;
  const W = 250;
  // The icons sit in the left column, so the card opens to their right, top-aligned.
  const top = rect.top * scale;
  const left = (rect.left + rect.width + 12) * scale;

  const heading: React.CSSProperties = { fontFamily: "'Press Start 2P',monospace", fontSize: px(8), color: '#1c1c1c', marginBottom: px(8), letterSpacing: px(0.5) };
  const row: React.CSSProperties = { fontFamily: "'Fira Mono',monospace", fontSize: px(9.5), color: '#333', lineHeight: 1.6 };

  let title = '';
  let rows: React.ReactNode = null;

  if (kind === 'timer') {
    const records = getAllRecords();
    const user = loadUser();
    const totalFocus = records.reduce((a, r) => a + (r.focusDurationSeconds || 0), 0);
    const tasksDone = records.reduce((a, r) => a + (r.completedTaskIds?.length || 0), 0);
    const tasksTotal = records.reduce((a, r) => a + (r.totalTasks || 0), 0);
    const totalPU = (user.powerUps || []).reduce((a, p) => a + p.count, 0);
    title = 'TIMER · METRICS';
    rows = (
      <div style={row}>
        Sessions completed: {records.length}<br />
        Total focus time: {fmtDuration(totalFocus)}<br />
        Tasks completed: {tasksDone}/{tasksTotal}<br />
        Hearts (life): {user.hearts}/5<br />
        Mood battery: {user.moodBattery}/100<br />
        Power ups earned: {totalPU}
      </div>
    );
  } else if (kind === 'records') {
    const records = getAllRecords();
    title = 'RECORDS · SUMMARY';
    rows = records.length ? (
      <div style={row}>
        {records.slice(0, 6).map(r => (
          <div key={r.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.08)', padding: `${px(3)}px 0` }}>
            {new Date(r.timestamp).toLocaleDateString('en-GB')} · {r.scores.grade} ({r.scores.overall}) · {r.completedTaskIds?.length || 0}/{r.totalTasks} tasks
          </div>
        ))}
        {records.length > 6 && <div style={{ opacity: 0.6, paddingTop: px(3) }}>+{records.length - 6} more…</div>}
      </div>
    ) : <div style={row}>No sessions saved yet.</div>;
  } else {
    const pinboards = loadPinboards();
    title = 'YOUR MOODBOARDS';
    rows = pinboards.length ? (
      <div style={row}>
        {pinboards.slice(0, 8).map(p => (
          <div key={p.id} style={{ padding: `${px(2)}px 0`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            • {p.name} <span style={{ opacity: 0.55 }}>({PINBOARD_TYPE_LABEL[p.type] || p.type})</span>
          </div>
        ))}
        {pinboards.length > 8 && <div style={{ opacity: 0.6, paddingTop: px(3) }}>+{pinboards.length - 8} more…</div>}
      </div>
    ) : <div style={row}>No moodboards yet.</div>;
  }

  return (
    <div style={{
      position: 'absolute', top, left, width: px(W), zIndex: 60,
      background: '#fff', border: `${Math.max(1, px(2))}px solid #1c1c1c`, boxShadow: `${px(3)}px ${px(3)}px 0 #1c1c1c`,
      padding: `${px(10)}px ${px(12)}px`, pointerEvents: 'none',
    }}>
      <div style={heading}>{title}</div>
      {rows}
    </div>
  );
}

// ── In-room hotspots (decorative shortcuts drawn on the scene) ─────────────────
function RoomHotspots({ scale, onMoodboard, onStartTimer, onRecords }: {
  scale: number; onMoodboard: () => void; onStartTimer: () => void; onRecords: () => void;
}) {
  const [hover, setHover] = useState<'timer' | 'records' | 'moodboard' | null>(null);
  const spots = [
    { kind: 'moodboard' as const, rect: HOTSPOT_MOODBOARD, onClick: onMoodboard, label: 'Moodboard' },
    { kind: 'records' as const,   rect: HOTSPOT_RECORDS,   onClick: onRecords,   label: 'Records' },
    { kind: 'timer' as const,     rect: HOTSPOT_TIMER,     onClick: onStartTimer, label: 'Start Timer' },
  ];
  return (
    <>
      {spots.map(s => (
        <button key={s.label} onClick={s.onClick} title={s.label}
          style={{
            position: 'absolute', top: s.rect.top * scale, left: s.rect.left * scale, width: s.rect.width * scale, height: s.rect.height * scale, zIndex: 6,
            background: 'none', border: 'none', cursor: 'pointer', padding: 0, transition: 'transform 0.1s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; setHover(s.kind); }}
          onMouseLeave={e => { e.currentTarget.style.transform = ''; setHover(h => (h === s.kind ? null : h)); }}
        >
          <img src={s.rect.img} alt={s.label} style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
      ))}
      {hover && <HotspotTooltip kind={hover} rect={spots.find(s => s.kind === hover)!.rect} scale={scale} />}
    </>
  );
}

// ── Hearts + avatar (top-left, exact Figma position, real heart asset) ─────────
function LifeCounter({ hearts, scale, avatarType, avatarId }: { hearts: number; scale: number; avatarType: string; avatarId: number }) {
  return (
    <div style={{ position: 'absolute', top: 17 * scale, left: 16 * scale, zIndex: 20 }}>
      <img src={avatarSrc(avatarType, avatarId)} alt="Your avatar" style={{ position: 'absolute', top: 0, left: 0, width: 42 * scale, height: 43 * scale, maxWidth: 'none', maxHeight: 'none' }} />
      <div style={{ position: 'absolute', top: 10 * scale, left: 64 * scale, display: 'flex', gap: 5 * scale }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <img key={i} src={heartIcon} alt="" style={{ width: 30 * scale, height: 25 * scale, maxWidth: 'none', maxHeight: 'none', opacity: i < hearts ? 1 : 0.25, filter: i < hearts ? 'none' : 'grayscale(1)' }} />
        ))}
      </div>
    </div>
  );
}

// ── Mood battery (exact Figma position — was grouped inside the room illustration,
//    Grecia ungrouped it in Figma so it now sits as its own top-level element).
//    Uses the exact unmodified Figma vector export, clipped by width to show charge —
//    the artwork itself is never redrawn or distorted. ──
function MoodBatteryBar({ pct, scale }: { pct: number; scale: number }) {
  return (
    <div style={{ position: 'absolute', top: 81 * scale, left: 20 * scale, zIndex: 20, display: 'flex', alignItems: 'center', gap: 9 * scale }}
      title={`Mood battery: ${moodBatteryBars(pct)}/${MOOD_BATTERY_BARS}`}>
      <img src={moodHeartIcon} alt="Mood" style={{ width: 31 * scale, height: 26 * scale, maxWidth: 'none', maxHeight: 'none' }} />
      <div style={{ position: 'relative', width: 52 * scale, height: 26 * scale }}>
        <img src={batteryEmpty} alt="" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        {/* Clipped on real bar boundaries, so charge is lost one whole pink bar at a time. */}
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', clipPath: moodBatteryClipPath(pct) }}>
          <img src={batteryFull} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </div>
      </div>
    </div>
  );
}

// ── Mood meters (left column) — Figma "main view with full stats" ─────────────
// One meter per mood: face icon + a bar filled to that mood's share across ALL your
// saved sessions. Real data, so it's empty on first entry.
const MOOD_METER_ROWS: { mood: MoodType; icon: string; color: string; y: number }[] = [
  { mood: 'happy',   icon: moodFaceHappy,   color: '#1ad866', y: 137 },
  { mood: 'bad',     icon: moodFaceBad,     color: '#ff48f6', y: 175 },
  { mood: 'neutral', icon: moodFaceNeutral, color: '#ffdc31', y: 214 },
  { mood: 'bored',   icon: moodFaceBored,   color: '#00edff', y: 255 },
];

function aggregateMoodPct(): Record<string, number> {
  const counts: Record<string, number> = { happy: 0, neutral: 0, bad: 0, bored: 0 };
  let total = 0;
  for (const r of getAllRecords()) {
    for (const tm of (r.taskMoods || [])) {
      if (counts[tm.mood] !== undefined) { counts[tm.mood]++; total++; }
    }
  }
  const pct: Record<string, number> = {};
  for (const k of Object.keys(counts)) pct[k] = total ? Math.round((counts[k] / total) * 100) : 0;
  return pct;
}

function MoodMeters({ scale }: { scale: number }) {
  const pct = aggregateMoodPct();
  return (
    <>
      {MOOD_METER_ROWS.map(r => (
        <div key={r.mood} style={{ position: 'absolute', top: r.y * scale, left: 21 * scale, zIndex: 20, display: 'flex', alignItems: 'center', gap: 15 * scale }} title={`${r.mood}: ${pct[r.mood]}%`}>
          <img src={r.icon} alt={r.mood} style={{ width: 25 * scale, height: 25 * scale, maxWidth: 'none', maxHeight: 'none' }} />
          <div style={{ width: 143 * scale, height: 24 * scale, border: `${Math.max(1, 2 * scale)}px solid #1c1c1c`, borderRadius: 12 * scale, background: '#fff', overflow: 'hidden', boxSizing: 'border-box', position: 'relative' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: `${pct[r.mood]}%`, background: r.color, transition: 'width 0.3s' }} />
          </div>
        </div>
      ))}
    </>
  );
}

// ── Power-ups earned (top-right) — real, deduped across all sessions ──────────
const PU_ICON: Record<string, string> = {
  hpb: puHp, gm: puMood, fs: puFast, mpb: puMp, cc: puChecklist, srb: puMystery,
};
function earnedPowerUps(): { id: string; icon?: string; emoji: string; name: string }[] {
  const seen = new Map<string, { id: string; icon?: string; emoji: string; name: string }>();
  for (const r of getAllRecords()) {
    for (const p of (r.scores.powerUps || [])) {
      if (!seen.has(p.id)) seen.set(p.id, { id: p.id, icon: PU_ICON[p.id], emoji: p.emoji, name: p.name });
    }
  }
  return [...seen.values()];
}
function PowerUpsRow({ scale }: { scale: number }) {
  const pus = earnedPowerUps();
  if (!pus.length) return null;   // empty on first entry, like the rest of the stats
  return (
    <div style={{ position: 'absolute', top: 20 * scale, left: 1206 * scale, width: 212 * scale, height: 46 * scale, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 * scale }}
      title={`Power ups earned: ${pus.map(p => p.name).join(', ')}`}>
      {pus.map(p => p.icon
        ? <img key={p.id} src={p.icon} alt={p.name} style={{ height: 40 * scale, width: 'auto', maxWidth: 'none', maxHeight: 'none' }} />
        : <span key={p.id} style={{ fontSize: 26 * scale, lineHeight: 1 }}>{p.emoji}</span>
      )}
    </div>
  );
}

// ── FX / BG bar meters (exact Figma position, separate widgets) ────────────────
function BarMeter({ label, muted, color, top, onToggle, scale }: { label: string; muted: boolean; color: string; top: number; onToggle: () => void; scale: number }) {
  return (
    <div style={{ position: 'absolute', top: top * scale, left: 1289 * scale, zIndex: 20, display: 'flex', alignItems: 'center', gap: 7 * scale }}>
      <span style={{ ...font(8 * scale) }}>{label}</span>
      <span style={{ fontSize: 12 * scale, cursor: 'pointer' }} onClick={onToggle}>{muted ? '🔇' : '🔊'}</span>
      <div style={{ display: 'flex', gap: 2 * scale }}>
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} style={{ width: 3 * scale, height: 13 * scale, background: muted ? 'rgba(0,0,0,0.15)' : color }} />
        ))}
      </div>
    </div>
  );
}

// ── Pinboard created indicator (exact Figma position) ───────────────────────────
function PinboardIndicator({ hasPinboard, scale }: { hasPinboard: boolean; scale: number }) {
  return (
    <div style={{ position: 'absolute', top: 213 * scale, left: 1304 * scale, zIndex: 20, display: 'flex', alignItems: 'center', gap: 6 * scale }}>
      <span style={{ fontSize: 30 * scale, color: hasPinboard ? '#1ad866' : '#5b2505', lineHeight: 1 }}>{hasPinboard ? '✓' : '?'}</span>
      <span style={{ ...font(8 * scale), color: '#000', lineHeight: 1.6 }}>
        PINBOARD<br />{hasPinboard ? 'CREATED' : 'NOT CREATED'}
      </span>
    </div>
  );
}

// ── Dark mode toggle (Figma component, both on/off states exported as images) ──
function DarkModeToggle({ darkMode, scale, onToggle }: { darkMode: boolean; scale: number; onToggle: () => void }) {
  return (
    <button onClick={onToggle} title="Dark mode" style={{
      position: 'absolute', top: 159 * scale, left: 1346 * scale, zIndex: 20, background: 'none', border: 'none', padding: 0, cursor: 'pointer',
      width: 66 * scale, height: 46 * scale,
    }}>
      {/* Note: asset filenames are the reverse of app state — the black-track image
          ("...on.png") is used for the OFF/default look, and the green-track image
          ("...off.png") for ON, per Grecia's explicit call on which reads as "off". */}
      <img src={darkMode ? darkModeOff : darkModeOn} alt="Toggle dark mode" style={{ width: darkMode ? '89%' : '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
    </button>
  );
}

// ── Help window (real Figma copy, closable with X, scrollable) ─────────────────
const passionOne = (size: number) => ({ fontFamily: "'Passion One', sans-serif", fontWeight: 700, fontSize: size });

// Sections with a single real Figma icon to their left of the paragraph.
const HELP_ICON_SECTIONS = [
  { img: helpIconPinboard, text: 'Design your planning focus or moodboard focus, manifestation, etc. You can save the pinboard image in your PC and use it as a Wallpaper to stay motivated and focused.' },
  { img: helpIconTimer,    text: 'Start your Focus Time here! You can use your pinboard / moodboard you designed earlier or just start' },
  { img: hotspotRecords,   text: 'Here you can see your progress and the achievements you have earned.' },
];
// Sections with a decorative emoji row + heading, then a paragraph below.
const HELP_HEADING_SECTIONS = [
  { icons: '🏆😊⚡🎖️🎗️', heading: 'POWER UPS', text: 'Power ups are things you earn if you are consistent and stay focused!' },
  { icons: '💗💗💗🩶💗', heading: 'LIFE', text: 'This counter shows how consistent you are in stay focused. If you close your timer because you get distracted, bored, etc you lose one heart.' },
];
function HelpWindow({ scale, playFx, onOpenMetrics }: { scale: number; playFx: (fn: (ctx: AudioContext) => void) => void; onOpenMetrics: () => void }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  // The whole window is scaled up proportionally (see the transform on the outer div),
  // so its internal metrics stay on the base scale.
  const fs = scale;
  // Enlarge the window as a whole — wider and taller in proportion, more on laptops —
  // anchored at its bottom-left so it grows up and to the right without deforming.
  const K = scale < 0.9 ? 1.32 : 1.16;
  return (
    <div style={{ position: 'absolute', top: 689 * scale, left: 50 * scale, width: 274 * scale, height: 293 * scale, transform: `scale(${K})`, transformOrigin: 'bottom left', zIndex: 20, border: `${3 * scale}px solid #1c1c1c`, borderRadius: 8 * scale, boxShadow: `${3 * scale}px ${3 * scale}px 0 #1c1c1c`, background: '#c8b3f5', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ background: '#5d31ff', padding: `${5 * scale}px ${8 * scale}px`, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 * scale, flexShrink: 0, borderBottom: `${2 * scale}px solid #1c1c1c` }}>
        <div style={{ width: 15 * scale, height: 15 * scale, background: '#1c1c1c', border: `${1 * scale}px solid #1c1c1c`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 8 * scale, height: 2 * scale, background: '#fff' }} />
        </div>
        <div style={{ width: 15 * scale, height: 15 * scale, background: '#e838f1', border: `${1 * scale}px solid #1c1c1c`, borderRadius: 3 }} />
        <div onClick={() => { playFx(playClose); setClosed(true); }} style={{ width: 15 * scale, height: 15 * scale, background: '#e838f1', border: `${1 * scale}px solid #1c1c1c`, borderRadius: 3, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9 * scale, lineHeight: 1, color: '#1c1c1c' }}>✕</div>
      </div>
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: `${10 * scale}px ${12 * scale}px`, background: '#fff' }}>
          <div style={{ ...passionOne(20 * fs), color: '#1c1c1c', marginBottom: 10 * scale, lineHeight: 1.1 }}>How to use Focus Time?</div>

          {HELP_ICON_SECTIONS.map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 8 * scale, marginBottom: 12 * scale, alignItems: 'flex-start' }}>
              <img src={s.img} alt="" style={{ width: 38 * scale, height: 38 * scale, maxWidth: 'none', maxHeight: 'none', flexShrink: 0, borderRadius: '50%' }} />
              <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5 }}>{s.text}</div>
            </div>
          ))}

          {HELP_HEADING_SECTIONS.map((s, i) => (
            <div key={i} style={{ marginBottom: 12 * scale }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 * scale, marginBottom: 4 * scale }}>
                <span style={{ fontSize: 13 * scale, letterSpacing: 1 }}>{s.icons}</span>
                <span style={{ ...font(7.5 * fs), color: '#333' }}>{s.heading}</span>
              </div>
              <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5 }}>{s.text}</div>
            </div>
          ))}

          <div style={{ marginBottom: 12 * scale }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 * scale, marginBottom: 4 * scale }}>
              <span style={{ fontSize: 12 * scale }}>😊</span>
              <div style={{ width: 34 * scale, height: 8 * scale, background: '#69f0ae', border: `${1 * scale}px solid #1c1c1c`, borderRadius: 4 }} />
              <span style={{ ...font(7.5 * fs), color: '#333', marginLeft: 4 * scale }}>MOOD TRACKER</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 * scale, marginBottom: 6 * scale }}>
              <span style={{ fontSize: 12 * scale }}>😔</span>
              <div style={{ width: 14 * scale, height: 8 * scale, background: '#f87171', border: `${1 * scale}px solid #1c1c1c`, borderRadius: 4 }} />
            </div>
            <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5 }}>This track your mood every time you complete a session with the timer.</div>
          </div>

          <div style={{ marginBottom: 12 * scale }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 * scale, marginBottom: 4 * scale }}>
              <img src={moodHeartIcon} alt="" style={{ width: 20 * scale, height: 16 * scale, maxWidth: 'none', maxHeight: 'none' }} />
              <img src={batteryFull} alt="" style={{ width: 32 * scale, height: 16 * scale, maxWidth: 'none', maxHeight: 'none' }} />
              <span style={{ ...font(7.5 * fs), color: '#333' }}>MOOD BATTERY</span>
            </div>
            <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5 }}>Every time you have a very low mood stat (in pink color), you lose battery.</div>
          </div>

          <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5, marginBottom: 12 * scale }}>
            All of this stats mentioned before affect the way you get an overall score after you finish a session with the timer. Learn more about it{' '}
            <button onClick={() => { playFx(playSmallClick); onOpenMetrics(); }}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: '#e838f1', fontWeight: 700, textDecoration: 'underline' }}>
              here
            </button>.
          </div>

          <div style={{ ...font(7.5 * fs), color: '#333', marginBottom: 4 * scale }}>NEURODIVERSITY INCLUSION</div>
          <div style={{ ...fira(9.5 * fs), color: '#333', lineHeight: 1.5 }}>
            For this project, it is very important to me to have the accesibility for all type of brains. Living in a society that often lacks support for ADHD and neurodivergent brains, I included in the timer not only Pomodoro. I included methods that are proven to work for ADHD. So if you are ADHD I hope this tool is really useful to you. As an ADHD who struggles with focusing in my intire life I really hope this is hopeful for you.
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Music player — exact Figma backdrop ("Virtual.dream"), real playback via a
//    hidden YouTube embed. Bottom bar = volume, banner below = current track,
//    ⏮/⏭ change track, ♥ saves the track to a playlist opened via the ☰ icon
//    (slide-in panel, matches the Figma "Group" expanded variant). ─────────────
const TRACKS = [
  { title: 'Focus Time Music', ytId: 'X4VbdwhkE10' },
  { title: 'Vaporwave Chill',  ytId: 'tU2vmz-ibS8'  },
  { title: 'Chill Synth FM',   ytId: '4xDzrJKXOOY'  },
  { title: 'Rain Sounds 🌧',   ytId: 's4bQnkgrnR4'  },
];
const FAVORITES_KEY = 'focustime_favorite_tracks';
function loadFavorites(): number[] {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); } catch { return []; }
}
function saveFavorites(ids: number[]) {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids)); } catch {}
}

// Exported so the Timer In Progress screen can reuse the real player (Figma places
// it at a different spot there, hence the optional position override). In the Timer
// the player sits low on the screen, so the playlist opens *above* it instead of to
// the side, where it would fall off the canvas.
export function MusicPlayer({ scale, bgMuted, playFx, top = 813, left = 1164, playlistPlacement = 'right' }: { scale: number; bgMuted: boolean; playFx: (fn: (ctx: AudioContext) => void) => void; top?: number; left?: number; playlistPlacement?: 'right' | 'above' }) {
  const [track, setTrack]         = useState(0);
  const [playing, setPlaying]     = useState(false);
  const [closed, setClosed]       = useState(false);
  const [volume, setVolume]       = useState(70);
  const [favorites, setFavorites] = useState<number[]>(() => loadFavorites());
  const [showPlaylist, setShowPlaylist] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const isMuted = bgMuted || volume === 0;
  // enablejsapi lets us drive the embedded player over postMessage, so the volume
  // bar can actually change the level (not just mute at 0). mute stays 0 in the URL
  // and is controlled live via the API, so dragging the bar never reloads the video.
  const ytSrc = `https://www.youtube.com/embed/${TRACKS[track].ytId}?autoplay=1&mute=0&controls=0&modestbranding=1&enablejsapi=1&playsinline=1`;

  // Send a command to the YouTube IFrame Player API.
  const postToPlayer = (func: string, args: (number | string)[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }), '*',
    );
  };

  // Apply the current volume + mute state to the live player. The player isn't ready
  // the instant the iframe mounts, so on (re)load we also retry a few times.
  useEffect(() => {
    if (!playing) return;
    const apply = () => {
      postToPlayer('setVolume', [volume]);
      if (isMuted) postToPlayer('mute'); else postToPlayer('unMute');
    };
    apply();
    const timers = [200, 600, 1200].map(d => setTimeout(apply, d));
    return () => timers.forEach(clearTimeout);
  }, [playing, volume, isMuted, track]);

  if (closed) return null;

  const isFavorite = favorites.includes(track);
  const toggleFavorite = () => {
    playFx(playSmallClick);
    setFavorites(prev => {
      const next = isFavorite ? prev.filter(t => t !== track) : [...prev, track];
      saveFavorites(next);
      return next;
    });
  };

  const setVolumeFromEvent = (e: React.MouseEvent) => {
    const bar = barRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    setVolume(pct);
  };

  const hit = (rect: { top: number; left: number; width: number; height: number }): React.CSSProperties => ({
    position: 'absolute', top: rect.top * scale, left: rect.left * scale, width: rect.width * scale, height: rect.height * scale,
    background: 'none', border: 'none', cursor: 'pointer', padding: 0,
  });

  return (
    <div style={{ position: 'absolute', top: top * scale, left: left * scale, width: 261 * scale, height: 191 * scale, zIndex: 20 }}>
      {playing && <iframe key={track} ref={iframeRef} src={ytSrc} style={{ width: 0, height: 0, position: 'absolute', opacity: 0, pointerEvents: 'none' }} allow="autoplay" title="music" />}
      <img src={musicPlayerFull} alt="Music player" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />

      {/* Cover the backdrop's own baked (static) volume bar so only the live one shows */}
      <div style={{ position: 'absolute', top: 99 * scale, left: 7 * scale, width: 244 * scale, height: 28 * scale, background: '#e4caff' }} />

      {/* Volume bar — exact Figma colors + the real exported handle vector, draggable */}
      <div ref={barRef} onMouseDown={e => { setVolumeFromEvent(e); }}
        onMouseMove={e => { if (e.buttons === 1) setVolumeFromEvent(e); }}
        style={{ position: 'absolute', top: 105 * scale, left: 10 * scale, width: 236 * scale, height: 16 * scale, cursor: 'pointer' }}
      >
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#ad83e5', border: `${1.5 * scale}px solid #1c1c1c`, borderRadius: 6 * scale }} />
        <div style={{ position: 'absolute', top: '38%', left: '2%', width: '96%', height: 3 * scale, background: '#855cc6', borderRadius: 2 }} />
        <div style={{ position: 'absolute', top: '38%', left: '2%', width: `${volume * 0.96}%`, height: 3 * scale, background: '#ffa500', borderRadius: 2 }} />
        <img src={volumeHandle} alt="" style={{
          position: 'absolute', top: -2 * scale, left: `calc(${volume}% - ${14 * scale}px)`, width: 28 * scale, height: 20 * scale,
          maxWidth: 'none', maxHeight: 'none', pointerEvents: 'none',
        }} />
      </div>

      {/* Dynamic track banner — covers the baked static caption with real, live text */}
      <div style={{ position: 'absolute', top: 131 * scale, left: 9 * scale, width: 238 * scale, height: 25 * scale, background: '#fff', border: `${2 * scale}px solid #1c1c1c`, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 * scale, overflow: 'hidden' }}>
        <span style={{ ...fira(9.5 * scale), color: '#1c1c1c', whiteSpace: 'nowrap' }}>
          {playing ? 'Is playing now — ' : ''}{TRACKS[track].title}
        </span>
        {isFavorite && <span style={{ fontSize: 11 * scale }}>❤️</span>}
      </div>

      <button aria-label="Previous track" onClick={() => { playFx(playSmallClick); setTrack(t => (t - 1 + TRACKS.length) % TRACKS.length); }}
        style={hit({ top: 50, left: 90, width: 38, height: 31 })} />
      <button aria-label={playing ? 'Pause' : 'Play'} onClick={() => { playFx(playSmallClick); setPlaying(p => !p); }}
        style={hit({ top: 44, left: 132, width: 41, height: 42 })}>
        {/* Live play/pause glyph — the Figma component swaps the play triangle for a pause
            bar when the track is playing. Painted as a flat orange disc (matching the baked
            button's #ffa500 interior) over the static triangle, so only the interior repaints
            and the baked black rim is preserved in both states. */}
        <span style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 30 * scale, height: 30 * scale, borderRadius: '50%', background: '#ffa500',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 * scale, pointerEvents: 'none',
        }}>
          {playing ? (
            <>
              <span style={{ width: 5 * scale, height: 15 * scale, background: '#1c1c1c', borderRadius: 1 * scale }} />
              <span style={{ width: 5 * scale, height: 15 * scale, background: '#1c1c1c', borderRadius: 1 * scale }} />
            </>
          ) : (
            <span style={{
              width: 0, height: 0, marginLeft: 2 * scale,
              borderStyle: 'solid', borderWidth: `${8 * scale}px 0 ${8 * scale}px ${13 * scale}px`,
              borderColor: 'transparent transparent transparent #1c1c1c',
            }} />
          )}
        </span>
      </button>
      <button aria-label="Next track" onClick={() => { playFx(playSmallClick); setTrack(t => (t + 1) % TRACKS.length); }}
        style={hit({ top: 50, left: 177, width: 38, height: 31 })} />
      <button aria-label={isFavorite ? 'Remove from playlist' : 'Save to playlist'} onClick={toggleFavorite}
        style={hit({ top: 58, left: 227, width: 20, height: 17 })} />
      <button aria-label="Toggle playlist" onClick={() => { playFx(playSmallClick); setShowPlaylist(v => !v); }}
        style={hit({ top: 9, left: 215, width: 13, height: 11 })} />
      <button aria-label="Close music player" onClick={() => { playFx(playClose); setClosed(true); }}
        style={hit({ top: 8, left: 233, width: 20, height: 20 })} />

      {/* Playlist. In the Main View it slides in to the right of the player, at the
          exact Figma position/size, over the baked panel art. Above the Timer's player
          the baked art (with its drawn scrollbar) would overlap the STOP/PAUSE row, so
          the same panel is drawn from its Figma colours with a real scrollbar that only
          appears when the list actually overflows. */}
      {playlistPlacement === 'right' ? (
        // Drawn from the panel's own Figma colours (magenta border, lavender title band)
        // rather than the baked art, so there's no painted-on scrollbar: the list gets a
        // real scrollbar only when it overflows, and songs have no background of their own.
        <div style={{
          position: 'absolute', top: 22 * scale, left: 261 * scale, width: 147 * scale, height: 210 * scale,
          transform: showPlaylist ? 'translateX(0)' : `translateX(${-16 * scale}px)`,
          opacity: showPlaylist ? 1 : 0,
          pointerEvents: showPlaylist ? 'auto' : 'none',
          transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease',
          zIndex: 25,
          background: '#ffffff',
          border: `${2 * scale}px solid #1c1c1c`,
          outline: `${3 * scale}px solid #ff00ff`,
          outlineOffset: `${-5 * scale}px`,
          boxShadow: `${4 * scale}px ${4 * scale}px 0 #1c1c1c`,
          boxSizing: 'border-box',
        }}>
          <div style={{ position: 'absolute', top: 5 * scale, left: 5 * scale, right: 5 * scale, height: 26 * scale, background: '#e4caff', display: 'flex', alignItems: 'center', paddingLeft: 9 * scale }}>
            <span style={{ ...font(6.5 * scale), color: '#1c1c1c' }}>Your playlist:</span>
          </div>
          <div className="figma-scroll-pink" style={{ position: 'absolute', top: 40 * scale, left: 8 * scale, right: 8 * scale, bottom: 8 * scale, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 2 * scale }}>
            {favorites.length === 0 && (
              <div style={{ ...fira(8.5 * scale), color: '#999', padding: 6 * scale }}>No saved tracks yet — tap the heart while a song plays.</div>
            )}
            {favorites.map(id => (
              <button key={id} onClick={() => { playFx(playSmallClick); setTrack(id); }}
                style={{ background: 'transparent', border: 'none', borderBottom: `1px solid #e4caff`, padding: `${4 * scale}px ${6 * scale}px`, cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ ...fira(8.5 * scale), color: id === track ? '#ff00ff' : '#1c1c1c' }}>{id === track ? '▶ ' : ''}{TRACKS[id].title}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{
          position: 'absolute', bottom: 199 * scale, left: 0, width: 261 * scale, height: 186 * scale,
          transform: showPlaylist ? 'translateY(0)' : `translateY(${10 * scale}px)`,
          opacity: showPlaylist ? 1 : 0,
          pointerEvents: showPlaylist ? 'auto' : 'none',
          transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease',
          zIndex: 25,
          background: '#ffffff',
          border: `${2 * scale}px solid #1c1c1c`,
          outline: `${3 * scale}px solid #ff00ff`,
          outlineOffset: `${-5 * scale}px`,
          boxShadow: `${5 * scale}px ${5 * scale}px 0 #1c1c1c`,
        }}>
          <div style={{ position: 'absolute', top: 5 * scale, left: 5 * scale, right: 5 * scale, height: 30 * scale, background: '#e4caff', display: 'flex', alignItems: 'center', paddingLeft: 10 * scale }}>
            <span style={{ ...font(7 * scale), color: '#1c1c1c' }}>Your playlist:</span>
          </div>
          <div className="figma-scroll-pink" style={{
            position: 'absolute', top: 43 * scale, left: 8 * scale, right: 8 * scale, bottom: 8 * scale,
            overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 * scale,
          }}>
            {favorites.length === 0 && (
              <div style={{ ...fira(9 * scale), color: '#999', padding: 6 * scale }}>No saved tracks yet — tap the heart while a song plays.</div>
            )}
            {favorites.map(id => (
              <button key={id} onClick={() => { playFx(playSmallClick); setTrack(id); }}
                style={{ background: 'transparent', border: 'none', borderBottom: `1px solid #e4caff`, padding: `${5 * scale}px ${6 * scale}px`, cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ ...fira(9.5 * scale), color: id === track ? '#ff00ff' : '#1c1c1c' }}>
                  {id === track ? '▶ ' : ''}{TRACKS[id].title}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Penalty modal — shown when hearts OR the mood battery run out. Exported so the
//    Timer can raise the same window if you drain your battery mid-session. ───────
export function NoHeartsPopup({ reason = 'hearts' }: { reason?: 'hearts' | 'mood' }) {
  const isMood = reason === 'mood';
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', border: '3px solid #000', boxShadow: '5px 5px 0 #000', minWidth: 480, fontFamily: "'Press Start 2P', monospace" }}>
        <div style={{ background: '#f5a623', borderBottom: '3px solid #000', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 10, letterSpacing: 1 }}>System notification</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {['○','_','×'].map((s, i) => <div key={i} style={{ width: 18, height: 18, border: '2px solid #000', background: i === 2 ? '#f87171' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10 }}>{s}</div>)}
          </div>
        </div>
        <div style={{ padding: '16px 36px 28px', textAlign: 'center' }}>
          <div style={{ fontSize: 36, marginBottom: 14 }}>{isMood ? '🪫🪫🪫🪫🪫' : '💔💔💔💔💔'}</div>
          <p style={{ fontSize: 10, letterSpacing: 1, marginBottom: 14, color: '#000', lineHeight: 1.8 }}>
            {isMood ? 'Your mood battery is empty!' : 'You have lost all your hearts!'}
          </p>
          <p style={{ fontSize: 8, color: '#555', marginBottom: 10, fontFamily: "'Fira Mono', monospace", lineHeight: 1.7 }}>
            Try reloading the page or clearing your browser cache. Or try in a private / incognito window.
          </p>
          <p style={{ fontSize: 8, color: '#888', marginBottom: 24, fontFamily: "'Fira Mono', monospace", lineHeight: 1.7 }}
            dangerouslySetInnerHTML={{ __html: "If you prefer not to clear your cache,<br/>try opening the app in a private / incognito window<br/>— browsers don't save cache in private mode,<br/>so your hearts will be restored." }}
          />
          <button onClick={() => window.location.reload()} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 11, background: '#e879f9', color: '#fff', border: '2px solid #000', padding: '12px 32px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>Reload</button>
        </div>
      </div>
    </div>
  );
}

// ── Settings panel (new: export/import all focustime_* data) ───────────────────
function SettingsPanel({ scale, onClose }: { scale: number; onClose: () => void }) {
  const [status, setStatus] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const json = exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focustime-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Backup downloaded ✓');
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importAllData(String(reader.result));
        setStatus('Import successful — reloading...');
        setTimeout(() => window.location.reload(), 900);
      } catch {
        setStatus('✗ Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteAll = () => {
    clearAllData();
    setStatus('All data deleted — starting fresh...');
    setTimeout(() => window.location.reload(), 900);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', border: '3px solid #000', boxShadow: '5px 5px 0 #000', minWidth: 380, fontFamily: "'Press Start 2P', monospace" }}>
        <div style={{ background: '#818cf8', borderBottom: '3px solid #000', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 10, letterSpacing: 1, color: '#fff' }}>Settings</span>
          <div onClick={onClose} style={{ width: 18, height: 18, border: '2px solid #000', background: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, cursor: 'pointer' }}>×</div>
        </div>
        <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 9, color: '#333', lineHeight: 1.8 }}>Your data (pinboards, sessions, records, profile) lives only in this browser. Back it up or restore it here.</div>
          <button onClick={handleExport} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, background: '#69f0ae', border: '2px solid #000', padding: '10px 14px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>⬇ Export data (.json)</button>
          <button onClick={() => fileInputRef.current?.click()} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, background: '#fce4b3', border: '2px solid #000', padding: '10px 14px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>⬆ Import data (.json)</button>
          <input ref={fileInputRef} type="file" accept="application/json" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleImportFile(f); }} />

          {/* Danger zone: wipe everything and restart the app from scratch */}
          <div style={{ borderTop: '2px dashed #000', margin: '4px 0', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 8, color: '#b91c1c', lineHeight: 1.8 }}>Danger zone — this erases everything and can't be undone.</div>
            {!confirmDelete ? (
              <button onClick={() => setConfirmDelete(true)} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, background: '#f87171', color: '#fff', border: '2px solid #000', padding: '10px 14px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>🗑 Delete all data</button>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 9, color: '#000', lineHeight: 1.8 }}>Delete ALL data and start from zero?</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={handleDeleteAll} style={{ flex: 1, fontFamily: "'Press Start 2P', monospace", fontSize: 8, background: '#dc2626', color: '#fff', border: '2px solid #000', padding: '10px 8px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>Yes, delete</button>
                  <button onClick={() => setConfirmDelete(false)} style={{ flex: 1, fontFamily: "'Press Start 2P', monospace", fontSize: 8, background: '#e5e7eb', border: '2px solid #000', padding: '10px 8px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>Cancel</button>
                </div>
              </div>
            )}
          </div>

          {status && <div style={{ fontFamily: "'Fira Mono', monospace", fontSize: 10, color: '#555' }}>{status}</div>}
        </div>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
interface Props {
  onCreatePinboard: () => void;
  onStartTimer: () => void;
  onRecords: () => void;
  hasPinboard: boolean;
}

export function MainViewScreen({ onCreatePinboard, onStartTimer, onRecords, hasPinboard }: Props) {
  const [darkMode, setDarkMode]       = useState(loadDarkMode);
  const [scale, setScale]             = useState(1);
  const [roomVisible, setRoomVisible] = useState(false);
  const [roomLoading, setRoomLoading] = useState(false);
  const [fxMuted, setFxMuted]         = useState(false);
  const [bgMuted, setBgMuted]         = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [user]         = useState(() => loadUser());
  const [hearts]       = useState(() => user.hearts ?? 5);
  const [moodBattery]  = useState(() => user.moodBattery ?? 100);
  const [roomIdx, setRoomIdx]         = useState(() => user.currentRoomIndex ?? 0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const room        = ROOMS[roomIdx];

  const getCtx = useCallback((): AudioContext | null => {
    if (!audioCtxRef.current) audioCtxRef.current = createAudioCtx();
    return audioCtxRef.current;
  }, []);
  const playFx = useCallback((fn: (ctx: AudioContext) => void) => {
    if (fxMuted) return;
    const ctx = getCtx();
    if (ctx) fn(ctx);
  }, [fxMuted, getCtx]);

  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const sw = CANVAS_W * scale;
  const sh = CANVAS_H * scale;

  const handleChangeRoom = () => {
    playFx(playNavClick);
    setRoomVisible(false); setRoomLoading(true);
    setRoomIdx(prev => {
      const next = (prev + 1) % ROOMS.length;
      saveUser({ ...loadUser(), currentRoomIndex: next });
      return next;
    });
  };

  const handleStartTimer = () => { playFx(playNavClick); onStartTimer(); };
  const handleRecords    = () => { playFx(playNavClick); onRecords(); };
  const handleMoodboard  = () => { playFx(playNavClick); onCreatePinboard(); };
  const handleDarkMode   = () => { const next = !darkMode; setDarkMode(next); saveDarkMode(next); playFx(ctx => playSwitchSnap(ctx, next)); };
  const handleSettings   = () => { playFx(playSmallClick); setSettingsOpen(true); };

  // The help window's "here" link opens Figma's "overall score metrics info" frame.
  if (showMetrics) return <MetricsInfoScreen onBack={() => setShowMetrics(false)} />;

  return (
    <div style={{ width: '100vw', height: '100vh', background: darkMode ? '#2a2a3e' : '#f7efe3', transition: 'background 0.3s', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes mvArrowBounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        .mv-arrow-bounce { animation: mvArrowBounce 1s ease-in-out infinite; }
        .figma-scroll-pink { scrollbar-width: thin; scrollbar-color: #ff00ff #e4caff; }
        .figma-scroll-pink::-webkit-scrollbar { width: 8px; height: 0; }
        .figma-scroll-pink::-webkit-scrollbar-track { background: #e4caff; }
        .figma-scroll-pink::-webkit-scrollbar-thumb { background: #ff00ff; border: 1px solid #1c1c1c; }
      `}</style>

      <div style={{ position: 'relative', width: sw, height: sh, flexShrink: 0 }}>

        {/* Room scene */}
        <div style={{ position: 'absolute', top: ROOM_AREA.top * scale, left: ROOM_AREA.left * scale, width: ROOM_AREA.width * scale, height: ROOM_AREA.height * scale, zIndex: 5, overflow: 'hidden', opacity: roomVisible ? 1 : 0, transition: 'opacity 0.35s ease-in-out, background 0.3s', background: darkMode ? '#2a2a3e' : '#f7efe3' }}>
          <img key={room.name} src={room.svg} alt={room.name} style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'contain' }}
            onLoad={() => { setRoomLoading(false); setRoomVisible(true); }} />
        </div>
        {roomLoading && (
          <div style={{ position: 'absolute', top: ROOM_AREA.top * scale, left: ROOM_AREA.left * scale, width: ROOM_AREA.width * scale, height: ROOM_AREA.height * scale, zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 * scale }}>
            <div style={{ width: 36 * scale, height: 36 * scale, border: `${4 * scale}px solid rgba(0,0,0,0.1)`, borderTop: `${4 * scale}px solid #e879f9`, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ ...font(8 * scale), color: '#888', letterSpacing: 2 }}>LOADING...</span>
          </div>
        )}

        <RoomHotspots scale={scale} onMoodboard={handleMoodboard} onStartTimer={handleStartTimer} onRecords={handleRecords} />

        <NavOverlay scale={scale}
          onChangeRoom={handleChangeRoom} onMoodboard={handleMoodboard}
          onStartTimer={handleStartTimer} onRecords={handleRecords}
        />

        <LifeCounter hearts={hearts} scale={scale} avatarType={user.avatarType} avatarId={user.avatarId} />
        <MoodBatteryBar pct={moodBattery} scale={scale} />
        <MoodMeters scale={scale} />
        <PowerUpsRow scale={scale} />

        {/* When no pinboard exists yet, a bouncing green arrow points up at MOODBOARD —
            placed low enough that the bounce never overlaps the button. */}
        {!hasPinboard && (
          <img src={createPinboardArrow} alt="" className="mv-arrow-bounce"
            style={{ position: 'absolute', top: 74 * scale, left: 640 * scale, width: 28 * scale, height: 28 * scale, maxWidth: 'none', maxHeight: 'none', zIndex: 22, pointerEvents: 'none' }} />
        )}

        <BarMeter label="FX" muted={fxMuted} color="#ff0079" top={99}  onToggle={() => { setFxMuted(m => !m); }} scale={scale} />
        <BarMeter label="BG" muted={bgMuted} color="#69f0ae" top={124} onToggle={() => { setBgMuted(m => !m); }} scale={scale} />
        <PinboardIndicator hasPinboard={hasPinboard} scale={scale} />
        <DarkModeToggle darkMode={darkMode} scale={scale} onToggle={handleDarkMode} />

        <button onClick={handleSettings} title="Settings" style={{ position: 'absolute', top: 162 * scale, left: 1302 * scale, zIndex: 25, background: 'rgba(255,255,255,0.85)', border: `${Math.max(2, 3.5 * scale)}px solid #000`, borderRadius: '50%', width: 32 * scale, height: 32 * scale, cursor: 'pointer', fontSize: 15 * scale, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>⚙</button>

        <HelpWindow scale={scale} playFx={playFx} onOpenMetrics={() => setShowMetrics(true)} />
        <MusicPlayer scale={scale} bgMuted={bgMuted} playFx={playFx} />

      </div>

      {/* Running out of either resource locks the app behind the same penalty window. */}
      {hearts <= 0 && <NoHeartsPopup reason="hearts" />}
      {hearts > 0 && moodBatteryBars(moodBattery) <= 0 && <NoHeartsPopup reason="mood" />}
      {settingsOpen && <SettingsPanel scale={scale} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
