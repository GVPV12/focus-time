import { useRef, useState, useCallback, useEffect } from 'react';
import type { CompletedSession, MoodType } from '../../lib/timerStorage';
import type { StatScores } from '../../lib/scoring';
import { useAudio, playNavClick, playSmallClick, playBack, playClose } from '../../lib/audioEngine';
import { MuteButton } from '../../lib/MuteButton';
import { loadUser } from '../../lib/storage';
import { moodBatteryClipPath } from '../../lib/moodBattery';
import { downloadNode, shareNodeImage } from '../../lib/capture';

// Figma assets — "overall score main" (136:25911) reuses the timer's icon set.
import scoreBackArrow    from '../../../assets/timer/back_arrow.png';
import btnShareImg       from '../../../assets/timer/btn_share.png';
import btnScreenshotImg  from '../../../assets/timer/btn_screenshot.png';
import moodBtnHappy      from '../../../assets/timer/mood_btn_happy.png';
import moodBtnBad        from '../../../assets/timer/mood_btn_bad.png';
import moodBtnNeutral    from '../../../assets/timer/mood_btn_neutral.png';
import moodBtnBored      from '../../../assets/timer/mood_btn_bored.png';
// The "checklist results" export bakes Figma's placeholder task text into the image,
// so use the blank sticky from the timer and lay the real tasks over it.
import checklistResultsImg from '../../../assets/timer/checklist_window.png';
import heartIconImg      from '../../../assets/mainview/heart_icon.png';
import batteryFullImg    from '../../../assets/mainview/battery_full.png';
import batteryEmptyImg   from '../../../assets/mainview/battery_empty.png';
import { avatarSrc } from '../../lib/avatar';
import powerup0 from '../../../assets/score/powerup_0.png';
import powerup1 from '../../../assets/score/powerup_1.png';
import powerup2 from '../../../assets/score/powerup_2.png';
import powerup3 from '../../../assets/score/powerup_3.png';
import powerup4 from '../../../assets/score/powerup_4.png';

const POWERUP_ICONS = [powerup0, powerup1, powerup2, powerup3, powerup4];

// The Final Score receipt: Figma builds it from image plates whose text is outlined
// placeholder art. These exports are the plates WITHOUT that text, so the real
// numbers can be laid over them at Figma's own coordinates.
import receiptBg    from '../../../assets/score/receipt_bg.png';
import receiptTable from '../../../assets/score/receipt_table.png';
// Frame "sticker final score" (481:6554) — which one shows depends on the score.
import stickerVeryGood from '../../../assets/score/sticker_very_good.png';
import stickerBad      from '../../../assets/score/sticker_bad.png';
import stickerVeryNice from '../../../assets/score/sticker_very_nice.png';
import starFull  from '../../../assets/score/star_full.png';
import starEmpty from '../../../assets/score/star_empty.png';
import emailIcon from '../../../assets/score/email_icon.png';
import social0  from '../../../assets/score/social/social_0.png';
import social1  from '../../../assets/score/social/social_1.png';
import social2  from '../../../assets/score/social/social_2.png';
import social3  from '../../../assets/score/social/social_3.png';
import social4  from '../../../assets/score/social/social_4.png';
import social5  from '../../../assets/score/social/social_5.png';
import social6  from '../../../assets/score/social/social_6.png';
import social7  from '../../../assets/score/social/social_7.png';
import social8  from '../../../assets/score/social/social_8.png';
import social9  from '../../../assets/score/social/social_9.png';
import social10 from '../../../assets/score/social/social_10.png';
import social11 from '../../../assets/score/social/social_11.png';
import { Backdrop, Window, useScale } from '../TimerOverlays';

// ── Stat config ────────────────────────────────────────────────────────────────
const STATS = [
  { key: 'hp',            label: 'HP',  sub: 'Health · sleep, hydration, exercise, stretch',  color: '#1AD866', bg: '#0a3320' },
  { key: 'mp',            label: 'MP',  sub: 'Quality of work, rest & distractions balance',   color: '#00EDFF', bg: '#002b33' },
  { key: 'strength',      label: 'STR', sub: 'How well you manage distractions or breaks',     color: '#FF8A57', bg: '#331500' },
  { key: 'motivation',    label: 'MOT', sub: 'How well you have your mood balanced',           color: '#FFD95F', bg: '#332500' },
  { key: 'wisdom',        label: 'WIS', sub: 'How well you finish all checklist tasks',        color: '#8203F7', bg: '#1a0033' },
  { key: 'determination', label: 'DET', sub: 'Sums Strength, Motivation and Wisdom',           color: '#FF48F6', bg: '#330033' },
] as const;

const GRADE_COLORS: Record<string, string> = {
  S: '#feee00', A: '#1AD866', B: '#00EDFF', C: '#FF8A57', D: '#ff4444',
};
const GRADE_QUOTES: Record<string, string> = {
  S: '"Staying focused isn\'t about doing more, it\'s about doing what matters." — Perfect session!',
  A: 'I am not seeking perfection; I am seeking constant progress. Great job today!',
  B: 'My goal is to build the life I envision, step by step, balancing my home, my dreams, and my personal growth. Keep moving forward!',
  C: 'Every session counts. Balancing your home, your dreams, and your personal growth takes time.',
  D: 'It\'s okay. Tomorrow is a new session. Small steps still move you forward!',
};
const SCORE_TIPS = [
  { icon: '⬇', color: '#ff4444', text: 'Less than 20 min → very low overall score' },
  { icon: '⬇', color: '#ff4444', text: 'Long pauses or early stop → lowers STR & MP' },
  { icon: '⬇', color: '#ff4444', text: 'Bad or bored mood → lowers MOT & overall' },
  { icon: '⬆', color: '#1AD866', text: '20–90 min sessions → best HP & MP' },
  { icon: '⬆', color: '#1AD866', text: 'Completing all tasks → high WIS & DET' },
  { icon: '⬆', color: '#1AD866', text: 'Happy mood → +10 MOT bonus' },
  { icon: '⬆', color: '#1AD866', text: 'Pomodoro mode → +15 HP & STR' },
  { icon: '⬆', color: '#feee00', text: 'No distractions + all tasks + balanced HP/MP → Super Rare Box ❓' },
];

