/* The sentences and the questions that are made from a term and its meaning.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
for (const part of ['logic', 'language']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

/** Every card alone, in a lesson that says nothing else. */
const about = (term, meaning) => ({ term, meaning, known: Isk.wordsOf([], [{ term, meaning }]) });
const sentence = (term, meaning) => Isk.sentenceOf(about(term, meaning), about(term, meaning).known);
const question = (term, meaning) => { const q = Isk.questionOf(about(term, meaning), { known: about(term, meaning).known }); return q && [q.ask, q.text].filter(Boolean).join(' '); };

test('a term and its meaning become a sentence and a question', () => {
  const cases = [
    ['Osmosis', 'the movement of water through a membrane', 'Osmosis is the movement of water through a membrane.', 'What do you call the movement of water through a membrane?'],
    ['Nucleus', 'holds the DNA', 'The nucleus holds the DNA.', 'What holds the DNA?'],
    ['Nucleus', 'control center of the cell', 'The nucleus is the control center of the cell.', 'What do you call the control center of the cell?'],
    ['Mitochondria', 'release energy from food', 'Mitochondria release energy from food.', 'What releases energy from food?'],
    ['Input devices', 'used to enter data into a computer', 'Input devices are used to enter data into a computer.', 'What is used to enter data into a computer?'],
    ['Isotonic solution', 'has the same amount of salt', 'The isotonic solution has the same amount of salt.', 'What has the same amount of salt?'],
    ['CPU', 'Central Processing Unit', 'CPU stands for Central Processing Unit.', 'Which abbreviation stands for Central Processing Unit?'],
  ];
  for (const [term, meaning, said, asked] of cases) {
    assert.equal(sentence(term, meaning), said);
    assert.equal(question(term, meaning), asked);
  }
});

test('people are asked for with "who", events with "when"', () => {
  assert.equal(sentence('Jose Rizal', 'wrote Noli Me Tangere'), 'Jose Rizal wrote Noli Me Tangere.');
  assert.equal(question('Jose Rizal', 'wrote Noli Me Tangere'), 'Who wrote Noli Me Tangere?');
  assert.equal(sentence('Emilio Aguinaldo', 'first President of the Philippines'), 'Emilio Aguinaldo was the first President of the Philippines.');
  assert.equal(question('Emilio Aguinaldo', 'first President of the Philippines'), 'Who was the first President of the Philippines?');
  assert.equal(sentence('June 12, 1898', 'Declaration of independence'), 'The declaration of independence took place on June 12, 1898.');
  assert.equal(question('June 12, 1898', 'Declaration of independence'), 'When did the declaration of independence take place?');
});

test('several things are told in one sentence and asked for together', () => {
  const states = about('States of matter', 'solid; liquid; gas');
  assert.equal(sentence('States of matter', 'solid; liquid; gas'), 'The three states of matter are solid, liquid, and gas.');
  assert.match(Isk.askForAll(states, states.known), /^(?:Give|List|Name) the three states of matter\.$/);
  assert.equal(question('States of matter', 'solid; liquid; gas'), null, 'a list has no single answer');
  assert.equal(Isk.listing(['a']), 'a');
  assert.equal(Isk.listing(['a', 'b']), 'a and b');
  assert.equal(Isk.listing(['a', 'b', 'c']), 'a, b, and c');
});

/** A list of cards as it is typed: "term | meaning", one per line. */
const list = (text) => text.trim().split('\n').map((line, i) => { const [term, meaning] = line.split('|').map((x) => x.trim()); return { id: `c${i}`, term, meaning, streak: 0 }; });
const inList = (text) => { const cards = list(text), known = Isk.wordsOf(cards.map((c) => c.meaning), cards); return cards.map((c) => { const q = Isk.questionOf(c, { known }), about = Isk.askAbout(c, known); return [Isk.sentenceOf(c, known), q && q.text, about]; }); };

test('a list of words says what they mean', () => {
  const [abundant, candid, eloquent, fragile] = inList(`
    Abundant | existing in large quantities
    Candid | honest and direct
    Eloquent | fluent or persuasive in speaking
    Fragile | easily broken`);
  assert.deepEqual(abundant, ['“Abundant” means “existing in large quantities”.', 'Which word means “existing in large quantities”?', 'What does “Abundant” mean?']);
  assert.equal(candid[0], '“Candid” means “honest and direct”.');
  assert.equal(eloquent[1], 'Which word means “fluent or persuasive in speaking”?');
  assert.equal(fragile[2], 'What does “Fragile” mean?');

  const verbs = inList(`
    Analyze | to examine something in detail
    Infer | to reach a conclusion from evidence
    Kumain | to eat
    Give up | to stop trying`);
  assert.deepEqual(verbs.map(([said]) => said), ['“Analyze” means “to examine something in detail”.', '“Infer” means “to reach a conclusion from evidence”.', '“Kumain” means “to eat”.', '“Give up” means “to stop trying”.']);
  assert.equal(verbs[3][1], 'Which phrase means “to stop trying”?');
});

