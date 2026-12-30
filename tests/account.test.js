/* Accounts: signing up, logging in, and the same data on every device.
 * Firebase is played here by a small stand-in with the same addresses, answers and rules.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..'), read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((file) => file !== 'js/app.js').map((file) => new vm.Script(read(file), { filename: file }));

/** A stand-in for Firebase: people with passwords, and a database that follows rules.json. */
function firebase() {
  const people = new Map(), former = [], data = new Map(), sent = [];
  let count = 0;
  const server = { people, data, sent, down: false, open: true };
  const answer = (status, body) => ({ ok: status < 300, status, json: async () => { if (body === undefined) throw new Error('empty'); return JSON.parse(JSON.stringify(body)); } });
  const no = (message, status = 400, details = []) => answer(status, { error: { code: status, message, details } });
  const pass = (who) => `${who.uid}.${who.since}.${++count}`;
  const byPass = (text) => [...people.values(), ...former].find((p) => text.startsWith(`${p.uid}.`)); // a pass outlives a deleted account by up to an hour
  const inside = (who) => ({ localId: who.uid, email: who.email, idToken: pass(who), refreshToken: `${who.uid}/${who.since}`, expiresIn: '3600' });

  function accounts(what, { email = '', password, idToken, requestType }) {
    const key = email.toLowerCase(), who = people.get(key);
    if (what === 'signUp') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return no('INVALID_EMAIL');
      if (who) return no('EMAIL_EXISTS');
      if (password.length < 6) return no('WEAK_PASSWORD : Password should be at least 6 characters');
      people.set(key, { uid: `u${++count}`, email: key, password, since: 1 });
      return answer(200, inside(people.get(key)));
    }
    if (what === 'signInWithPassword') return who && who.password === password ? answer(200, inside(who)) : no('INVALID_LOGIN_CREDENTIALS');
    if (what === 'sendOobCode') { sent.push([requestType, email]); return who ? answer(200, { email }) : no('EMAIL_NOT_FOUND'); }
    if (what === 'delete') { const p = byPass(idToken); people.delete(p.email); former.push(p); return answer(200, {}); }
    return no('OTHER', 404);
  }

  function database(method, address, body) {
    const [, uid, rest] = address.pathname.match(/^\/users\/([^/]+)(.*)\.json$/), who = byPass(address.searchParams.get('auth')), mine = data.get(uid);
    sent.push([method, decodeURIComponent(rest), body ? body.length : 0]);
    if (!who || address.searchParams.get('auth').split('.')[1] !== String(who.since)) return answer(401, { error: 'Auth token is expired' });
    if (who.uid !== uid || !server.open) return answer(401, { error: 'Permission denied' });
    const steps = decodeURIComponent(rest).split('/').filter(Boolean);
    if (method === 'GET') { let at = mine; for (const step of steps) at = at === undefined || at === null ? null : at[step]; return answer(200, at === undefined ? null : at); }
    const news = method === 'PUT' ? {} : JSON.parse(JSON.stringify(mine || {})), change = JSON.parse(body);
    for (const [where, value] of Object.entries(change)) {
      const way = where.split('/'), last = way.pop();
      let at = news;
      for (const step of way) at = at[step] = at[step] || {};
      if (value === null) delete at[last]; else at[last] = value;
    }
    const rev = 'head/rev' in change ? change['head/rev'] : (change.head || {}).rev; // the rule is only asked when `rev` is written
    if (rev !== undefined && rev !== ((mine && mine.head.rev) || 0) + 1) return answer(401, { error: 'Permission denied' });
    data.set(uid, news);
    return answer(204);
  }

  server.fetch = async (url, { method = 'GET', body } = {}) => {
    if (server.down) throw new TypeError('Failed to fetch');
    const address = new URL(url);
    if (address.hostname === 'identitytoolkit.googleapis.com') return address.searchParams.get('key') === 'good' ? accounts(address.pathname.split(':')[1], JSON.parse(body)) : no('API key not valid. Please pass a valid API key.', 400, [{ reason: 'API_KEY_INVALID' }]);
    if (address.hostname === 'securetoken.googleapis.com') {
      const [uid, since] = JSON.parse(body).refresh_token.split('/'), who = [...people.values()].find((p) => p.uid === uid);
      return !who ? no('USER_NOT_FOUND') : String(who.since) !== since ? no('TOKEN_EXPIRED') : answer(200, { id_token: pass(who), refresh_token: `${uid}/${since}`, expires_in: '3600', user_id: uid });
    }
    return database(method, address, body);
  };
  return server;
}

