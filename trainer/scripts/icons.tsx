import { readFile, writeFile } from 'node:fs/promises';
import Module from 'node:module';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';

/* Draws ChessLab's icons from Hop himself: src/app/icon.svg, the board-corner mark with a bolder
   drawing for a browser tab's 16px, and src/app/apple-icon.png. Hop's paints are CSS classes, which
   an icon file can't load, so each shape gets its paint written on from tokens.css (light values)
   and mascot.css's one-class rules, and the outline layers get the ink that mascot.css's
   `g.hop-outline` rules give them. Run it after changing Hop's drawing or colours, and commit what
   it writes. */

const APP = path.join(process.cwd(), 'src', 'app');
const PAINT = ['fill', 'stroke', 'stroke-width', 'opacity', 'stroke-linecap', 'stroke-linejoin'];
const APPLE = 180;

// The components import mascot.css for Next; here its rules are read as text instead.
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions['.css'] = (m) => {
  m.exports = {};
};

const blocks = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selector: selector.trim(),
    decls: [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, prop, value]) => [prop, value.trim()] as const),
  }));

async function paints() {
  const tokens = new Map<string, string>();
  for (const b of blocks(await readFile(path.join(APP, 'tokens.css'), 'utf8'))) {
    if (b.selector === ':root') for (const [prop, value] of b.decls) tokens.set(prop, value);
  }
  const resolve = (value: string): string => value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => resolve(tokens.get(name) ?? ''));
  const rules: { classes: string[]; decls: [string, string][] }[] = [];
  for (const b of blocks(await readFile(path.join(APP, 'mascot.css'), 'utf8'))) {
    const selectors = b.selector.split(',').map((s) => s.trim());
    if (!selectors.every((s) => /^\.[\w-]+$/.test(s))) continue;
    const decls = b.decls.filter(([prop]) => PAINT.includes(prop)).map(([prop, value]) => [prop, resolve(value)] as [string, string]);
    if (decls.length) rules.push({ classes: selectors.map((s) => s.slice(1)), decls });
  }
  const outline = (weight: string) => resolve(`var(--hop-outline${weight})`);
  return { rules, ink: resolve('var(--hop-ink)'), outline };
}

/** Swaps every class in rendered SVG markup for the paint attributes it stands for. */
function inline(markup: string, p: Awaited<ReturnType<typeof paints>>, small: boolean) {
  const stack: string[][] = [];
  return markup.replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (_, closing: string, tag: string, attrs: string, selfClosing: string) => {
    if (closing) {
      stack.pop();
      return `</${tag}>`;
    }
    const classes = attrs.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    const paint = new Map<string, string>();
    if (!stack.some((c) => c.includes('clipPath'))) {
      for (const rule of p.rules) if (rule.classes.some((c) => classes.includes(c))) for (const [prop, value] of rule.decls) paint.set(prop, value);
      const layer = stack.find((c) => c.includes('hop-outline'));
      if (layer && tag !== 'g') {
        const weight = layer.includes('hop-outline--mid') ? '-mid' : layer.includes('hop-outline--fine') ? '-fine' : small ? '-small' : '';
        for (const [prop, value] of [['fill', p.ink], ['stroke', p.ink], ['stroke-width', p.outline(weight)], ['stroke-linejoin', 'round'], ['stroke-linecap', 'round'], ['opacity', '1']]) paint.set(prop, value);
      }
    }
    if (!selfClosing) stack.push([...classes, tag]);
    const rest = attrs.replace(/\s*class="[^"]*"/, '').replace(/\s*aria-hidden="[^"]*"/, '');
    const painted = [...paint].map(([prop, value]) => ` ${prop}="${value}"`).join('');
    return `<${tag}${rest}${painted}${selfClosing}>`;
  });
}

async function main() {
  const { HopFigure } = await import('../src/components/mascot/Hop');
  const { default: HopMark } = await import('../src/components/mascot/HopMark');
  const p = await paints();
  const mark = inline(renderToStaticMarkup(<HopMark />), p, false).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const squares = mark.slice(0, mark.indexOf('<g'));
  const figure = mark.slice(mark.indexOf('<g'));
  // At 16px the figure stands larger and bolder, as the small sizes draw him in the app.
  const tiny = inline(
    renderToStaticMarkup(
      <svg>
        <HopFigure small rim={false} />
      </svg>,
      { identifierPrefix: 'tiny' },
    ),
    p,
    true,
  ).replace(/^<svg[^>]*>|<\/svg>$/g, '');

  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.tiny{display:none}@media (max-width:24px){.full{display:none}.tiny{display:inline}}</style><clipPath id="corner"><rect width="64" height="64" rx="14"/></clipPath><g clip-path="url(#corner)">${squares}<g class="full">${figure}</g><g class="tiny" transform="translate(4 5) scale(.5)">${tiny}</g></g></svg>\n`;
  await writeFile(path.join(APP, 'icon.svg'), icon);

  // iOS rounds the corners itself, so the touch icon is full bleed.
  const apple = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${squares}${figure}</svg>`;
  await sharp(Buffer.from(apple), { density: (72 * APPLE * 4) / 64 })
    .resize(APPLE, APPLE, { kernel: 'mitchell' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(APP, 'apple-icon.png'));
  console.log(`Wrote src/app/icon.svg (${icon.length} bytes) and src/app/apple-icon.png.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
