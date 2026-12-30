/* The introduction: who sees it, and what its pages and the pages about the account say.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..'), read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((file) => file !== 'js/app.js').map((file) => new vm.Script(read(file), { filename: file }));

/** The app on a page without a browser. `disk` is what is saved, `host` the address of the website. */
function app({ disk = {}, host = 'localhost', keys = null } = {}) {
  const nothing = () => {}, saved = new Map(Object.entries(disk).map(([key, value]) => [key, JSON.stringify(value)]));
  const page = {
    document: { addEventListener: nothing, querySelector: () => null, getElementById: () => null, documentElement: { classList: { contains: () => true, toggle: nothing }, dataset: {} } },
    addEventListener: nothing, setTimeout: () => 0, clearTimeout: nothing, setInterval: nothing, scrollTo: nothing, innerWidth: 393,
    matchMedia: () => ({ matches: false, addEventListener: nothing }), CSS: { supports: () => true }, navigator: { userAgent: '' }, location: { hash: '', protocol: 'https:', hostname: host },
    sessionStorage: { getItem: () => null, setItem: nothing }, fetch: async () => { throw new Error('nothing may be asked here'); }, AbortController,
    localStorage: { getItem: (key) => (saved.has(key) ? saved.get(key) : null), setItem: (key, value) => { saved.set(key, String(value)); }, removeItem: (key) => saved.delete(key) },
  };
  page.window = page;
  vm.createContext(page);
  for (const script of scripts) script.runInContext(page);
  const { Isk } = page;
  if (keys) Isk.KEYS = keys;
  Isk.went = [];
  Isk.go = (hash) => { Isk.went.push(hash); };
  Isk.render = Isk.applySettings = Isk.toast = nothing;
  Isk.load();
  Isk.loadAccount();
  return Object.assign(Isk, { saved });
}

const KEYS = { apiKey: 'good', databaseURL: 'https://db.example' };
const me = (more) => ({ uid: 'u1', email: 'ana@example.com', refresh: 'r', rev: 1, known: {}, savedAt: 0, ...more });
const words = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const page = (Isk, at) => String(Isk.views.tour.render({ at }));

test('the introduction comes on the first visit, and never by itself again', () => {
  const first = app();
  assert.equal(first.tourAt('', undefined), 1);
  assert.equal(first.tourAt('schedule'), 1, 'also when the first address is another screen');

  const seen = app({ disk: { iskwirrel: { version: 1, toured: true } } });
  assert.equal(seen.tourAt(''), 5, 'seen or skipped, but not inside yet: only the last step');

  for (const state of [{ welcomed: true, toured: true }, { welcomed: true }]) { // the second one is from before there was an introduction
    const Isk = app({ disk: { iskwirrel: { version: 1, ...state } } });
    for (const address of ['', 'home', 'schedule', 'settings']) assert.equal(Isk.tourAt(address), null);
    assert.equal(Isk.tourAt('tour', '3'), null, 'an old address of a step');
  }
});

test('each step has its own address, and a wrong number leads to a step too', () => {
  const Isk = app();
  for (let step = 1; step <= 5; step++) assert.equal(Isk.tourAt('tour', String(step)), step);
  assert.deepEqual([undefined, '', '0', '-2', 'abc', '99', '2.4'].map((id) => Isk.tourAt('tour', id)), [1, 1, 1, 1, 1, 5, 2]);
});

test('Next, Back, Skip and the start without an account', () => {
  const Isk = app({ host: 'study.example' });
  Isk.run('tourNext', {});
  Isk.run('tourTo', { dataset: { step: '4' } });
  Isk.run('tourSkip', {});
  Isk.run('tourBack', {});
  assert.deepEqual(Isk.went, ['#/tour/2', '#/tour/4', '#/tour/5', '#/tour/1']);
  assert.equal(Isk.state.welcomed, false, 'skipping leads to the last step, where one chooses how to go in');
});

