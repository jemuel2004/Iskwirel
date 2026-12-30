/* The summary of a reviewer: cards and notes that become a lesson to read.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis; // js/sample.js expects a page
for (const part of ['logic', 'language', 'explain', 'lesson', 'sample']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

const cards = (...list) => list.map(([term, meaning, topic], i) => ({ id: `c${i}`, term, meaning, ...(topic && { topic }), streak: 0 }));
const CELL = {
  title: 'The cell',
  notes: '# Introduction\nThe cell is the smallest unit of life. Every living thing is made of one cell or of many.\n# How a cell divides\n1. Prophase\n2. Metaphase\n3. Anaphase',
  cards: cards(['Nucleus', 'holds the DNA', 'Parts'], ['Ribosome', 'builds proteins', 'Parts'],
    ['Plant cell', 'Cell wall: Present. Chloroplasts: Present', 'Kinds'], ['Animal cell', 'Cell wall: Absent. Chloroplasts: Absent', 'Kinds'], ['Types of cells', 'Prokaryotic; Eukaryotic', 'Kinds'],
    ['1838', 'Schleiden finds that plants are made of cells', 'Dates'], ['1839', 'Schwann finds that animals are made of cells', 'Dates']),
};
/** Every block, those that wait to be opened as well. */
const blocksIn = (t) => t.blocks.flatMap((b) => (b.kind === 'more' ? b.blocks : [b]));
/** Everything that a lesson shows, as one text. */
const wordsOf = (lesson) => lesson.topics.flatMap((t) => [t.title, ...blocksIn(t).flatMap((b) => [b.title, b.text, b.lead, ...(b.head || []), ...(b.rows || []).flat(), ...(b.items || []).flatMap((i) => [i.name, i.said, i.text])])]).filter(Boolean).join(' ');
const said = (items) => items.map((i) => (i.said ? `${i.name}: ${i.said}` : i.name || i.text));
/** The blocks of a lesson with one topic: ["text", "Osmosis is ..."], ["points", "Lead:", ...items]. */
const shape = (reviewer) => { const { topics } = Isk.lesson(reviewer); assert.equal(topics.length, 1); return topics[0].blocks.map((b) => (b.text ? [b.kind, b.text] : b.kind === 'more' ? [b.kind] : [b.kind, b.lead, ...said(b.items)])); };

test('a topic is told in paragraphs, and what is better seen than told has a form of its own', () => {
  const { topics, terms, minutes } = Isk.lesson(CELL), of = (title) => topics.find((t) => t.title === title).blocks;
  assert.deepEqual(topics.map((t) => t.title), ['Introduction', 'Parts', 'Kinds', 'Dates'], 'a few steps are no topic of their own');
  assert.deepEqual(of('Introduction').map((b) => [b.kind, b.title, b.text || said(b.items)]), [
    ['text', undefined, 'The cell is the smallest unit of life. Every living thing is made of one cell or of many.'], ['steps', 'How a cell divides', ['Prophase', 'Metaphase', 'Anaphase']]]);
  assert.deepEqual(of('Parts').map((b) => [b.kind, b.text, b.cards.map((c) => c.term)]), [['text', 'The nucleus holds the DNA, while a ribosome builds proteins.', ['Nucleus', 'Ribosome']]]);
  assert.deepEqual(of('Kinds')[0], { kind: 'table', head: ['', 'Cell wall', 'Chloroplasts'], rows: [['Plant cell', 'Present', 'Present'], ['Animal cell', 'Absent', 'Absent']] });
  assert.equal(of('Kinds')[1].text, 'The two types of cells are prokaryotic and eukaryotic.');
  assert.deepEqual([of('Dates')[0].kind, said(of('Dates')[0].items)], ['dates', ['1838: Schleiden finds that plants are made of cells', '1839: Schwann finds that animals are made of cells']]);
  assert.equal(terms, 7);
  assert.equal(minutes, 1);
});

