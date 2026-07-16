/**
 * Screenshot helpers.
 *
 * Everything on screen (receipts, boards, notes) is real DOM, so a screenshot should be
 * a faithful render of a node — and "faithful" is the whole point here: the design leans
 * on offset box-shadows, `clip-path` (the mood battery), `mix-blend-mode` (the hourglass)
 * and rotations.
 *
 * html2canvas re-implements CSS from scratch and supports none of those: it exported a
 * full battery, a white box behind the hourglass and no shadows anywhere. html-to-image
 * instead wraps the node in an SVG <foreignObject> and lets the browser itself rasterise
 * it, so what you get is exactly what was on screen.
 *
 * Mark any clipped scroll container inside the capture with `data-capture-expand` and it
 * is unrolled to full height in the clone, so "download all my records" yields one tall
 * image instead of just the visible slice.
 */
import { toCanvas } from 'html-to-image';

interface CaptureOptions {
  /** Solid colour painted under the node. Use the screen's own background — never leave
   *  it transparent, or the PNG goes black wherever nothing was drawn. */
  background: string;
  /** Device-pixel multiplier. 2 keeps the pixel art crisp without huge files. */
  scale?: number;
}

/**
 * A detached, off-screen copy of the node, laid out exactly like the original but with
 * every scrollable panel unrolled to its full height. Capturing the copy means the live
 * screen never flickers, and "download all my records" yields one tall image instead of
 * the slice you happen to be scrolled to.
 *
 * (html-to-image has no `onclone` hook, so the clone has to be made here.)
 */
function offscreenClone(el: HTMLElement, background: string): { node: HTMLElement; dispose: () => void } {
  const holder = document.createElement('div');
  holder.style.cssText = `position:fixed; top:0; left:-100000px; width:${el.offsetWidth}px; pointer-events:none; z-index:-1;`;

  const node = el.cloneNode(true) as HTMLElement;
  // `mix-blend-mode` (the hourglass's multiply shadow) blends against whatever is behind
  // it. Inside the exported SVG that backdrop is transparent unless we paint it, and the
  // shadow then comes out as a white box — so give the clone the screen's own background.
  node.style.backgroundColor = background;

  // The music player hides a cross-origin YouTube iframe; it draws nothing and would only
  // risk tainting the canvas.
  node.querySelectorAll('iframe').forEach(f => f.remove());

  node.querySelectorAll<HTMLElement>('[data-capture-expand]').forEach(panel => {
    panel.style.overflow = 'visible';
    panel.style.height = 'auto';
    panel.style.maxHeight = 'none';
    // The ancestors still clip, so open those up too — otherwise everything past the fold
    // is cropped away again.
    for (let p = panel.parentElement; p && p !== node.parentElement; p = p.parentElement) {
      p.style.overflow = 'visible';
      p.style.maxHeight = 'none';
      p.style.height = 'auto';
    }
  });

  holder.appendChild(node);
  document.body.appendChild(holder);
  return { node, dispose: () => holder.remove() };
}

/** The app's webfonts, inlined once so every capture renders in the right typefaces.
 *  html-to-image can't read Google's stylesheet itself (cross-origin: `cssRules` throws),
 *  so fetch the CSS, swap each font URL for a data: URI and hand it the finished string. */
let fontCssPromise: Promise<string> | null = null;

function embedFontCss(): Promise<string> {
  if (!fontCssPromise) {
    fontCssPromise = (async () => {
      const sheets = [...document.styleSheets]
        .map(s => s.href)
        .filter((h): h is string => !!h && h.includes('fonts.googleapis.com'));
      const parts = await Promise.all(sheets.map(async href => {
        try {
          const css = await (await fetch(href)).text();
          const urls = [...css.matchAll(/url\((https:\/\/[^)]+)\)/g)].map(m => m[1]);
          const inlined = await Promise.all(urls.map(async u => {
            const blob = await (await fetch(u)).blob();
            return new Promise<[string, string]>(res => {
              const r = new FileReader();
              r.onloadend = () => res([u, r.result as string]);
              r.readAsDataURL(blob);
            });
          }));
          return inlined.reduce((acc, [u, data]) => acc.replaceAll(u, data), css);
        } catch {
          return '';   // offline, or the font host said no — text still renders, just fallback
        }
      }));
      return parts.join('\n');
    })();
  }
  return fontCssPromise;
}

export async function captureNode(el: HTMLElement, opts: CaptureOptions): Promise<HTMLCanvasElement> {
  const fontEmbedCSS = await embedFontCss();
  const { node, dispose } = offscreenClone(el, opts.background);

  try {
    return await toCanvas(node, {
      backgroundColor: opts.background,
      pixelRatio: opts.scale ?? 2,
      width: node.offsetWidth,
      height: node.scrollHeight,   // measured after the panels were unrolled
      cacheBust: false,
      fontEmbedCSS,
      style: { overflow: 'visible' },
    });
  } finally {
    dispose();
  }
}

/** Capture `el` and hand the user a .png download. */
export async function downloadNode(el: HTMLElement, filename: string, opts: CaptureOptions): Promise<void> {
  const canvas = await captureNode(el, opts);
  const link = document.createElement('a');
  link.download = `${filename}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/** Capture `el` as a PNG blob — for sharing (Web Share / clipboard / email attachment). */
export async function captureBlob(el: HTMLElement, opts: CaptureOptions): Promise<Blob | null> {
  const canvas = await captureNode(el, opts);
  return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}

/**
 * Share a capture of `el`. Uses the native share sheet when the browser can share files
 * (mobile, Edge/Safari); otherwise copies the image to the clipboard so it can be pasted
 * straight into the social app. Returns what actually happened so the UI can say so.
 */
export async function shareNodeImage(
  el: HTMLElement,
  filename: string,
  opts: CaptureOptions & { text?: string },
): Promise<'shared' | 'copied' | 'downloaded'> {
  const blob = await captureBlob(el, opts);
  if (!blob) return 'downloaded';

  const file = new File([blob], `${filename}.png`, { type: 'image/png' });

  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: opts.text });
      return 'shared';
    } catch {
      /* user dismissed the sheet, or the browser refused — fall through */
    }
  }

  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  } catch {
    const link = document.createElement('a');
    link.download = `${filename}.png`;
    link.href = URL.createObjectURL(blob);
    link.click();
    URL.revokeObjectURL(link.href);
    return 'downloaded';
  }
}
