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
const question = (term, meaning) => { const q = Isk.questionOf(about(term, meaning), { known: about(term, meaning).known }); return [q.ask, q.text].filter(Boolean).join(' '); };

test('a term and its meaning become a sentence and a question', () => {
  const cases = [
    ['Osmosis', 'the movement of water through a membrane', 'Osmosis is the movement of water through a membrane.', 'What do you call the movement of water through a membrane?'],
    ['Nucleus', 'holds the DNA', 'The nucleus holds the DNA.', 'What holds the DNA?'],
    ['Nucleus', 'control center of the cell', 'The nucleus is the control center of the cell.', 'What do you call the control center of the cell?'],
    ['Mitochondria', 'release energy from food', 'Mitochondria release energy from food.', 'What releases energy from food?'],
    ['Input devices', 'used to enter data into a computer', 'Input devices are used to enter data into a computer.', 'What is used to enter data into a computer?'],
    ['Isotonic solution', 'has the same amount of salt', 'An isotonic solution has the same amount of salt.', 'What has the same amount of salt?'],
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
  assert.equal(question('States of matter', 'solid; liquid; gas'), '', 'a list has no single answer');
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
  assert.equal(question('Pandiwa', 'salitang nagsasaad ng kilos'), 'What does the lesson describe as “salitang nagsasaad ng kilos”?');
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
    assert.ok(typeof asked.text === 'string' && !/undefined|null|NaN/.test(asked.text), `${term} | ${meaning}`);
  }
  assert.ok(performance.now() - begun < 4000);
});

const said = (pairs) => pairs.map(([term, meaning, line]) => { assert.equal(sentence(term, meaning), line, `${term} | ${meaning}`); return line; });

test('functions, advantages and the like are told in one sentence', () => {
  said([
    ['Functions of the skin', 'Protects the body; Regulates temperature; Produces vitamin D', 'The three functions of the skin are to protect the body, regulate temperature, and produce vitamin D.'],
    ['Functions of an operating system', 'Memory management; Process scheduling; Device control', 'The three functions of an operating system are memory management, process scheduling, and device control.'],
    ['Roles of a system administrator', 'Installs software; Creates user accounts; Backs up files', 'The three roles of a system administrator are to install software, create user accounts, and back up files.'],
    ['Operating system (functions)', 'Manages memory; Schedules processes', 'The two functions of an operating system are to manage memory and schedule processes.'],
    ['Steps in making a backup', 'Choose the files; Copy them to another drive; Check the copy', 'The three steps in making a backup are to choose the files, copy them to another drive, and check the copy.'],
    ['Characteristics of a good leader', 'Honest; Listens to others; Can decide quickly', 'The characteristics of a good leader are that they are honest, listen to others, and can decide quickly.'],
    ['Characteristics of living things', 'They grow; They reproduce; They respond to stimuli', 'The characteristics of living things are that they grow, reproduce, and respond to stimuli.'],
    ['Benefits of cloud computing', 'Reduces cost; Easy to scale; Available anywhere', 'The benefits of cloud computing are that it reduces cost and is easy to scale and available anywhere.'],
    ['Knowledge (weaknesses)', 'Can be guessed; Can be shared with others', 'The weaknesses of knowledge are that it can be guessed and shared with others.'],
    ['Firewall (disadvantages)', 'It can slow down the network; It does not stop insider attacks', 'The disadvantages of a firewall are that it can slow down the network and does not stop insider attacks.'],
    ['Advantages of LAN', 'Lower cost; Faster data transfer; Better security', 'The three advantages of LAN are lower cost, faster data transfer, and better security.'],
  ]);
  // Names of things and remarks do not go together in one sentence. They stay a list.
  assert.equal(sentence('Advantages of LAN', 'Easy to install; Cheap; Fast data transfer'), null);
  for (const term of ['Advantages of a LAN', 'LAN (advantages)', 'Functions of the skin', 'Weaknesses of knowledge']) assert.ok(Isk.isSided(term), term);
  for (const term of ['States of matter', 'Osmosis', 'Republic of the Philippines']) assert.ok(!Isk.isSided(term), term);
});

test('what somebody does is told as an activity', () => {
  said([
    ['Preparation', 'Write the response plan; Train the team; Set up the tools', 'Preparation means writing the response plan, training the team, and setting up the tools.'],
    ['Testing', 'Find errors; Fix them; Test again', 'Testing means finding errors, fixing them, and testing again.'],
    ['Recovery', 'Restore the data from a backup; Check that everything works', 'Recovery means restoring the data from a backup and checking that everything works.'],
    ['Setting up a firewall', 'a complex and error-prone task', 'Setting up a firewall is a complex and error-prone task.'],
    ['Running a program', 'a job of the CPU', 'Running a program is a job of the CPU.'],
    ['Setting of the story', 'a small town in Laguna', 'The setting of the story is a small town in Laguna.'],
  ]);
  assert.equal(sentence('Evaluation', 'Quiz; Seatwork; Group report'), 'Evaluation includes quiz, seatwork, and group report.', 'these are things, nothing to do');
});