test('a definition comes before what else the text says about the term, and nothing is told twice', () => {
  const lesson = Isk.lesson({ notes: '# Earth\nThe Earth has four subsystems. The atmosphere is the layer of gases around the Earth. It keeps us warm. The biosphere needs water and air every day.', cards: cards(
    ['Atmosphere', 'the layer of gases around the Earth', 'Earth'], ['Biosphere', 'all living things', 'Earth'], ['Earth', 'the third planet from the Sun', 'Earth']) }), [topic] = lesson.topics;
  assert.deepEqual(topic.blocks.map((b) => b.text), ['The Earth is the third planet from the Sun. It has four subsystems. The atmosphere is the layer of gases around the Earth. It keeps us warm. The biosphere refers to all living things. It needs water and air every day.']);
});

test('"it" stands only where the sentence before says what it is', () => {
  const words = 'river mountain forest island village market garden bridge harbor valley desert meadow'.split(' ');
  // So much text that a part of it has to wait below, without the definitions.
  const notes = `# Earth\n${words.map((w, i) => `The ${w} number ${i} is known for its long and colorful history among travelers.`).join(' ')} The biosphere needs water and air every day.`;
  for (const { text } of Isk.lesson({ notes, cards: cards(['Biosphere', 'all living things', 'Earth']) }).topics.flatMap(blocksIn)) {
    const at = text.indexOf('eeds water and air');
    if (at > 0) assert.match(text, /The biosphere refers to all living things\. It needs water and air|The biosphere needs water and air/);
  }
});

test('the items of a list are explained right after it, and stages one below the other', () => {
  assert.deepEqual(shape({ notes: '', cards: cards(['Passive transport', 'Diffusion; Osmosis'], ['Osmosis', 'the movement of water through a membrane'], ['Diffusion', 'the movement of particles to where there are fewer']) }),
    [['text', 'Passive transport includes diffusion and osmosis. Diffusion is the movement of particles to where there are fewer, while osmosis is the movement of water through a membrane.']]);
  assert.deepEqual(shape({ notes: '', cards: cards(['Stages of mitosis', 'Prophase; Metaphase; Anaphase'], ['Metaphase', 'the chromosomes line up in the middle'], ['Prophase', 'the chromosomes become visible'], ['Anaphase', 'the chromosomes are pulled apart']) }),
    [['steps', 'There are three stages of mitosis:', 'Prophase: The chromosomes become visible.', 'Metaphase: The chromosomes line up in the middle.', 'Anaphase: The chromosomes are pulled apart.']]);
});

test('the short points of a slide are told as sentences about its heading', () => {
  assert.deepEqual(shape({ cards: [], notes: '# Exaggeration\n- Helps make actions clear\n- Must not be overdone\n- Used in cartoons' }), [['text', 'Exaggeration helps make actions clear. It must not be overdone. It is used in cartoons.']]);
  assert.deepEqual(shape({ cards: [], notes: '# Networks\nA network connects computers.\nUses of a network:\n- sharing files\n- sending messages\n- sharing a printer' }), [['text', 'A network connects computers. Uses of a network: sharing files, sending messages, and sharing a printer.']]);
  // What is an order, and no fact about the heading, stays a point.
  assert.deepEqual(shape({ cards: [], notes: '# Plan\n- Read chapter 3\n- Bring index cards' }), [['points', '', 'Read chapter 3', 'Bring index cards']]);
});

test('slides that go on with the same thing share one heading', () => {
  const [topic, ...more] = Isk.lesson({ cards: cards(['Authentication', 'proving who you are', 'Authentication'], ['Token', 'a small device that shows a code', 'Authentication: another try']),
    notes: '# Authentication\nA user proves who they are before the system lets them in.\n# Authentication: another try\nThe user types the code of the token.\n# Example\nA bank sends a code to your phone.' }).topics;
  assert.equal(more.length, 0);
  assert.deepEqual(topic.blocks.map((b) => [b.title, b.text]), [[undefined, 'Authentication means proving who you are. A user proves who they are before the system lets them in.'],
    ['Another try', 'A token is a small device that shows a code. The user types the code of the token.'], ['Example', 'A bank sends a code to your phone.']]);
});