test('what a thing is there for is not what a word means', () => {
  const said = inList(`
    Heart | to pump blood through the body
    Lungs | to exchange oxygen and carbon dioxide
    Stomach | to digest food
    Liver | produce bile and store sugar`).map(([s]) => s);
  assert.deepEqual(said, ['The heart serves to pump blood through the body.', 'Lungs serve to exchange oxygen and carbon dioxide.', 'The stomach serves to digest food.', 'The liver produces bile and stores sugar.']);
});

test('presidents, planets, gods and records are said the way people say them', () => {
  const said = (text) => inList(text).map(([s]) => s), asked = (text) => inList(text).map(([, , about]) => about);
  assert.deepEqual(said('Manuel L. Quezon | 2nd President of the Philippines\nEarth | only planet with life\nMars | red planet\nMercury | 1st planet from the sun'),
    ['Manuel L. Quezon was the 2nd President of the Philippines.', 'Earth is the only planet with life.', 'Mars is a red planet.', 'Mercury is the 1st planet from the sun.']);
  assert.equal(inList('Manuel L. Quezon | 2nd President of the Philippines')[0][1], 'Who was the 2nd President of the Philippines?');
  assert.deepEqual(said('Zeus | god of the sky\nAres | god of war\nAthena | goddess of wisdom\nHermes | messenger of the gods'), ['Zeus is the god of the sky.', 'Ares is the god of war.', 'Athena is the goddess of wisdom.', 'Hermes is the messenger of the gods.']);

  const records = 'Largest planet | Jupiter\nCapital of Japan | Tokyo\nHighest mountain in the Philippines | Mount Apo\nFather of Genetics | Gregor Mendel\nBoiling point of water | 100 °C';
  assert.deepEqual(said(records), ['The largest planet is Jupiter.', 'The capital of Japan is Tokyo.', 'The highest mountain in the Philippines is Mount Apo.', 'The father of Genetics is Gregor Mendel.', 'The boiling point of water is 100 °C.']);
  assert.deepEqual(asked(records), ['What is the largest planet?', 'What is the capital of Japan?', 'What is the highest mountain in the Philippines?', 'Who is the father of Genetics?', 'What is the boiling point of water?']);
  assert.equal(inList('Forest | large area with trees\nHarvest | time when crops are gathered')[0][0], 'A forest is a large area with trees.', 'a forest is no record');
});

test('symbols and formulas', () => {
  assert.deepEqual(inList('Au | Gold\nAg | Silver\nK | Potassium')[0], ['“Au” stands for “gold”.', 'Which symbol stands for “gold”?', 'What does “Au” stand for?']);
  assert.equal(inList('Gold | Au\nSilver | Ag\nPotassium | K')[1][0], 'Silver has the symbol Ag.');
  assert.equal(sentence('Area of a circle', 'A = πr²'), 'The area of a circle has the formula A = πr².');
});

test('two short things that belong together are not explained with a guess', () => {
  assert.deepEqual(inList('Japan | Tokyo\nThailand | Bangkok\nVietnam | Hanoi')[0].slice(0, 2), [null, 'Which term goes with “Tokyo”?']);
  assert.equal(Isk.capital('cd changes the directory'), 'cd changes the directory', 'a command keeps its small letters');
  assert.equal(Isk.capital('my first lesson'), 'My first lesson');
  assert.equal(Isk.capital('try again'), 'Try again');
});

test('commands, functions and shortcuts', () => {
  const said = (text) => inList(text).map(([s]) => s);
  assert.deepEqual(inList('ls | list files\ncd | change directory\nkill | stop a process\nps | process status'), [
    ['The “ls” command lists files.', 'Which command lists files?', 'What does the “ls” command do?'],
    ['The “cd” command changes the directory.', 'Which command changes the directory?', 'What does the “cd” command do?'],
    ['The “kill” command stops a process.', 'Which command stops a process?', 'What does the “kill” command do?'],
    [null, 'Which term goes with “process status”?', inList('ls | list files\ncd | change directory\nps | process status')[2][2]],
  ]);
  // A phone writes the first letter big.
  assert.deepEqual(said('Select | retrieves data from a table\nInsert | add new rows\nDrop | delete a table'), ['The “Select” command retrieves data from a table.', 'The “Insert” command adds new rows.', 'The “Drop” command deletes a table.']);
  assert.deepEqual(said('Ls | List files\nMkdir | Create new directory\nRm | Remove files\nCat | Show the contents of a file'), ['The “Ls” command lists files.', 'The “Mkdir” command creates a new directory.', 'The “Rm” command removes files.', 'The “Cat” command shows the contents of a file.']);
  assert.deepEqual(said('git push | upload commits\ngit branch | list, create or delete branches\ngit undo | undo the last change'), ['The “git push” command uploads commits.', 'The “git branch” command lists, creates or deletes branches.', 'The “git undo” command undoes the last change.']);
  assert.deepEqual(inList('Ctrl + C | copy\nCtrl + X | cut\nCtrl + S | save the file')[1], ['The “Ctrl + X” shortcut is for cutting.', 'Which shortcut is for cutting?', 'What is the “Ctrl + X” shortcut for?']);
  assert.equal(sentence('print()', 'displays text on the screen'), 'The “print()” function displays text on the screen.');
  // These are not commands.
  assert.equal(sentence('CD', 'stores data on a disc'), 'CD stores data on a disc.');
  assert.equal(sentence('WHO', 'promotes health around the world'), 'WHO promotes health around the world.');
  assert.deepEqual(said('find | to discover something\nsort | to put in order\nkill | to end a life\nselect | to choose carefully')[0], '“Find” means “to discover something”.');
  assert.equal(said('Heart | pump blood\nStomach | digest food\nHead | hold the brain')[0], 'The heart pumps blood.');
});

