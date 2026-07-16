import { useEffect, useState } from 'react';
import { useAudio, playBack } from '../../lib/audioEngine';

import backArrow   from '../../../assets/timer/back_arrow.png';
import corkTexture from '../../../assets/pinboard/cork_texture.jpg';

// Figma "overall score metrics info" (356:6725) — its own artwork, exported per node.
import puMood      from '../../../assets/score/metrics/pu_mood.png';
import puFast      from '../../../assets/score/metrics/pu_fast.png';
import puChecklist from '../../../assets/score/metrics/pu_checklist.png';
import puMp        from '../../../assets/score/metrics/pu_mp.png';
import puHp        from '../../../assets/score/metrics/pu_hp.png';
import puMystery   from '../../../assets/score/metrics/pu_mystery.png';
import barOverall  from '../../../assets/score/metrics/bar_overall.png';
import barHp       from '../../../assets/score/metrics/bar_hp.png';
import barMp       from '../../../assets/score/metrics/bar_mp.png';
import barStr      from '../../../assets/score/metrics/bar_str.png';
import barMot      from '../../../assets/score/metrics/bar_mot.png';
import barWis      from '../../../assets/score/metrics/bar_wis.png';
import barDet      from '../../../assets/score/metrics/bar_det.png';

const CANVAS_W = 1440;
const CANVAS_H = 1024;

// The board is 868 tall but its content is 1385 — the explanation scrolls, exactly as
// the Figma frame (1440x1779) implies.
const CONTENT_H = 1385;

// Every position below is straight out of Figma, relative to the content frame at (101,167).
const POWERUPS: { icon: string; x: number; y: number; w: number; h: number; tx: number; ty: number; tw: number; text: string }[] = [
  { icon: puMood,      x: 46,  y: 261, w: 56, h: 62, tx: 145, ty: 259, tw: 457, text: 'Ending your first task or your task with a good mood' },
  { icon: puFast,      x: 50,  y: 372, w: 46, h: 61, tx: 145, ty: 384, tw: 457, text: 'Ending your tasks fast and succesfully' },
  { icon: puChecklist, x: 51,  y: 478, w: 44, h: 62, tx: 145, ty: 469, tw: 457, text: 'Completing all the checklist with a good and balanced mood' },
  { icon: puMp,        x: 663, y: 260, w: 60, h: 64, tx: 750, ty: 259, tw: 461, text: 'Having a great balance of MP in your first task' },
  { icon: puHp,        x: 681, y: 364, w: 24, h: 58, tx: 750, ty: 360, tw: 461, text: 'Having a great balance of your HP in your first task' },
  { icon: puMystery,   x: 647, y: 462, w: 80, h: 90, tx: 750, ty: 450, tw: 461, text: 'Super rare and special unique box! You win it if you finish all your tasks without any distraction and keep a balanced HP and MP.' },
];

const STAT_ROWS: { bar: string; label: string; barY: number; labelX: number; labelY: number }[] = [
  { bar: barHp,  label: 'HP',  barY: 765, labelX: 24, labelY: 772 },
  { bar: barMp,  label: 'MP',  barY: 806, labelX: 24, labelY: 814 },
  { bar: barStr, label: 'STR', barY: 850, labelX: 16, labelY: 857 },
  { bar: barMot, label: 'MOT', barY: 891, labelX: 16, labelY: 899 },
  { bar: barWis, label: 'WIS', barY: 935, labelX: 16, labelY: 942 },
  { bar: barDet, label: 'DET', barY: 976, labelX: 16, labelY: 984 },
];

const STAT_TEXTS: { x: number; y: number; w: number; text: string }[] = [
  { x: 292, y: 681, w: 922, text: 'This is the overall score for a balanced mood which translates into a more quality work and concentration.' },
  { x: 292, y: 761, w: 943, text: 'HP is the balance between all your health: sleep, hydration, exercise, stretchs, etc. MP is how well you balance the quality of work, rest and distractions' },
  { x: 292, y: 847, w: 910, text: 'STR means Strenght. Shows how well you manage your distractions or breaks' },
  { x: 292, y: 888, w: 842, text: 'MOT means Motivation. Shows how well you have your mood balanced' },
  { x: 292, y: 932, w: 896, text: 'WIS means Wisdom. Shows how well you finish all the checklist you created' },
  { x: 292, y: 972, w: 896, text: 'DET means Determination. This sums strenght, motivation and wisdom' },
];

const QUOTE =
  '"Staying focused isn\'t about doing more, it\'s about doing what matters."\n' +
  'I am not seeking perfection; I am seeking constant progress. My goal is to build the life I envision, ' +
  'step by step, balancing my home, my dreams, and my personal growth. Keep moving forward!';

interface Props { onBack: () => void; }

/** Figma frame "overall score metrics info" — what HP, MP, the stats and the power ups
 *  actually mean. Reached from the "here." link in Records and from the Main View help. */
