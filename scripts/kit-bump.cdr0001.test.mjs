import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadKitCatalog, loadKitTokens, specimen } from '../src/lib/kit-catalog.ts';

// CDR-0001: the site moves to @sondalab/ui-kit 0.46 and the wordmark dot
// takes the kit's capped accent.

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('package.json asks for ui-kit ^0.46.0 and the lock file resolves it to 0.46.x', () => {
  assert.equal(JSON.parse(read('package.json')).dependencies['@sondalab/ui-kit'], '^0.46.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@sondalab/ui-kit'], '^0.46.0');
  assert.match(lock.packages['node_modules/@sondalab/ui-kit'].version, /^0\.46\.\d+$/);
});

test('with the 0.46 kit installed, every catalog snippet becomes a specimen with no script', () => {
  assert.match(loadKitTokens().version, /^0\.46\./);
  const assets = { image: 'data:image/png;base64,AA==', halftone: '/_astro/subject.png' };
  for (const s of loadKitCatalog().sections)
    for (const e of s.entries)
      for (const html of e.snippets) assert.doesNotMatch(specimen(html, assets), /<script/i, e.title);
});

test('the wordmark dot paints the accent under the theme\'s lightness cap', () => {
  const css = read('src/components/Wordmark.astro').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = /\.wordmark__dot\s*\{([^}]*)\}/.exec(css);
  assert.ok(rule, '.wordmark__dot has a rule');
  const background = /(?:^|;)\s*background\s*:\s*([^;]+?)\s*(?:;|$)/.exec(rule[1])?.[1];
  assert.equal(background, 'oklch(from var(--sl-accent-default) min(l, var(--slc-edge-accent-lmax, 1)) c h)');
});
