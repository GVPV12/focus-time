import type { Pinboard, PinboardItem } from '../lib/types';
import notePaperImg     from '../../assets/pinboard/note_paper.png';
import noteBulletImg    from '../../assets/pinboard/note_bullet.png';
import noteChecklistImg from '../../assets/pinboard/note_checklist.png';
import photoPin         from '../../assets/pinboard/photo_pin.png';
import corkTexture      from '../../assets/pinboard/cork_texture.jpg';

// Card geometry — must stay in sync with PinboardEditorScreen so a board looks the
// same wherever it's shown. Cards are a fixed size; long content scrolls inside.
const NOTE_W = 230, NOTE_H = Math.round(NOTE_W / (720 / 702));
const BULLET_W = 250, BULLET_H = Math.round(BULLET_W / (720 / 790));
const CHECKLIST_W = 290, CHECKLIST_H = Math.round(CHECKLIST_W / (720 / 693));

const retro: React.CSSProperties = { fontFamily: "'Press Start 2P', monospace", letterSpacing: 1 };

// Horizontal-only flip, matching the editor.
function pinFlip(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h += id.charCodeAt(i);
  return h % 2 === 0 ? 1 : -1;
}

const paperImg: React.CSSProperties = {
  position: 'absolute', inset: 0, width: '100%', height: '100%',
  maxWidth: 'none', maxHeight: 'none', objectFit: 'fill', pointerEvents: 'none',
};

function PreviewItem({ item }: { item: PinboardItem }) {
  switch (item.type) {
    case 'note':
      return (
        <div style={{ position: 'relative', width: NOTE_W, height: NOTE_H }}>
          <img src={notePaperImg} alt="" style={paperImg} />
          <div className="pb-scroll" style={{ position: 'absolute', top: '31%', left: '12%', right: '9%', bottom: '11%', overflowY: 'auto', fontFamily: "'Fira Mono', monospace", fontSize: 15, color: '#333' }}>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'break-word' }}>{item.content}</p>
          </div>
        </div>
      );

    case 'bullet':
      return (
        <div style={{ position: 'relative', width: BULLET_W, height: BULLET_H }}>
          <img src={noteBulletImg} alt="" style={paperImg} />
          <div className="pb-scroll" style={{ position: 'absolute', top: '19%', left: '9%', right: '12%', bottom: '9%', overflowY: 'auto', fontFamily: "'Fira Mono',monospace", fontSize: 15, color: '#333', lineHeight: '26px' }}>
            {(item.content || '').split('\n').filter(Boolean).map((l, i) => (
              <div key={i} style={{ display: 'flex', gap: 5, minWidth: 0 }}>
                <span style={{ color: '#e879f9', flexShrink: 0 }}>•</span>
                <span style={{ minWidth: 0, wordBreak: 'break-word', overflowWrap: 'break-word' }}>{l}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'checklist':
      return (
        <div style={{ position: 'relative', width: CHECKLIST_W, height: CHECKLIST_H }}>
          <img src={noteChecklistImg} alt="" style={paperImg} />
          <div style={{ position: 'absolute', top: '17%', left: '16%', display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: 18, lineHeight: 1 }}>☑</span>
            <span style={{ ...retro, fontSize: 9, color: '#3d2e05' }}>CHECKLIST</span>
          </div>
          {/* A long checklist scrolls inside its own card instead of growing the paper. */}
          <div className="pb-scroll" style={{ position: 'absolute', top: '28%', left: '16%', right: '16%', bottom: '12%', overflowY: 'auto', paddingLeft: 4 }}>
            {(item.tasks || []).map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 7, borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: 5 }}>
                <div style={{ width: 15, height: 15, border: '2px solid #e879f9', background: t.completed ? '#e879f9' : 'transparent', flexShrink: 0 }} />
                <span style={{ flex: 1, textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? '#aaa' : '#333', fontSize: 14, fontFamily: "'Fira Mono',monospace", wordBreak: 'break-word' }}>{t.text}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'sticker': {
      const size = item.size?.width || 54;
      return (
        <div style={{ width: size, height: item.size?.height || 54, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.65 }}>
          {item.content.startsWith('__img__')
            ? <img src={item.content.replace('__img__', '')} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
            : item.content}
        </div>
      );
    }

    case 'image':
      return item.content ? (
        <div style={{ position: 'relative', width: item.size?.width || 220, height: item.size?.height || 180 }}>
          <img src={item.content} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', border: '3px solid #fff', boxShadow: '2px 3px 8px rgba(0,0,0,0.25)' }} />
          <img src={photoPin} alt="" style={{ position: 'absolute', top: -22, left: '50%', width: 26, height: 'auto', maxWidth: 'none', maxHeight: 'none', transform: `translateX(-50%) scaleX(${pinFlip(item.id)})`, pointerEvents: 'none' }} />
        </div>
      ) : null;

    default:
      return null;
  }
}

/**
 * Read-only render of a pinboard, scaled to fit `width` x `height`.
 *
 * Shown live rather than as a flat snapshot so cards keep working scrollbars — a
 * long checklist can be scrolled right in the Timer.
 */
export function PinboardPreview({ pinboard, width, height }: { pinboard: Pinboard; width: number; height: number }) {
  const board = pinboard.boardSize ?? { width: 1180, height: 700 };
  // Cover-fit so the board fills the frame with no letterboxing.
  // CONTAIN, not cover: cover was cropping the right-hand side of the board off.
  // The whole board must be visible, and scaling both axes by the same factor keeps
  // it undistorted. Any leftover space is centred and shows the board's background.
  const scale = Math.min(width / board.width, height / board.height);
  const offsetX = (width  - board.width  * scale) / 2;
  const offsetY = (height - board.height * scale) / 2;

  const background = pinboard.renderWithoutTexture
    ? { background: '#c8a068' }
    : { backgroundImage: `url(${corkTexture})`, backgroundSize: 'cover', backgroundPosition: 'center' };

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', ...background }}>
      <div style={{
        position: 'absolute', top: offsetY, left: offsetX,
        width: board.width, height: board.height,
        transform: `scale(${scale})`, transformOrigin: 'top left',
      }}>
        {pinboard.items.map(item => (
          <div key={item.id} style={{ position: 'absolute', left: item.position.x, top: item.position.y }}>
            <PreviewItem item={item} />
          </div>
        ))}
      </div>
    </div>
  );
}
