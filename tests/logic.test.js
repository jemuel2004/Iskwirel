// Run with:  node --test
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/logic.js');
const Isk = globalThis.Isk;

// A fixed Friday, 10:20 in the morning.
const NOW = new Date(2026, 11, 25, 10, 20);

/** A repeatable random number source, so failures can be reproduced. */
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test('schedule lines: common ways students write them', () => {
  const cases = [
    ['Math MWF 8-9:30am Rm 204', 'Math', [1, 3, 5], '08:00', '09:30', 'Rm 204'],
    ['Physics TTh 1:00-2:30 PM Room 12', 'Physics', [2, 4], '13:00', '14:30', 'Room 12'],
    ['English TTH 10:30 AM - 12:00 NN', 'English', [2, 4], '10:30', '12:00', ''],
    ['PE 2 Sat 7-9am Gym', 'PE 2', [6], '07:00', '09:00', 'Gym'],
    ['STS MW 1-2:30', 'STS', [1, 3], '13:00', '14:30', ''],
    ['MWF 7:30-8:30 Filipino Rm 3', 'Filipino', [1, 3, 5], '07:30', '08:30', 'Rm 3'],
    ['8:00-9:00 Mon/Wed/Fri Chemistry', 'Chemistry', [1, 3, 5], '08:00', '09:00', ''],
    ['History Mon-Fri 11-12', 'History', [1, 2, 3, 4, 5], '11:00', '12:00', ''],
    ['NSTP 1-2 Sun 8am-11am', 'NSTP 1-2', [0], '08:00', '11:00', ''],
    ['Lab TTh 11-1pm', 'Lab', [2, 4], '11:00', '13:00', ''],
    ['Thesis Monday and Thursday 13:00-14:30 AVR', 'Thesis', [1, 4], '13:00', '14:30', 'AVR'],
    ['MATH101\tAlgebra\tMTH\t0730-0900\tRm 5', 'MATH101 Algebra', [1, 4], '07:30', '09:00', 'Rm 5'],
    ['Filipino Lunes 9-10', 'Filipino', [1], '09:00', '10:00', ''],
    ['Pagbasa Miy at Biy 9-10', 'Pagbasa', [3, 5], '09:00', '10:00', ''],
    ['Homeroom daily 7-7:30am', 'Homeroom', [1, 2, 3, 4, 5], '07:00', '07:30', ''],
    ['Daily Living Skills MWF 8-9am', 'Daily Living Skills', [1, 3, 5], '08:00', '09:00', ''],
    ['Chapel Mondays 7-8', 'Chapel', [1], '07:00', '08:00', ''],
    ['Algebra Mon to Thu 8-9', 'Algebra', [1, 2, 3, 4], '08:00', '09:00', ''],
    ['Algebra M - F 8-9', 'Algebra', [1, 2, 3, 4, 5], '08:00', '09:00', ''],
    ['Physics T-Th 1-2:30', 'Physics', [2, 4], '13:00', '14:30', ''],
    ['Arts M-W-F 9-10', 'Arts', [1, 3, 5], '09:00', '10:00', ''],
    ['Chemistry MoWe 1-2pm', 'Chemistry', [1, 3], '13:00', '14:00', ''],
  ];
  for (const [line, subject, days, start, end, room] of cases) {
    assert.deepEqual(Isk.parseClassLine(line), { subject, days, start, end, room }, line);
  }
});

test('schedule lines that cannot be read say why', () => {
  assert.equal(Isk.parseClassLine('Math MWF').problem, 'no time found');
  assert.equal(Isk.parseClassLine('Math 8-9am').problem, 'no day found');
  assert.equal(Isk.parseClassLine('MWF 8-9am Rm 2').problem, 'no subject name');
  const { found, problems } = Isk.parseSchedule('Subject  Day  Time  Room\nMath MWF 8-9\n\nhello');
  assert.equal(found.length, 1);
  assert.equal(problems.length, 1);
});