export function MetricsInfoScreen({ onBack }: Props) {
  const [fxMuted] = useState(false);
  const { play } = useAudio(fxMuted);
  const [scale, setScale] = useState(() => Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));

  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const px = (v: number) => v * scale;
  // Text-only shrink on monitors (large scale) — the copy was oversized there. Layout
  // (widths, positions) stays on the base scale so nothing moves.
  const fpx = (v: number) => v * scale * (scale > 0.9 ? 0.84 : 1);

  // Figma gives every body line a 2px black OUTSIDE stroke over white fill, so the
  // white copy stays legible on the cork. paint-order keeps the fill on top of the
  // stroke, matching an outside stroke rather than a centred one.
  const body = (size: number, width: number): React.CSSProperties => ({
    fontFamily: "'Passion One', sans-serif", fontWeight: 400, fontSize: fpx(size),
    color: '#ffffff', width: px(width), lineHeight: 1.2,
    WebkitTextStroke: `${fpx(2)}px #000`,
    paintOrder: 'stroke fill',
  } as React.CSSProperties);
  const heading: React.CSSProperties = {
    fontFamily: "'Press Start 2P', monospace", fontSize: fpx(20), color: '#000',
  };

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
      <style>{`
        /* Figma's own scrollbar on this board: brown thumb, grey track. */
        .mi-board { scrollbar-width: thin; scrollbar-color: #805433 #d8d8d8; }
        .mi-board::-webkit-scrollbar { width: 16px; }
        .mi-board::-webkit-scrollbar-track { background: #d8d8d8; }
        .mi-board::-webkit-scrollbar-thumb { background: #805433; }
      `}</style>

      <div style={{ position: 'relative', width: px(CANVAS_W), height: px(CANVAS_H), flexShrink: 0 }}>

        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back"
          style={{ position: 'absolute', top: px(17), left: px(23), width: px(30), height: px(27), background: 'none', border: 'none', padding: 0, cursor: 'pointer', zIndex: 30 }}>
          <img src={backArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        <div style={{ position: 'absolute', top: px(76), left: px(91), ...heading }}>
          OVERALL SCORE METRICS
        </div>

        {/* Cork board (76,118 · 1288x868) with its wood frame — same one Records uses. */}
        <div style={{
          position: 'absolute', top: px(118), left: px(76), width: px(1288), height: px(868),
          boxSizing: 'border-box', background: '#dfa66b',
          borderStyle: 'solid', borderColor: '#dfa66b',
          borderTopWidth: px(43), borderBottomWidth: px(42), borderLeftWidth: px(25), borderRightWidth: px(25),
          boxShadow: `${px(4)}px ${px(4)}px ${px(12)}px rgba(0,0,0,0.25)`,
        }}>
          <div className="mi-board" style={{
            position: 'relative', width: '100%', height: '100%', overflowY: 'auto', overflowX: 'hidden',
            backgroundImage: `url(${corkTexture})`, backgroundSize: 'cover', backgroundPosition: 'center',
          }}>
            <div style={{ position: 'relative', width: '100%', height: px(CONTENT_H) }}>

              <div style={{ position: 'absolute', top: px(27), left: px(39), ...body(32, 1160), whiteSpace: 'pre-line' }}>
                {QUOTE}
              </div>

              <div style={{ position: 'absolute', top: px(212), left: px(39), ...heading }}>POWER UPS</div>

              {POWERUPS.map(p => (
                <div key={p.text}>
                  <img src={p.icon} alt="" style={{ position: 'absolute', top: px(p.y), left: px(p.x), width: px(p.w), height: px(p.h), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain' }} />
                  <div style={{ position: 'absolute', top: px(p.ty), left: px(p.tx), ...body(32, p.tw) }}>{p.text}</div>
                </div>
              ))}

              <div style={{ position: 'absolute', top: px(619), left: px(39), ...heading }}>HP AND MP</div>

              {/* Overall-score stars + the six stat bars, exactly as Figma draws them */}
              <img src={barOverall} alt="" style={{ position: 'absolute', top: px(678), left: px(27), width: px(210), height: px(37), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain' }} />

              {STAT_ROWS.map(r => (
                <div key={r.label}>
                  <div style={{ position: 'absolute', top: px(r.labelY), left: px(r.labelX), fontFamily: "'Press Start 2P',monospace", fontSize: fpx(14), color: '#fff', WebkitTextStroke: `${fpx(1.5)}px #000`, paintOrder: 'stroke fill' } as React.CSSProperties}>{r.label}</div>
                  <img src={r.bar} alt="" style={{ position: 'absolute', top: px(r.barY), left: px(74), width: px(158), height: px(28), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain' }} />
                </div>
              ))}

              {STAT_TEXTS.map(t => (
                <div key={t.text} style={{ position: 'absolute', top: px(t.y), left: px(t.x), ...body(32, t.w) }}>{t.text}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