test('things, activities and people get the words that fit them', () => {
  said([
    ['Security camera', 'Records who enters a building', 'A security camera records who enters a building.'],
    ['Knowledge', 'Something the user knows', 'Knowledge is something the user knows.'],
    ['Leader', 'Someone who guides a group toward a goal', 'A leader is someone who guides a group toward a goal.'],
    ['Matter', 'Anything that has mass and takes up space', 'Matter is anything that has mass and takes up space.'],
    ['Process', 'The procedures, mechanisms and flow of activities by which services are consumed', 'Process refers to the procedures, mechanisms and flow of activities by which services are consumed.'],
    ['Access control', 'limits who can use a resource', 'Access control limits who can use a resource.'],
    ['Place', 'refers to providing customer access', 'Place means providing customer access.'],
  ]);
  // A thing that is "a device that ..." is asked about without saying "device" twice.
  const router = about('Router', 'a device that sends data from one network to another');
  assert.equal(Isk.questionOf(router, { known: router.known, one: 'device' }).text, 'Which device sends data from one network to another?');
  assert.equal(Isk.questionOf(router, { known: router.known, one: 'part of a network' }).text, 'Which part of a network is a device that sends data from one network to another?');
  // Names of places take "the" where people say it.
  const [river, city] = inList('Longest river | Nile River\nSmallest country | Vatican City');
  assert.deepEqual([river[0], city[0]], ['The longest river is the Nile River.', 'The smallest country is Vatican City.']);
});

test('the verb fits the name, also where the notes mix one and many', () => {
  said([
    ['White blood cells', 'fights infection and makes antibodies', 'White blood cells fight infection and make antibodies.'],
    ['Leaves', 'makes food and stores water', 'Leaves make food and store water.'],
    ['Red blood cells', 'is part of the blood that carries oxygen', 'Red blood cells are part of the blood that carries oxygen.'],
    ['Cells', 'has a nucleus that controls the cell and stores DNA', 'Cells have a nucleus that controls the cell and stores DNA.'],
    ['Algae', 'makes its own food', 'Algae make their own food.'],
    ['Living things', 'needs food', 'Living things need food.'],
    ['Firewall', 'filter traffic', 'A firewall filters traffic.'],
    // These are one, although they end like many.
    ['Physics', 'studies matter', 'Physics studies matter.'],
    ['AIDS', 'weakens the immune system', 'AIDS weakens the immune system.'],
    ['Kubernetes', 'manages containers', 'Kubernetes manages containers.'],
    ['United Nations', 'keeps peace in the world', 'The United Nations keeps peace in the world.'],
    ['Performing backups', 'is a job of the administrator', 'Performing backups is a job of the administrator.'],
  ]);
  assert.equal(question('White blood cells', 'fights infection and makes antibodies'), 'What fights infection and makes antibodies?');
  assert.equal(question('Leaves', 'make food'), 'What makes food?');
});

test('names keep their capitals inside a sentence, and only they do', () => {
  const inside = (text) => Isk.insideSentence(text, Isk.wordsOf([], []));
  for (const text of ['Magellan arrives in the Philippines', 'Disney Animation Studios', 'Alzheimer\u2019s disease', 'RAM and ROM']) assert.equal(inside(text), text);
  for (const [text, small] of [['Execution of Gomburza', 'execution of Gomburza'], ['It uses less power', 'it uses less power'], ['Faster reads', 'faster reads'], ['May comprise several elements', 'may comprise several elements'], ['The first program', 'the first program']]) assert.equal(inside(text), small);
  for (const word of ['network', 'faster', 'networks', 'easiest', 'stores']) assert.ok(Isk.isWord(word), word);
  for (const word of ['Magellan', 'Hanoi', 'Xerox']) assert.ok(!Isk.isWord(word), word);
});

test('a row of a table says first what the thing is', () => {
  assert.equal(Isk.saidOf('Year: 2012. Description: Protects personal data'), 'Protects personal data. Year: 2012');
  assert.equal(Isk.saidOf('Definition: A program that copies itself. Example: Morris worm'), 'A program that copies itself. Example: Morris worm');
  assert.equal(Isk.saidOf('Speed: high. Area: one building'), 'Speed: high. Area: one building', 'a comparison stays as it is');
  assert.deepEqual(Isk.columnsIn('Speed: high. Area: one building'), [['Speed', 'high'], ['Area', 'one building']]);
  assert.equal(Isk.columnsIn('Year: 2012. Description: Protects personal data'), null);
  assert.equal(sentence('Republic Act 10173', 'Year: 2012. Description: Protects personal data in the Philippines'), 'Republic Act 10173 protects personal data in the Philippines.');
});

test('a long meaning is shortened where a part of it ends', () => {
  const long = 'a separation process that uses pressure to force a solvent through a membrane that retains the solute on one side and allows the pure solvent to pass to the other side, forcing it from a region of high concentration to a region of low concentration';
  assert.equal(Isk.inShort(long), long.split(', forcing')[0]);
  assert.equal(Isk.inShort('the movement of water'), 'the movement of water');
  assert.equal(Isk.inShort('a set of rules (called a protocol'.padEnd(60, ' x')), 'a set of rules (called a protocol'.padEnd(60, ' x'), 'never inside brackets');
});

