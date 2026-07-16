import { useEffect, useState } from 'react';
import avatarBg     from '../../../assets/onboarding/avatar_bg.png';
import avatarWindow from '../../../assets/onboarding/avatar_window.png';
import human1 from '../../../assets/onboarding/humans/human_1.png';
import human2 from '../../../assets/onboarding/humans/human_2.png';
import human3 from '../../../assets/onboarding/humans/human_3.png';
import human4 from '../../../assets/onboarding/humans/human_4.png';
import human5 from '../../../assets/onboarding/humans/human_5.png';
import human6 from '../../../assets/onboarding/humans/human_6.png';
import human7 from '../../../assets/onboarding/humans/human_7.png';
import human8 from '../../../assets/onboarding/humans/human_8.png';
import { useAudio, playNavClick, playSmallClick } from '../../lib/audioEngine';

interface Props {
  onSelect: (avatarId: number) => void;
  onOther: () => void;
  onSkip: () => void;
}

const CANVAS_W = 1440;
const CANVAS_H = 1024;

const fira = (size: number, weight: number | string = 400) => ({
  fontFamily: "'Fira Mono', monospace",
  fontSize: size,
  fontWeight: weight,
  color: '#555555',
});

const AVATARS = [
  { id: 1, img: human1, x: 565, y: 459, w: 59, h: 60 },
  { id: 2, img: human2, x: 651, y: 460, w: 60, h: 61 },
  { id: 3, img: human3, x: 738, y: 456, w: 55, h: 64 },
  { id: 4, img: human4, x: 820, y: 456, w: 56, h: 65 },
  { id: 5, img: human5, x: 560, y: 542, w: 60, h: 70 },
  { id: 6, img: human6, x: 648, y: 545, w: 61, h: 71 },
  { id: 7, img: human7, x: 737, y: 546, w: 55, h: 68 },
  { id: 8, img: human8, x: 820, y: 545, w: 57, h: 70 },
];

const OTHER_BTN = { x: 600, y: 662, w: 107, h: 30 };
const SKIP_BTN  = { x: 734, y: 662, w: 107, h: 30 };

// Window never scales past this, so it stays a sensible size on big monitors.
const WINDOW_CAP = 0.92;

export function ChooseAvatarScreen({ onSelect, onOther, onSkip }: Props) {
  const [win, setWin] = useState(() => Math.min(Math.max(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H), WINDOW_CAP));
  const { play } = useAudio(false);

  // Two layers: the scene fills the viewport (cover), while the window is a separate,
  // transparent layer rendered at a capped scale so it stays centred and comfortably
  // sized instead of ballooning on a monitor.
  useEffect(() => {
    const update = () => setWin(Math.min(Math.max(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H), WINDOW_CAP));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const handleSelect = (id: number) => { play(playSmallClick); onSelect(id); };
  const handleOther  = () => { play(playNavClick); onOther(); };
  const handleSkip   = () => { play(playNavClick); onSkip(); };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcb993', overflow: 'hidden', position: 'relative' }}>
      <img src={avatarBg} alt="" aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'cover' }} />

      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative', width: CANVAS_W * win, height: CANVAS_H * win, flexShrink: 0 }}>
          {/* Window chrome + header + baked avatar art; real click targets sit on top. */}
          <img src={avatarWindow} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />

          {AVATARS.map(a => (
            <button
              key={a.id}
              onClick={() => handleSelect(a.id)}
              aria-label={`Choose avatar ${a.id}`}
              style={{
                position: 'absolute',
                left: a.x * win, top: a.y * win, width: a.w * win, height: a.h * win,
                border: 'none', padding: 0, cursor: 'pointer', background: 'transparent', borderRadius: '50%',
              }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; }}
            />
          ))}

          <button onClick={handleOther} aria-label="Choose another type of avatar"
            style={{ position: 'absolute', left: OTHER_BTN.x * win, top: OTHER_BTN.y * win, width: OTHER_BTN.w * win, height: OTHER_BTN.h * win, border: 'none', padding: 0, cursor: 'pointer', background: 'transparent' }} />
          <button onClick={handleSkip} aria-label="Skip avatar creation"
            style={{ position: 'absolute', left: SKIP_BTN.x * win, top: SKIP_BTN.y * win, width: SKIP_BTN.w * win, height: SKIP_BTN.h * win, border: 'none', padding: 0, cursor: 'pointer', background: 'transparent' }} />
        </div>
      </div>
    </div>
  );
}
