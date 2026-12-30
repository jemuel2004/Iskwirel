/* Before anything is saved: what was read from a file waits on a page of its own until it was checked.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..'), read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((file) => file !== 'js/app.js').map((file) => new vm.Script(read(file), { filename: file }));

/** The app on a page without a browser. `disk` is what is saved. It remembers where it went, what it said and what it opened. */
function app(state, disk = new Map()) {
  const nothing = () => {};
  const page = {
    document: { addEventListener: nothing, removeEventListener: nothing, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, documentElement: { classList: { contains: () => true, toggle: nothing }, dataset: {} } },
    addEventListener: nothing, setTimeout: () => 1, clearTimeout: nothing, setInterval: nothing, scrollTo: nothing, scrollY: 0, innerWidth: 393, innerHeight: 790,
    matchMedia: () => ({ matches: false, addEventListener: nothing }), CSS: { supports: () => true }, navigator: { userAgent: '' }, location: { hash: '', protocol: 'file:' },
    sessionStorage: { getItem: () => null, setItem: nothing, removeItem: nothing },
    localStorage: { getItem: (key) => (disk.has(key) ? disk.get(key) : null), setItem: (key, value) => { disk.set(key, String(value)); }, removeItem: (key) => disk.delete(key) },
  };
  page.window = page;
  vm.createContext(page);
  for (const script of scripts) script.runInContext(page);
  const { Isk } = page;
  Object.assign(Isk, { went: [], render: nothing, applySettings: nothing, readLife: nothing, closeSheet: nothing, refreshSheet: nothing });
  Isk.go = (hash) => { Isk.went.push(hash); };
  Isk.toast = (said, { undo } = {}) => { Isk.said = said; Isk.undo = undo; };
  Isk.openSheet = (draw) => { Isk.sheet = draw; };
  Isk.openClass = (given) => { Isk.form = given; };
  if (state) Isk.state = Isk.cleanState({ welcomed: true, ...state }); else Isk.load();
  return Isk;
}

const words = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const plain = (x) => JSON.parse(JSON.stringify(x));
const page = (Isk) => { Isk.views.check.entered({}); return String(Isk.views.check.render({})); };
const press = (Isk, name, id, more) => Isk.run(name, { dataset: { id }, ...more });
const later = () => new Promise((done) => setImmediate(done));

const CLASSES = [
  { subject: 'Biology', code: 'BIO 101', days: [1, 4], start: '08:00', end: '09:30', room: 'Rm 2', teacher: 'Ms. Cruz', sure: true },
  { subject: 'English', code: '', days: [2], start: '10:00', end: '11:00', room: '', teacher: '', sure: true },
  { subject: 'Filipino', code: '', days: [3], start: '13:00', end: '14:00', room: 'Rm 5', teacher: '', sure: false },
];
const picture = (more) => ({ classes: plain(CLASSES), missed: [{ subject: 'Math', days: [5], start: null, end: null, room: '' }], blurry: false, ...more });
const CELLS = { title: 'The Cell', notes: '# The cell\nAll living things are made of cells.', about: ['Biology'], name: 'cells.pdf', cut: '', blurry: false, photos: [], cards: [
  { term: 'Nucleus', meaning: 'holds the DNA of the cell', topic: 'The cell' }, { term: 'Ribosome', meaning: 'makes the proteins', topic: 'The cell' }, { term: 'Cell membrane', meaning: 'controls what enters and leaves', topic: 'The cell' },
] };
const PLANTS = { ...CELLS, title: 'Plants', name: '2 pictures', about: [], notes: '', photos: [{}], cards: [{ term: 'Chloroplast', meaning: 'makes food from sunlight', topic: '' }] };

/** Reads it, and opens the page. */
function check(Isk, kind, found) {
  const draft = Isk.draftFrom(kind, found);
  Isk.toCheck(draft, []);
  return draft;
}

