/* How a lesson is told: short notes as whole sentences, and sentences as paragraphs.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
for (const part of ['logic', 'language', 'explain']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

const known = (...cards) => Isk.wordsOf([], cards.map(([term, meaning]) => ({ term, meaning })));
const tell = (term, meaning) => Isk.tell({ term, meaning }, known([term, meaning]));
const remark = (term, text, how) => Isk.remark(text, term, known([term, 'something']), how);
/** Cards of one topic as they are told: "~" stands before what goes on from the sentence before it. */
const weave = (...cards) => { const all = known(...cards); return Isk.woven(cards.map(([term, meaning]) => Isk.tell({ term, meaning }, all)), all).map((s) => `${s.lean ? '~' : ''}${s.text}`); };

test('what stands on a slide without its subject becomes a whole sentence', () => {
  const cases = [
    ['Exaggeration', 'Helps make actions clear', 'Exaggeration helps make actions clear.'],
    ['Router', 'Sends packets', 'A router sends packets.'],
    ['Nucleus', 'Was discovered in 1838', 'The nucleus was discovered in 1838.'],
    ['Networks', 'Provides security', 'Networks provide security.'],
    ['Fiber optic cable', 'Expensive', 'A fiber optic cable is expensive.'],
    ['Emilio Aguinaldo', 'Led the revolution in Cavite', 'Emilio Aguinaldo led the revolution in Cavite.'],
    ['Ferdinand Magellan', 'Set sail from Spain in 1519', 'Ferdinand Magellan set sail from Spain in 1519.'],
    // A whole sentence stays as it is.
    ['Encryption', 'The key must be shared', 'The key must be shared.'],
    ['Server', 'Users want fast answers', 'Users want fast answers.'],
  ];
  for (const [term, text, line] of cases) assert.equal(remark(term, text), line);
  assert.equal(remark('Encryption', 'Provides confidentiality', { as: 'it' }), 'It provides confidentiality.');
  assert.equal(remark('Encryption', 'Used in web browsers', { as: 'it', again: true }), 'It is also used in web browsers.');
  assert.equal(remark('Encryption', 'Also hides the message', { as: 'it' }), 'It also hides the message.');
});

test('what does not make a sentence about the term is not forced into one', () => {
  for (const [term, text] of [['Email server', 'Create a mailbox'], ['Plan', 'Read chapter 3'], ['Alarm', 'Set the alarm'], ['Encryption', 'Why is it used?'], ['Variable', 'int x = 5;'], ['Encryption', 'set of keys']]) assert.equal(remark(term, text), null, `${term} | ${text}`);
  // Under a heading only a verb that wants somebody who does it is sure to be about the heading.
  assert.equal(remark('Router', 'Expensive', { sure: true }), null);
  assert.equal(remark('Router', 'Sends packets', { sure: true }), 'A router sends packets.');
});

test('a card is told sentence by sentence, and every sentence has its subject', () => {
  const cases = [
    ['Encryption', 'the process of changing plaintext into ciphertext. Protects data in transit. Examples: AES, RSA', ['Encryption is the process of changing plaintext into ciphertext.', 'It protects data in transit.', 'Examples are AES and RSA.']],
    ['Firewall', 'a device that filters traffic. Can be hardware or software.', ['A firewall is a device that filters traffic.', 'It can be hardware or software.']],
    ['Exaggeration', 'Helps make actions clear; Must not be overdone; Used in cartoons', ['Exaggeration helps make actions clear.', 'It must not be overdone.', 'It is used in cartoons.']],
    ['Meeting place', 'the space where people meet. Artifacts that remind them of it.', ['The meeting place is the space where people meet.', 'It also refers to artifacts that remind them of it.']],
    // Nobody is called "he" or "she" by an app that does not know.
    ['Jose Rizal', 'a doctor and writer. Wrote Noli Me Tangere', ['Jose Rizal is a doctor and writer.', 'Jose Rizal wrote Noli Me Tangere.']],
    ['Skinning (goal)', 'Move the surface with the bones', ['The goal of skinning is to move the surface with the bones.']],
  ];
  for (const [term, meaning, lines] of cases) { const t = tell(term, meaning); assert.deepEqual(t.lines, lines); assert.equal(t.quoted, false); }
});