/** One phone or computer with the app on it. `disk` is what its browser has saved. */
function device(server, { disk = new Map(), keys = { apiKey: 'good', databaseURL: 'https://db.example/' }, time = 0 } = {}) {
  const nothing = () => {}, listeners = {};
  class Clock extends Date { constructor(...given) { if (given.length) super(...given); else super(Date.now() + time); } static now() { return Date.now() + time; } }
  const page = {
    document: { addEventListener: nothing, querySelector: () => null, getElementById: () => null, documentElement: { classList: { contains: () => true, toggle: nothing }, dataset: {} } },
    addEventListener: (type, run) => { (listeners[type] = listeners[type] || []).push(run); }, setTimeout: () => 0, clearTimeout: nothing, setInterval: nothing, scrollTo: nothing, innerWidth: 1280, console: { ...console, error: nothing },
    matchMedia: () => ({ matches: false, addEventListener: nothing }), CSS: { supports: () => true }, navigator: { userAgent: '' }, location: { hash: '', protocol: 'https:' }, Date: Clock,
    sessionStorage: { getItem: () => null, setItem: nothing }, fetch: server.fetch, AbortController,
    localStorage: { getItem: (key) => (disk.has(key) ? disk.get(key) : null), setItem: (key, value) => { disk.set(key, String(value)); }, removeItem: (key) => disk.delete(key) },
  };
  page.window = page;
  vm.createContext(page);
  for (const script of scripts) script.runInContext(page);
  const { Isk } = page;
  Isk.KEYS = keys;
  Isk.render = Isk.applySettings = Isk.toast = nothing;
  Isk.load();
  Isk.startSync();
  Isk.disk = disk;
  return Isk;
}

const plain = (x) => JSON.parse(JSON.stringify(x));
const problem = (work) => work.then(() => 'none', (error) => error.problem || String(error));
/** The data of a student, without what belongs to a device. */
const data = (Isk) => { const { settings, toured, welcomed, noAccount, sample, ...rest } = plain(Isk.cleanState(Isk.state)); return rest; };
const full = (Isk, name = 'Ana') => ({ ...Isk.sampleData(name), sample: false, attempts: [{ id: 'a1', from: 'reviewer', fromId: 'r1', title: 'The cell', got: 8, points: 10, at: 1700000000000 }], days: { '2026-12-01': 3 } });
const ana = ['ana@example.com', 'correct horse'];

/** A phone with an account and a lot in it, and a laptop where the same student has logged in. */
async function two(change = (data) => data) {
  const server = firebase(), phone = device(server);
  phone.state = phone.cleanState(change(full(phone)));
  await phone.enter(await phone.signUp(...ana), { take: true });
  const laptop = device(server);
  await laptop.enter(await laptop.logIn(...ana));
  return { server, phone, laptop, both: async () => { await phone.saveOnline(true); await laptop.saveOnline(true); await phone.saveOnline(true); } };
}

test('everything can be cut into pieces and put together again', () => {
  const Isk = device(firebase()), { cut, glue } = Isk.syncParts;
  const before = Isk.cleanState({ ...full(Isk), quizzes: [{ id: 'q', title: 'Old one', questions: [{ id: 'x', type: 'truefalse', prompt: 'Ice floats.', correct: true }] }], archive: [{ id: 'old', name: '1st sem', at: 5, classes: [{ id: 'k', days: [2], start: '07:00', end: '08:00', subject: 'Art', color: 'sky' }] }], settings: { days: 'joined', theme: 'dark', quizCount: 20 } });
  const pieces = cut(before), again = glue(pieces, Isk.cleanState({ welcomed: true, setupHidden: true }));
  assert.deepEqual(cut(again), pieces, 'the same pieces come out of it');
  const { settings, ...rest } = plain(again), { settings: old, ...mine } = plain(before);
  assert.deepEqual(rest, mine);
  assert.deepEqual([settings.days, settings.quizCount, settings.theme], ['joined', 20, 'auto'], 'how it looks belongs to the device');
  assert.ok(Object.keys(pieces).every((key) => /^[\w:-]+$/.test(key)), 'names that the database takes');
  // A quiz changes how well the terms are known. That is a small piece, and the long lesson does not travel again.
  again.reviewers[0].cards[0].streak += 1;
  assert.deepEqual(Object.keys(pieces).filter((key) => cut(again)[key] !== pieces[key]), ['marks:r1']);
  assert.ok(pieces['marks:r1'].length < pieces['reviewers:r1'].length / 5);
});

