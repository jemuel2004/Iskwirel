/* Checks on the HTML the screens produce, without a browser.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/** Load the app's files into a small stand-in for a browser page. */
function app({ supports = true, found = null } = {}) {
  const nothing = () => {};
  const page = {
    document: { addEventListener: nothing, querySelector: () => found, getElementById: () => found },
    addEventListener: nothing, setTimeout: nothing, clearTimeout: nothing, scrollTo: nothing, innerWidth: 1280,
    matchMedia: () => ({ matches: false, addEventListener: nothing }),
    CSS: { supports: () => supports }, navigator: { userAgent: '' }, location: { hash: '', protocol: 'file:' },
    sessionStorage: { getItem: () => null, setItem: nothing }, localStorage: { getItem: () => null, setItem: nothing },
  };
  page.window = page;
  vm.createContext(page);
  // The same files as the real page, in the same order. Only app.js needs a real one.
  const root = path.join(__dirname, '..'), files = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((file) => file !== 'js/app.js');
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), page, { filename: file });
  page.Isk.go = page.Isk.render = nothing;
  return page.Isk;
}

/** What somebody reads there, without the tags. */
const words = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('tapping True or False sends that answer', () => {
  const Isk = app();
  Isk.state = Isk.cleanState({ quizzes: [{ id: 'q', title: 'T', questions: [{ id: 'a', type: 'truefalse', prompt: 'Ice floats on water.', correct: true }] }] });
  Isk.run('takeQuiz', { dataset: { id: 'q' } });
  const options = [...String(Isk.views.quiz.render()).matchAll(/data-do="answer" data-value="([^"]*)"[\s\S]*?<\/span><span>(True|False)<\/span>/g)];
  assert.deepEqual(options.map((m) => [m[2], m[1]]), [['True', 'true'], ['False', 'false']]);
});

test('typed text is shown as text, never run as code', () => {
  const Isk = app();
  const typed = '<img src=x onerror="alert(1)">';
  assert.equal(String(Isk.html`<p title="${typed}">${typed}</p>`), '<p title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>');
  assert.equal(String(Isk.html`${[1, 2].map((n) => Isk.html`<b>${n}</b>`)}${false}${null}`), '<b>1</b><b>2</b>', 'lists join, empty values disappear');
});

