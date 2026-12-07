import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// CDR-0001: specimens run no snippet scripts, so the design-system page runs
// the kit's motion helpers itself. These tests run the page's own client script
// against a small stand-in DOM, with the imports replaced by recorders.

const PAGE = readFileSync(new URL('../src/pages/design-system.astro', import.meta.url), 'utf8');
const SHIPPED = '/_astro/shipped-halftone.png';

// ── a small DOM ──────────────────────────────────────────────────────────────

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

class El {
  constructor(tag, attrs = {}, children = []) {
    this.tagName = tag.toUpperCase();
    this.attrs = new Map(Object.entries(attrs));
    this.children = [];
    this.parentElement = null;
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' };
    this.text = '';
    for (const c of children) this.appendChild(c);
  }
  appendChild(c) { c.parentElement = this; this.children.push(c); return c; }
  append(...cs) { for (const c of cs) if (c instanceof El) this.appendChild(c); }
  remove() {
    const p = this.parentElement;
    if (p) p.children.splice(p.children.indexOf(this), 1);
    this.parentElement = null;
  }
  get parentNode() { return this.parentElement; }
  get firstElementChild() { return this.children[0] ?? null; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  get previousElementSibling() { const s = this.parentElement?.children ?? []; return s[s.indexOf(this) - 1] ?? null; }
  get nextElementSibling() { const s = this.parentElement?.children; return (s && s[s.indexOf(this) + 1]) ?? null; }
  getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null; }
  setAttribute(n, v) { this.attrs.set(n, String(v)); }
  removeAttribute(n) { this.attrs.delete(n); }
  hasAttribute(n) { return this.attrs.has(n); }
  toggleAttribute(n, force = !this.attrs.has(n)) { force ? this.attrs.set(n, '') : this.attrs.delete(n); return force; }
  get id() { return this.getAttribute('id') ?? ''; }
  get className() { return this.getAttribute('class') ?? ''; }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    const write = (l) => this.setAttribute('class', l.join(' '));
    return {
      contains: (c) => list().includes(c),
      add: (...c) => write([...new Set([...list(), ...c])]),
      remove: (...c) => write(list().filter((x) => !c.includes(x))),
      toggle: (c, force = !list().includes(c)) => {
        write(force ? [...new Set([...list(), c])] : list().filter((x) => x !== c));
        return force;
      },
    };
  }
  get dataset() {
    return new Proxy({}, {
      get: (_, k) => this.getAttribute(`data-${kebab(String(k))}`) ?? undefined,
      set: (_, k, v) => (this.setAttribute(`data-${kebab(String(k))}`, v), true),
    });
  }
  get ariaBusy() { return this.getAttribute('aria-busy'); }
  set ariaBusy(v) { this.setAttribute('aria-busy', v); }
  get hidden() { return this.hasAttribute('hidden'); }
  set hidden(v) { this.toggleAttribute('hidden', !!v); }
  get src() { return this.getAttribute('src') ?? ''; }
  set src(v) { this.setAttribute('src', v); }
  get currentSrc() { return this.src; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.text = String(v); this.children = []; }
  get all() { return this.children.flatMap((c) => [c, ...c.all]); }
  querySelectorAll(sel) { return this.all.filter((el) => matches(el, sel, this)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  getElementsByClassName(c) { return this.querySelectorAll(`.${c}`); }
  matches(sel) { return matches(this, sel, this); }
  closest(sel) {
    for (let el = this; el; el = el.parentElement) if (matches(el, sel, this)) return el;
    return null;
  }
  contains(o) { return o === this || this.all.includes(o); }
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return true; }
  scrollIntoView() {}
  getBoundingClientRect() { return { top: 0, left: 0, width: 300, height: 200, right: 300, bottom: 200 }; }
  getContext() {
    return { canvas: this, clearRect() {}, fillRect() {}, drawImage() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) };
  }
}

// Splits on a separator that is not inside brackets or parentheses.
function split(s, sep) {
  const out = [''];
  let depth = 0;
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (!depth && sep.test(ch)) out.push('');
    else out[out.length - 1] += ch;
  }
  return out;
}