test('signing up takes the work on this device along, and it is the same on the next one', async () => {
  const server = firebase(), phone = device(server);
  phone.state = phone.cleanState(full(phone));
  assert.equal(phone.whatIsHere(), '6 classes, 2 reviewers and 4 to-dos');
  await phone.enter(await phone.signUp(...ana), { take: true, name: 'Ana Cruz' });
  assert.equal(phone.account().email, ana[0]);
  assert.equal(phone.unsaved(), false);
  assert.equal(phone.savedOnline().state, 'saved');
  assert.ok(![...phone.disk.values()].join().includes(ana[1]), 'the password is not on the disk');

  const laptop = device(server);
  await laptop.enter(await laptop.logIn(...ana));
  assert.deepEqual(data(laptop), data(phone), 'everything, in the same order');
  assert.equal(laptop.state.name, 'Ana Cruz');
  assert.equal(laptop.state.welcomed, true);

  // Opened again: still logged in, and nothing has to be sent.
  const later = device(server, { disk: laptop.disk });
  assert.equal(later.account().email, ana[0]);
  server.sent.length = 0;
  await later.saveOnline();
  assert.deepEqual(server.sent, [], 'nothing has changed, so nothing is asked');
  await later.saveOnline(true);
  assert.deepEqual(server.sent, [['GET', '/head/rev', 0]], 'a look costs one tiny question');
});

test('what was read from a file and is not saved yet stays on its device', async () => {
  const server = firebase(), phone = device(server), draft = { id: 'd', kind: 'lesson', reviewers: [{ id: 'n', title: 'Not saved yet', cards: [{ id: 'k', term: 'Secret term', meaning: 'x' }] }] };
  phone.state = phone.cleanState({ ...full(phone), draft });
  await phone.enter(await phone.signUp(...ana), { take: true });
  assert.ok(!JSON.stringify([...server.data.values()]).includes('Secret term'));
  const laptop = device(server);
  laptop.state = laptop.cleanState({ draft: { ...draft, id: 'e' } });
  await laptop.enter(await laptop.logIn(...ana));
  phone.update((s) => { s.name = 'Ana C.'; });
  await phone.saveOnline(true);
  await laptop.saveOnline(true);
  assert.deepEqual([phone, laptop].map((one) => [one.state.name, one.state.draft && one.state.draft.id]), [['Ana C.', 'd'], ['Ana C.', 'e']], 'each still has its own');
});

test('a change travels alone, and arrives on the other device', async () => {
  const { server, phone, laptop } = await two();
  server.sent.length = 0;
  phone.update((s) => { s.todos.push({ id: 'new', title: 'Bring calculator', kind: 'task', subjectId: 'math', due: null, time: null, done: false, doneAt: null }); });
  assert.equal(phone.unsaved(), true);
  await phone.saveOnline();
  assert.deepEqual(server.sent.map(([method]) => method), ['PATCH']);
  assert.ok(server.sent[0][2] < 700, `${server.sent[0][2]} letters`);
  server.sent.length = 0;
  await laptop.saveOnline(true);
  assert.deepEqual(server.sent.map(([method, where]) => `${method} ${where}`), ['GET /head/rev', 'GET /head', 'GET /items/order', 'GET /items/todos:new']);
  assert.deepEqual(data(laptop), data(phone));
  // And away again.
  laptop.update((s) => { s.todos = s.todos.filter((t) => t.id !== 'new'); s.classes[0].room = 'Rm 999'; });
  await laptop.saveOnline();
  await phone.saveOnline(true);
  assert.equal(phone.find('todos', 'new'), null);
  assert.equal(phone.state.classes[0].room, 'Rm 999');
  assert.deepEqual(data(laptop), data(phone));
});

