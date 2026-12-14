/* The Feedback dialog's screenshot: the part of the page the learner can see, drawn from the DOM
   in the page itself (modern-screenshot), so there is no screen-sharing prompt. The library is
   fetched on the first capture, not with every page. */

/** Widest image kept, in pixels: enough to read a board and a coach's note. */
const MAX_WIDTH = 1280;
/** What an encoding aims for; the server's cap (SCREENSHOT_MAX_BYTES) is far above it. */
const TARGET_BYTES = 300 * 1024;
const QUALITIES = [0.8, 0.65, 0.5, 0.35];
const MIN_WIDTH = 360;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** WebP where the browser can write it (Safari can't, and hands back a PNG), else JPEG; lower
    quality, then a smaller image, until it fits the target. */
async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  let type = 'image/webp';
  let blob: Blob | null = null;
  for (;;) {
    for (const quality of QUALITIES) {
      blob = await toBlob(canvas, type, quality);
      if (blob && blob.type !== type) {
        type = 'image/jpeg';
        blob = await toBlob(canvas, type, quality);
      }
      if (blob && blob.size <= TARGET_BYTES) return blob;
    }
    if (canvas.width / 2 < MIN_WIDTH) break;
    const half = document.createElement('canvas');
    half.width = Math.round(canvas.width / 2);
    half.height = Math.round(canvas.height / 2);
    half.getContext('2d')!.drawImage(canvas, 0, 0, half.width, half.height);
    canvas = half;
  }
  if (!blob) throw new Error('The browser could not encode the screenshot.');
  return blob;
}

/** The viewport as the learner sees it, leaving out `skip` (the dialog asking for it). */
export async function capturePage(skip: Element): Promise<Blob> {
  const { domToCanvas } = await import('modern-screenshot');
  const root = document.documentElement;
  const width = root.clientWidth;
  const height = root.clientHeight;
  const canvas = await domToCanvas(document.body, {
    width,
    height,
    scale: Math.min(window.devicePixelRatio || 1, 2, MAX_WIDTH / width),
    backgroundColor: getComputedStyle(document.body).backgroundColor,
    filter: (node) => node !== skip,
    // The coach's feed is scrolled to its newest note: the copy should be too, and without the
    // scrollbars a copy would otherwise draw that the screen hides.
    features: { restoreScrollPosition: true },
    onCloneEachNode: (cloned) => {
      if (cloned instanceof HTMLElement) cloned.style.scrollbarWidth = 'none';
    },
    // The copy is drawn from its top; shifting it by the scroll keeps what was on screen. Without
    // the margin the copy picks up the browser's default one for body and lands 8px in.
    style: { margin: '0', transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)` },
  });
  return encode(canvas);
}