test('quick to-dos: days, times, kinds and subjects', () => {
  const subjects = [{ id: 'm', name: 'Math' }, { id: 'b', name: 'General Biology' }];
  const read = (text) => Isk.parseTodo(text, NOW, subjects);
  assert.deepEqual(read('Math quiz mon 3pm'), { title: 'Math quiz', due: '2026-12-28', time: '15:00', kind: 'quiz', subjectId: 'm' });
  assert.deepEqual(read('submit lab report bukas'), { title: 'Submit lab report', due: '2026-12-26', time: null, kind: 'project', subjectId: null });
  assert.equal(read('Biology homework due Jan 4').due, '2027-01-04');
  assert.equal(read('Biology homework due Jan 4').subjectId, 'b');
  assert.equal(read('Biology homework due Jan 4').title, 'Biology homework');
  assert.equal(read('Essay fri').due, '2027-01-01', 'on a Friday, "fri" means next Friday');
  assert.equal(read('Essay next wed').due, '2026-12-30');
  assert.equal(read('Essay next sun').due, '2027-01-03', '"next" skips the one in this same week');
  assert.equal(read('Project 1/15').due, '2027-01-15');
  assert.equal(read('Exam sa Lunes').title, 'Exam');
  assert.equal(read('Exam sa Lunes').due, '2026-12-28');
  assert.equal(read('Reading in 3 days').due, '2026-12-28');
  assert.equal(read('Call groupmates 7pm').due, '2026-12-25');
  assert.equal(read('Buy pad paper').due, null);
  assert.equal(read('Meet Tom').due, null, 'a name is not "tomorrow"');
  for (const text of ['Review notes daily', 'Practice Fridays', 'Clean room weekends']) assert.deepEqual([read(text).title, read(text).due], [text, null], 'said for every week, so not a date');
  assert.equal(read('Feb 30 thing').due, null, 'impossible dates are left alone');
  assert.equal(read('today').title, 'today');
});

test('notes: pairs, lists, questions, wrapped lines and leftovers', () => {
  const { title, cards, notes } = Isk.parseNotes([
    'Cell Biology', '',
    'Nucleus - holds the DNA', '• Ribosome: builds proteins', '3. Vacuole = stores water, food',
    'and waste', 'Cell wall\tgives plant cells their shape',
    'Osmosis is the movement of water through a membrane.', '',
    'Stages of mitosis:', '- Prophase', '- Metaphase', '- Anaphase', '- Telophase', '',
    'Q: What makes food in plants?', 'A: Chloroplast', '',
    'There are many kinds of cells.', 'Note: bring a calculator',
  ].join('\n'));
  assert.equal(title, 'Cell Biology');
  assert.deepEqual(cards, [
    { term: 'Nucleus', meaning: 'holds the DNA' },
    { term: 'Ribosome', meaning: 'builds proteins' },
    { term: 'Vacuole', meaning: 'stores water, food and waste' },
    { term: 'Cell wall', meaning: 'gives plant cells their shape' },
    { term: 'Osmosis', meaning: 'the movement of water through a membrane' },
    { term: 'Stages of mitosis', meaning: 'Prophase; Metaphase; Anaphase; Telophase' },
    { term: 'Chloroplast', meaning: 'What makes food in plants?' },
  ]);
  assert.equal(notes, 'There are many kinds of cells.\nNote: bring a calculator');
});