test('two devices without internet: what was done on both is kept', async () => {
  const { server, phone, laptop, both } = await two();
  server.down = true;
  phone.update((s) => { s.name = 'Ana C.'; s.todos.push({ id: 'p', title: 'From the phone', kind: 'task' }); s.reviewers[0].cards[0].streak = 7; s.reviewers[0].studiedAt = 1800000000000; });
  laptop.update((s) => { s.todos.push({ id: 'l', title: 'From the laptop', kind: 'task' }); s.classes = s.classes.filter((c) => c.id !== 'c6'); s.reviewers[1].title = 'New title'; s.reviewers[1].updatedAt += 1; });
  assert.equal(await phone.saveOnline(), false);
  assert.equal(await laptop.saveOnline(), false);
  assert.equal(phone.savedOnline().state, 'waiting');
  server.down = false;
  await both();
  for (const one of [phone, laptop]) {
    assert.equal(one.state.name, 'Ana C.');
    assert.ok(one.find('todos', 'p') && one.find('todos', 'l'));
    assert.equal(one.find('classes', 'c6'), null);
    assert.equal(one.state.reviewers.find((r) => r.title === 'New title').cards.length > 5, true);
    assert.equal(one.find('reviewers', 'r1').cards[0].streak, 7);
    assert.equal(one.unsaved(), false);
  }
  assert.deepEqual(data(laptop), data(phone));
});

test('the same lesson edited on both: the newer one stays, the other one is kept as a copy', async () => {
  const { phone, laptop, both } = await two();
  phone.update((s) => { s.reviewers[0].notes += '\nWritten on the phone.'; s.reviewers[0].updatedAt = 1900000000000; });
  laptop.update((s) => { s.reviewers[0].notes += '\nWritten on the laptop.'; s.reviewers[0].updatedAt = 1900000000500; });
  await both();
  assert.deepEqual(data(laptop), data(phone));
  const texts = phone.state.reviewers.map((r) => [r.title, r.notes.split('\n').pop()]);
  assert.ok(texts.some(([title, end]) => title === 'The cell and its parts' && end === 'Written on the laptop.'), JSON.stringify(texts));
  assert.ok(texts.some(([title, end]) => title === 'The cell and its parts (copy)' && end === 'Written on the phone.'));
  assert.equal(texts.length, 3);
});

test('what one device deletes and the other one changes stays', async () => {
  const { phone, laptop, both } = await two();
  phone.update((s) => { s.reviewers = s.reviewers.filter((r) => r.id !== 'r1'); s.todos = s.todos.filter((t) => t.id !== 't1'); });
  laptop.update((s) => { s.reviewers.find((r) => r.id === 'r1').title = 'Still needed'; });
  await both();
  assert.equal(phone.find('reviewers', 'r1').title, 'Still needed');
  assert.equal(laptop.find('todos', 't1'), null, 'and what only was deleted is gone');
  assert.deepEqual(data(laptop), data(phone));
});

test('a subject stays while something still uses it', async () => {
  const { phone, laptop, both } = await two((d) => ({ ...d, subjects: [...d.subjects, { id: 'art', name: 'Art', color: 'sun' }] }));
  phone.dropUnusedSubjects();
  phone.update(() => {});
  laptop.update((s) => { s.classes.push({ id: 'art1', subjectId: 'art', days: [6], start: '15:00', end: '16:00', room: '', teacher: '' }); });
  await laptop.saveOnline();
  await both();
  for (const one of [phone, laptop]) assert.equal(one.subject(one.find('classes', 'art1').subjectId).name, 'Art');
  assert.deepEqual(data(laptop), data(phone));
});

