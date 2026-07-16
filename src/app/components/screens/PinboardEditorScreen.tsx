import { useState, useRef, useCallback, useEffect } from 'react';
import type { Pinboard, PinboardItem, PinboardItemType, Task } from '../../lib/types';
import { loadPinboards, savePinboards } from '../../lib/storage';
import { useAudio, playNavClick, playBack, playClose, playSmallClick } from '../../lib/audioEngine';
import { MuteButton } from '../../lib/MuteButton';
import toolUpload    from '../../../assets/pinboard/tool_upload.png';
import toolBullet    from '../../../assets/pinboard/tool_bullet.png';
import toolNote      from '../../../assets/pinboard/tool_note.png';
import toolChecklist from '../../../assets/pinboard/tool_checklist.png';
import toolSticker   from '../../../assets/pinboard/tool_sticker.png';
import btnDone       from '../../../assets/pinboard/btn_done.png';
import btnDownload   from '../../../assets/pinboard/btn_download.png';
import backArrow     from '../../../assets/pinboard/back_arrow.png';
import corkTexture   from '../../../assets/pinboard/cork_texture.jpg';
import infoIcon      from '../../../assets/pinboard/info_icon.png';
import notePaperImg  from '../../../assets/pinboard/note_paper.png';
import noteBulletImg from '../../../assets/pinboard/note_bullet.png';
import noteChecklistImg from '../../../assets/pinboard/note_checklist.png';
import photoPin       from '../../../assets/pinboard/photo_pin.png';



const STICKER_EMOJI = [
  '⭐','🌟','💫','🎯','🔥','💡','🌈','🎨','🌸','✨','🦋','🍀',
  '🏆','💎','🚀','🎵','🌻','🦄','🍭','🎀','💪','🌙','☀️','🌊',
  '🎮','📚','🍕','🎸','🌺','🦊','🐱','🐻',
];