test('quizzes written in an earlier version: only finished questions are asked', () => {
  const written = [
    { type: 'choice', prompt: 'Closest planet to the Sun?', options: ['Venus', '', 'Mercury', 'Mars'], correct: 2 },
    { type: 'choice', prompt: 'Only one choice', options: ['a', ''], correct: 0 },
    { type: 'truefalse', prompt: 'Ice floats on water.', correct: true },
    { type: 'identify', prompt: 'No answer yet', answer: ' ' },
    { type: 'list', prompt: 'States of matter', answers: ['Solid', '', 'Liquid'] },
    { type: 'truefalse', prompt: '', correct: true },
  ];
  const asked = Isk.playable(written, seeded(3));
  assert.deepEqual(asked.map((q) => q.prompt), ['Closest planet to the Sun?', 'Ice floats on water.', 'States of matter']);
  assert.equal(asked[0].answer, 'Mercury');
  assert.deepEqual([...asked[0].options].sort(), ['Mars', 'Mercury', 'Venus']);
});

test('shared text can be pasted back without losing anything', () => {
  const reviewer = {
    title: 'History', notes: 'Bring index cards\n- chapter 3',
    cards: [{ term: 'Rizal', meaning: 'wrote Noli Me Tangere' }, { term: 'Act 1 - Scene 2', meaning: 'the turning point' },
      { term: 'Island groups', meaning: 'Luzon; Visayas; Mindanao' }, { term: '', meaning: 'unfinished' }],
  };
  const back = Isk.parseNotes(Isk.reviewerText(reviewer));
  assert.equal(back.title, 'History');
  assert.equal(back.notes, reviewer.notes);
  assert.deepEqual(back.cards, reviewer.cards.slice(0, 3));
});

test('answers: forgiving about typing, strict about meaning', () => {
  const check = (given, answer, others) => Isk.checkText(given, answer, others);
  assert.equal(check('  the MITOCHONDRIA. ', 'Mitochondria'), 'right');
  assert.equal(check('Jose Rizal', 'José Rizal'), 'right');
  assert.equal(check('mitochondira', 'Mitochondria'), 'close', 'swapped letters');
  assert.equal(check('photosynthsis', 'Photosynthesis'), 'close', 'missing letter');
  assert.equal(check('exothermic', 'Endothermic'), 'wrong');
  assert.equal(check('effect', 'Affect'), 'wrong');
  assert.equal(check('mitosis', 'Meiosis'), 'wrong');
  assert.equal(check('ribosomes', 'Ribosome', ['Ribosomes']), 'wrong', 'another term in the reviewer');
  assert.equal(check('1899', '1898'), 'wrong');
  assert.equal(check('5', '-5'), 'wrong');
  assert.equal(check('314', '3.14'), 'wrong');
  assert.equal(check('1000', '1,000'), 'right');
  assert.equal(check('june 12 1898', 'June 12, 1898'), 'right');
  assert.equal(check('water', 'H2O / water'), 'right');
  assert.equal(check('DNA', 'Deoxyribonucleic acid (DNA)'), 'right');
  assert.equal(check('+', '+'), 'right');
  assert.equal(check('-', '+'), 'wrong');
  assert.equal(check('', 'Anything'), 'wrong');
});

test('answers: a short form counts when it can only mean this one', () => {
  const check = (given, answer, others = [], about = {}) => Isk.checkText(given, answer, others, about), person = { person: true };
  assert.equal(check('Rizal', 'Jose Rizal', ['Andres Bonifacio'], person), 'full');
  assert.equal(check('rizal', 'Jose Rizal', ['Paciano Rizal'], person), 'wrong', 'which of the two?');
  assert.equal(check('Jose', 'Jose Rizal', ['Andres Bonifacio'], person), 'wrong');
  assert.equal(check('Dr. Jose Rizal', 'Jose Rizal', [], person), 'right');
  assert.equal(check('RAM', 'Random Access Memory'), 'full');
  assert.equal(check('CPU', 'Central Processing Unit', ['Arithmetic Logic Unit']), 'full');
  assert.equal(check('7 July 1892', 'July 7, 1892'), 'right');
  assert.equal(check('Dec 30, 1896', 'December 30, 1896'), 'right');
  assert.equal(check('1892', 'July 7, 1892'), 'wrong', 'the day was asked for');
  assert.equal(check('safety', 'Safety needs', ['Physiological needs'], { prompt: 'Give the five needs.' }), 'full');
  assert.equal(check('membrane', 'Cell membrane', ['Nuclear membrane'], { prompt: 'Which part of the cell lets water in?' }), 'wrong');
  assert.equal(check('living things', 'Non-living things'), 'wrong');
  assert.equal(check('100', '100 \u00b0C', [], { value: true }), 'full');
  assert.equal(check('10', '100 \u00b0C', [], { value: true }), 'wrong');
});