test('examples keep the capitals of names, and lose those of common words', () => {
  const last = (term, meaning) => tell(term, meaning).lines.pop();
  assert.equal(last('Virus', 'a program that copies itself. Examples: Melissa, Morris worm'), 'Examples are Melissa and Morris worm.');
  assert.equal(last('Fruit', 'a part of a plant that holds seeds. Examples: Mango, banana'), 'Examples are mango and banana.');
  assert.equal(last('Macro virus', 'a virus in a document. Example: Melissa, a virus that spread by email'), 'An example is Melissa, a virus that spread by email.');
  assert.equal(last('Pandiwa', 'salitang nagsasaad ng kilos. Halimbawa: takbo, kain'), 'Halimbawa nito ang takbo, kain.');
});

test('what the rules are not sure of is quoted behind its name', () => {
  const t = tell('Kernel', 'Ring 0 / Ring 3');
  assert.deepEqual([t.quoted, t.lines], [true, ['Kernel: Ring 0 / Ring 3.']]);
  // Lists of remarks that are mostly no sentences stay together.
  const list = tell('Backup', 'Every night?; 3-2-1; Off-site');
  assert.deepEqual([list.quoted, list.lines.length], [true, 1]);
  assert.equal(list.lines[0], 'Backup: every night?, 3-2-1, and off-site.');
});

test('points under a lead stand in one line, with signs that keep them apart', () => {
  const line = (lead, ...items) => Isk.inOneLine(lead, items, known());
  assert.equal(line('Advantages', 'Easy to install', 'Cheap', 'Robust'), 'Advantages: easy to install, cheap, and robust.');
  assert.equal(line('Advantages:', 'Easy to install', 'Cheap'), 'Advantages: easy to install and cheap.');
  assert.equal(line('Types', 'LAN, for a building', 'WAN, for a country'), 'Types: LAN, for a building; and WAN, for a country.');
  assert.equal(line('Rules', 'The key must be shared', 'Hard to manage'), 'Rules: the key must be shared; hard to manage.', 'a sentence and a scrap are not joined with "and"');
  assert.equal(line('Notes', 'The key must be shared.', 'The message is hidden.'), 'Notes: The key must be shared. The message is hidden.');
  assert.equal(line('', 'One thing', 'Another thing'), 'One thing and another thing.');
});

test('things that belong side by side share a sentence', () => {
  assert.deepEqual(weave(['Symmetric encryption', 'uses one key'], ['Asymmetric encryption', 'uses two keys']), ['Symmetric encryption uses one key, while asymmetric encryption uses two keys.']);
  assert.deepEqual(weave(['Knowledge factor', 'something the user knows'], ['Ownership factor', 'something the user has'], ['Inherence factor', 'something the user is']),
    ['A knowledge factor is something the user knows, an ownership factor is something the user has, and an inherence factor is something the user is.']);
  // People are not compared.
  assert.equal(weave(['Jose Rizal', 'wrote Noli Me Tangere'], ['Andres Bonifacio', 'founded the Katipunan']).length, 2);
  // Long meanings stay apart.
  assert.equal(weave(['Diffusion', 'the movement of particles from where there are many to where there are few'], ['Osmosis', 'the movement of water through a membrane that lets only small particles pass']).length, 2);
});

test('strengths and weaknesses go on from the thing they are about', () => {
  assert.deepEqual(weave(['Knowledge', 'Something the user knows'], ['Knowledge (strengths)', 'Easy to use; Cheap'], ['Knowledge (weaknesses)', 'Can be guessed; Can be shared']),
    ['Knowledge is something the user knows.', '~Its strengths are that it is easy to use and cheap.', '~Its weaknesses are that it can be guessed and shared.']);
  assert.deepEqual(weave(['Osmosis', 'the movement of water'], ['Knowledge (strengths)', 'Easy to use; Cheap']).pop(), 'The strengths of knowledge are that it is easy to use and cheap.', 'not after something else');
});

test('of many definitions in a row one is told the other way round', () => {
  const lines = weave(['Osmosis', 'the movement of water through a membrane that lets only small particles pass'], ['Diffusion', 'the movement of particles from where there are many to where there are few'],
    ['Endocytosis', 'the process that brings large particles into the cell with a part of its membrane'], ['Exocytosis', 'the process that brings large particles out of the cell with a part of its membrane']);
  assert.equal(lines.length, 4);
  assert.equal(lines[2], 'The process that brings large particles into the cell with a part of its membrane is called endocytosis.');
  assert.ok(/^Exocytosis is /.test(lines[3]));
});