test('logging in where there is work already: it joins, and nothing is there twice', async () => {
  const { server, phone } = await two();
  const tablet = device(server);
  tablet.state = tablet.cleanState({ name: 'A.', welcomed: true, subjects: [{ id: 'zz', name: 'math', color: 'sun', code: 'MATH 1' }, { id: 'yy', name: 'Music', color: 'sun' }],
    classes: [{ id: 'same', subjectId: 'zz', days: [5, 3, 1], start: '08:00', end: '09:30' }, { id: 'own', subjectId: 'yy', days: [6], start: '13:00', end: '14:00' }], todos: [{ id: 'mine', title: 'Practice', subjectId: 'zz' }] });
  await tablet.enter(await tablet.logIn(...ana), { take: true });
  await phone.saveOnline(true);
  assert.deepEqual(data(tablet), data(phone));
  assert.equal(phone.state.name, 'Ana', 'the account knows the name');
  assert.equal(phone.state.subjects.filter((s) => s.name.toLowerCase() === 'math').length, 1);
  assert.equal(phone.state.classes.length, 7, 'six of the account and the one that is new');
  assert.equal(phone.subject(phone.find('todos', 'mine').subjectId).name, 'Math');
  assert.equal(phone.subject('math').code, 'MATH 1');
});

test('logging in on the phone of somebody else: their work waits, and comes back', async () => {
  const { server } = await two(), theirs = device(server);
  theirs.update((s) => Object.assign(s, { name: 'Ben', welcomed: true, todos: [{ id: 'ben', title: 'Feed the dog', kind: 'task', subjectId: null, due: null, time: null, done: false, doneAt: null }] }));
  const before = data(theirs);
  await theirs.enter(await theirs.logIn(...ana), { take: false });
  assert.equal(theirs.find('todos', 'ben'), null);
  assert.equal(theirs.state.classes.length, 6);
  assert.equal(theirs.putAside(), true);
  theirs.logOut();
  assert.deepEqual(data(theirs), before);
  assert.equal(theirs.state.welcomed, true);
  assert.equal(theirs.account(), null);
  assert.equal(theirs.putAside(), false);
  assert.ok(![...theirs.disk.values()].join().includes('Ms. Reyes'), 'nothing of Ana is left behind');
});

test('logging out leaves nothing behind, unless a copy is wanted', async () => {
  const { phone, laptop } = await two();
  phone.logOut();
  assert.deepEqual([phone.state.classes.length, phone.state.reviewers.length, phone.state.name], [0, 0, '']);
  assert.deepEqual([phone.state.toured, phone.state.welcomed], [true, false], 'the introduction does not come again');
  const before = data(laptop);
  laptop.logOut(true);
  assert.deepEqual(data(laptop), before);
  // And what is changed now stays here.
  laptop.update((s) => { s.classes = []; });
  assert.equal(await laptop.saveOnline(true), false);
  const again = device(laptop.server || { fetch: async () => { throw new Error('nobody asks'); } }, { disk: laptop.disk });
  assert.equal(again.account(), null);
});

test('what can go wrong is said in a word that the screens know', async () => {
  const server = firebase(), Isk = device(server);
  await Isk.signUp(...ana);
  assert.equal(await problem(Isk.signUp(...ana)), 'taken');
  assert.equal(await problem(Isk.signUp('ana', 'long enough')), 'email');
  assert.equal(await problem(Isk.signUp('b@example.com', '12345')), 'weak');
  assert.equal(await problem(Isk.logIn(ana[0], 'nope')), 'wrong');
  assert.equal(await problem(Isk.logIn('nobody@example.com', 'nope')), 'wrong');
  assert.equal(await problem(Isk.forgotPassword('nobody@example.com')), 'none', 'who has an account is nobody else’s business');
  await Isk.forgotPassword(ana[0]);
  assert.deepEqual(server.sent.pop(), ['PASSWORD_RESET', ana[0]]);
  server.down = true;
  assert.equal(await problem(Isk.logIn(...ana)), 'offline');
  server.down = false;
  assert.equal(await problem(device(server, { keys: { apiKey: 'typo', databaseURL: 'https://db.example' } }).logIn(...ana)), 'setup');
  // The rules are not published yet: nobody gets in, and nothing on the device has changed.
  server.open = false;
  Isk.state = Isk.cleanState(full(Isk));
  const before = data(Isk);
  assert.equal(await problem(Isk.enter(await Isk.logIn(...ana), { take: true })), 'setup');
  assert.deepEqual([Isk.account(), data(Isk)], [null, before]);
  const without = device(server, { keys: { apiKey: '', databaseURL: '' } });
  assert.equal(without.accountsOn(), false);
});