test('what notes leave out is put back, so that a short line becomes a good sentence', () => {
  said([
    ['Contingency management', 'Have plans for emergencies', 'Contingency management means having plans for emergencies.'],
    ['Config management', 'track how things are configured, note changes', 'Config management means tracking how things are configured and noting changes.'],
    ['Incident response', 'Plan how to respond during/after a breach', 'Incident response means planning how to respond during/after a breach.'],
    ['Deep packet inspection', 'Look at packet contents', 'Deep packet inspection means looking at packet contents.'],
    ['Constraints', 'Limit or guide movement (e.g., rotation limits)', 'Constraints limit or guide movement (e.g., rotation limits).'],
    ['Firewall policies', 'typically configured according to the type of network in use', 'Firewall policies are typically configured according to the type of network in use.'],
    ['Plants', 'usually convert light into chemical energy', 'Plants usually convert light into chemical energy.'],
    ['Physically protected hard drives', 'Kept in a locked room', 'Physically protected hard drives are kept in a locked room.'],
    ['Goods sold', 'Counted at the end of the month', 'Goods sold are counted at the end of the month.'],
    ['Samples taken from the patient', 'Kept in a cold room', 'Samples taken from the patient are kept in a cold room.'],
    ['Animation and rigging', 'Essential processes in Blender 3D that bring static 3D models to life', 'Animation and rigging are essential processes in Blender 3D that bring static 3D models to life.'],
    ['Interoperability', 'Systems A and B can exchange data', 'Interoperability means that systems A and B can exchange data.'],
    ['Unstable version', 'the 2nd number is odd, such as 2.1.2 or 2.3.5', 'In an unstable version, the 2nd number is odd, such as 2.1.2 or 2.3.5.'],
    ['SPD', '\u201cwhat\u201d to do', 'SPD refers to \u201cwhat\u201d to do.'],
  ]);
  // Steps of a work, one of them written in another form.
  assert.equal(sentence('Rigging', 'Embedding animation controllers; Construct a skeleton; Attach additional controls; Key-frame the controllers for animation'),
    'Rigging means embedding animation controllers, constructing a skeleton, attaching additional controls, and key-framing the controllers for animation.');
  assert.equal(sentence('Animation', 'Set key-frames for controllers; Steer interpolation & timing with time controls'), 'Animation means setting key-frames for controllers and steering interpolation & timing with time controls.');
});

test('what a list says about one thing: how it is, what it can be, or what belongs to it', () => {
  said([
    ['Linux', 'Reliable; Secure; Portable', 'Linux is reliable, secure, and portable.'],
    ['Linux', 'Free, open source and secure', 'Linux is free, open source, and secure.'],
    ['Firewall', 'Not secure; Slow', 'A firewall is slow and not secure.'],
    ['Programs', 'Fast; Reliable', 'Programs are fast and reliable.'],
    ['Communication', 'Verbal; Nonverbal', 'Communication can be verbal or nonverbal.'],
    ['Attack', 'Active; Passive', 'An attack can be active or passive.'],
    ['Maintenance', 'Corrective, Adaptive, Perfective, Preventive', 'Maintenance can be corrective, adaptive, perfective, or preventive.'],
    ['CIA triad', 'Confidentiality, Integrity, Availability', 'The CIA triad includes confidentiality, integrity, and availability.'],
    // Under kinds, methods and the like the same words are names.
    ['Types of attacks', 'Active; Passive', 'The two types of attacks are active and passive.'],
    ['Process states', 'New; Ready; Running; Waiting; Terminated', 'The five process states are new, ready, running, waiting, and terminated.'],
    ['Security controls', 'Preventive, Detective, Corrective', 'The three security controls are preventive, detective, and corrective.'],
    ['Sampling methods', 'Random; Stratified; Cluster; Systematic', 'The four sampling methods are random, stratified, cluster, and systematic.'],
    ['Authentication factors', 'Something you know; Something you have; Something you are', 'The three authentication factors are something you know, something you have, and something you are.'],
    ['System changeover methods', 'Direct cutover, Parallel operation, Pilot operation, Phased changeover', 'The four system changeover methods are direct cutover, parallel operation, pilot operation, and phased changeover.'],
    // There are more of these than any lesson names.
    ['Operating systems', 'Windows; Linux; macOS', 'Operating systems include Windows, Linux, and macOS.'],
    ['Networks', 'LAN; WAN; MAN', 'Networks include LAN, WAN, and MAN.'],
  ]);
  // Where it is not certain nothing is claimed, and a word of a dictionary keeps its meaning.
  for (const [term, meaning] of [['Essay', 'Argumentative; Reflective; Analytical'], ['User accounts', 'Local; Domain'], ['Logical', 'Direct or indirect; Synchronous or asynchronous'], ['Courage', 'Brave and strong']]) assert.equal(sentence(term, meaning), null, term);
  assert.equal(sentence('Candid', 'honest and direct'), '\u201cCandid\u201d means \u201chonest and direct\u201d.');
  assert.deepEqual(Isk.listItems('Read, Write, Execute'), ['Read', 'Write', 'Execute']);
  assert.equal(Isk.listItems('To prove it, Bob sends a message, R'), null);
  const how = about('Maintenance', 'Corrective; Adaptive; Perfective; Preventive'), is = about('Linux', 'Reliable; Secure; Portable'), open = about('Operating systems', 'Windows; Linux; macOS');
  assert.equal(Isk.askForAll(how, how.known), 'What four kinds of maintenance does the lesson name?');
  assert.equal(Isk.askForAll(is, is.known), 'What three words does the lesson use to describe Linux?');
  assert.match(Isk.askForAll(open, open.known), /the three operating systems in the lesson\.$/);
});

