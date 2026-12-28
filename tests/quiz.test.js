/* The quizzes: every question can be answered, says nothing twice and does not give its answer away.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis; // js/sample.js expects a page
for (const part of ['logic', 'language', 'lesson', 'quiz', 'sample']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

/** A repeatable random number source, so failures can be reproduced. */
function seeded(seed) {
  let s = seed * 7919;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const card = (i, streak = 0) => ({ id: `c${i}`, term: `Term ${'abcdefghijklmnop'[i]}`, meaning: `meaning number ${i} in words`, streak });
const ALL = Object.keys(Isk.TYPES), LEVELS = Object.keys(Isk.LEVELS);
const lessons = () => Isk.sampleData('Ana').reviewers;
const plain = (s) => Isk.plainWords(s);

/** What has to be true for every question, whatever it was made from. */
function checkQuestion(q, where) {
  const texts = [q.prompt, ...(q.lines || []), q.why || '', ...Object.values(q.means || {})], say = `${where} [${q.type}/${q.form}] ${q.prompt}`;
  assert.ok(q.prompt.trim(), say);
  assert.ok(q.ask.trim(), say);
  for (const text of texts) {
    assert.doesNotMatch(text, /undefined|NaN|\[object/, say);
    assert.doesNotMatch(text, /\b(?:the the|a a|a the|the an|is is|are are|of of|to to)\b/i, say);
  }
  if (q.type === 'choice') {
    assert.equal(q.options.filter((o) => o === q.answer).length, 1, say);
    assert.equal(new Set(q.options.map(plain)).size, q.options.length, `${say}: ${q.options.join(' | ')}`);
    assert.ok(q.options.length >= 2 && q.options.length <= 4, say);
    assert.ok(Isk.grade(q, q.options.indexOf(q.answer)).right, say);
    q.options.forEach((o, i) => { if (o !== q.answer) assert.equal(Isk.grade(q, i).right, false, say); });
    if (q.form === 'judge') {
      const [one, two] = q.truths, at = /I is true$|unang/.test(q.answer) && !/II|ikalawa/.test(q.answer) ? [true, false] : /II is true$|ikalawa/.test(q.answer) ? [false, true] : /both statements are true|parehong tama/i.test(q.answer) ? [true, true] : [false, false];
      assert.deepEqual([one, two], at, say);
      assert.equal(q.lines.length, 2, say);
    } else if (!/^(?:compare|order)$/.test(q.form)) assert.ok(!` ${plain(q.prompt)} `.includes(` ${plain(q.answer)} `), `the answer is in the question: ${say}`);
  } else if (q.type === 'truefalse') {
    assert.equal(typeof q.answer, 'boolean', say);
    assert.ok(q.why, `${say}: the right sentence is told afterwards`);
    if (!q.answer) assert.notEqual(plain(q.prompt), plain(q.why), `a false statement differs from the right one: ${say}`);
    assert.ok(Isk.grade(q, q.answer).right && !Isk.grade(q, !q.answer).right, say);
  } else if (q.type === 'identify') {
    assert.ok(Isk.grade(q, q.answer).right, say);
    assert.ok(!` ${plain(q.prompt)} `.includes(` ${plain(q.answer)} `), `the answer is in the question: ${say}`);
    for (const other of q.others) if (plain(other) !== plain(q.answer)) assert.equal(Isk.grade(q, other).right, false, `${say}: ${other}`);
  } else {
    assert.ok(q.answers.length > 1, say);
    assert.ok(Isk.grade(q, [...q.answers].reverse()).right, say);
    assert.equal(Isk.grade(q, q.answers.map(() => '')).got, 0, say);
  }
}

test('every question can be answered, in every level and form', () => {
  const forms = new Set();
  for (const reviewer of lessons()) for (const level of LEVELS) for (let seed = 1; seed <= 25; seed++) {
    const quiz = Isk.makeQuiz(reviewer, { count: 20, level, rnd: seeded(seed) });
    assert.equal(quiz.length, 20, reviewer.title);
    for (const q of quiz) { forms.add(q.form); checkQuestion(q, `${reviewer.title}, ${level}, ${seed}`); }
    const asked = quiz.map((q) => q.prompt + (q.lines || []).join());
    assert.equal(new Set(asked).size, asked.length, 'nothing is asked twice');
  }
  for (const form of ['term', 'meaning', 'judge', 'claim', 'name', 'all']) assert.ok(forms.has(form), `${form} is never used`);
});

test('plain terms, few terms and odd terms still make a quiz', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const size = seed % 13, cards = Array.from({ length: size }, (_, i) => card(i, i % 3));
    if (seed % 4 === 0) cards.push({ id: 'l', term: 'Groups', meaning: 'red; green; blue', streak: 0 });
    const types = ALL.filter((_, i) => (seed >> i) & 1), quiz = Isk.makeQuiz(cards, { count: [5, 10, 20][seed % 3], types: types.length ? types : ALL, level: LEVELS[seed % 3], rnd: seeded(seed) });
    assert.ok(quiz.length <= 20);
    if (cards.length) assert.ok(quiz.length > 0, `seed ${seed}`);
    quiz.forEach((q) => checkQuestion(q, `seed ${seed}`));
  }
  assert.deepEqual(Isk.makeQuiz([], {}), []);
  assert.deepEqual(Isk.makeQuiz([{ id: 'x', term: 'Half', meaning: ' ', streak: 0 }], {}), []);
});

