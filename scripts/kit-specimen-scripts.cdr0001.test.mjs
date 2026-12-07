import { test } from 'node:test';
import assert from 'node:assert/strict';
import { specimen } from '../src/lib/kit-catalog.ts';

// CDR-0001: a catalog snippet may carry a `<script type="module">` block. The
// live specimen drops it; every other script is still refused.

const ASSETS = { image: 'data:image/png;base64,AA==', halftone: '/_astro/subject.png' };
const run = (html) => specimen(html, ASSETS);

// What a real block holds: imports, a placeholder URL, and text that the
// sanitiser would refuse if it were left in the markup.
const MODULE = `<script type="module">
  import { loadMosaic } from '@sondalab/ui-kit/motion.js';
  const canvas = document.querySelector('#preview');
  loadMosaic(canvas, '/preview.png');
</script>`;

test('a module script block is removed and the markup around it stays', () => {
  const markup = '<canvas id="preview" class="sl-mosaic"></canvas>';
  const out = run(`${markup}\n${MODULE}`);
  assert.equal(out.trim(), markup);
});

test('each of several module script blocks is removed, and the markup between them stays', () => {
  const out = run(
    `<span class="a">one</span>${MODULE}<span class="b">two</span>\n<script type="module">second()</script>\n<span class="c">three</span>\n${MODULE}`,
  );
  assert.doesNotMatch(out, /<\/?script|loadMosaic|second\(\)|preview\.png/);
  assert.equal(out.replace(/>\s+</g, '><').trim(), '<span class="a">one</span><span class="b">two</span><span class="c">three</span>');
});

test('only module scripts are removed: any other script still throws', () => {
  // The allowed shape first, so the refusals below are not the blanket one.
  assert.doesNotThrow(() => run(MODULE));
  for (const bad of [
    '<script>x()</script>',
    '<script type="text/javascript">x()</script>',
    '<script type="importmap">{}</script>',
    '<script type="application/json">{}</script>',
    '<script type="module-shim">x()</script>',
    '<script data-type="module">x()</script>',
    '<script src="x.js"></script>',
    `${MODULE}<script>x()</script>`,
    `<script>x()</script>${MODULE}`,
  ])
    assert.throws(() => run(bad), /still has "<script/i, bad);
});