test('commands and words to learn are looked up, so they stand in rows', () => {
  assert.deepEqual(shape({ notes: '', cards: cards(['ls', 'lists the files of a folder', 'Commands'], ['cd', 'changes the folder', 'Commands'], ['rm', 'removes a file', 'Commands']) }), [['rows', undefined, 'ls: Lists the files of a folder', 'cd: Changes the folder', 'rm: Removes a file']]);
  assert.deepEqual(shape({ notes: '', cards: cards(['Abundant', 'plenty', 'Words'], ['Benevolent', 'kind', 'Words'], ['Candid', 'honest', 'Words']) }), [['rows', undefined, 'Abundant: Plenty', 'Benevolent: Kind', 'Candid: Honest']]);
});

test('a long text is not lengthy: its best part stands open, the rest waits', () => {
  const words = 'river mountain forest island village market garden bridge harbor valley desert meadow'.split(' ');
  const notes = `# Places\n${words.map((w, i) => `The ${w} number ${i} is known for its long and colorful history among travelers.`).join('\n')}`;
  const [topic] = Isk.lesson({ cards: [], notes }).topics, last = topic.blocks[topic.blocks.length - 1], open = topic.blocks.filter((b) => b.kind !== 'more');
  assert.equal(last.kind, 'more');
  assert.ok(open.length, 'something stands open');
  assert.ok(open.map((b) => b.text).join(' ').split(' ').length <= 130);
  for (const w of words) assert.ok(wordsOf({ topics: [topic] }).includes(w), `${w} is still there`);
  // The steps of a process stand open together, or wait together.
  const steps = ['The work is done in two stages.', 'In the first stage, the workers clear the ground and dig a hole for the well.', 'In the second stage, they set the pump and lay the pipes to the houses.'], lines = words.map((w, i) => `The ${w} number ${i} is known for its long and colorful history among travelers.`);
  for (const at of [0, 2, 6, 11]) {
    const [one] = Isk.lesson({ cards: [], notes: `# Wells\n${[...lines.slice(0, at), steps.join(' '), ...lines.slice(at)].join('\n')}` }).topics, seen = one.blocks.filter((b) => b.kind !== 'more').map((b) => b.text).join(' ');
    assert.ok([0, 3].includes(steps.filter((s) => seen.includes(s)).length), `stages after ${at} lines: ${seen}`);
    if (!at) assert.ok(seen.startsWith(steps.join(' ')));
  }
  // A topic that is one long list begins with it, and is not only something to open.
  const [list] = Isk.lesson({ cards: [], notes: `# Tools\n${words.map((w) => `- ${w} tool`).join('\n')}` }).topics;
  assert.deepEqual(list.blocks.map((b) => b.kind), ['points', 'more']);
  // Every term is told in the open part, however many there are.
  const many = Isk.lesson({ notes, cards: cards(...words.map((w) => [`${w} tool`, `a tool that people use for the work at the ${w}`, 'Places'])) }).topics[0];
  const shown = many.blocks.filter((b) => b.kind !== 'more').map((b) => b.text).join(' ').toLowerCase();
  for (const w of words) assert.ok(shown.includes(`${w} tool`), w);
});

test('most of a lesson is paragraphs, and they are no walls', () => {
  for (const reviewer of Isk.sampleData('Ana').reviewers) {
    const blocks = Isk.lesson(reviewer).topics.flatMap(blocksIn), text = blocks.filter((b) => b.kind === 'text');
    assert.ok(text.length >= blocks.length * 0.6, `${reviewer.title}: ${text.length} of ${blocks.length}`);
    for (const b of text) assert.ok(b.text.split(' ').length < 130, b.text);
  }
});

test('nothing of a reviewer is lost in its summary', () => {
  for (const reviewer of [CELL, ...Isk.sampleData('Ana').reviewers]) {
    const text = Isk.plainWords(wordsOf(Isk.lesson(reviewer)));
    for (const card of reviewer.cards) {
      const said = Isk.plainWords(card.meaning).split(' ').filter((w) => w.length > 4), there = said.filter((w) => text.includes(w.slice(0, 5)));
      assert.ok(there.length >= said.length * 0.7, `${reviewer.title}: ${card.term} - ${card.meaning}`);
    }
  }
});

