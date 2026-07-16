import { useState, useEffect } from 'react';
import type { PinboardType } from '../../lib/types';
import { useAudio, playNavClick, playBack, playClose, playSmallClick } from '../../lib/audioEngine';
import windowControls from '../../../assets/pinboard/window_controls.png';
import backArrow      from '../../../assets/pinboard/back_arrow.png';

interface Props {
  onSelect: (type: PinboardType, name: string) => void;
  onBack: () => void;
}

const CANVAS_W = 1440;
const CANVAS_H = 1024;
// Modal window — sits a little above centre so it reads as a system dialog, with the
// back arrow just above it.
const WINDOW = { width: 586, height: 296, left: 427, top: 292 };
const BACK_ARROW = { top: WINDOW.top - 36, left: WINDOW.left + 2, width: 30, height: 27 };

const fira = (size: number) => ({ fontFamily: "'Fira Mono', monospace", fontSize: size });

// Exact Figma button labels/positions mapped to the existing PinboardType values.
// "Pinboard moodboard" and "Mixed / Custom" both unlock every tool (type: 'mixed').
const TYPE_BUTTONS: { type: PinboardType; label: string; rect: { top: number; left: number; width: number; height: number } }[] = [
  { type: 'mixed',          label: 'Pinboard moodboard',       rect: { top: 106, left: 68,  width: 209, height: 40 } },
  { type: 'checklist-only', label: 'Notes and to dos',          rect: { top: 106, left: 305, width: 186, height: 40 } },
  { type: 'vision-board',   label: 'Manifestation moodboard',   rect: { top: 162, left: 42,  width: 253, height: 40 } },
  { type: 'images-only',    label: 'Only pics moodboard',       rect: { top: 162, left: 305, width: 213, height: 40 } },
  { type: 'mixed',          label: 'Mixed / Custom',            rect: { top: 218, left: 189, width: 213, height: 40 } },
];

export function CreatePinboardTypeScreen({ onSelect, onBack }: Props) {
  const [fxMuted] = useState(false);
  const { play } = useAudio(fxMuted);
  const [scale, setScale] = useState(() => Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));

  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const labels: Record<string, string> = {
    'Pinboard moodboard': 'Pinboard moodboard',
    'Notes and to dos': 'Notes and to dos',
    'Manifestation moodboard': 'Manifestation moodboard',
    'Only pics moodboard': 'Only pics moodboard',
    'Mixed / Custom': 'Mixed / Custom',
  };

  const handleSelect = (type: PinboardType, label: string) => {
    play(playSmallClick);
    const name = window.prompt('Name your pinboard:', labels[label]) || labels[label];
    onSelect(type, name);
  };

  const handleBack = () => { play(playBack); onBack(); };
  const handleClose = () => { play(playClose); onBack(); };

  const sw = CANVAS_W * scale;
  const sh = CANVAS_H * scale;

  // Enlarge the whole dialog (and its text) around its centre — more on laptop-sized
  // screens (small scale), where it was too small to read comfortably.
  const boost = scale < 0.9 ? 1.35 : 1.12;
  const cx = (WINDOW.left + WINDOW.width / 2) * scale;
  const cy = (WINDOW.top + WINDOW.height / 2) * scale;

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#c8a87a' }}>
      <div style={{ position: 'relative', width: sw, height: sh, flexShrink: 0 }}>
       <div style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -50%) scale(${boost})`, transformOrigin: 'center center' }}>
        <div style={{ position: 'relative', width: WINDOW.width * scale, height: WINDOW.height * scale }}>

        <button onClick={handleBack} aria-label="Back" style={{ position: 'absolute', top: -36 * scale, left: 2 * scale, width: BACK_ARROW.width * scale, height: BACK_ARROW.height * scale, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          <img src={backArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>

        <div style={{ position: 'absolute', top: 0, left: 0, width: WINDOW.width * scale, height: WINDOW.height * scale, background: '#fff', border: `${2 * scale}px solid #001226`, boxShadow: `${4 * scale}px ${5 * scale}px 0 #001226` }}>
          {/* Title bar */}
          <div style={{ position: 'absolute', top: 2 * scale, left: 2 * scale, width: 580 * scale, height: 25 * scale, background: '#ffba0d', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${8 * scale}px` }}>
            <span style={{ ...fira(9 * scale), fontWeight: 700 }}>System notification</span>
            <img src={windowControls} alt="" onClick={handleClose} style={{ height: 16 * scale, width: 'auto', maxWidth: 'none', maxHeight: 'none', cursor: 'pointer' }} />
          </div>

          <div style={{ position: 'absolute', top: 49 * scale, left: 21 * scale, width: 538 * scale, textAlign: 'center' }}>
            <div style={{ ...fira(11 * scale), fontWeight: 700, color: '#000' }}>Welcome to focus planning &amp; moodboard making!</div>
            <div style={{ ...fira(10 * scale), color: '#333', marginTop: 4 * scale }}>What kind of thing you want to make?</div>
          </div>

          {TYPE_BUTTONS.map((b, i) => (
            <button key={i} onClick={() => handleSelect(b.type, b.label)}
              style={{
                position: 'absolute', top: b.rect.top * scale, left: b.rect.left * scale, width: b.rect.width * scale, height: b.rect.height * scale,
                background: '#fff', border: `${1.5 * scale}px solid #000`, boxShadow: `${2 * scale}px ${2 * scale}px 0 #000`,
                ...fira(10 * scale), cursor: 'pointer', transition: 'background 0.1s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = '#f0ede4')}
              onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
            >
              {b.label}
            </button>
          ))}
        </div>
        </div>
       </div>
      </div>
    </div>
  );
}
