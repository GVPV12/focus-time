import { useEffect, useState } from 'react';
import { useAudio, playNavClick } from '../../lib/audioEngine';
import landing1Bg     from '../../../assets/onboarding/landing1_bg.png';
import landing1Window from '../../../assets/onboarding/landing1_window.png';
import landing2Bg     from '../../../assets/onboarding/landing2_bg.png';
import landing2Window from '../../../assets/onboarding/landing2_window.png';

// Figma "landing first view main" / "... main 2": the same centred window over a
// different background. Each is split into a full-bleed background layer and a
// transparent window layer, so the background can cover the viewport while the window
// stays a fixed, comfortable size (and doesn't balloon on big monitors).
const VARIANTS = [
  { bg: landing1Bg, window: landing1Window },
  { bg: landing2Bg, window: landing2Window },
];

interface Props {
  onChooseAvatar: () => void;
  onSkip: () => void;
}

const CANVAS_W = 1440;
const CANVAS_H = 1024;
// Window never scales past this, so on a monitor it stays a sensible size.
const WINDOW_CAP = 0.92;

const YES_BTN = { left: 602, top: 586, width: 91, height: 30 };
const NO_BTN  = { left: 722, top: 586, width: 117, height: 30 };

function useScales() {
  const compute = () => {
    const cover = Math.max(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
    return { cover, win: Math.min(cover, WINDOW_CAP) };
  };
  const [s, setS] = useState(compute);
  useEffect(() => {
    const update = () => setS(compute());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return s;
}

export function LandingScreen({ onChooseAvatar, onSkip }: Props) {
  const [fxMuted] = useState(false);
  const { play } = useAudio(fxMuted);
  const { win } = useScales();
  const [variant] = useState(() => VARIANTS[Math.floor(Math.random() * VARIANTS.length)]);

  const handleYes  = () => { play(playNavClick); onChooseAvatar(); };
  const handleSkip = () => { play(playNavClick); onSkip(); };

  const hit: React.CSSProperties = { position: 'absolute', border: 'none', padding: 0, cursor: 'pointer', background: 'transparent' };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcb993', overflow: 'hidden', position: 'relative' }}>
      {/* Full-bleed background */}
      <img src={variant.bg} alt="" aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'cover' }} />

      {/* Centred window at a capped scale */}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative', width: CANVAS_W * win, height: CANVAS_H * win, flexShrink: 0 }}>
          <img src={variant.window} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />

          <button onClick={handleYes} aria-label="Yes, choose an avatar"
            style={{ ...hit, left: YES_BTN.left * win, top: YES_BTN.top * win, width: YES_BTN.width * win, height: YES_BTN.height * win }} />
          <button onClick={handleSkip} aria-label="No, skip avatar creation"
            style={{ ...hit, left: NO_BTN.left * win, top: NO_BTN.top * win, width: NO_BTN.width * win, height: NO_BTN.height * win }} />
        </div>
      </div>
    </div>
  );
}