test('the length picker matches what the quiz builder can make, quickly', () => {
  const cards = Array.from({ length: 14 }, (_, i) => card(i));
  cards.push({ id: 'l', term: 'Groups', meaning: 'red; green; blue', streak: 0 }, { id: 'blank', term: 'x', meaning: ' ', streak: 0 });
  for (const from of [cards, ...lessons()]) for (const types of [['choice'], ['identify', 'list'], ALL]) for (const level of LEVELS) {
    const said = Isk.quizCapacity(from, types, level), made = Isk.makeQuiz(from, { count: 20, types, level, rnd: seeded(3) }).length;
    assert.ok(Math.abs(said - made) <= 1 && said <= 20, `${types} ${level}: ${said} and ${made}`);
  }
  const big = Array.from({ length: 1000 }, (_, i) => ({ id: `b${i}`, term: `Term number ${i}`, meaning: `meaning ${i} of many`, streak: 0 })), begun = performance.now();
  Isk.quizCapacity(big, ALL);
  Isk.makeQuiz(big, { count: 20 });
  assert.ok(performance.now() - begun < 2500, `a 1,000-term reviewer opens without a long wait: ${Math.round(performance.now() - begun)} ms`);
});

test('the weakest terms are asked first, and only chosen types are used', () => {
  const cards = Array.from({ length: 12 }, (_, i) => card(i, i < 5 ? 0 : 3)), quiz = Isk.makeQuiz(cards, { count: 5, types: ['identify'], rnd: seeded(7) });
  assert.deepEqual(new Set(quiz.map((q) => q.cardId)), new Set(['c0', 'c1', 'c2', 'c3', 'c4']));
  assert.ok(quiz.every((q) => q.type === 'identify'));
  for (const type of ALL) assert.ok(Isk.makeQuiz(lessons()[0], { count: 10, types: [type], rnd: seeded(2) }).every((q) => q.type === type), type);
});