test('answers: words taken over from the question are no mistake, two answers in one are', () => {
  const about = { prompt: 'What do you call the process by which the cells of a plant make their food?' };
  assert.equal(Isk.checkText('photosynthesis process', 'Photosynthesis', ['Respiration'], about), 'right');
  assert.equal(Isk.checkText('nucleus of the cell', 'Nucleus', ['Cell'], { prompt: 'Which part controls the cell?' }), 'right');
  assert.equal(Isk.checkText('photosynthesis process', 'Photosynthesis'), 'wrong');
  assert.equal(Isk.checkText('acid or base', 'Acid', ['Base'], { prompt: 'What reacts with a base?' }), 'wrong');
  assert.equal(Isk.checkText('process', 'Photosynthesis', [], about), 'wrong');
});

test('enumeration gives part marks and ignores repeats', () => {
  const q = { type: 'list', answers: ['Luzon', 'Visayas', 'Mindanao'] };
  assert.deepEqual(Isk.grade(q, ['mindanao', 'luzon', 'visayas']).got, 3);
  const partial = Isk.grade(q, ['luzon', 'luzon', 'cebu']);
  assert.equal(partial.got, 1);
  assert.equal(partial.right, false);
  assert.deepEqual(partial.marks, [true, false, false]);
  assert.deepEqual(partial.missing, ['Visayas', 'Mindanao']);
  const devices = Isk.grade({ type: 'list', prompt: 'List the two kinds of devices.', answers: ['Input devices', 'Output devices'] }, ['output', 'input']);
  assert.equal(devices.got, 2, 'the word that all of them share can be left out');
  const priests = Isk.grade({ type: 'list', prompt: 'Name the three martyrs.', answers: ['Mariano Gomez', 'Jose Burgos', 'Jacinto Zamora'] }, ['Burgos', 'Gomez', 'zamora']);
  assert.equal(priests.got, 3);
});

test('timetable: status, clashes and overlapping columns', () => {
  const cls = (id, days, start, end) => ({ id, days, start, end });
  const a = cls('a', [5], '08:00', '09:30'), b = cls('b', [5], '10:00', '11:00'), c = cls('c', [5], '10:30', '12:00'), d = cls('d', [1], '10:30', '12:00');
  const today = Isk.classesOn([c, b, d, a], 5);
  assert.deepEqual(today.map((x) => x.id), ['a', 'b', 'c']);
  const status = Isk.dayStatus(today, 10 * 60 + 20);
  assert.equal(status.current.id, 'b');
  assert.equal(status.next.id, 'c');
  assert.equal(status.left, 2);
  assert.deepEqual(Isk.clashes(b, [a, b, c, d]).map((x) => x.id), ['c']);
  assert.deepEqual(Isk.clashes(cls('z', [5], '09:30', '10:00'), [a, b]), [], 'back-to-back is fine');
  assert.deepEqual(Isk.lanes(today).map((l) => [l.cls.id, l.lane, l.lanes]), [['a', 0, 1], ['b', 0, 2], ['c', 1, 2]]);
  assert.equal(Isk.nextClassAfterToday([d, a], NOW).cls.id, 'd');
});