test('"Treatment" and "Causes" with whole sentences under them', () => {
  assert.deepEqual(weave(['Malaria', 'A disease that is caused by a parasite'], ['Malaria (symptoms)', 'Fever that comes and goes; Chills; Sweating'], ['Malaria (treatment)', 'Doctors give medicine that kills the parasite'], ['Dengue (causes)', 'It is caused by a virus that lives in a mosquito']), [
    'Malaria is a disease that is caused by a parasite.', '~Its symptoms are fever that comes and goes, chills, and sweating.', '~As for its treatment, doctors give medicine that kills the parasite.', 'Dengue is caused by a virus that lives in a mosquito.']);
  assert.deepEqual(tell('Dengue (treatment)', 'Patients need rest and a lot of water. There is no special medicine.').lines, ['As for the treatment of dengue, patients need rest and a lot of water.', 'There is no special medicine.']);
  // What stands before the first card can speak of the same thing.
  const card = ['Dengue (symptoms)', 'High fever; Severe headache; Skin rash'], all = known(card), telling = Isk.tell({ term: card[0], meaning: card[1] }, all), start = { card: { term: 'Dengue' }, a: {} };
  assert.match(Isk.woven([telling], all)[0].text, /^The symptoms of dengue are high fever/);
  assert.match(Isk.woven([telling], all, start)[0].text, /^Its symptoms are high fever/);
});

test('what is counted belongs together', () => {
  const near = (...list) => Isk.together(list).map((need) => need.join());
  assert.deepEqual(near('Plants are green.', 'Photosynthesis occurs in two stages.', 'In the first stage, light is captured.', 'It needs chlorophyll.', 'During the second stage, sugar is made.', 'Sugar is sweet.'), ['', '2,4', '1,4', '', '1,2', '']);
  assert.deepEqual(near('First, the user logs in.', 'Second, the server checks the password.', 'Finally, the page opens.'), ['1,2', '0,2', '0,1']);
  assert.deepEqual(near('The user logs in.', 'Then, the page opens.'), ['', '0'], 'it goes on from the sentence before it');
  assert.deepEqual(near('There are three types of rocks.', 'Igneous rocks form from magma.', 'Granite is one of them.'), ['1', '', '']);
  // Too many words for one place: at least in their order.
  assert.deepEqual(Isk.together(['It has two steps.', 'The first step is long.', 'The second step is short.'], 6).map((need) => need.join()), ['1', '0', '1']);
  // A number that announces nothing.
  for (const s of ['Coal and oil are two kinds of fuel.', 'It needs two or more factors.', 'These are two different approaches.', 'The user has two passwords.']) assert.equal(Isk.announces(s), false, s);
  for (const s of ['There are four main factors influencing photosynthesis:', 'It can be divided into three types.', 'The process has 5 basic steps.', 'May tatlong uri ng bato.']) assert.equal(Isk.announces(s), true, s);
});

test('sentences become paragraphs that are neither scraps nor walls of text', () => {
  const words = (s) => s.split(' ').length, line = (n, i) => `Sentence ${i} ${'word '.repeat(n - 3)}end.`;
  const statements = Array.from({ length: 24 }, (_, i) => ({ text: line(8 + (i % 5) * 4, i), cards: [], at: `t${i >> 2}`, lean: i % 3 === 1 }));
  const all = Isk.paragraphs(statements);
  assert.equal(all.map((p) => p.text).join(' '), statements.map((s) => s.text).join(' '), 'nothing is lost, and the order stays');
  for (const [i, p] of all.entries()) { assert.ok(words(p.text) <= 125, `${words(p.text)} words`); if (i < all.length - 1) assert.ok(words(p.text) >= 25, `${words(p.text)} words`); }
  // What goes on from a sentence stays with it.
  for (const p of all.slice(1)) assert.ok(!statements.find((s) => p.text.startsWith(s.text)).lean);
  // One short sentence at the end does not stand alone.
  const few = Isk.paragraphs([{ text: line(45, 0), cards: [], at: 'a' }, { text: line(8, 1), cards: [], at: 'b' }]);
  assert.equal(few.length, 1);
});
