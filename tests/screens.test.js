/* Checks on the HTML the screens produce, without a browser.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/** Load the app's files into a small stand-in for a browser page. It asks for less motion, unless there is a `clock` to turn. */
function app({ supports = true, found = null, clock = null } = {}) {
  const nothing = () => {};
  const page = {
    document: { addEventListener: nothing, removeEventListener: nothing, querySelector: () => found, getElementById: () => found, activeElement: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => !clock } }, body: { animate: nothing } },
    addEventListener: nothing, setTimeout: nothing, clearTimeout: nothing, scrollTo: nothing, innerWidth: 1280,
    ...(clock && { setTimeout: (run, ms) => { clock.next = [run, ms]; return 1; }, clearTimeout: () => { clock.next = null; }, Date: class extends Date { static now() { return clock.time; } } }),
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

test('a class name stands for one thing in all style sheets', () => {
  // The words of the summary and the terms in the editor were both called "rows" once, and the editor fell apart.
  const dir = path.join(__dirname, '../css'), all = new Map();
  for (const file of fs.readdirSync(dir)) for (const [, name] of fs.readFileSync(path.join(dir, file), 'utf8').matchAll(/^\.([a-z][\w-]*) \{/gm)) all.set(name, [...(all.get(name) || []), file]);
  assert.deepEqual([...all].filter(([, files]) => files.length > 1), []);
  assert.ok(all.size > 100);
});

test('typed text is shown as text, never run as code', () => {
  const Isk = app();
  const typed = '<img src=x onerror="alert(1)">';
  assert.equal(String(Isk.html`<p title="${typed}">${typed}</p>`), '<p title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>');
  assert.equal(String(Isk.html`${[1, 2].map((n) => Isk.html`<b>${n}</b>`)}${false}${null}`), '<b>1</b><b>2</b>', 'lists join, empty values disappear');
});

test('every main screen draws with the sample data and with none', () => {
  const Isk = app(), lesson = { kind: 'lesson', reviewers: [{ title: 'Cells', cards: [{ term: 'Nucleus', meaning: 'holds the DNA' }] }] }, schedule = { kind: 'schedule', classes: [{ subject: 'Art', days: [2], start: '08:00', end: '09:00' }], missed: [{ subject: 'Math' }] };
  for (const data of [Isk.sampleData('Ana'), { welcomed: true }, null, { ...Isk.sampleData('Ana'), draft: lesson }, { ...Isk.sampleData('Ana'), sample: false, draft: schedule }]) {
    Isk.state = Isk.cleanState(data);
    for (const name of ['home', 'schedule', 'manage', 'todo', 'reviewers', 'quizzes', 'subjects', 'settings', ...(Isk.state.draft ? ['check'] : [])]) {
      const html = String(Isk.views[name].render({}));
      assert.ok(html.includes('<h1'), `${name} has a title`);
      assert.doesNotMatch(html, /undefined|\[object|NaN/, name);
    }
  }
});

test('the header on Home says hello, the day, and one short line', () => {
  const Isk = app(), subjects = [{ id: 's', name: 'IT413', color: 'sky' }], at = (start, end) => ({ id: start, subjectId: 's', days: [3], start, end }), classes = [at('08:30', '10:00'), at('13:00', '14:30')];
  const header = (time, data) => { Isk.now = () => new Date(`2026-12-30T${time}`); Isk.state = Isk.cleanState({ welcomed: true, name: 'Ana', subjects, ...data }); return String(Isk.views.home.render({})).match(/<header[\s\S]*?<\/header>/)[0]; };
  const says = (...given) => [...header(...given).matchAll(/<(?:h1|p)[^>]*>([\s\S]*?)<\/(?:h1|p)>/g)].map((m) => words(m[1]).replace(/\u00a0/g, ' '));
  assert.deepEqual(says('07:00', { classes }), ['Wednesday, December 30', 'Magandang umaga, Ana!', '2 classes today']);
  assert.deepEqual([['09:00', { classes }], ['12:00', { classes }], ['15:00', { classes }], ['09:00', { classes: [{ ...classes[0], days: [1] }] }], ['09:00', {}]].map((given) => says(...given)[2]), ['In class until 10:00 AM', 'Next class at 1:00 PM', 'No more classes today', 'No classes today', 'Let’s set up your week.']);
  assert.equal(header('07:00', { classes }).match(/<(?:button|a) /g).length, 2, 'only the squirrel and the settings can be tapped');
});

test('every action button has a picture, its word and what it is for, and none is there twice', () => {
  const Isk = app();
  Isk.state = Isk.cleanState({ ...Isk.sampleData('Ana'), archive: [{ id: 'old', name: '1st sem', at: 5, classes: [{ id: 'k', days: [2], start: '07:00', end: '08:00', subject: 'Art', color: 'sky' }] }] });
  Isk.state.reviewers[1].archived = true;
  const { id } = Isk.state.reviewers[0], pages = ['reviewers', 'manage', 'todo'].map((name) => [name, {}]);
  Isk.views.reviewer.entered({ id });
  let all = 0;
  for (const [name, params] of [...pages, ['reviewer', { id }]]) {
    const buttons = String(Isk.views[name].render(params)).match(/<button[^>]*class="act [\s\S]*?<\/button>/g) || [], names = buttons.map((b) => (b.match(/aria-label="([^"]+)"/) || [])[1]);
    for (const [i, b] of buttons.entries()) { assert.match(b, /<svg class="icon"[\s\S]*<span>[A-Z][a-z]+<\/span>/, name); assert.ok(names[i] && names[i].startsWith(words(b)), `${name}: ${names[i]}`); }
    assert.equal(new Set(names).size, names.length, `${name}: ${names}`);
    all += buttons.length;
  }
  assert.ok(all > 12, `${all} buttons`);
});

test('a reviewer is for viewing and for its flashcards. The quizzes have their own section', () => {
  const Isk = app();
  Isk.state = Isk.cleanState(Isk.sampleData('Ana'));
  const tiles = String(Isk.views.reviewers.render({})).match(/<li class="tile"[\s\S]*?<\/li>/g), { id } = Isk.state.reviewers[0];
  assert.equal(tiles.length, 2);
  for (const tile of tiles) assert.match(words(tile), / View Flashcards Edit Share Archive Delete$/);
  Isk.views.reviewer.entered({ id });
  for (const html of [...tiles, String(Isk.views.reviewer.render({ id }))]) assert.doesNotMatch(html, /quizMe|Quiz me/);
  assert.equal(String(Isk.views.quizzes.render({})).match(/data-do="quizMe"/g).length, 2, 'there it starts');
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

test('the lesson and real life stand together, and the student can write an own example', () => {
  const Isk = app();
  const card = (id, term, meaning, more) => ({ id, term, meaning, topic: 'Network defense', ...more });
  Isk.state = Isk.cleanState({ reviewers: [{ id: 'r', title: 'Network Security', notes: '# Network defense\nA network needs more than one kind of protection.\n# Filler\n- One point', cards: [
    card('a', 'Firewall', 'filters the traffic of a network'), card('b', 'Router', 'sends data between networks', { life: '' }), card('c', 'Honeypot', 'a trap for attackers', { life: 'Like <b>cheese</b> for a mouse' }), card('d', 'Kinds of attacks', 'Phishing; Worms'), card('e', 'Proxy', 'x', { life: 7 }),
  ] }] });
  assert.equal(Isk.state.reviewers[0].cards[2].life, 'Like <b>cheese</b> for a mouse');
  assert.deepEqual(Isk.state.reviewers[0].cards.map((c) => 'life' in c), [false, true, true, false, false], 'only a text is kept');
  const page = () => { Isk.views.reviewer.entered({ id: 'r' }); return String(Isk.views.reviewer.render({ id: 'r' })); };
  // The terms are told in a paragraph, and below it stands where they are met, in one more.
  const text = words(page().match(/<p >[\s\S]*?<\/p>/)[0]), life = () => words(page().match(/<p class="life">[\s\S]*?<\/p>/)[0]);
  assert.equal(text, 'A network needs more than one kind of protection. The firewall filters the traffic of a network, while a router sends data between networks. A honeypot is a trap for attackers. The two kinds of attacks are phishing and worms. Proxy : x.');
  assert.match(page(), /<mark>firewall<\/mark>/);
  assert.match(life(), /^In real life [^.]*firewall/);
  assert.doesNotMatch(life(), /router/i, 'an empty one means none');
  assert.ok(life().includes('A honeypot is like &lt;b&gt;cheese&lt;/b&gt; for a mouse.'), `typed text stays text: ${life()}`);
  assert.equal(page().match(/<p class="life">/g).length, 1, 'one paragraph for a topic');

  // In the editor it stands in a box of its own. Only what differs from the collection is saved.
  Isk.views.reviewerEdit.entered({ id: 'r' });
  const editor = String(Isk.views.reviewerEdit.render({ id: 'r' })), cards = Isk.state.reviewers[0].cards, box = (id, value) => ({ value, dataset: { card: id }, nodeName: 'TEXTAREA', style: {} });
  const fields = Object.fromEntries([...editor.matchAll(/data-card="(\w)" data-field="life"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(Object.keys(fields), ['a', 'b', 'c', 'e'], 'a list has none');
  assert.match(fields.a, /firewall/);
  assert.deepEqual([fields.b, fields.c], ['', 'Like &lt;b&gt;cheese&lt;/b&gt; for a mouse']);
  Isk.run('cardLife', box('a', 'Like a net'));
  assert.equal(cards[0].life, 'Like a net');
  assert.match(life(), /The firewall is like a net\./);
  Isk.run('cardLife', box('a', fields.a));
  assert.ok(!('life' in cards[0]), 'the same again: nothing to save');
  let undo = null;
  Isk.toast = (text, options) => { undo = options.undo; };
  Isk.run('cardLife', box('a', ''));
  Isk.run('cardLifeLeft', box('a', ''));
  assert.equal(cards[0].life, '');
  assert.doesNotMatch(life(), /firewall/i);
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

test('one sees the quiz being made. A tap goes on at once, and closing it goes back', () => {
  const clock = { time: 1e12, next: null }, Isk = app({ clock }), went = [], seen = [];
  Isk.state = Isk.cleanState({ ...Isk.sampleData('Ana'), settings: { quizCount: 5 } });
  let sheet = null, options = {}, made = 0;
  const make = Isk.makeQuiz, turn = () => { const [run, ms] = clock.next; clock.next = null; clock.time += ms; run(); };
  const start = () => { made = 0; Isk.run('quizMe', { dataset: { id: 'r1' } }); made = 0; Isk.run('startPlan'); };
  Object.assign(Isk, { openSheet: (draw, more = {}) => { sheet = draw; options = more; }, refreshSheet: () => { seen.push(words(String(sheet()))); }, closeSheet: () => {}, madeIt: () => { seen.push('cheer'); }, go: (hash) => { went.push(hash); }, makeQuiz: (...given) => { made++; return make(...given); } });
  start();
  assert.equal(options.stage, true, 'in the same picture as a file that is read');
  assert.match(words(String(sheet())), /^Making your quiz The cell and its parts .*Choosing from \d+ terms/);
  assert.equal(made, 0, 'the picture comes first, then the work');
  const began = clock.time;
  while (clock.next && !went.length) turn();
  assert.ok(clock.time - began < 2500, `${clock.time - began} ms`);
  const at = (text) => seen.findIndex((s) => s.includes(text));
  assert.ok(at('Question 1 of 5') >= 0 && at('Question 1 of 5') < at('Question 5 of 5') && at('Question 5 of 5') < at('Mixing them up') && at('Mixing them up') < at('Ready! 5 questions. Good luck!') && at('cheer') === seen.length - 1, seen.join(' | '));
  assert.deepEqual([went.splice(0), made], [['#/quiz'], 1]);
  assert.ok(Isk.views.quiz.exists());

  start();
  Isk.run('beginNow');
  assert.deepEqual([went.splice(0), made, clock.next], [['#/quiz'], 1, null], 'also before there were questions');
  start();
  turn();
  options.onClose();
  Isk.run('beginNow');
  assert.deepEqual([went, clock.next], [[], null], 'closed: no quiz');
});

test('what is said after an answer: the right one once, what was changed, and what the wrong one really is', () => {
  const field = { value: '', dataset: {}, focus() {}, scrollIntoView() {}, classList: { contains: () => false } }, Isk = app({ found: field });
  Isk.state = Isk.cleanState(Isk.sampleData('Ana'));
  Isk.openSheet = Isk.refreshSheet = Isk.closeSheet = () => {};
  const id = Isk.state.reviewers[0].id, options = ['Router', 'Switch', 'Modem'], means = { Switch: 'A switch connects the computers of one office.' };
  /** What stands under a question after this answer, and the whole page. */
  const after = (q, value) => {
    Isk.makeQuiz = () => [{ ask: '', why: '', ...q }];
    Isk.run('quizMe', { dataset: { id } });
    Isk.run('startPlan');
    if (/^(?:identify|list)$/.test(q.type)) Isk.run('answerTyped', { querySelectorAll: () => [].concat(value).map((text) => ({ ...field, value: text })) }); else Isk.run('answer', { dataset: { value } });
    const page = String(Isk.views.quiz.render()), [, said] = page.match(/class="feedback[^>]*>([\s\S]*?)<button/);
    return { page, said: [...said.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => words(m[1]).replace(/ ([.,;])/g, '$1')), html: said };
  };
  const term = { type: 'choice', form: 'term', prompt: 'Which device sends data from one network to another?', options, answer: 'Router', why: 'A router sends data from one network to another.', means };
  assert.deepEqual(after(term, '0').said, [], 'who is right reads on');
  assert.deepEqual(after(term, '1').said, ['The answer is Router.', 'About your answer: A switch connects the computers of one office.']);
  assert.deepEqual(after(term, '2').said, ['The answer is Router.']);
  assert.match(after(term, '1').page, /class="options[^"]*is-missed/);
  assert.doesNotMatch(after(term, '0').page, /is-missed/);
  assert.deepEqual(after({ ...term, form: 'blank', tl: true, prompt: 'Ang _____ ay nagpapadala ng datos.', means: {} }, '1').said, ['Ang sagot ay Router.']);
  // A long answer that is marked above is not written once more.
  const meaning = { type: 'choice', form: 'meaning', prompt: 'What is a router?', options: ['A device that sends data on', 'A device in one office', 'A device of the telephone line'], answer: 'A device that sends data on', why: 'A router is a device that sends data on.' };
  assert.deepEqual(after(meaning, '1').said, ['The right answer is marked above.']);
  assert.deepEqual(after({ ...meaning, tl: true }, '1').said, ['Nakamarka sa itaas ang tamang sagot.']);
  // Of a false statement the words that were wrong stand out, also for those who noticed them.
  const claim = { type: 'truefalse', form: 'claim', prompt: 'A router was invented in 1896.', answer: false, why: 'A router was invented in 1986.' };
  for (const value of ['true', 'false']) { const { said, html } = after(claim, value); assert.deepEqual(said, ['A router was invented in 1986.'], value); assert.match(html, /<b>1986\.?<\/b>/); }
  assert.deepEqual(after({ ...claim, prompt: claim.why, answer: true }, 'false').said, ['The statement is true.']);
  const judge = { type: 'choice', form: 'judge', prompt: 'Which of these is correct?', lines: ['A LAN covers one city.', 'A MAN covers one city.'], truths: [false, true], options: ['Only statement I is true', 'Only statement II is true', 'Both statements are true', 'Both statements are false'], answer: 'Only statement II is true', why: 'I. A LAN covers one building.' };
  assert.deepEqual(after(judge, '1').said, ['I. A LAN covers one building.'], 'who found it has not read yet what is so');
  // Typed answers.
  const typed = { type: 'identify', form: 'name', prompt: 'What do you call a device that sends data on?', answer: 'Router', others: ['Switch'], also: [] };
  assert.deepEqual([after(typed, 'router').said, after(typed, 'Ruoter').said, after(typed, 'Modem').said[0]], [[], ['Just watch the spelling: Router'], 'The answer is Router.']);
  const list = { type: 'list', form: 'all', prompt: 'List the three devices.', answers: ['Router', 'Switch', 'Modem'] };
  assert.deepEqual(after(list, ['modem', 'router', '']).said, ['You got 2 of 3. Missing: Switch.']);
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
