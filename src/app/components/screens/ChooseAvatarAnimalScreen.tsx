import { useEffect, useState } from 'react';
import bgScene from '../../../assets/onboarding/animal_bg_scene.png';
import windowChrome from '../../../assets/onboarding/window_chrome.png';
import { useAudio, playSmallClick } from '../../lib/audioEngine';

interface Props {
  onSelect: (avatarId: number) => void;
}

const CANVAS_W = 1440;
const CANVAS_H = 1024;

const fira = (size: number, weight: number | string = 400) => ({
  fontFamily: "'Fira Mono', monospace",
  fontSize: size,
  fontWeight: weight,
  color: '#555555',
});

// Card chrome (same reused window asset as the other onboarding screens).
const CARD = { x: 532, y: 292, w: 377, h: 440 };
// Scrollable avatar grid, relative to the card group's own origin in Figma (16,157).
const GRID = { x: CARD.x + 16, y: CARD.y + 157, w: 326, h: 273 };
// Extra width added to the scroll container (in canvas px) so the scrollbar sits to
// the right of the avatars with a visible gap between them.
const GRID_GUTTER = 22;

interface Cell { id: number; x: number; y: number; w: number; h: number; }

// Positions of the 66 animal avatars within the scrollable grid, geometrically
// clustered from Figma's underlying vector fragments (see extraction notes).
const CELLS: Cell[] = JSON.parse('[{"id":1,"x":6,"y":10,"w":56,"h":56},{"id":2,"x":91,"y":9,"w":57,"h":57},{"id":3,"x":178,"y":9,"w":58,"h":58},{"id":4,"x":265,"y":10,"w":58,"h":58},{"id":5,"x":6,"y":82,"w":56,"h":56},{"id":6,"x":91,"y":82,"w":56,"h":56},{"id":7,"x":190,"y":86,"w":35,"h":54},{"id":8,"x":260,"y":84,"w":67,"h":56},{"id":9,"x":5,"y":169,"w":59,"h":44},{"id":10,"x":89,"y":168,"w":60,"h":49},{"id":11,"x":177,"y":173,"w":60,"h":39},{"id":12,"x":264,"y":174,"w":59,"h":32},{"id":13,"x":0,"y":239,"w":65,"h":59},{"id":14,"x":83,"y":248,"w":77,"h":62},{"id":15,"x":181,"y":244,"w":50,"h":62},{"id":16,"x":262,"y":241,"w":67,"h":59},{"id":17,"x":-2,"y":323,"w":70,"h":58},{"id":18,"x":96,"y":323,"w":56,"h":61},{"id":19,"x":176,"y":324,"w":62,"h":55},{"id":20,"x":266,"y":320,"w":53,"h":57},{"id":21,"x":6,"y":401,"w":55,"h":58},{"id":22,"x":94,"y":401,"w":60,"h":63},{"id":23,"x":179,"y":399,"w":57,"h":64},{"id":24,"x":262,"y":407,"w":56,"h":55},{"id":25,"x":6,"y":482,"w":55,"h":59},{"id":26,"x":91,"y":481,"w":67,"h":67},{"id":27,"x":178,"y":480,"w":63,"h":62},{"id":28,"x":260,"y":478,"w":62,"h":62},{"id":29,"x":6,"y":561,"w":58,"h":58},{"id":30,"x":94,"y":569,"w":53,"h":40},{"id":31,"x":182,"y":559,"w":54,"h":55},{"id":32,"x":258,"y":560,"w":68,"h":52},{"id":33,"x":1,"y":640,"w":63,"h":49},{"id":34,"x":104,"y":633,"w":37,"h":57},{"id":35,"x":178,"y":638,"w":61,"h":53},{"id":36,"x":265,"y":637,"w":54,"h":53},{"id":37,"x":11,"y":712,"w":46,"h":44},{"id":38,"x":97,"y":712,"w":53,"h":44},{"id":39,"x":184,"y":712,"w":43,"h":43},{"id":40,"x":268,"y":711,"w":46,"h":45},{"id":41,"x":10,"y":777,"w":47,"h":48},{"id":42,"x":97,"y":783,"w":52,"h":43},{"id":43,"x":183,"y":784,"w":51,"h":43},{"id":44,"x":265,"y":784,"w":51,"h":43},{"id":45,"x":10,"y":845,"w":45,"h":45},{"id":46,"x":100,"y":845,"w":44,"h":44},{"id":47,"x":184,"y":846,"w":50,"h":42},{"id":48,"x":267,"y":845,"w":45,"h":43},{"id":49,"x":11,"y":910,"w":44,"h":47},{"id":50,"x":93,"y":910,"w":58,"h":43},{"id":51,"x":182,"y":910,"w":53,"h":45},{"id":52,"x":265,"y":908,"w":48,"h":44},{"id":53,"x":11,"y":977,"w":44,"h":44},{"id":54,"x":100,"y":977,"w":44,"h":44},{"id":55,"x":187,"y":979,"w":41,"h":41},{"id":56,"x":269,"y":979,"w":40,"h":41},{"id":57,"x":12,"y":1040,"w":41,"h":41},{"id":58,"x":102,"y":1040,"w":41,"h":41},{"id":59,"x":187,"y":1039,"w":43,"h":42},{"id":60,"x":266,"y":1038,"w":43,"h":43},{"id":61,"x":13,"y":1101,"w":40,"h":42},{"id":62,"x":93,"y":1105,"w":51,"h":37},{"id":63,"x":191,"y":1105,"w":37,"h":37},{"id":64,"x":268,"y":1101,"w":37,"h":44},{"id":65,"x":7,"y":1170,"w":52,"h":37},{"id":66,"x":100,"y":1170,"w":44,"h":37}]');