test('a term gets the article that people use, and symbols stay as they are written', () => {
  said([
    ['Active attack', 'Changes the data or the system', 'An active attack changes the data or the system.'],
    ['Left ventricle', 'Pumps blood to the whole body', 'The left ventricle pumps blood to the whole body.'],
    ['Threat', 'Any potential danger to an asset', 'A threat is any potential danger to an asset.'],
    ['Risk', 'The likelihood that a threat will exploit a vulnerability', 'Risk is the likelihood that a threat will exploit a vulnerability.'],
    ['FPS', 'Frames per second', 'FPS stands for frames per second.'],
    ['XML', 'eXtensible Markup Language', 'XML stands for eXtensible Markup Language.'],
    ['Net income', 'Revenue minus expenses', 'Net income is equal to revenue minus expenses.'],
    ['Two-factor authentication', 'Password plus code sent to your phone', 'Two-factor authentication is a password plus code sent to your phone.'],
    ['Forward kinematics', 'You rotate each joint one after the other', 'In forward kinematics, you rotate each joint one after the other.'],
  ]);
  said([
    ['For loop', 'Repeats a block of code a fixed number of times', 'A for loop repeats a block of code a fixed number of times.'],
    ['Katipunan', 'A secret society that fought for independence', 'The Katipunan was a secret society that fought for independence.'],
    ['OS', 'Manages the hardware', 'The OS manages the hardware.'],
    ['CPU', 'The brain of the computer', 'The CPU is the brain of the computer.'],
    ['RAM', 'Holds what the computer works on', 'RAM holds what the computer works on.'],
    ['JSON', 'Simplified format to represent data structures', 'JSON is a simplified format to represent data structures.'],
    ['Kc', 'An encryption key for data sent from client to server', 'Kc is an encryption key for data sent from client to server.'],
    ['Ks', 'Encryption key for data sent from server to client', 'Ks is an encryption key for data sent from server to client.'],
    ['Element', 'One value of an array', 'An element is one value of an array.'],
    ['May', 'The month in which it rains most', 'May is the month in which it rains most.'],
  ]);
  // "Information" and "water" cannot be counted: no "the" in front, also where the lesson says "the information".
  const card = { term: 'Information', meaning: 'How information is to be shared' };
  assert.equal(Isk.sentenceOf(card, Isk.wordsOf(['The information is kept in one place.'], [card])), 'Information refers to how information is to be shared.');
  const plan = { term: 'Enterprise architecture', meaning: 'A plan for complex IS architectures' };
  assert.equal(Isk.sentenceOf(plan, Isk.wordsOf(['An IS is an information system.'], [plan])), 'Enterprise architecture is a plan for complex IS architectures.');
  assert.equal(Isk.insideSentence('Geometry & Textures', Isk.wordsOf([], [])), 'geometry & textures');
  assert.equal(Isk.insideSentence('Securing TCP connections', Isk.wordsOf([], [])), 'securing TCP connections');
});

test('a line that says nothing about its term by itself is quoted', () => {
  for (const [term, meaning] of [['Kernel mode', 'Ring 0 / Ring 3'], ['TLS', '1.3 (2018): more limited cipher suite choice than TLS 1.2 (2008)'], ['Republic (until March 1897)', 'Captaincy General of the Philippines'], ['Good model of security', '\u201ca thread through everything\u201d'], ['Stateful vs stateless', 'One remembers, the other does not']]) {
    const { known } = about(term, meaning), a = Isk.takeApart({ term, meaning }, known);
    assert.ok(['loose', 'whole'].includes(a.kind), `${term}: ${a.kind}`);
    assert.ok(!/ (?:is|are|means|refers to) (?:Ring|1\.3|Captaincy|One)/.test(Isk.sentenceOf({ term, meaning }, known) || ''), term);
  }
});

test('a list is not cut in its middle, and a statement with a lost sign is not used', () => {
  const animation = 'the process of creating movement by defining changes in position, rotation, or scale over time using keyframes';
  for (const most of [12, 14, 16, 20]) assert.equal(Isk.inShort(animation, most), animation);
  assert.equal(Isk.inShort('represents explicitly defined behavior that a business role, business actor, or business collaboration exposes to its environment', 12).split(' ').pop(), 'environment');
  assert.ok(!Isk.isSound('Given public key K , it should be impossible to compute the private key'));
  assert.ok(Isk.isSound('Given a public key, it should be impossible to compute the private key'));
  assert.deepEqual(Isk.listItems('Breathing; Heartbeat; and more'), ['Breathing', 'Heartbeat']);
  assert.equal(Isk.listItems('Example-based; and more'), null, 'one thing is no list');
  assert.equal(question('Animation (artistically)', 'Bringing images to life!'), 'What is the term for bringing images to life?');
});

test('a meaning that is a whole sentence is told as one, also when its verb could be a thing', () => {
  said([
    ['Simulation', 'the computer works out the motion from the laws of physics', 'In simulation, the computer works out the motion from the laws of physics.'],
    ['Planning', 'engineers carry out the plan step by step', 'Planning means that engineers carry out the plan step by step.'],
    ['Backup tool', 'backs up the files of the office every night', 'A backup tool backs up the files of the office every night.'],
    ['Artwork', 'the art works of the museum', 'Artwork refers to the art works of the museum.'],
    ['Manager', 'plans and directs the work of others', 'The manager plans and directs the work of others.'],
  ]);
  for (const [text, whole] of [['Rules permit or restrict traffic between two networks', true], ['Firewalls permit or restrict traffic', true], ['controls access and restricts the traffic', false], ['lets users back up the files', false], ['helps plan and direct the work', false]]) assert.equal(Isk.isWholeSentence(text), whole, text);
  assert.doesNotMatch(sentence('Firewall rules', 'rules permit or restrict traffic between two networks') || '', /rules rule/);
});

