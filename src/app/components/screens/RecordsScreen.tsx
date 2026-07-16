import { useRef, useState, useEffect } from 'react';
import { getAllRecords } from '../../lib/scoring';
import type { StatScores } from '../../lib/scoring';
import type { CompletedSession, MoodType } from '../../lib/timerStorage';
import { useAudio, playBack, playSmallClick } from '../../lib/audioEngine';
import { loadUser } from '../../lib/storage';
import { moodBatteryClipPath } from '../../lib/moodBattery';
import { downloadNode } from '../../lib/capture';
import { ShareModal } from './OverallScoreScreen';
import { MetricsInfoScreen } from './MetricsInfoScreen';

/** Painted under the exported records image, so it isn't transparent/black. */
const RECORDS_BG = '#c8a068';

// Figma frame "all records" (102:13) — the same panels as Overall Score, pinned on
// a cork board that scrolls. Assets are shared with the score / timer screens.
import backArrow      from '../../../assets/timer/back_arrow.png';
import btnShareImg    from '../../../assets/timer/btn_share.png';
import btnScreenshot  from '../../../assets/timer/btn_screenshot.png';
import corkTexture    from '../../../assets/pinboard/cork_texture.jpg';
import receiptBg      from '../../../assets/score/receipt_bg.png';
import receiptTable   from '../../../assets/score/receipt_table.png';
import starFull       from '../../../assets/score/star_full.png';
import starEmpty      from '../../../assets/score/star_empty.png';
import stickerVeryGood from '../../../assets/score/sticker_very_good.png';
import stickerBad      from '../../../assets/score/sticker_bad.png';
import stickerVeryNice from '../../../assets/score/sticker_very_nice.png';
import moodBtnHappy   from '../../../assets/timer/mood_btn_happy.png';
import moodBtnBad     from '../../../assets/timer/mood_btn_bad.png';
import moodBtnNeutral from '../../../assets/timer/mood_btn_neutral.png';
import moodBtnBored   from '../../../assets/timer/mood_btn_bored.png';
import heartIcon      from '../../../assets/mainview/heart_icon.png';
import batteryFull    from '../../../assets/mainview/battery_full.png';
import batteryEmpty   from '../../../assets/mainview/battery_empty.png';
import { avatarSrc } from '../../lib/avatar';
import powerup0 from '../../../assets/score/powerup_0.png';
import powerup1 from '../../../assets/score/powerup_1.png';
import powerup2 from '../../../assets/score/powerup_2.png';
import powerup3 from '../../../assets/score/powerup_3.png';
import powerup4 from '../../../assets/score/powerup_4.png';

const POWERUP_ICONS = [powerup0, powerup1, powerup2, powerup3, powerup4];

const CANVAS_W = 1440, CANVAS_H = 1024;

/** Same colour ladder the Overall Score uses (brief §4). */
function segmentColor(v: number): string {
  if (v >= 75) return '#1ad866';
  if (v >= 55) return '#00edff';
  if (v >= 35) return '#ffdc31';
  return '#ff4444';
}

function SegmentBar({ value, scale, width }: { value: number; scale: number; width: number }) {
  const px = (v: number) => v * scale;
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * 10);
  const color = segmentColor(value);
  return (
    <div title={`${value}/100`} style={{
      width: px(width), height: px(24), border: `${Math.max(1, px(3))}px solid #000`, borderRadius: px(4),
      background: '#fff', display: 'flex', alignItems: 'center', gap: px(2), padding: px(3), boxSizing: 'border-box',
    }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} style={{ flex: 1, height: '100%', background: i < filled ? color : '#fff', border: `${Math.max(1, px(1))}px solid #000` }} />
      ))}
    </div>
  );
}

function MoodShareBar({ pct, color, scale, width }: { pct: number; color: string; scale: number; width: number }) {
  const px = (v: number) => v * scale;
  return (
    <div title={`${Math.round(pct)}%`} style={{
      width: px(width), height: px(24), border: `${Math.max(1, px(3))}px solid #000`, borderRadius: px(12),
      background: '#fff', overflow: 'hidden', boxSizing: 'border-box',
    }}>
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color }} />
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