test('a schedule from a picture is shown first, and on the calendar only after "Save"', async () => {
  const Isk = app({ name: 'Ana' });
  check(Isk, 'schedule', picture());
  assert.deepEqual(Isk.went, ['#/check']);
  assert.equal(Isk.state.classes.length, 0, 'nothing is saved by itself');
  const shown = words(page(Isk));
  for (const text of ['Not saved yet', 'Check your schedule', 'I found 3 classes. Fix what is wrong, then save.', 'Please check 2', 'Hard to read. Is it right?', 'I could not read its time.', 'Looks good 2', 'One class is not complete and will be left out.', 'Discard Save 3 classes']) assert.ok(shown.includes(text), `"${text}" is not in: ${shown}`);
  // The other pages say that it waits.
  assert.match(words(Isk.views.schedule.render({})), /Your new schedule is not saved yet .*Check it/);
  assert.match(words(Isk.views.home.render({})), /Your new schedule is not saved yet\. Check it/);
  assert.doesNotMatch(words(Isk.views.reviewers.render({})), /not saved yet/, 'a schedule has nothing to do with this page');

  press(Isk, 'checkSave');
  await later();
  assert.deepEqual(plain(Isk.state.classes.map((c) => [Isk.className(c), c.days, c.start, c.end, c.room])), [['Biology', [1, 4], '08:00', '09:30', 'Rm 2'], ['English', [2], '10:00', '11:00', ''], ['Filipino', [3], '13:00', '14:00', 'Rm 5']]);
  assert.equal(Isk.subject(Isk.state.classes[0].subjectId).code, 'BIO 101');
  assert.deepEqual([Isk.state.draft, Isk.went.pop(), Isk.said], [null, '#/schedule', '3 classes saved.']);
  // Undo leads back to the page, with nothing lost.
  Isk.undo();
  assert.deepEqual([Isk.state.classes.length, Isk.state.subjects.length, Isk.state.draft.classes.length, Isk.went.pop()], [0, 0, 3, '#/check']);
});

test('what is wrong in a schedule can be fixed, taken out or added', () => {
  const Isk = app({});
  check(Isk, 'schedule', picture());
  const names = () => Isk.state.draft.classes.map((c) => c.subject), id = (name) => Isk.state.draft.classes.find((c) => c.subject === name).id;
  press(Isk, 'checkRight', id('Filipino'));
  assert.match(words(page(Isk)), /Please check 1 Math Fri .* Looks good 3/);
  // One whose time could not be read: the form has what is known, and then it is complete.
  press(Isk, 'checkMissed', Isk.state.draft.missed[0].id);
  assert.deepEqual([Isk.form.subject, plain(Isk.form.days), Isk.form.lost], ['Math', [5], 'time']);
  Isk.form.save({ subject: 'Math', code: '', color: '', days: [5], start: '07:00', end: '08:30', room: '', teacher: '' });
  assert.deepEqual([names().sort().join(), Isk.state.draft.missed.length], ['Biology,English,Filipino,Math', 0]);
  press(Isk, 'checkEdit', id('English'));
  Isk.form.save({ subject: 'Englisch', code: '', color: '', days: [2, 5], start: '10:00', end: '11:00', room: 'Lab', teacher: '' });
  assert.deepEqual(plain(Isk.state.draft.classes.find((c) => c.subject === 'Englisch').days), [2, 5]);
  press(Isk, 'checkDrop', id('Biology'));
  assert.deepEqual([names().includes('Biology'), Isk.said], [false, 'Biology removed.']);
  Isk.undo();
  assert.equal(names().includes('Biology'), true);
  press(Isk, 'checkAdd');
  Isk.form.save({ subject: 'Art', code: '', color: '', days: [6], start: '09:00', end: '10:00', room: '', teacher: '' });
  assert.match(words(page(Isk)), /I found 5 classes\. .*Your classes 5 .*Save 5 classes/);
  assert.equal(Isk.state.classes.length, 0, 'still nothing is saved');
});