test('short lists that students type give all kinds of questions', () => {
  const list = (text) => text.split(';').map((line, i) => { const [term, meaning] = line.split('|'); return { id: `c${i}`, term, meaning, streak: 0 }; });
  const LISTS = {
    presidents: 'Emilio Aguinaldo|1st President of the Philippines;Manuel L. Quezon|2nd President of the Philippines;Jose P. Laurel|3rd President of the Philippines;Sergio Osme\u00f1a|4th President of the Philippines;Manuel Roxas|5th President of the Philippines',
    capitals: 'Philippines|Manila;Japan|Tokyo;Thailand|Bangkok;Vietnam|Hanoi;Indonesia|Jakarta',
    words: 'Abundant|existing in large quantities;Benevolent|kind and generous;Candid|honest and direct;Fragile|easily broken;Obsolete|no longer in use',
    filipino: 'kumain|to eat;uminom|to drink;tumakbo|to run;matulog|to sleep;bumasa|to read',
    commands: 'ls|list files;cd|change directory;mkdir|make a new directory;rm|remove files;cat|show the contents of a file',
    symbols: 'Au|Gold;Ag|Silver;Fe|Iron;K|Potassium;Na|Sodium',
    records: 'Largest planet|Jupiter;Smallest country|Vatican City;Longest river|Nile River;Deepest lake|Lake Baikal;Largest ocean|Pacific Ocean',
    measures: 'Boiling point of water|100 \u00b0C;Freezing point of water|0 \u00b0C;Normal body temperature|37 \u00b0C;Number of bones in the human body|206;Value of pi|3.14',
    years: '1521|Magellan arrives in the Philippines;1872|Execution of Gomburza;1896|Start of the Philippine Revolution;1898|Proclamation of independence;1946|Independence from the United States',
  };
  for (const [name, text] of Object.entries(LISTS)) for (const level of LEVELS) {
    const cards = list(text);
    for (const type of ['choice', 'truefalse', 'identify']) {
      const quiz = Isk.makeQuiz(cards, { count: 20, types: [type], level, rnd: seeded(3) });
      assert.ok(quiz.length >= cards.length - 1, `${name}, ${level}, ${type}: ${quiz.length}`);
      quiz.forEach((q) => checkQuestion(q, `${name}, ${level}`));
    }
    assert.ok(new Set(Isk.makeQuiz(cards, { count: 20, level, rnd: seeded(5) }).map((q) => q.form)).size > 3, `${name}: different questions`);
  }
  const asked = (text, form) => Isk.makeQuiz(list(text), { count: 20, rnd: seeded(2) }).filter((q) => q.form === form);
  assert.ok(asked(LISTS.records, 'name').some((q) => /^What is the .+\?$/.test(q.prompt) && q.answer === 'Jupiter'), 'the record is asked for, not its name');
  for (const q of asked(LISTS.measures, 'meaning')) assert.ok(q.options.every((o) => /^-?\d/.test(o)), q.options.join(' | '));
  assert.ok(asked(LISTS.presidents, 'term').every((q) => /^Who was the \d\w\w President/.test(q.prompt)));
});

test('two terms with the same meaning are both right', () => {
  const books = [['Noli Me Tangere', 'Jose Rizal'], ['El Filibusterismo', 'Jose Rizal'], ['Florante at Laura', 'Francisco Balagtas'], ['Ibong Adarna', 'unknown author']].map(([term, meaning], i) => ({ id: `b${i}`, term, meaning, streak: 0 }));
  let seen = 0;
  for (let seed = 1; seed < 20; seed++) for (const q of Isk.makeQuiz(books, { count: 20, rnd: seeded(seed) })) {
    if (q.type === 'choice' && /Jose Rizal/.test(q.prompt)) assert.ok(!q.options.includes('Noli Me Tangere') || !q.options.includes('El Filibusterismo'), q.options.join(' | '));
    if (q.type !== 'identify' || !/Jose Rizal/.test(q.prompt)) continue;
    seen++;
    for (const book of ['Noli Me Tangere', 'el filibusterismo']) assert.ok(Isk.grade(q, book).right, book);
    assert.equal(Isk.grade(q, 'Florante at Laura').right, false);
  }
  assert.ok(seen > 5);
});

test('a meaning that contains its own term does not give it away', () => {
  const [q] = Isk.makeQuiz([{ id: 'x', term: 'Osmosis', meaning: 'Osmosis is water moving through a membrane', streak: 0 }], { count: 1, types: ['identify'] });
  assert.doesNotMatch(q.prompt, /osmosis/i);
  assert.match(q.prompt, /water moving through a membrane/);
});

