import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import * as daosI18n from '../src/lib/daos-i18n.ts';

// CDR-0002: the Menu, both switches and the copy message use the kit's motion
// helpers. These tests run each file's own client scripts against a small
// stand-in DOM, with `@sondalab/ui-kit/motion.js` replaced by recorders.

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

// ── a small DOM ──────────────────────────────────────────────────────────────

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

class Target {
  listeners = [];
  addEventListener(type, fn, opts) {
    this.listeners.push({ type, fn, capture: opts === true || !!opts?.capture });
  }
  removeEventListener(type, fn) {
    this.listeners = this.listeners.filter((l) => l.type !== type || l.fn !== fn);
  }
}

class El extends Target {
  constructor(tag, attrs = {}, children = []) {
    super();
    this.tagName = tag.toUpperCase();
    this.attrs = new Map(Object.entries(attrs));
    this.children = [];
    this.parentElement = null;
    this.doc = null;
    this.writes = [];
    this.text = '';
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' };
    for (const c of children) this.appendChild(c);
  }
  appendChild(c) { c.parentElement = this; this.children.push(c); return c; }
  remove() {
    const p = this.parentElement;
    if (p) p.children.splice(p.children.indexOf(this), 1);
    this.parentElement = null;
  }
  getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null; }
  hasAttribute(n) { return this.attrs.has(n); }
  // Every write the page's code makes is noted; the kit stand-ins go round it.
  setAttribute(n, v) { this.writes.push(n); this.attrs.set(n, String(v)); }
  removeAttribute(n) { this.writes.push(n); this.attrs.delete(n); }
  toggleAttribute(n, force = !this.attrs.has(n)) {
    force ? this.setAttribute(n, '') : this.removeAttribute(n);
    return force;
  }
  get id() { return this.getAttribute('id') ?? ''; }
  get hidden() { return this.hasAttribute('hidden'); }
  set hidden(v) { this.toggleAttribute('hidden', !!v); }
  get ariaPressed() { return this.getAttribute('aria-pressed'); }
  set ariaPressed(v) { this.setAttribute('aria-pressed', v); }
  get ariaExpanded() { return this.getAttribute('aria-expanded'); }
  set ariaExpanded(v) { this.setAttribute('aria-expanded', v); }
  get className() { return this.getAttribute('class') ?? ''; }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    const write = (l) => this.setAttribute('class', l.join(' '));
    const add = (...c) => write([...new Set([...list(), ...c])]);
    const remove = (...c) => write(list().filter((x) => !c.includes(x)));
    return {
      contains: (c) => list().includes(c),
      add,
      remove,
      toggle: (c, force = !list().includes(c)) => (force ? add(c) : remove(c), force),
    };
  }
  get dataset() {
    return new Proxy({}, {
      get: (_, k) => this.getAttribute(`data-${kebab(String(k))}`) ?? undefined,
      set: (_, k, v) => (this.setAttribute(`data-${kebab(String(k))}`, v), true),
    });
  }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.text = String(v); this.children = []; }
  get innerHTML() { return this.text; }
  set innerHTML(v) { this.textContent = v; }
  get all() { return this.children.flatMap((c) => [c, ...c.all]); }
  querySelectorAll(sel) { return this.all.filter((el) => matches(el, sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  matches(sel) { return matches(this, sel); }
  closest(sel) {
    for (let el = this; el; el = el.parentElement) if (matches(el, sel)) return el;
    return null;
  }
  contains(o) { return o === this || this.all.includes(o); }
  focus() {
    for (let el = this; el; el = el.parentElement) if (el.attrs.has('hidden')) return;
    this.root.doc.activeElement = this;
  }
  get root() { return this.parentElement ? this.parentElement.root : this; }
  click() { fire(this, 'click'); }
  scrollIntoView() {}
  getContext() {
    return { canvas: this, clearRect() {}, fillRect() {}, getImageData: () => ({ data: [0, 0, 0, 255] }) };
  }
}

function compound(el, sel) {
  const part = /^(\*|[a-z][\w-]*|\.[\w-]+|#[\w-]+|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|:not\(([^()]*)\))/i;
  for (let rest = sel; rest; ) {
    const m = part.exec(rest);
    if (!m) throw new Error(`the test DOM does not read the selector "${sel}"`);
    const [tok, , attr, value, not] = m;
    let ok;
    if (tok === '*') ok = true;
    else if (not !== undefined) ok = !matches(el, not);
    else if (attr) ok = el.hasAttribute(attr) && (value === undefined || el.getAttribute(attr) === value);
    else if (tok[0] === '.') ok = el.classList.contains(tok.slice(1));
    else if (tok[0] === '#') ok = el.id === tok.slice(1);
    else ok = el.tagName === tok.toUpperCase();
    if (!ok) return false;
    rest = rest.slice(tok.length);
  }
  return true;
}

function matches(el, selector) {
  return selector.split(',').some((one) => {
    const parts = one.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
    const at = (node, i) => {
      if (!node || !compound(node, parts[i])) return false;
      if (i === 0) return true;
      if (parts[i - 1] === '>') return at(node.parentElement, i - 2);
      for (let p = node.parentElement; p; p = p.parentElement) if (at(p, i - 1)) return true;
      return false;
    };
    return at(el, parts.length - 1);
  });
}

function fire(target, type, init = {}) {
  const path = [];
  for (let n = target; n instanceof El; n = n.parentElement) path.push(n);
  if (path.length) path.push(path.at(-1).doc, path.at(-1).doc.window);
  else path.push(target);
  let stopped = false;
  const event = {
    type, target, defaultPrevented: false, ...init,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { stopped = true; },
    composedPath: () => path,
  };
  const run = (node, capture) => {
    if (stopped) return;
    event.currentTarget = node;
    for (const l of [...node.listeners]) {
      if (l.type !== type || l.capture !== capture) continue;
      if (typeof l.fn === 'function') l.fn.call(node, event);
      else l.fn.handleEvent(event);
    }
  };
  for (const node of [...path].reverse()) run(node, true);
  for (const node of path) run(node, false);
}

const h = (tag, attrs, ...children) => new El(tag, attrs, children);
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setImmediate(done));
};

// ── the browser around a script ──────────────────────────────────────────────

function browser(body, { languages = ['en-US'], stored = {} } = {}) {
  const html = h('html', {}, body);
  const doc = Object.assign(new Target(), {
    documentElement: html,
    body,
    activeElement: body,
    readyState: 'complete',
    createElement: (tag) => new El(tag),
    getElementById: (id) => html.all.find((el) => el.id === id) ?? null,
    querySelector: (s) => html.querySelector(s),
    querySelectorAll: (s) => html.querySelectorAll(s),
  });
  html.doc = doc;

  // A clock the test moves by hand.
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const setTimeout = (fn, ms = 0) => (timers.set(nextId, { fn, due: now + ms }), nextId++);
  const clearTimeout = (id) => timers.delete(id);
  const advance = async (ms) => {
    const end = now + ms;
    await flush();
    for (;;) {
      const [id, t] = [...timers].filter(([, v]) => v.due <= end).sort((a, b) => a[1].due - b[1].due)[0] ?? [];
      if (!t) break;
      timers.delete(id);
      now = t.due;
      t.fn();
      await flush();
    }
    now = end;
  };

  const storage = new Map(Object.entries(stored));
  const stores = [];
  const queries = new Map();
  const matchMedia = (query) => {
    if (!queries.has(query)) {
      const mql = Object.assign(new Target(), { media: query, matches: false });
      mql.addListener = (fn) => mql.addEventListener('change', fn);
      queries.set(query, mql);
    }
    return queries.get(query);
  };
  const media = (query, value) => {
    const mql = matchMedia(query);
    mql.matches = value;
    fire(mql, 'change', { matches: value, media: query });
    mql.onchange?.({ matches: value, media: query });
  };

  // The kit's helpers: each call is noted, and each does to the DOM only what
  // the page may rely on. closeDisclosure leaves the panel showing, as it does
  // while the panel is still dissolving out.
  const calls = [];
  const note = (name, args, extra = {}) => calls.push({ name, args, ...extra });
  const panelOf = (button) => doc.getElementById(button.getAttribute('aria-controls'));
  const motion = {
    openDisclosure: (...args) => {
      note('openDisclosure', args);
      args[0].attrs.set('aria-expanded', 'true');
      panelOf(args[0])?.attrs.delete('hidden');
      return Promise.resolve(true);
    },
    closeDisclosure: (...args) => {
      note('closeDisclosure', args);
      args[0].attrs.set('aria-expanded', 'false');
      return new Promise(() => {});
    },
    selectSegment: (...args) => {
      note('selectSegment', args);
      for (const b of args[0].parentElement.querySelectorAll('.sl-segmented__item'))
        b.attrs.set('aria-pressed', String(b === args[0]));
      return Promise.resolve(true);
    },
    dissolveIn: (...args) => (note('dissolveIn', args), Promise.resolve(true)),
    dissolveOut: (...args) => {
      let resolve;
      const done = new Promise((r) => (resolve = r));
      note('dissolveOut', args, { resolve });
      return done;
    },
    openToast: (...args) => (note('openToast', args), Promise.resolve(true)),
    closeToast: (...args) => (note('closeToast', args), Promise.resolve(true)),
    mountThinking: () => () => {},
    mountLevel: () => ({ set() {} }),
    revealBlocks: () => Promise.resolve(),
    loadMosaic: () => Promise.resolve(),
  };

  const load = (specifier) => {
    if (specifier === '@sondalab/ui-kit/motion.js') return motion;
    if (specifier === '@sondalab/ui-kit/effects.js') return { burst() {} };
    if (/daos-i18n(\.ts)?$/.test(specifier)) return daosI18n;
    if (/\.png(\?url)?$/.test(specifier)) return { default: '/_astro/image.png' };
    throw new Error(`the test has no stand-in for the import "${specifier}"`);
  };

  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const win = new Target();
  const globals = {
    document: doc,
    navigator: { languages, language: languages[0], clipboard: { writeText: async () => {} } },
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => (stores.push([k, String(v)]), storage.set(k, String(v))),
      removeItem: (k) => storage.delete(k),
    },
    matchMedia,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(now), 16),
    cancelAnimationFrame: clearTimeout,
    queueMicrotask,
    getComputedStyle: () => ({ getPropertyValue: () => '', color: '' }),
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    Node: El,
    Element: El,
    HTMLElement: El,
    HTMLAnchorElement: El,
    HTMLButtonElement: El,
    HTMLInputElement: El,
    HTMLCanvasElement: El,
    addEventListener: win.addEventListener.bind(win),
    removeEventListener: win.removeEventListener.bind(win),
    scrollTo: () => {},
    scrollY: 0,
    __load: load,
    __import: async (s) => load(s),
  };
  globals.window = globals;
  Object.defineProperty(globals, 'listeners', { get: () => win.listeners, enumerable: false });
  doc.window = globals;

  // Types off, then each static import becomes a lookup in the stand-ins.
  const run = async ({ code, inline }) => {
    const js = (inline ? code : stripTypeScriptTypes(code))
      .replace(/^[ \t]*import\s+([\w$\s{},*]+?)\s+from\s*['"]([^'"]+)['"];?/gm, (_, clause, from) => {
        const mod = `__load(${JSON.stringify(from)})`;
        const out = [];
        const named = /\{([^}]*)\}/.exec(clause);
        if (named) out.push(`const {${named[1].replace(/\s+as\s+/g, ': ')}} = ${mod};`);
        const star = /\*\s*as\s+([\w$]+)/.exec(clause);
        if (star) out.push(`const ${star[1]} = ${mod};`);
        return out.join('') || `const ${clause.trim()} = ${mod}.default;`;
      })
      .replace(/\bimport\s*\(/g, '__import(');
    const AsyncFunction = (async () => {}).constructor;
    // The block lets the script declare names that are also stand-in globals.
    await new AsyncFunction(...Object.keys(globals), `{\n${js}\n}`)(...Object.values(globals));
  };

  const named = (name) => calls.filter((c) => c.name === name);
  return { doc, html, calls, named, stores, storage, advance, media, run };
}