test('a new password logs the other devices out, and their work waits for it', async () => {
  const { server, phone, laptop } = await two();
  Object.assign(server.people.get(ana[0]), { password: 'new password', since: 2 });
  laptop.update((s) => { s.todos.push({ id: 'w', title: 'Not lost', kind: 'task' }); });
  assert.equal(await laptop.saveOnline(), false);
  assert.equal(laptop.account().lost, true);
  assert.equal(laptop.savedOnline().state, 'login');
  assert.ok(laptop.find('todos', 'w'));
  assert.equal(await problem(laptop.logIn(...ana)), 'wrong');
  await laptop.enter(await laptop.logIn(ana[0], 'new password'));
  assert.equal(laptop.account().lost, false);
  await phone.enter(await phone.logIn(ana[0], 'new password'));
  assert.ok(phone.find('todos', 'w'));
  assert.deepEqual(data(laptop), data(phone));
});

test('a pass that is too old is replaced by itself', async () => {
  const { server, phone } = await two();
  phone.keepAccount({ token: `${phone.account().uid}.0.0` });
  phone.update((s) => { s.name = 'Later'; });
  assert.equal(await phone.saveOnline(), true);
  assert.equal(JSON.parse(server.data.get(phone.account().uid).items.me).name, 'Later');
  // A clock that is wrong does not matter either.
  const old = device(server, { disk: phone.disk, time: -400 * 864e5 });
  assert.equal(await old.saveOnline(true), true);
});

test('a deleted account leaves no data online, and other devices do not bring it back', async () => {
  const { server, phone, laptop } = await two(), { uid } = phone.account(), old = [...laptop.disk];
  assert.equal(await problem(phone.closeAccount('wrong one')), 'wrong');
  assert.ok(phone.account());
  await phone.closeAccount(ana[1]);
  assert.deepEqual(Object.keys(server.data.get(uid)), ['head']);
  assert.deepEqual(Object.keys(server.data.get(uid).head).sort(), ['gone', 'rev']);
  assert.equal(server.people.size, 0);
  assert.deepEqual([phone.account(), phone.state.classes.length], [null, 6], 'the device keeps its copy');
  laptop.update((s) => { s.name = 'Changed'; });
  assert.equal(await laptop.saveOnline(), false);
  assert.equal(laptop.account(), null);
  assert.deepEqual(Object.keys(server.data.get(uid)), ['head']);
  // Also when its pass has run out.
  const third = device(server, { disk: new Map(old) });
  third.keepAccount({ until: 0 });
  assert.equal(await third.saveOnline(true), false);
  assert.equal(third.account(), null);
  // The same address can start again.
  await phone.enter(await phone.signUp(...ana), { take: true });
  assert.equal(phone.unsaved(), false);
});

test('when the database was emptied by hand, a device puts its work there again', async () => {
  const { server, phone } = await two(), { uid } = phone.account(), before = data(phone);
  server.data.delete(uid);
  assert.equal(await phone.saveOnline(true), true);
  assert.deepEqual(data(phone), before);
  const fresh = device(server);
  await fresh.enter(await fresh.logIn(...ana));
  assert.deepEqual(data(fresh), before);
});

test('the sample data never goes online, and nobody reads what belongs to others', async () => {
  const { server, phone } = await two(), other = device(server);
  other.state = other.cleanState(other.sampleData('Guest'));
  assert.equal(other.whatIsHere(), '');
  await other.enter(await other.signUp('ben@example.com', 'another one'), { take: true });
  assert.deepEqual([other.state.classes.length, other.state.sample, other.state.name], [0, false, '']);
  // Ben asks for Ana's data with his own pass.
  const answer = await server.fetch(`https://db.example/users/${phone.account().uid}/items.json?auth=${await other.pass()}`);
  assert.equal(answer.status, 401);
});

test('rules.json: only the owner reads and writes, and only the next number is taken', () => {
  const { rules } = JSON.parse(read('js/account/rules.json'));
  assert.deepEqual(Object.keys(rules), ['users'], 'everything else is closed');
  const one = rules.users.$uid;
  for (const right of ['.read', '.write']) assert.equal(one[right], 'auth != null && auth.uid === $uid');
  assert.match(one.head.rev['.validate'], /=== \(data\.exists\(\) \? data\.val\(\) : 0\) \+ 1$/);
  assert.equal(one.$other['.validate'], false);
});