test('every main screen draws with the sample data and with none', () => {
  const Isk = app();
  for (const data of [Isk.sampleData('Ana'), { welcomed: true }, null]) {
    Isk.state = Isk.cleanState(data);
    for (const name of ['welcome', 'home', 'schedule', 'manage', 'todo', 'reviewers', 'quizzes', 'subjects', 'settings']) {
      const html = String(Isk.views[name].render({}));
      assert.ok(html.includes('<h1'), `${name} has a title`);
      assert.doesNotMatch(html, /undefined|\[object|NaN/, name);
    }
  }
});

test('a box in the timetable says what, when and where', () => {
  const Isk = app();
  Isk.state = Isk.cleanState({ welcomed: true, subjects: [{ id: 's', name: 'IT413', color: 'sky' }], classes: [{ id: 'c', subjectId: 's', days: [1, 4], start: '08:30', end: '10:00', room: 'Lab 2', check: true }] });
  const boxes = String(Isk.views.schedule.render({})).match(/<button[^>]*class="block[\s\S]*?<\/button>/g).map(words);
  assert.deepEqual(boxes, ['IT413 8:30–10 AM Lab 2 ?', 'IT413 8:30–10 AM Lab 2 ?']);
});

test('the timetable shows separate days, or joined ones when the student wants that', () => {
  const Isk = app();
  const data = { welcomed: true, subjects: [{ id: 's', name: 'IT413', color: 'sky' }, { id: 't', name: 'IT415', color: 'plum' }], classes: [{ id: 'c', subjectId: 's', days: [1, 4], start: '08:30', end: '10:00' }, { id: 'd', subjectId: 't', days: [2, 5], start: '10:00', end: '11:30' }] };
  const heads = (settings) => {
    Isk.state = Isk.cleanState({ ...data, settings });
    return String(Isk.views.schedule.render({})).match(/<button[^>]*class="week-head[\s\S]*?<\/button>/g).map((head) => words(head).split(' ')[0]);
  };
  assert.deepEqual(heads({ days: 'separate' }), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.deepEqual(heads({ days: 'joined' }), ['MTH', 'TF']);
  for (const settings of [undefined, {}, { days: 'nonsense' }]) assert.equal(heads(settings).length, 7, 'separate days unless something else is chosen');
});

test('the settings: every group once, and what is chosen is marked', () => {
  const Isk = app();
  Isk.state = Isk.cleanState({ ...Isk.sampleData('Ana'), settings: { days: 'joined', theme: 'dark', motion: 'off' } });
  const html = String(Isk.views.settings.render({})), all = (pattern) => [...html.matchAll(pattern)].map((m) => words(m[1]));
  assert.deepEqual(all(/<h2[^>]*>([\s\S]*?)<\/h2>/g), ['Profile', 'Appearance', 'Schedule', 'Your data', 'App']);
  assert.deepEqual(all(/<button[^>]*aria-pressed="true"[^>]*>([\s\S]*?)<\/button>/g), ['Dark']);
  assert.deepEqual(all(/<input type="radio"([^>]*checked[^>]*)>/g).map((input) => input.match(/value="(\w+)"/)[1]), ['joined']);
  assert.match(html, /role="switch" aria-checked="false"/, 'the animations are off');
  const lines = all(/<strong>([\s\S]*?)<\/strong>/g);
  assert.equal(new Set(lines).size, lines.length, 'nothing twice');
  assert.ok(html.includes(`Iskwirrel ${Isk.VERSION}`));
});

test('a reviewer opens as a lesson: topics, key words and cards to study', () => {
  const Isk = app();
  Isk.state = Isk.cleanState(Isk.sampleData('Ana'));
  for (const { id, title, cards } of Isk.state.reviewers) {
    const { topics } = Isk.lesson(Isk.find('reviewers', id));
    Isk.views.reviewer.entered({ id });
    Isk.views.flashcards.entered({ id });
    const page = String(Isk.views.reviewer.render({ id })), flash = String(Isk.views.flashcards.render({ id }));
    assert.ok(topics.length && topics.every((topic) => page.includes(String(Isk.html`${topic.title}`))), title);
    assert.ok((page.match(/<mark>|<h3>/g) || []).length > 5, `${title}: key words stand out`);
    assert.ok(cards.every((card) => words(page).includes(words(String(Isk.html`${card.term}`)))), `${title}: every term is there`);
    assert.match(words(flash), new RegExp(`1 of ${cards.length} `));
    for (const html of [page, flash]) assert.doesNotMatch(html, /undefined|\[object|NaN/, title);
  }
});

test('the lesson and real life stand together, and the student can write another comparison', () => {
  const Isk = app();
  const card = (id, term, meaning, more) => ({ id, term, meaning, topic: 'Network defense', ...more });
  Isk.state = Isk.cleanState({ reviewers: [{ id: 'r', title: 'Network Security', notes: '# Network defense\nA network needs more than one kind of protection.\n# Filler\n- One point', cards: [
    card('a', 'Firewall', 'filters the traffic of a network'), card('b', 'Router', 'sends data between networks', { life: '' }), card('c', 'Honeypot', 'a trap for attackers', { life: 'Like <b>cheese</b> for a mouse.' }), card('d', 'Kinds of attacks', 'Phishing; Worms'), card('e', 'Proxy', 'x', { life: 7 }),
  ] }] });
  assert.equal(Isk.state.reviewers[0].cards[2].life, 'Like <b>cheese</b> for a mouse.');
  assert.deepEqual(Isk.state.reviewers[0].cards.map((c) => 'life' in c), [false, true, true, false, false], 'only a text is kept');
  const page = () => { Isk.views.reviewer.entered({ id: 'r' }); return String(Isk.views.reviewer.render({ id: 'r' })); };
  const idea = (term) => words(page().match(new RegExp(`<h3>${term}</h3>[\\s\\S]*?</div>`))[0]);
  assert.match(idea('Firewall'), /^Firewall Filters the traffic of a network\. In real life Like the guard at the gate/);
  assert.equal(idea('Router'), 'Router Sends data between networks.', 'an empty one means none');
  assert.equal(idea('Honeypot'), 'Honeypot A trap for attackers. In real life Like &lt;b&gt;cheese&lt;/b&gt; for a mouse.', 'typed text stays text');

  // In the editor it stands in a box of its own. Only what differs from the collection is saved.
  Isk.views.reviewerEdit.entered({ id: 'r' });
  const editor = String(Isk.views.reviewerEdit.render({ id: 'r' })), cards = Isk.state.reviewers[0].cards, box = (id, value) => ({ value, dataset: { card: id }, nodeName: 'TEXTAREA', style: {} });
  assert.deepEqual([...editor.matchAll(/data-card="(\w)" data-field="life"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2].slice(0, 14)]), [['a', 'Like the guard'], ['b', ''], ['c', 'Like &lt;b&gt;'], ['e', 'Like asking a ']], 'a list has none');
  const ours = editor.match(/data-card="a" data-field="life"[^>]*>([^<]*)</)[1];
  Isk.run('cardLife', box('a', 'Like a net.'));
  assert.equal(cards[0].life, 'Like a net.');
  assert.match(idea('Firewall'), /In real life Like a net\.$/);
  Isk.run('cardLife', box('a', ours));
  assert.ok(!('life' in cards[0]), 'the same again: nothing to save');
  let undo = null;
  Isk.toast = (text, options) => { undo = options.undo; };
  Isk.run('cardLife', box('a', ''));
  Isk.run('cardLifeLeft', box('a', ''));
  assert.equal(cards[0].life, '');
  undo();
  assert.ok(!('life' in cards[0]), 'and back');
});

test('a quiz: chosen in one sheet, a wrong answer is explained, and the score says what to study', () => {
  const Isk = app({ found: { dataset: {}, focus() {}, scrollIntoView() {} } });
  Isk.state = Isk.cleanState({ ...Isk.sampleData('Ana'), settings: { quizCount: 5, quizTypes: ['choice'], quizLevel: 'difficult' } });
  let sheet = null;
  Isk.openSheet = (draw) => { sheet = draw; };
  Isk.refreshSheet = Isk.closeSheet = () => {};
  Isk.run('quizMe', { dataset: { id: Isk.state.reviewers[0].id } });
  const chosen = () => [...String(sheet()).matchAll(/<button[^>]*aria-pressed="true"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => words(m[1]));
  assert.deepEqual(chosen(), ['¼ sheet 5 questions', 'Difficult', 'Multiple choice'], 'as it was the last time');
  Isk.run('planLevel', { dataset: { value: 'average' } });
  assert.deepEqual(chosen(), ['¼ sheet 5 questions', 'Average', 'Multiple choice']);
  Isk.run('startPlan');
  assert.equal(Isk.state.settings.quizLevel, 'average', 'and as it will be the next time');

  const page = () => String(Isk.views.quiz.render()), options = () => page().match(/<button[^>]*class="option[\s\S]*?<\/button>/g);
  let missed = 0;
  for (let n = 1; n <= 5; n++) {
    assert.match(words(page()), new RegExp(`^${n} of 5 `));
    // Three where a fourth would give itself away: one of four stages cannot come after itself.
    assert.ok([3, 4].includes(options().length), `${options().length} choices`);
    assert.ok(options().every((option) => !/is-right|is-wrong|right answer/.test(option)), 'nothing is given away before');
    Isk.run('answer', { dataset: { value: '0' } });
    const [first, ...others] = options().map((option) => /is-right/.test(option)), [, said] = page().match(/class="feedback[^>]*>([\s\S]*?)<button/);
    assert.equal([first, ...others].filter(Boolean).length, 1, 'one right answer');
    if (!first) { missed++; assert.match(said, /<p>[\s\S]*\w[\s\S]*<\/p>/, 'what is right, in words'); }
    assert.doesNotMatch(page(), /undefined|\[object|NaN/);
    Isk.run('nextQuestion');
  }
  const score = String(Isk.views.quizScore.render());
  assert.ok(score.includes(`aria-label="Score: ${5 - missed} out of 5"`));
  assert.equal((score.match(/class="miss-right"/g) || []).length, missed);
  assert.doesNotMatch(score, /undefined|\[object|NaN/);
  assert.deepEqual([Isk.state.attempts[0].got, Isk.state.attempts[0].points], [5 - missed, 5]);
});

test('one way to upload on every page, and nothing to write by hand', () => {
  const Isk = app();
  for (const data of [{ ...Isk.sampleData('Ana'), sample: false }, { welcomed: true }]) {
    Isk.state = Isk.cleanState(data);
    for (const name of ['reviewers', 'quizzes', 'manage']) {
      const html = String(Isk.views[name].render({}));
      assert.equal(html.match(/type="file"/g).length, 1, `${name}: one upload button`);
      assert.doesNotMatch(html, /Write a quiz|Start blank|Paste questions/, name);
    }
  }
});

test('archived classes come back as they were', () => {
  const Isk = app();
  Isk.state = Isk.cleanState({ subjects: [{ id: 's', name: 'Ethics', color: 'plum', code: 'GEC 8' }], classes: [{ id: 'c', subjectId: 's', days: [1, 4], start: '08:30', end: '10:00', room: 'Rm 5', teacher: 'Ms. Cruz' }] });
  let entry = null;
  Isk.update((s) => { entry = Isk.putAway(s, s.classes, '1st semester'); });
  assert.deepEqual([Isk.state.classes.length, Isk.state.archive.length], [0, 1]);
  // Saved and opened again. Nothing uses the subject any more, so it is gone from the list of subjects.
  Isk.state = Isk.cleanState(JSON.parse(JSON.stringify(Isk.state)));
  Isk.dropUnusedSubjects();
  assert.equal(Isk.state.subjects.length, 0);
  Isk.update((s) => Isk.takeBack(s, entry));
  const [c] = Isk.state.classes, { name, color, code } = Isk.subject(c.subjectId);
  assert.deepEqual([[...c.days], c.start, c.end, c.room, c.teacher, name, color, code], [[1, 4], '08:30', '10:00', 'Rm 5', 'Ms. Cruz', 'Ethics', 'plum', 'GEC 8']);
  assert.equal(Isk.state.archive.length, 0);
});

test('long names are shortened in messages', () => {
  const { brief } = app();
  assert.equal(brief('IT413'), 'IT413');
  assert.equal(brief('Networking 2 – Week 5: Routing protocols'), 'Networking 2 – Week 5: Routing…', 'after a whole word');
  assert.equal(brief('A'.repeat(50)), `${'A'.repeat(32)}…`);
  assert.equal(brief('😀'.repeat(40)), `${'😀'.repeat(32)}…`, 'an emoji is not cut in half');
});

test('text boxes are measured together, so a long reviewer opens quickly', () => {
  const Isk = app({ supports: false }); // like Firefox, where the app sizes the boxes itself
  const steps = [];
  const box = () => ({
    value: 'words', clientHeight: 40,
    get scrollHeight() { steps.push('measure'); return 60; },
    style: { get height() { return this.now || ''; }, set height(value) { steps.push('change'); this.now = value; } },
  });
  const boxes = [box(), box(), box()];
  Isk.fit(boxes);
  assert.deepEqual(boxes.map((b) => b.style.height), ['62px', '62px', '62px']);
  // Each time measuring follows a change, the browser has to lay out the whole page again.
  assert.equal(steps.join(' ').match(/change measure/g).length, 1);
});