test('who is logged in is not asked to log in, unless the password is needed again', () => {
  const disk = { iskwirrel: { version: 1, welcomed: true, toured: true } };
  for (const at of ['login', 'signup', 'forgot']) {
    assert.equal(app({ disk }).tourAt(at), at, 'somebody without an account');
    assert.equal(app({ disk: { ...disk, 'iskwirrel.account': me() }, keys: KEYS }).tourAt(at), null);
    assert.equal(app({ disk: { ...disk, 'iskwirrel.account': me({ lost: true }) }, keys: KEYS }).tourAt(at), at);
  }
});

test('all pages draw, with accounts and without', () => {
  for (const [host, keys] of [['localhost', null], ['study.example', null], ['study.example', KEYS]]) {
    const Isk = app({ host, keys });
    for (const at of [1, 2, 3, 4, 5, 'signup', 'login', 'forgot']) {
      const html = page(Isk, at);
      assert.doesNotMatch(html, /undefined|\[object|NaN|>null/, `${host} ${at}`);
      assert.ok(html.includes(`id="tour-${at}"`));
      assert.ok(Isk.views.tour.title({ at }));
    }
  }
});

test('the frame fits the step', () => {
  const Isk = app(), bar = (at) => page(Isk, at).replace(/[\s\S]*<nav class="tour-bar"/, '');
  Isk.views.tour.entered({ at: 1 });
  for (let at = 1; at <= 5; at++) {
    const html = bar(at);
    assert.equal((html.match(/data-do="tourTo" data-step=/g) || []).length, 5, 'a dot for each step');
    assert.match(html, new RegExp(`data-step="${at}" aria-current="step"`));
    assert.equal(/data-do="tourBack" hidden/.test(html), at === 1);
    assert.equal(/data-do="tourNext" hidden/.test(html), at === 1 || at === 5);
    assert.equal(/class="tour-skip"/.test(html), at < 5);
  }
});

test('what the pages promise about accounts is true for this website', () => {
  const closed = app({ host: 'study.example' }), open = app({ host: 'study.example', keys: KEYS }), own = app();
  assert.match(words(page(closed, 5)), /You do not need an account/);
  assert.doesNotMatch(words(page(closed, 3)), /All devices/);
  for (const at of ['signup', 'login', 'forgot']) {
    assert.match(words(page(closed, at)), /Not open yet/);
    assert.doesNotMatch(words(page(closed, at)), /keys\.js|README/, 'visitors cannot do anything about the keys');
    assert.doesNotMatch(words(page(open, at)), /Not open yet|keys\.js/);
    assert.match(words(page(own, at)), /keys\.js/, 'on your own computer it says what is missing');
  }
  assert.match(words(page(open, 5)), /free account/);
  assert.match(words(page(open, 3)), /All devices/);
});

test('a mistyped email address gets a hint, a good one does not', () => {
  const { mailHint } = app();
  assert.deepEqual(['ana@gmial.com', 'Ana@gmail.co ', 'ana@gmail.con', 'ana@yaho.com', 'ana@hotmial.com'].map(mailHint), ['ana@gmail.com', 'ana@gmail.com', 'ana@gmail.com', 'ana@yahoo.com', 'ana@hotmail.com']);
  for (const good of ['ana@gmail.com', 'ana@ymail.com', 'ana@up.edu.ph', 'ana@student.school.edu', 'ana', 'ana@', '@gmail.com', 'a@b@c', '']) assert.equal(mailHint(good), '', good);
});

test('the offer on Home comes only with something to save, and "No, thanks" is kept', () => {
  const state = { version: 1, welcomed: true, todos: [{ id: 't', title: 'Read', kind: 'task' }] };
  assert.equal(app({ disk: { iskwirrel: { version: 1, welcomed: true } }, keys: KEYS }).accountNotice(), null);
  assert.equal(app({ disk: { iskwirrel: state } }).accountNotice(), null, 'no accounts here');
  const Isk = app({ disk: { iskwirrel: state }, keys: KEYS });
  assert.match(words(Isk.accountNotice()), /Sign up/);
  Isk.run('noAccount', {});
  assert.equal(Isk.accountNotice(), null);
  assert.equal(JSON.parse(Isk.saved.get('iskwirrel')).noAccount, true);
  const fresh = Isk.cleanState(Isk.freshStart());
  assert.deepEqual([fresh.welcomed, fresh.toured, fresh.noAccount], [true, true, true], 'clearing everything does not bring the introduction back');
});