test('a rule or a principle in one sentence is put into its place', () => {
  said([
    ['Star topology', 'All devices are connected to one central device', 'In a star topology, all devices are connected to one central device.'],
    ['Client-server architecture', 'Clients request services from a central server', 'In client-server architecture, clients request services from a central server.'],
    ['Pair programming', 'Two programmers work at one computer', 'Pair programming means that two programmers work at one computer.'],
    ['Recursion', 'A function calls itself', 'In recursion, a function calls itself.'],
    ['Confidentiality', 'Only authorized people can see the data', 'Confidentiality means that only authorized people can see the data.'],
    ['Availability', 'Systems work when people need them', 'Availability means that systems work when people need them.'],
    ['Extended family', 'Grandparents, uncles and aunts live in the same house', 'In an extended family, grandparents, uncles and aunts live in the same house.'],
    ['Least privilege', 'Users get only the rights that they need', 'Least privilege means that users get only the rights that they need.'],
  ]);
});

test('quickly typed notes: how something is, what is done, and what goes on by itself', () => {
  said([
    // how it is
    ['Cloud storage', 'always available', 'Cloud storage is always available.'],
    ['Tape backup', 'cheap but slow', 'A tape backup is cheap but slow.'],
    ['Incremental backup', 'faster than full backup but slower to restore', 'An incremental backup is faster than full backup but slower to restore.'],
    ['WPA2', 'more secure than WEP', 'WPA2 is more secure than WEP.'],
    ['FTP', 'no longer used by most companies', 'FTP is no longer used by most companies.'],
    ['RAM', 'volatile', 'RAM is volatile.'],
    ['ROM', 'read only', 'ROM is read-only.'],
    ['Batch processing', 'best for large jobs', 'Batch processing is best for large jobs.'],
    ['Robust', 'strong and reliable', '\u201cRobust\u201d means \u201cstrong and reliable\u201d.'],
    ['Candid', 'honest but kind', '\u201cCandid\u201d means \u201chonest but kind\u201d.'],
    // a number is a value, and no year
    ['Resolution', '1920 x 1080', 'The resolution is 1920 x 1080.'],
    ['Frame rate', '24 fps for film', 'The frame rate is 24 fps for film.'],
    ['Password length', '12 characters or more', 'The password length is 12 characters or more.'],
    // what somebody does
    ['Risk transfer', 'buy insurance', 'Risk transfer means buying insurance.'],
    ['Risk acceptance', 'do nothing', 'Risk acceptance means doing nothing.'],
    ['Due care', 'doing what a reasonable person would do', 'Due care means doing what a reasonable person would do.'],
    ['Code review', 'read the code of others before it is merged', 'Code review means reading the code of others before it is merged.'],
    ['Separation of duties', 'split a task between two people', 'Separation of duties means splitting a task between two people.'],
    ['Hardening', 'turn off unused services', 'Hardening means turning off unused services.'],
    ['Regression testing', 'test again after changes', 'Regression testing means testing again after changes.'],
    ['Password policy', 'change password every 90 days', 'The password policy means changing password every 90 days.'],
    ['Planning phase', 'define the goals of the project', 'The planning phase is for defining the goals of the project.'],
    // what it does by itself
    ['Worm', 'spreads without user action', 'A worm spreads without user action.'],
    ['Scheduler', 'runs in the background', 'The scheduler runs in the background.'],
    ['Search engine', 'searches for web pages', 'A search engine searches for web pages.'],
    ['Crime', 'acts against the law', 'Crime refers to acts against the law.'],
    // articles
    ['Legacy system', 'old system still in use', 'A legacy system is an old system still in use.'],
    ['Metric system', 'system of measurement used in most countries', 'The metric system is a system of measurement used in most countries.'],
    ['Political party', 'organization that wants to win elections', 'A political party is an organization that wants to win elections.'],
    ['Event handler', 'code that runs when a button is clicked', 'An event handler is code that runs when a button is clicked.'],
    ['Swap space', 'disk space used when memory is full', 'Swap space is disk space used when memory is full.'],
    ['Use case', 'what the user can do with the system', 'A use case is what the user can do with the system.'],
    ['Downtime', 'total time the system is not working', 'Downtime is the total time the system is not working.'],
    ['Climate', 'average weather in a place', 'Climate is the average weather in a place.'],
    ['Cron', 'schedules jobs in Linux', 'Cron schedules jobs in Linux.'],
  ]);
  // What the reader must not do is no sentence about the thing, and "no protection" is not how something is.
  for (const [term, meaning] of [['Phishing', 'do not click unknown links'], ['RAID 0', 'fast but no protection']]) assert.equal(sentence(term, meaning), null, term);
  assert.equal(question('Planning phase', 'define the goals of the project'), 'Which phase is for defining the goals of the project?');
  for (const [text, only] of [['very secure', true], ['slow but realistic', true], ['is free', true], ['faster than a hard disk', false], ['a fast disk', false]]) assert.equal(Isk.onlyHow(text), only, text);
  assert.deepEqual(['Follow-up', 'Real-time', 'E-commerce', 'X-ray', 'Wi-Fi'].map((t) => Isk.termInside(t, Isk.wordsOf([], []))), ['follow-up', 'real-time', 'e-commerce', 'X-ray', 'Wi-Fi']);
});