const scripts = (source) =>
  [...source.matchAll(/^[ \t]*<script([^>]*)>[ \t]*\r?\n([\s\S]*?)^[ \t]*<\/script>/gm)].map((m) => ({
    inline: m[1].includes('is:inline'),
    code: m[2],
  }));

/** The helper calls were exactly these, each handed exactly the element. */
function assertCalls(got, want, what) {
  assert.deepEqual(got.map((c) => c.name), want.map(([name]) => name), `${what}: kit helpers called`);
  want.forEach(([name, el], i) => assert.equal(got[i].args[0], el, `${what}: ${name} gets the element`));
}

// ── the header ───────────────────────────────────────────────────────────────

const WIDE = '(min-width: 48rem)';

async function header({ theme } = {}) {
  const button = h('button', {
    class: 'site-header__menu', type: 'button', 'aria-expanded': 'false',
    'aria-controls': 'site-nav-panel', 'data-menu-button': '',
  });
  const items = ['light', 'dark'].map((t) =>
    h('button', { class: 'sl-segmented__item', type: 'button', 'data-theme-choice': t, 'aria-pressed': 'false' }));
  const links = [h('a', { href: '/#products' }), h('a', { href: '/blog/' })];
  const panel = h('nav', { id: 'site-nav-panel', class: 'site-header__panel', 'data-menu-panel': '', hidden: '' }, ...links);
  const outside = h('p', {});
  const body = h('body', {},
    h('header', { class: 'sl-header site-header' },
      h('div', { class: 'site-header__inner' }, button, h('div', { class: 'sl-segmented site-header__theme' }, ...items)),
      panel,
    ),
    outside,
  );
  const env = browser(body);
  if (theme) env.html.attrs.set('data-sl-theme', theme);

  const all = scripts(read('components/SiteHeader.astro'));
  // Inline scripts run as the page is parsed; bundled ones run after.
  for (const s of all.filter((s) => s.inline)) await env.run(s);
  const afterInline = items.map((b) => b.getAttribute('aria-pressed'));
  for (const s of all.filter((s) => !s.inline)) await env.run(s);
  await flush();

  const escape = () => fire(env.doc.activeElement, 'keydown', { key: 'Escape' });
  const open = async () => {
    button.focus();
    button.click();
    await flush();
    assertCalls(env.calls, [['openDisclosure', button]], 'opening the Menu');
    env.calls.length = 0;
  };
  return { ...env, button, panel, links, items, outside, afterInline, escape, open };
}