test('questions are whole sentences, and false statements are told what is right', () => {
  const [cell] = lessons(), asked = [];
  for (let seed = 1; seed <= 20; seed++) asked.push(...Isk.makeQuiz(cell, { count: 20, rnd: seeded(seed) }));
  const whole = asked.filter((q) => /^\p{Lu}.*[.?:\u201d]$/u.test(q.prompt));
  assert.ok(whole.length / asked.length > 0.98, `${whole.length} of ${asked.length}: ${asked.filter((q) => !whole.includes(q)).slice(0, 3).map((q) => q.prompt)}`);
  const lies = asked.filter((q) => q.type === 'truefalse' && !q.answer);
  assert.ok(lies.length > 10);
  assert.ok(lies.every((q) => /[.!?]$/.test(q.why)));
  // Both answers come up, so that guessing "true" does not help.
  const truths = asked.filter((q) => q.type === 'truefalse').map((q) => q.answer), yes = truths.filter(Boolean).length / truths.length;
  assert.ok(yes > 0.3 && yes < 0.7, `${Math.round(yes * 100)} % true`);
});

test('the levels differ: easy asks for names, difficult lets the student judge', () => {
  const share = (level, forms) => { const all = Array.from({ length: 30 }, (_, n) => Isk.makeQuiz(lessons()[0], { count: 10, level, rnd: seeded(n + 1) })).flat(); return all.filter((q) => forms.includes(q.form)).length / all.length; };
  const think = ['judge', 'except', 'order', 'compare'], plainly = ['term', 'name', 'claim'];
  assert.ok(share('difficult', think) > share('average', think) && share('average', think) > share('easy', think), 'more to think about');
  assert.ok(share('easy', plainly) > share('average', plainly) && share('average', plainly) > share('difficult', plainly), 'less to recall');
  assert.equal(share('easy', ['judge']), 0);
});

// What questions are made of, besides the words of the lesson. Shorter words than these are not looked at.
const FRAME = new Set(`about after among answer belong belongs best blank both call choose comes comparison complete correct date describe described describes description does during equal except false fill find fits following formula full give goes happen happened happens here identify include includes judge last list listed mean means name only order place process refers right sentence serves shows stand stands state statement statements states take term that there these they things think this took true type under were what when which with your
  abbreviation command function phrase shortcut symbol word three four five seven eight nine
  alin dalawang hanapin hindi ibigay ikalawang isipin kabilang kahit kasunod kinabibilangan lamang mali naglalarawan nangyari noong pagkakasunod-sunod pahayag parehong patlang piliin punan sagot salita sumusunod sunod-sunod suriin tama tamang tawag tinutukoy tukuyin tumutukoy tungkol unang`.split(/\s+/));