test('history in short notes: what a people or an event did, what was done to it, and what it was', () => {
  said([
    // done by the term itself
    ['Industrial Revolution', 'changed how goods were made', 'The Industrial Revolution changed how goods were made.'],
    ['Ottoman Empire', 'ruled large parts of three continents', 'The Ottoman Empire ruled large parts of three continents.'],
    ['Propaganda Movement', 'asked for reforms by peaceful means', 'The Propaganda Movement asked for reforms by peaceful means.'],
    ['Aztecs', 'settled in the Valley of Mexico', 'Aztecs settled in the Valley of Mexico.'],
    ['Mount Pinatubo', 'erupted in 1991', 'Mount Pinatubo erupted in 1991.'],
    ['Apollo 11', 'landed on the Moon in 1969', 'Apollo 11 landed on the Moon in 1969.'],
    ['Vaccines', 'saved millions of lives', 'Vaccines saved millions of lives.'],
    ['Great Depression', 'started in 1929', 'The Great Depression started in 1929.'],
    ['Homo erectus', 'used fire', 'Homo erectus used fire.'],
    ['Napoleon', 'crowned himself emperor', 'Napoleon crowned himself emperor.'],
    ['Titanic', 'sank in 1912', 'The Titanic sank in 1912.'],
    ['Telegraph', 'carried messages over long distances', 'The telegraph carried messages over long distances.'],
    ['Trinidad Tecson', 'fought in Bulacan', 'Trinidad Tecson fought in Bulacan.'],
    ['Bill Gates', 'dropped out of Harvard', 'Bill Gates dropped out of Harvard.'],
    // done by others
    ['Philippines', 'ruled by Spain for 333 years', 'The Philippines was ruled by Spain for 333 years.'],
    ['Printing press', 'invented by Gutenberg', 'The printing press was invented by Gutenberg.'],
    ['Battle of Mactan', 'fought in 1521', 'The Battle of Mactan was fought in 1521.'],
    ['League of Nations', 'created after World War I', 'The League of Nations was created after World War I.'],
    ['Ninoy Aquino', 'shot at the airport in 1983', 'Ninoy Aquino was shot at the airport in 1983.'],
    ['Colonies', 'governed by another country', 'Colonies are governed by another country.'],
    ['Python', 'used widely in data science', 'Python is used widely in data science.'],
    // what it is
    ['Ilustrados', 'educated Filipinos who studied in Europe', 'Ilustrados were educated Filipinos who studied in Europe.'],
    ['Political party', 'organized group of people with the same political beliefs', 'A political party is an organized group of people with the same political beliefs.'],
    ['Allowances', 'benefits paid on top of the salary', 'Allowances are benefits paid on top of the salary.'],
  ]);
  assert.equal(sentence('Steam engine', 'powered trains and factories'), null, 'one engine is no trains, and nothing says that it did it');
});

test('what is called after a person keeps the name and its article', () => {
  said([
    ['Doppler effect', 'a change in the frequency of a wave', 'The Doppler effect is a change in the frequency of a wave.'],
    ['Krebs cycle', 'releases energy from food', 'The Krebs cycle releases energy from food.'],
    ['Coriolis effect', 'bends winds because the Earth turns', 'The Coriolis effect bends winds because the Earth turns.'],
    ['Punnett square', 'shows the possible genes of the children', 'A Punnett square shows the possible genes of the children.'],
    ['Likert scale', 'measures how much people agree', 'A Likert scale measures how much people agree.'],
    ['Zachman framework', 'a way to describe an enterprise', 'The Zachman framework is a way to describe an enterprise.'],
    ['Caesar cipher', 'moves each letter by a fixed number', 'The Caesar cipher moves each letter by a fixed number.'],
    ['Diffie-Hellman', 'lets two parties agree on a key', 'Diffie-Hellman lets two parties agree on a key.'],
    ['Service-Oriented Architecture', 'joins services over a network', 'Service-Oriented Architecture joins services over a network.'],
    ['Down syndrome', 'caused by an extra chromosome 21', 'Down syndrome is caused by an extra chromosome 21.'],
    ['Hawthorne effect', 'people change when they are watched', 'The Hawthorne effect means that people change when they are watched.'],
    ['Java method', 'a block of code that does one job', 'A Java method is a block of code that does one job.'],
    ['Rosetta Stone', 'helped scholars to read hieroglyphs', 'The Rosetta Stone helped scholars to read hieroglyphs.'],
    ['Renaissance art', 'used light and shadow', 'Renaissance art used light and shadow.'],
  ]);
  assert.ok(Isk.isProper('Spaniards') && Isk.isProper('Mongol') && Isk.isProper('Krebs') && !Isk.isProper('Cycle'));
});

