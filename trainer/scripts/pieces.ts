import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { DEFAULT_PIECE_SET, PIECE_SETS, PIECE_SIZES } from '../src/lib/pieces';

/* Renders <set>/<size>/*.png in public/pieces from the SVGs beside them, for screens below 2x
   (src/lib/pieces.ts says why). Each is drawn eight times larger and shrunk with a Mitchell
   filter. Run it after changing a piece SVG, a set or PIECE_SIZES, and commit what it writes. */

const ROOT = path.join(process.cwd(), 'public', 'pieces');
const SUPERSAMPLE = 8;

/** A set drawn only in greys is stored as one channel, which halves the files. */
async function isGrey(master: Buffer) {
  const { data, info } = await sharp(master).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) return false;
  }
  return true;
}

async function renderSet(dir: string) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    if (e.isDirectory() && /^\d+$/.test(e.name)) await rm(path.join(dir, e.name), { recursive: true });
  }
  const svgs = entries.filter((e) => e.isFile() && e.name.endsWith('.svg')).map((e) => e.name);

  let bytes = 0;
  for (const size of PIECE_SIZES) {
    await mkdir(path.join(dir, String(size)));
    for (const name of svgs) {
      const svg = await readFile(path.join(dir, name));
      const { width = 0 } = await sharp(svg).metadata();
      const big = size * SUPERSAMPLE;
      const master = await sharp(svg, { density: (72 * big) / width }).resize(big, big).png().toBuffer();
      let out = sharp(master).resize(size, size, { kernel: 'mitchell' });
      if (await isGrey(master)) out = out.toColourspace('b-w');
      const info = await out
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(path.join(dir, String(size), name.replace(/\.svg$/, '.png')));
      bytes += info.size;
    }
  }
  return { count: PIECE_SIZES.length * svgs.length, bytes };
}

async function main() {
  for (const set of PIECE_SETS) {
    const { count, bytes } = await renderSet(set === DEFAULT_PIECE_SET ? ROOT : path.join(ROOT, set));
    console.log(`${set}: wrote ${count} PNGs, ${Math.round(bytes / 1024)} KB.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
