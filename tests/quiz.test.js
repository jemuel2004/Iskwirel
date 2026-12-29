/* The quizzes: every question can be answered, says nothing twice and does not give its answer away.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis; // js/sample.js expects a page
for (const part of ['logic', 'language', 'explain', 'lesson', 'questions', 'quiz', 'sample']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

/** A repeatable random number source, so failures can be reproduced. */
function seeded(seed) {
  let s = seed * 7919;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const card = (i, streak = 0) => ({ id: `c${i}`, term: `Term ${'abcdefghijklmnop'[i]}`, meaning: `meaning number ${i} in words`, streak });
const ALL = Object.keys(Isk.TYPES), LEVELS = Object.keys(Isk.LEVELS);
const lessons = () => Isk.sampleData('Ana').reviewers;
/** A lesson with everything there is to ask about: meanings, a comparison, lists, stages, advantages, letters and reasons. */
const network = () => ({
  title: 'Networks and Security',
  notes: `# Kinds of networks
A LAN covers one building. The internet is the largest WAN of all.
A WAN is slower because its data travels through many routers.
# Protection
Encryption protects a password on its way because nobody can read it without the key.
A firewall cannot stop phishing because the message was invited by the user.
Backups are kept in another building because a fire can destroy the server room.
Most attacks begin with phishing.`,
  cards: [
    ['LAN', 'Area: one building. Speed: high. Owner: one company', 'Kinds of networks'], ['WAN', 'Area: many countries. Speed: low. Owner: several providers', 'Kinds of networks'], ['MAN', 'Area: one city. Speed: medium. Owner: the city', 'Kinds of networks'],
    ['Router', 'a device that sends data from one network to another', 'Devices'], ['Switch', 'a device that connects computers inside one network', 'Devices'], ['Modem', 'a device that turns signals of the telephone line into data', 'Devices'], ['Firewall', 'a device that filters the traffic that enters and leaves a network', 'Devices'],
    ['Encryption', 'makes data unreadable for anyone without the key', 'Protection'], ['Antivirus software', 'finds and removes harmful programs', 'Protection'], ['Backup', 'keeps a second copy of all files', 'Protection'], ['Phishing', 'a false message that asks for a password', 'Protection'],
    ['Stages of incident response', 'Preparation; Detection; Containment; Recovery', 'Response'], ['Types of malware', 'Virus; Worm; Trojan horse; Spyware', 'Threats'], ['Types of topology', 'Star; Ring; Bus; Mesh', 'Kinds of networks'],
    ['Advantages of a network', 'Files can be shared by everyone; One printer serves the whole office; Messages arrive at once', 'Kinds of networks'], ['Disadvantages of a network', 'A virus spreads to every computer; The cables cost money; Someone has to manage it', 'Kinds of networks'],
    ['VPN', 'Virtual Private Network', 'Protection'], ['DNS', 'Domain Name System', 'Protection'],
  ].map(([term, meaning, topic], i) => ({ id: `n${i}`, term, meaning, topic, streak: 0 })),
});
const plain = (s) => Isk.plainWords(s);
const SAME = /^(?:correct|untrue|judge|pairs|mismatch)$/; // these are always asked in the same words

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
  for (const reviewer of [...lessons(), network()]) for (const level of LEVELS) for (let seed = 1; seed <= 25; seed++) {
    const quiz = Isk.makeQuiz(reviewer, { count: 20, level, rnd: seeded(seed) });
    assert.equal(quiz.length, 20, reviewer.title);
    for (const q of quiz) { forms.add(q.form); checkQuestion(q, `${reviewer.title}, ${level}, ${seed}`); }
    const asked = quiz.map((q) => q.prompt + (SAME.test(q.form) ? (q.lines || q.options).join() : ''));
    assert.equal(new Set(asked).size, asked.length, 'nothing is asked twice');
  }
  for (const form of ['term', 'meaning', 'blank', 'remark', 'group', 'member', 'pairs', 'mismatch', 'except', 'compare', 'order', 'differ', 'reason', 'correct', 'untrue', 'judge', 'claim', 'fact', 'name', 'fill', 'missing', 'all']) assert.ok(forms.has(form), `${form} is never used`);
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
  for (const q of asked(LISTS.records, 'name')) assert.match(`${q.prompt} ${q.answer}`, /^What is the (?:largest planet\? Jupiter|smallest country\? Vatican City|longest river\? Nile River|deepest lake\? Lake Baikal|largest ocean\? Pacific Ocean)$/, 'the record is asked for, not its name');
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
const FRAME = new Set(`about according after among answer because belong belongs best blank both call check choose comes compare comparison complete correct correctly date describe described describes description does differ during each equal except explain false fill find first fits following formula from full give given goes happen happened happens here identify include includes judge last lesson list lists listed matched mean means name only order pair pairs place process reason refers right says sentence serves shows stand stands state statement statements states take term that there these they things think this took true type under were what when which while with words your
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
  for (const lesson of [computing, dates, network(), ...lessons()]) {
    const own = new Set([lesson.title, lesson.notes, ...lesson.cards.flatMap((c) => [c.term, c.meaning, c.topic || ''])].flatMap(wordsOf).flatMap((w) => [w, ...w.split(/[-']/)]).flatMap(stems));
    const known = (w) => FRAME.has(w) || (w === 'have' && own.has('has')) || stems(w).some((s) => own.has(s)) || (/[-']/.test(w) && w.split(/[-']/).every((p) => !p || known(p)));
    for (const level of LEVELS) for (let seed = 1; seed <= 20; seed++) for (const q of Isk.makeQuiz(lesson, { count: 20, level, rnd: seeded(seed) })) {
      const all = [q.ask, q.prompt, ...(q.options || []), ...(q.lines || []), ...(q.answers || []), q.answer, q.why, ...Object.values(q.means || {})].filter((x) => typeof x === 'string');
      asked++;
      assert.deepEqual(all.flatMap(wordsOf).filter((w) => (w.length > 3 || /\d{2}/.test(w)) && !known(w)), [], `${lesson.title}: ${q.prompt} ${(q.options || q.lines || []).join(' | ')}`);
      // A name with capitals of its own keeps them: "the Third Generation", not "the third Generation".
      for (const text of all) assert.doesNotMatch(text, /\b(?:second|third|fourth) Generation|\bmagellan/, text);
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

test('no fact is asked twice while there are others, and no statement is shown twice', () => {
  for (const lesson of [network(), ...lessons()]) for (const level of LEVELS) for (let seed = 1; seed <= 20; seed++) {
    const quiz = Isk.makeQuiz(lesson, { count: 10, level, rnd: seeded(seed) }), facts = quiz.map((q) => q.fact), shown = quiz.filter((q) => /^(?:correct|untrue|judge)$/.test(q.form)).flatMap((q) => q.shows);
    assert.equal(new Set(facts).size, facts.length, `${lesson.title}, ${level}, ${seed}: ${facts.join(' | ')}`);
    assert.equal(new Set(shown).size, shown.length, `${lesson.title}, ${level}, ${seed}: ${shown.join(' | ')}`);
  }
});

test('a quiz mixes its types, and what there is to know, to understand and to judge', () => {
  const count = (list, key) => list.reduce((all, q) => ({ ...all, [q[key]]: (all[q[key]] || 0) + 1 }), {}), between = (n, low, high, what) => assert.ok(n >= low && n <= high, `${what}: ${n}`);
  const all = (level) => Array.from({ length: 40 }, (_, n) => Isk.makeQuiz(network(), { count: 10, level, rnd: seeded(n + 1) }));
  const usual = all('average'), types = count(usual.flat(), 'type'), deep = count(usual.flat(), 'deep');
  between(types.choice / 40, 4, 6.5, 'choices'); between(types.truefalse / 40, 1.2, 2.6, 'true or false'); between(types.identify / 40, 1.4, 3, 'identification'); between(types.list / 40, 0.3, 1.4, 'lists');
  between(deep[1] / 40, 3, 5.5, 'to know'); between(deep[2] / 40, 2.4, 5, 'to understand'); between(deep[3] / 40, 1.4, 3.5, 'to judge');
  // Not one kind of question over and over.
  for (const quiz of usual) assert.ok(Math.max(...Object.values(count(quiz, 'form'))) <= 3, JSON.stringify(count(quiz, 'form')));
  assert.ok((count(all('easy').flat(), 'deep')[3] || 0) < 40 && count(all('difficult').flat(), 'deep')[3] > deep[3], 'a difficult quiz has more to judge');
});

/** A lesson that explains much and defines little, as many handouts on system administration do. */
const handout = () => ({
  title: 'System Administration',
  notes: `# Account provisioning
When a user leaves the company, the account must be disabled on the same day. All the files of the account are backed up before they are deleted. Each has its own home folder.
# Performing backups
Backups are boring, but they are absolutely necessary. Working around a problem is usually faster than writing a report about it. The next pages show a schedule.
# Installing software
New software must be tested before it reaches the whole office. The agencies stated that old versions are often attacked. In 1995 the first update service was opened.
# Monitoring
Users seldom report a problem unless it is severe. Large installations need two administrators at every hour. You should read this again. A second system was tested in 1998.`,
  cards: [['Account provisioning', 'the process of adding and removing users', 'Account provisioning'], ['Baselining', 'measuring the normal load of a system', 'Monitoring'], ['Patch', 'a small program that repairs a weakness', 'Installing software'], ['Tasks of an administrator', 'Adding users; Backing up files; Watching the system', 'Monitoring']]
    .map(([term, meaning, topic], i) => ({ id: `h${i}`, term, meaning, topic, streak: 0 })),
});

test('what the lesson explains without naming a term is asked too, in its own words', () => {
  const lesson = handout(), clear = ['When a user leaves the company', 'All the files of the account', 'Backups are boring', 'Working around a problem', 'New software must be tested', 'In 1995 the first update service', 'Users seldom report', 'Large installations need'], met = new Set(), own = plain(lesson.notes);
  let changed = 0;
  for (const level of LEVELS) for (let seed = 1; seed <= 25; seed++) {
    const quiz = Isk.makeQuiz(lesson, { count: 20, level, rnd: seeded(seed) });
    quiz.forEach((q) => checkQuestion(q, `handout ${level} ${seed}`));
    for (const q of quiz.filter((x) => !x.cardId)) {
      assert.ok(/^(?:fact|correct|untrue|judge)$/.test(q.form), q.form);
      if (q.type !== 'truefalse') continue;
      for (const start of clear) if (q.why.startsWith(start)) met.add(start);
      assert.equal(own.includes(plain(q.prompt)), q.answer, q.prompt); // as it is written there, or with one word that is wrong
      if (!q.answer) { changed++; const a = plain(q.prompt).split(' '), b = plain(q.why).split(' '); assert.ok(a.length === b.length && a.filter((w, i) => w !== b[i]).length <= 2, q.prompt); }
    }
    // Nobody knows which agencies, whose home folder, and which pages.
    const all = JSON.stringify(quiz.map((q) => [q.prompt, q.options, q.lines]));
    assert.doesNotMatch(all, /agencies|Each has|next pages|You should|A second system/);
  }
  assert.ok(met.size > 5, [...met].join(' | '));
  assert.ok(changed > 5, String(changed));
});

test('a short lesson is asked everything twice at most, and never twice in a row', () => {
  const few = { title: 'Water', notes: '', cards: handout().cards.slice(0, 3).concat({ id: 'x', term: 'Osmosis', meaning: 'the movement of water through a membrane', streak: 0 }) };
  for (const level of LEVELS) for (let seed = 1; seed <= 20; seed++) {
    const quiz = Isk.makeQuiz(few, { count: 20, level, rnd: seeded(seed) }), times = {};
    for (const q of quiz) times[q.fact] = (times[q.fact] || 0) + 1;
    assert.ok(quiz.length >= 6, String(quiz.length));
    assert.ok(Object.values(times).every((n) => n < 3), JSON.stringify(times));
    const beside = quiz.filter((q, i) => i && q.cardId === quiz[i - 1].cardId).length;
    assert.ok(beside < 2, quiz.map((q) => q.cardId).join());
  }
});

test('a long question leaves out examples in brackets, and never the end of a condition', () => {
  const adapters = 'can be specific to an application (e.g., built against the client libraries of its vendor) or specific to a class of applications (e.g., can interact with any application through a standard protocol, such as SOAP, SMTP or Action Message Format (AMF))';
  assert.equal(Isk.inShort(adapters), 'can be specific to an application or specific to a class of applications');
  const rules = 'takes the business rules out of the applications and keeps them in one system, so that even if one of the applications is replaced by another one of a different vendor, the rules do not have to be written again';
  assert.equal(Isk.inShort(rules), 'takes the business rules out of the applications and keeps them in one system');
  assert.equal(Isk.inShort('a short meaning (e.g. this one), as it is'), 'a short meaning (e.g. this one), as it is');
  assert.doesNotMatch(Isk.inShort('limits the damage by isolating the systems that were affected, which takes time when nobody knows how many of them there are in the whole company'), /[,;]$/);
});

test('a false line of a list is told where it belongs', () => {
  const quiz = Array.from({ length: 40 }, (_, n) => Isk.makeQuiz(network(), { count: 20, types: ['truefalse'], rnd: seeded(n + 1) })).flat().filter((q) => !q.answer && /^The lesson (?:lists|says) this/.test(q.prompt));
  assert.ok(quiz.length > 5, String(quiz.length));
  for (const q of quiz) { const what = q.prompt.match(/: \u201c(.*)\u201d$/)[1]; assert.ok(q.why.includes(what) && q.why !== q.prompt && q.why.length < 200, `${q.prompt} -> ${q.why}`); }
});

test('a quiz of a few cards ends before it gets tiresome', () => {
  const few = network().cards.slice(3, 6);
  for (const level of LEVELS) { const n = Isk.makeQuiz(few, { count: 20, level, rnd: seeded(4) }).length; assert.ok(n >= 6 && n <= 12, `${level}: ${n}`); }
});

test('the wrong answers are of the same kind as the right one', () => {
  const lesson = network(), asked = Array.from({ length: 40 }, (_, n) => Isk.makeQuiz(lesson, { count: 20, level: LEVELS[n % 3], rnd: seeded(n + 1) })).flat(), of = (form) => { const some = asked.filter((q) => q.form === form); assert.ok(some.length > 4, form); return some; };
  const topics = new Map(lesson.cards.map((c) => [c.term, c.topic])), own = new Set(wordsOf(JSON.stringify(lesson)));
  // "Which device ...?" has four devices to choose from.
  for (const q of of('term').filter((q) => /^Which device /.test(q.prompt))) assert.deepEqual([...new Set(q.options.map((o) => topics.get(o)))], ['Devices'], q.options.join(' | '));
  // "Virtual Protection Network": other words of the lesson with the same letters.
  const letters = (s) => s.split(' ').map((w) => w[0]).join(''), full = of('meaning').filter((q) => /stand for\?$/.test(q.prompt));
  assert.ok(full.length > 4);
  for (const q of full) for (const o of q.options) { assert.equal(letters(o), letters(q.answer), o); assert.ok(wordsOf(o).every((w) => own.has(w)), o); }
  // Remarks stand next to remarks, names next to names.
  for (const q of of('remark')) assert.ok(q.options.every((o) => o.split(' ').length > 2), q.options.join(' | '));
  for (const q of of('member')) assert.ok(q.options.every((o) => o.split(' ').length < 4), q.options.join(' | '));
  // Two statements that say the same of two things would show each other to be wrong.
  for (const q of [...of('correct'), ...of('untrue')]) q.options.forEach((a, i) => q.options.slice(i + 1).forEach((b) => { const x = new Set(wordsOf(a).filter((w) => w.length > 3)), y = wordsOf(b).filter((w) => w.length > 3); assert.ok(y.filter((w) => x.has(w)).length <= 0.75 * Math.min(x.size, y.length), `${a} | ${b}`); }));
});

test('cards that were read badly are asked last', () => {
  const broken = [['However', 'the second one is used in most offices'], ['Results of this', 'they are shown in the figure above'], ['Network a', 'of the (first']].map(([term, meaning], i) => ({ id: `x${i}`, term, meaning, topic: 'Devices', streak: 0 }));
  const lesson = network(); lesson.cards.unshift(...broken);
  for (let seed = 1; seed <= 20; seed++) assert.ok(Isk.makeQuiz(lesson, { count: 10, rnd: seeded(seed) }).every((q) => !q.cardId.startsWith('x')), `seed ${seed}`);
});

test('a heading with a list below it is no answer by itself', () => {
  const cards = [['Place', 'the way a product reaches its customers'], ['Price', 'the amount that a customer pays'], ['Promotion', 'the ways to tell customers about a product'], ['Place (typical decisions)', 'Choose the shops; Plan the transport; Keep enough goods in store'], ['Price (typical decisions)', 'Set the first price; Give discounts; Allow payment in parts'], ['Promotion (typical decisions)', 'Choose the media; Write the message; Plan the budget']].map(([term, meaning], i) => ({ id: `m${i}`, term, meaning, topic: 'Marketing mix', streak: 0 }));
  const asked = Array.from({ length: 30 }, (_, n) => Isk.makeQuiz(cards, { count: 20, level: LEVELS[n % 3], rnd: seeded(n + 1) })).flat();
  for (const q of asked) for (const text of [q.prompt, ...(q.options || []), ...(q.lines || []), ...(q.type === 'identify' ? [q.answer] : [])]) assert.doesNotMatch(text, /\(typical decisions\)/, `${q.form}: ${text}`);
  assert.ok(asked.some((q) => /[Tt]ypical decisions of (?:place|price|promotion)/.test(q.prompt)));
});

test('the answer key is right: what is called true stands in the lesson, what is called false does not', () => {
  const lesson = network(), { known } = Isk.lesson(lesson), notes = plain(lesson.notes), cards = lesson.cards, by = new Map(cards.map((c) => [plain(c.term), c]));
  const said = new Map(cards.map((c) => [plain(Isk.sentenceOf(c, known) || `${c.term}: ${c.meaning}`), c])), kinds = { membership: 0, rows: 0, others: 0 };
  /** Is this so, as far as the lesson tells? Read from the lesson here, without asking the app. */
  const holds = (text) => {
    const m = text.match(/^(.+) is one of the four (.+)\.$/), row = text.match(/^In the lesson, the (\w+) of (\w+) is given as \u201c(.+)\u201d\.$/), said1 = text.match(/^The lesson (?:lists|says) this (?:under|about) \u201c?(.+?)\u201d?: \u201c(.+)\u201d$/), after = text.match(/^Among the (.+), (.+) comes right after (.+)\.$/), many = text.match(/^There are (\w+) (.+)\.$/);
    if (m) { kinds.membership++; return plain(by.get(plain(m[2])).meaning).split(' ').includes(plain(m[1]).split(' ')[0]); }
    if (row) { kinds.rows++; return plain(by.get(plain(row[2])).meaning).includes(plain(`${row[1]} ${row[3]}`)); }
    if (said1) return plain(by.get(plain(said1[1])).meaning).includes(plain(said1[2]));
    if (after) { const items = by.get(plain(after[1])).meaning.split('; ').map(plain); return items.indexOf(plain(after[2])) === items.indexOf(plain(after[3])) + 1; }
    if (many) return many[1] === 'four';
    kinds.others++;
    return said.has(plain(text)) || notes.includes(plain(text));
  };
  for (const level of LEVELS) for (let seed = 1; seed <= 40; seed++) for (const q of Isk.makeQuiz(lesson, { count: 20, level, rnd: seeded(seed) })) {
    if (q.type === 'truefalse') assert.equal(holds(q.prompt), q.answer, q.prompt);
    if (q.form === 'judge') assert.deepEqual(q.lines.map(holds), q.truths, q.lines.join(' | '));
    if (q.form === 'correct' || q.form === 'untrue') assert.deepEqual(q.options.map(holds), q.options.map((o) => (o === q.answer) === (q.form === 'correct')), q.options.join(' | '));
    if (q.form === 'pairs' || q.form === 'mismatch') assert.deepEqual(q.options.map((o) => { const [term, meaning] = o.split(' \u2013 '); return plain(by.get(plain(term)).meaning) === plain(meaning); }), q.options.map((o) => (o === q.answer) === (q.form === 'pairs')), q.options.join(' | '));
    if (q.form === 'term' || q.form === 'name') assert.ok(by.has(plain(q.answer)) || cards.some((c) => c.meaning === q.answer), q.answer);
  }
  assert.ok(Object.values(kinds).every((n) => n > 20), JSON.stringify(kinds));
});

const lessonOf = (title, notes, ...cards) => ({ title, notes, cards: cards.map(([term, meaning, topic], i) => ({ id: `k${i}`, term, meaning, topic, streak: 0 })) });
/** The questions of many quizzes about one lesson, each of them once and checked. */
function manyOf(lesson, forms, times = 25) {
  const all = new Map();
  for (const level of LEVELS) for (let seed = 1; seed <= times; seed++) for (const q of Isk.makeQuiz(lesson, { count: 20, level, rnd: seeded(seed) })) { checkQuestion(q, `${lesson.title}, ${level}, ${seed}`); all.set([q.form, q.prompt, ...(q.lines || []), ...(q.options || [])].join('|'), q); }
  return [...all.values()].filter((q) => !forms || forms.includes(q.form));
}
/** Everything that a question shows before it is answered. */
const seenIn = (q) => [q.prompt, ...(q.lines || []), ...(q.options || [])];

const revolution = lessonOf('The Philippine Revolution', `# The Katipunan
Andres Bonifacio founded the Katipunan in 1892. Emilio Aguinaldo declared the independence in 1898. The Filipinos drove out the last soldiers of the garrison.
# The Propaganda Movement
Graciano Lopez Jaena started La Solidaridad in 1889. Jose Rizal published his first novel in 1887. Marcelo H. del Pilar edited the newspaper for five years.`,
['Andres Bonifacio', 'the founder of the Katipunan', 'The Katipunan'], ['Emilio Aguinaldo', 'the first president of the Philippines', 'The Katipunan'], ['Emilio Jacinto', 'the writer of the Kartilya', 'The Katipunan'], ['Filipinos', 'the people who fought for their freedom', 'The Katipunan'], ['Katipunan', 'a secret society that wanted freedom from Spain', 'The Katipunan'], ['Kartilya', 'the book of rules of the society', 'The Katipunan'],
['Jose Rizal', 'the writer of Noli Me Tangere', 'The Propaganda Movement'], ['Graciano Lopez Jaena', 'the first editor of La Solidaridad', 'The Propaganda Movement'], ['Marcelo H. del Pilar', 'the second editor of La Solidaridad', 'The Propaganda Movement'], ['La Solidaridad', 'the newspaper of the Propaganda Movement', 'The Propaganda Movement'],
['1892', 'the Katipunan was founded in Manila', 'Dates'], ['1896', 'the revolution began', 'Dates'], ['1898', 'the independence was declared in Kawit', 'Dates']);

test('a person is only mistaken for a person, a year for a year and a thing for a thing', () => {
  const people = ['Andres Bonifacio', 'Emilio Aguinaldo', 'Emilio Jacinto', 'Jose Rizal', 'Graciano Lopez Jaena', 'Marcelo H. del Pilar'], things = ['Katipunan', 'Kartilya', 'La Solidaridad'], kind = (o) => (people.includes(o) ? 'person' : things.includes(o) ? 'thing' : /^\d{4}$/.test(o) ? 'year' : o), met = {};
  const asked = manyOf(revolution);
  for (const q of asked.filter((x) => /^(?:term|blank)$/.test(x.form))) {
    const kinds = [...new Set(q.options.map(kind))];
    assert.equal(kinds.length, 1, `${q.prompt} ${q.options.join(' | ')}`);
    met[kinds[0]] = (met[kinds[0]] || 0) + 1;
  }
  assert.ok(met.person > 5 && met.thing > 2 && met.year > 1, JSON.stringify(met));
  for (const text of asked.flatMap(seenIn)) {
    // Nobody says of all the Filipinos that they were one man, and of one man that he was the people.
    assert.doesNotMatch(text, /Filipinos (?:was|founded|declared|started|published|edited|were the (?:first|founder|writer))|(?:Bonifacio|Aguinaldo|Jacinto|Rizal|Jaena|Pilar) (?:were|was the people|was the (?:book|newspaper)|drove out)/, text);
    assert.doesNotMatch(text, /\bthe La\b|\bthe (?:the|Jose|Emilio|Andres)\b/, text); // the little word would show what is false
  }
});

const goals = lessonOf('Security goals', '', ['Confidentiality', 'Threat: somebody reads a letter that was sent to another person. Protection: encryption of all the files that leave the office', 'Goals'], ['Integrity', 'Threat: somebody changes a file on its way without being noticed. Protection: a checksum that is compared when the file arrives', 'Goals'],
  ['Availability', 'Threat: too many requests keep a service from answering anybody. Protection: a second server that takes over at once', 'Goals'], ['Authenticity', 'Threat: somebody pretends to be the sender of a message. Protection: a signature that only the sender can make', 'Goals']);

test('a table with whole sentences in it is asked in words that fit them', () => {
  const asked = manyOf(goals, ['compare']), under = (label) => goals.cards.map((c) => plain(c.meaning.match(new RegExp(`${label}: ([^.]+)`))[1]));
  for (const q of asked) {
    const [, label, said] = q.prompt.match(/^For which goal does the lesson give this under \u201c(Threat|Protection)\u201d\? \u201c(.+)\u201d$/) || q.prompt.match(/^What does the lesson give under \u201c(Threat|Protection)\u201d for (\w+)\?$/) || [];
    assert.ok(label, q.prompt);
    if (/^For/.test(q.prompt)) { assert.deepEqual([...q.options].sort(), ['Authenticity', 'Availability', 'Confidentiality', 'Integrity']); assert.ok(plain(goals.cards.find((c) => c.term === q.answer).meaning).includes(plain(said)), q.prompt); }
    else { for (const o of q.options) assert.ok(under(label).includes(plain(o)), o); assert.ok(plain(goals.cards.find((c) => plain(c.term) === plain(said)).meaning).includes(plain(q.answer)), q.prompt); }
  }
  assert.ok(asked.some((q) => /^For/.test(q.prompt)) && asked.some((q) => /^What/.test(q.prompt)));
});

const traffic = lessonOf('Network traffic', `# Firewalls
Rules permit or restrict the traffic between two networks. A typical firewall sits between the office and the internet. Alice sends her public key K , it should reach Bob unchanged.
The packets can be large. A _____ is missing here. A firewall stops most attacks that come from outside.
# Speed
Designers choose copper or fibre for a new link. Latency is measured in milliseconds in every report. The load balancer balances the load of all servers.`,
['Firewall', 'a device that filters the traffic between two networks', 'Firewalls'], ['Router', 'a device that sends packets from one network to another', 'Firewalls'], ['Switch', 'a device that connects the computers of one office', 'Firewalls'], ['Packet', 'a small piece of a message', 'Firewalls'],
['Bandwidth', 'the amount of traffic that a link carries in a second', 'Speed'], ['Latency', 'the time that a packet needs to arrive', 'Speed'], ['Load balancer', 'the load balancer balances the load', 'Speed'], ['Weight painting', 'the step that sets how strongly a bone pulls the skin', 'Speed'],
['Orchestration', 'Needs one leader; Known to all; One plan for every service', 'Speed'], ['Choreography', 'Every service acts by itself; Events tell what to do; No leader', 'Speed']);

test('what cannot be answered, or answers itself, is not asked', () => {
  const asked = manyOf(traffic), all = asked.flatMap(seenIn).join('\n');
  assert.doesNotMatch(all, /key K|_____ is missing|packets can be large/, 'a lost sign, a gap of the file, and what everybody would say yes to');
  // "What does the load balancer do? It balances the load."
  for (const q of asked.filter((x) => /^(?:term|name|meaning|pairs|mismatch)$/.test(x.form))) assert.ok(!seenIn(q).some((t) => /balances the load/i.test(t)), q.prompt);
  // "A full backup makes copies of all files", "Services must be available": the question would name its answer.
  const backups = lessonOf('Backups', '', ['Full backups and partial backups', 'A full backup makes copies of all files, no matter when they were made', 'Backups'], ['Availability', 'how often a service is available to its users', 'Backups'], ['Rotation', 'the plan that says which tape is used on which day', 'Backups'], ['Archive', 'files that are kept for many years', 'Backups'], ['Mirror', 'a second disk that holds the same data at all times', 'Backups'], ['Snapshot', 'the state of a disk at one moment', 'Backups']);
  const direct = manyOf(backups, ['term', 'name']);
  assert.ok(direct.length > 5);
  for (const q of direct) assert.doesNotMatch(q.answer, /^(?:Full backups|Availability)/, q.prompt);
  // "A complex and error-prone task" is nearly everything, and "Purpose of squash and stretch" is too near to the principle of it.
  const drawing = lessonOf('Animation', '', ['Rigging a character', 'A complex and error-prone task', 'Work'], ['Purpose of squash and stretch', 'To give a sense of weight and flexibility to drawn objects', 'Work'], ['Squash and stretch principle', 'The volume of an object stays the same when it is pressed or pulled', 'Work'], ['Anticipation', 'A small movement that prepares the viewers for a large one', 'Work'], ['Staging', 'The way in which an idea is shown so that it is clear to the viewers', 'Work'], ['Overlapping action', 'The tendency of parts of the body to move at different rates', 'Work'], ['Solid drawing', 'Drawing with volume and weight in three-dimensional space', 'Work']);
  const drawn = manyOf(drawing, ['term', 'name', 'meaning', 'claim']);
  assert.ok(drawn.some((q) => q.form === 'claim' && /Rigging a character/.test(q.prompt)), 'it is still a statement to judge');
  for (const q of drawn) {
    if (/^(?:term|name)$/.test(q.form)) assert.notEqual(q.answer, 'Rigging a character', q.prompt);
    if (q.form === 'term') assert.ok(!(q.options.includes('Purpose of squash and stretch') && q.options.includes('Squash and stretch principle')), q.options.join(' / '));
  }
  // The right answer is not the only one of its form: "Based on secrets" among names, "Needing two factors" beside "To avoid ...".
  const safe = lessonOf('Security', '', ['Cryptography', 'Based on secrets; Slow', 'Work'], ['Passwords', 'Biometrics; One-time passwords; Password managers', 'Work'], ['Firewall', 'Easy to install; Placed at the gateway', 'Work'], ['Multi-factor authentication', 'Need two or more factors for authentication', 'Work'], ['Session hijacking', 'Intercept an already-established session to bypass authentication', 'Work'], ['Practice safe computing', 'Avoid sources of infection, download from only good sites, etc', 'Work'], ['Masquerading', 'Pretend to be an authorized user to get more rights', 'Work'], ['Auditing', 'Record the time, the user and the type of all attempts to log in', 'Work']);
  for (const q of manyOf(safe, ['remark', 'meaning'])) {
    const phrase = q.options.map((s) => (/^To /.test(s) ? 'to' : /^\p{L}+ing /u.test(s) ? 'doing' : Isk.isPhrase(s) ? 'phrase' : 'name')), right = phrase[q.options.indexOf(q.answer)];
    assert.ok(phrase.filter((x) => x === right).length > 1, `${q.prompt} ${q.options.join(' / ')}`);
  }
  // A blank needs enough words around it.
  for (const q of asked.filter((x) => /^(?:blank|fill)$/.test(x.form))) assert.ok(wordsOf(q.prompt).filter((w) => w.length > 3).length > 3, q.prompt);
});

test('the other choices look like the answer: something to do beside something to do', () => {
  const lesson = lessonOf('Incident response', '', ['Preparation', 'Write the response plan; Train the whole team; Set up the tools', 'Phases'], ['Identification', 'Detect the event; Decide if it is an incident', 'Phases'], ['Recovery', 'Restore the files from a backup; Watch the systems for a while', 'Phases'],
    ['Server', 'Checks the certificate of the client; Keeps a list of sessions; Sends a key to the client', 'Keys'], ['Client', 'Makes a random number; Encrypts the number with the public key', 'Keys'], ['Gateway', 'Finds and removes harmful mail; Also counts the messages of a day', 'Keys'],
    ['Passwords', 'Easy to change at any time; Quick to use; Hard to remember for most users', 'Factors'], ['Fingerprints', 'Impossible to forget; Difficult to copy without special tools', 'Factors'], ['Smart cards', 'Cheap to make; Easy to lose on the way to work', 'Factors']);
  const asked = manyOf(lesson, ['remark', 'except']);
  for (const form of ['remark', 'except']) assert.ok(asked.filter((q) => q.form === form).length > 5, form);
  // "Easy to change" beside "Train the whole team" would not be a choice at all.
  const look = (s) => Isk.shapeOf(s).replace('whole', 'thing');
  for (const q of asked) { assert.deepEqual([...new Set(q.options.map(look))], [look(q.answer)], `${q.prompt} ${q.options.join(' / ')}`); assert.ok(!q.options.some((s) => /;/.test(s)), q.options.join(' / ')); }
});

test('lists of kinds and of qualities are asked in good English, and never answer themselves', () => {
  const work = lessonOf('Systems', '', ['Maintenance', 'Corrective; Adaptive; Perfective; Preventive', 'Work'], ['Linux', 'Reliable; Secure; Portable', 'Work'], ['Communication', 'Verbal; Nonverbal; Written', 'Work'], ['Types of testing', 'Unit testing; Integration testing; System testing; Acceptance testing', 'Work'],
    ['Steps in risk assessment', 'Identify assets; Identify threats; Assess vulnerabilities; Recommend controls', 'Work'], ['Operating systems', 'Windows; Linux; macOS', 'Work'], ['Types of malware', 'Virus; Worm; Ransomware', 'Work'], ['Duties of an administrator', 'Install software; Manage user accounts; Back up data', 'Work'], ['Middleware', 'Software that connects different applications', 'Work'], ['Hypervisor', 'Creates and runs virtual machines', 'Work']);
  const asked = manyOf(work, null, 40), prompts = asked.map((q) => q.prompt), all = asked.flatMap(seenIn);
  assert.ok(prompts.some((s) => /^Which of the following can be .+ or .+, according to the lesson\?$/.test(s)));
  assert.ok(prompts.some((s) => /^What (?:three|four) kinds of (?:maintenance|communication) does the lesson name\?$/.test(s)));
  for (const s of all) {
    assert.doesNotMatch(s, /\b(?:[Mm]aintenance|[Cc]ommunication|Linux) includes?\b|[Tt]here are (?:two|three|four) operating systems|the three operating systems (?!in the lesson)/, s);
    assert.doesNotMatch(s, /(?:[Uu]nit|[Ii]ntegration|[Ss]ystem|[Aa]cceptance) testing\W* is one of the four types of testing/, s);
  }
  for (const q of asked) {
    // Beside "Identify threats" stands something else to do, and beside "Unit testing" no "Worm".
    if (q.form === 'member' || q.form === 'except') assert.ok(!/types of testing/.test(q.prompt), q.prompt);
    if (/^(?:member|except)$/.test(q.form) && /steps in risk assessment/.test(q.prompt)) for (const s of q.options) assert.match(s, /^(?:Identify|Assess|Recommend|Install|Manage|Back up) /, s);
    if (/^(?:member|except|remark)$/.test(q.form) && /Maintenance|Communication|Linux/.test(q.prompt)) for (const s of q.options) assert.ok(Isk.saysHow(s), `${q.prompt} ${s}`);
  }
});

test('terms in title case are shown like all the others', () => {
  const list = [['Types of Backup', 'Full Backup; Incremental Backup; Differential Backup'], ['Load Balancer', 'Sits in front of the servers and shares the work'], ['System Administrator', 'A person who manages the servers of an organization'], ['Domain Controller', 'A server that answers login requests in a network'], ['Active Directory', 'A directory service that stores users and computers'],
    ['Patch Management', 'The process of testing and installing updates'], ['Virtual Machine', 'A computer that runs as software inside another computer'], ['Root Account', 'Has all rights on a Linux system'], ['Cloud Computing (advantages)', 'Low Cost; Easy to Scale; No Need to Buy Servers']].map(([term, meaning], i) => ({ id: `c${i}`, term, meaning, streak: 0 }));
  const seen = manyOf({ title: 'System Administration', notes: '', cards: list }, null, 12).flatMap(seenIn);
  assert.ok(seen.length > 100);
  for (const s of seen) assert.doesNotMatch(s, /[a-z] (?:Backup|Balancer|Administrator|Controller|Machine|Account|Management|Cost|Scale|Need|Servers)\b/, s);
  assert.ok(seen.some((s) => /Active Directory/.test(s)) && seen.some((s) => /a load balancer|A load balancer/.test(s)));
});

test('a false statement is false in every way it can be read, and in good English', () => {
  const asked = manyOf(traffic, null, 40), all = asked.flatMap(seenIn);
  for (const text of all) {
    assert.doesNotMatch(text, /[Ww]eight paintings|[Oo]rchestrations|[Ll]atencies|\btypical (?:latency|bandwidth|orchestration|choreography)/, text);
    assert.doesNotMatch(text, /deny or restrict|permit or (?:deny|permit)/, text);
  }
  const right = new Set(plain(traffic.notes).split(' ')), told = asked.filter((q) => q.type === 'truefalse' && !q.answer);
  assert.ok(told.length > 20 && right.size, String(told.length));
  for (const q of told) assert.ok(!plain(traffic.notes).includes(plain(q.prompt)), q.prompt);
  // What the lesson only lists is quoted, and stands under the right name afterwards.
  const quoted = told.filter((q) => /^The lesson (?:says this about|lists)/.test(q.prompt));
  assert.ok(quoted.length > 1);
  for (const q of quoted) assert.match(q.why, /orchestration|choreography/i);
});