test('several that were hard to read: one tap says that all are right, and the schedule asks no more', async () => {
  const Isk = app({}), unsure = CLASSES.map((c) => ({ ...c, sure: false })), waiting = () => Isk.state.draft.classes.filter((c) => c.check).length;
  check(Isk, 'schedule', picture({ classes: unsure }));
  assert.match(words(page(Isk)), /Please check 4 Yes to all /);
  press(Isk, 'checkAllRight');
  assert.equal(waiting(), 0);
  assert.match(words(page(Isk)), /Please check 1 Math Fri .* Looks good 3/, 'one that is not complete still needs its time');
  Isk.undo();
  assert.equal(waiting(), 3);
  press(Isk, 'checkSave');
  await later();
  // Who saves without an answer finds a small mark on the class, and can answer there.
  const schedule = String(Isk.views.schedule.render({}));
  assert.equal(schedule.match(/class="check-mark"/g).length, 4, 'one of the three is on two days');
  assert.doesNotMatch(schedule, /class="notice/);
  press(Isk, 'showClass', Isk.state.classes[0].id);
  assert.match(words(Isk.sheet()), /This one was hard to read in your picture\. Is it right\? Yes/);
});

test('more classes join the old ones, and a new schedule puts them into the archive', async () => {
  const old = { subjects: [{ id: 's', name: 'Biology', color: 'plum' }], classes: [{ id: 'c', subjectId: 's', days: [1, 4], start: '08:00', end: '09:30', room: 'Rm 2' }] };
  for (const [choice, said, classes, archive] of [['keep', '2 classes saved.', 3, 0], ['archive', '3 classes saved. Your old schedule is under Manage.', 3, 1]]) {
    const Isk = app(old);
    check(Isk, 'schedule', picture({ missed: [] }));
    assert.equal(Isk.state.draft.old, 'keep', 'one of them is there already, so it is more of the same');
    assert.match(words(page(Isk)), /You have 1 class on your schedule now.* On your schedule already 1 Biology .*Save 2 classes/);
    Isk.run('checkOld', { value: choice });
    press(Isk, 'checkSave');
    await later();
    assert.deepEqual([Isk.said, Isk.state.classes.length, Isk.state.archive.length], [said, classes, archive]);
    assert.equal(Isk.subject(Isk.state.classes[0].subjectId).color, 'plum', 'a subject keeps its color');
  }
  const Isk = app(old);
  assert.equal(Isk.draftFrom('schedule', { classes: [CLASSES[0]], missed: [], blurry: false }), null, 'nothing new, so there is nothing to check');
  assert.equal(Isk.draftFrom('schedule', { classes: CLASSES.slice(1), missed: [], blurry: false }).old, 'archive', 'all of it is new');
});

test('a lesson can be read and fixed before it is among the reviewers', () => {
  const Isk = app({ subjects: [{ id: 'b', name: 'Biology', color: 'berry' }], todos: [{ id: 't', title: 'Read', subjectId: 'b' }] });
  check(Isk, 'lesson', { made: [CELLS], skipped: [{ name: 'locked.pdf', problem: 'password' }] });
  assert.equal(Isk.state.reviewers.length, 0);
  const mine = () => Isk.state.draft.reviewers[0], terms = () => mine().cards.map((c) => c.term).join();
  const shown = words(page(Isk));
  for (const text of ['Check your reviewer', 'I found 3 key terms.', 'locked.pdf was left out: locked with a password.', 'From cells.pdf', 'Save reviewer']) assert.ok(shown.includes(text), `"${text}" is not in: ${shown}`);
  assert.equal(mine().subject, 'Biology', 'the subject it is about');

  // The terms had no id in the file. Each needs its own, or one button would work for all of them.
  assert.equal(new Set(mine().cards.map((c) => c.id)).size, 3);
  Isk.run('checkPart', { dataset: { value: 'terms' } });
  assert.match(words(page(Isk)), /Nucleus holds the DNA of the cell Edit Remove/);
  press(Isk, 'checkDropTerm', mine().cards[1].id);
  assert.deepEqual([terms(), Isk.said], ['Nucleus,Cell membrane', '"Ribosome" removed.']);
  Isk.undo();
  assert.equal(terms(), 'Nucleus,Ribosome,Cell membrane');
  const type = (field, value) => Isk.run('checkTermField', { dataset: { field }, value });
  press(Isk, 'checkTerm', mine().cards[0].id);
  type('term', ' The nucleus ');
  Isk.run('checkTermDone', {});
  press(Isk, 'checkTerm');
  type('term', 'Cytoplasm'); type('meaning', 'the fluid that fills the cell');
  Isk.run('checkTermDone', {});
  assert.equal(terms(), 'The nucleus,Ribosome,Cell membrane,Cytoplasm');
  assert.equal(mine().cards[3].topic, 'The cell', 'a new one stands with the last ones');
  Isk.run('checkTitle', { value: 'Cells, chapter 3' });

  press(Isk, 'checkSave');
  const [r] = Isk.state.reviewers;
  assert.deepEqual([r.title, r.from, r.subjectId, r.cards.length, Isk.state.draft, Isk.went.pop(), Isk.said], ['Cells, chapter 3', 'cells.pdf', 'b', 4, null, `#/reviewers/${r.id}`, 'Reviewer saved.']);
  Isk.undo();
  assert.deepEqual([Isk.state.reviewers.length, mine().title], [0, 'Cells, chapter 3']);
});

test('several lessons: each can be looked at and left out, and a quiz goes on to "How long?"', () => {
  const Isk = app({});
  check(Isk, 'lesson', { made: [CELLS, PLANTS], skipped: [] });
  assert.match(words(page(Isk)), /Check your reviewers .*I made 2 reviewers\..* The Cell Plants .*Save all 2/);
  const [cells, plants] = Isk.state.draft.reviewers;
  assert.deepEqual([cells.photos, plants.photos], [false, true], 'only what was read from pictures is compared with them');
  press(Isk, 'checkOpen', plants.id);
  assert.match(page(Isk), /value="Plants"/);
  press(Isk, 'checkLeaveOut', plants.id);
  assert.match(words(page(Isk)), /Check your reviewer .*Save reviewer/);
  Isk.undo();
  press(Isk, 'checkSave');
  assert.deepEqual([Isk.state.reviewers.map((r) => r.title).join(), Isk.went.pop(), Isk.said], ['The Cell,Plants', '#/reviewers', '2 reviewers saved.']);

  const other = app({});
  check(other, 'quiz', { made: [CELLS], skipped: [] });
  assert.match(words(page(other)), /Save and quiz me/);
  press(other, 'checkSave');
  assert.equal(other.went.pop(), '#/quizzes');
  assert.match(words(other.sheet()), /Quiz: The Cell .*How long\?/);
});

test('"Discard" leaves everything as it was, and can be undone', () => {
  const Isk = app({ todos: [{ id: 't', title: 'Read' }] }), before = plain(Isk.state);
  check(Isk, 'lesson', { made: [CELLS], skipped: [] });
  Isk.run('checkTitle', { value: 'Mine' });
  press(Isk, 'checkDiscard');
  assert.deepEqual(plain(Isk.state), before);
  assert.deepEqual([Isk.went.pop(), Isk.said], ['#/reviewers', 'Discarded. Nothing was saved.']);
  Isk.undo();
  assert.deepEqual([Isk.state.draft.reviewers[0].title, Isk.went.pop()], ['Mine', '#/check']);
});

test('it waits on this device: it is there after a refresh, but not in a backup', () => {
  const disk = new Map(), Isk = app(null, disk);
  Isk.update((s) => { s.welcomed = true; });
  const draft = check(Isk, 'schedule', picture());
  let file = '';
  Isk.download = (name, text) => { file = text; };
  Isk.backup();
  assert.ok(file.includes('"iskwirrel"') && !file.includes('Filipino'), file);
  const again = app(null, disk);
  assert.deepEqual(plain(again.state.draft), plain(draft));
  assert.match(words(page(again)), /I found 3 classes/);
});

test('logging out says it when an upload that is not saved yet would be lost', () => {
  const Isk = app({ name: 'Ana' }), asked = () => { Isk.run('askLogOut', {}); return words(Isk.sheet()); };
  Isk.KEYS = { apiKey: 'k', databaseURL: 'https://db.example' };
  Isk.keepAccount({ uid: 'u', email: 'ana@example.com', refresh: 'r' });
  Isk.unsaved = () => false;
  assert.doesNotMatch(asked(), /lost/);
  check(Isk, 'lesson', { made: [CELLS, PLANTS], skipped: [] });
  assert.match(asked(), /Your 2 new reviewers are not saved yet and would be lost\. Check it first , or leave a copy here\. Leave a copy on this device/);
  // Where somebody else's work waits, there is no copy to leave.
  Isk.putAside = () => true;
  assert.match(asked(), /would be lost\. Check it first \. What was here before you logged in comes back\./);
});

test('a backup is shown before it takes the place of what is here', async () => {
  const Isk = app({ name: 'Ana', todos: [{ id: 't', title: 'Read' }] }), file = (data) => ({ files: [{ text: async () => JSON.stringify(data) }], value: 'x' });
  check(Isk, 'lesson', { made: [CELLS], skipped: [] });
  Isk.run('restore', file({ app: 'iskwirrel', data: { name: 'Ben', classes: [{ id: 'c', days: [1], start: '08:00', end: '09:00' }], reviewers: [{ title: 'One' }, { title: 'Two' }] } }));
  await later();
  assert.equal(words(Isk.sheet()), 'Restore this backup? 1 class 2 reviewers It takes the place of everything you have on this device now. Cancel Restore');
  assert.deepEqual([Isk.state.name, Isk.state.todos.length], ['Ana', 1], 'nothing has changed yet');
  Isk.run('restoreNow');
  assert.deepEqual([Isk.state.name, Isk.state.classes.length, Isk.state.reviewers.length, Isk.state.todos.length, Isk.state.draft.reviewers.length], ['Ben', 1, 2, 0, 1]);
  Isk.sheet = null;
  for (const wrong of [{ app: 'other', data: {} }, { app: 'iskwirrel' }, 7]) { Isk.run('restore', file(wrong)); await later(); assert.deepEqual([Isk.sheet, Isk.said], [null, 'That file is not an Iskwirrel backup, so nothing was changed.']); }
});