test('the list of reviewers counts the same topics as the lesson shows', () => {
  const some = [CELL, ...Isk.sampleData('Ana').reviewers, { cards: [], notes: '' }, { cards: [], notes: 'Only a few words' }, { cards: CELL.cards, notes: '' },
    { cards: cards(['A', 'the first letter']), notes: '# Empty heading\n# Another' }, { cards: cards(['A', 'the first letter', 'Letters']), notes: '# LETTERS\nThere are 26 letters in the English alphabet.' }];
  for (const reviewer of some) assert.deepEqual(Isk.topicsIn(reviewer), Isk.lesson(reviewer).topics.map(({ title, cards }) => ({ title, cards })), reviewer.title || reviewer.notes);
});

test('a reviewer without cards or without notes is still a lesson', () => {
  assert.deepEqual(Isk.lesson({ cards: [], notes: '' }).topics, []);
  const notes = Isk.lesson({ cards: [], notes: '# Plan\n- Read chapter 3\n- Bring index cards' });
  assert.deepEqual(notes.topics.map((t) => [t.title, t.blocks[0].kind, t.blocks[0].items.length]), [['Plan', 'points', 2]]);
  assert.deepEqual(shape({ cards: cards(['Osmosis', 'the movement of water through a membrane']), notes: '' }), [['text', 'Osmosis is the movement of water through a membrane.']]);
  // Half a card is no card: the student is still typing.
  assert.equal(Isk.lesson({ cards: cards(['Osmosis', '']), notes: '' }).topics.length, 0);
});

test('a change in a reviewer changes its summary', () => {
  const reviewer = { cards: cards(['Nucleus', 'holds the DNA']), notes: '' };
  assert.match(wordsOf(Isk.lesson(reviewer)), /holds the DNA/);
  reviewer.cards[0].meaning = 'controls the cell';
  assert.match(wordsOf(Isk.lesson(reviewer)), /controls the cell/);
  reviewer.notes = 'Every cell has one.';
  assert.match(wordsOf(Isk.lesson(reviewer)), /Every cell has one/);
  const before = Isk.lesson(reviewer);
  assert.equal(Isk.lesson(reviewer), before, 'without a change it is not written again');
  reviewer.cards[0].life = 'Like the office of the principal.';
  assert.notEqual(Isk.lesson(reviewer), before, 'a comparison of the student counts as a change');
});

test('key words are marked once in a topic, whole words only', () => {
  const marked = (text, terms, seen) => Isk.markTerms(text, terms, seen).map((p) => (p.term ? `[${p.text}]` : p.text)).join('');
  assert.equal(marked('The nucleus holds the DNA. The nucleus is round.', ['Nucleus', 'DNA']), 'The [nucleus] holds the [DNA]. The nucleus is round.');
  assert.equal(marked('A cell membrane surrounds the cell.', ['Cell', 'Cell membrane']), 'A [cell membrane] surrounds the [cell].', 'the longer one counts');
  assert.equal(marked('Cellular life', ['Cell']), 'Cellular life');
  assert.equal(marked('All cells divide', ['Cell']), 'All [cells] divide');
  assert.equal(marked('C++ and C# (languages)', ['C++', 'C#']), '[C++] and C# (languages)', 'names with signs do no harm; those of two signs are too short to mark');
  const seen = new Set();
  marked('The nucleus holds the DNA.', ['Nucleus'], seen);
  assert.equal(marked('The nucleus again.', ['Nucleus'], seen), 'The nucleus again.');
  assert.equal(marked('', ['Nucleus']), '');
});