test('Menu: a press while closed opens with openDisclosure and focuses the first link; a press while open closes', async () => {
  const m = await header();
  m.button.focus();
  m.button.click();
  await flush();
  assertCalls(m.calls, [['openDisclosure', m.button]], 'first press');
  assert.equal(m.doc.activeElement, m.links[0], 'focus is on the first panel link');
  assert.equal(m.button.getAttribute('aria-expanded'), 'true');

  m.calls.length = 0;
  m.button.click();
  await flush();
  assertCalls(m.calls, [['closeDisclosure', m.button]], 'second press');
  assert.equal(m.panel.hidden, false, 'the page does not hide the panel itself: it is left to dissolve');
});

test('Menu: a press while the panel is still dissolving out opens it again', async () => {
  const m = await header();
  m.button.attrs.set('aria-expanded', 'false');
  m.panel.attrs.delete('hidden');
  m.button.click();
  await flush();
  assertCalls(m.calls, [['openDisclosure', m.button]], 'press during the dissolve');
  assert.equal(m.doc.activeElement, m.links[0]);
});

test('Menu open: Escape closes with closeDisclosure and returns focus to the button', async () => {
  const m = await header();
  await m.open();
  m.escape();
  await flush();
  assertCalls(m.calls, [['closeDisclosure', m.button]], 'Escape');
  assert.equal(m.doc.activeElement, m.button);
});

