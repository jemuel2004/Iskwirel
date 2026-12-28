/* The summary of a reviewer: cards and notes that become a lesson to read.
 * Run with:  node --test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis; // js/sample.js expects a page
for (const part of ['logic', 'language', 'lesson', 'sample']) require(`../js/${part}.js`);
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
const wordsOf = (lesson) => lesson.topics.flatMap((t) => [t.title, ...blocksIn(t).flatMap((b) => [b.text, b.lead, ...(b.head || []), ...(b.rows || []).flat(), ...(b.items || []).flatMap((i) => [i.name, i.said, i.text])])]).filter(Boolean).join(' ');
const said = (items) => items.map((i) => (i.said ? `${i.name}: ${i.said}` : i.name || i.text));

test('a topic says what it is about, explains its terms one by one, then shows lists, tables and dates', () => {
  const { topics, terms, minutes } = Isk.lesson(CELL), of = (title) => topics.find((t) => t.title === title).blocks;
  assert.deepEqual(topics.map((t) => t.title), ['Introduction', 'How a cell divides', 'Parts', 'Kinds', 'Dates']);
  assert.deepEqual(of('Introduction'), [{ kind: 'main', text: 'The cell is the smallest unit of life. Every living thing is made of one cell or of many.' }]);
  assert.deepEqual(of('How a cell divides').map((b) => [b.kind, b.ordered, said(b.items)]), [['list', true, ['Prophase', 'Metaphase', 'Anaphase']]]);
  assert.deepEqual(of('Parts').map((b) => [b.kind, said(b.items)]), [['ideas', ['Nucleus: Holds the DNA.', 'Ribosome: Builds proteins.']]]);
  assert.deepEqual(of('Kinds')[0], { kind: 'table', head: ['', 'Cell wall', 'Chloroplasts'], rows: [['Plant cell', 'Present', 'Present'], ['Animal cell', 'Absent', 'Absent']] });
  assert.deepEqual([of('Kinds')[1].lead, said(of('Kinds')[1].items)], ['The two types of cells are:', ['Prokaryotic', 'Eukaryotic']]);
  assert.deepEqual(of('Dates')[0].items.map((i) => i.name), ['1838', '1839']);
  assert.equal(terms, 7);
  assert.equal(minutes, 1);
});

test('what the text says about a term stands with that term, once', () => {
  const lesson = Isk.lesson({ notes: '# Earth\nThe Earth has four subsystems. The atmosphere is the layer of gases around the Earth. It keeps us warm. The biosphere needs water and air every day.', cards: cards(
    ['Atmosphere', 'the layer of gases around the Earth', 'Earth'], ['Biosphere', 'all living things', 'Earth'], ['Earth', 'the third planet from the Sun', 'Earth']) }), [topic] = lesson.topics;
  assert.deepEqual(topic.blocks.map((b) => b.kind), ['main', 'ideas']);
  assert.match(topic.blocks[0].text, /^(?:The )?Earth is the third planet from the Sun\./, 'the term of the heading comes first');
  assert.deepEqual(said(topic.blocks[1].items), ['Atmosphere: The layer of gases around the Earth. It keeps us warm.', 'Biosphere: All living things. The biosphere needs water and air every day.']);
  assert.equal(wordsOf(lesson).match(/layer of gases/g).length, 1);
});

test('the items of a list are explained in the list', () => {
  const [{ blocks }] = Isk.lesson({ notes: '', cards: cards(['Passive transport', 'Diffusion; Osmosis'], ['Osmosis', 'the movement of water through a membrane'], ['Diffusion', 'the movement of particles to where there are fewer']) }).topics;
  assert.deepEqual(blocks.map((b) => [b.kind, b.lead, said(b.items)]), [['list', 'Passive transport includes:', ['Diffusion: The movement of particles to where there are fewer.', 'Osmosis: The movement of water through a membrane.']]]);
});

test('a list inside a sentence is laid out as a list', () => {
  const [{ blocks }] = Isk.lesson({ cards: [], notes: '# Our planet\nEarth is the only planet with life. There are three reasons for this: (1) it has liquid water; (2) it has air; and (3) it has the right distance from the Sun.' }).topics;
  assert.deepEqual(blocks.map((b) => [b.kind, b.lead || b.text, ...(b.items || []).map((i) => i.text)]), [['main', 'Earth is the only planet with life.'], ['points', 'There are three reasons for this:', 'It has liquid water', 'It has air', 'It has the right distance from the Sun']]);
});

test('a long text is not lengthy: a few points stand open, the rest waits', () => {
  const words = 'river mountain forest island village market garden bridge harbor valley desert meadow'.split(' ');
  const notes = `# Places\n${words.map((w, i) => `The ${w} number ${i} is known for its long and colorful history among travelers.`).join('\n')}`;
  const [topic] = Isk.lesson({ cards: [], notes }).topics, last = topic.blocks[topic.blocks.length - 1], open = topic.blocks.filter((b) => b.kind !== 'more');
  assert.equal(last.kind, 'more');
  assert.ok(open.length, 'something stands open');
  assert.ok(open.flatMap((b) => [b.text || '', ...(b.items || []).map((i) => i.text)]).join(' ').split(' ').length < 110);
  for (const w of words) assert.ok(wordsOf({ topics: [topic] }).includes(w), `${w} is still there`);
  // A topic that is one long list begins with it, and is not only something to open.
  const [list] = Isk.lesson({ cards: [], notes: `# Tools\n${words.map((w) => `- ${w} tool`).join('\n')}` }).topics;
  assert.deepEqual(list.blocks.map((b) => b.kind), ['points', 'more']);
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
  for (const reviewer of some) assert.equal(Isk.topicsIn(reviewer), Isk.lesson(reviewer).topics.length, reviewer.title || reviewer.notes);
});

test('a reviewer without cards or without notes is still a lesson', () => {
  assert.deepEqual(Isk.lesson({ cards: [], notes: '' }).topics, []);
  const notes = Isk.lesson({ cards: [], notes: '# Plan\n- Read chapter 3\n- Bring index cards' });
  assert.deepEqual(notes.topics.map((t) => [t.title, t.blocks[0].kind, t.blocks[0].items.length]), [['Plan', 'points', 2]]);
  const [{ blocks }] = Isk.lesson({ cards: cards(['Osmosis', 'the movement of water through a membrane']), notes: '' }).topics;
  assert.deepEqual(blocks.map((b) => [b.kind, said(b.items)]), [['ideas', ['Osmosis: The movement of water through a membrane.']]]);
  // Half a card is no card: the student is still typing.
  assert.equal(Isk.lesson({ cards: cards(['Osmosis', '']), notes: '' }).topics.length, 0);
});

test('a change in a reviewer changes its summary', () => {
  const reviewer = { cards: cards(['Nucleus', 'holds the DNA']), notes: '' };
  assert.match(wordsOf(Isk.lesson(reviewer)), /Holds the DNA/);
  reviewer.cards[0].meaning = 'controls the cell';
  assert.match(wordsOf(Isk.lesson(reviewer)), /Controls the cell/);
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