test('a lesson in Filipino is asked about in Filipino', () => {
  const known = Isk.wordsOf(['Ang tula ay isang uri ng panitikan na nagpapahayag ng damdamin.', 'Ang maikling kuwento ay may simula, gitna at wakas.'], []);
  const poem = { term: 'Tula', meaning: 'isang uri ng panitikan na nagpapahayag ng damdamin' }, hero = { term: 'Jose Rizal', meaning: 'sumulat ng Noli Me Tangere' };
  assert.equal(Isk.sentenceOf(poem, known), 'Ang tula ay isang uri ng panitikan na nagpapahayag ng damdamin.');
  assert.equal(Isk.questionOf(poem, { known }).text, 'Ano ang tawag sa isang uri ng panitikan na nagpapahayag ng damdamin?');
  assert.equal(Isk.sentenceOf(hero, known), 'Si Jose Rizal ay sumulat ng Noli Me Tangere.');
  assert.equal(Isk.questionOf(hero, { known }).text, 'Sino ang sumulat ng Noli Me Tangere?');
  assert.equal(Isk.askForAll({ term: 'Mga uri ng tula', meaning: 'liriko; pasalaysay; padula' }, known), 'Ibigay ang mga uri ng tula.');
});

test('what is not clear is quoted as it was written, not made into a wrong sentence', () => {
  // One card in Filipino does not say how the words belong together.
  assert.equal(sentence('Pandiwa', 'salitang nagsasaad ng kilos'), null);
  assert.equal(question('Pandiwa', 'salitang nagsasaad ng kilos'), 'Which term goes with “salitang nagsasaad ng kilos”?');
  for (const [term, meaning] of [['F', 'ma'], ['Rule 3', 'see page 12'], ['+', 'plus'], ['x', '5'], ['???', '!!!'], ['A', 'B']]) {
    const said = sentence(term, meaning), asked = question(term, meaning);
    assert.ok(said === null || typeof said === 'string');
    assert.ok(asked && !/undefined|null|NaN/.test(asked), `${term}: ${asked}`);
  }
});

test('the term is found in a text as a whole word only', () => {
  const at = (text, name, how) => { const found = Isk.placeOf(text, name, how); return found && text.slice(...found); };
  assert.equal(at('In the Cell the nucleus holds the DNA.', 'cell'), 'Cell');
  assert.equal(at('Cellular respiration', 'cell'), null);
  assert.equal(at('The unicell is small', 'cell'), null);
  assert.equal(at('Many cells form a tissue', 'cell', { many: true }), 'cells');
  assert.equal(at('C++ is a language', 'C++'), 'C++', 'signs are no patterns');
  assert.equal(at('Ang ñame ay halaman', 'ñame'), 'ñame', 'letters with accents are letters');
  assert.equal(at('', 'cell'), null);
});

test('a question never holds its own answer', () => {
  const pairs = [['Osmosis', 'Osmosis is water moving through a membrane'], ['Input devices', 'an input device sends data to the computer'], ['Photosynthesis', 'photosynthesis turns light into food'],
    ['Cell membrane', 'the cell membrane lets water in'], ['Jose Rizal', 'Rizal wrote the Noli']];
  for (const [term, meaning] of pairs) {
    const card = about(term, meaning), hidden = Isk.hideTerm(meaning, term);
    assert.ok(!Isk.placeOf(hidden, term, { many: true }), `${term}: ${hidden}`);
    const asked = question(term, meaning);
    assert.ok(!asked || !Isk.placeOf(asked, term, { many: true }), `${term}: ${asked}`);
  }
});

test('any text at all gives an answer, and quickly', () => {
  const odd = ['', ' ', '.', ';;;', 'a; b', '“”', '—', '(…)', 'http://x.y', '1.2.3', '\u0301', 'ʼ', 'Ñ', '한국어', '😀 smile', 'x'.repeat(500), 'word '.repeat(150), 'A: B: C', 'of the', 'is', 'The', 'ang', '100%', '= 5', '-5', '3 + 4 = 7'];
  const begun = performance.now();
  for (const term of odd) for (const meaning of odd) {
    if (!term.trim() || !meaning.trim()) continue;
    const card = about(term, meaning), said = Isk.sentenceOf(card, card.known), asked = Isk.questionOf(card, { known: card.known });
    assert.ok(said === null || (typeof said === 'string' && said.trim()), `${term} | ${meaning}`);
    assert.ok(asked === null || (typeof asked.text === 'string' && asked.text.trim()), `${term} | ${meaning}`);
  }
  assert.ok(performance.now() - begun < 4000);
});