test('Menu open: a click on a panel link or outside the header closes without focusing the button', async () => {
  for (const where of ['link', 'outside']) {
    const m = await header();
    await m.open();
    const target = where === 'link' ? m.links[1] : m.outside;
    const focused = m.doc.activeElement;
    target.click();
    await flush();
    assertCalls(m.calls, [['closeDisclosure', m.button]], `click on ${where}`);
    assert.equal(m.doc.activeElement, focused, `click on ${where}: focus is not moved`);
  }
});

test('Menu closed: Escape and outside clicks do nothing, also while the panel is dissolving out', async () => {
  for (const dissolving of [false, true]) {
    const m = await header();
    if (dissolving) m.panel.attrs.delete('hidden');
    m.escape();
    m.outside.click();
    await flush();
    assertCalls(m.calls, [], 'closed Menu');
    assert.equal(m.doc.activeElement, m.doc.body, 'focus is not moved');
    assert.equal(m.panel.hidden, !dissolving, 'the panel is left as it was');
  }
});

test('Menu: when the wide query starts to match, the panel is hidden at once, with no closeDisclosure', async () => {
  for (const dissolving of [false, true]) {
    const m = await header();
    await m.open();
    if (dissolving) {
      m.button.click();
      await flush();
      m.calls.length = 0;
    }
    m.media(WIDE, true);
    // No await: "at once".
    assert.equal(m.panel.hidden, true, 'the panel is hidden');
    assert.equal(m.button.getAttribute('aria-expanded'), 'false');
    assertCalls(m.calls, [], 'wide viewport');
  }
});