test('people: who they were to others, what they did, and what was done to them', () => {
  said([
    ['Paciano Rizal', "Rizal's elder brother who supported his studies in Europe", "Paciano Rizal was Rizal's elder brother who supported his studies in Europe."],
    ['Segunda Katigbak', "Rizal's first love", "Segunda Katigbak is Rizal's first love."],
    ['Alfonso Linares', 'a distant nephew of Don Tiburcio', 'Alfonso Linares is a distant nephew of Don Tiburcio.'],
    ['Kabesang Tales', 'a farmer who claimed the land of the friars', 'Kabesang Tales was a farmer who claimed the land of the friars.'],
    ['Elias', "a boatman who saved Ibarra's life", "Elias was a boatman who saved Ibarra's life."],
    ['Sisa', 'the mother of Basilio and Crispin', 'Sisa is the mother of Basilio and Crispin.'],
    ['Maximo Viola', 'lent the money for the printing of the Noli', 'Maximo Viola lent the money for the printing of the Noli.'],
    ['Valentin Ventura', 'paid for the publication of El Filibusterismo', 'Valentin Ventura paid for the publication of El Filibusterismo.'],
    ['Secretary of State John Hay', 'announced the Open Door Policy', 'Secretary of State John Hay announced the Open Door Policy.'],
    // done to them, and never the other way around
    ['Manuel Quezon', 'elected president in 1935', 'Manuel Quezon was elected president in 1935.'],
    ['Marie Curie', 'awarded the Nobel Prize in 1903', 'Marie Curie was awarded the Nobel Prize in 1903.'],
    ['Juan Luna', 'offered a scholarship by the government', 'Juan Luna was offered a scholarship by the government.'],
    ['Juan Luna', 'offered his house to the students', 'Juan Luna offered his house to the students.'],
    ['Jose Rizal', 'sentenced to death', 'Jose Rizal was sentenced to death.'],
    ['Jose Rizal', 'graduated from the Ateneo', 'Jose Rizal graduated from the Ateneo.'],
    // no names of people
    ['Veteran', 'a soldier who served in a war', 'Veteran was a soldier who served in a war.'],
    ['Affiant', 'witness who signs a statement', 'An affiant is a witness who signs a statement.'],
  ]);
  assert.equal(sentence('Emilio Aguinaldo', 'granted amnesty in 1897'), null, 'did he give it, or get it?');
  const isPerson = (term, meaning) => { const card = { id: 'a', term, meaning, streak: 0 }; return Isk.takeApart(card, Isk.wordsOf([], [card])).person; };
  for (const [term, meaning] of [['Assistant Secretary of the Navy Theodore Roosevelt', 'sent the fleet to Manila'], ['Flaviano Cordecruz', 'a Tuazon from Malabon'], ['Isagani', 'a poet who loved Paulita Gomez']]) assert.equal(isPerson(term, meaning), true, term);
  for (const [term, meaning] of [['Santa Cruz', 'a town in Laguna'], ['Plaza Miranda', 'a square in front of Quiapo Church'], ['Sales Tax', 'paid for the goods that are sold'], ['Puerto Princesa', 'the capital of Palawan'], ['Doctrina Christiana', 'the first book printed in the Philippines']]) assert.equal(isPerson(term, meaning), false, term);
});

test('a meaning that begins with whose it is gets the article that the notes leave out', () => {
  said([
    ['Skin', "body's largest organ", "The skin is the body's largest organ."],
    ['Pacific Ocean', "world's largest and deepest ocean", "The Pacific Ocean is the world's largest and deepest ocean."],
    ['Ownership', "person's right to use a thing", "Ownership is a person's right to use a thing."],
    ['Inertia', "object's tendency to resist change", "Inertia is an object's tendency to resist change."],
    ['Homestead', "company's main server", "Homestead is the company's main server."],
    ['Kernel', "operating system's core that controls the hardware", "The kernel is the operating system's core that controls the hardware."],
    ['Reputation', "people's opinion about someone", "Reputation is people's opinion about someone."],
    ['Baguio', "Philippines' summer capital", "Baguio is the Philippines' summer capital."],
    ['Crust', "Earth's outermost layer", "The crust is Earth's outermost layer."],
    ['Hashing', "user's password is turned into a code", "Hashing means that the user's password is turned into a code."],
    ['Phisher', "steals people's passwords", "A phisher steals people's passwords."],
  ]);
});

test('whole sentences and unusual beginnings in a meaning', () => {
  said([
    ['Perfect forward secrecy', 'Old messages stay safe even if a key is stolen later', 'Perfect forward secrecy means that old messages stay safe even if a key is stolen later.'],
    ['Tabletop exercise', 'The team talks through a pretend attack', 'In a tabletop exercise, the team talks through a pretend attack.'],
    ['Beta version', 'Almost finished software that is given to some users to test', 'A beta version is almost finished software that is given to some users to test.'],
    ['Legacy system', 'Old software that a company still depends on', 'A legacy system is old software that a company still depends on.'],
    ['Loan', 'Money that is borrowed', 'A loan is money that is borrowed.'],
    ['Heart', 'Muscle that pumps blood', 'The heart is a muscle that pumps blood.'],
    ['Car rental', 'Rents out cars by the day', 'The car rental rents out cars by the day.'],
  ]);
  assert.equal(sentence('Configuration drift', 'Servers that were the same slowly become different'), null, 'no thing that was these servers');
});

test('a lesson that writes every term with capitals: common words are small in a sentence, names are not', () => {
  const list = [['Load Balancer', 'Sits in front of the servers'], ['System Administrator', 'A person who manages the servers'], ['Digital Signature', 'Proves who sent the message'], ['Convenience Sampling', 'The researcher chooses people who are easy to reach'], ['Gantt Chart', 'A chart that shows the tasks of a project over time'], ['Access Control List (ACL)', 'A list that says who may use a file'],
    ['Active Directory', 'A directory service that stores users and computers'], ['Event Viewer', 'Shows the logs of the system'], ['Data Privacy Act', 'A law that protects personal data'], ['Toy Story', 'The first film that was made with computers only'], ['Grace Hopper', 'Wrote the first compiler'], ['Edit Mode', 'A mode in which the points of a mesh can be moved'],
    ['Cloud Computing (advantages)', 'Low Cost; Easy to Scale; No Need to Buy Servers'], ['Steps of a Backup', 'Choose the Files; Copy the Data; Test the Copy'], ['Examples of Films', 'Toy Story; Snow White']].map(([term, meaning]) => ({ term, meaning })), known = Isk.wordsOf([], list), told = (start) => Isk.sentenceOf(list.find((c) => c.term.startsWith(start)), known);
  assert.equal(told('Load'), 'A load balancer sits in front of the servers.');
  assert.equal(told('System'), 'A system administrator is a person who manages the servers.');
  assert.equal(told('Digital'), 'A digital signature proves who sent the message.');
  assert.equal(told('Convenience'), 'Convenience sampling means that the researcher chooses people who are easy to reach.');
  assert.equal(told('Gantt'), 'A Gantt chart is a chart that shows the tasks of a project over time.');
  assert.equal(told('Access'), 'An access control list (ACL) is a list that says who may use a file.');
  assert.equal(told('Edit'), 'Edit mode is a mode in which the points of a mesh can be moved.');
  assert.match(told('Active'), /^Active Directory is a directory service/);
  assert.match(told('Event'), /^Event Viewer shows/);
  assert.match(told('Data'), /^The Data Privacy Act is a law/);
  assert.match(told('Toy'), /^Toy Story was the first film/);
  assert.match(told('Grace'), /^Grace Hopper wrote/);
  assert.equal(told('Cloud'), 'The advantages of cloud computing are that it has a low cost and is easy to scale, and that there is no need to buy servers.');
  assert.equal(told('Steps'), 'The three steps of a backup are to choose the files, copy the data, and test the copy.');
  assert.match(told('Examples'), /Toy Story/);
  assert.equal(Isk.quietTerm('Access Control List (ACL)', known), 'Access control list (ACL)');
  // Where the other terms are written small, capitals mean a name.
  const few = [['Load balancer', 'Sits in front of the servers'], ['Digital signature', 'Proves who sent the message'], ['Message Broker', 'Passes messages on'], ['Cloud Watch', 'Shows how busy the servers are']].map(([term, meaning]) => ({ term, meaning }));
  assert.match(Isk.sentenceOf(few[3], Isk.wordsOf([], few)), /Cloud Watch shows/);
});