function compound(el, sel, scope) {
  const part = /^(\*|[a-z][\w-]*|\.[\w-]+|#[\w-]+|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|:(not|is|where|has)\((.*)\)|:scope)/i;
  let rest = sel;
  while (rest) {
    // A functional pseudo-class ends at its own closing parenthesis.
    let m = part.exec(rest);
    if (!m) throw new Error(`the test DOM does not read the selector "${sel}"`);
    let [tok, , attr, value, fn, arg] = m;
    if (fn) {
      let depth = 0;
      let end = rest.indexOf('(');
      for (; end < rest.length; end++) {
        if (rest[end] === '(') depth++;
        if (rest[end] === ')' && !--depth) break;
      }
      tok = rest.slice(0, end + 1);
      arg = tok.slice(tok.indexOf('(') + 1, -1).trim();
    }
    let ok;
    if (tok === '*') ok = true;
    else if (tok === ':scope') ok = el === scope;
    else if (fn === 'not') ok = !matches(el, arg, scope);
    else if (fn === 'is' || fn === 'where') ok = matches(el, arg, scope);
    else if (fn === 'has') ok = el.all.some((d) => matches(d, `:scope ${arg}`, el));
    else if (attr) ok = el.hasAttribute(attr) && (value === undefined || el.getAttribute(attr) === value);
    else if (tok[0] === '.') ok = el.classList.contains(tok.slice(1));
    else if (tok[0] === '#') ok = el.id === tok.slice(1);
    else ok = el.tagName === tok.toUpperCase();
    if (!ok) return false;
    rest = rest.slice(tok.length);
  }
  return true;
}

function matches(el, selector, scope) {
  return split(selector, /,/).some((one) => {
    const parts = split(one.trim().replace(/\s*([>+~])\s*/g, ' $1 '), /\s/).filter(Boolean);
    const at = (node, i) => {
      if (!node || !compound(node, parts[i], scope)) return false;
      if (i === 0) return true;
      const comb = /^[>+~]$/.test(parts[i - 1]) ? parts[i - 1] : ' ';
      const j = comb === ' ' ? i - 1 : i - 2;
      if (comb === '>') return at(node.parentElement, j);
      if (comb === '+') return at(node.previousElementSibling, j);
      if (comb === '~') {
        for (let s = node.previousElementSibling; s; s = s.previousElementSibling) if (at(s, j)) return true;
        return false;
      }
      for (let p = node.parentElement; p; p = p.parentElement) if (at(p, j)) return true;
      return false;
    };
    return at(el, parts.length - 1);
  });
}

// ── the page the script runs on ──────────────────────────────────────────────

const h = (tag, attrs, ...children) => new El(tag, attrs, children);
const spec = (...children) => h('div', { class: 'ds-spec' }, ...children);

function fixture() {
  const thinking = [h('span', { class: 'sl-thinking' }), h('span', { class: 'sl-thinking' })];
  const level = [h('div', { class: 'sl-level' }), h('div', { class: 'sl-level' })];
  const outside = [h('span', { class: 'sl-thinking' }), h('div', { class: 'sl-level' })];
  const blocks = [h('p', { hidden: '' }), h('p', { hidden: '' })];
  const busy = h('div', { 'aria-busy': 'true' }, h('div', { class: 'sl-skeleton' }), ...blocks);
  const skeletonSpec = spec(busy);
  const canvas = h('canvas', { id: 'preview', 'data-sl-src': SHIPPED });
  // The page may hand the asset URL to its script on a data attribute.
  const handed = Object.fromEntries(
    [...PAGE.matchAll(/(data-[\w-]+)=\{(?:halftoneSrc|assets\.(?:image|halftone))\}/g)].map((m) => [m[1], SHIPPED]),
  );
  const body = h('body', {},
    h('div', { class: 'ds sl-wrap', ...handed },
      spec(...thinking),
      spec(...level),
      skeletonSpec,
      spec(canvas),
      ...outside,
      h('input', { 'data-ds-filter': '' }),
      h('p', { 'data-ds-count': '' }),
      h('table', { 'data-ds-contrast': '' }, h('tbody', {})),
      h('div', { 'data-ds-empty': '' }),
      h('button', { 'data-ds-top': '' }),
      h('div', { 'data-ds-toast': '' }),
    ),
  );
  return { body, thinking, level, blocks, busy, skeletonSpec, canvas };
}

// ── running the client script ────────────────────────────────────────────────

async function runPage() {
  const source = /^<script>\r?\n([\s\S]*?)^<\/script>/m.exec(PAGE)?.[1];
  assert.ok(source, 'the page has a client script');

  const page = fixture();
  const calls = { thinking: [], level: [], reveal: [], mosaic: [], requested: [] };
  const handle = () => Object.assign(() => {}, { stop() {}, destroy() {}, cancel() {}, set() {} });
  const settled = () => Object.assign(Promise.resolve(), { finished: Promise.resolve(), done: Promise.resolve(), cancel() {}, stop() {} });
  const motion = {
    mountThinking: (el) => (calls.thinking.push(el), handle()),
    mountLevel: (el) => {
      const record = { el, set: [] };
      calls.level.push(record);
      return Object.assign(handle(), { set: (v) => record.set.push(v) });
    },
    revealBlocks: (container, blocks) => {
      calls.reveal.push({ container, blocks: blocks && [...blocks], busy: page.busy.getAttribute('aria-busy') });
      return settled();
    },
    loadMosaic: (canvas, src) => (calls.mosaic.push({ canvas, src }), settled()),
  };
  const assets = new Set([SHIPPED]);
  const load = (specifier) => {
    if (specifier === '@sondalab/ui-kit/motion.js') return motion;
    const image = /\.(png|jpe?g|webp|avif|gif|svg)(\?url)?$/.exec(specifier);
    if (image) {
      const url = `/_astro/${specifier.split('/').pop().replace('?url', '')}`;
      assets.add(url);
      return { default: image[2] ? url : { src: url, width: 64, height: 64 } };
    }
    return new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => handle()) });
  };

  // Types off, then each static import becomes a lookup in the stand-ins.
  const js = stripTypeScriptTypes(source)
    .replace(/^[ \t]*import\s+([\w$\s{},*]+?)\s+from\s*['"]([^'"]+)['"];?/gm, (_, clause, from) => {
      const mod = `__load(${JSON.stringify(from)})`;
      const out = [];
      const named = /\{([^}]*)\}/.exec(clause);
      if (named) out.push(`const {${named[1].replace(/\s+as\s+/g, ': ')}} = ${mod};`);
      const star = /\*\s*as\s+([\w$]+)/.exec(clause);
      if (star) out.push(`const ${star[1]} = ${mod};`);
      const def = /^([\w$]+)\s*(?:,|$)/.exec(clause.trim());
      if (def) out.push(`const ${def[1]} = ${mod}.default;`);
      return out.join('');
    })
    .replace(/^[ \t]*import\s*['"][^'"]+['"];?/gm, '')
    .replace(/\bimport\s*\(/g, '__import(');

  const document = {
    body: page.body,
    documentElement: h('html', {}, page.body),
    readyState: 'complete',
    createElement: (tag) => new El(tag),
    getElementById: (id) => page.body.all.find((el) => el.id === id) ?? null,
    querySelector: (s) => page.body.querySelector(s),
    querySelectorAll: (s) => page.body.querySelectorAll(s),
    getElementsByClassName: (c) => page.body.querySelectorAll(`.${c}`),
    addEventListener: (type, fn) => { if (type === 'DOMContentLoaded') queue.push(fn); },
  };
  const queue = [];
  const later = (fn) => (queue.push(fn), queue.length);
  class Observer {
    constructor(fn) { this.fn = fn; }
    observe(target) { later(() => this.fn([{ target, isIntersecting: true, intersectionRatio: 1 }], this)); }
    unobserve() {}
    disconnect() {}
  }
  class Image extends El {
    constructor() { super('img'); }
    set src(v) { calls.requested.push(String(v)); this.setAttribute('src', v); }
    get src() { return this.getAttribute('src') ?? ''; }
    decode() { return Promise.resolve(); }
  }
  const globals = {
    document,
    navigator: { clipboard: { writeText: async () => {} } },
    getComputedStyle: () => ({ getPropertyValue: () => '', color: '' }),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    setTimeout: later,
    clearTimeout: () => {},
    setInterval: later,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => later(() => fn(0)),
    cancelAnimationFrame: () => {},
    requestIdleCallback: later,
    addEventListener: (type, fn) => { if (type === 'load') later(fn); },
    removeEventListener: () => {},
    scrollTo: () => {},
    scrollY: 0,
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    Image,
    fetch: async (url) => (calls.requested.push(String(url)), { ok: true, blob: async () => ({}) }),
    Element: El,
    HTMLElement: El,
    HTMLCanvasElement: El,
    HTMLInputElement: El,
    __load: load,
    __import: async (s) => load(s),
  };
  globals.window = globals;

  const AsyncFunction = (async () => {}).constructor;
  let failure;
  // The block lets the script declare names that are also stand-in globals.
  new AsyncFunction(...Object.keys(globals), `{\n${js}\n}`)(...Object.values(globals)).catch((e) => (failure = e));
  for (let round = 0; round < 50; round++) {
    await new Promise((done) => setImmediate(done));
    // Not awaited: a callback may itself wait on a later timer.
    for (const fn of queue.splice(0)) Promise.resolve(fn()).catch((e) => (failure = e));
  }
  if (failure) throw failure;
  return { ...page, calls, assets };
}

