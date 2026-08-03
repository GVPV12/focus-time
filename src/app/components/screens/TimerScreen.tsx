import { useState, useEffect, useRef, useCallback, startTransition } from 'react';
import type { Pinboard, Task } from '../../lib/types';
import type { MoodType, CompletedSession, TaskMoodEntry, HealthCheckEntry, TaskTiming } from '../../lib/timerStorage';
import { saveCompletedSession, moodToScore, loadCompletedSessions } from '../../lib/timerStorage';
import { loadPinboards, savePinboards, loadUser, loadDarkMode, saveDarkMode } from '../../lib/storage';
import { calculateScore } from '../../lib/scoring';
import { useAudio, playNavClick, playSmallClick, playBack, playClose, playCheck } from '../../lib/audioEngine';
import { MuteButton } from '../../lib/MuteButton';
import { PinboardPreview } from '../PinboardPreview';
import workroomSvg from '../../../assets/rooms/desk_office.png';
import bedroom2Svg from '../../../assets/rooms/bedroom_cream_default.png';

// Timer Main (setup) screen assets — exact Figma frame "timer main" (246:3807).
import timerBackArrow from '../../../assets/timer/back_arrow.png';
import timerShadow    from '../../../assets/timer/timer_shadow.png';
import timerGlass     from '../../../assets/timer/timer_glass.png';
import btnStart       from '../../../assets/timer/btn_start.png';
import timerInfoIcon  from '../../../assets/timer/info_icon.png';
import btnPillGreen   from '../../../assets/timer/btn_pill_green.png';
import btnCreatePinboard from '../../../assets/timer/btn_create.png';
import timerWindowControls from '../../../assets/pinboard/window_controls.png';
import timerCorkTexture    from '../../../assets/pinboard/cork_texture.jpg';

// Timer In Progress assets — exact Figma frame "timer in progress" (251:17495).
import btnStop        from '../../../assets/timer/btn_stop.png';
import btnPause       from '../../../assets/timer/btn_pause.png';
import btnDoneTimer   from '../../../assets/timer/btn_done.png';
import btnShare       from '../../../assets/timer/btn_share.png';
import btnScreenshot  from '../../../assets/timer/btn_screenshot.png';
import moodHappyIcon  from '../../../assets/timer/mood_happy.png';
import moodBadIcon    from '../../../assets/timer/mood_bad.png';
import moodNeutralIcon from '../../../assets/timer/mood_neutral.png';
import moodBoredIcon  from '../../../assets/timer/mood_bored.png';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import hourglassLottie from '../../../assets/timer/hourglass.lottie?url';
import checklistWindow from '../../../assets/timer/checklist_window.png';
import heartIcon      from '../../../assets/mainview/heart_icon.png';
import moodHeartIcon  from '../../../assets/mainview/icon_mood_heart.png';
import batteryFull    from '../../../assets/mainview/battery_full.png';
import batteryEmpty   from '../../../assets/mainview/battery_empty.png';
import { avatarSrc } from '../../lib/avatar';
import darkModeOn     from '../../../assets/mainview/darkmode_on.png';
import darkModeOff    from '../../../assets/mainview/darkmode_off.png';
import { MusicPlayer, NoHeartsPopup } from './MainViewScreen';
import { getMusicState } from '../../lib/musicStore';
import { ShareModal } from './OverallScoreScreen';
import { downloadNode } from '../../lib/capture';
import { moodBatteryClipPath, moodBatteryBars, MOOD_BATTERY_BARS, MOOD_BATTERY_DELTA } from '../../lib/moodBattery';
import { saveUser } from '../../lib/storage';
import { MoodTrackerWindow, TimerDoneLoading, SeeScoreWindow } from '../TimerOverlays';

// Motivation messages — the exact bubble designs from Figma "motivation messages",
// exported one per message (like the stickers) and shown as images.
import msgHydrated      from '../../../assets/timer/messages/hydrated.png';
import msgKeepItUp      from '../../../assets/timer/messages/keep_it_up.png';
import msgGoodJob       from '../../../assets/timer/messages/good_job.png';
import msgDontLookPhone from '../../../assets/timer/messages/dont_look_phone.png';
import msgStretch       from '../../../assets/timer/messages/stretch.png';
import msgTakeARest     from '../../../assets/timer/messages/take_a_rest.png';
import msgPhoneBit      from '../../../assets/timer/messages/phone_bit.png';
import msgTrashDopamine from '../../../assets/timer/messages/trash_dopamine.png';
import msgShiny         from '../../../assets/timer/messages/shiny.png';
import msgShineYourself from '../../../assets/timer/messages/shine_yourself.png';

const ROOMS = [bedroom2Svg, workroomSvg];
const POMO_FOCUS = 25 * 60;
const POMO_REST  = 5 * 60;

// ── Motivational messages ─────────────────────────────────────────────────────
// Each entry is the real Figma bubble image; alt carries the wording for the health-
// check popup and accessibility.
interface ReminderMsg { img: string; alt: string; isReminder: boolean; isHealth: boolean }

const MESSAGES: ReminderMsg[] = [
  { img: msgHydrated,      alt: 'Maintain hydrated',                                  isReminder: true,  isHealth: true  },
  { img: msgKeepItUp,      alt: 'Keep it up :)',                                      isReminder: false, isHealth: false },
  { img: msgGoodJob,       alt: 'Good job!',                                          isReminder: false, isHealth: false },
  { img: msgDontLookPhone, alt: 'You can do it, don’t look the phone!',               isReminder: true,  isHealth: false },
  { img: msgStretch,       alt: 'Remember to stretch and exercise!',                  isReminder: true,  isHealth: true  },
  { img: msgTakeARest,     alt: 'Remember to... Take a rest! But that doesn’t mean take the phone', isReminder: true, isHealth: false },
  { img: msgPhoneBit,      alt: 'If you look at your phone for “a bit” there’s a high chance for you to not finish the task', isReminder: true, isHealth: false },
  { img: msgTrashDopamine, alt: 'Avoid trash dopamine: phone, netflix, sugar and TV addiction', isReminder: true, isHealth: false },
  { img: msgShiny,         alt: 'You are a shiny ⭐',                                  isReminder: false, isHealth: false },
  { img: msgShineYourself, alt: 'You shine when you focus on yourself :)',            isReminder: false, isHealth: false },
];

// Shown when a task is completed — the celebratory Figma bubbles.
const COMPLETION_MESSAGES = [msgGoodJob, msgKeepItUp, msgShiny, msgShineYourself];

const MOODS: { key: MoodType; emoji: string; label: string; color: string }[] = [
  { key: 'happy',   emoji: '😊', label: 'HAPPY',   color: '#FFD700' },
  { key: 'neutral', emoji: '😐', label: 'NEUTRAL', color: '#4caf50' },
  { key: 'bad',     emoji: '😔', label: 'BAD',     color: '#e879f9' },
  { key: 'bored',   emoji: '🥱', label: 'BORED',   color: '#42a5f5' },
];

type BDMode = 'lofi' | 'adhd' | 'pomodoro' | 'ambient';

const COWORK_VIDEOS: Record<Exclude<BDMode,'ambient'>, { id: string; label: string }[]> = {
  lofi:     [ { id: '53gNFOqDFcE', label: '1' }, { id: 'JCKBaJDRMw4', label: '2' }, { id: 'TlWYgGyNnJo', label: '3' } ],
  adhd:     [ { id: 'taNWKzYqhxE', label: '1' }, { id: 'taNWKzYqhxE', label: '2' }, { id: 'NO6urGav28E', label: '3' }, { id: 'b-Quvt-RFRc', label: '4' }, { id: 'Y2dVQIFD6Bc', label: '5' }, { id: 'ssn-pAqLIMA', label: '6' }, { id: 'Fxxasqvlr40', label: '7' } ],
  pomodoro: [ { id: '7izHQ7Ojt-s', label: '1' }, { id: 'KsVCufHLVsg', label: '2' }, { id: 'aGrp8v2L01U', label: '3' } ],
};

const AMBIENT_VIDEOS = [
  { id: 'b78FLPvTOvk', label: '1' },
  { id: 'q76bMs-NwRk', label: '2' },
  { id: 'xl8hsWqf6XE', label: '3' },
  { id: 'E3_eIwDWS_c', label: '4' },
  { id: 'dx3GxpitvbY', label: '5' },
  { id: 'QA-og-C-g9w', label: '6' },
];

function genId() { return Math.random().toString(36).slice(2); }
function fmt(s: number) {
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}
function loadSnapshot(id: string): string | null {
  try { return localStorage.getItem(`pinboard_snapshot_${id}`); } catch { return null; }
}

// ── Audio ─────────────────────────────────────────────────────────────────────
function playRetroBeep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination); osc.type = 'square';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.35);
  } catch (_) {}
}

function playTaskComplete() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const gain = ctx.createGain(); gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator(); osc.connect(gain); osc.type = 'square';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
      osc.start(ctx.currentTime + i * 0.09); osc.stop(ctx.currentTime + i * 0.09 + 0.1);
    });
    gain.gain.setValueAtTime(0.08, ctx.currentTime + 0.26);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
  } catch (_) {}
}

// ── Global styles ─────────────────────────────────────────────────────────────
const GLOBAL_STYLES = `
  @keyframes msgSlideUp {
    0%   { opacity:0; transform:translateY(32px) scale(0.95); }
    15%  { opacity:1; transform:translateY(0) scale(1); }
    80%  { opacity:1; transform:translateY(0) scale(1); }
    100% { opacity:0; transform:translateY(-18px) scale(0.97); }
  }
  @keyframes tailPulse { 0%,100%{transform:scaleY(1);}50%{transform:scaleY(1.15);} }
  @keyframes fadeInBg  { from{opacity:0}to{opacity:1} }
  @keyframes popIn     { from{opacity:0;transform:scale(0.7) rotate(-3deg)}to{opacity:1;transform:scale(1) rotate(0deg)} }
  @keyframes hourglassFadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 0.9; transform: translateY(0); }
}
  .msg-bubble { animation:msgSlideUp 3.8s ease forwards; }
  .msg-tail   { animation:tailPulse  3.8s ease forwards; }
  .figma-scroll { scrollbar-width: thin; scrollbar-color: var(--scroll-thumb, #5b35d5) #e5e0d5; }
  .figma-scroll::-webkit-scrollbar { width: 10px; height: 0; }
  .figma-scroll::-webkit-scrollbar-track { background: #e5e0d5; }
  .figma-scroll::-webkit-scrollbar-thumb { background: var(--scroll-thumb, #5b35d5); border: 1px solid #001226; }
  .figma-scroll-pink { scrollbar-width: thin; scrollbar-color: #ff00ff #e4caff; }
  .figma-scroll-pink::-webkit-scrollbar { width: 8px; height: 0; }
  .figma-scroll-pink::-webkit-scrollbar-track { background: #e4caff; }
  .figma-scroll-pink::-webkit-scrollbar-thumb { background: #ff00ff; border: 1px solid #1c1c1c; }
  /* Scrollbars inside preview cards (e.g. a long checklist shown in the Timer). */
  .pb-scroll { scrollbar-width: thin; scrollbar-color: #e879f9 rgba(0,0,0,0.08); }
  .pb-scroll::-webkit-scrollbar { width: 6px; }
  .pb-scroll::-webkit-scrollbar-track { background: rgba(0,0,0,0.08); }
  .pb-scroll::-webkit-scrollbar-thumb { background: #e879f9; border-radius: 3px; }
  @keyframes loadingCube {
    0%, 100% { transform: translateY(0) scale(1); }
    50%      { transform: translateY(-12px) scale(1.06); }
  }
`;


