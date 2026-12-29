/* Real life in a reviewer: the collection in js/life/, and which of its examples stand where.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.window = globalThis; // js/sample.js expects a page
const folder = path.join(__dirname, '..', 'js', 'life'), pages = fs.readdirSync(folder).filter((f) => f.endsWith('.js'));
for (const part of ['logic', 'language', 'explain', 'lesson', 'questions', 'quiz', 'life', ...pages.map((f) => `life/${f.slice(0, -3)}`), 'sample']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

const cards = (...list) => list.map(([term, meaning, topic], i) => ({ id: `c${i}`, term, meaning, ...(topic && { topic }), streak: 0 }));
const lifeOf = (reviewer) => { const lesson = Isk.lesson(reviewer); return { ...Isk.inRealLife(lesson, reviewer), topics: lesson.topics }; };
/** What a student reads under each topic of a lesson: [[what it is about, text], ...] */
const shown = (reviewer) => { const life = lifeOf(reviewer); return life.topics.map((t) => life.examples(t).map((x) => [x.card ? x.card.term : '', x.text])); };
/** What the collection has for each card, also where there is no room to show it: { term: text }. */
function found(title, list) {
  const reviewer = { title, notes: '', cards: cards(...list).map((c) => ({ ...c, life: '' })) }, life = lifeOf(reviewer);
  return Object.fromEntries(reviewer.cards.map((c) => [c.term, life.ours(c)]));
}
const one = (title, term, meaning) => found(title, [[term, meaning]])[term];

/* ------------------------------------------------------------------ */
/* The collection                                                      */
/* ------------------------------------------------------------------ */

/** Its lines: { file, line, head }, { names, like } for "names = Like ...", { names, use } for "names => ...", and { use } for "=> ..." below. */
const lines = pages.flatMap((file) => fs.readFileSync(path.join(folder, file), 'utf8').match(/String\.raw`([\s\S]*)`/)[1].split('\n')
  .map((line) => line.trim()).filter((line) => line && !line.startsWith('//')).map((line) => {
    if (line.startsWith('## ')) return { file, line, head: true };
    if (line.startsWith('=> ')) return { file, line, use: line.slice(3) };
    const [, names, sign, text] = line.match(/^(.+?) (=>?) (.+)$/) || [];
    return { file, line, names, [sign === '=>' ? 'use' : 'like']: text };
  }));