// The real Figma sticker set, exported from the "all stickers" frame. The old
// src/assets/sticker (N).png files were duplicates of these and are no longer used.
const figmaStickerModules = import.meta.glob('../../../assets/pinboard/stickers/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const FIGMA_STICKER_IMAGES = Object.keys(figmaStickerModules).sort().map(k => figmaStickerModules[k]);

const STICKER_IMAGES = FIGMA_STICKER_IMAGES;

// Exact Figma labels for the Create Pinboard type buttons, keyed by PinboardType.
const PINBOARD_TYPE_LABELS: Record<string, string> = {
  'mixed': 'Mixed / Custom',
  'vision-board': 'Manifestation moodboard',
  'images-only': 'Only pics moodboard',
  'checklist-only': 'Notes and to dos',
  'notes-only': 'Notes and to dos',
};

function genId() { return Math.random().toString(36).slice(2); }

// Stable per-item pin variation (doesn't jump around on re-render): each photo's
// pin flips horizontally or not. Never vertically — an upside-down pin looks wrong.
function pinFlip(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h += id.charCodeAt(i);
  return h % 2 === 0 ? 1 : -1;
}

// Board item geometry — shared by the live editor, the snapshot renderer and the
// read-only preview, so all three draw identical cards. Cards are a fixed size; a
// long checklist scrolls inside its own card rather than growing the paper.
const NOTE_W = 230, NOTE_H = Math.round(NOTE_W / (720 / 702));
const BULLET_W = 250, BULLET_H = Math.round(BULLET_W / (720 / 790));
const CHECKLIST_W = 290, CHECKLIST_H = Math.round(CHECKLIST_W / (720 / 693));

const retro: React.CSSProperties = {
  fontFamily: "'Press Start 2P', monospace",
  letterSpacing: 1,
};

// ── Board item ────────────────────────────────────────────────────────────────
function BoardItem({ item, onMove, onEdit, onDelete, onTaskToggle, onTaskAdd, onTaskDelete }: {
  item: PinboardItem;
  onMove: (id: string, x: number, y: number) => void;
  onEdit: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onTaskToggle: (iid: string, tid: string) => void;
  onTaskAdd: (iid: string, text: string) => void;
  onTaskDelete: (iid: string, tid: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.content);
  const [newTask, setNewTask] = useState('');

  const startDrag = (e: React.MouseEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (editing) return;
    e.preventDefault(); e.stopPropagation();
    const board = ref.current!.closest('[data-board]') as HTMLElement;
    const br = board.getBoundingClientRect();
    const er = ref.current!.getBoundingClientRect();
    const ox = e.clientX - er.left;
    const oy = e.clientY - er.top;
    const onMM = (ev: MouseEvent) => {
      const x = ev.clientX - br.left - ox;
      const y = ev.clientY - br.top - oy;
      onMove(item.id, Math.max(0, x), Math.max(0, y));
    };
    const onMU = () => { window.removeEventListener('mousemove', onMM); window.removeEventListener('mouseup', onMU); };
    window.addEventListener('mousemove', onMM);
    window.addEventListener('mouseup', onMU);
  };

  const body = () => {
    switch (item.type) {
      case 'note': {
        const W = NOTE_W, H = NOTE_H;
        return (
        <div data-card={item.id} style={{ position: 'relative', width: W, height: H }}>
          <img data-fill="true" src={notePaperImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'fill', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', top: '31%', left: '12%', right: '9%', bottom: '11%', overflowY: 'auto', fontFamily: "'Fira Mono', monospace", fontSize: 12, color: '#333' }}>
            {editing
              ? <textarea autoFocus value={draft} onChange={e => setDraft(e.target.value)} style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', outline: 'none', fontFamily: "'Fira Mono',monospace", fontSize: 12, resize: 'none', padding: 0 }} />
              : <p style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all', overflowWrap: 'break-word' }}>{item.content || <i style={{ color: '#aaa' }}>Empty note…</i>}</p>}
          </div>
        </div>
      ); }
      case 'bullet': {
        const W = BULLET_W, H = BULLET_H;
        return (
        <div data-card={item.id} style={{ position: 'relative', width: W, height: H }}>
          <img data-fill="true" src={noteBulletImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'fill', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', top: '19%', left: '9%', right: '12%', bottom: '9%', overflowY: 'auto', fontFamily: "'Fira Mono',monospace", fontSize: 12, color: '#333' }}>
            {editing
              ? <textarea autoFocus value={draft} onChange={e => setDraft(e.target.value)} placeholder="• One per line" style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', outline: 'none', fontFamily: "'Fira Mono',monospace", fontSize: 12, resize: 'none', lineHeight: '22px', padding: 0 }} />
              : <div style={{ lineHeight: '22px' }}>
                  {(item.content || '').split('\n').filter(Boolean).map((l, i) => <div key={i} style={{ display: 'flex', gap: 5, minWidth: 0 }}><span style={{ color: '#e879f9', flexShrink: 0 }}>•</span><span style={{ minWidth: 0, wordBreak: 'break-word', overflowWrap: 'break-word' }}>{l}</span></div>)}
                  {!item.content && <i style={{ color: '#aaa', fontSize: 11 }}>Empty list…</i>}
                </div>}
          </div>
        </div>
      ); }
      case 'checklist': {
        const W = CHECKLIST_W, H = CHECKLIST_H;
        return (
        <div data-card={item.id} style={{ position: 'relative', width: W, height: H }}>
          <img data-fill="true" src={noteChecklistImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', objectFit: 'fill', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', top: '17%', left: '16%', display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>☑</span>
            <span style={{ ...retro, fontSize: 7, color: '#3d2e05' }}>CHECKLIST</span>
          </div>
          <div style={{ position: 'absolute', top: '28%', left: '16%', right: '16%', bottom: '20%', overflowY: 'auto', paddingLeft: 4 }}>
            {(item.tasks || []).map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, borderBottom: '1px solid #f0f0f0', paddingBottom: 4 }}>
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={() => { onTaskToggle(item.id, t.id); }}
                  style={{ accentColor: '#e879f9', cursor: 'pointer', width: 15, height: 15, flexShrink: 0 }}
                />
                <span style={{ flex: 1, textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? '#aaa' : '#333', fontSize: 11, fontFamily: "'Fira Mono',monospace", wordBreak: 'break-all', overflow: 'hidden' }}>{t.text}</span>
                <button onClick={() => onTaskDelete(item.id, t.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 14, padding: 0, lineHeight: 1, flexShrink: 0 }}>×</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
              <input value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && newTask.trim()) { onTaskAdd(item.id, newTask.trim()); setNewTask(''); } }} placeholder="Add task…" style={{ flex: 1, fontFamily: "'Fira Mono',monospace", fontSize: 10, border: '1px solid #ddd', padding: '4px 6px', outline: 'none', background: '#fafafa' }} />
              <button onClick={() => { if (newTask.trim()) { onTaskAdd(item.id, newTask.trim()); setNewTask(''); } }} style={{ ...retro, fontSize: 9, background: '#e879f9', color: '#fff', border: '1px solid #c060d0', padding: '4px 8px', cursor: 'pointer' }}>+</button>
            </div>
          </div>
        </div>
      ); }
case 'sticker': return (
  <div data-sticker="true" style={{ position: 'relative', width: item.size?.width || 54, height: item.size?.height || 54 }}>
<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: (item.size?.width || 54) * 0.65 }}>
  {item.content.startsWith('__img__')
    ? <img src={item.content.replace('__img__', '')} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
    : item.content}
</div>
          <div onMouseDown={e => {
            e.stopPropagation();
            const startX = e.clientX;
            const startSize = item.size?.width || 54;
            const onMM = (ev: MouseEvent) => {
              const newSize = Math.max(24, startSize + (ev.clientX - startX));
              window.dispatchEvent(new CustomEvent('resize-item', { detail: { id: item.id, width: newSize, height: newSize } }));
            };
            const onMU = () => { window.removeEventListener('mousemove', onMM); window.removeEventListener('mouseup', onMU); };
            window.addEventListener('mousemove', onMM);
            window.addEventListener('mouseup', onMU);
          }} style={{ position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, background: '#f5c400', cursor: 'nwse-resize', border: '2px solid #000', zIndex: 5 }} />
        </div>
      );
      case 'image': return item.content ? (
        <div style={{ position: 'relative', width: item.size?.width || 220, height: item.size?.height || 180 }}>
          <img src={item.content} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', border: '3px solid #fff', boxShadow: '2px 3px 8px rgba(0,0,0,0.25)' }} />
          {/* Pin comes after the photo in DOM order so canvas-export drawing order
              (which follows document order, not CSS z-index) also puts it on top. */}
          <img data-fill="true" src={photoPin} alt="" style={{ position: 'absolute', top: -22, left: '50%', width: 26, height: 'auto', maxWidth: 'none', maxHeight: 'none', transform: `translateX(-50%) scaleX(${pinFlip(item.id)})`, zIndex: 3, pointerEvents: 'none' }} />
          <div onMouseDown={e => {
            e.stopPropagation();
            const startX = e.clientX;
            const startY = e.clientY;
            const startW = item.size?.width  || 220;
            const startH = item.size?.height || 180;
            const ratio  = startW / startH;
            const onMM = (ev: MouseEvent) => {
              const newW = Math.max(80, startW + (ev.clientX - startX));
              const newH = Math.round(newW / ratio);
              window.dispatchEvent(new CustomEvent('resize-item', { detail: { id: item.id, width: newW, height: newH } }));
            };
            const onMU = () => { window.removeEventListener('mousemove', onMM); window.removeEventListener('mouseup', onMU); };
            window.addEventListener('mousemove', onMM);
            window.addEventListener('mouseup', onMU);
          }} style={{ position: 'absolute', bottom: 0, right: 0, width: 16, height: 16, background: '#e879f9', cursor: 'nwse-resize', border: '2px solid #000', zIndex: 5 }} />
        </div>
      ) : <div style={{ width: 120, height: 80, background: '#f5f0e8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: '#aaa' }}>No image</div>;
    }
  };

  return (
    <div ref={ref} onMouseDown={startDrag} style={{ position: 'absolute', left: item.position.x, top: item.position.y, cursor: editing ? 'text' : 'grab', zIndex: editing ? 100 : 1, userSelect: 'none' }}>
      {item.type !== 'sticker' && item.type !== 'image' && (
        <div style={{ width: 12, height: 12, background: '#e879f9', borderRadius: '50%', border: '2px solid #000', margin: '0 auto', marginBottom: -1, position: 'relative', zIndex: 2 }} />
      )}
      {item.type === 'image' && (
        <div style={{ width: 12, height: 12, background: '#60a5fa', borderRadius: '50%', border: '2px solid #000', margin: '0 auto', marginBottom: -1, position: 'relative', zIndex: 2 }} />
      )}
      <div style={{ position: 'relative' }}>
{(
  <div style={{ position: 'absolute', top: -22, right: 0, display: 'flex', gap: 2, background: '#fff', border: '1px solid #ccc', padding: '1px 4px', zIndex: 10 }}>
    {item.type !== 'image' && item.type !== 'checklist' && item.type !== 'sticker' && (
      <button onClick={() => { if (editing) { onEdit(item.id, draft); } setEditing(!editing); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11 }}>{editing ? '💾' : '✏️'}</button>
    )}
    <button onClick={() => onDelete(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: '#f87171' }}>🗑</button>
  </div>
)}
           

        {body()}
      </div>
    </div>
  );
}

// ── Picker popup ──────────────────────────────────────────────────────────────
function SubToolbar({ type, onSelect, onClose }: { type: 'sticker' | null; onSelect: (v: string) => void; onClose: () => void }) {
  if (!type) return null;
  const win: React.CSSProperties = { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#fff', border: '2px solid #000', zIndex: 400, boxShadow: '4px 4px 0 #000' };
  const bar: React.CSSProperties = { background: '#e879f9', borderBottom: '2px solid #000', padding: '5px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
  const xBtn: React.CSSProperties = { width: 14, height: 14, background: '#f87171', border: '1px solid #000', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10 };

  return (
    <div onClick={e => e.stopPropagation()} style={{ ...win, width: 480, border: '2px solid #001226', boxShadow: '4px 4px 0 #001226' }}>
      <div style={{ ...bar, background: '#ff48f6', borderBottom: '2px solid #001226' }}>
        <span style={{ ...retro, fontSize: 7, color: '#fff' }}>Add a sticker</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <div style={{ width: 14, height: 14, background: '#f5c400', border: '1px solid #001226' }} />
          <div style={{ ...xBtn, border: '1px solid #001226' }} onClick={onClose}>×</div>
        </div>
      </div>
      <div className="figma-scroll" style={{ height: 260, overflowY: 'auto', overflowX: 'hidden', padding: '10px 14px', display: 'flex', flexWrap: 'wrap', gap: 8, alignContent: 'flex-start', ['--scroll-thumb' as any]: '#ff48f6' }}>
{STICKER_EMOJI.map(s => (
  <button
    key={s}
    onClick={() => { onSelect(s); onClose(); }}
    style={{ background: 'none', border: '2px solid transparent', cursor: 'pointer', fontSize: 28, padding: 2, borderRadius: 4 }}
    onMouseEnter={e => e.currentTarget.style.borderColor = '#e879f9'}
    onMouseLeave={e => e.currentTarget.style.borderColor = 'transparent'}
  >
    {s}
  </button>
))}
{STICKER_IMAGES.map((src, i) => (
  <button key={`img-sticker-${i}`} onClick={() => { onSelect(`__img__${src}`); onClose(); }}
    style={{ background: 'none', border: '2px solid transparent', cursor: 'pointer', padding: 2, borderRadius: 4 }}
    onMouseEnter={e => e.currentTarget.style.borderColor = '#e879f9'}
    onMouseLeave={e => e.currentTarget.style.borderColor = 'transparent'}>
    <img src={src} alt={`sticker ${i}`} style={{ width: 36, height: 36, maxWidth: 'none', maxHeight: 'none', objectFit: 'contain' }} />
  </button>
))}
      </div>
      <div style={{ height: 14, background: '#d7dbe0', borderTop: '1px solid #001226' }} />
    </div>
  );
}

// ── Save overlay ──────────────────────────────────────────────────────────────
function SaveOverlay({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', border: '3px solid #000', boxShadow: '5px 5px 0 #000', minWidth: 400 }}>
        <div style={{ background: '#f5a623', borderBottom: '3px solid #000', padding: '6px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ ...retro, fontSize: 9 }}>System notification</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {['○','_'].map((s, i) => <div key={i} style={{ width: 16, height: 16, border: '2px solid #000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9 }}>{s}</div>)}
            <div onClick={onNo} style={{ width: 16, height: 16, border: '2px solid #000', background: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, cursor: 'pointer' }}>×</div>
          </div>
        </div>
        <div style={{ padding: '28px 32px 24px', textAlign: 'center' }}>
          <p style={{ ...retro, fontSize: 10, marginBottom: 24, lineHeight: 2 }}>Are you done with your pinboard?</p>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
            <button onClick={onYes} style={{ ...retro, fontSize: 10, background: '#e879f9', color: '#fff', border: '2px solid #000', padding: '10px 28px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>Yes</button>
            <button onClick={onNo}  style={{ ...retro, fontSize: 10, background: '#fff', color: '#000', border: '2px solid #000', padding: '10px 28px', cursor: 'pointer', boxShadow: '3px 3px 0 #000' }}>No</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Help panel — closes only with X (per brief: tutorials never minimize), real
//    Figma copy, open by default ──────────────────────────────────────────────
function HelpPanel({ title, children, height = 220, barColor = '#5b35d5', scrollClassName }: { title: string; children: React.ReactNode; height?: number; barColor?: string; scrollClassName?: string }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <div style={{ border: '2px solid #000', boxShadow: '3px 3px 0 #000', background: '#fff', width: 230 }}>
      <div style={{ background: barColor, borderBottom: '2px solid #000', padding: '5px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ ...retro, fontSize: 6, color: barColor === '#ffba0d' ? '#000' : '#fff' }}>{title}</span>
        <div onClick={() => setClosed(true)} style={{ width: 13, height: 13, background: '#f87171', border: '1px solid #000', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: '#000', lineHeight: 1 }}>✕</div>
      </div>
      <div className={`figma-scroll ${scrollClassName || ''}`} style={{ height, overflowY: 'auto', overflowX: 'hidden', padding: 8, fontFamily: "'Fira Mono',monospace", fontSize: 9, color: '#555', lineHeight: 1.6, ['--scroll-thumb' as any]: barColor }}>{children}</div>
    </div>
  );
}

// ── Canvas helpers ────────────────────────────────────────────────────────────
function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  if (!text) return;
  let line = '';
  let cy = y;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\n') { ctx.fillText(line, x, cy); line = ''; cy += lineH; continue; }
    const test = line + char;
    if (ctx.measureText(test).width > maxW) { ctx.fillText(line, x, cy); line = char; cy += lineH; }
    else { line = test; }
  }
  if (line) ctx.fillText(line, x, cy);
}

function measureLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): number {
  if (!text) return 1;
  let line = ''; let count = 1;
  for (let i = 0; i < text.length; i++) {
    const test = line + text[i];
    if (ctx.measureText(test).width > maxW) { line = text[i]; count++; }
    else { line = test; }
  }
  return count;
}

// ── Main editor ───────────────────────────────────────────────────────────────
interface Props {
  pinboard: Pinboard;
  onSave: (pb: Pinboard) => void;
  onBack: () => void;
  onDone: () => void;
}

export function PinboardEditorScreen({ pinboard: initial, onSave, onBack, onDone }: Props) {
  const [pinboard, setPinboard]       = useState<Pinboard>(initial);
  const [subToolbar, setSubToolbar]   = useState<'sticker' | null>(null);
  const [pendingType, setPendingType] = useState<PinboardItemType | null>(null);
  const [showSave, setShowSave]       = useState(false);
  const [fxMuted, setFxMuted]         = useState(false);
  const { play } = useAudio(fxMuted);

  const boardRef = useRef<HTMLDivElement>(null);
  const fileRef  = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const { id, width, height } = (e as CustomEvent).detail;
      setPinboard(prev => {
        const next = { ...prev, items: prev.items.map(it => it.id === id ? { ...it, size: { width, height } } : it), updatedAt: Date.now() };
        const all = loadPinboards();
        const idx = all.findIndex(p => p.id === next.id);
        if (idx >= 0) all[idx] = next; else all.push(next);
        savePinboards(all);
        return next;
      });
    };
    window.addEventListener('resize-item', handler);
    return () => window.removeEventListener('resize-item', handler);
  }, []);

  const persist = useCallback((updated: Pinboard) => {
    const all = loadPinboards();
    const idx = all.findIndex(p => p.id === updated.id);
    if (idx >= 0) all[idx] = updated; else all.push(updated);
    savePinboards(all);
    onSave(updated);
  }, [onSave]);

  const update = (updated: Pinboard) => {
    // Record the board's current size — item positions are absolute within it, so
    // read-only previews (the Timer) need it to reproduce the layout faithfully.
    const el = boardRef.current;
    const boardSize = el
      ? { width: el.clientWidth, height: el.clientHeight }
      : updated.boardSize;
    const ts = { ...updated, boardSize, updatedAt: Date.now() };
    setPinboard(ts);
    persist(ts);
  };

  const addItem = (type: PinboardItemType, extra?: string) => {
    const item: PinboardItem = {
      id: genId(), type,
      content: type === 'sticker' ? extra || '⭐' : type === 'image' ? extra || '' : '',
      tasks: type === 'checklist' ? [] : undefined,
      position: { x: 40 + Math.random() * 400, y: 20 + Math.random() * 150 },
      createdAt: Date.now(),
    };
    update({ ...pinboard, items: [...pinboard.items, item] });
  };

  const moveItem = (id: string, x: number, y: number) => {
    setPinboard(prev => {
      const next = { ...prev, items: prev.items.map(it => it.id === id ? { ...it, position: { x, y } } : it), updatedAt: Date.now() };
      const all = loadPinboards(); const idx = all.findIndex(p => p.id === next.id);
      if (idx >= 0) all[idx] = next; else all.push(next); savePinboards(all);
      return next;
    });
  };

  const editItem   = (id: string, c: string) => update({ ...pinboard, items: pinboard.items.map(it => it.id === id ? { ...it, content: c } : it) });
  const deleteItem = (id: string) => update({ ...pinboard, items: pinboard.items.filter(it => it.id !== id) });
  const toggleTask = (iid: string, tid: string) => update({ ...pinboard, items: pinboard.items.map(it => it.id !== iid ? it : { ...it, tasks: (it.tasks || []).map(t => t.id !== tid ? t : { ...t, completed: !t.completed, completedAt: !t.completed ? Date.now() : undefined }) }) });
  const addTask    = (iid: string, text: string) => { const task: Task = { id: genId(), text, completed: false, createdAt: Date.now() }; update({ ...pinboard, items: pinboard.items.map(it => it.id !== iid ? it : { ...it, tasks: [...(it.tasks || []), task] }) }); };
  const deleteTask = (iid: string, tid: string) => update({ ...pinboard, items: pinboard.items.map(it => it.id !== iid ? it : { ...it, tasks: (it.tasks || []).filter(t => t.id !== tid) }) });

  const hasChecklist = pinboard.items.some(i => i.type === 'checklist');

  // Which tools each pinboard type unlocks:
  //   Only pics            → images only
  //   Manifestation board  → images + stickers (a vision board is pictures you pin up)
  //   Notes and to dos     → every kind of note (note, bullet, checklist) — not just checklists
  //   Pinboard / Mixed     → everything
  const canAdd = (t: PinboardItemType) => {
    if (pinboard.type === 'images-only')    return t === 'image';
    if (pinboard.type === 'vision-board')   return t === 'image' || t === 'sticker';
    if (pinboard.type === 'checklist-only') return t === 'note' || t === 'bullet' || t === 'checklist';
    if (pinboard.type === 'notes-only')     return t === 'note' || t === 'bullet' || t === 'checklist';
    return true;
  };

  const handleToolClick = (type: PinboardItemType) => {
    if (!canAdd(type)) return;
    if (type === 'image') {
      fileRef.current?.click();
      return;
    }
    if (type === 'checklist') { if (!hasChecklist) addItem('checklist'); return; }
    if (type === 'sticker')   { setPendingType('sticker'); setSubToolbar('sticker'); return; }
    addItem(type);
  };

  const handleSubSelect = (value: string) => { if (pendingType) addItem(pendingType, value); setPendingType(null); };

  // ── Download: capture board as PNG ────────────────────────────────────────
  const handleDownload = (triggerFileDownload = true) => {
    if (!boardRef.current) return;
    const board = boardRef.current;
    const rect  = board.getBoundingClientRect();

    const W = rect.width;
    const H = rect.height;
    // Match the exported canvas's own aspect ratio to the live board's — otherwise
    // objectFit:contain previews elsewhere (e.g. Timer) letterbox unnecessarily.
    const TARGET_W = 3032;
    const TARGET_H = Math.round(TARGET_W * (H / W));

    const canvas   = document.createElement('canvas');
    canvas.width   = TARGET_W;
    canvas.height  = TARGET_H;
const scale    = Math.min(TARGET_W / W, TARGET_H / H);
const ctx      = canvas.getContext('2d')!;
ctx.scale(scale, scale);

    // Measure every board image NOW, synchronously. Drawing happens after the cork
    // texture loads, by which point "Done" may already have unmounted this screen —
    // detached nodes report zero-sized rects, which would silently drop every image.
    // Where each note/bullet/checklist card actually sits. The item wrapper also renders
    // a pin dot above the card, so the card is offset from item.position — anchoring text
    // to item.position instead of the real card rect pushed it above the paper.
    const cardRects = new Map<string, { x: number; y: number; w: number; h: number }>();
    (Array.from(board.querySelectorAll('[data-card]')) as HTMLElement[]).forEach(el => {
      const id = el.dataset.card!;
      const r = el.getBoundingClientRect();
      cardRects.set(id, { x: r.left - rect.left, y: r.top - rect.top, w: r.width, h: r.height });
    });

    const shots = (Array.from(board.querySelectorAll('img')) as HTMLImageElement[]).map(img => {
      const ir = img.getBoundingClientRect();
      const stickerBox = img.closest('[data-sticker]') as HTMLElement | null;
      const sr = stickerBox?.getBoundingClientRect();
      return {
        img,
        ir: { width: ir.width, height: ir.height },
        ix: ir.left - rect.left,
        iy: ir.top  - rect.top,
        isSticker: stickerBox !== null,
        isFill: img.dataset.fill === 'true',
        cr: sr ? { width: sr.width, height: sr.height, left: sr.left - rect.left, top: sr.top - rect.top } : undefined,
      };
    });

    // Called when everything is drawn — saves snapshot + optionally downloads
    const doDownload = (trigger: boolean) => {
      // The full-res canvas is far too heavy for localStorage once the cork texture
      // is baked in (photographic noise compresses badly), and several boards would
      // blow the ~5MB quota. Store a downscaled preview; download stays full-res.
      const PREVIEW_W = 1100;
      const preview = document.createElement('canvas');
      preview.width  = PREVIEW_W;
      preview.height = Math.round(PREVIEW_W * (canvas.height / canvas.width));
      preview.getContext('2d')!.drawImage(canvas, 0, 0, preview.width, preview.height);

      const key = `pinboard_snapshot_${pinboard.id}`;
      let stored = false;
      for (const quality of [0.82, 0.65, 0.5]) {
        try {
          localStorage.setItem(key, preview.toDataURL('image/jpeg', quality));
          stored = true;
          break;
        } catch { /* quota exceeded — retry smaller */ }
      }
      if (!stored) { try { localStorage.removeItem(key); } catch {} }

      if (trigger) {
        const link = document.createElement('a');
        link.download = `${pinboard.name.replace(/\s+/g, '_')}_pinboard.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
    };

    // Draws the text overlays for note/bullet/checklist — must run AFTER their
    // real paper-background images are drawn, so text sits on top, not under.
    const drawTextOverlays = () => {
      pinboard.items.forEach(item => {
        // Anchor to where the card really is (see cardRects above), not item.position.
        const card = cardRects.get(item.id);
        const x = card ? card.x : item.position.x;
        const y = card ? card.y : item.position.y;

        // Insets below mirror the editor's percentage padding exactly, so text sits
        // inside the paper the same way it does live.
        if (item.type === 'note') {
          const w = card?.w ?? NOTE_W, h = card?.h ?? NOTE_H;
          const padTop = h * 0.31, padLeft = w * 0.12, padRight = w * 0.09;
          ctx.fillStyle = '#333';
          ctx.font = '12px "Fira Mono", monospace';
          ctx.textBaseline = 'top';
          wrapText(ctx, item.content || '', x + padLeft, y + padTop, w - padLeft - padRight, 15);
        }

        if (item.type === 'bullet') {
          const w = card?.w ?? BULLET_W, h = card?.h ?? BULLET_H;
          const padTop = h * 0.19, padLeft = w * 0.09, padRight = w * 0.12;
          const bulletMaxW = w - padLeft - padRight - 12;
          const lines = (item.content || '').split('\n').filter(Boolean);
          let currentY = y + padTop;
          ctx.font = '12px "Fira Mono", monospace';
          ctx.textBaseline = 'top';
          lines.forEach(line => {
            ctx.fillStyle = '#e879f9';
            ctx.fillText('•', x + padLeft, currentY);
            ctx.fillStyle = '#333';
            const lineCount = measureLines(ctx, line, bulletMaxW);
            wrapText(ctx, line, x + padLeft + 12, currentY, bulletMaxW, 22);
            currentY += 22 * lineCount;
          });
        }

        if (item.type === 'checklist') {
          const tasks = item.tasks || [];
          const w = card?.w ?? CHECKLIST_W, h = card?.h ?? CHECKLIST_H;
          const padLeft = w * 0.16, padRight = w * 0.16;
          ctx.textBaseline = 'top';
          ctx.fillStyle = '#3d2e05';
          ctx.font = 'bold 7px "Press Start 2P", monospace';
          ctx.fillText('☑ CHECKLIST', x + padLeft, y + h * 0.17);
          const contentTop = y + h * 0.28;
          const rowH = 22;
          tasks.forEach((t, i) => {
            const ty = contentTop + i * rowH;
            ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2;
            ctx.strokeRect(x + padLeft, ty, 13, 13);
            if (t.completed) { ctx.fillStyle = '#e879f9'; ctx.fillRect(x + padLeft + 3, ty + 3, 7, 7); }
            ctx.fillStyle = t.completed ? '#aaa' : '#333';
            ctx.font = t.completed ? 'italic 11px "Fira Mono", monospace' : '11px "Fira Mono", monospace';
            wrapText(ctx, t.text, x + padLeft + 20, ty + 1, w - padLeft - padRight - 24, 13);
          });
        }
        ctx.textBaseline = 'alphabetic';

        if (item.type === 'sticker' && !item.content.startsWith('__img__')) {
          const size = item.size?.width || 54;
          ctx.font = `${size * 0.65}px serif`;
          ctx.fillText(item.content, x + 4, y + size * 0.8);
        }
      });
      doDownload(triggerFileDownload);
    };

    const drawEverything = (bgLoaded: boolean, bgImg?: HTMLImageElement) => {
      // 1. Background — bake in whatever the live board shows, so previews of this
      //    snapshot (e.g. the Timer) don't have to paint a second background under
      //    it. "Render without pinboard texture" swaps the cork for a flat colour.
      if (bgLoaded && bgImg) {
        // cover-fit the texture, same as CSS background-size: cover
        const bgRatio  = bgImg.naturalWidth / bgImg.naturalHeight;
        const boxRatio = W / H;
        let sw = bgImg.naturalWidth, sh = bgImg.naturalHeight, sx = 0, sy = 0;
        if (bgRatio > boxRatio) { sw = bgImg.naturalHeight * boxRatio; sx = (bgImg.naturalWidth - sw) / 2; }
        else                    { sh = bgImg.naturalWidth / boxRatio;  sy = (bgImg.naturalHeight - sh) / 2; }
        ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#c8a068';
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Real DOM images — paper backgrounds, pins, photos, stickers (async).
      //    Text overlays are drawn afterwards, on top, once these resolve.
      let pending = shots.length;
      if (!pending) { drawTextOverlays(); return; }
      shots.forEach(shot => {
        const { img, ir, ix, iy, isSticker, isFill, cr } = shot;
        const draw = (src: HTMLImageElement) => {
          try {
            const naturalW = src.naturalWidth  || ir.width;
            const naturalH = src.naturalHeight || ir.height;
            if (isSticker && cr) {
              const cw = cr.width, ch = cr.height;
              const cx = cr.left, cy = cr.top;
              const scale = Math.min(cw / naturalW, ch / naturalH);
              const dw = naturalW * scale, dh = naturalH * scale;
              const dx = cx + (cw - dw) / 2, dy = cy + (ch - dh) / 2;
              ctx.drawImage(src, 0, 0, naturalW, naturalH, dx, dy, dw, dh);
            } else if (isFill) {
              // Paper backgrounds / pins: same objectFit:fill stretch used live — no cropping.
              ctx.drawImage(src, 0, 0, naturalW, naturalH, ix, iy, ir.width, ir.height);
            } else {
              // Real user photos: objectFit:cover semantics — crop to fill the box.
              const ratio    = naturalW / naturalH;
              const boxRatio = ir.width / ir.height;
              let sx = 0, sy = 0, sw = naturalW, sh = naturalH;
              if (ratio > boxRatio) { sw = naturalH * boxRatio; sx = (naturalW - sw) / 2; }
              else                  { sh = naturalW / boxRatio; sy = (naturalH - sh) / 2; }
              ctx.drawImage(src, sx, sy, sw, sh, ix, iy, ir.width, ir.height);
            }
          } catch {}
          if (--pending === 0) drawTextOverlays();
        };
        if (img.complete && img.naturalWidth > 0) { draw(img); }
        else {
          const tmp = new Image(); tmp.crossOrigin = 'anonymous';
          tmp.onload  = () => draw(tmp);
          tmp.onerror = () => { if (--pending === 0) drawTextOverlays(); };
          tmp.src = img.src;
        }
      });
    };

    if (pinboard.renderWithoutTexture) {
      drawEverything(false);
    } else {
      const bg = new Image();
      bg.onload  = () => drawEverything(true, bg);
      bg.onerror = () => drawEverything(false);
      bg.src = corkTexture;
    }
  };

  const iconBtn = (disabled: boolean): React.CSSProperties => ({
    background: disabled ? '#eee' : '#fff',
    border: '2px solid #000',
    width: 58, height: 58,
    cursor: disabled ? 'not-allowed' : 'pointer',
    boxShadow: disabled ? 'none' : '2px 2px 0 #000',
    opacity: disabled ? 0.5 : 1,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  });

  return (
    <div style={{ width: '100vw', minHeight: '100vh', background: '#c8a87a', display: 'flex', flexDirection: 'column', overflowX: 'hidden', overflowY: 'auto' }}>
      <style>{`
        @media (max-width: 1440px) { .pinboard-name-label { display: none; } }
        .figma-scroll { scrollbar-width: thin; scrollbar-color: var(--scroll-thumb, #5b35d5) #e5e0d5; }
        .figma-scroll::-webkit-scrollbar { width: 10px; height: 0; }
        .figma-scroll::-webkit-scrollbar-track { background: #e5e0d5; }
        .figma-scroll::-webkit-scrollbar-thumb { background: var(--scroll-thumb, #5b35d5); border: 1px solid #001226; }
        @media (max-width: 1440px) { .create-help-scroll { height: 150px !important; } }
      `}</style>

      {/* ── Top bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', background: 'rgba(200,168,122,0.95)', borderBottom: '2px solid rgba(0,0,0,0.15)', flexShrink: 0, flexWrap: 'wrap' }}>
        <button onClick={() => { play(playBack); onBack(); }} aria-label="Back" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: 30, height: 27 }}>
          <img src={backArrow} alt="" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <span className="pinboard-name-label" style={{ ...retro, fontSize: 9, color: '#000' }}>Pinboard: {pinboard.name}</span>
        <span style={{ fontFamily: "'Fira Mono',monospace", fontSize: 9, color: '#333', marginLeft: 8 }}>
          Pinboard type: {PINBOARD_TYPE_LABELS[pinboard.type]}
        </span>
        <span style={{ fontFamily: "'Fira Mono',monospace", fontSize: 9, color: '#7c4a00', background: '#fff3cd', border: '1px solid #f5c400', padding: '4px 8px', lineHeight: 1.5, marginLeft: 12, whiteSpace: 'nowrap' }}>
          ⚠ If the page crashes, try another browser. Firefox and Brave may cause issues due to its restrictions.
        </span>
        <div style={{ flex: 1 }} />
        <button onClick={() => { play(playSmallClick); handleDownload(); }} aria-label="Download" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: 121, height: 40 }}>
          <img src={btnDownload} alt="Download" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <button onClick={() => { play(playSmallClick); setShowSave(true); }} aria-label="Done" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: 102, height: 40 }}>
          <img src={btnDone} alt="Done" style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none' }} />
        </button>
        <MuteButton muted={fxMuted} onToggle={() => setFxMuted(m => !m)} />
      </div>

      {/* ── Main area ── */}
      <div style={{ display: 'flex', flex: 1, gap: 0, minHeight: 0 }}>

        {/* ── Left toolbar — real Figma icons, 2-column grid ── */}
        <div style={{ width: 150, flexShrink: 0, padding: '16px 10px', display: 'flex', flexDirection: 'column', gap: 8, background: 'rgba(200,168,122,0.6)', borderRight: '2px solid rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button onClick={() => { play(playSmallClick); handleToolClick('image'); }} title="Image" style={iconBtn(false)}>
              <img src={toolUpload} alt="Image" style={{ width: 23, height: 23, maxWidth: 'none', maxHeight: 'none' }} />
            </button>
            <button onClick={() => { play(playSmallClick); handleToolClick('checklist'); }} title="Checklist" style={iconBtn(hasChecklist && !canAdd('checklist'))}>
              <img src={toolChecklist} alt="Checklist" style={{ width: 22, height: 22, maxWidth: 'none', maxHeight: 'none' }} />
            </button>
            <button onClick={() => { play(playSmallClick); handleToolClick('bullet'); }} title="Bullet list" style={iconBtn(false)}>
              <img src={toolBullet} alt="Bullet" style={{ width: 22, height: 22, maxWidth: 'none', maxHeight: 'none' }} />
            </button>
            <button onClick={() => { play(playSmallClick); handleToolClick('note'); }} title="Note" style={iconBtn(false)}>
              <img src={toolNote} alt="Note" style={{ width: 24, height: 24, maxWidth: 'none', maxHeight: 'none' }} />
            </button>
            <button onClick={() => { play(playSmallClick); handleToolClick('sticker'); }} title="Sticker" style={iconBtn(false)}>
              <img src={toolSticker} alt="Sticker" style={{ width: 21, height: 21, maxWidth: 'none', maxHeight: 'none' }} />
            </button>
          </div>

          <div style={{ marginTop: 12, borderTop: '1px solid rgba(0,0,0,0.15)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ fontFamily: "'Fira Mono',monospace", fontSize: 8, color: '#444', lineHeight: 1.5, margin: 0 }}>
              {hasChecklist ? '✓ Checklist added' : '☑ One checklist per board'}
            </p>
            <p style={{ fontFamily: "'Fira Mono',monospace", fontSize: 7, color: '#444', lineHeight: 1.6, margin: '8px 0 0 0' }}>
              Checklist in Timer are milestones you use to track when you finish a task. So try to keep the checklist realistic and do not add too much. Only one checklist per pinboard is allowed.
            </p>
            <p style={{ fontFamily: "'Fira Mono',monospace", fontSize: 7, color: '#444', lineHeight: 1.6, margin: '6px 0 0 0' }}>
              You can also track your mood after finishing a task to stay motivated.
            </p>
            {/* Image recommendation */}
            <p style={{ fontFamily: "'Fira Mono',monospace", fontSize: 7, color: '#7c4a00', lineHeight: 1.5, margin: '6px 0 0 0', display: 'flex', alignItems: 'flex-start', gap: 4, background: '#fff3cd', border: '1px solid #f5c400', padding: '5px 6px' }}>
              <span style={{ fontSize: 10, flexShrink: 0 }}>🖼</span>
              Use small or lightweight images. Large images may slow down or break the app.
            </p>
            {/* Render-without-texture toggle — controls how this pinboard's preview looks in the Timer */}
            <div onClick={() => update({ ...pinboard, renderWithoutTexture: !pinboard.renderWithoutTexture })}
              style={{ display: 'flex', alignItems: 'flex-start', gap: 6, cursor: 'pointer', marginTop: 8 }}>
              <div style={{ width: 13, height: 13, border: '2px solid #000', background: pinboard.renderWithoutTexture ? '#e879f9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                {pinboard.renderWithoutTexture && <span style={{ color: '#fff', fontSize: 10, fontWeight: 700 }}>✓</span>}
              </div>
              <span style={{ fontFamily: "'Fira Mono',monospace", fontSize: 7, color: '#444', lineHeight: 1.4 }}>Render without pinboard texture</span>
            </div>
          </div>
        </div>

        {/* ── Board + right panels ── */}
        <div style={{ flex: 1, display: 'flex', gap: 12, padding: '16px 12px', alignItems: 'flex-start' }}>

          {/* Cork board */}
          <div
            ref={boardRef}
            data-board="true"
            style={{
              flex: 1,
              height: 'calc(100vh - 120px)',
              position: 'relative',
              background: '#c8a068',
              backgroundImage: `url(${corkTexture})`,
              backgroundSize: 'cover',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center',
              border: '10px solid #dfa66b',
              borderLeftWidth: 14, borderRightWidth: 14,
              boxShadow: '4px 4px 12px rgba(0,0,0,0.25)',
              overflowY: 'auto',
              overflowX: 'auto',
            }}
          >
            {pinboard.items.map(item => (
              <BoardItem
                key={item.id} item={item}
                onMove={moveItem} onEdit={editItem} onDelete={deleteItem}
                onTaskToggle={toggleTask} onTaskAdd={addTask} onTaskDelete={deleteTask}
              />
            ))}
          </div>

          {/* ── Right help panels — exact Figma copy, top-right ── */}
          <div style={{ width: 230, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontFamily: "'Fira Mono',monospace", fontSize: 9, color: '#333' }}>
              <img src={infoIcon} alt="" style={{ width: 16, height: 16, maxWidth: 'none', maxHeight: 'none', flexShrink: 0, marginTop: 1 }} />
              If you download it you can use it as as wallpaper for your computer to stay motivated and focused :)
            </div>

            <HelpPanel title="ADHDer? No problem!" height={230} barColor="#ffba0d">
              <p style={{ margin: '0 0 8px' }}>Follow this recommendations to make an effective pinboard:</p>
              <p style={{ margin: '0 0 4px', fontWeight: 700 }}>1. Time Blocking with "Contexts" (Not just tasks)</p>
              <p style={{ margin: '0 0 8px' }}>ADHD often comes with "time blindness." Instead of a overwhelming to-do list, use Time Blocking on a physical calendar or a desktop app (like Google Calendar). The Technique: Don't write "Work on project." Write "Open the design file at 10:00." Why it works: It reduces friction. The goal isn't to finish the task; it's just to open the software. Once the program is open, entering a state of hyperfocus becomes much easier.</p>
              <p style={{ margin: '0 0 4px', fontWeight: 700 }}>2. The "Analog Kanban" Method</p>
              <p style={{ margin: '0 0 8px' }}>If your phone is a distraction, take your project management offline. Board: Use a wall with sticky notes divided into three columns: To Do / Doing / Done. The Golden Rule: Only one note is allowed in the "Doing" column. Why it works: The visual and physical stimulation of moving a piece of paper from one column to another releases dopamine in a way that a digital click simply cannot.</p>
              <p style={{ margin: '0 0 4px', fontWeight: 700 }}>3. Minimalist Desktop-First Management</p>
              <p style={{ margin: '0 0 6px' }}>Some other tools that may help you.</p>
              <p style={{ margin: '0 0 6px' }}><b>Obsidian</b> (with the Kanban plugin): You can build your own management system locally on your machine, free from notifications and external servers.</p>
              <p style={{ margin: 0 }}><b>TickTick</b> (Desktop Version): It has a built-in "Focus Mode" timer that can lock parts of your screen, but the key is to use it exclusively from your PC.</p>
            </HelpPanel>
            <HelpPanel title="How to create your pinboard?" height={260} scrollClassName="create-help-scroll">
              <div style={{ fontFamily: "'Passion One', sans-serif", fontWeight: 700, fontSize: 17, color: '#333', marginBottom: 10, lineHeight: 1.15 }}>How to create your pinboard?</div>
              {[
                { icon: toolNote,      text: 'Add notes and text.' },
                { icon: toolBullet,    text: 'Add bullet lists, numeric lists, etc.' },
                { icon: toolChecklist, text: 'Add checklists / to dos.' },
                { icon: toolSticker,   text: 'Add stickers, things that you love or motivates you or things that gives you dopamine.' },
                { icon: toolUpload,    text: 'Upload an image to your moodboard / pinboard.' },
              ].map((row, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                  <img src={row.icon} alt="" style={{ width: 20, height: 20, maxWidth: 'none', maxHeight: 'none', flexShrink: 0, marginTop: 1 }} />
                  <span>{row.text}</span>
                </div>
              ))}
            </HelpPanel>
          </div>
        </div>
      </div>

      {/* Overlays */}
      <SubToolbar type={subToolbar} onSelect={v => { play(playSmallClick); handleSubSelect(v); }} onClose={() => { play(playClose); setSubToolbar(null); }} />
      {showSave && <SaveOverlay onYes={() => { play(playSmallClick); setShowSave(false); handleDownload(false); onDone(); }} onNo={() => { play(playClose); setShowSave(false); }} />}

      {/* Hidden file input */}
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => {
          const f = e.target.files?.[0]; if (!f) return;
          const r = new FileReader();
          r.onload = ev => addItem('image', ev.target?.result as string);
          r.readAsDataURL(f); e.target.value = '';
        }}
      />
    </div>
  );
}