// ── Speech bubble ─────────────────────────────────────────────────────────────
// The real Figma bubble image, sliding in like a phone notification (msg-bubble anim).
interface BubbleMsg { img: string; alt: string; key: number }
function PixelSpeechBubble({ msg }: { msg: BubbleMsg }) {
  return (
    <div className="msg-bubble" style={{ marginBottom: 10, display: 'inline-block' }}>
      <img src={msg.img} alt={msg.alt} style={{ width: 185, height: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
    </div>
  );
}


// ── Health check popup ────────────────────────────────────────────────────────
function HealthCheckPopup({ message, onAnswer }: { message: string; onAnswer: (didIt: boolean) => void }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:350, display:'flex', alignItems:'center', justifyContent:'center', animation:'fadeInBg 0.18s ease' }}>
      <div style={{ background:'#fff', border:'3px solid #000', boxShadow:'6px 6px 0 #000', maxWidth:420, width:'90vw', animation:'popIn 0.22s cubic-bezier(.34,1.56,.64,1)', fontFamily:"'Press Start 2P',monospace" }}>
        <div style={{ background:'#00e5ff', borderBottom:'2px solid #000', padding:'8px 12px 5px', fontSize:8, color:'#000', letterSpacing:1 }}>❤️ HEALTH CHECK</div>
        <div style={{ padding:'20px 24px' }}>
          <div style={{ fontSize:11, color:'#000', lineHeight:2, marginBottom:8 }}>{message}</div>
          <div style={{ fontFamily:"'Fira Mono',monospace", fontSize:11, color:'#555', marginBottom:20, lineHeight:1.6 }}>Did you actually do it? +HP if yes!</div>
          <div style={{ display:'flex', gap:12, justifyContent:'center' }}>
            <button onClick={() => onAnswer(true)}  style={{ fontFamily:"'Press Start 2P',monospace", fontSize:9, background:'#69f0ae', color:'#000', border:'3px solid #000', padding:'10px 24px', cursor:'pointer', boxShadow:'3px 3px 0 #000' }}>✓ YES!</button>
            <button onClick={() => onAnswer(false)} style={{ fontFamily:"'Press Start 2P',monospace", fontSize:9, background:'#f0ede4', color:'#000', border:'3px solid #000', padding:'10px 24px', cursor:'pointer', boxShadow:'3px 3px 0 #000' }}>✗ NO</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Task mood picker ──────────────────────────────────────────────────────────
function TaskMoodPicker({ taskText, onSelect }: { taskText: string; onSelect: (mood: MoodType) => void }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', zIndex:350, display:'flex', alignItems:'center', justifyContent:'center', animation:'fadeInBg 0.18s ease' }}>
      <div style={{ background:'#fff', border:'3px solid #000', boxShadow:'8px 8px 0 #000', maxWidth:460, width:'90vw', animation:'popIn 0.22s cubic-bezier(.34,1.56,.64,1)', fontFamily:"'Press Start 2P',monospace" }}>
        <div style={{ background:'#e879f9', borderBottom:'2px solid #000', padding:'6px 12px', fontSize:8, color:'#fff', letterSpacing:1 }}>✅ TASK COMPLETE!</div>
        <div style={{ padding:'18px 24px' }}>
          <div style={{ fontFamily:"'Fira Mono',monospace", fontSize:11, color:'#333', marginBottom:6, lineHeight:1.5 }}>"{taskText}"</div>
          <div style={{ fontSize:9, color:'#555', marginBottom:18, lineHeight:1.8 }}>How are you feeling after this task?</div>
          <div style={{ display:'flex', gap:12, justifyContent:'center', flexWrap:'wrap' }}>
            {MOODS.map(m => (
              <button key={m.key} onClick={() => onSelect(m.key)} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:8, background:m.color, border:'3px solid #000', boxShadow:'3px 3px 0 #000', padding:'14px 18px', cursor:'pointer', fontSize:7 }}>
                <span style={{ fontSize:28 }}>{m.emoji}</span>{m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Pause reason modal ────────────────────────────────────────────────────────
// Asked on every pause so the paused time is booked as rest (recharging), a distraction,
// or an interruption. Distraction and interruption both count against focus.
type PauseKind = 'rest' | 'distraction' | 'interruption';
function PauseReasonModal({ onChoose }: { onChoose: (kind: PauseKind) => void }) {
  const options: { kind: PauseKind; title: string; bg: string; fg: string; desc: string }[] = [
    { kind: 'rest',         title: 'REST',         bg: '#1ad866', fg: '#0a3a1c', desc: 'Lying down on a chair or bed, reading, a nap, eating, or one episode of a show — anything that relaxes or recharges you (not scrolling).' },
    { kind: 'distraction',  title: 'DISTRACTION',  bg: '#ff48f6', fg: '#fff',    desc: 'Scrolling social media, a movie, watching TV, or binge-watching several episodes / a whole series.' },
    { kind: 'interruption', title: 'INTERRUPTION', bg: '#00c8ff', fg: '#04263a', desc: 'Someone interrupts you, or something urgent comes up — you forgot something, need to plan, etc.' },
  ];
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', zIndex:360, display:'flex', alignItems:'center', justifyContent:'center', animation:'fadeInBg 0.18s ease' }}>
      <div style={{ background:'#fff', border:'3px solid #000', boxShadow:'8px 8px 0 #000', maxWidth:760, width:'94vw', animation:'popIn 0.22s cubic-bezier(.34,1.56,.64,1)', fontFamily:"'Press Start 2P',monospace" }}>
        <div style={{ background:'#ffba0d', borderBottom:'2px solid #000', padding:'7px 12px', fontSize:9, color:'#000', letterSpacing:1 }}>TIMER PAUSED — WHAT FOR?</div>
        <div style={{ padding:'20px 24px' }}>
          <div style={{ fontFamily:"'Fira Mono',monospace", fontSize:11, color:'#555', marginBottom:18, lineHeight:1.7, textAlign:'center' }}>
            What is this pause for? It changes your focus stats.
          </div>
          <div style={{ display:'flex', gap:14, flexWrap:'wrap', justifyContent:'center' }}>
            {options.map(o => (
              <button key={o.kind} onClick={() => onChoose(o.kind)}
                style={{ flex:'1 1 200px', minWidth:200, background:o.bg, border:'3px solid #000', boxShadow:'4px 4px 0 #000', padding:'16px', cursor:'pointer', textAlign:'left' }}>
                <div style={{ fontSize:11, color:o.fg, marginBottom:10, letterSpacing:1 }}>{o.title}</div>
                <div style={{ fontFamily:"'Fira Mono',monospace", fontSize:10, color:o.fg, lineHeight:1.6, textTransform:'none' }}>{o.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Motivation column ─────────────────────────────────────────────────────────
function MotivationColumn({ visible, completedCount, onHealthCheck, style }: {
  visible: boolean; completedCount: number; onHealthCheck: (msg: string) => void;
  style?: React.CSSProperties;
}) {
  const [bubbles, setBubbles] = useState<BubbleMsg[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval>|null>(null);
  const keyRef   = useRef(0);

  const push = useCallback((img: string, alt: string) => {
    const k = keyRef.current++;
    setBubbles(prev => [...prev.slice(-4), { img, alt, key: k }]);
    // Longer messages need longer to read, so scale the on-screen time with the text
    // length: short bubbles stay ~4s, the long reminders linger up to ~11s.
    const duration = Math.min(11000, Math.max(4000, alt.length * 110));
    setTimeout(() => setBubbles(prev => prev.filter(b => b.key !== k)), duration);
  }, []);

  useEffect(() => {
    if (!visible) { timerRef.current && clearInterval(timerRef.current); return; }

    // Varied motivation/reminder bubble drawn from ALL the Figma "motivation messages"
    // — so the encouraging lines (Good job!, Keep it up, You shine…) appear too, not
    // just the reminders. Fires soon after start, then every couple of minutes.
    const showBubble = () => {
      const pick = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
      playRetroBeep();
      push(pick.img, pick.alt);
    };
    const first = setTimeout(showBubble, 18 * 1000);
    timerRef.current = setInterval(showBubble, 2 * 60 * 1000);

    // Health reminders (water, stretch, rest your eyes, bathroom) come with a
    // confirmation popup, on a slower cadence so they don't nag.
    const healthTimer = setInterval(() => {
      const health = MESSAGES.filter(m => m.isHealth);
      const pick = health[Math.floor(Math.random() * health.length)];
      push(pick.img, pick.alt);
      setTimeout(() => onHealthCheck(pick.alt), 1500);
    }, 12 * 60 * 1000);

    return () => { clearTimeout(first); timerRef.current && clearInterval(timerRef.current); clearInterval(healthTimer); };
  }, [visible, push, onHealthCheck]);

  useEffect(() => {
    if (!visible || completedCount === 0) return;
    playTaskComplete();
    const pick = COMPLETION_MESSAGES[Math.min(completedCount - 1, COMPLETION_MESSAGES.length - 1)];
    push(pick, 'Task complete!');
  }, [completedCount, visible, push]);

  if (!visible) return null;
  return (
    <div style={{ position:'absolute', bottom:20, left:20, zIndex:200, display:'flex', flexDirection:'column', alignItems:'flex-start', gap:4, pointerEvents:'none', ...style }}>
      {bubbles.map(b => <PixelSpeechBubble key={b.key} msg={b} />)}
    </div>
  );
}

// ── Pomodoro banner ───────────────────────────────────────────────────────────
function PomodoroBanner({ phase, round }: { phase: 'focus'|'rest'; round: number }) {
  return (
    <div style={{ position:'fixed', top:80, left:'50%', transform:'translateX(-50%)', background:phase==='focus'?'#ff4081':'#4caf50', border:'3px solid #000', boxShadow:'4px 4px 0 #000', padding:'10px 24px', zIndex:200, fontFamily:"'Press Start 2P',monospace", fontSize:9, color:'#fff', letterSpacing:2 }}>
      {phase==='focus'?`⏱ FOCUS — ROUND ${round}`:'🌿 REST TIME'}
    </div>
  );
}

// ── Final mood picker ─────────────────────────────────────────────────────────
function MoodPicker({ onSelect }: { onSelect: (m: MoodType) => void }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ background:'#fff', border:'3px solid #000', boxShadow:'8px 8px 0 #000', padding:36, maxWidth:460, width:'90vw' }}>
        <p style={{ fontFamily:"'Press Start 2P',monospace", fontSize:10, marginBottom:28, textAlign:'center', letterSpacing:2 }}>HOW ARE YOU FEELING?</p>
        <div style={{ display:'flex', gap:16, justifyContent:'center', flexWrap:'wrap' }}>
          {MOODS.map(m => (
            <button key={m.key} onClick={() => onSelect(m.key)} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:10, background:m.color, border:'3px solid #000', boxShadow:'3px 3px 0 #000', padding:'18px 22px', cursor:'pointer', fontFamily:"'Press Start 2P',monospace", fontSize:7, letterSpacing:1 }}>
              <span style={{ fontSize:36 }}>{m.emoji}</span>{m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Body Doubling picker ──────────────────────────────────────────────────────
function BodyDoublingPicker({ onSelect, onClose }: { onSelect: (m: BDMode) => void; onClose: () => void }) {
const OPTIONS: { mode: BDMode; label: string; emoji: string; color: string; desc: string }[] = [
  { mode: 'lofi',     label: 'Body Doubling with Lofi Girl',                  emoji: '🎵', color: '#e879f9', desc: 'Study alongside an animated character with lofi background music. Great for getting into flow.' },
  { mode: 'adhd',     label: 'Body Doubling for ADHD',                        emoji: '🧠', color: '#00EDFF', desc: 'No forced breaks. You choose when to pause. Task-focused videos to keep you company.' },
  { mode: 'pomodoro', label: 'Body Doubling for Neurotypicals with Pomodoro', emoji: '🍅', color: '#FF8A57', desc: 'Structured 25 min focus + 5 min rest cycles. Best for neurotypicals or people who like routine.' },
  { mode: 'ambient',  label: 'Ambient Background Music & Nature Sounds',      emoji: '🌧', color: '#69f0ae', desc: 'Feel like you are working in a library, café or bookstore. Sounds to help you focus quietly.' },
];
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:400, display:'flex', alignItems:'center', justifyContent:'center', animation:'fadeInBg 0.18s ease' }}>
      <div style={{ background:'#fff', border:'3px solid #000', boxShadow:'6px 6px 0 #000', minWidth:360, maxWidth:500, width:'90vw', animation:'popIn 0.22s cubic-bezier(.34,1.56,.64,1)', fontFamily:"'Press Start 2P',monospace" }}>
        <div style={{ background:'#f5a623', borderBottom:'2px solid #000', padding:'6px 10px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontSize:8, color:'#000', letterSpacing:1 }}>Choose mode</span>
          <div onClick={onClose} style={{ width:12, height:12, background:'#f87171', border:'1px solid #000', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:8, color:'#fff', fontWeight:900 }}>×</div>
        </div>
        <div style={{ padding:'18px 20px 10px', display:'flex', flexDirection:'column', gap:10 }}>
          <div style={{ fontSize:8, color:'#000', letterSpacing:1, marginBottom:4 }}>CHOOSE YOUR MODE</div>
{OPTIONS.map(o => (
  <button key={o.mode} onClick={() => onSelect(o.mode)}
    style={{ display:'flex', alignItems:'flex-start', gap:12, background:o.color+'18', border:`2px solid ${o.color}`, padding:'12px 16px', cursor:'pointer', boxShadow:`3px 3px 0 ${o.color}60`, textAlign:'left', width:'100%' }}>
    <span style={{ fontSize:24, flexShrink:0 }}>{o.emoji}</span>
    <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
      <span style={{ fontFamily:"'Press Start 2P',monospace", fontSize:7.5, color:'#000', lineHeight:1.8 }}>{o.label}</span>
      <span style={{ fontFamily:"'Fira Mono',monospace", fontSize:9.5, color:'#444', lineHeight:1.6 }}>{o.desc}</span>
    </div>
  </button>
))}
        </div>
      </div>
    </div>
  );
}

// ── Video panel (body doubling + ambient) ─────────────────────────────────────
function VideoPanel({ mode, onClose }: { mode: BDMode; onClose: () => void }) {
  const isAmbient = mode === 'ambient';
  const videos    = isAmbient ? AMBIENT_VIDEOS : COWORK_VIDEOS[mode as Exclude<BDMode,'ambient'>];
  const [videoIdx, setVideoIdx] = useState(0);
  const current = videos[videoIdx];
  const src = `https://www.youtube-nocookie.com/embed/${current.id}?autoplay=1&mute=1&modestbranding=1&rel=0`;

  // Scale the panel to the viewport so it's comfortably large on a monitor while still
  // fitting a small laptop screen.
  const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const width  = Math.round(Math.min(560, Math.max(300, vw * 0.32)));
  const videoH = Math.round((width * 9) / 16);

  const modeLabel: Record<BDMode, string> = {
    lofi: '🎵 Lofi Girl', adhd: '🧠 ADHD Focus', pomodoro: '🍅 Pomodoro', ambient: '🌧 Ambient',
  };
  const modeColor: Record<BDMode, string> = {
    lofi: '#e879f9', adhd: '#00EDFF', pomodoro: '#FF8A57', ambient: '#69f0ae',
  };

  return (
    <div style={{ position:'fixed', bottom:20, right:20, zIndex:100, background:'#1a1a2e', border:`2px solid ${modeColor[mode]}`, boxShadow:'4px 4px 0 #000', width, borderRadius:4 }}>
      <div style={{ background:modeColor[mode], padding:'7px 12px', fontFamily:"'Press Start 2P',monospace", fontSize:9, color:'#000', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <span>📺 {modeLabel[mode]}</span>
        <div onClick={onClose} style={{ width:18, height:18, background:'#f87171', border:'1px solid #000', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, color:'#fff', fontWeight:900 }}>×</div>
      </div>
      <div style={{ display:'flex', gap:5, padding:'8px 10px', flexWrap:'wrap' }}>
        {videos.map((v, i) => (
          <button key={v.id} onClick={() => setVideoIdx(i)}
            style={{ fontFamily:"'Press Start 2P',monospace", fontSize:8, padding:'4px 8px', background:videoIdx===i?modeColor[mode]:'rgba(255,255,255,0.1)', color:videoIdx===i?'#000':'#aaa', border:`1px solid ${videoIdx===i?modeColor[mode]:'#444'}`, cursor:'pointer' }}>
            {v.label}
          </button>
        ))}
      </div>
      <iframe key={current.id} src={src} title={current.label} style={{ width:'100%', height:videoH, border:'none', display:'block' }} allow="autoplay; fullscreen" allowFullScreen />
    </div>
  );
}

// ── Pixel button ──────────────────────────────────────────────────────────────
function PBtn({ children, onClick, color = '#f0ede4', textColor = '#000', disabled = false }: {
  children: React.ReactNode; onClick: () => void; color?: string; textColor?: string; disabled?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <button onClick={onClick} disabled={disabled}
      onMouseDown={() => setPressed(true)} onMouseUp={() => setPressed(false)} onMouseLeave={() => setPressed(false)}
      style={{ fontFamily:"'Press Start 2P',monospace", fontSize:8, letterSpacing:1.5, color:textColor, background:color, border:'2px solid #000', padding:'10px 16px', cursor:disabled?'not-allowed':'pointer', boxShadow:pressed?'inset 2px 2px 0 #666':'3px 3px 0 #000', transform:pressed?'translate(2px,2px)':'none', transition:'transform 0.05s, box-shadow 0.05s', opacity:disabled?0.5:1, minWidth:90 }}>
      {children}
    </button>
  );
}

// ── Timer help window — exact Figma "help window" chrome from frame "timer main"
//    (246:7217): thick purple border, corner accent dots, bottom two-tone bar,
//    lavender scrollbar, real copy. Same construction as the pinboard-editor
//    help windows since Figma reuses this exact chrome. Closes only with X. ──
// Figma sets this copy as separate paragraphs, not one block — keep the breaks so
// it's actually readable. Wording (and its typos) left exactly as designed.
const TIMER_HELP_PARAGRAPHS = [
  "The timer will take the checklist you created in moodboard to create statistics of your mood, failed and succesfully done tasks, etc.",
  "You can also start without a pinboard / moodboard, but its recommended it to create one to keep the motivation and concentration high.",
  "When you pause you can continue later and when you stop the Timer all tasks are canceled.",
  "By default the timer is set to work for ADHD people: focusing in one goal straight without interrumptions or with manual paused if needed. But if you are non ADHD you can use Pomodoro if it works for you.",
  "When you finish you get an overall score based on the time you spend focused, the time you spend distracted, etc. This will help you stay motivated when you distract.",
  "If you don't get distracted and manage to do all the tasks in your checklist you will geat a lot of power ups that will help boost the overall score.",
  "You can save directly a sreenshot of the overall score and the progress when you use the timer. Sharing your progress also help you for maintining motivation.",
];

function TimerHelpWindow({ scale }: { scale: number }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const px = (v: number) => v * scale;
  const dot: React.CSSProperties = { position: 'absolute', width: px(4), height: px(4), background: '#855cc6' };
  return (
    <div style={{ position: 'absolute', top: px(712), left: px(1141), width: px(274), height: px(293) }}>
      <div style={{ position: 'absolute', top: px(6), left: px(6), right: -px(6), bottom: -px(6), background: '#1c1c1c' }} />
      <div style={{ position: 'absolute', inset: 0, background: '#5d31ff' }}>
        <div style={{ ...dot, top: 0, left: 0 }} /><div style={{ ...dot, top: 0, right: 0 }} />
        <div style={{ ...dot, bottom: px(7), left: 0 }} /><div style={{ ...dot, bottom: px(7), right: 0 }} />
        <div style={{ position: 'absolute', top: px(24), left: px(1), right: px(1), bottom: px(2 + 7), background: '#fff' }}>
          {/* Figma: title Passion One 24, body Fira Mono 12 — both were undersized. */}
          <div style={{ fontFamily: "'Passion One', sans-serif", fontWeight: 700, fontSize: px(24), color: '#555', lineHeight: 1.1, padding: `${px(12)}px ${px(14)}px 0` }}>How to use the Timer?</div>
          <div className="figma-scroll-pink" style={{ position: 'absolute', top: px(48), left: px(3), right: px(3), bottom: px(4), overflowY: 'auto', overflowX: 'hidden', padding: `0 ${px(11)}px ${px(8)}px`, fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#555', lineHeight: 1.45 }}>
            {TIMER_HELP_PARAGRAPHS.map((p, i) => (
              <p key={i} style={{ margin: `0 0 ${px(12)}px` }}>{p}</p>
            ))}
          </div>
        </div>
        <div style={{ position: 'absolute', bottom: 0, left: px(8), right: px(8), height: px(7), background: '#e4caff' }}>
          <div style={{ position: 'absolute', left: -px(4), top: 0, width: px(7), height: px(7), background: '#ad83e5' }} />
          <div style={{ position: 'absolute', right: -px(4), top: 0, width: px(7), height: px(7), background: '#ad83e5' }} />
        </div>
        <img src={timerWindowControls} alt="" onClick={() => setClosed(true)} style={{ position: 'absolute', top: px(7), right: px(7), width: px(44), height: 'auto', maxWidth: 'none', maxHeight: 'none', cursor: 'pointer', zIndex: 5 }} />
      </div>
    </div>
  );
}

// ── Setup screen — exact Figma frame "timer main" (246:3807) ─────────────────
const TIMER_CANVAS_W = 1440, TIMER_CANVAS_H = 1024;

// Board selector pills — the Figma button asset is 134x40, so keep that exact
// aspect (scaled down) rather than squashing it into an arbitrary box.
const BOARD_BTN_W = 118;
const BOARD_BTN_H = Math.round(BOARD_BTN_W * 40 / 134); // keeps the pill's shape
const MAX_BOARD_BUTTONS = 5;

const retroFont: React.CSSProperties = { fontFamily: "'Press Start 2P', monospace" };

function balanceLabel(v: number): string {
  if (v >= 80) return 'GREAT';
  if (v >= 60) return 'GOOD';
  if (v >= 40) return 'OK';
  return 'LOW';
}
function fmtMin(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m > 0 ? `${m} min` : `${seconds}s`;
}

function SetupScreen({ pinboards, selectedId, onSelectPinboard, usePomodoro, onTogglePomodoro, bodyDoublingMode, onToggleBodyDoubling, onStart, onBack, play, fxMuted, onToggleMute, investedSeconds, distractedSeconds, restSeconds, taskMoods, completedIds, onCreatePinboard }: {
  pinboards: Pinboard[]; selectedId: string | null; onSelectPinboard: (id: string) => void;
  usePomodoro: boolean; onTogglePomodoro: () => void;
  bodyDoublingMode: BDMode | null; onToggleBodyDoubling: () => void;
  onStart: () => void; onBack: () => void;
  play: (fn: (ctx: AudioContext) => void) => void;
  fxMuted: boolean; onToggleMute: () => void;
  investedSeconds: number; distractedSeconds: number; restSeconds: number;
  taskMoods: TaskMoodEntry[]; completedIds: string[];
  onCreatePinboard: () => void;
}) {
  const pb    = pinboards.find(p => p.id === selectedId);
  const tasks = pb?.items.filter(i => i.type === 'checklist').flatMap(i => i.tasks ?? []) ?? [];
  const user = loadUser();
  const hasPinboards = pinboards.length > 0;

  const [scale, setScale] = useState(() => Math.min(window.innerWidth / TIMER_CANVAS_W, window.innerHeight / TIMER_CANVAS_H));
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / TIMER_CANVAS_W, window.innerHeight / TIMER_CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const px = (v: number) => v * scale;
  const sw = TIMER_CANVAS_W * scale, sh = TIMER_CANVAS_H * scale;

  // ── Real metrics derivation ──────────────────────────────────────────────
  const lastSession = [...loadCompletedSessions()].sort((a,b) => b.timestamp - a.timestamp)[0];
  const lastScores  = lastSession ? calculateScore(lastSession) : null;
  const hpBalance = balanceLabel(lastScores ? lastScores.hp : Math.round((user.hearts / 5) * 100));
  const mpBalance = balanceLabel(lastScores ? lastScores.mp : user.moodBattery);
  const moodBalance = taskMoods.length
    ? balanceLabel(taskMoods.reduce((a,tm) => a + moodToScore(tm.mood), 0) / taskMoods.length)
    : '—';
  const allMoods = taskMoods.length ? taskMoods.map(tm => tm.mood).join(', ') : 'none yet';
  const totalPowerUps = user.powerUps.reduce((a,p) => a+p.count, 0);
  const powerUpsGained = 0; // real session-scoped counter — power-ups are awarded at session end (Overall Score), so a fresh session starts at 0

  return (
    <div style={{ width:'100vw', height:'100vh', overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', background:'#f7efe3', fontFamily:"'Fira Mono',monospace" }}>
      <div style={{ position:'relative', width:sw, height:sh, flexShrink:0 }}>

        {/* Back arrow */}
        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back" style={{ position:'absolute', top:px(31), left:px(25), width:px(30), height:px(27), background:'none', border:'none', padding:0, cursor:'pointer' }}>
          <img src={timerBackArrow} alt="" style={{ width:'100%', height:'100%', maxWidth:'none', maxHeight:'none' }} />
        </button>

        {/* Pinboard selector — real Figma green pill buttons at their native 134:40
            aspect (never stretched). The board being previewed keeps the original
            green; the others are dulled. No scrollbar — the row just fits. */}
        {hasPinboards && (
          <div style={{ position:'absolute', top:px(28), left:px(70), display:'flex', gap:px(8), alignItems:'center' }}>
            {pinboards.slice(0, MAX_BOARD_BUTTONS).map((p, i) => {
              const isSel = selectedId === p.id;
              return (
                <button key={p.id} onClick={() => onSelectPinboard(p.id)}
                  style={{ position:'relative', flexShrink:0, width:px(BOARD_BTN_W), height:px(BOARD_BTN_H), background:'none', border:'none', padding:0, cursor:'pointer',
                           display:'flex', alignItems:'center', justifyContent:'center',
                           filter: isSel ? 'none' : 'saturate(0.45) brightness(0.85)', opacity: isSel ? 1 : 0.65 }}>
                  <img src={btnPillGreen} alt="" style={{ position:'absolute', inset:0, width:'100%', height:'100%', maxWidth:'none', maxHeight:'none' }} />
                  {/* Figma labels these in Press Start 2P — uppercase, centred in the pill. */}
                  <span style={{ position:'relative', ...retroFont, fontSize:px(8), color:'#000', letterSpacing:px(0.5), lineHeight:1, paddingBottom:px(2) }}>BOARD {i+1}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Pinboard preview — one solid wood frame flush around the board, exactly like
            the editor (single #dfa66b border, thicker on the sides). The board itself is
            rendered LIVE rather than as a flat snapshot, so a long checklist still scrolls. */}
        <div style={{
          position:'absolute', top:px(97), left:px(37), width:px(929), height:px(632),
          boxSizing:'border-box', background:'#dfa66b',
          borderStyle:'solid', borderColor:'#dfa66b',
          borderTopWidth:px(10), borderBottomWidth:px(10), borderLeftWidth:px(14), borderRightWidth:px(14),
          boxShadow:`${px(4)}px ${px(4)}px ${px(12)}px rgba(0,0,0,0.25)`,
        }}>
          <div style={{ position:'relative', width:'100%', height:'100%', overflow:'hidden' }}>
            {hasPinboards && pb && (
              <PinboardPreview pinboard={pb} width={px(929 - 28)} height={px(632 - 20)} />
            )}
            {!hasPinboards && (
              <div style={{
                position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:px(18),
                backgroundImage:`url(${timerCorkTexture})`, backgroundSize:'cover', backgroundPosition:'center',
              }}>
                <span style={{ fontFamily:"'Press Start 2P',monospace", fontWeight:700, fontSize:px(24), color:'#fff', textShadow:'2px 2px 0 rgba(0,0,0,0.4)', letterSpacing:2 }}>PINBOARD EMPTY</span>
                <button onClick={onCreatePinboard} style={{ background:'none', border:'none', padding:0, cursor:'pointer', width:px(102), height:px(40) }}>
                  <img src={btnCreatePinboard} alt="Create" style={{ width:'100%', height:'100%', maxWidth:'none', maxHeight:'none' }} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Timer icon */}
        {/* Hourglass — Figma draws the long shadow as a MULTIPLY layer. Exported flat
            it bakes against white and reads as a solid white blob, so keep the two
            layers apart and reproduce the blend: white multiplies away, grey darkens. */}
        <img src={timerShadow} alt="" style={{ position:'absolute', top:px(134), left:px(1143), width:px(202), height:px(293), maxWidth:'none', maxHeight:'none', mixBlendMode:'multiply', pointerEvents:'none' }} />
        <img src={timerGlass}  alt="" style={{ position:'absolute', top:px(134), left:px(1143), width:px(122), height:px(213), maxWidth:'none', maxHeight:'none', pointerEvents:'none' }} />

        {/* Start button */}
        <button onClick={onStart} disabled={!hasPinboards} aria-label="Start"
          style={{ position:'absolute', top:px(404), left:px(1152), width:px(102), height:px(40), background:'none', border:'none', padding:0, cursor:hasPinboards?'pointer':'not-allowed', opacity:hasPinboards?1:0.5 }}>
          <img src={btnStart} alt="Start" style={{ width:'100%', height:'100%', maxWidth:'none', maxHeight:'none' }} />
        </button>

        {/* Body doubling checkbox + label */}
        <div onClick={() => { play(playCheck); onToggleBodyDoubling(); }} style={{ position:'absolute', top:px(469), left:px(1057), width:px(13), height:px(13), border:`${Math.max(1,px(2))}px solid #000`, background:bodyDoublingMode!==null?'#e879f9':'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          {bodyDoublingMode!==null && <span style={{ color:'#fff', fontSize:px(10), fontWeight:700 }}>✓</span>}
        </div>
        <div onClick={() => { play(playCheck); onToggleBodyDoubling(); }} style={{ position:'absolute', top:px(470), left:px(1081), width:px(170), fontFamily:"'Patrick Hand',sans-serif", fontSize:px(11), color:'#000', lineHeight:1, whiteSpace:'nowrap', cursor:'pointer' }}>
          ENABLE BODY DOUBLING
        </div>

        {/* Pomodoro checkbox + label */}
        <div onClick={() => { play(playCheck); onTogglePomodoro(); }} style={{ position:'absolute', top:px(469), left:px(1249), width:px(13), height:px(13), border:`${Math.max(1,px(2))}px solid #000`, background:usePomodoro?'#e879f9':'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
          {usePomodoro && <span style={{ color:'#fff', fontSize:px(10), fontWeight:700 }}>✓</span>}
        </div>
        <div onClick={() => { play(playCheck); onTogglePomodoro(); }} style={{ position:'absolute', top:px(470), left:px(1273), width:px(95), fontFamily:"'Patrick Hand',sans-serif", fontSize:px(11), color:'#000', lineHeight:1, whiteSpace:'nowrap', cursor:'pointer' }}>
          USE POMODORO
        </div>

        {/* Body doubling info tip */}
        <img src={timerInfoIcon} alt="" style={{ position:'absolute', top:px(503), left:px(1052), width:px(21), height:px(21), maxWidth:'none', maxHeight:'none' }} />
        <div style={{ position:'absolute', top:px(501), left:px(1080), width:px(273), fontSize:px(8), color:'rgba(0,0,0,0.5)', lineHeight:1.4, fontFamily:"'Fira Mono',monospace" }}>
          Body doubling is a productivity and focus strategy where you complete a task in the presence of another person. HIGHLY RECOMMENDED FOR ADHDERS
        </div>

        {/* Metrics — all real tracked variables. Session-progress fields start at 0;
            hearts/mood battery/HP/MP reflect real current (usually-full) user state. */}
        <div style={{ position:'absolute', top:px(772), left:px(46), width:px(912) }}>
          <div style={{ fontFamily:"'Passion One', sans-serif", fontWeight:700, fontSize:px(20), color:'#000', marginBottom:px(10) }}>METRICS</div>
          <div style={{ fontFamily:"'Fira Mono',monospace", fontSize:px(12), color:'#555', lineHeight:1.8 }}>
            Total tasks: {completedIds.length}/{tasks.length} / Estimated time invested (in all tasks): {fmtMin(investedSeconds)} / Estimated time distracted: {fmtMin(distractedSeconds)}<br />
            Estimated time for rest: {fmtMin(restSeconds)} / <br /><br />
            Power ups gained: {powerUpsGained} / Total power ups: {totalPowerUps}<br /><br />
            Mood balance: {moodBalance} / All moods: {allMoods}<br />
            Hearts (life): {user.hearts}/5 / Mood battery: {user.moodBattery}/100<br /><br />
            HP balance: {hpBalance} / MP balance: {mpBalance}
          </div>
        </div>

        <div style={{ position:'absolute', top:px(8), right:px(24), display:'flex', alignItems:'center', gap:px(10) }}>
          <MuteButton muted={fxMuted} onToggle={onToggleMute} />
        </div>

        <TimerHelpWindow scale={scale} />
      </div>
    </div>
  );
}

// ── Running screen — exact Figma frame "timer in progress" (251:17495) ────────
// Every value shown is a real session variable; nothing is a static mock.

const MOOD_BAR_COLOR: Record<MoodType, string> = {
  happy:   '#1ad866',   // exact Figma fills
  neutral: '#ffdc31',
  bad:     '#ff48f6',
  bored:   '#ff48f6',
};
const MOOD_BAR_ICON: Record<MoodType, string> = {
  happy: moodHappyIcon, bad: moodBadIcon, neutral: moodNeutralIcon, bored: moodBoredIcon,
};
// Figma lays the four mood meters out across the header at these x positions.
const MOOD_BAR_LAYOUT: { mood: MoodType; iconX: number; barX: number }[] = [
  { mood: 'happy',   iconX: 432, barX: 461 },
  { mood: 'bad',     iconX: 584, barX: 611 },
  { mood: 'neutral', iconX: 734, barX: 763 },
  { mood: 'bored',   iconX: 886, barX: 916 },
];

/** A mood meter: share of this session's logged task-moods that were this mood. */
function MoodMeter({ mood, pct, iconX, barX, scale }: { mood: MoodType; pct: number; iconX: number; barX: number; scale: number }) {
  const px = (v: number) => v * scale;
  return (
    <>
      <img src={MOOD_BAR_ICON[mood]} alt={mood} title={`${mood}: ${Math.round(pct)}%`}
        style={{ position: 'absolute', top: px(31), left: px(25 + iconX), width: px(18), height: px(18), maxWidth: 'none', maxHeight: 'none' }} />
      <div title={`${mood}: ${Math.round(pct)}%`} style={{
        position: 'absolute', top: px(31), left: px(25 + barX), width: px(104), height: px(18),
        border: `${Math.max(1, px(2))}px solid #000`, borderRadius: px(9), background: '#fff',
        boxSizing: 'border-box', overflow: 'hidden',
      }}>
        <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: MOOD_BAR_COLOR[mood], transition: 'width 0.35s ease' }} />
      </div>
    </>
  );
}

function RunningScreen({
  phase, elapsed, pomoPhase, pomoRound, pomoElapsed, usePomodoro, tasks, completedIds,
  onToggleTask, onPause, onResume, onStop, onDone, activePinboard, onHealthCheck, onBack,
  play, fxMuted, onToggleMute, bgMuted, onToggleBgMute, darkMode, onToggleDarkMode,
  taskMoods, hearts, moodBattery, avatarType, avatarId,
  distractedSeconds, restSeconds, powerUpsGained,
  bodyDoublingMode, onReopenVideo,
}: {
  phase: 'focus'|'rest'|'paused'; elapsed: number; pomoPhase: 'focus'|'rest'; pomoRound: number; pomoElapsed: number;
  usePomodoro: boolean; tasks: Task[]; completedIds: string[];
  onToggleTask: (id: string) => void;
  onPause: () => void; onResume: () => void; onStop: () => void; onDone: () => void; onBack: () => void;
  activePinboard: Pinboard | undefined;
  onHealthCheck: (msg: string) => void;
  play: (fn: (ctx: AudioContext) => void) => void;
  fxMuted: boolean; onToggleMute: () => void;
  bgMuted: boolean; onToggleBgMute: () => void;
  darkMode: boolean; onToggleDarkMode: () => void;
  taskMoods: TaskMoodEntry[];
  hearts: number; moodBattery: number; avatarType: string; avatarId: number;
  distractedSeconds: number; restSeconds: number; powerUpsGained: number;
  bodyDoublingMode: BDMode | null;
  onReopenVideo: () => void;
}) {
  const [scale, setScale] = useState(() => Math.min(window.innerWidth / TIMER_CANVAS_W, window.innerHeight / TIMER_CANVAS_H));
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / TIMER_CANVAS_W, window.innerHeight / TIMER_CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const px = (v: number) => v * scale;
  const sw = TIMER_CANVAS_W * scale, sh = TIMER_CANVAS_H * scale;

  const rootRef = useRef<HTMLDivElement>(null);
  const isRunning = phase === 'focus' || phase === 'rest';
  const done = completedIds.length;
  const total = tasks.length;

  // Pomodoro counts down within the phase; the plain timer counts up.
  const displaySeconds = usePomodoro
    ? Math.max(0, (pomoPhase === 'focus' ? POMO_FOCUS : POMO_REST) - pomoElapsed)
    : elapsed;

  // Mood meters: real share of the moods logged after each finished task.
  const moodPct = (m: MoodType) =>
    taskMoods.length ? (taskMoods.filter(t => t.mood === m).length / taskMoods.length) * 100 : 0;

  // Screenshot / share the live progress.
  const [busy, setBusy] = useState<null | 'shot' | 'share'>(null);
  const [showShare, setShowShare] = useState(false);
  const bg = darkMode ? '#2a2a3e' : '#f7efe3';

  // The screenshot is a straight render of the screen, dark mode included.
  const handleScreenshot = async () => {
    play(playSmallClick);
    setBusy('shot');
    try {
      if (rootRef.current) {
        await downloadNode(rootRef.current, `focus_progress_${new Date().toISOString().slice(0, 10)}`, { background: bg });
      }
    } finally { setBusy(null); }
  };

  const shareText = `I'm ${done}/${total} tasks into a ${Math.floor(elapsed / 60)} min focus session on FOCUS TIME! 🎯`;
  const shareEmailBody = `${shareText}

⏱ Focused: ${Math.floor(elapsed / 60)}m ${elapsed % 60}s
✅ Tasks done: ${done}/${total}
❤️ Hearts: ${hearts}/5
🔋 Mood battery: ${moodBattery}%

Sent from FOCUS TIME.`;

  const ink = darkMode ? '#f0ede4' : '#555';

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg, fontFamily: "'Fira Mono',monospace" }}>
      <div ref={rootRef} style={{ position: 'relative', width: sw, height: sh, flexShrink: 0, background: bg }}>

        {/* ── Header bar (Figma "headerbar", 25,20) ── */}
        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back"
          style={{ position: 'absolute', top: px(25), left: px(25), width: px(30), height: px(27), background: 'none', border: 'none', padding: 0, cursor: 'pointer', zIndex: 30 }}>
          <img src={timerBackArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        {/* Avatar + hearts (real) */}
        <img src={avatarSrc(avatarType, avatarId)} alt="Your avatar" style={{ position: 'absolute', top: px(23), left: px(118), width: px(31), height: px(31), maxWidth: 'none', maxHeight: 'none' }} />
        <div style={{ position: 'absolute', top: px(30), left: px(165), display: 'flex', gap: px(4) }} title={`${hearts}/5 hearts`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <img key={i} src={heartIcon} alt="" style={{ width: px(22), height: px(19), maxWidth: 'none', maxHeight: 'none', opacity: i < hearts ? 1 : 0.25, filter: i < hearts ? 'none' : 'grayscale(1)' }} />
          ))}
        </div>

        {/* Mood battery (real) — artwork is clipped, never redrawn */}
        <div style={{ position: 'absolute', top: px(30), left: px(347), display: 'flex', alignItems: 'center', gap: px(7) }}
          title={`Mood battery: ${moodBatteryBars(moodBattery)}/${MOOD_BATTERY_BARS}`}>
          <img src={moodHeartIcon} alt="" style={{ width: px(23), height: px(19), maxWidth: 'none', maxHeight: 'none' }} />
          <div style={{ position: 'relative', width: px(36), height: px(17) }}>
            <img src={batteryEmpty} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
            {/* Whole pink bars only — a bad/bored task drains one, a happy one wins it back. */}
            <div style={{ position: 'absolute', inset: 0, clipPath: moodBatteryClipPath(moodBattery), transition: 'clip-path 0.3s ease' }}>
              <img src={batteryFull} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
            </div>
          </div>
        </div>

        {/* Mood distribution meters (real, from this session's task moods) */}
        {MOOD_BAR_LAYOUT.map(m => (
          <MoodMeter key={m.mood} mood={m.mood} pct={moodPct(m.mood)} iconX={m.iconX} barX={m.barX} scale={scale} />
        ))}

        {/* Share + screenshot — the same Figma "overall score share" window, raised
            over the Timer screen (which is what stays visible behind it). */}
        <button onClick={() => { play(playSmallClick); setShowShare(true); }} disabled={busy !== null} aria-label="Share progress"
          style={{ position: 'absolute', top: px(24), left: px(1123), width: px(107), height: px(40), background: 'none', border: 'none', padding: 0, cursor: busy ? 'wait' : 'pointer', opacity: busy === 'share' ? 0.6 : 1 }}>
          <img src={btnShare} alt="Share" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={handleScreenshot} disabled={busy !== null} aria-label="Download screenshot"
          style={{ position: 'absolute', top: px(20), left: px(1261), width: px(154), height: px(44), background: 'none', border: 'none', padding: 0, cursor: busy ? 'wait' : 'pointer', opacity: busy === 'shot' ? 0.6 : 1 }}>
          <img src={btnScreenshot} alt="Screenshot" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        {/* Share-progress hint — a single line sitting in the gap between the header and
            the board, clear of both. */}
        <img src={timerInfoIcon} alt="" style={{ position: 'absolute', top: px(73), left: px(34), width: px(22), height: px(22), maxWidth: 'none', maxHeight: 'none' }} />
        <div style={{ position: 'absolute', top: px(76), left: px(64), fontFamily: "'Patrick Hand',sans-serif", fontSize: px(15), color: darkMode ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
          Share your progress to the internet stay motivated. You can also download the screenshot progress to keep a personal progress in your tasks.
        </div>

        {/* ── Pinboard (live, so a long checklist still scrolls) ── */}
        <div style={{
          position: 'absolute', top: px(102), left: px(34), width: px(929), height: px(632),
          boxSizing: 'border-box', background: '#dfa66b', borderStyle: 'solid', borderColor: '#dfa66b',
          borderTopWidth: px(10), borderBottomWidth: px(10), borderLeftWidth: px(14), borderRightWidth: px(14),
          boxShadow: `${px(4)}px ${px(4)}px ${px(12)}px rgba(0,0,0,0.25)`,
        }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
            {activePinboard
              ? <PinboardPreview pinboard={activePinboard} width={px(929 - 28)} height={px(632 - 20)} />
              : <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${timerCorkTexture})`, backgroundSize: 'cover' }} />}
          </div>
        </div>

        {/* ── Timer readout ── */}
        {/* Animated hourglass — a vector Lottie animation (crisp at any size, transparent),
            so the timer visibly "runs" without the GIF's pixelation. Square 150×150. */}
        <div style={{ position: 'absolute', top: px(108), left: px(1131), width: px(150), height: px(150), pointerEvents: 'none' }}>
          <DotLottieReact src={hourglassLottie} loop autoplay style={{ width: '100%', height: '100%' }} />
        </div>
        <div style={{ position: 'absolute', top: px(163), left: px(1036), width: px(94), fontFamily: "'Fira Mono',monospace", fontSize: px(19), color: ink, fontVariantNumeric: 'tabular-nums', letterSpacing: px(1) }}>
          {fmt(displaySeconds)}
        </div>
        {usePomodoro && (
          <div style={{ position: 'absolute', top: px(200), left: px(1036), width: px(120), fontFamily: "'Press Start 2P',monospace", fontSize: px(7), color: pomoPhase === 'focus' ? '#ff48f6' : '#1ad866', letterSpacing: px(1) }}>
            {pomoPhase === 'focus' ? `FOCUS R${pomoRound}` : 'REST'}
          </div>
        )}
        {phase === 'paused' && (
          <div style={{ position: 'absolute', top: px(228), left: px(1036), fontFamily: "'Press Start 2P',monospace", fontSize: px(7), color: '#f59e0b', letterSpacing: px(1) }}>PAUSED</div>
        )}

        {/* Sound meters (real mute state) + dark mode */}
        <BarMeterTimer label="FX" muted={fxMuted} color="#ff0079" top={133} onToggle={onToggleMute} scale={scale} darkMode={darkMode} />
        <BarMeterTimer label="BG" muted={bgMuted} color="#69f0ae" top={151} onToggle={onToggleBgMute} scale={scale} darkMode={darkMode} />
        <button onClick={onToggleDarkMode} title="Dark mode"
          style={{ position: 'absolute', top: px(176), left: px(1367), width: px(47), height: px(33), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={darkMode ? darkModeOff : darkModeOn} alt="" style={{ width: darkMode ? '89%' : '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
        </button>

        {/* ── Transport: STOP cuts the session (costs a heart), PAUSE/RESUME, DONE finishes it ── */}
        <button onClick={() => { play(playBack); onStop(); }} aria-label="Stop"
          style={{ position: 'absolute', top: px(274), left: px(1032), width: px(103), height: px(40), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={btnStop} alt="Stop" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={() => { play(playSmallClick); isRunning ? onPause() : onResume(); }} aria-label={isRunning ? 'Pause' : 'Resume'}
          style={{ position: 'absolute', top: px(274), left: px(1153), width: px(103), height: px(40), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={isRunning ? btnPause : btnStart} alt={isRunning ? 'Pause' : 'Resume'} style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={() => { play(playNavClick); onDone(); }} aria-label="Done"
          style={{ position: 'absolute', top: px(274), left: px(1276), width: px(102), height: px(40), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={btnDoneTimer} alt="Done" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        {/* ── Checklist window (real tasks, checkable, affects the score) ── */}
        <div style={{ position: 'absolute', top: px(324), left: px(1176), width: px(261), height: px(252) }}>
          <img src={checklistWindow} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
          {/* Content is inset from the sticky's edges so nothing sits on the tape or the folded corner. */}
          <div style={{ position: 'absolute', top: px(44), left: px(40), width: px(180), fontFamily: "'Press Start 2P',monospace", fontSize: px(7), color: '#3d2e05' }}>
            {done}/{total} DONE
          </div>
          <div className="pb-scroll" style={{ position: 'absolute', top: px(66), left: px(40), width: px(180), height: px(140), overflowY: 'auto', paddingRight: px(6) }}>
            {tasks.length === 0 && (
              <div style={{ fontFamily: "'Patrick Hand',sans-serif", fontSize: px(13), color: 'rgba(0,0,0,0.45)' }}>No checklist on this pinboard.</div>
            )}
            {tasks.map(t => {
              const isDone = completedIds.includes(t.id);
              return (
                <label key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: px(7), marginBottom: px(7), cursor: 'pointer' }}>
                  <div onClick={() => { play(playCheck); onToggleTask(t.id); }}
                    style={{ width: px(13), height: px(13), border: `${Math.max(1, px(2))}px solid #000`, background: isDone ? '#1ad866' : 'transparent', flexShrink: 0, marginTop: px(2), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {isDone && <span style={{ color: '#000', fontSize: px(10), fontWeight: 900, lineHeight: 1 }}>✓</span>}
                  </div>
                  <span style={{ fontFamily: "'Patrick Hand',sans-serif", fontSize: px(15), lineHeight: 1.1, color: isDone ? 'rgba(0,0,0,0.4)' : '#000', textDecoration: isDone ? 'line-through' : 'none' }}>
                    {t.text}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* ── Metrics (all real, live) ── kept clear of the music player to its right */}
        <div style={{ position: 'absolute', top: px(772), left: px(46), width: px(610) }}>
          <div style={{ fontFamily: "'Passion One', sans-serif", fontWeight: 700, fontSize: px(20), color: darkMode ? '#f0ede4' : '#000', marginBottom: px(8) }}>METRICS</div>
          <div style={{ fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: ink, lineHeight: 1.7 }}>
            Total tasks: {done}/{total} / Estimated time invested (in all tasks): {fmtMin(elapsed)} / Estimated time distracted: {fmtMin(distractedSeconds)}<br />
            Estimated time for rest: {fmtMin(restSeconds)} /<br /><br />
            Power ups gained: {powerUpsGained}<br /><br />
            Mood balance: {taskMoods.length ? balanceLabel(taskMoods.reduce((a, tm) => a + moodToScore(tm.mood), 0) / taskMoods.length * 25) : '—'} / All moods: {taskMoods.length ? taskMoods.map(t => t.mood).join(', ') : 'none yet'}<br />
            Hearts (life): {hearts}/5 / Mood battery: {moodBattery}/100
          </div>
        </div>

        {/* Music player — the same component Main View uses, at its Figma spot here */}
        <MusicPlayer scale={scale} bgMuted={bgMuted} playFx={play} top={808} left={678} playlistPlacement="above" />

        {/* Body-doubling video panel can be reopened while working — sits just below the
            pinboard, on its right-hand side. */}
        {bodyDoublingMode && (
          <button onClick={onReopenVideo}
            style={{ position: 'absolute', top: px(742), left: px(806), fontFamily: "'Press Start 2P',monospace", fontSize: px(10), background: '#ffdc31', color: '#000', border: `${Math.max(1, px(2))}px solid #000`, boxShadow: `${px(2)}px ${px(2)}px 0 #000`, padding: `${px(6)}px ${px(12)}px`, cursor: 'pointer' }}>
            REOPEN VIDEO
          </button>
        )}

        {/* Motivational messages bubble in on the left — over the board's lower-left,
            so they don't sit on top of the metrics text below it. */}
        <MotivationColumn visible={isRunning} completedCount={done} onHealthCheck={onHealthCheck}
          style={{ left: px(60), bottom: px(310), zIndex: 40 }} />
      </div>

      {showShare && (
        <ShareModal
          shareText={shareText}
          emailSubject="Look how much I've concentrated! 🎯"
          emailBody={shareEmailBody}
          capture={{ el: () => rootRef.current, background: bg, filename: 'focus_progress' }}
          onClose={() => setShowShare(false)}
          play={play}
        />
      )}
    </div>
  );
}

/** FX / BG sound meters, Figma positions inside the Timer In Progress header. */
function BarMeterTimer({ label, muted, color, top, onToggle, scale, darkMode }: {
  label: string; muted: boolean; color: string; top: number; onToggle: () => void; scale: number; darkMode: boolean;
}) {
  const px = (v: number) => v * scale;
  return (
    <div style={{ position: 'absolute', top: px(top), left: px(1321), display: 'flex', alignItems: 'center', gap: px(5) }}>
      <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(6), color: darkMode ? '#f0ede4' : '#000' }}>{label}</span>
      <span style={{ fontSize: px(9), cursor: 'pointer' }} onClick={onToggle}>{muted ? '🔇' : '🔊'}</span>
      <div style={{ display: 'flex', gap: px(1.5) }}>
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} style={{ width: px(3), height: px(9), background: muted ? 'rgba(0,0,0,0.15)' : color }} />
        ))}
      </div>
    </div>
  );
}

// ── Main TimerScreen ──────────────────────────────────────────────────────────
interface Props { pinboards: Pinboard[]; onBack: () => void; onSessionComplete: (session: CompletedSession) => void; onCreatePinboard: () => void; }

export function TimerScreen({ pinboards: initialPinboards, onBack, onSessionComplete, onCreatePinboard }: Props) {
  const [fxMuted, setFxMuted]           = useState(false);
  // BG mute belongs to the shared player, so it survives a screen change too.
  const [bgMuted, setBgMuted]           = useState(() => getMusicState().muted);
  const [darkMode, setDarkMode]         = useState(loadDarkMode);
  // Hearts / mood battery live in state so they can change mid-session and re-render.
  const [liveUser, setLiveUser]         = useState(() => loadUser());
  const { play }                        = useAudio(fxMuted);
  const [phase, setPhase]               = useState<'setup'|'focus'|'rest'|'paused'>('setup');
  const [elapsed, setElapsed]           = useState(0);
  const [usePomodoro, setUsePomodoro]   = useState(false);
  const [bodyDoublingMode, setBodyDoublingMode] = useState<BDMode|null>(null);
  const [showBDPicker, setShowBDPicker] = useState(false);
  const [showVideoPanel, setShowVideoPanel] = useState(true);
  const [videoAsMain, setVideoAsMain]   = useState(false);
  const [pomoRound, setPomoRound]       = useState(1);
  const [pomoPhase, setPomoPhase]       = useState<'focus'|'rest'>('focus');
  const [pomoElapsed, setPomoElapsed]   = useState(0);
  const [sessionStart, setSessionStart] = useState<number|null>(null);
  const [showMood, setShowMood]         = useState(false);
  // Post-session flow: loading window, then the "see your score?" prompt.
  const [finishing, setFinishing]       = useState<null | 'loading' | 'ask'>(null);
  const [closingMood, setClosingMood]   = useState<MoodType|null>(null);

  const [pendingTaskMood, setPendingTaskMood] = useState<{ taskId: string; taskText: string }|null>(null);
  const [taskMoods, setTaskMoods]             = useState<TaskMoodEntry[]>([]);
  const [pendingHealthCheck, setPendingHealthCheck] = useState<string|null>(null);
  const [healthChecks, setHealthChecks]             = useState<HealthCheckEntry[]>([]);
  const [hpBonus, setHpBonus]                       = useState(0);
  // Live metrics tracked for the METRICS panel — real session variables, all start at 0.
  const [distractedSeconds, setDistractedSeconds]   = useState(0);
  const [restSeconds, setRestSeconds]               = useState(0);
  // Per-task breakdown + pause count, for the Final Score receipt.
  const [taskTimings, setTaskTimings] = useState<TaskTiming[]>([]);
  const [pauseCount, setPauseCount]   = useState(0);
  // Why the current pause was taken — asked each time you pause, so paused time is
  // attributed to rest (recharging) or distraction (scrolling etc.) instead of always
  // counting as distraction.
  const [pauseKind, setPauseKind] = useState<null | PauseKind>(null);
  // True only while a user-initiated pause is waiting for its rest/distraction answer —
  // so parking in 'paused' after declining the score never pops the question.
  const [askPauseReason, setAskPauseReason] = useState(false);
  const elapsedRef           = useRef(0);
  const lastTaskElapsedRef   = useRef(0);
  const lastTaskWallRef      = useRef(Date.now());
  const pausesSinceTaskRef   = useRef(0);

  const [selectedId, setSelectedId] = useState<string|null>(
    initialPinboards.find(p => p.isActive)?.id ?? initialPinboards[0]?.id ?? null
  );
  const interval         = useRef<ReturnType<typeof setInterval>|null>(null);
  const prevCompletedRef = useRef<string[]>([]);

  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    const pbs    = loadPinboards();
    const firstId = initialPinboards.find(p => p.isActive)?.id ?? initialPinboards[0]?.id ?? null;
    if (!firstId) return [];
    const pb = pbs.find(p => p.id === firstId);
    if (!pb) return [];
    return pb.items.filter(i => i.type==='checklist').flatMap(i => i.tasks??[]).filter(t=>t.completed).map(t=>t.id);
  });

  const [localPinboards, setLocalPinboards] = useState<Pinboard[]>(() => loadPinboards());

  useEffect(() => {
    const id = setInterval(() => {
      const fresh = loadPinboards();
      setLocalPinboards(fresh);
      if (selectedId) {
        const pb = fresh.find(p => p.id === selectedId);
        if (pb) {
          const doneIds = pb.items.filter(i=>i.type==='checklist').flatMap(i=>i.tasks??[]).filter(t=>t.completed).map(t=>t.id);
          setCompletedIds(doneIds);
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [selectedId]);

  const activePb = localPinboards.find(p => p.id === selectedId);
  const tasks: Task[] = activePb?.items.filter(i=>i.type==='checklist').flatMap(i=>i.tasks??[]) ?? [];
  const isRunning = phase==='focus' || phase==='rest';

  useEffect(() => {
    if (isRunning) {
      interval.current = setInterval(() => {
        setElapsed(e => e+1);
        if (usePomodoro && pomoPhase === 'rest') setRestSeconds(r => r+1);
        if (usePomodoro) {
          setPomoElapsed(pe => {
            const target = pomoPhase==='focus'?POMO_FOCUS:POMO_REST;
            if (pe+1>=target) {
              startTransition(() => {
                setPomoPhase(prev => { const next=prev==='focus'?'rest':'focus'; setPhase(next); if(next==='focus')setPomoRound(r=>r+1); return next; });
              });
              return 0;
            }
            return pe+1;
          });
        }
      }, 1000);
    }
    return () => { if (interval.current) clearInterval(interval.current); };
  }, [phase, isRunning, usePomodoro, pomoPhase]);

  // Paused time is attributed by the reason the user picks: rest recharges (restSeconds),
  // while distraction (scrolling, TV, a movie, binge-watching) and interruption (someone/
  // something urgent) both count against focus (distractedSeconds). Nothing is counted
  // until they answer, which they do right away via the pause modal.
  useEffect(() => {
    if (phase !== 'paused' || pauseKind === null) return;
    const id = setInterval(() => {
      if (pauseKind === 'rest') setRestSeconds(r => r + 1);
      else setDistractedSeconds(d => d + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, pauseKind]);

  const handleToggleTask = useCallback((id: string) => {
    // Side effects live OUT here, not inside the state updater — React double-invokes
    // updaters in StrictMode, which would run these twice and corrupt the counters.
    const alreadyDone = completedIds.includes(id);
    const nowDone = !alreadyDone;

    if (nowDone) {
      const task = tasks.find(t => t.id === id);
      if (task) {
        // Close the books on this task: focus time is the timer's own elapsed (it only
        // advances while running), total is wall-clock — so the gap between them is the
        // time spent paused. Feeds the Final Score receipt.
        const now = Date.now();
        const focusSeconds = Math.max(0, elapsedRef.current - lastTaskElapsedRef.current);
        const totalSeconds = Math.max(focusSeconds, Math.round((now - lastTaskWallRef.current) / 1000));
        // Snapshot the entry NOW. State updaters run lazily at render time, so reading
        // the refs inside one would see the values already reset just below.
        const entry: TaskTiming = {
          taskId: id, text: task.text,
          focusSeconds, totalSeconds,
          pauses: pausesSinceTaskRef.current,
        };
        setTaskTimings(prev => [...prev, entry]);
        lastTaskElapsedRef.current = elapsedRef.current;
        lastTaskWallRef.current    = now;
        pausesSinceTaskRef.current = 0;

        setTimeout(() => setPendingTaskMood({ taskId: id, taskText: task.text }), 300);
      }
    }

    if (activePb) {
      const all = loadPinboards();
      const updated = all.map(pb => pb.id !== activePb.id ? pb : { ...pb, items: pb.items.map(it => ({ ...it, tasks: (it.tasks || []).map(t => t.id !== id ? t : { ...t, completed: nowDone }) })) });
      savePinboards(updated);
      setLocalPinboards(updated);
    }

    setCompletedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }, [tasks, activePb, completedIds]);

  const handleTaskMoodSelect = (mood: MoodType) => {
    if (!pendingTaskMood) return;
    setTaskMoods(prev => [...prev, { taskId:pendingTaskMood.taskId, mood, timestamp:Date.now() }]);
    setPendingTaskMood(null);

    // The mood battery reacts live: a bad/bored task drains a pink bar, a happy one
    // wins one back. Draining the last bar locks the app behind the penalty window.
    setLiveUser(prev => {
      const delta = MOOD_BATTERY_DELTA[mood] ?? 0;
      const next = { ...prev, moodBattery: Math.max(0, Math.min(100, prev.moodBattery + delta)) };
      saveUser(next);
      return next;
    });
  };

  const handleHealthCheck = useCallback((msg: string) => { setPendingHealthCheck(msg); }, []);

  const handleHealthAnswer = (didIt: boolean) => {
    if (!pendingHealthCheck) return;
    setHealthChecks(prev => [...prev, { message:pendingHealthCheck, didIt, timestamp:Date.now() }]);
    if (didIt) setHpBonus(prev => Math.min(100, prev+12));
    setPendingHealthCheck(null);
  };

  // Mirror `elapsed` into a ref so task timings can read it without stale closures.
  useEffect(() => { elapsedRef.current = elapsed; }, [elapsed]);

  const start  = () => {
    play(playNavClick);
    const now = Date.now();
    setSessionStart(now);
    lastTaskWallRef.current = now;
    lastTaskElapsedRef.current = 0;
    pausesSinceTaskRef.current = 0;
    startTransition(() => setPhase('focus'));
  };
  const pause  = () => {
    play(playSmallClick);
    setPauseCount(c => c + 1);
    pausesSinceTaskRef.current += 1;
    setPauseKind(null); setAskPauseReason(true);   // ask what this pause is for
    startTransition(() => setPhase('paused'));
  };
  const resume = () => { play(playSmallClick); setAskPauseReason(false); startTransition(() => setPhase(usePomodoro?pomoPhase:'focus')); };
  const reset  = () => {
    if (interval.current) clearInterval(interval.current);
    startTransition(() => {
      setPhase('setup'); setElapsed(0); setPomoElapsed(0);
      setPomoRound(1); setPomoPhase('focus'); setCompletedIds([]);
      setSessionStart(null); setTaskMoods([]); setHealthChecks([]); setHpBonus(0);
      setDistractedSeconds(0); setRestSeconds(0);
      setTaskTimings([]); setPauseCount(0); setPauseKind(null); setAskPauseReason(false);
      elapsedRef.current = 0; lastTaskElapsedRef.current = 0;
      lastTaskWallRef.current = Date.now(); pausesSinceTaskRef.current = 0;
    });
  };
  // STOP cuts the session short — it costs a heart (App applies the penalty via
  // `wasStopped`). DONE finishes it properly. Both ask for the closing mood first.
  const endingRef = useRef<'done' | 'stopped'>('done');
  const stop = () => {
    endingRef.current = 'stopped';
    if (interval.current) clearInterval(interval.current);
    setShowMood(true);
  };
  const finishDone = () => {
    endingRef.current = 'done';
    if (interval.current) clearInterval(interval.current);
    setShowMood(true);
  };

  // Ending flow, exactly as Figma stages it:
  //   closing mood  →  "when timer is done" (loading)  →  "Do you want to see your score?"
  //   Yes → save the session and go to Overall Score.
  //   No  → back to Timer In Progress, PAUSED (nothing saved; press play to carry on).
  const handleMood = (mood: MoodType) => {
    setShowMood(false);
    setClosingMood(mood);
    // The closing mood moves the battery too, same rule as a task mood.
    setLiveUser(prev => {
      const next = { ...prev, moodBattery: Math.max(0, Math.min(100, prev.moodBattery + (MOOD_BATTERY_DELTA[mood] ?? 0))) };
      saveUser(next);
      return next;
    });
    setFinishing('loading');
  };

  // Hold on the loading window briefly, then ask about the score.
  useEffect(() => {
    if (finishing !== 'loading') return;
    const id = setTimeout(() => setFinishing('ask'), 2200);
    return () => clearTimeout(id);
  }, [finishing]);

  const completeSession = () => {
    const mood = closingMood;
    const avgTaskMoodScore = taskMoods.length > 0
      ? taskMoods.reduce((acc,tm) => acc+moodToScore(tm.mood), 0) / taskMoods.length
      : (mood ? moodToScore(mood) : 0);
    const session: CompletedSession = {
      id: genId(), pinboardId:selectedId??'', pinboardName:activePb?.name??'Unknown',
      startedAt:sessionStart??Date.now(), endedAt:Date.now(),
      focusDurationSeconds:elapsed, completedTaskIds:completedIds,
      totalTasks:tasks.length, mood, timerMode:usePomodoro?'pomodoro':'standard',
      pomodoroRounds:pomoRound, timestamp:Date.now(),
      taskMoods, healthChecks, hpBonus,
      wasStopped: endingRef.current === 'stopped',
      distractedSeconds, restSeconds, pauseCount, taskTimings,
      allTasks: tasks.map(t => ({ id: t.id, text: t.text })),
      scoreData:{ tasksCompletionRate:tasks.length?completedIds.length/tasks.length:0, focusMinutes:Math.floor(elapsed/60), moodScore:avgTaskMoodScore, pomodoroRounds:pomoRound },
    };
    saveCompletedSession(session);
    onSessionComplete(session);
  };

  const declineScore = () => {
    // Nothing is saved — the user chose to keep working. Resume from a pause.
    setFinishing(null);
    setClosingMood(null);
    startTransition(() => setPhase('paused'));
  };

  const handleToggleBodyDoubling = () => {
    if (bodyDoublingMode !== null) { setBodyDoublingMode(null); setShowVideoPanel(false); setVideoAsMain(false); }
    else setShowBDPicker(true);
  };

  const user = liveUser;

  // Power-ups earned so far, scored live off the in-progress session using the very
  // same scoring engine the final Overall Score uses — so the number can't drift.
  const livePowerUps = (() => {
    const provisional: CompletedSession = {
      id: 'live', pinboardId: selectedId ?? '', pinboardName: activePb?.name ?? '',
      startedAt: sessionStart ?? Date.now(), endedAt: Date.now(),
      focusDurationSeconds: elapsed, completedTaskIds: completedIds,
      totalTasks: tasks.length,
      mood: taskMoods.length ? taskMoods[taskMoods.length - 1].mood : null,
      timerMode: usePomodoro ? 'pomodoro' : 'standard',
      pomodoroRounds: pomoRound, timestamp: Date.now(),
      taskMoods, healthChecks, hpBonus,
      distractedSeconds, restSeconds,
      scoreData: {
        tasksCompletionRate: tasks.length ? completedIds.length / tasks.length : 0,
        focusMinutes: Math.floor(elapsed / 60),
        moodScore: taskMoods.length ? taskMoods.reduce((a, tm) => a + moodToScore(tm.mood), 0) / taskMoods.length : 0,
        pomodoroRounds: pomoRound,
      },
    };
    try { return calculateScore(provisional).powerUps.length; } catch { return 0; }
  })();

  if (phase === 'setup') {
    return (
      <>
        <style>{GLOBAL_STYLES}</style>
        <SetupScreen
          pinboards={localPinboards} selectedId={selectedId}
          onSelectPinboard={(id) => {
            setSelectedId(id);
            const pbs = loadPinboards(); const pb = pbs.find(p=>p.id===id);
            if (pb) { const doneIds=pb.items.filter(i=>i.type==='checklist').flatMap(i=>i.tasks??[]).filter(t=>t.completed).map(t=>t.id); setCompletedIds(doneIds); }
          }}
          usePomodoro={usePomodoro} onTogglePomodoro={() => setUsePomodoro(p=>!p)}
          bodyDoublingMode={bodyDoublingMode} onToggleBodyDoubling={handleToggleBodyDoubling}
          onStart={start} onBack={() => { play(playBack); onBack(); }}
          play={play} fxMuted={fxMuted} onToggleMute={() => setFxMuted(m=>!m)}
          investedSeconds={elapsed} distractedSeconds={distractedSeconds} restSeconds={restSeconds}
          taskMoods={taskMoods} completedIds={completedIds} onCreatePinboard={onCreatePinboard}
        />
        {showBDPicker && <BodyDoublingPicker onSelect={m => { setBodyDoublingMode(m); setShowBDPicker(false); setShowVideoPanel(true); }} onClose={() => setShowBDPicker(false)} />}
      </>
    );
  }

  return (
    <>
      <style>{GLOBAL_STYLES}</style>
      <RunningScreen
        phase={phase} elapsed={elapsed} pomoPhase={pomoPhase} pomoRound={pomoRound} pomoElapsed={pomoElapsed}
        usePomodoro={usePomodoro} tasks={tasks} completedIds={completedIds}
        onToggleTask={handleToggleTask} onPause={pause} onResume={resume} onStop={stop} onDone={finishDone}
        onBack={() => { play(playBack); onBack(); }}
        activePinboard={activePb} onHealthCheck={handleHealthCheck}
        play={play} fxMuted={fxMuted} onToggleMute={() => setFxMuted(m=>!m)}
        bgMuted={bgMuted} onToggleBgMute={() => setBgMuted(m=>!m)}
        darkMode={darkMode} onToggleDarkMode={() => setDarkMode(d => { const next = !d; saveDarkMode(next); return next; })}
        taskMoods={taskMoods}
        hearts={user.hearts} moodBattery={user.moodBattery}
        avatarType={user.avatarType} avatarId={user.avatarId}
        distractedSeconds={distractedSeconds} restSeconds={restSeconds}
        powerUpsGained={livePowerUps}
        bodyDoublingMode={bodyDoublingMode}
        onReopenVideo={() => setShowVideoPanel(true)}
      />
      {usePomodoro && isRunning && <PomodoroBanner phase={pomoPhase} round={pomoRound} />}
      {bodyDoublingMode && showVideoPanel && !videoAsMain && (
        <VideoPanel mode={bodyDoublingMode} onClose={() => setShowVideoPanel(false)} />
      )}
      {/* Figma's mood tracker window — after each task, and once when the session ends. */}
      {pendingTaskMood && (
        <MoodTrackerWindow question="How do you feel after finish the task?" onSelect={handleTaskMoodSelect} />
      )}
      {showMood && !pendingTaskMood && (
        <MoodTrackerWindow question="How do you feel after finish the session?" onSelect={handleMood} />
      )}
      {finishing === 'loading' && <TimerDoneLoading />}
      {finishing === 'ask' && <SeeScoreWindow onYes={completeSession} onNo={declineScore} />}
      {/* On every pause, ask whether it's rest or a distraction. */}
      {askPauseReason && phase === 'paused' && (
        <PauseReasonModal onChoose={kind => { setPauseKind(kind); setAskPauseReason(false); }} />
      )}
      {pendingHealthCheck && <HealthCheckPopup message={pendingHealthCheck} onAnswer={handleHealthAnswer} />}
      {/* Draining hearts or the mood battery mid-session locks the app, same as Main View. */}
      {liveUser.hearts <= 0 && <NoHeartsPopup reason="hearts" />}
      {liveUser.hearts > 0 && moodBatteryBars(liveUser.moodBattery) <= 0 && <NoHeartsPopup reason="mood" />}
    </>
  );
}