test('every line of the collection has the right form', () => {
  const likes = lines.filter((x) => x.like), uses = lines.filter((x) => x.use), texts = new Map();
  assert.ok(likes.length > 3500 && uses.length > 3400, `${likes.length} comparisons, ${uses.length} examples`);
  lines.forEach(({ file, line, head, names, like, use }, i) => {
    const where = `js/life/${file}: ${line}`, text = like || use, before = lines[i - 1];
    if (head) { assert.match(line, /^## \w+(?: \| \S.*)?$/, where); return; }
    assert.ok(text, `${where}: names, then " = " or " => ", then a sentence`);
    if (names) {
      assert.ok(names.replace(/\{[^}]*\}/, '').split('|').every((name) => /[\p{L}\p{N}]/u.test(name)), where);
      assert.ok((names.match(/[{}]/g) || []).length <= 2, `${where}: one pair of braces for all names`);
    } else assert.ok(before && before.file === file && before.like, `${where}: stands right below what it belongs to`);
    assert.ok(text.length <= (like ? 140 : 300), `${where}: ${text.length} letters are too long`);
    assert.match(text, /^[\p{Lu}\d"][\s\S]*[.!?"]$/u, `${where}: a sentence`);
    if (use) assert.doesNotMatch(text, /^(?:Like|Parang) (?!when|kapag)/, `${where}: an example, not a comparison`);
    assert.doesNotMatch(text, / {2}|,,|(?<!\.)\.\.(?!\.)(?=\s|$)| [,:!?]| \.(?!\d)|[\u201c\u201d\u2019\u2018]/, where);
    assert.ok(!texts.has(text), `${where}: also stands under ${texts.get(text)}`);
    texts.set(text, names || before.names);
  });
});

test('the terms of common lessons have an example', () => {
  const some = {
    'Information Assurance and Security': [['Confidentiality', 'only authorized people can read the data'], ['Integrity', 'data is not changed without permission'], ['Availability', 'systems and data are there when users need them'], ['Authentication', 'proving who the user is'], ['Encryption', 'turning data into a secret code'], ['Phishing', 'fake messages that steal passwords'], ['Malware', 'software made to do harm']],
    'Cell Biology': [['Nucleus', 'holds the DNA of the cell'], ['Mitochondria', 'release energy from food'], ['Ribosome', 'builds proteins'], ['Osmosis', 'the movement of water through a membrane'], ['Photosynthesis', 'the process by which plants make food from sunlight']],
    'Principles of Marketing': [['Marketing', 'the process of creating value for customers'], ['Market', 'all actual and potential buyers of a product'], ['Demands', 'wants that are backed by buying power'], ['Brand', 'a name or a sign that identifies the product of a seller']],
    'System Administration and Maintenance': [['Server', 'a computer that gives services to other computers in a network'], ['Backup', 'a copy of data that is kept in case the original is lost'], ['Virtualization', 'running several virtual machines on one computer'], ['Router', 'sends data between networks']],
    'Animation (2D/3D)': [['Keyframe', 'a drawing that marks the start or the end of a movement'], ['Storyboard', 'a row of drawings that shows the story shot by shot'], ['Rigging', 'giving a character a skeleton so that it can move'], ['Rendering', 'turning a 3D scene into finished pictures']],
  };
  for (const [title, list] of Object.entries(some)) for (const [term, text] of Object.entries(found(title, list))) assert.ok(text, `${title}: ${term}`);
});

/* ------------------------------------------------------------------ */
/* What fits                                                           */
/* ------------------------------------------------------------------ */

test('a term is found under all its usual names', () => {
  const wall = one('Network Security', 'Firewall', 'filters the traffic of a network');
  assert.match(wall, /firewall/);
  for (const name of ['Firewalls', 'firewall', 'What is a firewall?', 'The Firewall', 'Network Firewall', 'Firewall (network)']) assert.equal(one('Network Security', name, 'filters the traffic of a network'), wall, name);
  const ram = one('Computer Hardware', 'Random Access Memory', 'holds the data that is used now');
  for (const name of ['RAM', 'RAM (Random Access Memory)', 'Random Access Memory (RAM)']) assert.equal(one('Computer Hardware', name, 'holds the data that is used now'), ram, name);
  assert.equal(one('Network Security', 'Office firewall', 'filters the traffic of the office'), wall, 'a kind of firewall is a firewall');
  assert.notEqual(one('Network Security', 'Stateful firewall', 'remembers the connections that it let through'), wall, 'but its own one fits better');
  assert.equal(one('Animation', 'Key frame', 'marks the start or the end of a movement'), one('Animation', 'Keyframes', 'mark the start and the end of a movement'));
});

test('a word with several meanings gets the example of the right one, or none', () => {
  const file = one('Computer Security', 'Virus', 'a program that copies itself into other files of a computer'), ill = one('Microbiology', 'Virus', 'a tiny thing that needs a living cell to multiply and causes disease');
  assert.ok(file && ill && file !== ill, `${file} / ${ill}`);
  assert.equal(one('Poems of my grandmother', 'Shell', 'what the child finds at the beach'), '');
  assert.equal(one('My notes', 'Blorptangle', 'the opposite of a snorf'), '', 'nothing fits: nothing is shown');
  // The revolution of a people is none of the Earth around the Sun, even where a year is mentioned.
  const year = one('Astronomy', 'Revolution', 'the movement of the Earth around the Sun, which takes one year');
  assert.match(year, /Earth|Sun|year|birthday/i);
  assert.notEqual(one('Philippine History', 'Revolution', 'the fight of the people against Spain that began in that year'), year);
});

/* ------------------------------------------------------------------ */
/* What is shown                                                       */
/* ------------------------------------------------------------------ */

test('an example is told in whole sentences, with the name of what it is about', () => {
  const [[[name, text]]] = shown({ title: 'Network Security', notes: '', cards: cards(['Firewall', 'filters the traffic of a network']) });
  assert.equal(name, 'Firewall');
  assert.match(text, /^The firewall is like the guard at the gate/);
  const said = (term, meaning, life) => { const reviewer = { title: 'Notes', notes: '', cards: [{ id: 'a', term, meaning, life, streak: 0 }] }; return shown(reviewer)[0][0][1]; };
  assert.equal(said('Router', 'a device that sends data between networks', 'Like a traffic enforcer'), 'A router is like a traffic enforcer.');
  assert.equal(said('Roots', 'take in water from the soil', 'like straws in a glass'), 'Roots are like straws in a glass.');
  assert.equal(said('Photosynthesis', 'the process by which plants make food', 'Like cooking with sunlight.'), 'Photosynthesis is like cooking with sunlight.');
  assert.equal(said('Router', 'a device that sends data between networks', 'The one at home blinks when we watch a movie'), 'The one at home blinks when we watch a movie.');
});

test('nothing is shown twice, and never for a person, a date, a list or a table', () => {
  const twice = shown({ title: 'Network Security', notes: '', cards: cards(['Firewall', 'filters the traffic of a network'], ['Firewalls', 'devices that filter traffic between two networks']) }).flat();
  assert.equal(twice.length, 1);
  for (const reviewer of Isk.sampleData('Ana').reviewers) {
    const all = shown(reviewer).flat();
    assert.equal(all.length > 0, !/^Heroes/.test(reviewer.title), reviewer.title);
    assert.equal(new Set(all.map(([, text]) => text)).size, all.length, reviewer.title);
    for (const [term] of all) assert.doesNotMatch(term, /^(?:Lapulapu|Jose|Andres|Melchora|Apolinario|Emilio|\d|July|December|June|Main island|Types of|Stages of|Plant cell|Animal cell)/);
  }
});

test('a topic gets a few examples, and first one for what it is about', () => {
  const list = [['Authentication', 'proving who the user is'], ['Encryption', 'turning data into a secret code'], ['Phishing', 'fake messages that steal passwords'], ['Malware', 'software made to do harm'], ['Integrity', 'data is not changed without permission'], ['Availability', 'systems and data are there when users need them'], ['Firewall', 'filters the traffic of a network'], ['Backup', 'a copy of data that is kept in case the original is lost'], ['Password', 'a secret word that proves who you are'], ['Router', 'sends data between networks']];
  const [all] = shown({ title: 'Information Security', notes: '', cards: cards(...list.map(([term, meaning]) => [term, meaning, 'Phishing'])) });
  assert.ok(all.length > 1 && all.length <= 4, `${all.length} examples`);
  assert.equal(all[0][0], 'Phishing');
  assert.ok(all.map(([, text]) => text).join(' ').split(' ').length <= 110, 'a paragraph, and no page');
  // The more topics a lesson has, the fewer stand under each.
  const long = shown({ title: 'Information Security', notes: '', cards: cards(...Array.from({ length: 30 }, (_, i) => [...list[i % 10], `Part ${i}`])) });
  for (const some of long) assert.ok(some.length <= 1);
});

test('what the student wrote counts more, and an empty one means none', () => {
  const reviewer = { title: 'Network Security', notes: '', cards: cards(['Firewall', 'filters the traffic of a network'], ['Router', 'sends data between networks'], ['Kinds of attacks', 'Phishing; Worms']) }, [wall, router, kinds] = reviewer.cards;
  const of = (card) => { const life = lifeOf(reviewer), x = life.topics.flatMap((t) => life.examples(t)).find((y) => y.card === card); return x ? [x.text, x.own] : null; }, ours = lifeOf(reviewer).ours(wall);
  assert.deepEqual(of(wall), [ours, false]);
  assert.ok(of(router));
  wall.life = ' Like our strict landlady. ';
  router.life = '';
  assert.deepEqual(of(wall), ['The firewall is like our strict landlady.', true]);
  assert.equal(of(router), null);
  assert.ok(ours.endsWith(lifeOf(reviewer).ours(wall)), 'the one of the collection is still known');
  assert.equal(lifeOf(reviewer).ours(kinds), null, 'a list has no place for one');
  delete wall.life;
  delete router.life;
  assert.deepEqual(of(wall), [ours, false]);
});

test('a topic without its own term gets an example for its heading', () => {
  const of = (title, notes) => shown({ title, notes, cards: [] })[0].map(([, text]) => text);
  assert.match(of('Cell Biology', '# Photosynthesis\nPlants make their own food from sunlight, water and air.')[0], /^Photosynthesis is like /);
  assert.match(of('Cell Biology', '# Stages of Mitosis\nEvery cell goes through them when it divides.')[0], /\b[Mm]itosis\b/);
  assert.match(of('System Administration', '# Backup and restore\nA copy of the files is made each night and put back when a disk fails.')[0], /back|cop/i);
  assert.deepEqual(of('Westward Expansion', '# The Homestead of the Miller family\nThey came in 1870 with two cows.'), []);
});

test('a heading is found in the words of the collection, however it is put', () => {
  const of = (title, heading, text) => (shown({ title, notes: `# ${heading}\n${text}`, cards: [] })[0][0] || ['', ''])[1];
  const admin = 'System Administration', backup = of(admin, 'Backups', 'Copies of the files are made each night.');
  assert.ok(backup);
  assert.equal(of(admin, 'Performing Backups', 'Copies of the files are made each night.'), backup);
  assert.match(of(admin, 'Monitoring The System', 'Large installations need somebody who watches them.'), /monitoring/i);
  assert.match(of(admin, 'Installing And Upgrading Software', 'New software is tested before all users get it.'), /version|install/i);
  assert.match(of(admin, 'Management of Users', 'The administrator adds an account for each new employee.'), /account/i);
  // a heading that is only half of a name
  assert.match(of('Backup', 'Differential', 'It saves only what has changed since the last full copy.'), /differential backup/i);
  assert.match(of('Storage', 'Incremental', 'An incremental backup stores the data that changed since the last one.'), /incremental backup/i);
  // capitals belong to the heading, and not to the sentence
  const like = (title, heading, text) => shown({ title, notes: `# ${heading}\n${text}`, cards: [] })[0].map(([, x]) => x).join(' ');
  assert.match(like('Computer Animation', 'Temporal Aliasing', 'Fast wheels seem to turn backward in a film.'), /^Temporal aliasing is like /);
  assert.match(like('Operating Systems', 'Linux Scheduling', 'The scheduler of the kernel picks the next process.'), /^Linux scheduling is like /);
  assert.match(like('Philippine Revolution', 'Tejeros Convention', 'The two groups of the Katipunan met in Cavite in 1897.'), /^(?:The )?Tejeros Convention |In 1897/);
});

test('a thing that comes up again shows its other half, and never the same words twice', () => {
  // Only a long lesson has no room for both halves at once.
  const others = Array.from({ length: 12 }, (_, i) => ['Blorp ' + 'abcdefghijkl'[i], 'the snorf that comes next in this lesson', 'Part ' + (i + 1)]);
  const all = shown({ title: 'System Administration', notes: '', cards: cards(['Night copy', 'a second set of all files', 'Backups'], ...others, ['Trial run', 'restores the files of one disk from the copy', 'Performing Backups'], ['Night job', 'writes the data of each disk to a second copy', 'Creating Backups']) }).map((x) => x.map(([, text]) => text).join(' '));
  assert.ok(all[0] && all[13] && all[0] !== all[13], all.join(' / '));
  assert.equal(all[14], '', 'both halves are used up');
  const sentences = all.flatMap((x) => x.split(/(?<=[.!?]) /)).filter(Boolean);
  assert.equal(new Set(sentences).size, sentences.length);
});

test('a word with another meaning in this lesson gets no example', () => {
  assert.equal(one('Backup Strategies', 'Refactoring', 'the process of rearranging the sets of backups in an archive file'), '');
  assert.match(one('Software Engineering', 'Refactoring', 'cleaning up the code of a program without changing what it does'), /code|kitchen/);
});

test('Filipino lessons have Filipino examples, and no others', () => {
  const tl = found('Panitikan', [['Pabula', 'ang kuwento na ang mga tauhan ay hayop na nagsasalita at may aral'], ['Alamat', 'ang kuwento tungkol sa pinagmulan ng mga bagay'], ['Nobela', 'ang mahabang kuwento na nahahati sa mga kabanata']]);
  for (const [term, text] of Object.entries(tl)) assert.match(text, /\b(?:ng|ang|mga|sa|parang|na)\b/i, `${term}: ${text}`);
  for (const text of Object.values(found('Cell Biology', [['Nucleus', 'holds the DNA of the cell'], ['Ribosome', 'builds the proteins of the cell']]))) { assert.ok(text); assert.doesNotMatch(text, /\b(?:ng|ang|mga)\b/, text); }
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
    const lesson = Isk.lesson(reviewer), life = Isk.inRealLife(lesson, reviewer), all = [lesson.topics, lesson.topics.map((t) => life.examples(t)), reviewer.cards.map((c) => life.ours(c)), Array.from({ length: 6 }, (_, i) => Isk.makeQuiz(reviewer, { count: 10, level: Object.keys(Isk.LEVELS)[i % 3] })), Isk.daysIn(name)];
    assert.doesNotMatch(JSON.stringify(all, (_, v) => (typeof v === 'function' ? 'a function' : v)), /native code|a function"|\[object/, name);
    assert.ok(lesson.topics[0].blocks.length, name);
  }
});

test('the words of the collection show which words are common ones', () => {
  for (const word of ['signature', 'firewall', 'backup', 'load']) assert.ok(Isk.isSmallWord(word), word);
  for (const word of ['zachman', 'bonifacio', 'kerberos', 'manila', 'constructorx']) assert.ok(!Isk.isSmallWord(word), word);
});

test('the longest lesson gets its examples without a wait', () => {
  const names = lines.filter((x) => x.names).slice(0, 1000).map((x) => x.names.replace(/\{[^}]*\}|\+/g, '').split('|')[0].trim());
  const reviewer = { title: 'Everything', notes: '', cards: cards(...names.map((name, i) => [name, `the idea number ${i} of this lesson`, `Topic ${Math.floor(i / 25)}`])) }, lesson = Isk.lesson(reviewer), begun = performance.now();
  Isk.inRealLife(lesson, reviewer);
  assert.ok(performance.now() - begun < 2000, `${Math.round(performance.now() - begun)} ms`);
});