test('a long reviewer is written without a wait', () => {
  const words = 'cell plant water light energy root stem leaf sugar oxygen carbon seed flower fruit soil heat'.split(' ');
  const many = cards(...Array.from({ length: 1000 }, (_, i) => [`${words[i % 16]} ${words[(i * 7) % 16]} ${i}`, `the ${words[(i * 3) % 16]} that carries ${words[(i * 5) % 16]} number ${i} to the ${words[(i * 11) % 16]}`, `Topic ${Math.floor(i / 25)}`]));
  const begun = performance.now(), lesson = Isk.lesson({ cards: many, notes: '' }), terms = many.map((c) => c.term);
  for (const t of lesson.topics) { const seen = new Set(); for (const b of t.blocks) if (b.text) Isk.markTerms(b.text, terms, seen); }
  assert.equal(lesson.topics.length, 40);
  assert.ok(performance.now() - begun < 3000, `${Math.round(performance.now() - begun)} ms`);
});

test('small parts of a section stay in it, and a large one is a topic of its own', () => {
  const topics = (notes) => Isk.lesson({ cards: [], notes }).topics;
  const [rig, skinning, ...none] = topics('# Parts of a rig\nA rig has a skeleton and controls that move it from pose to pose.\n\n## Weights\nEvery bone moves the points around it, some of them more than others.\n\n## Handles\nThe animator pulls them to move many bones at once.\n\n# Skinning\nSkinning ties the surface of a model to its bones, so that both move together.');
  assert.deepEqual([rig.title, skinning.title, none.length], ['Parts of a rig', 'Skinning', 0]);
  assert.deepEqual(rig.blocks.map((b) => [b.kind, b.title]), [['text', undefined], ['text', 'Weights'], ['text', 'Handles']], 'their names stand in front of the paragraph');
  const long = Array.from({ length: 14 }, (_, i) => `The cable number ${i + 1} of this lesson tells a new thing about its own work and place.`).join(' ');
  assert.deepEqual(topics(`# Networks\nA network connects computers.\n\n## Cables\n${long}`).map((t) => t.title), ['Networks', 'Cables']);
});

test('remarks come after what the thing is, and with the thing they are about', () => {
  assert.deepEqual(shape({ cards: cards(['Code-injection attack', 'an attack in which a program runs what a user typed', 'Attacks']), notes: '# Attacks\nCode-injection attack:\n  - The attacker hides a command in a form\n  - It works where input is not checked\nFirewalls do not see it.' }),
    [['text', 'A code-injection attack is an attack in which a program runs what a user typed. The attacker hides a command in a form. It works where input is not checked. Firewalls do not see it.']]);
  assert.deepEqual(shape({ cards: cards(['Blend shapes creation', 'Create facial expressions; Used to generate other expressions via blending', 'Animation']), notes: '' }),
    [['text', 'Blend shapes creation means creating facial expressions. It is also used to generate other expressions via blending.']]);
  // The name is said where the sentence speaks of something else first.
  assert.deepEqual(shape({ cards: cards(['Application', 'corporate functionality is shared so that the applications are not written twice', 'EAI']), notes: '' }),
    [['text', 'Application: Corporate functionality is shared so that the applications are not written twice.']]);
  // "It" goes along with the sentence before it, also when a term stands between them in the file.
  const [topic] = Isk.lesson({ cards: cards(['Story boarding', 'shows the story in pictures', 'Character animation']), notes: '# Character animation\nWe will use character animation as a working example.\nIt is the most important way to move figures, and every studio uses it.' }).topics;
  assert.match(topic.blocks[0].text, /working example\. It is the most important way .*uses it\. Story boarding shows/);
});

test('a heading that is no thing is not said of its points', () => {
  assert.deepEqual(shape({ cards: [], notes: '# Orchestration vs Choreography\n- Needs one leader\n- Used in small systems' }), [['points', '', 'Needs one leader', 'Used in small systems']]);
  assert.deepEqual(shape({ cards: [], notes: '# Principles and Technologies\n- Needs a plan\n- Used in every company' }), [['points', '', 'Needs a plan', 'Used in every company']]);
});