// Vite eager-globs the 66 cropped avatar PNGs so we don't need 66 hand-written imports.
const avatarModules = import.meta.glob('../../../assets/onboarding/animals/avatar_*.png', { eager: true, import: 'default' }) as Record<string, string>;
function avatarSrc(id: number): string {
  const key = Object.keys(avatarModules).find(k => k.endsWith(`avatar_${id}.png`));
  return key ? avatarModules[key] : '';
}

// Window never scales past this, so it stays a sensible size on big monitors.
const WINDOW_CAP = 0.92;

export function ChooseAvatarAnimalScreen({ onSelect }: Props) {
  const [win, setWin] = useState(() => Math.min(Math.max(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H), WINDOW_CAP));
  const { play } = useAudio(false);

  // Two layers: the scene fills the viewport (cover) while the window is a separate
  // layer rendered at a capped scale, so it stays centred and doesn't balloon on a monitor.
  useEffect(() => {
    const update = () => setWin(Math.min(Math.max(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H), WINDOW_CAP));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const scale = win;
  const contentH = Math.max(...CELLS.map(c => c.y + c.h)) + 10;

  const handleSelect = (id: number) => { play(playSmallClick); onSelect(id); };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcb993', overflow: 'hidden', position: 'relative' }}>
      <style>{`
        .animal-avatar-scroll { scrollbar-width: thin; scrollbar-color: #8a8560 #d8d4b0; }
        .animal-avatar-scroll::-webkit-scrollbar { width: 8px; }
        .animal-avatar-scroll::-webkit-scrollbar-track { background: #d8d4b0; border-radius: 4px; }
        .animal-avatar-scroll::-webkit-scrollbar-thumb { background: #8a8560; border-radius: 4px; }
      `}</style>
      <img src={bgScene} alt="" aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'cover' }} />

      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative', width: CANVAS_W * win, height: CANVAS_H * win, flexShrink: 0 }}>

          <div style={{ position: 'absolute', left: CARD.x * scale, top: CARD.y * scale, width: CARD.w * scale, height: CARD.h * scale, boxShadow: `${27 * scale}px ${18 * scale}px 0 rgba(0,0,0,0.8)` }}>
            <img src={windowChrome} alt="" style={{ width: '100%', height: '100%' }} />
          </div>

          <div style={{ position: 'absolute', left: (CARD.x + 36) * scale, top: (CARD.y + 63) * scale, width: 325 * scale }}>
            <div style={{ fontFamily: "'Passion One', sans-serif", fontWeight: 700, fontSize: 40 * scale, color: '#555555', lineHeight: 1.1 }}>FOCUS TIME</div>
            <div style={{ ...fira(16 * scale), marginTop: 6 * scale }}>Chooose an avatar:</div>
          </div>

          {/* Scrollable animal grid — real native scroll, matches the Figma scrollbar affordance.
              The container is widened by GUTTER on the right so the scrollbar sits further
              right, clear of the avatars, with an empty gap between the two. The inner
              content stays at GRID.w, so the avatars themselves don't move. */}
          <div className="animal-avatar-scroll" style={{
            position: 'absolute', left: GRID.x * scale, top: GRID.y * scale, width: (GRID.w + GRID_GUTTER) * scale, height: GRID.h * scale,
            overflowY: 'auto', overflowX: 'hidden',
          }}>
            <div style={{ position: 'relative', width: GRID.w * scale, height: contentH * scale }}>
              {CELLS.map(cell => (
                <button
                  key={cell.id}
                  onClick={() => handleSelect(cell.id)}
                  aria-label={`Choose animal avatar ${cell.id}`}
                  style={{
                    position: 'absolute', left: cell.x * scale, top: cell.y * scale, width: cell.w * scale, height: cell.h * scale,
                    border: 'none', padding: 0, cursor: 'pointer', background: 'transparent',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = ''; }}
                >
                  <img src={avatarSrc(cell.id)} alt="" style={{ width: '100%', height: '100%', pointerEvents: 'none' }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