const sameElements = (got, want, what) => {
  assert.equal(got.length, want.length, `${what}: ran ${got.length} times, expected ${want.length}`);
  for (const el of want) assert.ok(got.includes(el), `${what}: a specimen was left out`);
};

// ── the criteria ─────────────────────────────────────────────────────────────

test('the page runs mountThinking on each thinking specimen, and only on specimens', async () => {
  const { calls, thinking } = await runPage();
  sameElements(calls.thinking, thinking, 'mountThinking');
});

test('the page mounts each level specimen and sets it to 0.4', async () => {
  const { calls, level } = await runPage();
  sameElements(calls.level.map((c) => c.el), level, 'mountLevel');
  for (const c of calls.level) assert.deepEqual(c.set, [0.4]);
});

test('the page reveals the skeleton specimen\'s blocks, then marks it no longer busy', async () => {
  const { calls, blocks, busy, skeletonSpec } = await runPage();
  assert.equal(calls.reveal.length, 1, 'revealBlocks runs once');
  const [reveal] = calls.reveal;
  assert.ok(skeletonSpec.contains(reveal.container), 'the container is in the skeleton specimen');
  sameElements(reveal.blocks ?? [], blocks, 'revealBlocks blocks');
  for (const p of blocks) assert.ok(reveal.container.contains(p), 'the container holds the blocks');
  assert.equal(reveal.busy, 'true', 'still busy when revealBlocks is called');
  assert.equal(busy.getAttribute('aria-busy'), 'false');
});

test('the page loads the mosaic into #preview from an image it ships, never /preview.png', async () => {
  const { calls, canvas, assets } = await runPage();
  assert.equal(calls.mosaic.length, 1, 'loadMosaic runs once');
  const [mosaic] = calls.mosaic;
  assert.equal(mosaic.canvas, canvas);
  assert.equal(typeof mosaic.src, 'string');
  const inPublic = /^\/(?!\/)/.test(mosaic.src) && /\.(png|jpe?g|webp|avif|svg)$/.test(mosaic.src)
    && existsSync(new URL(`../public${mosaic.src}`, import.meta.url));
  assert.ok(assets.has(mosaic.src) || inPublic, `"${mosaic.src}" is not an image the page ships`);
  for (const url of [mosaic.src, ...calls.requested]) assert.doesNotMatch(url, /(^|\/)preview\.png/);
});