const APP_URL = 'https://hazy-cost-79611241.figma.site/';

// ── Social networks — the exact 12 Figma draws, in Figma's order, using its own
//    pixel-art icons (sliced from the "share to social media window").
//    `url: false` = the platform has no pre-fillable web share, so we copy instead.
const SOCIALS = [
  { id: 'x',         label: 'X / Twitter', icon: social0,  url: true  },
  { id: 'bluesky',   label: 'Bluesky',     icon: social1,  url: true  },
  { id: 'facebook',  label: 'Facebook',    icon: social2,  url: true  },
  { id: 'whatsapp',  label: 'WhatsApp',    icon: social3,  url: true  },
  { id: 'tumblr',    label: 'Tumblr',      icon: social4,  url: true  },
  { id: 'discord',   label: 'Discord',     icon: social5,  url: false },
  { id: 'linkedin',  label: 'LinkedIn',    icon: social6,  url: true  },
  { id: 'telegram',  label: 'Telegram',    icon: social7,  url: true  },
  { id: 'reddit',    label: 'Reddit',      icon: social8,  url: true  },
  { id: 'threads',   label: 'Threads',     icon: social9,  url: true  },
  { id: 'instagram', label: 'Instagram',   icon: social10, url: false },
  { id: 'tiktok',    label: 'TikTok',      icon: social11, url: false },
];

// ── Audio helpers ─────────────────────────────────────────────────────────────
function playScoreJingle(overall: number) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);

    if (overall >= 80) {
      // Happy victory — S/A: rising arpeggio + high flourish
      [523, 659, 784, 1047, 1319].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.connect(gain); o.type = 'square';
        o.frequency.setValueAtTime(f, ctx.currentTime + i * 0.1);
        o.start(ctx.currentTime + i * 0.1);
        o.stop(ctx.currentTime + i * 0.1 + 0.13);
      });
      gain.gain.setValueAtTime(0.08, ctx.currentTime + 0.48);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    } else if (overall >= 55) {
      // Neutral — B/C: shorter 3-note ascending
      [440, 554, 659].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.connect(gain); o.type = 'square';
        o.frequency.setValueAtTime(f, ctx.currentTime + i * 0.1);
        o.start(ctx.currentTime + i * 0.1);
        o.stop(ctx.currentTime + i * 0.1 + 0.1);
      });
      gain.gain.setValueAtTime(0.07, ctx.currentTime + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    } else {
      // Low score — D: descending sad tones
      [440, 370, 294, 220].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.connect(gain); o.type = 'triangle';
        o.frequency.setValueAtTime(f, ctx.currentTime + i * 0.12);
        o.start(ctx.currentTime + i * 0.12);
        o.stop(ctx.currentTime + i * 0.12 + 0.15);
      });
      gain.gain.setValueAtTime(0.06, ctx.currentTime + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    }
  } catch (_) {}
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function loadSnapshot(pinboardId: string): string | null {
  try { return localStorage.getItem(`pinboard_snapshot_${pinboardId}`); } catch { return null; }
}

export function buildShareText(session: CompletedSession, scores: StatScores): string {
  const focusMin = Math.floor(session.focusDurationSeconds / 60);
  return `Look how much I've concentrated! 🎯\n\nGrade: ${scores.grade} | Overall: ${scores.overall}/100\nHP: ${scores.hp} | MP: ${scores.mp} | STR: ${scores.strength}\nMOT: ${scores.motivation} | WIS: ${scores.wisdom} | DET: ${scores.determination}\n\nFocus time: ${focusMin} min | Tasks: ${session.completedTaskIds.length}/${session.totalTasks} | Mood: ${session.mood ?? 'N/A'}\nPower-ups: ${scores.powerUps.length > 0 ? scores.powerUps.map(p => p.emoji + ' ' + p.name).join(', ') : 'none'}\n\nTrack your focus free: ${APP_URL}\n#FocusTime #Productivity #ADHD`;
}

export function buildEmailSubject(): string {
  return "Look how much I've concentrated! 🎯";
}

export function buildEmailBody(session: CompletedSession, scores: StatScores): string {
  const focusMin = Math.floor(session.focusDurationSeconds / 60);
  const focusSec = session.focusDurationSeconds % 60;
  return `Look how much I've concentrated! 🎯

Overall Score: ${scores.grade} — ${scores.overall}/100

📊 All my metrics:
• HP  (Health Balance):     ${scores.hp}/100
• MP  (Focus Quality):      ${scores.mp}/100
• STR (Strength):           ${scores.strength}/100
• MOT (Motivation):         ${scores.motivation}/100
• WIS (Wisdom):             ${scores.wisdom}/100
• DET (Determination):      ${scores.determination}/100

⏱ Focus time: ${focusMin}m ${focusSec}s
✅ Tasks completed: ${session.completedTaskIds.length}/${session.totalTasks}
😊 Mood: ${session.mood ?? 'N/A'}
🎮 Mode: ${session.timerMode}
⚡ Power-ups earned: ${scores.powerUps.length > 0 ? scores.powerUps.map(p => p.emoji + ' ' + p.name).join(', ') : 'none'}

Try this free focus app: ${APP_URL}`;
}

function shareToSocial(id: string, text: string) {
  const enc     = encodeURIComponent(text);
  const appEnc  = encodeURIComponent(APP_URL);
  const urls: Record<string, string> = {
    x:        `https://twitter.com/intent/tweet?text=${enc}`,
    bluesky:  `https://bsky.app/intent/compose?text=${enc}`,
    tumblr:   `https://www.tumblr.com/widgets/share/tool?canonicalUrl=${appEnc}&caption=${enc}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?quote=${enc}&u=${appEnc}`,
    whatsapp: `https://wa.me/?text=${enc}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${appEnc}&summary=${enc}`,
    telegram: `https://t.me/share/url?url=${appEnc}&text=${enc}`,
    reddit:   `https://reddit.com/submit?title=${encodeURIComponent("Look how much I've concentrated!")}&text=${enc}`,
    threads:  `https://www.threads.net/intent/post?text=${enc}`,
  };
  const url = urls[id];
  if (url) window.open(url, '_blank', 'noopener,noreferrer,width=600,height=500');
  else navigator.clipboard?.writeText(text).then(() => alert('Copied!'));
}

