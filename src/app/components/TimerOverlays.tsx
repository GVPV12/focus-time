import type { MoodType } from '../lib/timerStorage';
import winControls  from '../../assets/timer/win_controls.png';
import loadingGif   from '../../assets/timer/loading_gif.png';
import moodBtnHappy from '../../assets/timer/mood_btn_happy.png';
import moodBtnBad   from '../../assets/timer/mood_btn_bad.png';
import moodBtnNeutral from '../../assets/timer/mood_btn_neutral.png';
import moodBtnBored from '../../assets/timer/mood_btn_bored.png';

/**
 * The three windows that sit over Timer In Progress in Figma — the mood tracker,
 * the "done" loading state and the "see your score?" prompt. Figma draws each as a
 * blurred backdrop plus a neobrutalist window, so they share the same chrome here.
 */

const CANVAS_W = 1440, CANVAS_H = 1024;

/** Figma's `bg blur` rectangle: #d9d9d9 at 68%, over the whole screen. */
export function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 400,
      background: 'rgba(217,217,217,0.68)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      animation: 'fadeInBg 0.18s ease',
    }}>
      {children}
    </div>
  );
}

/**
 * The shared window chrome: navy border, offset drop shadow, yellow title bar and
 * the real window controls. Figma reuses this exact frame for every dialog, so the
 * size is a prop and the chrome scales with it.
 */
export function Window({ scale, width, height, title, onClose, children }: {
  scale: number; width: number; height: number; title: string;
  onClose?: () => void; children: React.ReactNode;
}) {
  const px = (v: number) => v * scale;
  const bodyW = width - 3, bodyH = height - 3;
  return (
    <div style={{ position: 'relative', width: px(width), height: px(height), animation: 'popIn 0.22s cubic-bezier(.34,1.56,.64,1)' }}>
      {/* offset shadow (Figma draws it as a second vector behind the body) */}
      <div style={{ position: 'absolute', top: px(9), left: px(4), width: px(bodyW), height: px(bodyH - 6), background: '#001226' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: px(bodyW), height: px(bodyH), background: '#fff', border: `${Math.max(1, px(2))}px solid #001226`, boxSizing: 'border-box' }}>
        <div style={{ position: 'absolute', top: px(2), left: px(2), right: px(2), height: px(25), background: '#ffba0d', display: 'flex', alignItems: 'center', paddingLeft: px(9), boxSizing: 'border-box' }}>
          <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(9), color: '#fff' }}>{title}</span>
        </div>
        <img src={winControls} alt="" onClick={onClose}
          style={{ position: 'absolute', top: px(5), left: px(bodyW - 77), width: px(66), height: 'auto', maxWidth: 'none', maxHeight: 'none', cursor: onClose ? 'pointer' : 'default' }} />
        {children}
      </div>
    </div>
  );
}

export function useScale() {
  return Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
}

// ── Mood tracker ──────────────────────────────────────────────────────────────
const MOOD_BUTTONS: { mood: MoodType; img: string; x: number }[] = [
  { mood: 'happy',   img: moodBtnHappy,   x: 199 },
  { mood: 'bad',     img: moodBtnBad,     x: 257 },
  { mood: 'neutral', img: moodBtnNeutral, x: 315 },
  { mood: 'bored',   img: moodBtnBored,   x: 373 },
];

/**
 * Figma frame "mood tracker" (261:37006). Logged after each finished task, and once
 * more when the session ends — the answers drive MOT, the mood battery and the score.
 */
export function MoodTrackerWindow({ question, onSelect }: { question: string; onSelect: (m: MoodType) => void }) {
  const scale = useScale();
  const px = (v: number) => v * scale;
  return (
    <Backdrop>
      <Window scale={scale} width={586} height={171} title="Mood tracker">
        <div style={{
          position: 'absolute', top: px(63), left: px(40), width: px(504),
          fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000',
          lineHeight: 1.6, textAlign: 'center',
        }}>
          {question}
        </div>
        <div style={{ position: 'absolute', top: px(116), left: px(199), display: 'flex', gap: px(33) }}>
          {MOOD_BUTTONS.map(b => (
            <button key={b.mood} onClick={() => onSelect(b.mood)} title={b.mood} aria-label={b.mood}
              style={{ width: px(25), height: px(25), background: 'none', border: 'none', padding: 0, cursor: 'pointer', transition: 'transform 0.1s' }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.18)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}>
              <img src={b.img} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
            </button>
          ))}
        </div>
      </Window>
    </Backdrop>
  );
}

// ── "When timer is done" loading ──────────────────────────────────────────────
/** Figma frame "when timer is done" (261:55368): the blurred board with a loading cube. */
export function TimerDoneLoading() {
  const scale = useScale();
  const px = (v: number) => v * scale;
  return (
    <Backdrop>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(24) }}>
        <img src={loadingGif} alt="" style={{ width: px(150), height: px(150), maxWidth: 'none', maxHeight: 'none', animation: 'loadingCube 1.1s ease-in-out infinite' }} />
        <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#001226', letterSpacing: px(2) }}>
          CALCULATING YOUR SCORE…
        </span>
      </div>
    </Backdrop>
  );
}

// ── "Do you want to see your score?" ──────────────────────────────────────────
/** Figma frame "Desktop - 32" (132:17585). Yes → Overall Score. No → back, paused. */
export function SeeScoreWindow({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const scale = useScale();
  const px = (v: number) => v * scale;
  const btn = (filled: boolean): React.CSSProperties => ({
    position: 'absolute', top: px(109), width: px(114), height: px(36),
    background: filled ? '#ff0079' : '#fff',
    border: `${Math.max(1, px(2))}px solid #001226`,
    boxShadow: `${px(5)}px ${px(6)}px 0 #001226`,
    fontFamily: "'Press Start 2P',monospace", fontSize: px(12),
    color: filled ? '#fff' : '#001226',
    cursor: 'pointer', boxSizing: 'border-box',
  });
  return (
    <Backdrop>
      <Window scale={scale} width={586} height={171} title="System notification" onClose={onNo}>
        <div style={{
          position: 'absolute', top: px(68), left: px(42), width: px(502),
          fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000', textAlign: 'center',
        }}>
          Do you want to see your score?
        </div>
        <button onClick={onYes} style={{ ...btn(true),  left: px(131) }}>YES</button>
        <button onClick={onNo}  style={{ ...btn(false), left: px(324) }}>NO</button>
      </Window>
    </Backdrop>
  );
}