test('small screens: days with the same classes share a column', () => {
  let n = 0;
  const cls = (subjectId, days, start, end, room = '') => ({ id: `c${n++}`, subjectId, days, start, end, room, teacher: '' });
  /** "MTH: a b c(Thu)": the columns, their classes, and the days of those that are not on all of them. */
  const seen = (classes) => Isk.weekColumns(classes).map((c) => `${Isk.dayCode(c.days)}: ${c.boxes.map((b) => b.cls.subjectId + (b.days.length < c.days.length ? `(${Isk.dayList(b.days)})` : '')).join(' ')}`);

  const mine = [cls('animation', [1, 4], '07:00', '08:30'), cls('security', [1, 4], '08:30', '10:00'), cls('capstone', [2, 5], '08:30', '10:00'), cls('systems', [2, 5], '10:00', '11:30'), cls('integration', [3], '13:00', '16:00')];
  assert.deepEqual(seen(mine), ['MTH: animation security', 'TF: capstone systems', 'WED: integration']);
  assert.deepEqual(seen([...mine].reverse()), seen(mine), 'the order of the list does not matter');
  assert.deepEqual(seen([...mine, cls('nstp', [6], '08:00', '11:00'), cls('mass', [0], '08:00', '09:00')]), [...seen(mine), 'SAT: nstp', 'SUN: mass']);
  assert.deepEqual(seen([cls('lab', [4], '13:00', '16:00'), ...mine]), ['MTH: animation security lab(Thu)', ...seen(mine).slice(1)], 'a class on one day more is marked');
  assert.deepEqual(seen([cls('math', [1, 3, 5], '08:00', '09:00'), cls('art', [1, 5], '09:00', '10:00'), cls('pe', [2, 4], '08:00', '09:00')]), ['MWF: math art(Mon, Fri)', 'TTH: pe']);
  assert.deepEqual(seen([cls('a', [1], '08:00', '09:00'), cls('b', [2], '10:00', '11:00'), cls('c', [3], '13:00', '14:00')]), ['MON: a', 'TUE: b', 'WED: c'], 'days that share nothing stay apart');
  assert.deepEqual(seen([cls('a', [1, 2, 3, 4, 5], '08:00', '09:00'), cls('b', [1, 2, 3, 4, 5], '09:00', '10:00'), cls('c', [1, 2, 3, 4], '10:00', '11:00'), cls('d', [5], '10:00', '11:00')]), ['MON–THU: a b c', 'FRI: a b d'], 'nothing new side by side');
  assert.deepEqual(seen([cls('a', [1], '08:00', '09:00', 'Rm 1'), cls('a', [4], '08:00', '09:00', 'RM 1')]), ['MTH: a'], 'entered day by day');
  assert.deepEqual(seen([cls('a', [1], '08:00', '09:00', 'Rm 1'), cls('a', [4], '08:00', '09:00', 'Rm 2')]), ['MON: a', 'THU: a'], 'another room is another place to go to');
  assert.deepEqual(seen([cls('a', [1, 2, 3, 4, 5, 6, 0], '08:00', '09:00')]), ['MON–SUN: a']);
  assert.deepEqual(seen([cls('a', [2, 4, 6], '08:00', '09:00'), cls('b', [2, 4, 6], '08:30', '09:30')]), ['TTHS: a b'], 'classes at the same time stay side by side');
  assert.deepEqual(Isk.joinClasses([cls('a', [1], '08:00', '09:00', 'Rm 1'), { ...cls('a', [4], '08:00', '09:00', 'rm 1'), check: true }, cls('a', [4], '09:00', '10:00')]).map((c) => [c.days, c.start, Boolean(c.check)]), [[[1, 4], '08:00', true], [[4], '09:00', false]]);

  // Every day of every class is somewhere, once, whatever the week looks like.
  const random = seeded(11), pick = (k) => Math.floor(random() * k);
  for (let round = 0; round < 300; round++) {
    const classes = Array.from({ length: 1 + pick(12) }, () => { const start = 420 + pick(20) * 30; return cls(`s${pick(6)}`, Isk.WEEK.filter(() => random() < 0.35).concat(pick(7)).filter((d, i, all) => all.indexOf(d) === i), Isk.clock(start), Isk.clock(start + 60 + pick(3) * 30)); });
    const columns = Isk.weekColumns(classes), want = new Set(classes.flatMap((c) => c.days.map((d) => `${d} ${c.subjectId} ${c.start} ${c.end}`)));
    assert.deepEqual(new Set(columns.flatMap((c) => c.boxes.flatMap((b) => b.days.map((d) => `${d} ${b.cls.subjectId} ${b.cls.start} ${b.cls.end}`)))), want);
    const days = columns.flatMap((c) => c.days);
    assert.equal(new Set(days).size, days.length);
    assert.ok(columns.every((c, i) => !i || Isk.WEEK.indexOf(columns[i - 1].days[0]) < Isk.WEEK.indexOf(c.days[0])), 'in the order of the week');
  }
});