// ── Social icon button with image + emoji fallback ────────────────────────────
function SocialIconBtn({ s, onClick }: { s: typeof SOCIALS[0]; onClick: () => void }) {
  const [imgOk, setImgOk] = useState(true);
  return (
    <button
      onClick={onClick} title={s.label}
      onMouseDown={e => (e.currentTarget.style.transform = 'translate(2px,2px) scale(0.95)')}
      onMouseUp={e => (e.currentTarget.style.transform = '')}
      onMouseLeave={e => (e.currentTarget.style.transform = '')}
      style={{ width: 44, height: 44, background: s.bg, border: '2px solid #000', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '2px 2px 0 #000', flexShrink: 0, padding: 0, overflow: 'hidden' }}
    >
      {imgOk
        ? <img src={s.imgUrl} alt={s.label} onError={() => setImgOk(false)}
            style={{ width: 26, height: 26, objectFit: 'contain', filter: s.id === 'x' || s.id === 'threads' ? 'invert(1)' : 'none' }} />
        : <span style={{ fontSize: 18, lineHeight: 1 }}>{s.emoji}</span>
      }
    </button>
  );
}

// ── Retro dialog ──────────────────────────────────────────────────────────────
function RetroDialog({ title, titleColor = '#FF48F6', children, onClose }: {
  title: string; titleColor?: string; children: React.ReactNode; onClose?: () => void;
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'fadeInBg 0.18s ease' }}>
      <div style={{ background: '#fff', border: '3px solid #000', boxShadow: '6px 6px 0 #000', minWidth: 340, maxWidth: 640, width: '90vw', animation: 'popIn 0.22s cubic-bezier(.34,1.56,.64,1)', fontFamily: "'Press Start 2P',monospace" }}>
        <div style={{ background: titleColor, borderBottom: '2px solid #000', padding: '5px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 9, color: '#fff', letterSpacing: 1 }}>{title}</span>
          <div style={{ display: 'flex', gap: 3 }}>
            {['#FFD740','#69f0ae'].map((c,i) => <div key={i} style={{ width: 12, height: 12, background: c, border: '1px solid #000' }} />)}
            <div onClick={onClose} style={{ width: 12, height: 12, background: '#f87171', border: '1px solid #000', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: '#fff', fontWeight: 900 }}>×</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Stat bar ──────────────────────────────────────────────────────────────────
function StatBar({ label, sub, value, color, bg }: { label: string; sub: string; value: number; color: string; bg: string }) {
  const filled = Math.round((value / 100) * 12);
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 5 }}>
        <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 8, color, letterSpacing: 1, minWidth: 36 }}>{label}</span>
        <span style={{ fontFamily: "'Fira Mono',monospace", fontSize: 9, color: 'rgba(255,255,255,0.45)', flex: 1 }}>{sub}</span>
        <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, color: '#fff', fontWeight: 700 }}>{value}</span>
      </div>
      <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} style={{ width: 18, height: 14, background: i < filled ? color : bg, border: `1px solid ${color}44`, boxShadow: i < filled ? `0 0 4px ${color}80` : 'none' }} />
        ))}
        <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color, marginLeft: 6, opacity: 0.7 }}>▶</span>
      </div>
    </div>
  );
}

function StarsRow({ overall }: { overall: number }) {
  const stars = overall >= 90 ? 5 : overall >= 75 ? 4 : overall >= 60 ? 3 : overall >= 45 ? 2 : 1;
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} style={{ fontSize: 22, filter: i < stars ? 'none' : 'grayscale(1) opacity(0.25)', textShadow: i < stars ? '0 0 10px #FFD700' : 'none' }}>⭐</span>
      ))}
    </div>
  );
}

function InfoBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: '#0d0d0d', border: `2px solid ${color}`, padding: '12px 16px' }}>
      <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 6.5, color: 'rgba(255,255,255,0.35)', letterSpacing: 1, marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 13, color, letterSpacing: 2 }}>{value}</div>
    </div>
  );
}

function btnS(bg: string, color: string): React.CSSProperties {
  return { fontFamily: "'Press Start 2P',monospace", fontSize: 7, color, background: bg, border: '2px solid #333', padding: '7px 12px', cursor: 'pointer', letterSpacing: 1, boxShadow: '2px 2px 0 #000' };
}