test('Theme: a click sets and stores the theme and calls selectSegment, writing no aria-pressed itself', async () => {
  const m = await header();
  const [light, dark] = m.items;
  for (const [item, theme] of [[light, 'light'], [dark, 'dark']]) {
    m.calls.length = 0;
    m.stores.length = 0;
    for (const b of m.items) b.writes.length = 0;
    item.click();
    await flush();
    assert.equal(m.html.getAttribute('data-sl-theme'), theme);
    assert.deepEqual(m.stores, [['sl-theme', theme]]);
    assertCalls(m.calls, [['selectSegment', item]], `click on ${theme}`);
    for (const b of m.items) assert.ok(!b.writes.includes('aria-pressed'), 'the page writes no aria-pressed in a click');
  }
});

test('Theme: on load the current theme is pressed by the inline script, with no selectSegment until a click', async () => {
  for (const [theme, pressed] of [['light', ['true', 'false']], ['dark', ['false', 'true']], [undefined, ['false', 'true']]]) {
    const m = await header({ theme });
    assert.deepEqual(m.afterInline, pressed, `${theme}: pressed state once the inline script has run`);
    assert.deepEqual(m.items.map((b) => b.getAttribute('aria-pressed')), pressed);
    assertCalls(m.calls, [], 'page load');
    m.items[0].click();
    await flush();
    assertCalls(m.calls, [['selectSegment', m.items[0]]], 'the switch is wired to the kit');
  }
});

// ── the DAOS language switch ─────────────────────────────────────────────────

async function daos(options) {
  const buttons = daosI18n.DAOS_LANGS.map((l) =>
    h('button', { class: 'sl-segmented__item', type: 'button', 'data-daos-lang': l, 'aria-pressed': String(l === 'en') }));
  const heading = h('h1', { 'data-i18n': 'hero.h1' });
  heading.text = daosI18n.DAOS_I18N.en['hero.h1'];
  const body = h('body', {}, h('div', { 'data-daos': '' }, h('div', { class: 'sl-segmented daos-lang' }, ...buttons), heading));
  const env = browser(body, options);
  for (const s of scripts(read('pages/daos.astro')).filter((s) => !s.inline)) await env.run(s);
  await flush();
  const button = (l) => buttons[daosI18n.DAOS_LANGS.indexOf(l)];
  const pressed = () => buttons.filter((b) => b.getAttribute('aria-pressed') === 'true');
  return { ...env, buttons, button, pressed, heading };
}

test('DAOS: a language click translates, stores and calls selectSegment, writing no aria-pressed itself', async () => {
  const d = await daos();
  for (const lang of ['it', 'en']) {
    d.calls.length = 0;
    d.stores.length = 0;
    for (const b of d.buttons) b.writes.length = 0;
    d.button(lang).click();
    await flush();
    assert.equal(d.heading.innerHTML, daosI18n.DAOS_I18N[lang]['hero.h1']);
    assert.equal(d.html.lang, lang);
    assert.deepEqual(d.stores, [[daosI18n.DAOS_LANG_KEY, lang]]);
    assertCalls(d.calls, [['selectSegment', d.button(lang)]], `click on ${lang}`);
    for (const b of d.buttons) assert.ok(!b.writes.includes('aria-pressed'), 'the page writes no aria-pressed in a click');
  }
});

