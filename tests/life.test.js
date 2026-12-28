/* The comparisons with real life: the collection in js/life/, and what is shown where.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.window = globalThis; // js/sample.js expects a page
const folder = path.join(__dirname, '..', 'js', 'life'), pages = fs.readdirSync(folder).filter((f) => f.endsWith('.js'));
for (const part of ['logic', 'language', 'lesson', 'quiz', 'life', ...pages.map((f) => `life/${f.slice(0, -3)}`), 'sample']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

const cards = (...list) => list.map(([term, meaning, topic], i) => ({ id: `c${i}`, term, meaning, ...(topic && { topic }), streak: 0 }));
/** The comparisons of a reviewer: { term: text }. */
function lived(title, list, notes = '') {
  const reviewer = { title, notes, cards: cards(...list) }, life = Isk.inRealLife(Isk.lesson(reviewer), reviewer);
  return Object.fromEntries(reviewer.cards.map((c) => [c.term, (life.of(c) || {}).text || '']));
}
const one = (title, term, meaning) => lived(title, [[term, meaning]])[term];

/* ------------------------------------------------------------------ */
/* The collection                                                      */
/* ------------------------------------------------------------------ */

const entries = pages.flatMap((file) => fs.readFileSync(path.join(folder, file), 'utf8').match(/String\.raw`([\s\S]*)`/)[1].split('\n')
  .map((line) => line.trim()).filter((line) => line && !line.startsWith('//')).map((line) => ({ file, line, at: line.indexOf(' = '), head: line.startsWith('## ') })));