function exportCard(el: HTMLElement, title: string) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Fira+Mono:wght@400;700&family=Patrick+Hand&display=swap" rel="stylesheet">
<style>body{margin:0;padding:24px;background:#000;color:#fff;}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}}</style>
</head><body>${el.outerHTML}</body></html>`;
  const win = window.open('', '_blank', 'width=900,height=800');
  if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 800); }
}

/** The screen's own background — the capture must look exactly like the screen. */
const SCORE_BG = '#f7efe3';

// ── Email flow — Figma frames "share score to email" (216:34552),
//    "email sent" (216:56411) and "error email not send" (216:45589) ───────────
type EmailStep = 'ask' | 'input' | 'sending' | 'success' | 'error';

function EmailFlow({ subject, body, onClose, play }: {
  subject: string; body: string;
  onClose: () => void;
  play: (fn: (ctx: AudioContext) => void) => void;
}) {
  // The share window already asked "do you want to send an email?" — starting on
  // 'ask' here would ask the very same question twice.
  const [step, setStep]   = useState<EmailStep>('input');
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const scale = useScale();
  const px = (v: number) => v * scale;

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const sendEmail = () => {
    setTouched(true);
    if (!valid) return;                 // invalid address never leaves this step
    setStep('sending');
    try {
      window.location.href = `mailto:${email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setTimeout(() => setStep('success'), 1200);
    } catch {
      setStep('error');
    }
  };

  const pixelBtn = (filled: boolean): React.CSSProperties => ({
    width: px(114), height: px(36),
    background: filled ? '#ff0079' : '#fff',
    border: `${Math.max(1, px(2))}px solid #001226`,
    boxShadow: `${px(5)}px ${px(6)}px 0 #001226`,
    fontFamily: "'Press Start 2P',monospace", fontSize: px(12),
    color: filled ? '#fff' : '#001226', cursor: 'pointer', boxSizing: 'border-box',
  });

  // "You can also send an email! Do you want to send an email?"
  if (step === 'ask') return (
    <Backdrop>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(24) }}>
        <img src={emailIcon} alt="" style={{ width: px(79), height: px(118), maxWidth: 'none', maxHeight: 'none' }} />
        <Window scale={scale} width={586} height={171} title="System notification" onClose={() => { play(playClose); onClose(); }}>
          <div style={{ position: 'absolute', top: px(58), left: px(40), width: px(504), textAlign: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000', lineHeight: 1.7 }}>
            You can also send an email!<br />Do you want to send an email?
          </div>
          <div style={{ position: 'absolute', top: px(116), left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: px(60) }}>
            <button onClick={() => { play(playSmallClick); setStep('input'); }} style={pixelBtn(true)}>YES</button>
            <button onClick={() => { play(playClose); onClose(); }} style={pixelBtn(false)}>NO</button>
          </div>
        </Window>
      </div>
    </Backdrop>
  );

  if (step === 'input') return (
    <Backdrop>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(24) }}>
        <img src={emailIcon} alt="" style={{ width: px(79), height: px(118), maxWidth: 'none', maxHeight: 'none' }} />
        <Window scale={scale} width={586} height={171} title="System notification" onClose={() => { play(playClose); onClose(); }}>
          <div style={{ position: 'absolute', top: px(48), left: px(40), width: px(504), textAlign: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(11), color: '#000', lineHeight: 1.7 }}>
            Write the email below and press enter
          </div>
          <input autoFocus type="email" value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendEmail()}
            placeholder="your@email.com"
            style={{
              position: 'absolute', top: px(92), left: px(103), width: px(380), height: px(34),
              fontFamily: "'Press Start 2P',monospace", fontSize: px(10), textAlign: 'center',
              border: `${Math.max(1, px(2))}px solid ${touched && !valid ? '#ff0079' : '#001226'}`,
              outline: 'none', background: '#fff', color: '#000', boxSizing: 'border-box',
            }} />
          {touched && !valid && (
            <div style={{ position: 'absolute', top: px(134), left: 0, right: 0, textAlign: 'center', fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#ff0079' }}>
              That email doesn't make sense — check it.
            </div>
          )}
        </Window>
      </div>
    </Backdrop>
  );

  if (step === 'sending') return (
    <Backdrop>
      <Window scale={scale} width={381} height={185} title="System notification">
        <div style={{ position: 'absolute', top: px(70), left: 0, right: 0, textAlign: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#000' }}>
          Sending...
        </div>
      </Window>
    </Backdrop>
  );

  // "Email send!" / "An error ocurred"
  const ok = step === 'success';
  return (
    <Backdrop>
      <Window scale={scale} width={381} height={185} title="System notification" onClose={() => { play(playClose); onClose(); }}>
        {/* Figma: icon at (45,58), text centred in the window — not crammed against the left. */}
        <img src={emailIcon} alt="" style={{ position: 'absolute', top: px(58), left: px(45), width: px(50), height: px(75), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain', filter: ok ? 'none' : 'grayscale(1)' }} />
        <div style={{ position: 'absolute', top: px(79), left: px(112), width: px(234), textAlign: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#000', lineHeight: 1.6 }}>
          {ok ? 'Email send!' : 'An error ocurred'}
        </div>
        <div style={{ position: 'absolute', bottom: px(16), left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
          <button onClick={() => { play(playSmallClick); onClose(); }} style={pixelBtn(true)}>OK</button>
        </div>
      </Window>
    </Backdrop>
  );
}

/** What to screenshot and send along with the share. */
export interface ShareCapture {
  /** Resolved at click time — the node is only mounted while the screen is open. */
  el: () => HTMLElement | null;
  /** The screen's background colour, so the PNG isn't transparent/black. */
  background: string;
  filename: string;
}

// ── Share modal — Figma frame "overall score share" (216:12716). Exported so the
//    Timer and Records screens raise the very same window, over their own screen. ──
export function ShareModal({ shareText, emailSubject, emailBody, capture, onClose, play }: {
  shareText: string;
  emailSubject: string;
  emailBody: string;
  capture?: ShareCapture;
  onClose: () => void;
  play: (fn: (ctx: AudioContext) => void) => void;
}) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [note, setNote]           = useState('');
  const scale = useScale();
  const px = (v: number) => v * scale;

  const handleShare = async (s: typeof SOCIALS[0]) => {
    play(playSmallClick);

    // Sharing means sharing the picture. No social web-intent can carry an image, so
    // hand the image to the OS share sheet (or the clipboard) and open the composer
    // with the text pre-filled — the user pastes the picture in.
    const el = capture?.el();
    if (el) {
      setNote('Preparing your image…');
      const how = await shareNodeImage(el, capture!.filename, { background: capture!.background, text: shareText });
      if (how === 'shared') { setNote('Shared!'); setTimeout(() => setNote(''), 2200); return; }
      setNote(how === 'copied' ? 'Image copied — paste it into the post.' : 'Image downloaded — attach it to the post.');
    }

    if (s.url) {
      shareToSocial(s.id, shareText);
    } else if (!el) {
      // Instagram / TikTok / Discord have no pre-fillable web share — copy instead,
      // so the button still does something useful rather than silently failing.
      navigator.clipboard?.writeText(shareText);
      setNote('Copied! Paste it into the app.');
    }
    setTimeout(() => setNote(''), 2600);
  };

  if (emailOpen) return <EmailFlow subject={emailSubject} body={emailBody} onClose={() => setEmailOpen(false)} play={play} />;

  const pixelBtn = (filled: boolean): React.CSSProperties => ({
    width: px(114), height: px(36),
    background: filled ? '#ff0079' : '#fff',
    border: `${Math.max(1, px(2))}px solid #001226`,
    boxShadow: `${px(5)}px ${px(6)}px 0 #001226`,
    fontFamily: "'Press Start 2P',monospace", fontSize: px(12),
    color: filled ? '#fff' : '#001226', cursor: 'pointer', boxSizing: 'border-box',
  });

  return (
    <Backdrop>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(30) }}>
        {/* Social row */}
        <Window scale={scale} width={690} height={171} title="System notification" onClose={() => { play(playClose); onClose(); }}>
          <div style={{ position: 'absolute', top: px(44), left: px(30), fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000' }}>
            SHARE TO SOCIAL MEDIA
          </div>
          <div style={{ position: 'absolute', top: px(82), left: px(30), right: px(20), display: 'flex', gap: px(10), alignItems: 'center' }}>
            {SOCIALS.map(s => (
              // Height is fixed and width follows the artwork, so the icons scale up
              // proportionally instead of being squashed into a square.
              <button key={s.id} onClick={() => handleShare(s)} title={s.label} aria-label={s.label}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', lineHeight: 0, transition: 'transform 0.1s' }}
                onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.15)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}>
                <img src={s.icon} alt="" style={{ height: px(48), width: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
              </button>
            ))}
          </div>
          {note && (
            <div style={{ position: 'absolute', bottom: px(8), left: 0, right: 0, textAlign: 'center', fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#1ad866' }}>
              {note}
            </div>
          )}
        </Window>

        {/* Email prompt */}
        <Window scale={scale} width={586} height={171} title="System notification" onClose={() => { play(playClose); onClose(); }}>
          <div style={{ position: 'absolute', top: px(58), left: px(40), width: px(504), textAlign: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000', lineHeight: 1.7 }}>
            You can also send an email!<br />Do you want to send an email?
          </div>
          <div style={{ position: 'absolute', top: px(116), left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: px(60) }}>
            <button onClick={() => { play(playSmallClick); setEmailOpen(true); }} style={pixelBtn(true)}>YES</button>
            <button onClick={() => { play(playClose); onClose(); }} style={pixelBtn(false)}>NO</button>
          </div>
        </Window>
      </div>
    </Backdrop>
  );
}


// ── Main — exact Figma frame "overall score main" (136:25911) ─────────────────
// Layout, colours and copy come from Figma; every number shown is real, computed
// from the session and the project's own scoring engine.
interface Props {
  session: CompletedSession;
  scores:  StatScores;
  onBack:  () => void;
  onViewRecords: () => void;
}

const SCORE_CANVAS_W = 1440, SCORE_CANVAS_H = 1024;

/** Figma's stat bars: 10 pixel segments, coloured by how full they are (brief §4). */
function segmentColor(v: number): string {
  if (v >= 75) return '#1ad866';  // green  — nearly full
  if (v >= 55) return '#00edff';  // blue   — medium-high
  if (v >= 35) return '#ffdc31';  // yellow — halfway
  return '#ff4444';               // red    — low
}

function SegmentBar({ value, scale, width = 158 }: { value: number; scale: number; width?: number }) {
  const px = (v: number) => v * scale;
  const SEGMENTS = 10;
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * SEGMENTS);
  const color = segmentColor(value);
  return (
    <div title={`${value}/100`} style={{
      width: px(width), height: px(28), border: `${Math.max(1, px(3))}px solid #000`,
      borderRadius: px(4), background: '#fff', display: 'flex', alignItems: 'center',
      gap: px(2), padding: px(3), boxSizing: 'border-box',
    }}>
      {Array.from({ length: SEGMENTS }).map((_, i) => (
        <div key={i} style={{
          flex: 1, height: '100%',
          background: i < filled ? color : '#fff',
          border: `${Math.max(1, px(1))}px solid #000`,
        }} />
      ))}
    </div>
  );
}

/** A mood share bar (how much of the session felt happy / bad / neutral / bored). */
function MoodShareBar({ pct, color, scale }: { pct: number; color: string; scale: number }) {
  const px = (v: number) => v * scale;
  return (
    <div title={`${Math.round(pct)}%`} style={{
      width: px(162), height: px(28), border: `${Math.max(1, px(3))}px solid #000`,
      borderRadius: px(14), background: '#fff', overflow: 'hidden', boxSizing: 'border-box',
    }}>
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color, transition: 'width 0.5s ease' }} />
    </div>
  );
}

function fmtDur(seconds: number): string {
  if (seconds >= 3600) {
    const h = Math.floor(seconds / 3600), m = Math.round((seconds % 3600) / 60);
    return m ? `${h} h ${m}min` : `${h} h`;
  }
  if (seconds >= 60) return `${Math.round(seconds / 60)}min`;
  return `${seconds}s`;
}

export function OverallScoreScreen({ session, scores, onBack, onViewRecords }: Props) {
  const [fxMuted, setFxMuted]     = useState(false);
  const { play }                  = useAudio(fxMuted);
  const cardRef                   = useRef<HTMLDivElement>(null);
  const [showShare, setShowShare] = useState(false);
  const [showInfo, setShowInfo]   = useState(false);
  const scoreSoundPlayedRef       = useRef(false);

  const [scale, setScale] = useState(() => Math.min(window.innerWidth / SCORE_CANVAS_W, window.innerHeight / SCORE_CANVAS_H));
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / SCORE_CANVAS_W, window.innerHeight / SCORE_CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const px = (v: number) => v * scale;

  useEffect(() => {
    if (!scoreSoundPlayedRef.current && !fxMuted) {
      scoreSoundPlayedRef.current = true;
      setTimeout(() => playScoreJingle(scores.overall), 400);
    }
  }, []);

  const user = loadUser();

  // ── Real values ────────────────────────────────────────────────────────────
  const timings   = session.taskTimings ?? [];
  const totalPauses = session.pauseCount ?? timings.reduce((a, t) => a + t.pauses, 0);
  const sumFocus  = timings.reduce((a, t) => a + t.focusSeconds, 0) || session.focusDurationSeconds;
  const sumTotal  = timings.reduce((a, t) => a + t.totalSeconds, 0) || session.focusDurationSeconds;
  const dateStr   = new Date(session.timestamp).toLocaleDateString('en-GB');

  // The whole checklist, each task flagged done or not. Sessions saved before this
  // existed only kept the finished ones, so fall back to those plus unnamed blanks.
  const checklist: { id: string; text: string; done: boolean }[] = session.allTasks
    ? session.allTasks.map(t => ({ id: t.id, text: t.text, done: session.completedTaskIds.includes(t.id) }))
    : [
        ...timings.map(t => ({ id: t.taskId, text: t.text, done: true })),
        ...Array.from({ length: Math.max(0, session.totalTasks - timings.length) }, (_, i) => ({
          id: `unfinished-${i}`, text: 'Not finished', done: false,
        })),
      ];
  const unfinished = checklist.filter(t => !t.done);

  const moodPct = (m: MoodType) =>
    session.taskMoods.length ? (session.taskMoods.filter(t => t.mood === m).length / session.taskMoods.length) * 100 : 0;

  const balance = (v: number) => (v >= 80 ? 'GREAT' : v >= 60 ? 'GOOD' : v >= 40 ? 'OK' : 'LOW');
  const stars   = scores.overall >= 90 ? 5 : scores.overall >= 75 ? 4 : scores.overall >= 60 ? 3 : scores.overall >= 45 ? 2 : 1;
  const faceImg = scores.overall >= 75 ? moodBtnHappy : scores.overall >= 45 ? moodBtnNeutral : moodBtnBad;

  // Figma frame "sticker final score" — the reaction sticker on the receipt is
  // picked by how the session actually went.
  const scoreSticker =
    scores.overall >= 80 ? stickerVeryGood :
    scores.overall >= 55 ? stickerVeryNice :
                           stickerBad;

  const STAT_ROWS: { label: string; value: number; y: number; labelX: number }[] = [
    { label: 'HP',  value: scores.hp,            y: 108, labelX: 378 },
    { label: 'MP',  value: scores.mp,            y: 149, labelX: 378 },
    { label: 'STR', value: scores.strength,      y: 193, labelX: 370 },
    { label: 'MOT', value: scores.motivation,    y: 234, labelX: 370 },
    { label: 'WIS', value: scores.wisdom,        y: 278, labelX: 370 },
    { label: 'DET', value: scores.determination, y: 319, labelX: 370 },
  ];

  const MOOD_ROWS: { mood: MoodType; icon: string; color: string; y: number }[] = [
    { mood: 'happy',   icon: moodBtnHappy,   color: '#1ad866', y: 155 },
    { mood: 'bad',     icon: moodBtnBad,     color: '#ff48f6', y: 199 },
    { mood: 'neutral', icon: moodBtnNeutral, color: '#ffdc31', y: 244 },
    { mood: 'bored',   icon: moodBtnBored,   color: '#00edff', y: 290 },
  ];

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7efe3', fontFamily: "'Fira Mono',monospace" }}>
      <style>{`
        @keyframes fadeInBg { from{opacity:0}to{opacity:1} }
        @keyframes popIn { from{opacity:0;transform:scale(0.7) rotate(-3deg)}to{opacity:1;transform:scale(1) rotate(0deg)} }
        .pb-scroll { scrollbar-width: thin; scrollbar-color: #e879f9 rgba(0,0,0,0.08); }
        .pb-scroll::-webkit-scrollbar { width: 6px; }
        .pb-scroll::-webkit-scrollbar-track { background: rgba(0,0,0,0.08); }
        .pb-scroll::-webkit-scrollbar-thumb { background: #e879f9; border-radius: 3px; }
      `}</style>

      <div ref={cardRef} style={{ position: 'relative', width: px(SCORE_CANVAS_W), height: px(SCORE_CANVAS_H), flexShrink: 0, background: '#f7efe3' }}>

        {/* Back + records + info (the design has no back arrow; kept for navigation) */}
        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back"
          style={{ position: 'absolute', top: px(26), left: px(28), width: px(30), height: px(27), background: 'none', border: 'none', padding: 0, cursor: 'pointer', zIndex: 30 }}>
          <img src={scoreBackArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={() => { play(playNavClick); onViewRecords(); }}
          style={{ position: 'absolute', top: px(26), left: px(74), ...retroBtn(px), background: '#ffdc31' }}>RECORDS</button>
        <button onClick={() => { play(playSmallClick); setShowInfo(i => !i); }}
          style={{ position: 'absolute', top: px(26), left: px(196), ...retroBtn(px), background: '#00edff' }}>? INFO</button>

        {/* Share + screenshot (Figma positions) */}
        <button onClick={() => { play(playSmallClick); setShowShare(true); }} aria-label="Share"
          style={{ position: 'absolute', top: px(23), left: px(1115), width: px(107), height: px(40), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={btnShareImg} alt="Share" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={() => { play(playSmallClick); cardRef.current && downloadNode(cardRef.current, 'focus-score', { background: SCORE_BG }); }} aria-label="Screenshot"
          style={{ position: 'absolute', top: px(19), left: px(1253), width: px(154), height: px(44), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={btnScreenshotImg} alt="Screenshot" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        {/* ── LEFT: FINAL SCORE receipt (70,82 · 545x841) — Figma's own plates, with
               the real numbers laid over them at Figma's coordinates. ── */}
        <div style={{ position: 'absolute', top: px(82), left: px(70), width: px(545), height: px(841) }}>
          <img src={receiptBg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />

          {/* title (57,97 · 440x40) */}
          <div style={{ position: 'absolute', top: px(97), left: px(57), width: px(440), height: px(40), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(34), color: '#555', letterSpacing: px(2) }}>
            FINAL SCORE
          </div>

          {/* hearts + battery (62,169) */}
          <img src={heartIconImg} alt="" style={{ position: 'absolute', top: px(169), left: px(62), width: px(31), height: px(26), maxWidth: 'none', maxHeight: 'none' }} />
          <div style={{ position: 'absolute', top: px(170), left: px(102), width: px(50), height: px(24) }} title={`Mood battery ${user.moodBattery}%`}>
            <img src={batteryEmptyImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
            <div style={{ position: 'absolute', inset: 0, clipPath: moodBatteryClipPath(user.moodBattery) }}>
              <img src={batteryFullImg} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
            </div>
          </div>

          {/* mood face (232,177 · 64x64) */}
          <img src={faceImg} alt="" style={{ position: 'absolute', top: px(177), left: px(232), width: px(64), height: px(64), maxWidth: 'none', maxHeight: 'none' }} />

          {/* score details (48,226) */}
          <div style={{ position: 'absolute', top: px(226), left: px(48), width: px(259), fontFamily: "'Fira Mono',monospace", fontSize: px(14), color: '#333', lineHeight: 1.9 }}>
            Score details<br />
            Total tasks: {session.totalTasks}<br />
            Date: {dateStr}
          </div>

          {/* badges — Figma puts this at (414,306) on the frame, i.e. (344,224) on the
              receipt: well clear of the reaction sticker to its left. */}
          <div style={{ position: 'absolute', top: px(224), left: px(344), width: px(190), maxHeight: px(72), overflow: 'hidden', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#333', lineHeight: 1.5 }}
            title={scores.powerUps.map(p => p.name).join(', ')}>
            Badges received:<br />
            {scores.powerUps.length ? scores.powerUps.map(p => p.name).join(', ') : 'none this time'}
          </div>

          {/* table plate (23,310 · 497x484) */}
          <img src={receiptTable} alt="" style={{ position: 'absolute', top: px(310), left: px(23), width: px(497), height: px(484), maxWidth: 'none', maxHeight: 'none' }} />

          {/* table content (45,344 · 450 wide) */}
          <div style={{ position: 'absolute', top: px(344), left: px(45), width: px(450), height: px(200), display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(13), color: '#333', paddingBottom: px(8), borderBottom: `${Math.max(1, px(1))}px solid #ccc` }}>
              <span style={{ flex: 2 }}>Task</span>
              <span style={{ flex: 1, textAlign: 'right' }}>Focus Time</span>
              <span style={{ flex: 1, textAlign: 'right' }}>Pauses</span>
              <span style={{ flex: 1, textAlign: 'right' }}>Total</span>
            </div>
            <div className="pb-scroll" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
              {timings.length === 0 && (
                <div style={{ fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#888', padding: `${px(10)}px 0` }}>
                  No tasks were completed.
                </div>
              )}
              {timings.map(t => (
                <div key={t.taskId} style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#444', padding: `${px(8)}px 0`, borderBottom: `${Math.max(1, px(1))}px solid #ddd` }}>
                  <span style={{ flex: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: px(6) }}>{t.text}</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(t.focusSeconds)}</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>{t.pauses}</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(t.totalSeconds)}</span>
                </div>
              ))}
              {/* The tasks you didn't get to are listed as well, with zeroed times. */}
              {unfinished.map(t => (
                <div key={t.id} style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#aaa', padding: `${px(8)}px 0`, borderBottom: `${Math.max(1, px(1))}px solid #eee` }}>
                  <span style={{ flex: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: px(6) }}>{t.text}</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>—</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>—</span>
                  <span style={{ flex: 1, textAlign: 'right' }}>not done</span>
                </div>
              ))}
              <div style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#222', padding: `${px(8)}px 0` }}>
                <span style={{ flex: 2 }}>Sum of all</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(sumFocus)}</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{totalPauses}</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(sumTotal)}</span>
              </div>
            </div>
          </div>

          {/* score-dependent reaction sticker (71,561 · 114x117, rotated -19deg in Figma) */}
          <img src={scoreSticker} alt="" title={`Overall ${scores.overall}/100`}
            style={{ position: 'absolute', top: px(561), left: px(71), width: px(114), height: px(117), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain', transform: 'rotate(-18.9deg)' }} />

          {/* balances (right of the sticker) */}
          <div style={{ position: 'absolute', top: px(560), left: px(215), width: px(280), fontFamily: "'Fira Mono',monospace", fontSize: px(13), color: '#333' }}>
            {[
              ['HP Balance', balance(scores.hp)],
              ['MP Balance', balance(scores.mp)],
              ['POWER UPS',  String(scores.powerUps.length)],
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: `${px(6)}px 0` }}>
                <span>{k}</span><span>{v}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: `${px(10)}px 0 0`, fontSize: px(15), color: '#000' }}>
              <span>Total</span>
              <span>{scores.grade === 'S' || scores.grade === 'A' ? 'FOCUSED!' : scores.grade === 'B' ? 'GOOD!' : 'KEEP GOING'}</span>
            </div>
          </div>

          {/* closing message (39,707 · 455 wide) */}
          <div style={{ position: 'absolute', top: px(707), left: px(39), width: px(455), maxHeight: px(70), overflow: 'hidden', textAlign: 'center', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#444', lineHeight: 1.6 }}>
            {GRADE_QUOTES[scores.grade] ?? GRADE_QUOTES['C']}
          </div>
        </div>

        {/* ── RIGHT TOP: PROGRESS STATS (689,80 · 674x473) ── */}
        <div style={{ position: 'absolute', top: px(80), left: px(689), width: px(674), height: px(473) }}>
          {/* Figma: shadow 641 wide at (33,30), body 668 wide at (0,18) — the body is the
              WIDER of the two, so the shadow only peeks out slightly. */}
          <div style={{ position: 'absolute', top: px(30), left: px(33), width: px(641), height: px(443), background: '#000', borderRadius: px(18) }} />
          <div style={{ position: 'absolute', top: px(18), left: 0, width: px(668), height: px(443), background: '#fff', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(18), boxSizing: 'border-box' }} />
          <div style={{ position: 'absolute', top: 0, left: px(7), width: px(297), height: px(39), background: '#ff65bf', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(8), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
            <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000' }}>PROGRESS STATS</span>
          </div>

          {/* avatar + hearts (real) */}
          <img src={avatarSrc(user.avatarType, user.avatarId)} alt="" style={{ position: 'absolute', top: px(101), left: px(78), width: px(38), height: px(39), maxWidth: 'none', maxHeight: 'none' }} />
          <div style={{ position: 'absolute', top: px(110), left: px(136), display: 'flex', gap: px(5) }} title={`${user.hearts}/5 hearts`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <img key={i} src={heartIconImg} alt="" style={{ width: px(27), height: px(23), maxWidth: 'none', maxHeight: 'none', opacity: i < user.hearts ? 1 : 0.25, filter: i < user.hearts ? 'none' : 'grayscale(1)' }} />
            ))}
          </div>

          {/* mood distribution (real) */}
          {MOOD_ROWS.map(r => (
            <div key={r.mood}>
              <img src={r.icon} alt={r.mood} style={{ position: 'absolute', top: px(r.y), left: px(82), width: px(28), height: px(28), maxWidth: 'none', maxHeight: 'none' }} />
              <div style={{ position: 'absolute', top: px(r.y), left: px(127) }}>
                <MoodShareBar pct={moodPct(r.mood)} color={r.color} scale={scale} />
              </div>
            </div>
          ))}

          {/* overall rating — Figma's own star art, filled vs empty (81,346 · 210x37) */}
          <div style={{ position: 'absolute', top: px(346), left: px(81), display: 'flex', gap: px(9) }} title={`Overall ${scores.overall}/100`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <img key={i} src={i < stars ? starFull : starEmpty} alt=""
                style={{ height: px(37), width: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
            ))}
          </div>

          {/* the six stats (real, from scoring.ts) */}
          {STAT_ROWS.map(s => (
            <div key={s.label}>
              <span style={{ position: 'absolute', top: px(s.y + 7), left: px(s.labelX), fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000' }}>{s.label}</span>
              <div style={{ position: 'absolute', top: px(s.y), left: px(428) }}>
                <SegmentBar value={s.value} scale={scale} />
              </div>
            </div>
          ))}
        </div>

        {/* checklist results sticky (real tasks) — Figma tilts the whole note (and its
            text with it) by -3.21°, so rotate the container, not just the paper. */}
        <div style={{ position: 'absolute', top: px(434), left: px(1194), width: px(223), height: px(216), transform: 'rotate(-3.21deg)' }}>
          <img src={checklistResultsImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
          {/* Every task on the checklist, ticked or not — the ones you didn't get to are
              named, not hidden behind an anonymous "not finished". */}
          <div className="pb-scroll" style={{ position: 'absolute', top: px(46), left: px(36), width: px(150), height: px(120), overflowY: 'auto' }}>
            {checklist.length === 0 && (
              <div style={{ fontFamily: "'Patrick Hand',sans-serif", fontSize: px(13), color: 'rgba(0,0,0,0.5)' }}>No checklist</div>
            )}
            {checklist.map(t => (
              <div key={t.id} style={{ display: 'flex', gap: px(5), alignItems: 'flex-start', marginBottom: px(5) }}>
                <span style={{ fontSize: px(11), color: t.done ? '#1ad866' : 'rgba(0,0,0,0.35)' }}>{t.done ? '☑' : '☐'}</span>
                <span style={{
                  fontFamily: "'Patrick Hand',sans-serif", fontSize: px(13), lineHeight: 1.15,
                  color: t.done ? '#000' : 'rgba(0,0,0,0.5)',
                  textDecoration: t.done ? 'line-through' : 'none',
                }}>{t.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── RIGHT BOTTOM: POWER UPS RECEIVED (688,636 · 675x283) ── */}
        <div style={{ position: 'absolute', top: px(636), left: px(688), width: px(675), height: px(283) }}>
          <div style={{ position: 'absolute', top: px(27), left: px(6), width: px(669), height: px(263), background: '#000', borderRadius: px(18) }} />
          <div style={{ position: 'absolute', top: px(20), left: 0, width: px(663), height: px(258), background: '#fff', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(18), boxSizing: 'border-box' }} />
          <div style={{ position: 'absolute', top: 0, left: px(8), width: px(360), height: px(39), background: '#ffdc31', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(8), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
            <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(14), color: '#000' }}>POWER UPS RECEIVED</span>
          </div>
          <div style={{ position: 'absolute', top: px(84), left: px(37), width: px(602), height: px(135), display: 'flex', gap: px(20), alignItems: 'center' }}>
            {scores.powerUps.length === 0 && (
              <div style={{ fontFamily: "'Fira Mono',monospace", fontSize: px(14), color: '#888' }}>
                No power ups this time — finish your checklist without distractions to earn them!
              </div>
            )}
            {/* Each sliced asset already IS the framed card, so it's used as-is. */}
            {scores.powerUps.slice(0, 5).map((p, i) => (
              <img key={p.id} src={POWERUP_ICONS[i % POWERUP_ICONS.length]} alt={p.name}
                title={`${p.name} — ${p.description}`}
                style={{ height: px(135), width: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
            ))}
          </div>
        </div>
      </div>

      {showInfo && (
        <RetroDialog title="How the score works" titleColor="#ffba0d" onClose={() => setShowInfo(false)}>
          <div style={{ padding: '18px 24px', maxHeight: '60vh', overflowY: 'auto' }}>
            {SCORE_TIPS.map((t, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'flex-start' }}>
                <span style={{ color: t.color, fontSize: 13 }}>{t.icon}</span>
                <span style={{ fontFamily: "'Fira Mono',monospace", fontSize: 11, color: '#333', lineHeight: 1.6 }}>{t.text}</span>
              </div>
            ))}
          </div>
        </RetroDialog>
      )}

      {showShare && (
        <ShareModal
          shareText={buildShareText(session, scores)}
          emailSubject={buildEmailSubject()}
          emailBody={buildEmailBody(session, scores)}
          capture={{ el: () => cardRef.current, background: SCORE_BG, filename: 'focus-score' }}
          onClose={() => setShowShare(false)}
          play={play}
        />
      )}
    </div>
  );
}

function retroBtn(px: (v: number) => number): React.CSSProperties {
  return {
    fontFamily: "'Press Start 2P',monospace", fontSize: px(9), color: '#000',
    border: `${Math.max(1, px(3))}px solid #000`, borderRadius: px(6),
    padding: `${px(9)}px ${px(12)}px`, cursor: 'pointer',
    boxShadow: `${px(3)}px ${px(3)}px 0 #000`, zIndex: 30,
  };
}