test('DAOS: on load the resolved language is pressed, with no selectSegment and nothing stored', async () => {
  const cases = [
    { options: { languages: ['de-DE'] }, lang: 'de' },
    { options: { languages: ['de-DE'], stored: { [daosI18n.DAOS_LANG_KEY]: 'es' } }, lang: 'es' },
    { options: { languages: ['en-US'] }, lang: 'en' },
  ];
  for (const { options, lang } of cases) {
    const d = await daos(options);
    assert.deepEqual(d.pressed(), [d.button(lang)], `${lang} is the pressed item`);
    for (const b of d.buttons) assert.match(b.getAttribute('aria-pressed'), /^(true|false)$/);
    assert.equal(d.heading.innerHTML, daosI18n.DAOS_I18N[lang]['hero.h1']);
    assertCalls(d.calls, [], 'page load');
    assert.deepEqual(d.stores, [], 'nothing is stored on load');
    d.button('it').click();
    await flush();
    assertCalls(d.calls, [['selectSegment', d.button('it')]], 'the switch is wired to the kit');
  }
});

// ── the copy message on the design-system page ───────────────────────────────

async function designSystem() {
  const copy = h('button', { 'data-ds-copy': '--sl-accent-default' });
  const toast = h('div', { class: 'ds-toast sl-toast', role: 'status', 'data-ds-toast': '' });
  const body = h('body', {},
    copy,
    h('input', { 'data-ds-filter': '' }),
    h('p', { 'data-ds-count': '' }),
    h('table', { 'data-ds-contrast': '' }, h('tbody', {})),
    h('div', { 'data-ds-empty': '', hidden: '' }),
    h('button', { 'data-ds-top': '', hidden: '' }),
    toast,
  );
  const env = browser(body);
  for (const s of scripts(read('pages/design-system.astro')).filter((s) => !s.inline)) await env.run(s);

  const neverHidden = () => {
    assert.equal(toast.hidden, false, 'the toast is not hidden');
    assert.ok(!toast.writes.includes('hidden'), 'the toast never gets `hidden`');
  };
  const shown = (when) => {
    assert.equal(toast.textContent, 'Copied --sl-accent-default', `${when}: message`);
    assert.ok(toast.classList.contains('is-on'), `${when}: is-on`);
  };
  /** Copies, waits for the message, then waits out its time on screen. */
  const copyAndHide = async () => {
    copy.click();
    await env.advance(500);
    shown('after a copy');
    const entered = env.named('dissolveIn');
    assert.equal(entered.length, 1, 'dissolveIn is called once');
    assert.deepEqual(entered[0].args, [toast, 'toast']);
    neverHidden();
    await env.advance(60_000);
    const left = env.named('dissolveOut').at(-1);
    assert.ok(left, 'the hide calls dissolveOut');
    assert.deepEqual(left.args, [toast, 'toast']);
    neverHidden();
    return left;
  };
  return { ...env, toast, shown, neverHidden, copyAndHide };
}

test('Toast: a copy shows the message with dissolveIn and the hide calls dissolveOut, never `hidden`', async () => {
  const page = await designSystem();
  const left = await page.copyAndHide();
  left.resolve(true);
  await flush();
  page.neverHidden();
  assert.deepEqual([...page.named('openToast'), ...page.named('closeToast')], [], 'openToast and closeToast are not used');
});

test('Toast: the text and is-on stay during the dissolve and go once dissolveOut resolves true', async () => {
  const page = await designSystem();
  const left = await page.copyAndHide();
  page.shown('while dissolving out');
  left.resolve(true);
  await flush();
  assert.equal(page.toast.textContent, '');
  assert.equal(page.toast.classList.contains('is-on'), false);
  page.neverHidden();
});

test('Toast: when dissolveOut resolves false, the text and is-on stay', async () => {
  const page = await designSystem();
  const left = await page.copyAndHide();
  left.resolve(false);
  await page.advance(60_000);
  page.shown('after a cancelled dissolve');
  page.neverHidden();
});