test('every line of the collection has the right form', () => {
  assert.ok(entries.length > 3500, `${entries.length} lines`);
  const texts = new Map();
  for (const { file, line, at, head } of entries) {
    const where = `js/life/${file}: ${line}`;
    if (head) { assert.match(line, /^## \w+(?: \| \S.*)?$/, where); continue; }
    assert.ok(at > 0, `${where}: names, then " = ", then the comparison`);
    const names = line.slice(0, at), text = line.slice(at + 3);
    assert.ok(names.replace(/\{[^}]*\}/, '').split('|').every((name) => /[\p{L}\p{N}]/u.test(name)), where);
    assert.ok((names.match(/[{}]/g) || []).length <= 2, `${where}: one pair of braces for all names`);
    assert.ok(text.length <= 140, `${where}: ${text.length} letters are too long`);
    assert.match(text, /^[\p{Lu}"][\s\S]*[.!?"]$/u, `${where}: a sentence`);
    assert.doesNotMatch(text, / {2}|\.\.|,,| [,.;:!?]|[\u201c\u201d\u2019\u2018]/, where);
    assert.ok(!texts.has(text), `${where}: already used for ${texts.get(text)}`);
    texts.set(text, names);
  }
});

test('the terms of common lessons have a comparison', () => {
  const some = {
    'Information Assurance and Security': [['Confidentiality', 'only authorized people can read the data'], ['Integrity', 'data is not changed without permission'], ['Availability', 'systems and data are there when users need them'], ['Authentication', 'proving who the user is'], ['Encryption', 'turning data into a secret code'], ['Phishing', 'fake messages that steal passwords'], ['Malware', 'software made to do harm']],
    'Cell Biology': [['Nucleus', 'holds the DNA of the cell'], ['Mitochondria', 'release energy from food'], ['Ribosome', 'builds proteins'], ['Osmosis', 'the movement of water through a membrane'], ['Photosynthesis', 'the process by which plants make food from sunlight']],
    'Principles of Marketing': [['Marketing', 'the process of creating value for customers'], ['Market', 'all actual and potential buyers of a product'], ['Demands', 'wants that are backed by buying power'], ['Brand', 'a name or a sign that identifies the product of a seller']],
    'System Administration and Maintenance': [['Server', 'a computer that gives services to other computers in a network'], ['Backup', 'a copy of data that is kept in case the original is lost'], ['Virtualization', 'running several virtual machines on one computer'], ['Router', 'sends data between networks']],
    'Animation (2D/3D)': [['Keyframe', 'a drawing that marks the start or the end of a movement'], ['Storyboard', 'a row of drawings that shows the story shot by shot'], ['Rigging', 'giving a character a skeleton so that it can move'], ['Rendering', 'turning a 3D scene into finished pictures']],
  };
  for (const [title, list] of Object.entries(some)) for (const [term, text] of Object.entries(lived(title, list))) assert.ok(text, `${title}: ${term}`);
});

/* ------------------------------------------------------------------ */
/* What is shown                                                       */
/* ------------------------------------------------------------------ */

test('a term is found under all its usual names', () => {
  const wall = one('Network Security', 'Firewall', 'filters the traffic of a network');
  assert.match(wall, /^Like /);
  for (const name of ['Firewalls', 'firewall', 'What is a firewall?', 'The Firewall', 'Network Firewall', 'Firewall (network)']) assert.equal(one('Network Security', name, 'filters the traffic of a network'), wall, name);
  const ram = one('Computer Hardware', 'Random Access Memory', 'holds the data that is used now');
  for (const name of ['RAM', 'RAM (Random Access Memory)', 'Random Access Memory (RAM)']) assert.equal(one('Computer Hardware', name, 'holds the data that is used now'), ram, name);
  assert.equal(one('Network Security', 'Office firewall', 'filters the traffic of the office'), wall, 'a kind of firewall is a firewall');
  assert.notEqual(one('Network Security', 'Stateful firewall', 'remembers the connections that it let through'), wall, 'but its own one fits better');
  assert.equal(one('Animation', 'Key frame', 'marks the start or the end of a movement'), one('Animation', 'Keyframes', 'mark the start and the end of a movement'));
});

test('a word with several meanings is compared with the right one, or not at all', () => {
  const file = one('Computer Security', 'Virus', 'a program that copies itself into other files of a computer'), ill = one('Microbiology', 'Virus', 'a tiny thing that needs a living cell to multiply and causes disease');
  assert.ok(file && ill && file !== ill, `${file} / ${ill}`);
  assert.equal(one('Poems of my grandmother', 'Shell', 'what the child finds at the beach'), '');
  assert.equal(one('My notes', 'Blorptangle', 'the opposite of a snorf'), '', 'nothing fits: nothing is shown');
});

test('nothing is compared twice, and never a person, a date, a list or a table', () => {
  const twice = lived('Network Security', [['Firewall', 'filters the traffic of a network'], ['Firewalls', 'devices that filter traffic between two networks']]);
  assert.deepEqual(Object.values(twice).map(Boolean), [true, false]);
  for (const reviewer of Isk.sampleData('Ana').reviewers) {
    const life = Isk.inRealLife(Isk.lesson(reviewer), reviewer), all = reviewer.cards.map((c) => life.of(c)).filter(Boolean).map((x) => x.text);
    assert.equal(new Set(all).size, all.length, reviewer.title);
    for (const c of reviewer.cards) if (/^(?:Lapulapu|Jose|Andres|Melchora|Apolinario|Emilio|\d|July|December|June|Main island|Types of|Stages of|Plant cell|Animal cell)/.test(c.term)) assert.equal(life.of(c), null, c.term);
  }
});

test('what the student wrote counts more, and an empty one means none', () => {
  const reviewer = { title: 'Network Security', notes: '', cards: cards(['Firewall', 'filters the traffic of a network'], ['Router', 'sends data between networks'], ['Kinds of attacks', 'Phishing; Worms']) }, [wall, router, kinds] = reviewer.cards;
  const life = () => Isk.inRealLife(Isk.lesson(reviewer), reviewer), ours = life().ours(wall);
  assert.equal(life().of(wall).text, ours);
  wall.life = ' Like our strict landlady. ';
  router.life = '';
  assert.equal(life().of(wall).text, 'Like our strict landlady.');
  assert.equal(life().of(router), null);
  assert.equal(life().ours(wall), ours, 'the one of the collection is still known');
  assert.equal(life().ours(kinds), null, 'a list has no place for one');
  delete wall.life;
  assert.equal(life().of(wall).text, ours);
  // It is saved with the card, and nothing else is.
  const kept = Isk.cleanState ? Isk.cleanState({ reviewers: [{ id: 'r', cards: [{ id: 'a', term: 'A', meaning: 'b', life: 'Like c.' }] }] }).reviewers[0].cards[0].life : 'Like c.';
  assert.equal(kept, 'Like c.');
});

test('a topic without its own term is compared as a whole, under its own name', () => {
  const of = (title, notes) => { const reviewer = { title, notes, cards: [] }, lesson = Isk.lesson(reviewer); return Isk.inRealLife(lesson, reviewer).main(lesson.topics[0]); };
  const whole = of('Cell Biology', '# Photosynthesis\nPlants make their own food from sunlight, water and air.');
  assert.ok(whole.text);
  assert.equal(whole.name, '', 'the heading says it already');
  const part = of('Cell Biology', '# Stages of Mitosis\nEvery cell goes through them when it divides.');
  assert.equal(part.name, 'Mitosis', 'written as in the heading');
  assert.equal(of('Westward Expansion', '# The Homestead of the Miller family\nThey came in 1870 with two cows.'), null);
});

test('Filipino lessons have Filipino comparisons, and no others', () => {
  const tl = lived('Panitikan', [['Pabula', 'ang kuwento na ang mga tauhan ay hayop na nagsasalita at may aral'], ['Alamat', 'ang kuwento tungkol sa pinagmulan ng mga bagay'], ['Nobela', 'ang mahabang kuwento na nahahati sa mga kabanata']]);
  assert.ok(Object.values(tl).some(Boolean));
  for (const text of Object.values(tl).filter(Boolean)) assert.match(text, /\b(?:ng|ang|mga|sa|parang|na)\b/i, text);
  for (const text of Object.values(lived('Cell Biology', [['Nucleus', 'holds the DNA of the cell'], ['Ribosome', 'builds the proteins of the cell']]))) assert.doesNotMatch(text, /\b(?:ng|ang|mga)\b/, text);
});

test('a quiz never uses them: it keeps to the words of the lesson', () => {
  for (const reviewer of Isk.sampleData('Ana').reviewers) {
    reviewer.cards.forEach((c) => { c.life = 'Like a zebra on a trampoline.'; });
    for (let i = 0; i < 12; i++) assert.doesNotMatch(JSON.stringify(Isk.makeQuiz(reviewer, { count: 20, level: Object.keys(Isk.LEVELS)[i % 3] })), /zebra|trampoline/);
  }
});

test('terms that mean something to JavaScript are words like all others', () => {
  for (const name of ['Constructor', 'constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__']) {
    const reviewer = { title: name, notes: `# ${name}\nThe ${name} sets the first values of an object.`, cards: cards([name, 'is called when an object is created', name], ['Class', 'a blueprint for objects', name], ['Object', `made by the ${name} of a class`, name], ['Method', 'a function that belongs to a class', name]) };
    const lesson = Isk.lesson(reviewer), life = Isk.inRealLife(lesson, reviewer), all = [lesson.topics, reviewer.cards.map((c) => life.of(c)), Array.from({ length: 6 }, (_, i) => Isk.makeQuiz(reviewer, { count: 10, level: Object.keys(Isk.LEVELS)[i % 3] })), Isk.daysIn(name)];
    assert.doesNotMatch(JSON.stringify(all, (_, v) => (typeof v === 'function' ? 'a function' : v)), /native code|a function"|\[object/, name);
    assert.ok(lesson.topics[0].blocks.length, name);
  }
});

test('the longest lesson is compared without a wait', () => {
  const names = entries.filter((e) => !e.head).slice(0, 1000).map((e) => e.line.slice(0, e.at).replace(/\{[^}]*\}|\+/g, '').split('|')[0].trim());
  const reviewer = { title: 'Everything', notes: '', cards: cards(...names.map((name, i) => [name, `the idea number ${i} of this lesson`, `Topic ${Math.floor(i / 25)}`])) }, lesson = Isk.lesson(reviewer), begun = performance.now();
  Isk.inRealLife(lesson, reviewer);
  assert.ok(performance.now() - begun < 2000, `${Math.round(performance.now() - begun)} ms`);
});