const MOOD_ROWS: { mood: MoodType; icon: string; color: string }[] = [
  { mood: 'happy',   icon: moodBtnHappy,   color: '#1ad866' },
  { mood: 'bad',     icon: moodBtnBad,     color: '#ff48f6' },
  { mood: 'neutral', icon: moodBtnNeutral, color: '#ffdc31' },
  { mood: 'bored',   icon: moodBtnBored,   color: '#00edff' },
];

/**
 * One saved session, drawn with the same three panels as the Overall Score screen:
 * the FINAL SCORE receipt, PROGRESS STATS and POWER UPS RECEIVED.
 */
function RecordCard({ record, scale }: { record: CompletedSession & { scores: StatScores }; scale: number }) {
  const px = (v: number) => v * scale;
  const s = record.scores;
  const user = loadUser();

  const timings     = record.taskTimings ?? [];
  const totalPauses = record.pauseCount ?? timings.reduce((a, t) => a + t.pauses, 0);
  const sumFocus    = timings.reduce((a, t) => a + t.focusSeconds, 0) || record.focusDurationSeconds;
  const sumTotal    = timings.reduce((a, t) => a + t.totalSeconds, 0) || record.focusDurationSeconds;
  const dateStr     = new Date(record.timestamp).toLocaleDateString('en-GB');
  const timeStr     = new Date(record.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const moodPct = (m: MoodType) =>
    record.taskMoods.length ? (record.taskMoods.filter(t => t.mood === m).length / record.taskMoods.length) * 100 : 0;
  const balance = (v: number) => (v >= 80 ? 'GREAT' : v >= 60 ? 'GOOD' : v >= 40 ? 'OK' : 'LOW');
  const stars   = s.overall >= 90 ? 5 : s.overall >= 75 ? 4 : s.overall >= 60 ? 3 : s.overall >= 45 ? 2 : 1;
  const faceImg = s.overall >= 75 ? moodBtnHappy : s.overall >= 45 ? moodBtnNeutral : moodBtnBad;
  const sticker = s.overall >= 80 ? stickerVeryGood : s.overall >= 55 ? stickerVeryNice : stickerBad;

  const STAT_ROWS: [string, number][] = [
    ['HP',  s.hp], ['MP',  s.mp], ['STR', s.strength],
    ['MOT', s.motivation], ['WIS', s.wisdom], ['DET', s.determination],
  ];

  return (
    <div style={{ position: 'relative', width: px(1230), height: px(820), flexShrink: 0 }}>

      {/* ── FINAL SCORE receipt (38,54 · 491x757) ── */}
      <div style={{ position: 'absolute', top: px(54), left: px(38), width: px(491), height: px(757) }}>
        <img src={receiptBg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        <div style={{ position: 'absolute', top: px(84), left: px(50), width: px(396), height: px(36), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Press Start 2P',monospace", fontSize: px(28), color: '#555', letterSpacing: px(2) }}>
          FINAL SCORE
        </div>
        <img src={heartIcon} alt="" style={{ position: 'absolute', top: px(152), left: px(56), width: px(28), height: px(23), maxWidth: 'none', maxHeight: 'none' }} />
        <div style={{ position: 'absolute', top: px(153), left: px(92), width: px(45), height: px(22) }}>
          <img src={batteryEmpty} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
          <div style={{ position: 'absolute', inset: 0, clipPath: moodBatteryClipPath(user.moodBattery) }}>
            <img src={batteryFull} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
          </div>
        </div>
        <img src={faceImg} alt="" style={{ position: 'absolute', top: px(159), left: px(209), width: px(58), height: px(58), maxWidth: 'none', maxHeight: 'none' }} />

        <div style={{ position: 'absolute', top: px(203), left: px(43), width: px(233), fontFamily: "'Fira Mono',monospace", fontSize: px(13), color: '#333', lineHeight: 1.9 }}>
          Score details<br />
          Total tasks: {record.totalTasks}<br />
          Date: {dateStr} · {timeStr}
        </div>
        <div style={{ position: 'absolute', top: px(202), left: px(270), width: px(180), maxHeight: px(65), overflow: 'hidden', fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#333', lineHeight: 1.5 }}>
          Badges recieved:<br />
          {s.powerUps.length ? s.powerUps.map(p => p.name).join(', ') : 'none this time'}
        </div>

        <img src={receiptTable} alt="" style={{ position: 'absolute', top: px(279), left: px(21), width: px(448), height: px(436), maxWidth: 'none', maxHeight: 'none' }} />

        <div style={{ position: 'absolute', top: px(310), left: px(41), width: px(405), height: px(180), display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#333', paddingBottom: px(7), borderBottom: `${Math.max(1, px(1))}px solid #ccc` }}>
            <span style={{ flex: 2 }}>Task</span>
            <span style={{ flex: 1, textAlign: 'right' }}>Focus Time</span>
            <span style={{ flex: 1, textAlign: 'right' }}>Pauses</span>
            <span style={{ flex: 1, textAlign: 'right' }}>Total</span>
          </div>
          <div className="rec-scroll" style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            {timings.length === 0 && (
              <div style={{ fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#888', padding: `${px(9)}px 0` }}>No tasks were completed.</div>
            )}
            {timings.map(t => (
              <div key={t.taskId} style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#444', padding: `${px(7)}px 0`, borderBottom: `${Math.max(1, px(1))}px solid #ddd` }}>
                <span style={{ flex: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: px(6) }}>{t.text}</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(t.focusSeconds)}</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{t.pauses}</span>
                <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(t.totalSeconds)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', fontFamily: "'Fira Mono',monospace", fontSize: px(11), color: '#222', padding: `${px(7)}px 0` }}>
              <span style={{ flex: 2 }}>Sum of all</span>
              <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(sumFocus)}</span>
              <span style={{ flex: 1, textAlign: 'right' }}>{totalPauses}</span>
              <span style={{ flex: 1, textAlign: 'right' }}>{fmtDur(sumTotal)}</span>
            </div>
          </div>
        </div>

        <img src={sticker} alt="" style={{ position: 'absolute', top: px(505), left: px(64), width: px(103), height: px(105), maxWidth: 'none', maxHeight: 'none', objectFit: 'contain', transform: 'rotate(-18.9deg)' }} />

        <div style={{ position: 'absolute', top: px(504), left: px(194), width: px(252), fontFamily: "'Fira Mono',monospace", fontSize: px(12), color: '#333' }}>
          {[['HP Balance', balance(s.hp)], ['MP Balance', balance(s.mp)], ['POWER UPS', String(s.powerUps.length)]].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: `${px(5)}px 0` }}>
              <span>{k}</span><span>{v}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: `${px(9)}px 0 0`, fontSize: px(14), color: '#000' }}>
            <span>Total</span>
            <span>{s.grade === 'S' || s.grade === 'A' ? 'FOCUSED!' : s.grade === 'B' ? 'GOOD!' : 'KEEP GOING'}</span>
          </div>
        </div>
      </div>

      {/* ── PROGRESS STATS (594,58 · 604x424) ── */}
      <div style={{ position: 'absolute', top: px(58), left: px(594), width: px(604), height: px(424) }}>
        <div style={{ position: 'absolute', top: px(27), left: px(30), width: px(574), height: px(397), background: '#000', borderRadius: px(16) }} />
        <div style={{ position: 'absolute', top: px(16), left: 0, width: px(598), height: px(397), background: '#fff', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(16), boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', top: 0, left: px(6), width: px(266), height: px(35), background: '#ff65bf', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(7), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
          <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#000' }}>PROGRESS STATS</span>
        </div>

        <img src={avatarSrc(user.avatarType, user.avatarId)} alt="" style={{ position: 'absolute', top: px(90), left: px(70), width: px(34), height: px(35), maxWidth: 'none', maxHeight: 'none' }} />
        <div style={{ position: 'absolute', top: px(98), left: px(122), display: 'flex', gap: px(4) }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <img key={i} src={heartIcon} alt="" style={{ width: px(24), height: px(20), maxWidth: 'none', maxHeight: 'none', opacity: i < user.hearts ? 1 : 0.25, filter: i < user.hearts ? 'none' : 'grayscale(1)' }} />
          ))}
        </div>

        {MOOD_ROWS.map((r, i) => (
          <div key={r.mood}>
            <img src={r.icon} alt={r.mood} style={{ position: 'absolute', top: px(139 + i * 40), left: px(73), width: px(25), height: px(25), maxWidth: 'none', maxHeight: 'none' }} />
            <div style={{ position: 'absolute', top: px(139 + i * 40), left: px(114) }}>
              <MoodShareBar pct={moodPct(r.mood)} color={r.color} scale={scale} width={145} />
            </div>
          </div>
        ))}

        <div style={{ position: 'absolute', top: px(310), left: px(73), display: 'flex', gap: px(8) }} title={`Overall ${s.overall}/100`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <img key={i} src={i < stars ? starFull : starEmpty} alt="" style={{ height: px(33), width: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
          ))}
        </div>

        {STAT_ROWS.map(([label, value], i) => (
          <div key={label}>
            <span style={{ position: 'absolute', top: px(103 + i * 38), left: px(332), fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#000' }}>{label}</span>
            <div style={{ position: 'absolute', top: px(97 + i * 38), left: px(384) }}>
              <SegmentBar value={value} scale={scale} width={142} />
            </div>
          </div>
        ))}
      </div>

      {/* ── POWER UPS RECEIVED (591,534 · 604x253) ── */}
      <div style={{ position: 'absolute', top: px(534), left: px(591), width: px(604), height: px(253) }}>
        <div style={{ position: 'absolute', top: px(24), left: px(5), width: px(599), height: px(235), background: '#000', borderRadius: px(16) }} />
        <div style={{ position: 'absolute', top: px(18), left: 0, width: px(594), height: px(231), background: '#fff', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(16), boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', top: 0, left: px(7), width: px(322), height: px(35), background: '#ffdc31', border: `${Math.max(1, px(4))}px solid #000`, borderRadius: px(7), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
          <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: '#000' }}>POWER UPS RECEIVED</span>
        </div>
        <div style={{ position: 'absolute', top: px(75), left: px(33), width: px(540), height: px(120), display: 'flex', gap: px(18), alignItems: 'center' }}>
          {s.powerUps.length === 0 && (
            <div style={{ fontFamily: "'Fira Mono',monospace", fontSize: px(13), color: '#888' }}>No power ups in this session.</div>
          )}
          {s.powerUps.slice(0, 5).map((p, i) => (
            <img key={p.id} src={POWERUP_ICONS[i % POWERUP_ICONS.length]} alt={p.name} title={`${p.name} — ${p.description}`}
              style={{ height: px(120), width: 'auto', maxWidth: 'none', maxHeight: 'none', display: 'block' }} />
          ))}
        </div>
      </div>
    </div>
  );
}

interface Props { onBack: () => void; }

export function RecordsScreen({ onBack }: Props) {
  const [fxMuted] = useState(false);
  const { play } = useAudio(fxMuted);
  const records = getAllRecords();
  const boardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);

  const [scale, setScale] = useState(() => Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const px = (v: number) => v * scale;

  // The download is the *whole* board, not the slice you happen to be scrolled to:
  // one tall image with every saved record on it (data-capture-expand does that).
  const handleScreenshot = async () => {
    play(playSmallClick);
    if (!boardRef.current || busy) return;
    setBusy(true);
    try {
      await downloadNode(boardRef.current, `focus_records_${new Date().toISOString().slice(0, 10)}`, { background: RECORDS_BG });
    } finally { setBusy(false); }
  };

  const best = records.length ? Math.max(...records.map(r => r.scores.overall)) : 0;
  const shareText = `I have ${records.length} focus session${records.length === 1 ? '' : 's'} logged on FOCUS TIME — best overall score: ${best}/100! 🎯`;
  const shareEmailBody = `${shareText}

${records.map(r => `• ${new Date(r.timestamp).toLocaleDateString()} — ${r.scores.grade} (${r.scores.overall}/100), ${Math.floor(r.focusDurationSeconds / 60)} min focused`).join('\n')}

Sent from FOCUS TIME.`;

  // The "here." link opens Figma's "overall score metrics info" frame.
  if (showMetrics) return <MetricsInfoScreen onBack={() => setShowMetrics(false)} />;

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7efe3', fontFamily: "'Fira Mono',monospace" }}>
      <style>{`
        /* Figma's records scrollbar: brown thumb on a grey track. */
        .rec-board { scrollbar-width: thin; scrollbar-color: #805433 #d8d8d8; }
        .rec-board::-webkit-scrollbar { width: 18px; }
        .rec-board::-webkit-scrollbar-track { background: #d8d8d8; }
        .rec-board::-webkit-scrollbar-thumb { background: #805433; }
        .rec-scroll { scrollbar-width: thin; scrollbar-color: #805433 rgba(0,0,0,0.08); }
        .rec-scroll::-webkit-scrollbar { width: 6px; }
        .rec-scroll::-webkit-scrollbar-track { background: rgba(0,0,0,0.08); }
        .rec-scroll::-webkit-scrollbar-thumb { background: #805433; border-radius: 3px; }
      `}</style>

      <div style={{ position: 'relative', width: px(CANVAS_W), height: px(CANVAS_H), flexShrink: 0 }}>

        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back"
          style={{ position: 'absolute', top: px(17), left: px(23), width: px(30), height: px(27), background: 'none', border: 'none', padding: 0, cursor: 'pointer', zIndex: 30 }}>
          <img src={backArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        <div style={{ position: 'absolute', top: px(22), left: px(89), width: px(749), fontFamily: "'Patrick Hand',sans-serif", fontSize: px(14), color: 'rgba(0,0,0,0.6)' }}>
          Learn more about the way the final score works (HP, MP, Power ups, etc){' '}
          <button onClick={() => { play(playSmallClick); setShowMetrics(true); }}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: '#0a58ff', textDecoration: 'underline' }}>
            here.
          </button>
        </div>

        <div style={{ position: 'absolute', top: px(76), left: px(91), width: px(300), fontFamily: "'Press Start 2P',monospace", fontSize: px(16), color: '#000' }}>
          ALL RECORDS
        </div>

        <button onClick={() => { play(playSmallClick); setShowShare(true); }} aria-label="Share"
          style={{ position: 'absolute', top: px(25), left: px(1114), width: px(107), height: px(40), background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={btnShareImg} alt="Share" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={handleScreenshot} aria-label="Screenshot" disabled={busy}
          style={{ position: 'absolute', top: px(21), left: px(1252), width: px(154), height: px(44), background: 'none', border: 'none', padding: 0, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.6 : 1 }}>
          <img src={btnScreenshot} alt="Screenshot" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        {/* Cork board (76,118 · 1288x868) — records are pinned on it, and it scrolls */}
        <div style={{
          position: 'absolute', top: px(118), left: px(76), width: px(1288), height: px(868),
          boxSizing: 'border-box', background: '#dfa66b',
          borderStyle: 'solid', borderColor: '#dfa66b',
          borderTopWidth: px(10), borderBottomWidth: px(10), borderLeftWidth: px(14), borderRightWidth: px(14),
          boxShadow: `${px(4)}px ${px(4)}px ${px(12)}px rgba(0,0,0,0.25)`,
        }}>
          <div ref={boardRef} className="rec-board" data-capture-expand style={{
            position: 'relative', width: '100%', height: '100%', overflowY: 'auto', overflowX: 'hidden',
            backgroundImage: `url(${corkTexture})`, backgroundSize: 'cover', backgroundPosition: 'center',
          }}>
            {records.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: px(16) }}>
                <span style={{ fontSize: px(40) }}>📋</span>
                <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: px(12), color: 'rgba(0,0,0,0.55)', textAlign: 'center', lineHeight: 2 }}>
                  No records yet.<br />Finish a focus session to save one!
                </span>
              </div>
            ) : (
              records.map(r => <RecordCard key={r.id} record={r} scale={scale} />)
            )}
          </div>
        </div>
      </div>

      {/* Same Figma "overall score share" window — and what it sends is the tall
          capture of every record on the board. */}
      {showShare && (
        <ShareModal
          shareText={shareText}
          emailSubject="Look how much I've concentrated! 🎯"
          emailBody={shareEmailBody}
          capture={{ el: () => boardRef.current, background: RECORDS_BG, filename: 'focus_records' }}
          onClose={() => setShowShare(false)}
          play={play}
        />
      )}
    </div>
  );
}