test('one point is a sentence, and what was said on a slide before is not said again', () => {
  assert.deepEqual(shape({ cards: [], notes: '# Backups\nReasons for a backup:\n  - A disk can fail on any day, and nobody knows when that will be\n\nNobody likes to make them.' }), [['text', 'Reasons for a backup: a disk can fail on any day, and nobody knows when that will be. Nobody likes to make them.']]);
  assert.deepEqual(shape({ cards: [], notes: '# Attacks\n- Countermeasure: ideally prevent the attack; failing that, at least detect it and recover' }), [['text', 'Countermeasure: ideally prevent the attack; failing that, at least detect it and recover.']]);
  const timing = 'Timing:\n- Slow moves look heavy\n- Fast moves look light';
  assert.deepEqual(shape({ cards: [], notes: `# Principles\n${timing}\n\n# Principles\n${timing}\nStaging:\n- One idea at a time` }), [['text', 'Timing: slow moves look heavy and fast moves look light. Staging: one idea at a time.']]);
});

test('what the notes say about a term once more is told like its card', () => {
  const terms = [['Countermeasure', 'A general defense for an asset', 'Threats'], ['Trojan Horse', 'A program that hides something', 'Threats'], ['4G', 'The fourth generation of mobile networks', 'Threats']];
  const told = wordsOf(Isk.lesson({ cards: cards(...terms), notes: '# Threats\n- Countermeasure: Deals with a particular class of attack\n- 4G: Device number transmitted in cleartext to the tower\n- Trojan Horse: Code segment that misuses its environment' }));
  assert.match(told, /ountermeasure deals with a particular class of attack\./);
  assert.match(told, /Trojan [Hh]orse is a code segment that misuses its environment\./);
  assert.match(told, /4G: [Dd]evice number transmitted in cleartext to the tower/, 'that says not what 4G is');
});

test('a definition in the text and then what belongs to it', () => {
  assert.deepEqual(shape({ notes: '# Dengue\nDengue is a viral infection that is spread by the bite of a mosquito.', cards: cards(['Dengue (symptoms)', 'High fever; Severe headache; Skin rash', 'Dengue'], ['Dengue (treatment)', 'Patients need rest and a lot of water', 'Dengue']) }),
    [['text', 'Dengue is a viral infection that is spread by the bite of a mosquito. Its symptoms are high fever, severe headache, and skin rash. As for its treatment, patients need rest and a lot of water.']]);
  // The points are said about microservices, and not about their characteristics.
  assert.match(wordsOf(Isk.lesson({ cards: [], notes: '# Characteristics of Microservices\n- Are small and do one thing\n- Is deployed in a container of its own' })), /Microservices are small and do one thing\. They are (?:also )?deployed in a container/);
});

test('a point without its end is left out', () => {
  const [topic] = Isk.lesson({ cards: [], notes: '# Counters\nA counter keeps the number of items in the buffer.\n- The counter of a process could be implemented as\n- The key is a number that nobody else can have, and it is chosen such that\n- Each process needs its own counter' }).topics, seen = wordsOf({ topics: [topic] });
  assert.ok(!/implemented as|such that/.test(seen) && /its own counter/.test(seen), seen);
});

test('talk that teaches nothing is left out', () => {
  assert.deepEqual(shape({ cards: [], notes: '# CIA triad\nThere are like 900 pictures of the CIA triad on google, but this was the ugliest one.\nThe triad names three goals of security.' }), [['text', 'The triad names three goals of security.']]);
  assert.deepEqual(shape({ cards: [], notes: '# Processes\nWe will learn more about them in the next chapter. Figure 4 shows a process. A process is a running program.' }), [['text', 'A process is a running program.']]);
  // A slide with nothing else is no topic, and the list of reviewers counts the same topics.
  const idle = { cards: [], notes: '# Hello\nWelcome to the first lesson!\nIn this lesson we will talk about computers.\n\n# Processes\nA process is a running program.' };
  assert.deepEqual([Isk.lesson(idle).topics.map((t) => t.title), Isk.topicsIn(idle).length], [['Processes'], 1]);
  assert.match(wordsOf(Isk.lesson({ cards: [], notes: '# Hello\nWelcome to the first lesson!\nIn this lesson we will talk about computers.' })), /Welcome.*computers/, 'better than an empty page');
});