test('the calendar: short times, days, and hours that fit the classes', () => {
  const short = (a, b) => Isk.shortRange(a, b).replace(/\u00a0/g, ' ');
  assert.equal(short('08:30', '10:00'), '8:30–10 AM');
  assert.equal(short('07:00', '08:30'), '7–8:30 AM');
  assert.equal(short('11:00', '12:30'), '11–12:30 PM');
  assert.equal(short('13:00', '18:00'), '1–6 PM');
  assert.equal(short('08:00', '17:00'), '8 AM–5 PM', 'over a whole day the AM is needed');
  assert.equal(Isk.dayList([4, 1]), 'Mon, Thu');
  assert.equal(Isk.dayList([0, 6]), 'Sat, Sun', 'the week starts on Monday');
  assert.equal(Isk.dayList([5, 4, 3, 2, 1]), 'Mon to Fri');
  const cls = (id, days, start, end) => ({ id, days, start, end });
  const a = cls('a', [2, 5], '08:30', '10:00'), b = cls('b', [1, 4], '14:30', '16:00'), c = cls('c', [4, 1], '07:00', '08:30'), d = cls('d', [0], '06:00', '07:00');
  assert.deepEqual(Isk.inWeekOrder([a, b, d, c]).map((x) => x.id), ['c', 'b', 'a', 'd']);
  assert.deepEqual(Isk.weekSpan([a, b, c]), { from: 7, to: 16, hour: 66 });
  assert.deepEqual(Isk.weekSpan([cls('e', [1], '09:00', '10:00')]), { from: 9, to: 17, hour: 66 }, 'never less than eight hours');
  const { hour } = Isk.weekSpan([a, cls('f', [1], '10:00', '10:40')]);
  assert.ok(hour * 40 / 60 >= 52, 'a class of 40 minutes still has room for its name and time');
  assert.deepEqual(Isk.weekSpan([]), { from: 8, to: 16, hour: 66 });
});

test('dates and labels', () => {
  assert.equal(Isk.ymd(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  assert.equal(Isk.dayLabel('2026-12-25', NOW), 'Today');
  assert.equal(Isk.dayLabel('2026-12-28', NOW), 'Monday');
  assert.equal(Isk.dayLabel('2027-01-04', NOW), 'Mon, Jan 4');
  assert.equal(Isk.timeRange('08:00', '09:30'), '8:00 – 9:30 AM');
  assert.equal(Isk.timeRange('11:00', '13:00'), '11:00 AM – 1:00 PM');
  assert.equal(Isk.time('00:05'), '12:05 AM');
  assert.equal(Isk.ymd(Isk.weekStart(new Date(2026, 11, 27))), '2026-12-21', 'Sunday belongs to the week that began on Monday');
  assert.equal(Isk.studyStreak({ '2026-12-24': 1, '2026-12-23': 2, '2026-12-21': 1 }, NOW), 2);
  assert.equal(Isk.studyStreak({}, NOW), 0);
});