/** The word itself and what it is made from: "releases" also counts as "release", "studied" as "study". */
const stems = (w) => [w, ...[/'s$/, /s$/, /es$/, /d$/, /ed$/, /ing$/].map((end) => w.replace(end, '')), w.replace(/ies$|ied$/, 'y'), w.replace(/ing$/, 'e'), w.replace(/es$/, 'is'), w.replace(/men$/, 'man')];
const wordsOf = (s) => String(s).toLowerCase().replace(/[‘’]/g, "'").match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || [];

test('a quiz keeps to the words, names and numbers of its lesson', () => {
  const cards = (...list) => list.map(([term, meaning, topic], i) => ({ id: `c${i}`, term, meaning, streak: 0, ...(topic && { topic }) }));
  const computing = { title: 'Introduction to Computing', notes: '# Generations\nThe first computers filled a whole room. Today a computer fits in a pocket.', cards: cards(['RAM', 'Random Access Memory', 'Acronyms'], ['ROM', 'Read Only Memory', 'Acronyms'], ['CPU', 'Central Processing Unit', 'Acronyms'], ['ALU', 'Arithmetic Logic Unit', 'Acronyms'], ['Third Generation (1964-1971)', 'Integrated circuits', 'Generations'], ['Fourth Generation (1971-present)', 'Microprocessors', 'Generations'], ['Second Generation (1956-1963)', 'Transistors', 'Generations']) };
  const dates = { title: 'Dates', notes: '', cards: cards(['1521', 'Magellan arrives in the Philippines'], ['1872', 'Execution of Gomburza'], ['1896', 'Start of the Philippine Revolution'], ['June 12, 1898', 'Declaration of independence']) };
  let asked = 0;
  for (const lesson of [computing, dates, ...lessons()]) {
    const own = new Set([lesson.title, lesson.notes, ...lesson.cards.flatMap((c) => [c.term, c.meaning, c.topic || ''])].flatMap(wordsOf).flatMap((w) => [w, ...w.split(/[-']/)]).flatMap(stems));
    const known = (w) => FRAME.has(w) || stems(w).some((s) => own.has(s)) || (/[-']/.test(w) && w.split(/[-']/).every((p) => !p || known(p)));
    for (const level of LEVELS) for (let seed = 1; seed <= 20; seed++) for (const q of Isk.makeQuiz(lesson, { count: 20, level, rnd: seeded(seed) })) {
      const all = [q.ask, q.prompt, ...(q.options || []), ...(q.lines || []), ...(q.answers || []), q.answer, q.why, ...Object.values(q.means || {})].filter((x) => typeof x === 'string');
      asked++;
      assert.deepEqual(all.flatMap(wordsOf).filter((w) => (w.length > 3 || /\d{2}/.test(w)) && !known(w)), [], `${lesson.title}: ${q.prompt} ${(q.options || q.lines || []).join(' | ')}`);
      // A name with capitals of its own keeps them: "the Third Generation", not "the third Generation".
      for (const text of all) assert.doesNotMatch(text, /\b(?:second|third|fourth) Generation/, text);
    }
  }
  assert.ok(asked > 1000);
});

test('wrong answers are other terms of the same lesson', () => {
  const [, heroes] = lessons(), names = new Set(heroes.cards.flatMap((c) => [c.term, ...c.meaning.split(/;\s*/)]).map(plain)), years = new Set(JSON.stringify(heroes).match(/\d{4}/g));
  const quiz = Array.from({ length: 10 }, (_, n) => Isk.makeQuiz(heroes, { count: 20, level: 'easy', types: ['choice'], rnd: seeded(n + 1) })).flat().filter((q) => q.form === 'term');
  assert.ok(quiz.length > 20);
  for (const q of quiz) for (const o of q.options) assert.ok(names.has(plain(o)) || years.has(o), `${q.prompt} ${o}`);
  // "RAM" stands for one of the names in the lesson, never for one that only sounds like it.
  const short = [['RAM', 'Random Access Memory'], ['ROM', 'Read Only Memory'], ['CPU', 'Central Processing Unit'], ['ALU', 'Arithmetic Logic Unit']].map(([term, meaning], i) => ({ id: `s${i}`, term, meaning, streak: 0 })), said = new Set(short.map((c) => c.meaning));
  const full = Array.from({ length: 20 }, (_, n) => Isk.makeQuiz(short, { count: 20, types: ['choice'], rnd: seeded(n + 1) })).flat().filter((q) => /stand for\?$/.test(q.prompt));
  assert.ok(full.length > 5);
  for (const q of full) for (const o of q.options) assert.ok(said.has(o), `${q.prompt} ${o}`);
  // One term alone has nothing to choose from, so it is asked by name.
  const [q] = Isk.makeQuiz([{ id: 'x', term: 'Osmosis', meaning: 'the movement of water through a membrane', streak: 0 }], { count: 1, types: ['choice'], rnd: seeded(4) });
  assert.equal(q.type, 'identify');
});