test('one that has and many that have, and what a contract says', () => {
  said([
    ['Firewall', 'Have rules', 'A firewall has rules.'],
    ['Firewall', 'Are placed at the edge of a network', 'The firewall is placed at the edge of a network.'],
    ['Mammals', 'Have hair and feed their young with milk', 'Mammals have hair and feed their young with milk.'],
    ['Culture', 'Diverse because of its many aspects', 'Culture is diverse because of its many aspects.'],
    ['Service level agreement', 'A contract that says how good a service must be', 'A service level agreement is a contract that says how good a service must be.'],
    ['Schema', 'A plan that shows what the tables must contain', 'A schema is a plan that shows what the tables must contain.'],
  ]);
  for (const s of ['Something the user knows, such as a password', 'Someone the user trusts', 'What the user is']) assert.notEqual(Isk.formOf(s), 'deed', s);
  assert.equal(Isk.formOf('Clone the disk'), 'deed');
  assert.ok(Isk.isWholeSentence('Patients need rest and a lot of water') && !Isk.isWholeSentence('Customers need analysis'));
  // "Alice" stands often in the lesson, and once small: still a name.
  const crypto = Isk.wordsOf(['Bob knows that Alice sends the key. Then the key of Alice is changed. Later Alice reads the message. '.repeat(4), 'plaintext: i love you. alice'], []);
  assert.ok(crypto.isName('Alice'));
});

test('what a remark looks like next to others', () => {
  const shapes = { deed: ['Set up the tools', 'Train the whole team', 'Decide if it is an incident'], does: ['Finds and removes malware', 'Also encrypts the key', 'Keeps a list of sessions'], how: ['Easy to change', 'Based on secrets', 'Quite intuitive, but rather long'], whole: ['Parent waits until children terminate', 'Processes must name each other'], part: ['For physical realism', 'To direct the attention of the audience'], thing: ['Security parameter index', 'A copy of the data', 'Competition among all threads in the system'] };
  for (const [shape, list] of Object.entries(shapes)) for (const s of list) assert.equal(Isk.shapeOf(s), shape, s);
});

test('torn labels out of a drawing are no list', () => {
  for (const s of ['Alice, Channel, Data, control messages, Secure, Sender, Data, Receiver', 'New IP, Header, ESP header, Original, IP hdr, Original IP, Padding, Length, Encrypted, Authenticated', 'Port scanning, Web server, Server, DNS server', 'Head, LShld, LAnkle, RAnkle', 'Arsenite, (encrypt), Water, Light']) assert.ok(Isk.isTorn(s.split(', ')), s);
  for (const s of ['Mercury, Venus, Earth, Mars, Jupiter', 'Verbal, Nonverbal, Written, Visual', 'Cheap, Fast, Low power, Small size, Easy to install', 'Vitamin A, B, C, D', 'RAID 0, RAID 1, RAID 5, RAID 10', 'Client, Presentation, Application Logic, Resource Management', 'Firewall, Application firewall, Proxy firewall, Antivirus']) assert.ok(!Isk.isTorn(s.split(', ')), s);
});

test('programs have a name of their own: no article, and never more than one', () => {
  said([
    ['Active Directory', 'stores information about the users of a domain', 'Active Directory stores information about the users of a domain.'],
    ['After Effects', 'used for motion graphics', 'After Effects is used for motion graphics.'],
    ['Cisco Packet Tracer', 'simulates a network', 'Cisco Packet Tracer simulates a network.'],
    ['VirtualBox', 'runs virtual machines on a computer', 'VirtualBox runs virtual machines on a computer.'],
    ['RabbitMQ', 'a message broker', 'RabbitMQ is a message broker.'],
    ['Amazon Web Services', 'rents out servers and storage', 'Amazon Web Services rents out servers and storage.'],
    ['Postman', 'tests APIs', 'Postman tests APIs.'],
    ['Postman', 'a man who brings letters', 'A postman is a man who brings letters.'],
    ['Uranus', 'rotates on its side', 'Uranus rotates on its side.'],
  ]);
});
