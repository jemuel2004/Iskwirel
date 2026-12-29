/* The parts that turn uploads into a schedule or a reviewer, tested on small
 * made-up pictures and files. Reading the letters themselves needs a browser.
 * Run with:  node --test
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { gunzipSync } = require('node:zlib');
for (const part of ['logic', 'language', 'explain', 'reading/subjects', 'reading/picture', 'reading/words', 'reading/sense', 'reading/timetable', 'reading/office', 'reading/pages', 'reading/scan', 'reading/drawn', 'reading/reviewer']) require(`../js/${part}.js`);
const Isk = globalThis.Isk;

/* ------------------------------------------------------------------ */
/* Schedules                                                           */
/* ------------------------------------------------------------------ */

/** A picture as js/reading/words.js hands it over: [text, x, y, number of its cell, height of its letters]. */
function picture(texts, cells = []) {
  return {
    w: 1200, h: 900, scale: 1, tall: 14, cells,
    bits: texts.map(([text, x, y, cell = 0, tall = 14]) => {
      const wide = tall * 9 / 14;
      return {
        text, others: [], sure: 95, cell, x0: x, y0: y, x1: x + text.length * wide, y1: y + tall,
        words: [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: x + m.index * wide, x1: x + (m.index + m[0].length) * wide })),
      };
    }),
  };
}
const plain = (classes) => classes.map((c) => `${c.subject}${c.code ? ` (${c.code})` : ''} ${c.days.join('')} ${c.start}-${c.end}${c.room ? ` ${c.room}` : ''}`).sort();

test('a schedule in a week grid', () => {
  const x = [20, 200, 360, 520, 680, 840], y = [20, 60, 120, 180, 240], cells = [];
  y.forEach((top, r) => x.forEach((left, c) => cells.push({ id: r * 6 + c + 1, x0: left - 10, y0: top - 10, x1: (x[c + 1] || 1000) - 12, y1: (y[r + 1] || 300) - 12, size: 6000 })));
  const at = (r, c, ...lines) => lines.map((text, i) => [text, x[c], y[r] + i * 18, r * 6 + c + 1]);
  const page = picture([
    ...at(0, 0, 'TIME'), ...at(0, 1, 'MONDAY'), ...at(0, 2, 'TUESDAY'), ...at(0, 3, 'WEDNESDAY'), ...at(0, 4, 'THURSDAY'), ...at(0, 5, 'FRIDAY'),
    ...at(1, 0, '7:30 - 8:30'), ...at(1, 1, 'Math 101', 'Rm 204'), ...at(1, 3, 'Math 101', 'Rm 204'), ...at(1, 5, 'Math 101', 'Rm 204'),
    ...at(2, 0, '8:30 - 9:30'), ...at(2, 2, 'Filipino', 'Rm 110'), ...at(2, 4, 'Filipino', 'Rm 110'),
    ...at(3, 0, '9:30 - 10:00'), ...at(3, 1, 'RECESS'),
    ...at(4, 0, '10:00 - 11:30'), ...at(4, 2, 'English 9'), ...at(4, 5, 'Science'),
  ], cells);
  const { classes } = Isk.readTimetable(page);
  assert.deepEqual(plain(classes), ['English 9 2 10:00-11:30', 'Filipino 24 08:30-09:30 Rm 110', 'Math 101 135 07:30-08:30 Rm 204', 'Science 5 10:00-11:30']);
});

test('a registration form with codes and titles', () => {
  const rows = [['CODE', 'DESCRIPTION', 'UNITS', 'DAY', 'TIME', 'ROOM'], ['GEC 101', 'Understanding the Self', '3', 'MW', '9:00AM-10:30AM', 'A-301'], ['IT 211', 'Data Structures', '3', 'TTh', '1:00PM-2:30PM', 'Lab 2'], ['PE 3', 'Dance', '2', 'F', '7:00AM-9:00AM', 'GYM']];
  const x = [20, 140, 420, 500, 580, 780], { classes } = Isk.readTimetable(picture(rows.flatMap((r, i) => r.map((text, c) => [text, x[c], 40 + i * 34]))));
  assert.deepEqual(plain(classes), ['Dance (PE 3) 5 07:00-09:00 GYM', 'Data Structures (IT 211) 24 13:00-14:30 Lab 2', 'Understanding the Self (GEC 101) 13 09:00-10:30 A-301']);
});

/** Rows of a table without lines: the left edge of each column, then the rows. */
const table = (x, rows) => picture(rows.flatMap((row, i) => row.map((text, c) => [text, x[c], 40 + i * 34]).filter(([text]) => text)));

/** A week with the hours down the side: [label, hour], and blocks at [day, from, to, ...lines]. `inset`: how far blocks stay off the hour lines. */
function week(hours, blocks, { inset = 0, days = ['MON', 'TUE', 'WED', 'THU', 'FRI'] } = {}) {
  const left = 120, wide = 1000 / days.length, y = (hour) => 100 + (hour - hours[0][1]) * 60, cells = [], texts = days.map((d, i) => [d, left + wide * (i + 0.5) - d.length * 4.5, 60]);
  for (const [label, hour] of hours) texts.push([label, 20, y(hour) - 7]);
  blocks.forEach(([day, from, to, ...lines], i) => {
    const x0 = left + wide * day + 6, x1 = x0 + wide - 12, y0 = y(from) + inset, y1 = y(to) - inset;
    cells.push({ id: i + 1, x0, y0, x1, y1, size: (x1 - x0) * (y1 - y0), closed: true });
    lines.forEach((text, k) => texts.push([text, (x0 + x1 - text.length * 9) / 2, (y0 + y1) / 2 - lines.length * 9 + k * 18, i + 1]));
  });
  return picture(texts, cells);
}
const HOURS = [['7:00', 7], ['8:00', 8], ['9:00', 9], ['10:00', 10], ['11:00', 11], ['12:00', 12], ['1:00', 13], ['2:00', 14], ['3:00', 15]];

test('blocks between hour lines take their time from where they are', () => {
  const read = (...of) => plain(Isk.readTimetable(week(...of)).classes);
  const blocks = [[0, 7, 8.5, 'Biology', 'Rm 201'], [2, 7, 8.5, 'Biology', 'Rm 201'], [1, 13, 15, 'Statistics'], [4, 9, 10, 'Filipino']], right = ['Biology 13 07:00-08:30 Rm 201', 'Filipino 5 09:00-10:00', 'Statistics 2 13:00-15:00'];
  assert.deepEqual(read(HOURS, blocks), right);
  // One hour was misread: the others say what it is.
  assert.deepEqual(read(HOURS.map(([label, hour]) => [hour === 13 ? '7:00' : label, hour]), blocks), right);
  // Many apps leave a gap around their blocks.
  assert.deepEqual(read(HOURS, [[0, 7, 8, 'Biology'], [2, 7, 8, 'Biology'], [1, 13, 14, 'Statistics'], [4, 9, 10, 'Filipino'], [3, 10, 11, 'English']], { inset: 9 }), ['Biology 13 07:00-08:00', 'English 4 10:00-11:00', 'Filipino 5 09:00-10:00', 'Statistics 2 13:00-14:00']);
  // Hours that are printed a little off: the times in the blocks put it right.
  assert.deepEqual(read(HOURS, [[0, 7.2, 8.7, 'Biology', '7:00-8:30'], [2, 7.2, 8.7, 'Biology', '7:00-8:30'], [1, 13.2, 14.7, 'Statistics', '1:00-2:30'], [3, 10.2, 11.2, 'English']]), ['Biology 13 07:00-08:30', 'English 4 10:00-11:00', 'Statistics 2 13:00-14:30']);
  // Columns for groups of days.
  assert.deepEqual(read(HOURS, [[0, 7, 8, 'Biology', 'S101'], [1, 8, 9.5, 'Calculus', 'S203']], { days: ['MWF', 'TTH'] }), ['Biology 135 07:00-08:00 S101', 'Calculus 24 08:00-09:30 S203']);
});

test('the name, the room and the teacher in a block', () => {
  const heads = [['MON', 200, 40], ['TUE', 440, 40], ['WED', 680, 40]], box = (id, x0, y0, x1, y1) => ({ id, x0, y0, x1, y1, size: (x1 - x0) * (y1 - y0), closed: true });
  // The biggest print is the name, wherever it stands.
  const blocks = [['Math', 'R12', 'Cruz'], ['Science', 'Lab1', 'Reyes'], ['English', 'R14', 'Santos']];
  const { classes } = Isk.readTimetable(picture([...heads, ['7:30-8:20', 20, 90], ['8:20-9:10', 20, 150], ['9:10-10:00', 20, 210],
    ...blocks.flatMap(([name, room, who], i) => [[room, 170 + i * 240, 74 + i * 60, i + 1, 9], [name, 190 + i * 240, 90 + i * 60, i + 1, 20], [who, 260 + i * 240, 114 + i * 60, i + 1, 9]])], blocks.map((b, i) => box(i + 1, 160 + i * 240, 70 + i * 60, 340 + i * 240, 125 + i * 60))));
  assert.deepEqual(plain(classes), ['English 3 09:10-10:00 R14', 'Math 1 07:30-08:20 R12', 'Science 2 08:20-09:10 Lab 1']);
  assert.deepEqual(classes.map((c) => c.teacher).sort(), ['Cruz', 'Reyes', 'Santos']);
  // The letters of "IT" touch and look like an m. The round end of a block was read as "1 I".
  const small = (name, more = []) => plain(Isk.readTimetable(picture([...heads, ['8:00-9:00', 20, 90], ['9:00-10:00', 20, 150], [name, 190, 90, 1], ['Rm 305', 190, 108, 1], ['Research', 440, 150, 2], ...more], [box(1, 160, 70, 340, 125), box(2, 400, 130, 580, 185)])).classes);
  for (const name of ['Im 211', 'im 211', 'm 211', 'lT 211']) assert.deepEqual(small(name), ['IT 211 1 08:00-09:00 Rm 305', 'Research 2 09:00-10:00'], name);
  assert.deepEqual(small('MATH 21', [['1 I', 408, 150, 2]]), ['MATH 21 1 08:00-09:00 Rm 305', 'Research 2 09:00-10:00']);
  // An hour line runs through a card: its name is above the line, the rest below it.
  const cards = [['Web Development', 140, 96, 1], ['8:30 - 10:00', 140, 124, 2], ['Lab 3', 140, 138, 2], ['Accounting', 380, 96, 3], ['9:00 - 10:00', 380, 124, 3], ['Statistics', 620, 180, 4], ['10:00 - 11:00', 620, 200, 4]];
  assert.deepEqual(plain(Isk.readTimetable(picture([...heads, ['8:00', 20, 60], ['9:00', 20, 113], ['10:00', 20, 166], ['11:00', 20, 219], ...cards], [box(1, 130, 90, 300, 119), box(2, 130, 121, 300, 150), box(3, 370, 90, 540, 160), box(4, 610, 170, 780, 226)])).classes),
    ['Accounting 2 09:00-10:00', 'Statistics 3 10:00-11:00', 'Web Development 1 08:30-10:00 Lab 3']);
});

test('the ways schools write days and times in tables', () => {
  const read = (...of) => plain(Isk.readTimetable(table(...of)).classes);
  assert.deepEqual(read([20, 140, 420, 740], [['CODE', 'TITLE', 'SCHEDULE', 'ROOM'], ['BIO 1', 'General Biology', 'MWF 9:00-10:00AM', 'S101'], ['CHEM 2', 'Organic Chemistry', 'F 1-4', 'LAB 3'], ['PE 2', 'Rhythmic Activities', 'Sat 0800H - 1000H', 'GYM']]),
    ['General Biology (BIO 1) 135 09:00-10:00 S101', 'Organic Chemistry (CHEM 2) 5 13:00-16:00 Lab 3', 'Rhythmic Activities (PE 2) 6 08:00-10:00 GYM']);
  // 1 is Monday when the whole column has numbers. A single 5 between letters is an S that was misread.
  assert.deepEqual(read([20, 300, 420, 640], [['SUBJECT', 'DAYS', 'TIME', 'ROOM'], ['Panitikan', '1,3', '8:00-9:30 AM', 'R12'], ['Retorika', '2,4', '1:00-2:30 PM', 'R14'], ['Dulaang Filipino', '5', '9:00-12:00', 'R12']]),
    ['Dulaang Filipino 5 09:00-12:00 R12', 'Panitikan 13 08:00-09:30 R12', 'Retorika 24 13:00-14:30 R14']);
  assert.deepEqual(read([20, 300, 420, 640], [['SUBJECT', 'DAYS', 'TIME', 'ROOM'], ['Accounting', 'MWF', '8:00-9:30 AM', 'R12'], ['Economics', 'TTH', '1:00-2:30 PM', 'R14'], ['Rhythmic Activities', '5', '8:00-10:00 AM', 'GYM']]),
    ['Accounting 135 08:00-09:30 R12', 'Economics 24 13:00-14:30 R14', 'Rhythmic Activities 6 08:00-10:00 GYM']);
  // A mark under each day.
  assert.deepEqual(read([20, 260, 460, 510, 560, 610, 660, 760], [['SUBJECT', 'TIME', 'M', 'T', 'W', 'TH', 'F', 'ROOM'], ['Mathematics', '7:30-8:30', 'X', '', 'X', '', 'X', 'R1'], ['Science', '8:30-9:30', '', 'X', '', 'X', '', 'R2'], ['English', '10:00-11:00', 'X', 'X', 'X', 'X', '', 'R3']]),
    ['English 1234 10:00-11:00 R3', 'Mathematics 135 07:30-08:30 R1', 'Science 24 08:30-09:30 R2']);
  // The lab below its lecture has no name of its own.
  assert.deepEqual(read([20, 140, 260, 340, 640], [['CLASS NO.', 'COURSE NO.', 'SECTION', 'SCHEDULE', 'ROOM'], ['5739', 'CMSC 123', 'D', 'MTh 3:00PM - 4:30PM', 'S201'], ['5741', '', 'D2', 'TF 9:00AM - 10:30AM', 'LAB 1'], ['6684', 'MATH 121', 'A', 'MTh 9:00AM - 10:30AM', 'S104']]),
    ['CMSC 123 14 15:00-16:30 S201', 'CMSC 123 25 09:00-10:30 Lab 1', 'MATH 121 14 09:00-10:30 S104']);
  // Days in words, and one that was misread. Titles stay with their names.
  const { classes } = Isk.readTimetable(table([20, 260, 420, 640, 800], [['SUBJECT', 'DAYS', 'TIME', 'ROOM', 'TEACHER'], ['Homeroom', 'Daily', '7:00-7:30 AM', 'R1', 'Mrs. Abad'], ['Mathematics', 'Mon - Thu', '8:00-9:00 AM', 'R2', 'Dra. Cruz'], ['Science', 'MoWe', '9:00-10:00 AM', 'R3', 'Mr. Sy'], ['Filipino', 'Fn', '1:00-2:00 PM', 'R5', 'Gng. Reyes']]));
  assert.deepEqual(plain(classes), ['Filipino 5 13:00-14:00 R5', 'Homeroom 12345 07:00-07:30 R1', 'Mathematics 1234 08:00-09:00 R2', 'Science 13 09:00-10:00 R3']);
  assert.deepEqual(classes.map((c) => c.teacher).sort(), ['Dra. Cruz', 'Gng. Reyes', 'Mr. Sy', 'Mrs. Abad']);
  // No heading above the days, and a part of the day as a row between.
  assert.deepEqual(read([20, 160, 440, 660], [['', 'SUBJECT', 'TIME', 'ROOM'], ['Mon', 'Mathematics', '7:30-8:30', 'R1'], ['', 'Science', '8:30-9:30', 'Lab 1'], ['', 'AFTERNOON'], ['', 'English', '1:00-2:00', 'R1'], ['Tue', 'Filipino', '7:30-8:30', 'R2'], ['', 'Computer', '8:30-9:30', 'Lab 2']]),
    ['Computer 2 08:30-09:30 Lab 2', 'English 1 13:00-14:00 R1', 'Filipino 2 07:30-08:30 R2', 'Mathematics 1 07:30-08:30 R1', 'Science 1 08:30-09:30 Lab 1']);
});

test('a few lines or a small table for every class', () => {
  const read = (...lines) => plain(Isk.readTimetable(picture(lines.map((text, i) => [text, 40, 40 + i * 24]))).classes), right = ['Business Mathematics 24 09:30-11:00 Room 120', 'Economic Development 5 13:00-16:00 Room 122', 'Fundamentals of Accounting 13 08:00-09:30 Room 118'];
  assert.deepEqual(read('Fundamentals of Accounting', 'MW 8:00 AM - 9:30 AM', 'Room 118', 'Business Mathematics', 'TTh 9:30 AM - 11:00 AM', 'Room 120', 'Economic Development', 'F 1:00 PM - 4:00 PM', 'Room 122'), right);
  assert.deepEqual(read('8:00 AM - 9:30 AM MW', 'Fundamentals of Accounting', 'Room 118', '9:30 AM - 11:00 AM TTh', 'Business Mathematics', 'Room 120', '1:00 PM - 4:00 PM F', 'Economic Development', 'Room 122'), right);
  const x = [40, 180, 300, 580, 800], part = (top, name, ...row) => [[name, 40, top], ...['Class Nbr', 'Section', 'Days & Times', 'Room', 'Instructor'].map((t, i) => [t, x[i], top + 30]), ...row.map((t, i) => [t, x[i], top + 60])];
  const { classes } = Isk.readTimetable(picture([...part(40, 'BIOL 101 - General Biology', '10234', '001', 'MoWe 9:00AM - 10:15AM', 'Science Hall 120', 'Ana Cruz'), ...part(160, 'HIST 150 - World History', '11402', '003', 'TuTh 1:30PM - 2:45PM', 'Old Main 310', 'Ben Reyes'), ...part(280, 'MUSC 120 - Music Theory', '12093', '001', 'Fr 10:00AM - 12:50PM', 'Arts Center 12', 'Ines Go')]));
  assert.deepEqual(plain(classes), ['General Biology (BIOL 101) 13 09:00-10:15 Science Hall 120', 'Music Theory (MUSC 120) 5 10:00-12:50 Arts Center 12', 'World History (HIST 150) 24 13:30-14:45 Old Main 310']);
  assert.deepEqual(classes.map((c) => c.teacher), ['Ana Cruz', 'Ben Reyes', 'Ines Go']);
});

test('a list for each day, and cards with labels', () => {
  assert.deepEqual(plain(Isk.readTimetable(picture([['MONDAY', 40, 40], ['7:30 AM - 9:00 AM', 40, 70], ['Oral Communication', 260, 70], ['Room 12', 560, 70], ['9:00 AM - 10:30 AM', 40, 100], ['General Mathematics', 260, 100], ['Room 14', 560, 100], ['WEDNESDAY', 40, 160], ['1:00 PM - 2:30 PM', 40, 190], ['Earth Science', 260, 190], ['Lab 1', 560, 190]])).classes),
    ['Earth Science 3 13:00-14:30 Lab 1', 'General Mathematics 1 09:00-10:30 Room 14', 'Oral Communication 1 07:30-09:00 Room 12']);
  const { classes } = Isk.readTimetable(picture([['Subject: Biology', 40, 40], ['Day: Monday, Wednesday', 40, 62], ['Time: 8:00 AM - 9:30 AM', 40, 84], ['Room: 204', 40, 106], ['Teacher: Ana Cruz', 40, 128], ['Subject: History', 40, 190], ['Day: Tuesday', 40, 212], ['Time: 1:00 PM - 2:30 PM', 40, 234], ['Room: 110', 40, 256], ['Teacher: Ben Reyes', 40, 278]]));
  assert.deepEqual(plain(classes), ['Biology 13 08:00-09:30 Room 204', 'History 2 13:00-14:30 Room 110']);
  assert.deepEqual(classes.map((c) => c.teacher), ['Ana Cruz', 'Ben Reyes']);
});

test('typed notes: a day and its classes in one run of text', () => {
  const read = (...lines) => Isk.readTimetable(picture(lines.map((text, i) => [text, 40, 40 + i * 24]))).classes, right = ['English 1 09:30-10:30', 'Filipino 2 07:30-08:30', 'MAPEH 2 08:30-09:30', 'Math 1 07:30-08:30', 'Science 1 08:30-09:30'];
  assert.deepEqual(plain(read('Monday: 7:30-8:30 Math, 8:30-9:30 Science, 9:30-10:30 English', 'Tuesday: 7:30-8:30 Filipino, 8:30-9:30 MAPEH')), right);
  assert.deepEqual(plain(read('Monday - Math 7:30-8:30, Science 8:30-9:30, English 9:30-10:30', 'Tuesday - Filipino 7:30-8:30, MAPEH 8:30-9:30')), right);
  assert.deepEqual(plain(read('Monday', '- 7:30-8:30 Math', '- 8:30-9:30 Science', '- 9:30-10:30 English', 'Tuesday', '- 7:30-8:30 Filipino', '- 8:30-9:30 MAPEH')), right);
  assert.deepEqual(plain(read('Mon: 7-8 Math (Rm 2), 8-9 Science (Lab 1)', 'Tue: 1-2 Filipino (Rm 3), 2-3 MAPEH (Gym)')), ['Filipino 2 13:00-14:00 Rm 3', 'MAPEH 2 14:00-15:00 Gym', 'Math 1 07:00-08:00 Rm 2', 'Science 1 08:00-09:00 Lab 1']);
  // Only when each class starts: it lasts until the next one, and all of it needs a look.
  const starts = read('Monday: 7:30 Math, 8:30 Science, 9:30 English', 'Tuesday: 7:30 Filipino, 8:30 MAPEH');
  assert.deepEqual(plain(starts), right);
  assert.ok(starts.every((c) => !c.sure));
  const columns = Isk.readTimetable(picture([['Mon', 60, 40], ['Tue', 300, 40], ['Wed', 540, 40], ['8:00 Biology', 40, 70], ['9:30 World History', 40, 96], ['1:00 Algebra', 40, 122], ['8:00 English', 280, 70], ['10:00 Chemistry', 280, 96], ['8:00 Biology', 520, 70], ['9:30 World History', 520, 96]])).classes;
  assert.deepEqual(columns.map((c) => `${c.subject} ${c.days.join('')} ${c.start}`).sort(), ['Algebra 1 13:00', 'Biology 13 08:00', 'Chemistry 2 10:00', 'English 2 08:00', 'World History 13 09:30']);
  assert.ok(columns.every((c) => !c.sure));
  // A chat has times too.
  assert.deepEqual(read('Hi! May pasok ba sa Monday?', '10:32 AM', 'Wala raw, holiday', '10:47 AM', 'Yey! Science lang assignment natin', '10:51 AM'), []);
});

test('a class whose time cannot be read is named, not guessed', () => {
  const read = (time) => Isk.readTimetable(table([20, 300, 420, 640], [['SUBJECT', 'DAYS', 'TIME', 'ROOM'], ['Accounting', 'MWF', '8:00-9:30 AM', 'R12'], ['Economics', 'TTH', time, 'R14'], ['Statistics', 'F', '1:00-4:00 PM', 'R15']]));
  const { classes, missed } = read('1:?0-2:?0');
  assert.deepEqual(plain(classes), ['Accounting 135 08:00-09:30 R12', 'Statistics 5 13:00-16:00 R15']);
  assert.deepEqual(missed, [{ subject: 'Economics', days: [2, 4] }]);
  const list = Isk.readTimetable(picture([['MONDAY', 40, 40], ['7:30 AM - 9:00 AM', 40, 70], ['Oral Communication', 260, 70], ['Room 12', 560, 70], ['9:?0-10:?0', 40, 100], ['General Mathematics', 260, 100], ['Room 14', 560, 100], ['11:00 AM - 12:00 PM', 40, 130], ['Physical Education', 260, 130], ['Gym', 560, 130], ['TUESDAY', 40, 190], ['1:00 PM - 2:30 PM', 40, 220], ['Earth Science', 260, 220]]));
  assert.deepEqual(plain(list.classes), ['Earth Science 2 13:00-14:30', 'Oral Communication 1 07:30-09:00 Room 12', 'Physical Education 1 11:00-12:00 Gym']);
  assert.deepEqual(list.missed, [{ subject: 'General Mathematics', days: [1] }]);
  // Not one time is readable.
  const none = Isk.readTimetable(table([20, 300, 420, 640], [['SUBJECT', 'DAYS', 'TIME', 'ROOM'], ['Accounting', 'MWF', '/////', 'R12'], ['Economics', 'TTH', '///// ///', 'R14'], ['Statistics', 'F', '', 'R15']]));
  assert.deepEqual([none.classes, none.missed.map((m) => m.subject)], [[], ['Accounting', 'Economics', 'Statistics']]);
  // A time that is there but looks odd gets a question mark.
  assert.deepEqual(read('0-2').classes.map((c) => [c.subject, c.sure]), [['Accounting', true], ['Economics', false], ['Statistics', true]]);
});

/* ---------- Blurry pictures ---------- */

const PLACES = [20, 140, 420, 520, 700];
const FORM = [['CODE', 'DESCRIPTION', 'DAY', 'TIME', 'ROOM'], ['IT 411', 'Animation', 'MTh', '7:00AM-8:30AM', 'Lab 2'], ['IT 412', 'Capstone Project', 'TF', '8:30AM-10:00AM', 'Lab 3'], ['IT 413', 'Systems Integration', 'W', '1:00PM-4:00PM', 'A-301'], ['IT 414', 'System Administration', 'TF', '10:00AM-11:30AM', 'A-301'], ['IT 415', 'Information Assurance', 'MTh', '8:30AM-10:00AM', 'A-302']];
/** The table above, with some of its texts changed ({ 'row,column': text }) and some that could not be read ('row,column'). */
function form(changes = {}, unread = []) {
  const page = table(PLACES, FORM.map((row, r) => row.map((text, c) => { const key = `${r},${c}`; return unread.includes(key) ? '' : key in changes ? changes[key] : text; })));
  page.blind = unread.map((key) => { const [r, c] = key.split(',').map(Number); return { cell: 0, x0: PLACES[c], y0: 40 + r * 34, x1: PLACES[c] + FORM[r][c].length * 9, y1: 54 + r * 34 }; });
  return page;
}
const doubted = (classes) => classes.filter((c) => !c.sure).map((c) => c.subject).sort();

test('what could not be read in a row is told, not left out and not made up', () => {
  // No name and no code: the class above it is not repeated.
  let { classes, missed } = Isk.readTimetable(form({}, ['2,0', '2,1']));
  assert.equal(classes.length, 4);
  assert.deepEqual(missed, [{ subject: '', days: [2, 5], start: '08:30', end: '10:00', room: 'Lab 3' }]);
  // Only the code is left: it is the name.
  ({ classes } = Isk.readTimetable(form({}, ['2,1'])));
  assert.ok(plain(classes).includes('IT 412 25 08:30-10:00 Lab 3'), plain(classes).join(' | '));
  // Days that could not be read are asked for, not taken from the row above.
  ({ classes, missed } = Isk.readTimetable(form({}, ['3,2'])));
  assert.equal(classes.length, 4);
  assert.deepEqual(missed, [{ subject: 'Systems Integration', days: [], start: '13:00', end: '16:00', room: 'A-301' }]);
  // An empty place, where all other rows have days: the days above it are only a guess.
  ({ classes } = Isk.readTimetable(form({ '3,2': '' })));
  assert.deepEqual([classes.length, doubted(classes)], [5, ['Systems Integration']]);
});

test('headings that could not be read are told by what stands below them', () => {
  const right = plain(Isk.readTimetable(form()).classes);
  assert.equal(right.length, 5);
  assert.deepEqual(plain(Isk.readTimetable(form({ '0,1': 'NFSGPLPTLGN', '0,3': 'TLNF' })).classes), right);
  // The first two headings as one text.
  assert.deepEqual(plain(Isk.readTimetable(form({ '0,0': 'GQDF NFSGPLPTLGN', '0,1': '' })).classes), right);
  // One of the two is known, the other is another word, or nothing at all.
  assert.deepEqual(plain(Isk.readTimetable(form({ '0,0': 'CODE |        SALES', '0,1': '' })).classes), right);
  const page = form({ '0,0': '' }), head = page.bits.find((b) => b.text === 'DESCRIPTION');
  head.x0 = PLACES[0];
  assert.deepEqual(plain(Isk.readTimetable(page).classes), right);
});

test('the end of a time beside its start comes before the time below', () => {
  const rows = [['CODE', 'DESCRIPTION', 'DAY', 'TIME', ''], ['IT 415', 'Systems Integration', 'W', '1:00 PM -', '4:00 PM'], ['IT 416', 'Professional Issues', 'S', '8:00 AM -', '11:00 AM']], right = ['Professional Issues (IT 416) 6 08:00-11:00', 'Systems Integration (IT 415) 3 13:00-16:00'];
  assert.deepEqual(plain(Isk.readTimetable(table([20, 140, 420, 520, 610], rows)).classes), right);
  // In a box the end stands below, also when the box beside it has a time at that height.
  const { classes } = Isk.readTimetable(week(HOURS, [[0, 8, 10, 'Biology', '8:00AM-', '10:00AM'], [1, 9, 11, '9:00AM-', '11:00AM', 'Filipino']]));
  assert.deepEqual(plain(classes), ['Biology 1 08:00-10:00', 'Filipino 2 09:00-11:00']);
});

test('an hour that cannot be read does not move the others', () => {
  const blocks = [['Biology', 0], ['English', 1], ['Algebra', 2], ['Music', 3]], read = (labels) => {
    const page = picture([...['TIME', 'MON', 'TUE', 'WED', 'THU', 'FRI'].map((d, i) => [d, 20 + i * 180, 40]), ...labels.flatMap((t, i) => (t ? [[t, 20, 100 + i * 60]] : [])), ...blocks.map(([name, i]) => [name, 200 + i * 180, 100 + i * 60, i + 1])], blocks.map(([, i]) => ({ id: i + 1, x0: 190 + i * 180, y0: 77 + i * 60, x1: 360 + i * 180, y1: 137 + i * 60, size: 10200 })));
    const { classes } = Isk.readTimetable(page);
    return [plain(classes), doubted(classes)];
  };
  const right = ['Algebra 3 10:00-11:00', 'Biology 1 08:00-09:00', 'English 2 09:00-10:00', 'Music 4 13:00-14:00'];
  assert.deepEqual(read(['8 - 9 am', '9 - 10 am', '10 - 11 am', '1 - 2 pm']), [right, []]);
  assert.deepEqual(read(['8 - 9 am', '9 - 10 am', '1.0 - 11 am', '1 - 2 pm']), [right, []]);
  // It makes no sense, or is not there at all. Then the row in between is a guess, and only that one.
  assert.deepEqual(read(['8 - 9 am', '9 - 10 am', '7.0 - 17 am', '1 - 2 pm']), [right, ['Algebra']]);
  assert.deepEqual(read(['8 - 9 am', '9 - 10 am', '', '1 - 2 pm']), [right, ['Algebra']]);
});

test('two hours in one box are two rows, if the box is that high', () => {
  const page = week([['', 8]], [[0, 8, 10, 'Biology'], [1, 11, 13, 'History'], [2, 13, 15, 'Statistics']]);
  page.bits = page.bits.filter((b) => b.text);
  [[8], [9], [10], [11], [12], [13, 14]].forEach((list, i) => {
    const y0 = 100 + (list[0] - 8) * 60, y1 = y0 + list.length * 60 - 2;
    page.cells.push({ id: 50 + i, x0: 10, y0, x1: 110, y1, size: 100 * (y1 - y0) });
    for (const h of list) { const [bit] = picture([[`${h > 12 ? h - 12 : h} ${h > 11 ? 'PM' : 'AM'}`, 30, 122 + (h - 8) * 60, 50 + i]]).bits; page.bits.push(bit); }
  });
  assert.deepEqual(plain(Isk.readTimetable(page).classes), ['Biology 1 08:00-10:00', 'History 2 11:00-13:00', 'Statistics 3 13:00-15:00']);
});

test('a box of which only the room could be read keeps its class, with a question mark', () => {
  const { classes } = Isk.readTimetable(week(HOURS, [[0, 7, 8, 'Biology', 'Rm 5'], [1, 9, 10, 'Rm 7'], [2, 10, 11, 'Statistics', 'Rm 5']]));
  assert.deepEqual(classes.map((c) => `${c.days} ${c.start} ${c.sure}`), ['1 07:00 true', '2 09:00 false', '3 10:00 true']);
  assert.equal(classes[1].room || classes[1].subject, 'Rm 7');
});

test('what was read first counts, when it makes sense as days', () => {
  const read = (days, others) => { const page = form({ '1,2': days }), bit = page.bits.find((b) => b.text === days); bit.others = others; const { classes } = Isk.readTimetable(page), c = classes.find((o) => o.subject === 'Animation'); return [c.days.join(''), c.sure]; };
  assert.deepEqual(read('MW', ['M']), ['13', true]);
  assert.deepEqual(read('MWF', ['MF', 'M']), ['135', true]);
  // A W is easily lost, and hardly any class meets on Mondays and Fridays only.
  assert.deepEqual(read('MF', ['MWF']), ['135', false]);
  assert.deepEqual(read('MF', []), ['15', true]);
  // A name that fell apart, and a title that looks like Monday and Saturday.
  const list = picture([['MONDAY', 40, 40], ['7:30 AM - 9:00 AM', 40, 70], ['Oral Communication', 260, 70], ['WED NESD AY', 40, 120], ['1:00 PM - 2:30 PM', 40, 150], ['Earth Science', 260, 150], ['FRIDAY', 40, 200], ['8:00 AM - 9:00 AM', 40, 230], ['Statistics', 260, 230]]);
  assert.deepEqual(plain(Isk.readTimetable(list).classes), ['Earth Science 3 13:00-14:30', 'Oral Communication 1 07:30-09:00', 'Statistics 5 08:00-09:00']);
  const rows = [['Subject', 'Days', 'Time', 'Venue', 'Professor'], ['Psychology', 'Monday and Wednesday', '10:00 AM to 11:30 AM', 'CAS 214', 'Dr: Villareal'], ['Statistics', 'Friday', '8:00 AM to 11:00 AM', 'Room: TBA', 'Ms. Uy'], ['Logic', 'Saturday', '9:00 AM to 12:00 PM', 'DOJ0', 'Prof. Yap']];
  assert.deepEqual(Isk.readTimetable(table([20, 180, 420, 680, 820], rows)).classes.map((c) => [c.subject, c.days.join(''), c.room, c.teacher]), [['Psychology', '13', 'CAS 214', 'Dr. Villareal'], ['Statistics', '5', 'TBA', 'Ms. Uy'], ['Logic', '6', 'DOJO', 'Prof. Yap']]);
});

test('the heading that was misread is told by the column below it', () => {
  const rows = (first, second, last) => [[first, second, 'Days', 'Time', 'Room', last], ['PHY 12', 'University Physics', 'MW', '10:30 AM - 12:00 PM', 'S 208', 'Mr. Ignacio'], ['MTH 22', 'Integral Calculus', 'F', '9:00 AM - 10:20 AM', 'S 301', 'Ms. Jacinto'], ['HUM 2', 'Art Appreciation', 'TTh', '8:00 AM - 9:30 AM', 'H 204', 'Ms. Lacson']];
  const read = (...heads) => Isk.readTimetable(table([20, 120, 330, 420, 640, 740], rows(...heads))).classes.map((c) => `${c.code} ${c.subject}, ${c.teacher}`);
  const right = ['PHY 12 University Physics, Mr. Ignacio', 'HUM 2 Art Appreciation, Ms. Lacson', 'MTH 22 Integral Calculus, Ms. Jacinto'];
  assert.deepEqual(read('Subject', 'Title', 'Lecturer'), right);
  assert.deepEqual(read('Subject', 'I To', 'Lecture'), right);
});

test('a heading of which hardly a letter was clear', () => {
  const rows = [['Code', 'Title', '30ET010 ROOM'], ['PHY 12', 'University Physics', 'MWF 10:30-11:30 AM M205'], ['MTH 22', 'Integral Calculus', 'TTH 9:00-10:30 AM M301']], page = table([20, 120, 420], rows);
  page.bits.find((b) => b.text === '30ET010 ROOM').sure = 13;
  assert.deepEqual(plain(Isk.readTimetable(page).classes), ['Integral Calculus (MTH 22) 24 09:00-10:30 M301', 'University Physics (PHY 12) 135 10:30-11:30 M205']);
});

test('the numbers of the rows are no part of a name, also under a sign that could not be read', () => {
  const read = (sign) => plain(Isk.readTimetable(table([20, 90, 260, 560], [[sign, 'Course', 'Description', 'Schedule'], ['1', 'CHEM 11 LEC', 'General Chemistry 1', 'MWF 10:00-11:00 AM SC 101'], ['2', 'MATH 17', 'Algebra', 'TTH 8:00-9:00 AM SC 204'], ['I', 'NSTP 1', 'Civic Welfare', 'SAT 8:00-11:00 AM GYM']])).classes);
  assert.deepEqual(read('M'), read('#'));
  assert.deepEqual(read('M').map((c) => c.split(' (')[0]), ['Algebra', 'Civic Welfare', 'General Chemistry 1']);
});

test('names between their two times, in a table whose lines were not seen', () => {
  const rows = [['Subject', 'Day', 'Time', 'Room']], group = (name, ...slots) => slots.length === 1 ? [[name, ...slots[0]]] : [['', ...slots[0]], [name], ['', ...slots[1]]], y = [], texts = [];
  let at = 40;
  for (const g of [rows, group('Programming 2', ['Mon', '7:00 AM - 9:00 AM', 'Rm 3'], ['Wed', '7:00 AM - 10:00 AM', 'Lab 1']), group('Networking 1', ['Tue', '10:00 AM - 12:00 PM', 'Rm 5'], ['Fri', '1:00 PM - 4:00 PM', 'Lab 4']), group('The Entrepreneurial Mind', ['Thu', '9:00 AM - 12:00 PM', 'Rm 8']), group('Multimedia Systems', ['Mon', '1:00 PM - 3:00 PM', 'Rm 3'], ['Thu', '1:00 PM - 4:00 PM', 'Lab 2'])]) {
    for (const row of g) { row.forEach((text, c) => text && texts.push([text, [20, 360, 460, 760][c], at])); at += 13; }
    at += 32;
  }
  assert.deepEqual(plain(Isk.readTimetable(picture(texts)).classes), ['Multimedia Systems 1 13:00-15:00 Rm 3', 'Multimedia Systems 4 13:00-16:00 Lab 2', 'Networking 1 2 10:00-12:00 Rm 5', 'Networking 1 5 13:00-16:00 Lab 4', 'Programming 2 1 07:00-09:00 Rm 3', 'Programming 2 3 07:00-10:00 Lab 1', 'The Entrepreneurial Mind 4 09:00-12:00 Rm 8']);
});

test('the dates of a calendar tell the days whose names could not be read', () => {
  // A phone calendar: the day and its date at the left, the classes of that day beside and below it.
  const read = (names) => {
    const texts = [], days = [['11', [['Statics', '7 - 8:30 AM', 'EB 201'], ['Surveying', '1 - 4 PM', 'Field 2']]], ['12', [['Differential Equations', '9 - 10:30 AM', 'EB 105']]], ['13', [['Statics', '7 - 8:30 AM', 'EB 201']]], ['14', [['Differential Equations', '9 - 10:30 AM', 'EB 105'], ['Geology', '2 - 5 PM', 'Lab 3']]], ['15', [['Biology', '8 - 11 AM', 'Rm 7']]]], cells = [];
    let y = 60;
    days.forEach(([date, list], i) => {
      if (names[i]) texts.push([names[i], 40, y]);
      texts.push([date, 42, y + 17]);
      for (const lines of list) { const id = cells.length + 1; lines.forEach((text, k) => texts.push([text, 120, y + k * 19, id])); cells.push({ id, x0: 108, y0: y - 8, x1: 700, y1: y + 60, size: 592 * 68 }); y += 90; }
    });
    return plain(Isk.readTimetable(picture(texts, cells)).classes);
  };
  const right = ['Biology 5 08:00-11:00 Rm 7', 'Differential Equations 24 09:00-10:30 EB 105', 'Geology 4 14:00-17:00 Lab 3', 'Statics 13 07:00-08:30 EB 201', 'Surveying 1 13:00-16:00 Field 2'];
  assert.deepEqual(read(['MON', 'TUE', 'WED', 'THU', 'FRI']), right);
  assert.deepEqual(read(['MON', 'TLE', 'WED', '', 'FRI']), right);
});

test('a room in brackets with a letter that looks like a number, and a room without a name above it', () => {
  const list = Isk.readTimetable(picture([['MONDAY', 40, 40], ['9:00-10:30 Strategic Management (8A 301)', 40, 60], ['WEDNESDAY', 40, 120], ['1:00-2:30 Auditing Theory (BA 205)', 40, 140], ['THURSDAY', 40, 200], ['2:00-5:00 Business Tax (L18 2)', 40, 220]]));
  assert.deepEqual(plain(list.classes), ['Auditing Theory 3 13:00-14:30 BA 205', 'Business Tax 4 14:00-17:00 L18 2', 'Strategic Management 1 09:00-10:30 8A 301']);
  assert.deepEqual(doubted(Isk.readTimetable(week(HOURS, [[0, 9, 10, 'Biology'], [1, 13, 14, 'Gym'], [2, 10, 11, 'Workshop', 'Shop 2']])).classes), ['Gym']);
});

test('2D and 3D belong together', () => {
  for (const said of ['Animation 2D/3D', 'Animation 2D 1D', 'Animation 2D|3D', 'Animation 2D 3D']) assert.equal(Isk.readTimetable(form({ '1,1': said })).classes.find((c) => c.start === '07:00').subject, 'Animation 2D/3D');
});

test('a colon in the wrong place, and a time that no class has', () => {
  const read = (time) => { const c = Isk.readTimetable(form({ '1,3': time })).classes.find((o) => o.subject === 'Animation'); return c && `${c.start}-${c.end}${c.sure ? '' : '?'}`; };
  assert.deepEqual(['1:300-1400', '9:00-1:000', '1:00-2:300', '7:300 - 9:00', '1:00PM-4:000PM'].map(read), ['13:00-14:00', '09:00-10:00', '13:00-14:30', '07:30-09:00', '13:00-16:00']);
  assert.equal(read('5:30AM-7:00AM'), '05:30-07:00?');
});

test('in a picture that is hard to read, classes on other days are compared', () => {
  const read = (blocks, soft) => { const { classes } = Isk.readTimetable({ ...week(HOURS, blocks), soft }); return [plain(classes), doubted(classes)]; };
  // The same hour two days later, and nearly the same name.
  assert.deepEqual(read([[0, 9, 10, 'Filipino'], [2, 9, 10, 'FBpino'], [1, 13, 14, 'Statistics']], 0.3), [['Filipino 13 09:00-10:00', 'Statistics 2 13:00-14:00'], ['Filipino']]);
  // A word that no subject has, and a time that ends like the one on another day but starts later.
  assert.deepEqual(read([[0, 9, 10, 'Hdory'], [1, 13, 14, 'Statistics'], [3, 10, 11, 'Biology']], 0.3)[1], ['Hdory']);
  assert.deepEqual(read([[0, 9, 10, 'Hdory'], [1, 13, 14, 'Statistics'], [3, 10, 11, 'Biology']], 0.1)[1], []);
  assert.deepEqual(read([[1, 13, 15, 'Philosophy'], [4, 14, 15, 'Philosophy'], [0, 9, 10, 'Biology']], 0.3)[1], ['Philosophy', 'Philosophy']);
  // A shorter lesson that starts at the same hour is nothing odd.
  assert.deepEqual(read([[1, 13, 15, 'Chemistry'], [4, 13, 14, 'Chemistry'], [0, 9, 10, 'Biology']], 0.3)[1], []);
  // Two codes at the same hour in the same room, which differ by a letter or two.
  const codes = [[0, 9, 10, 'SIA 101', 'Rm 511'], [2, 9, 10, 'STAT 101', 'Rm 511'], [1, 13, 14, 'HIST 1', 'Rm 220']];
  assert.deepEqual([0.3, 0.1].map((soft) => read(codes, soft)[1]), [['SIA 101', 'STAT 101'], []]);
});

test('in a picture that is hard to read, a code has to be read well', () => {
  const read = (soft, sure) => { const page = { ...week(HOURS, [[0, 9, 10, 'IT 291'], [1, 13, 14, 'Statistics']]), soft }; page.bits.find((b) => b.text === 'IT 291').sure = sure; return doubted(Isk.readTimetable(page).classes); };
  assert.deepEqual([read(0.3, 80), read(0.19, 80), read(0.3, 92), read(0.17, 80)], [['IT 291'], ['IT 291'], [], []]); // good photos stay below 0.18
});

test('hours at the side that were all read with doubt do not make a class sure', () => {
  const read = (sure) => { const page = week(HOURS, [[0, 7, 8, 'Biology'], [1, 13, 14, 'Statistics']]); page.bits.forEach((b) => { if (/^\d+:00$/.test(b.text)) b.sure = sure; }); page.bits.find((b) => b.text === '9:00').sure = Math.max(sure, 40); return doubted(Isk.readTimetable(page).classes); };
  assert.deepEqual([read(90), read(30)], [[], ['Biology', 'Statistics']]);
});

test('a code that lost its first letters gets them back from the others', () => {
  const page = form({ '4,0': 'T 414', '5,0': '415' }, ['4,1', '5,1']);
  page.bits.forEach((b) => { if (/^(T 414|415)$/.test(b.text)) b.sure = 40; });
  const { classes } = Isk.readTimetable(page);
  assert.deepEqual(doubted(classes), ['IT 414', 'IT 415']);
});

test('the hours at the side of a blurry timetable correct each other', () => {
  const blocks = [[0, 7, 8.5, 'Biology', 'Rm 201'], [2, 7, 8.5, 'Biology', 'Rm 201'], [1, 13, 15, 'Statistics'], [4, 9, 10, 'Filipino'], [3, 10, 11.5]];
  const read = (wrong) => {
    const page = week(HOURS.map(([label, hour]) => [wrong[hour] || label, hour]), blocks);
    page.bits.forEach((b) => { if (/^\d+:\d\d$/.test(b.text)) b.sure = b.text === '10:00' ? 60 : 40; });
    page.blind = [{ cell: 5, x0: 780, y0: 310, x1: 860, y1: 324 }];
    return Isk.readTimetable({ ...page, soft: 0.5 });
  };
  const right = ['Biology 13 07:00-08:30 Rm 201', 'Filipino 5 09:00-10:00', 'Statistics 2 13:00-15:00'], few = read({ 7: '1:00', 9: '8:00', 13: '7:00' }), many = read({ 7: '1:00', 9: '8:00', 12: '2:00', 13: '7:00', 15: '8:00' });
  assert.deepEqual([plain(few.classes), doubted(few.classes)], [right, []]);
  assert.deepEqual([plain(many.classes), doubted(many.classes).length], [right, 3]); // right, but with a "?"
  // A box with writing in it that could not be read is a class without a name.
  assert.deepEqual(few.missed, [{ subject: '', days: [4], start: '10:00', end: '11:30', room: '' }]);
});

test('signs that look like letters, and times of which only a part can be read', () => {
  // A round icon before a name, and a loose "T" beside "Tuesday".
  const page = week(HOURS, [[0, 7, 8, 'O Introduction to Biology'], [1, 13, 14, 'Statistics'], [2, 7, 8, 'Chemistry'], [4, 9, 10, 'Filipino']], { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] });
  page.bits.push({ ...page.bits[1], text: 'T', x0: 340, x1: 349, words: [{ text: 'T', x0: 340, x1: 349 }] });
  assert.deepEqual(plain(Isk.readTimetable(page).classes), ['Chemistry 3 07:00-08:00', 'Filipino 5 09:00-10:00', 'Introduction to Biology 1 07:00-08:00', 'Statistics 2 13:00-14:00']);
  // No class starts at "00", and a time without an end is no time.
  const { classes, missed } = Isk.readTimetable(form({ '1,3': '00 - 8:30AM', '4,3': '10:00AM-' }));
  assert.ok(!classes.some((c) => c.start < '05:00') && doubted(classes).includes('Animation'), plain(classes).join(' | '));
  assert.deepEqual(missed, [{ subject: 'System Administration', days: [2, 5] }]);
});

test('rows of several lines, with the code in the middle of each', () => {
  const texts = [['CODE', 20, 40], ['SUBJECT', 140, 40], ['SCHEDULE', 420, 40], ['ROOM', 700, 40]];
  [['IT411', 'Animation', 'Monday 7:00AM-8:30AM', 'Thursday 7:00AM-8:30AM'], ['IT412', 'Capstone Project', 'Tuesday 8:30AM-10:00AM', 'Friday 8:30AM-10:00AM'], ['IT413', '', 'Wednesday 1:00PM-4:00PM', 'Saturday 1:00PM-4:00PM']].forEach(([code, name, one, two], i) => {
    const y = 90 + i * 70;
    texts.push([code, 20, y], [name, 140, y], [one, 420, y - 10], [two, 420, y + 10], [`A-30${i}`, 700, y]);
  });
  const page = picture(texts.filter(([text]) => text));
  page.blind = [{ cell: 0, x0: 140, y0: 230, x1: 330, y1: 244 }];
  assert.deepEqual(plain(Isk.readTimetable(page).classes), ['Animation (IT411) 14 07:00-08:30 A-300', 'Capstone Project (IT412) 25 08:30-10:00 A-301', 'IT413 36 13:00-16:00 A-302']);
});

/* A blurry picture loses signs, runs boxes together and leaves half a word. */
const blurry = (page) => ({ ...page, soft: 0.3 });
/** Cards or lists: a new group of lines for every [line, line, ...], the next ones of the same `row` beside it. */
const cards = (groups, columns = 1) => picture(groups.flatMap((lines, i) => lines.map((text, k) => [text, 40 + (i % columns) * 480, 60 + Math.floor(i / columns) * 110 + k * 18])));

test('what stands above a schedule is no part of its first class', () => {
  const list = [['Entrepreneurship', '9:00 AM - 10:30 AM', 'Mon Wed'], ['Business Law', '1:00 PM - 2:30 PM', 'Tue Thu'], ['Operations Management', '3:00 PM - 6:00 PM', 'Fri']];
  for (const title of ['My Classes', 'Class List', 'SECOND SEMESTER SCHEDULE', 'Schedule of Classes']) {
    const page = cards(list);
    page.bits.unshift(...picture([[title, 40, 36]]).bits);
    assert.deepEqual(plain(Isk.readTimetable(page).classes), ['Business Law 24 13:00-14:30', 'Entrepreneurship 13 09:00-10:30', 'Operations Management 5 15:00-18:00'], title);
  }
});

test('days that are written in other ways, or only half read', () => {
  const read = (days) => Isk.readTimetable(form({ '1,2': days })).classes.find((c) => c.subject === 'Animation').days.join('');
  assert.deepEqual(['Daily', 'Dauly', 'Dnly', 'Mon: / Wed'].map(read), ['12345', '12345', '12345', '13']);
  assert.deepEqual(plain(Isk.readTimetable(cards([['Business Mathematics', 'Tues days and Thursday, 9:30 to 11:00 AM', 'Room 120'], ['Computer Applications', 'Friday, 1:00 to 4:00 PM', 'Lab 2']])).classes), ['Business Mathematics 24 09:30-11:00 Room 120', 'Computer Applications 5 13:00-16:00 Lab 2']);
  // A small table under each name, as many portals have it. In its column of days and times, what stands before the time is the days.
  const portal = (...when) => picture([['General Biology', '9:00 AM - 10:15 AM'], ['World History', '1:30 PM - 2:45 PM'], ['Music Theory', '10:00 AM - 12:50 PM']].flatMap(([name, time], i) => [[name, 20, 40 + i * 100], ['Section', 20, 66 + i * 100], ['Days & Times', 160, 66 + i * 100], ['Room', 480, 66 + i * 100], ['001', 20, 90 + i * 100], [`${when[i]} ${time}`, 160, 90 + i * 100], [`Hall 12${i}`, 480, 90 + i * 100]]));
  const right = ['General Biology 13 09:00-10:15 Hall 120', 'Music Theory 5 10:00-12:50 Hall 122', 'World History 24 13:30-14:45 Hall 121'];
  let { classes, missed } = Isk.readTimetable(portal('MoWe', 'TuTh', 'Fr'));
  assert.deepEqual([plain(classes), doubted(classes)], [right, []]);
  ({ classes, missed } = Isk.readTimetable(portal('Mobile', 'TuTh', 'F\u2022')));
  assert.deepEqual([plain(classes), doubted(classes)], [right, ['General Biology', 'Music Theory']]);
  const page = portal('MoWe', 'TuTh', 'Fr');
  page.bits.find((b) => b.text === 'World History').sure = 20;
  assert.deepEqual(doubted(Isk.readTimetable(page).classes), ['World History']);
  // And if they say nothing at all, the class is asked for.
  ({ classes, missed } = Isk.readTimetable(portal('MoWe', 'xq', 'Fr')));
  assert.deepEqual([classes.length, missed], [2, [{ subject: 'World History', days: [], start: '13:30', end: '14:45', room: 'Hall 121' }]]);
});

test('an initial is no Monday, and brackets that were cut', () => {
  const { classes } = Isk.readTimetable(cards([['Ethics', 'TTH 1:00-2:30 PM', 'M. Roxas'], ['Statistics', 'MWF 8:00-9:00 AM', 'T. Cruz']]));
  assert.deepEqual(classes.map((c) => [c.subject, c.days.join(''), c.teacher]), [['Statistics', '135', 'T. Cruz'], ['Ethics', '24', 'M. Roxas']]);
  // Neither is "Tanes", which looks a little like Lunes.
  const page = week(HOURS, [[0, 9, 10, 'Algebra', 'Ms. Series'], [1, 13, 14, 'Statistics']]);
  page.bits.find((b) => b.text === 'Ms. Series').others = ['M: Tanes'];
  assert.equal(Isk.readTimetable(page).classes[0].teacher, 'Ms. Series');
  const read = (name) => { const [c] = Isk.readTimetable(week(HOURS, [[0, 9, 10, name], [1, 13, 14, 'Statistics']])).classes; return [c.subject, c.room]; };
  assert.deepEqual(['Chemistry (Lab 2)', 'Chemistry (Lab 21', 'Chemistry Lab 2)', 'Chemistry (204'].map(read), [['Chemistry', 'Lab 2'], ['Chemistry', 'Lab 2'], ['Chemistry', 'Lab 2'], ['Chemistry', '204']]);
});

test('hours that no school has, or only few', () => {
  const read = (time) => { const c = Isk.readTimetable(form({ '1,3': time })).classes.find((o) => o.subject === 'Animation'); return `${c.start}-${c.end}${c.sure ? '' : '?'}`; };
  assert.deepEqual(['1-2:30 AM', '8:00-8:10 AM', '8:00PM-9:30PM', '6:00PM-7:30PM'].map(read), ['13:00-14:30?', '08:00-08:10?', '20:00-21:30?', '18:00-19:30']);
});

/** A timetable with ranges down the side, in boxes: labels, and what stands in the box of [row, day]. */
function ruled(labels, texts, high = 60) {
  const cells = [], add = (id, c, r, wide = 1) => cells.push({ id, x0: c * 160 + 4, y0: 80 + r * high + 2, x1: (c + wide) * 160 - 4, y1: 80 + (r + 1) * high - 2, size: (wide * 160 - 8) * (high - 4) });
  labels.forEach((_, r) => add(100 + r, 0, r));
  texts.forEach(([r, c, , wide], i) => add(i + 1, c, r, wide));
  return picture([...['TIME', 'MON', 'TUE', 'WED', 'THU', 'FRI'].map((d, i) => [d, 60 + i * 160, 40]), ...labels.map((t, r) => [t, 20, 100 + r * high, 100 + r]), ...texts.map(([r, c, text, wide = 1], i) => [text, (c + wide / 2) * 160 - text.length * 4.5, 100 + r * high, i + 1])], cells);
}

test('two hours of a blurry timetable that overlap: the ones beside them know better', () => {
  const texts = [[0, 1, 'Filipino'], [1, 2, 'Algebra'], [2, 3, 'Science'], [3, 4, 'History']], read = (labels) => { const { classes } = Isk.readTimetable(blurry(ruled(labels, texts))); return [plain(classes), doubted(classes)]; };
  const right = ['Algebra 2 08:50-09:40', 'Filipino 1 08:00-08:50', 'History 4 10:30-11:20', 'Science 3 09:40-10:30'];
  assert.deepEqual(read(['8:00-8:50', '8:50-9:40', '9:40-10:30', '10:30-11:20']), [right, []]);
  assert.deepEqual(read(['8:00-8:50', '8:00-9:40', '9:40-10:30', '10:30-11:20']), [right, ['Algebra']]);
});

test('boxes of a blurry timetable that ran together', () => {
  const labels = ['7:00-8:00', '8:00-9:00', '9:00-10:00', '10:00-11:00'], put = (page, id, ...more) => page.bits.push(...picture(more.map(([text, x, y, tall]) => [text, x, y, id, tall])).bits);
  // One box for two days, each with a name in its middle and the room in a corner.
  let page = ruled(labels, [[0, 1, 'Biology'], [1, 2, 'x', 2], [3, 5, 'English']]), wide = page.bits.find((b) => b.text === 'x');
  page.bits.splice(page.bits.indexOf(wide), 1);
  put(page, 2, ['Algebra', 368, 160], ['R12', 330, 146, 7], ['History', 528, 160], ['R15', 490, 146, 7]);
  let { classes } = Isk.readTimetable(blurry(page));
  assert.deepEqual([plain(classes), doubted(classes)], [['Algebra 2 08:00-09:00 R12', 'Biology 1 07:00-08:00', 'English 5 10:00-11:00', 'History 3 08:00-09:00 R15'], ['Algebra', 'History']]);
  // One name in the middle of the first of three days: the other two have no class.
  page = ruled(labels, [[0, 1, 'Biology'], [1, 2, 'x', 3], [3, 5, 'English']]);
  wide = page.bits.find((b) => b.text === 'x');
  page.bits.splice(page.bits.indexOf(wide), 1);
  put(page, 2, ['Algebra', 368, 160]);
  ({ classes } = Isk.readTimetable(blurry(page)));
  assert.deepEqual([plain(classes), doubted(classes)], [['Algebra 2 08:00-09:00', 'Biology 1 07:00-08:00', 'English 5 10:00-11:00'], ['Algebra']]);
  // In a clear picture such a box is meant for all of its days.
  assert.ok(plain(Isk.readTimetable(page).classes).includes('Algebra 234 08:00-09:00'));
  // The line "AFTERNOON" is no part of the class below it, in one word or in pieces.
  for (const pause of ['AFTERNOON', 'AF TE RNO O N']) {
    page = ruled(labels, [[0, 1, 'Biology'], [1, 3, 'Algebra'], [3, 5, 'English']]);
    put(page, 2, [pause, 540, 144]);
    assert.deepEqual(plain(Isk.readTimetable(blurry(page)).classes), ['Algebra 3 08:00-09:00', 'Biology 1 07:00-08:00', 'English 5 10:00-11:00'], pause);
  }
});

test('headings of which only a part was read', () => {
  const rows = (head) => [['CODE', 'SUBJECT', 'UNITS', head], ['CHM 31', 'Chemistry for Engineers', '4', 'TTH 9:00-10:30 AM S104'], ['MTH 31', 'Differential Calculus', '3', 'MWF 10:30-11:30 AM M205'], ['PHY 12', 'University Physics', '3', 'F 1:00-4:00 PM S110']];
  const right = plain(Isk.readTimetable(table([20, 120, 400, 520], rows('SCHEDULE AND ROOM'))).classes);
  assert.equal(right.length, 3);
  assert.deepEqual(plain(Isk.readTimetable(table([20, 120, 400, 520], rows('THEORIES ROOM'))).classes), right);
  // A stain made a box of the end of the heading only. The column still starts where the heading does.
  const page = table([20, 120, 400, 520], rows('SCHEDULE AND ROOM')), head = page.bits.find((b) => b.text === 'SCHEDULE AND ROOM');
  page.cells.push({ id: 1, x0: 390, y0: 30, x1: 500, y1: 60, size: 3300 }, { id: 2, x0: 600, y0: 30, x1: 760, y1: 60, size: 4800 });
  page.bits.find((b) => b.text === 'UNITS').cell = 1;
  head.cell = 2;
  assert.deepEqual(plain(Isk.readTimetable(page).classes), right);
  // Codes without a digit under "Course", beside names whose heading could not be read.
  const codes = [['Course', 'Dasorpton', 'Days', 'Time'], ['LBYARCH', 'Computer Organization Laboratory', 'T', '12:45 PM - 3:45 PM'], ['CSOPESY', 'Introduction to Operating Systems', 'MTh', '9:15 AM - 10:45 AM'], ['GEUSELF', 'Understanding the Self', 'TF', '7:30 AM - 9:00 AM']];
  assert.deepEqual(Isk.readTimetable(table([20, 140, 480, 560], codes)).classes.map((c) => c.subject).sort(), ['Computer Organization Laboratory', 'Introduction to Operating Systems', 'Understanding the Self']);
  // Two groups of days in one box of the heading row.
  const groups = week(HOURS, [[0, 7, 8, 'Biology'], [1, 8, 9, 'Calculus'], [2, 9, 10, 'Dance']], { days: ['Mon / Wed', 'Tue / Thu', 'Sat'] });
  groups.cells = [{ id: 90, x0: 120, y0: 50, x1: 786, y1: 80, size: 19980 }];
  groups.bits.forEach((b) => { b.cell = / \/ /.test(b.text) ? 90 : 0; });
  assert.deepEqual(plain(Isk.readTimetable(groups).classes), ['Biology 13 07:00-08:00', 'Calculus 24 08:00-09:00', 'Dance 6 09:00-10:00']);
});

test('cards beside each other, and times that lost their dash', () => {
  const list = [['Reinforced Concrete Design', 'MW 7:30 AM - 9:00 AM', 'Rm 302'], ['Hydrology', 'TTh 10:30 AM', 'Rm 304'], ['Highway Engineering', 'MW 1:00 PM - 2:30 PM', 'Rm 305'], ['Construction Management', 'F 9:00 AM - 12:00 PM', 'Rm 301']];
  const page = cards(list, 2);
  page.bits.push(...picture([['12:00 PM', 648, 78]]).bits); // the end of the second one, where the dash is missing
  assert.deepEqual(plain(Isk.readTimetable(blurry(page)).classes), ['Construction Management 5 09:00-12:00 Rm 301', 'Highway Engineering 13 13:00-14:30 Rm 305', 'Hydrology 24 10:30-12:00 Rm 304', 'Reinforced Concrete Design 13 07:30-09:00 Rm 302']);
  // Lines at equal distances, two columns of them: no name is made of two.
  const even = picture(list.flatMap((lines, i) => lines.map((text, k) => [text, 40 + (i % 2) * 480, 60 + (Math.floor(i / 2) * 3 + k) * 34])));
  assert.ok(Isk.readTimetable(even).classes.every((c) => list.some(([name]) => name === c.subject)));
  // Two times on every line, and hardly a day that can be read: they are the start and the end of one class, not two classes.
  const loose = [['Rural Development', '9:00 AM', '10:30 AM', 'M at'], ['Soil Science', '7:30 AM', '9:00 AM', 'Tue'], ['Crop Production', '1:00 PM', '5:00 PM', 'Meat'], ['Zoology', '8:00 AM', '12:00 PM', 'Sat']].flatMap(([name, from, to, day], i) => [[day, 40, 60 + i * 120], [name, 40, 84 + i * 120], [from, 40, 104 + i * 120], [to, 125, 104 + i * 120]]);
  assert.ok(Isk.readTimetable(blurry(picture(loose))).classes.every((c) => ['09:00-10:30', '07:30-09:00', '13:00-17:00', '08:00-12:00'].includes(`${c.start}-${c.end}`)));
});

test('in a blurry list, days and names that were not read leave a doubt', () => {
  const day = (soft) => doubted(Isk.readTimetable({ ...picture([['TUESDAY', 40, 40], ['7:30 AM - 9:00 AM', 40, 70], ['Biology', 260, 70], ['1:00 PM - 2:30 PM', 40, 100], ['Statistics', 260, 100]]), soft }).classes);
  assert.deepEqual([day(0.3), day(0.1)], [['Biology', 'Statistics'], []]); // the names of the other days may have been lost
  const line = (soft) => doubted(Isk.readTimetable({ ...picture([['Differential Calculus MWF 10:30-11:30 AM M205', 40, 40], ['University Physics TTH 1:00-2:30 PM S110', 40, 74], ['SAT 1:00-4:00 PM CL1', 40, 108]]), soft }).classes);
  assert.deepEqual([line(0.3), line(0.1)], [['CL1'], []]); // that is the room
});

test('labels of a blurry form that lost their colon', () => {
  const form2 = (colon) => cards([['Principles of Teaching', 'TTH', '8:00-9:30 AM', 'Dr. Mabile'], ['Educational Technology', 'MW', '1:00-2:30 PM', 'Ms. Oser'], ['Field Study 1', 'F', '8:00-11:00 AM', 'Dr. Mabile']].map(([a, b, c, d]) => [`Subject${colon} ${a}`, `Day${colon} ${b}`, `Time${colon} ${c}`, `Instructor${colon} ${d}`]));
  const said = (page) => Isk.readTimetable(page).classes.map((c) => `${c.subject} ${c.days.join('')} ${c.start} ${c.teacher}`), right = ['Educational Technology 13 13:00 Ms. Oser', 'Principles of Teaching 24 08:00 Dr. Mabile', 'Field Study 1 5 08:00 Dr. Mabile'];
  assert.deepEqual(said(form2(':')), right);
  assert.deepEqual(said(blurry(form2(''))), right);
});

test('a blurry name that is close to one that many schools have', () => {
  const read = (name, sure = 95) => { const page = blurry(week(HOURS, [[0, 9, 10, name], [1, 13, 14, 'Statistics']])); page.bits.find((b) => b.text === name).sure = sure; const [c] = Isk.readTimetable(page).classes; return `${c.subject}${c.sure ? '' : '?'}`; };
  assert.deepEqual(['Araling Palipaam', 'Crsthe Writing 2', 'Scimce', 'Soil Chemistry', 'College Algebra', 'Animation 20:30', 'Digital Logic 15:15'].map((name) => read(name)), ['Araling Panlipunan?', 'Creative Writing 2?', 'Science', 'Soil Chemistry', 'College Algebra', 'Animation 2D/3D', 'Digital Logic?']);
  // Known words only: it depends on how well they were read.
  assert.deepEqual([read('World Regions', 40), read('World Regions', 80), read('E3 ROTC')], ['World Religions?', 'World Regions', 'E3 ROTC?']);
});

test('what nobody could read in a blurry picture is asked for, not made up', () => {
  const page = blurry(week(HOURS, [[0, 7, 8, 'Biology', 'Rm 201'], [2, 7, 8, 'Xqd', 'Rm 201'], [1, 13, 15, 'Statistics'], [4, 9, 10, 'Vrte']]));
  page.bits.forEach((b) => { if (/^(Xqd|Vrte)$/.test(b.text)) b.sure = 8; });
  const { classes, missed } = Isk.readTimetable(page);
  assert.deepEqual(plain(classes), ['Biology 1 07:00-08:00 Rm 201', 'Statistics 2 13:00-15:00']);
  assert.deepEqual(missed.map((m) => `${m.days} ${m.start}-${m.end} ${m.room}`).sort(), ['3 07:00-08:00 Rm 201', '5 09:00-10:00 ']);
});

/** Draws words [text, x, y, size of a dot] and lines [x, y, width, height] on white. Then each pixel is spread over its neighbours, three times. */
function drawn(w, h, words, lines, blur) {
  const LETTERS = { A: '01110 10001 10001 11111 10001 10001 10001', E: '11111 10000 10000 11110 10000 10000 11111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110', L: '10000 10000 10000 10000 10000 10000 11111', M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100' };
  let gray = new Float32Array(w * h).fill(255);
  const box = (x, y, wide, high) => { for (let v = y; v < y + high; v++) gray.fill(0, v * w + x, v * w + x + wide); };
  for (const [text, x, y, dot = 2] of words) [...text].forEach((c, i) => c !== ' ' && LETTERS[c].split(' ').forEach((row, r) => [...row].forEach((on, k) => on === '1' && box(x + (i * 6 + k) * dot, y + r * dot, dot, dot))));
  lines.forEach((l) => box(...l));
  for (let n = 0; n < blur * 6; n++) { // the neighbours to the left and right, then above and below
    const step = n % 2 ? w : 1, last = n % 2 ? h - 1 : w - 1, out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const at = n % 2 ? Math.floor(i / w) : i % w; out[i] = (gray[i] * 2 + gray[at ? i - step : i] + gray[at < last ? i + step : i]) / 4; }
    gray = out;
  }
  const px = new Uint8Array(w * h * 3);
  gray.forEach((v, i) => px.fill(v, i * 3, i * 3 + 3));
  return px;
}

test('a blurry table keeps its boxes and its whole words', () => {
  const tools = {}, words = [['MONTH', 30, 24], ['TITLE', 190, 24], ['HOTEL', 340, 24], ['ATOM', 30, 74], ['SOME HAM', 190, 74], ['THIS', 340, 74], ['MATH', 30, 124], ['LINE', 190, 124], ['TEST SET', 340, 124]];
  const lines = [...[10, 60, 110, 160].map((y) => [10, y, 460, 1]), ...[10, 170, 320, 470].map((x) => [x, 10, 1, 151])];
  Isk.pictureTools(tools);
  for (const blur of [0, 1, 3]) {
    const page = tools.prepare(drawn(480, 172, words, lines, blur), 480, 172), k = page.scale;
    assert.equal(page.soft > 0.235, blur > 1, `softness ${page.soft}`);
    const found = page.pieces.map((p) => { const i = words.findIndex(([text, x, y]) => Math.abs(p.x0 / k - x) < 5 && Math.abs(p.x1 / k - (x + text.length * 12 - 4)) < 5 && Math.abs(p.y0 / k - y) < 5); return i < 0 ? 'cut' : words[i][0]; });
    assert.deepEqual(found.sort(), words.map((w) => w[0]).sort());
    assert.equal(new Set(page.pieces.map((p) => p.letters[0].area)).size, 9); // each word in a box of its own
  }
});

test('small print that touches the lines of a blurry table does not open its boxes', () => {
  const tools = {}, x = [10, 170, 320, 470], y = [10, 70, 130, 190], names = [['MONTH', 'TITLE', 'HOTEL'], ['ATOM', 'SOME', 'THIS'], ['MATH', 'LINE', 'TEST']];
  const words = names.flatMap((row, r) => row.map((t, c) => [t, (x[c] + x[c + 1]) / 2 - t.length * 6, (y[r] + y[r + 1]) / 2 - 7])), lines = [...y.map((v) => [10, v, 460, 1]), ...x.map((v) => [v, 10, 1, 181])];
  Isk.pictureTools(tools);
  for (const gap of [1, 2]) {
    // A code in the upper left corner of every box, and a room in the lower right one.
    const small = names.flatMap((row, r) => row.flatMap((_, c) => [['LEAST', x[c] + 1 + gap, y[r] + 1 + gap, 1], ['NINTH', x[c + 1] - 30 - gap, y[r + 1] - 8 - gap, 1]]));
    const page = tools.prepare(drawn(480, 202, [...words, ...small], lines, 3), 480, 202), k = page.scale;
    const areas = words.map(([text, wx, wy]) => { const p = page.pieces.find((o) => Math.abs((o.x0 + o.x1) / 2 / k - (wx + text.length * 6 - 2)) < 12 && Math.abs((o.y0 + o.y1) / 2 / k - (wy + 7)) < 8); return p ? p.letters[0].area : text; });
    assert.equal(new Set(areas).size, 9, `${gap} from the lines`);
    assert.ok(areas.every((a) => typeof a === 'number'), areas.join(' '));
  }
});

test('white writing on small dark labels of a blurry picture', () => {
  const tools = {}, w = 560, h = 240, heads = ['MON', 'TEST', 'HAT', 'SAT', 'MOTH'].map((t, i) => [t, 30 + i * 105, 22]), rows = [['MATH', 26, 70], ['ATOM', 131, 70], ['SOIL', 236, 70], ['LESS', 341, 70], ['MOON', 446, 70], ['TITLE', 26, 110], ['HOTEL', 236, 110], ['LINE', 446, 110], ['SOME', 131, 150], ['THIS', 341, 150]];
  const dark = drawn(w, h, rows, heads.map(([t, x, y]) => [x - 7, y - 7, t.length * 12 + 12, 28]), 3), white = drawn(w, h, heads, [], 3);
  Isk.pictureTools(tools);
  const page = tools.prepare(dark.map((v, i) => Math.min(255, v + 255 - white[i])), w, h), k = page.scale;
  for (const [text, x, y] of [...heads, ...rows]) assert.ok(page.pieces.some((p) => Math.abs(p.x0 / k - x) < 6 && Math.abs(p.x1 / k - (x + text.length * 12 - 2)) < 6 && Math.abs((p.y0 + p.y1) / 2 / k - (y + 7)) < 8), text);
});

test('a dark strip that the noise of a small picture tears into layers is still found', () => {
  const tools = {}, w = 520, h = 390, heads = [['TITLE', 20, 42], ['ROOM', 200, 42], ['HOTEL', 380, 42]], px = drawn(w, h, [...heads, ['ATOM', 20, 90], ['MATH', 200, 90], ['THIS', 380, 90], ['LESS', 20, 130], ['SOIL', 200, 130], ['MOON', 380, 130]].map(([t, x, y]) => [t.replace(/R/g, 'H'), x, y]), [], 1);
  // White writing on dark red, and every few rows a little brighter or darker.
  for (let y = 32; y < 68; y++) for (let x = 6; x < w - 6; x++) for (let c = 0; c < 3; c++) { const i = (y * w + x) * 3 + c, paper = [130, 34, 34][c] + Math.round(9 * Math.sin(y * 1.45)); px[i] = 255 - (255 - paper) * px[i] / 255; }
  Isk.pictureTools(tools);
  const page = tools.prepare(px, w, h), k = page.scale;
  for (const [text, x] of heads) {
    const piece = page.pieces.find((p) => Math.abs(p.x0 / k - x) < 5 && Math.abs(p.x1 / k - (x + text.length * 12 - 4)) < 5 && p.y0 / k < 60), place = piece && page.areas.find((a) => a.id === piece.area);
    assert.ok(place && place.y0 / k > 22 && place.y1 / k < 78, text);
  }
});

test('the round ends of coloured boxes are not taken for letters', () => {
  const tools = {}, w = 620, h = 300, names = ['THIS', 'MATH', 'LESS', 'SOIL', 'MOON', 'TITLE'], places = [0, 1, 2].flatMap((c) => [0, 1, 2, 3].map((r) => [20 + c * 200, 60 + r * 58]));
  const words = [['MON', 90, 20], ['TEST', 284, 20], ['ATOM', 484, 20]], inside = places.map(([x, y], i) => [names[i % 6], x + 90 - names[i % 6].length * 6, y + 13]);
  // Boxes of 180 x 40 that end in half circles, dark green with white words. All of it blurred, with the grain of a photo.
  const rows = places.flatMap(([x, y]) => Array.from({ length: 40 }, (_, r) => { const cut = Math.round(20 - Math.sqrt(400 - (r - 19.5) ** 2)); return [x + cut, y + r, 180 - 2 * cut, 1]; }));
  const [heads, boxes, white] = [[words, []], [[], rows], [inside, []]].map(([texts, lines]) => drawn(w, h, texts, lines, 3)), px = new Uint8Array(w * h * 3);
  let seed = 7;
  const grain = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < px.length; i++) { const paper = heads[i], box = [36, 120, 84][i % 3], shade = paper * boxes[i] / 255 + box * (1 - boxes[i] / 255); px[i] = Math.max(0, Math.min(255, shade * white[i] / 255 + 255 * (1 - white[i] / 255) + (grain() + grain()) * 9)); }
  Isk.pictureTools(tools);
  const page = tools.prepare(px, w, h);
  assert.ok(page.tall / page.scale > 12 && page.tall / page.scale < 24, `letters ${page.tall / page.scale} high`);
  assert.ok(page.soft > 0.2, `softness ${page.soft}`);
});

test('a page without classes gives none', () => {
  const { classes } = Isk.readTimetable(picture([['The Philippine Revolution began in August 1896.', 20, 40], ['It was led by the Katipunan.', 20, 70], ['Andres Bonifacio was its leader.', 20, 100]]));
  assert.deepEqual(classes, []);
});

test('names that could be misread versions of each other', () => {
  assert.ok(Isk.looksLike('Understanding the Self', 'Understandlng the Self'));
  assert.ok(!Isk.looksLike('Math 101', 'Math 102'));
  assert.ok(!Isk.looksLike('Physics', 'Physical Education'));
});

/** Runs js/reading/words.js with a made-up engine, which reads the letters of a piece from left to right and is sure of real words only.
 *  A piece can also have `says`: what the engine makes of it at a certain size. */
async function letters(pieces, colour, network) {
  let seen = '';
  class TessBaseAPI { Init() { return 0; } SetVariable() {} SetImageFile() {} Recognize() {} GetTSVText() { return ['5', 1, 1, 1, 1, 1, 0, 0, 40, 20, /^([SMTWF]|MWF|MONDAY|Biology|History|man|IT|211|IT 211)$/.test(seen) ? 95 : 20, seen].join('\t'); } }
  const tools = {
    prepare: () => ({ w: 400, h: 400, scale: 1, tall: 14, ink: new Uint8Array(160000), marks: new Int32Array(160000), taken: new Set(), letters: [], pieces, areas: [], colour, soft: 0.1 }),
    cut: (page, piece, size) => { seen = piece.says ? piece.says(size, piece) : [...piece.letters].sort((a, b) => a.x0 - b.x0).map((l) => l.is).join(''); return { w: 1, h: 1, px: new Uint8Array(1), toPage: (x, y) => [piece.x0 + x, piece.y0 + y] }; },
  };
  if (network) Object.assign(tools, { letterChances: () => null, understand: () => { const said = network.shift(); return { others: [], words: [{ text: said.text, from: 0, to: 1 }], ...said }; } });
  Isk.wordTools(tools);
  await tools.start(async () => ({ FS: { writeFile() {} }, TessBaseAPI }), null, null, null);
  return tools.read(null, 400, 400, null, null).bits;
}
const written = (text, x, y, area = 0) => ({ x0: x, y0: y, x1: x + text.length * 8, y1: y + 14, area, letters: [...text].map((is, i) => ({ is, x0: x + i * 8, x1: x + i * 8 + 7, y0: y, y1: y + 14 })) });

/* ------------------------------------------------------------------ */
/* From letters to words, for blurry pictures                          */
/* ------------------------------------------------------------------ */

const sense = {};
Isk.senseTools(sense);
sense.learnWords([...Isk.SUBJECT_WORDS]);

/** What js/reading/letters.js says about a line. `doubt` holds what else a letter could be: { 0: { 0: 0.6 } } makes the first one a zero, with a chance of 0.6. */
function chances(text, doubt = {}) {
  const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!"#%&\'()*+,-./:;=?@[]_|ñÑé• ', N = letters.length + 1, T = text.length * 3 + 2, chance = new Float32Array(T * N).fill(1e-7);
  for (let t = 0; t < T; t++) {
    const at = Math.floor((t - 1) / 3), other = Object.entries(doubt[at] || {}), on = t > 0 && (t - 1) % 3 < 2 && at < text.length;
    if (!on) { chance[t * N] = 0.999; continue; }
    chance[t * N + letters.indexOf(text[at]) + 1] = 0.999 - other.reduce((sum, [, p]) => sum + p, 0);
    for (const [c, p] of other) chance[t * N + letters.indexOf(c) + 1] = p;
  }
  return { T, N, chance, letters };
}

test('clear letters stay as they are, and are sure', () => {
  for (const text of ['Capstone Project and Research 2', '8:30 AM - 10:00 AM', 'MTH', 'IT413', 'Ms. Domingo', 'Rm 204', 'TBA', '7:30-8:30']) {
    const read = sense.understand(chances(text));
    assert.equal(read.text, text);
    assert.ok(read.sure >= 55, `${text}: ${read.sure}`);
    assert.equal(read.words.map((w) => w.text).join(' '), text);
    assert.ok(read.words.every((w, i, all) => w.from <= w.to && w.to <= 1 && (!i || w.from >= all[i - 1].from)));
  }
});

test('in a blurry line, what makes sense counts', () => {
  assert.equal(sense.understand(chances('0:30 AM', { 0: { 8: 0.4 } })).text, '8:30 AM'); // no class starts at 0:30
  assert.equal(sense.understand(chances('12115 - 1:45 PM')).text, '12:15 - 1:45 PM'); // the colon looks like a 1
  assert.equal(sense.understand(chances('5 8:00 AM', { 0: { S: 0.2 } })).text, 'S 8:00 AM'); // Saturday, not five
  assert.equal(sense.understand(chances('Doming0', { 6: { o: 0.2 } })).text, 'Domingo');
  assert.equal(sense.understand(chances('Rnathematics', { 0: { M: 0.02 }, 1: { a: 0.02 } })).text.slice(-9), 'thematics');
});

test('blurry days are read in all the ways that schools write them', () => {
  const read = (text, doubt) => sense.understand(chances(text, doubt)).text;
  for (const text of ['Daily', 'DAILY', 'Everyday', 'MoWe', 'TuTh', 'MoWeFr', 'TuThFr', 'MoTuWeThFr', 'MoTh', 'TuFr', 'Mo', 'Fr']) assert.equal(read(text), text);
  assert.equal(read('MoVe', { 2: { W: 0.3 } }), 'MoWe');
  assert.equal(read('TuIh', { 2: { T: 0.35 } }), 'TuTh');
  assert.equal(read('0aily', { 0: { D: 0.3 } }), 'Daily');
});

test('a time that could be another one is not called sure', () => {
  const read = sense.understand(chances('8:00 AM', { 0: { 9: 0.45 } }));
  assert.ok(read.sure < 50, String(read.sure));
  assert.deepEqual([read.text, ...read.others].sort(), ['8:00 AM', '9:00 AM']);
  // Next to the end of the class one of them fits better, but that is no proof.
  assert.ok(sense.understand(chances('8:00 - 9:30 AM', { 0: { 9: 0.45 } })).sure < 55);
  assert.equal(sense.understand(chances(' - ')), null);
});

test('in a blurry lesson, English words count and the place in a sentence', () => {
  require('../vendor/english.js');
  sense.openWordList(new Uint8Array(gunzipSync(Buffer.from(Isk.vendor.english, 'base64'))));
  const words = (text, doubt) => sense.understandText(chances(text, doubt)), said = (text, doubt) => words(text, doubt).map((w) => w.text).join(' ');
  for (const text of ['The hydrosphere is 71% water (H2O).', '1. What is the rock cycle?', 'Ang bayan ng San Juan, 1896', 'Mitosis - cell division']) assert.equal(said(text), text);
  assert.equal(said('photosynthesls', { 12: { i: 0.2 } }), 'photosynthesis');
  assert.equal(said('the rnantle', { 4: { m: 0.02 } }), 'the rnantle'); // two letters are not one
  assert.deepEqual(words('volcano xqzvt 1991').map((w) => w.known), [true, false, true]);
  assert.ok(words('volcano').every((w) => w.sure > 90 && w.from < 0.1 && w.to > 0.9));
  // A blurry "s" looks like an "S". Inside a sentence it is a small one, at its start it is not.
  assert.equal(said('The Sun shines on Small plants', { 4: { s: 0.02 }, 18: { s: 0.3 } }), 'The Sun shines on small plants');
  assert.equal(said('Plants need it. small ones too', { 16: { S: 0.4 } }), 'Plants need it. Small ones too');
});

test('a blurry page is for the network, and its lines are told apart', () => {
  const texts = ['THE MOON IS SMALL', 'IT HAS NO SOIL', 'NO SOLE MAN IS THE TALLEST', 'THESE HOTELS SHINE', 'LESS IS MOST'], tools = { knowsEnglish: () => true, clearness: () => 0.9, letterChances: () => ({}), understandText: () => [{ text: 'line', sure: 90, from: 0, to: 1 }] };
  const page = (step, blur) => [drawn(420, 40 + step * 5, texts.map((t, i) => [t, 20, 20 + i * step]), [], blur), 420, 40 + step * 5];
  Isk.pictureTools(tools);
  Isk.wordTools(tools);
  for (const blur of [0, 1]) assert.equal(tools.prepare(...page(22, blur), 'either').forNetwork, false);
  // Lines that stand close together touch each other when they are blurry, and long ones fall apart.
  for (const [step, blur] of [[26, 3], [22, 5], [20, 4], [20, 5], [19, 3], [19, 4]]) {
    const { lines, w, clear } = tools.readPage(...page(step, blur)), k = w / 420;
    assert.equal(clear, 0.9);
    assert.deepEqual(lines.map((l) => texts.findIndex((t, i) => Math.abs(l.foot / k - (34 + i * step)) < 4 && Math.abs(l.words[0].x0 / k - 20) < 4 && Math.abs(l.words[0].x1 / k - (16 + t.length * 12)) < 4)), [0, 1, 2, 3, 4], `${step} ${blur}`);
  }
});

test('a page that is upside down is turned, also when its letters look rather clear that way', () => {
  // A line of T has its ink at the top. The made-up network tells by that, but it is not much clearer the right way up. On its side, nothing is clear.
  const lean = (gray, wide) => { const ink = [0, 0]; gray.forEach((v, i) => { ink[i < wide * 24 ? 0 : 1] += 255 - v; }); return ink[0] / ink[1]; };
  const lines = Array.from({ length: 9 }, (_, i) => [4, 5, 3, 6].map((n, k) => 'T'.repeat(n + ((i + k) % 3))).join(' ')), w = 420, h = 274, px = drawn(w, h, lines.map((t, i) => [t, 20, 20 + i * 26]), [], 3);
  const read = (up, down, px) => { const tools = { knowsEnglish: () => true, letterChances: lean, clearness: (c) => (c > 1.2 ? up : c < 0.8 ? down : 0.3), understandText: (c) => [{ text: c > 1 ? 'line' : 'enil', sure: 90, from: 0, to: 1 }] }; Isk.pictureTools(tools); Isk.wordTools(tools); return [...new Set(tools.readPage(px, w, h).lines.flatMap((l) => l.words.map((v) => v.text)))]; };
  for (const [up, down] of [[0.98, 0.91], [0.85, 0.6]]) for (const way of [px, px.slice().reverse()]) assert.deepEqual(read(up, down, way), ['line'], `${up} ${down}`);
});

test('day names on their side, and days as filled circles', async () => {
  const side = [...'MONDAY'].map((is, i) => { const place = { x0: 20, x1: 33, y0: 200 - i * 14, y1: 211 - i * 14 }; return { ...place, area: 1, letters: [{ is, ...place }] }; });
  assert.deepEqual((await letters([...side, written('Biology', 60, 150)])).map((b) => [b.text, b.cell, b.y0, b.y1]), [['MONDAY', 1, 130, 211], ['Biology', 0, 150, 164]]);
  // A row of letters for each class. In the first the M and the W are filled, in the second T and T.
  const row = (y) => [...'SMTWTFS'].map((s, i) => written(s, 60 + i * 30, y)), filled = [[1, 3], [2, 4]];
  const colour = (x0, y0, x1, y1, ink) => { const at = (x0 + x1) / 2 - 64, i = Math.round(at / 30), on = Math.abs(at - i * 30) < 8 && filled[y0 < 150 ? 0 : 1].includes(i); return on ? (ink ? [255, 255, 255] : [80, 70, 230]) : ink ? [90, 90, 90] : [255, 255, 255]; };
  assert.deepEqual((await letters([written('Biology', 60, 60), ...row(100), written('History', 60, 160), ...row(200)], colour)).map((b) => b.text), ['Biology', 'Mon Wed', 'History', 'Tue Thu']);
  // The letter in a filled circle was not seen: its place in the row tells which day it is.
  assert.deepEqual((await letters([written('Biology', 60, 60), ...row(100).filter((p, i) => i !== 3), written('History', 60, 160), ...row(200)], colour)).map((b) => b.text), ['Biology', 'Mon Wed', 'History', 'Tue Thu']);
  // One row alone is the top of a calendar, and stays as it is.
  assert.equal((await letters([written('Biology', 60, 60), ...row(100)], colour)).length, 8);
});

test('both readers are asked about a short row of day letters', async () => {
  const read = async (first, second) => { const [bit] = await letters([written(second, 60, 60)], null, [first]); return [bit.text, bit.sure >= 55, ...bit.others]; };
  assert.deepEqual(await read({ text: 'MF', sure: 78 }, 'MWF'), ['MWF', true, 'MF']);
  assert.deepEqual(await read({ text: 'MF', sure: 65 }, 'MWF'), ['MWF', false, 'MF']);
  assert.deepEqual(await read({ text: 'MF', sure: 95 }, 'MWF'), ['MF', true]); // it is very sure
  assert.deepEqual(await read({ text: 'MWF', sure: 70 }, 'MWF'), ['MWF', true]);
  assert.deepEqual(await read({ text: 'Math', sure: 70 }, 'MWF'), ['Math', true]); // a word is no such code
});

test('a code that looks like a small word is read once more, larger', async () => {
  const code = { ...written('mm', 60, 60), says: (size) => (size > 50 ? 'IT 211' : 'man') };
  assert.deepEqual((await letters([code, written('Biology', 60, 100)])).map((b) => b.text), ['IT 211', 'Biology']);
  // Still a small word, but with a gap in it: then both halves are read by themselves.
  const apart = written('IT 211', 60, 60);
  apart.letters = apart.letters.filter((l) => l.is !== ' ');
  apart.says = (size, piece) => (piece.letters.length === 5 ? 'man' : piece.letters.map((l) => l.is).join(''));
  assert.deepEqual((await letters([apart])).map((b) => b.text), ['IT 211']);
  // When it stays the same, that is what it says.
  assert.deepEqual((await letters([{ ...code, says: () => 'man' }])).map((b) => b.text), ['man']);
});

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

/** Lines of a PDF page: [text, x, y, size, bold]. Letters are half as wide as they are tall. */
const pdfPage = (lines, w = 600, h = 800) => ({ w, h, items: lines.map(([text, x, y, size = 11, bold = false]) => ({ text, x, y, w: text.length * size * 0.5, size, turn: 0, bold, symbol: false })) });
const brief = (blocks) => blocks.map((b) => `${b.type}${b.type === 'item' ? b.level : ''}: ${b.cells ? b.cells.join(' | ') : b.text}`);

test('a page becomes headings, whole paragraphs and lists', () => {
  const { blocks } = Isk.readPages([pdfPage([
    ['The Water Cycle', 60, 60, 22, true],
    ['Water moves between the ground, the sea and the air all the time, and this never-ending movement is', 60, 100],
    ['called the water cycle. It is driven by the heat of the sun.', 60, 114],
    ['Stages', 60, 150, 14, true],
    ['\u2022', 70, 172], ['Evaporation: liquid water turns into vapor', 84, 172],
    ['\u2022', 70, 188], ['Condensation: vapor cools and forms clouds', 84, 188],
  ])]);
  assert.deepEqual(brief(blocks), ['head: The Water Cycle', 'text: Water moves between the ground, the sea and the air all the time, and this never-ending movement is called the water cycle. It is driven by the heat of the sun.', 'head: Stages', 'item0: Evaporation: liquid water turns into vapor', 'item0: Condensation: vapor cools and forms clouds']);
});

test('two columns are read one after the other', () => {
  const left = ['A myth is an old story that people', 'told to explain how the world and', 'everything in it began. Many of', 'them have gods and goddesses.', 'They were passed on by mouth', 'long before they were written.'], right = ['A legend is a story about the origin', 'of a place, a plant or an animal.', 'It is often set in a real place, and', 'people once believed that it was', 'true. The story of Mayon is one', 'that many Filipinos know.'];
  const { blocks } = Isk.readPages([pdfPage([...left.map((t, i) => [t, 60, 100 + i * 14]), ...right.map((t, i) => [t, 330, 100 + i * 14])])]);
  const text = blocks.map((b) => b.text).join(' ');
  assert.equal(text, [...left, ...right].join(' '));
});

test('texts under each other in columns are a table', () => {
  const rows = [['Organ', 'Function'], ['Heart', 'pumps blood'], ['Lungs', 'take in oxygen'], ['Kidneys', 'clean the blood']];
  const { blocks } = Isk.readPages([pdfPage(rows.flatMap((r, i) => [[r[0], 60, 100 + i * 20, 11, !i], [r[1], 220, 100 + i * 20, 11, !i]]))]);
  assert.deepEqual(brief(blocks), rows.map((r) => `row: ${r.join(' | ')}`));
});

test('a sentence that a page or a picture cuts is one sentence', () => {
  const first = pdfPage([['Water', 60, 60, 22, true], ['The water of the sea is warmed by the sun, and a part of it rises into the air as vapor of the', 60, 100]]), second = pdfPage([['Philippine islands, where it cools and falls down again as rain in the months from June on.', 60, 60]]);
  assert.deepEqual(brief(Isk.readPages([first, second]).blocks), ['head: Water', 'text: The water of the sea is warmed by the sun, and a part of it rises into the air as vapor of the Philippine islands, where it cools and falls down again as rain in the months from June on.']);
});

test('small raised signs: the number of a note goes, while powers, letters and charges stay', () => {
  const wide = (t, size = 11) => t.length * size * 0.5, line = (y, ...parts) => { let x = 60; return parts.map(([t, up = 0, size = 11]) => { const at = [t, x, y - up, size]; x += wide(t, size) + (up ? 1 : 0); return at; }); };
  const read = (title, lines, w, h) => brief(Isk.readPages([pdfPage([[title, 60, 60, 22, true], ...lines], w, h)]).blocks).slice(1).join(' ');
  assert.equal(read('Security', line(150, ['Integrity means non-repudiation'], ['1', 4, 7], [' and authenticity.']), 960, 540), 'text: Integrity means non-repudiation and authenticity.', 'on a slide');
  assert.equal(read('Processes', [['A process is a running program, and the operating system keeps a list of all of them in its memory.', 60, 86], ...line(130, ['The state of each process is kept there too'], ['1', 4, 7], ['.']), ['1 The state is also called the context.', 60, 740, 8]]),
    'text: A process is a running program, and the operating system keeps a list of all of them in its memory. text: The state of each process is kept there too.', 'in a document, with its note');
  assert.equal(read('Areas', line(100, ['The room is 25 cm'], ['2', 4, 7], [' large and has two doors.'])), 'text: The room is 25 cm2 large and has two doors.');
  assert.equal(read('Energy', line(100, ['The energy is half of mass \u00d7 velocity'], ['2', 4, 7], [' of a thing that moves.'])), 'text: The energy is half of mass \u00d7 velocity2 of a thing that moves.');
  assert.equal(read('Presidents', line(100, ['Manuel Quezon was the 2'], ['nd', 4, 7], [' president of the country and lived in Manila.'])), 'text: Manuel Quezon was the 2nd president of the country and lived in Manila.');
  const at = 60 + wide('Some plants take in HCO');
  assert.equal(read('Plants', [['Some plants take in HCO', 60, 100], ['3', at, 103, 7], ['\u2212', at, 95, 7], ['from the water around them.', at + 8, 100]]), 'text: Some plants take in HCO3\u2212 from the water around them.');
});

test('a word that a line cuts is whole again, and what stands on every page is left out', () => {
  const [, own] = Isk.readPages([pdfPage([['Firewalls', 60, 60, 22, true], ['Rules are complex. A firewall looks at every packet that comes in, and it is a hard and com-', 60, 100],
    ['plex task to write its rules. Many offices use a well-known firewall, and a high-', 60, 114], ['speed one costs more. A high-speed network needs one that is quick as well.', 60, 128]])]).blocks;
  assert.equal(own.text, 'Rules are complex. A firewall looks at every packet that comes in, and it is a hard and complex task to write its rules. Many offices use a well-known firewall, and a high-speed one costs more. A high-speed network needs one that is quick as well.');
  const page = (n, t) => pdfPage([['Science 10 \u2013 First Quarter', 200, 30, 9], [`Lesson ${n}`, 60, 80, 18, true], [t, 60, 120], [String(n), 300, 780, 9]]);
  const all = brief(Isk.readPages([page(1, 'Magma is melted rock below the ground, and it is very hot.'), page(2, 'Lava is melted rock that has come out of a volcano.'), page(3, 'Ash is made of small pieces of rock that a volcano throws out.')]).blocks).join('\n');
  assert.doesNotMatch(all, /Quarter|: \d$/m);
  assert.equal(all.split('\n').length, 6);
  // What a picture is called says nothing without the picture.
  const heart = brief(Isk.readPages([pdfPage([['The heart', 60, 60, 22, true], ['The heart pumps the blood through the whole body, day and night, and it never takes a rest.', 60, 100], ['Figure 2. The four rooms of the heart', 60, 400, 9], ['It has four rooms, and valves between them keep the blood from flowing back to where it was.', 60, 440]])]).blocks).join(' ');
  assert.doesNotMatch(heart, /Figure/);
  assert.match(heart, /four rooms, and valves/);
});

test('text that is spread to both edges of a narrow column is read line by line', () => {
  /** Every word stands alone, with the same gap between all words of a line. */
  const spread = (lines, x, width) => lines.flatMap((t, i) => { const words = t.split(' '), gap = i === lines.length - 1 ? 3 : (width - words.join('').length * 5) / (words.length - 1); let at = x; return words.map((w) => { const one = [w, at, 100 + i * 13, 10]; at += w.length * 5 + gap; return one; }); });
  const left = ['A process is a program that runs.', 'It has memory and open files,', 'and the system switches from', 'one of them to another so fast', 'that all seem to run at once.'], right = ['The scheduler chooses which one', 'runs next. It looks at how long', 'each of them has been waiting', 'and at how important it is', 'for the user of the computer.'];
  for (const width of [150, 165, 190]) assert.deepEqual(brief(Isk.readPages([pdfPage([['Processes', 60, 60, 20, true], ...spread(left, 60, width), ...spread(right, 84 + width, width)])]).blocks), ['head: Processes', `text: ${left.join(' ')}`, `text: ${right.join(' ')}`], String(width));
});

test('a bold name that a line cuts is one name', () => {
  const page = pdfPage([['Memory', 60, 60, 20, true]]), put = (y, ...parts) => { let x = 60; for (const [t, bold = false] of parts) { page.items.push({ text: t, x, y, w: t.length * 5, size: 10, turn: 0, bold, symbol: false }); x += t.length * 5; } };
  put(100, ['Every process has memory of its own, and all that it can reach is called its '], ['address', true]);
  put(113, ['space', true], [', which nobody else can use. The system keeps a list of them, the '], ['process list', true], ['.']);
  assert.deepEqual(Isk.readPages([page]).blocks[1].marks, ['address space', 'process list']);
});

test('the paragraphs of a cell are entries, or one text', () => {
  assert.equal(Isk.inEntries(['Branding', 'Packaging', 'Quality']), '\u2022 Branding \u2022 Packaging \u2022 Quality');
  assert.equal(Isk.inEntries(['Price tactics', 'Price-setting', 'Allowances for', 'distributors']), '\u2022 Price tactics \u2022 Price-setting \u2022 Allowances for distributors');
  assert.equal(Isk.inEntries(['source', 'address']), 'source address', 'a narrow column');
  assert.equal(Isk.inEntries(['The goods or services that', 'a business offers.']), 'The goods or services that a business offers.');
  assert.equal(Isk.inEntries(['It is the price that', 'buyers pay.', 'It can change.']), 'It is the price that buyers pay. It can change.');
  assert.equal(Isk.inEntries(['\u2022 One', '\u2022 Two']), '\u2022 One \u2022 Two');
});

/* ------------------------------------------------------------------ */
/* What is drawn on a page                                             */
/* ------------------------------------------------------------------ */

const OPS = { save: 1, restore: 2, transform: 3, constructPath: 4, stroke: 5, fill: 6, endPath: 7, moveTo: 8, lineTo: 9, curveTo: 10, closePath: 11, rectangle: 12, paintFormXObjectBegin: 13, paintFormXObjectEnd: 14, closeStroke: 15, fillStroke: 16, eoFillStroke: 17, closeFillStroke: 18, closeEOFillStroke: 19, eoFill: 20 };
/** What PDF.js tells about lines [x0, y0, x1, y1] and round dots [x, y]. They are counted from the top here, and from the foot of the page there. */
function drawing(lines, dots = []) {
  const fnArray = [], argsArray = [], put = (fn, args = null) => { fnArray.push(fn); argsArray.push(args); };
  for (const [x0, y0, x1, y1] of lines) { put(OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [x0, 800 - y0, x1, 800 - y1]]); put(OPS.stroke); }
  for (const [x, y0] of dots) { const y = 800 - y0, r = 2; put(OPS.constructPath, [[OPS.moveTo, ...Array(4).fill(OPS.curveTo)], [x + r, y, x + r, y + r, x, y + r, x, y + r, x - r, y + r, x - r, y, x - r, y, x - r, y - r, x, y - r, x, y - r, x + r, y - r, x + r, y, x + r, y]]); put(OPS.fill); }
  return { fnArray, argsArray };
}
const withLines = (page, lines, dots) => Isk.withDrawn(OPS, drawing(lines, dots), [1, 0, 0, -1, 0, 800], page);
/** The lines of a table, from the edges of its columns and rows. */
const box = (xs, ys) => [...ys.map((y) => [xs[0], y, xs[xs.length - 1], y]), ...xs.map((x) => [x, ys[0], x, ys[ys.length - 1]])];

test('a cell of a table with lines keeps all of its lines', () => {
  const words = [['Firewall types', 60, 40, 18, true], ['Type', 66, 78, 11, true], ['Meaning', 186, 78, 11, true],
    ['Stateful', 66, 112], ['remembers the connections that it let', 186, 98], ['through and drops packets that belong to', 186, 112], ['none of them', 186, 126],
    ['Packet filter', 66, 150], ['looks at one packet after the other', 186, 150]];
  const { blocks } = Isk.readPages([withLines(pdfPage(words), box([60, 180, 420], [64, 84, 134, 158]))]);
  assert.deepEqual(brief(blocks), ['head: Firewall types', 'row: Type | Meaning', 'row: Stateful | remembers the connections that it let through and drops packets that belong to none of them', 'row: Packet filter | looks at one packet after the other']);
  assert.ok(blocks.slice(1).every((b) => b.drawn));
  // One piece of text that runs through several cells is cut where the line is.
  const page = pdfPage([['Mode', 66, 78], ['Mean', 66, 98]]);
  page.items.push({ text: 'Often   Seldom', x: 190, y: 78, w: 170, size: 11, turn: 0, bold: false, symbol: false }, { text: 'Sum     Count', x: 190, y: 98, w: 160, size: 11, turn: 0, bold: false, symbol: false });
  assert.deepEqual(withLines(page, box([60, 180, 280, 380], [64, 84, 104])).items.map((i) => [i.text.trim(), i.cell]), [['Mode', 0], ['Mean', 3], ['Often', 1], ['Seldom', 2], ['Sum', 4], ['Count', 5]]);
});

test('a box beside the text is not mixed into it', () => {
  const left = ['The revolution began in 1896, when the', 'secret society was found out by the', 'government. Its members tore their tax', 'papers as a sign that they were free,', 'and the first battles followed within', 'a week in the towns near Manila.'], side = [['Philippine Revolution', 8], ['Date', 7], ['1896 to 1898', 7], ['Place', 7], ['Philippines', 7]];
  const page = pdfPage([['The Revolution', 60, 60, 22, true], ...left.map((t, i) => [t, 60, 100 + i * 14]), ...side.map(([t, size], i) => [t, 330, 104 + i * 14, size])]);
  assert.deepEqual(brief(Isk.readPages([withLines(page, box([320, 520], [90, 180]))]).blocks), ['head: The Revolution', `text: ${left.join(' ')}`]);
});

test('a line under some words is no table, and a drawn dot is the dot of a list', () => {
  const text = [['See our page for more about the water cycle and the', 60, 100], ['weather of the islands in the rainy season.', 60, 114]];
  assert.deepEqual(brief(Isk.readPages([withLines(pdfPage(text), [[60, 102, 200, 102], [60, 116, 160, 116]])]).blocks), ['text: See our page for more about the water cycle and the weather of the islands in the rainy season.']);
  const plant = [['Parts of a plant', 60, 50, 18, true], ['Roots take in water from the soil', 80, 90], ['Leaves make food out of light', 80, 106], ['The stem carries water up to the leaves', 80, 122]];
  assert.deepEqual(brief(Isk.readPages([withLines(pdfPage(plant), [], [[70, 87], [70, 103], [70, 119]])]).blocks), ['head: Parts of a plant', 'item0: Roots take in water from the soil', 'item0: Leaves make food out of light', 'item0: The stem carries water up to the leaves']);
  // Where nothing can be a table or a list, a page is not looked through.
  assert.equal(Isk.mayHaveDrawn(pdfPage([['One line of a text that goes on', 60, 100], ['and on without any table in it.', 60, 114]]).items), false);
  assert.equal(Isk.mayHaveDrawn(pdfPage([['Type', 60, 100], ['Meaning', 260, 100], ['LAN', 60, 120], ['one building', 260, 120]]).items), true);
});

/* ------------------------------------------------------------------ */
/* Scans                                                               */
/* ------------------------------------------------------------------ */

/** A line as the letter reader gives it: words of 12 pixels a letter, 30 tall. A word can be [text, x, height, sureness]. */
function read(x, y, text, { size = 40, first = null } = {}) {
  const step = size * 0.45, words = [];
  if (first) words.push({ text: first.text, sure: first.sure, x0: x - first.back, x1: x - first.back + first.wide, y0: y - (first.up || first.tall), y1: y - (first.up ? first.up - first.tall : 0), stroke: 0.1 });
  for (const m of text.matchAll(/\S+/g)) { const small = !/[A-Zbdfhklt0-9]/.test(m[0]); words.push({ text: m[0], sure: 95, x0: Math.round(x + m.index * step), x1: Math.round(x + (m.index + m[0].length) * step - 3), y0: Math.round(y - size * (small ? 0.52 : 0.77)), y1: y, stroke: 0.1 }); }
  return { size, foot: y, slope: 0, dot: -1, words };
}
const scan = (lines, cells = []) => ({ w: 1800, h: 2300, lines, cells });

test('list signs that were read as letters are list signs again', () => {
  const sign = (text) => ({ text, sure: 85, back: 70, wide: 20, tall: 21, up: 24 });
  const { blocks } = Isk.readPages(Isk.scannedPages([scan([
    read(160, 200, 'Parts of a Computer', { size: 80 }),
    read(210, 320, 'Hardware is what you can touch', { first: sign('e') }), read(210, 380, 'Software is a set of programs', { first: sign('m') }), read(210, 440, 'A user is a person who works with it', { first: sign('=') }),
    read(160, 560, 'A computer needs all three of them.'),
  ])]));
  assert.deepEqual(brief(blocks), ['head: Parts of a Computer', 'item0: Hardware is what you can touch', 'item0: Software is a set of programs', 'item0: A user is a person who works with it', 'text: A computer needs all three of them.']);
});

test('a number that looks like a letter is a number between others, not in front of a name', () => {
  const read2 = (lines) => Isk.readPages(Isk.scannedPages([scan(lines.map((t, i) => read(160, 200 + i * 90, t)))])).blocks.map((b) => `${b.marker || ''} ${b.text}`.trim());
  assert.deepEqual(read2(['4. What is a volcano?', 'S. What is magma?', '6. Name two of them.']), ['4. What is a volcano?', '5. What is magma?', '6. Name two of them.']);
  assert.deepEqual(read2(['S. Freud wrote about dreams.']), ['S. Freud wrote about dreams.']);
});

test('a little picture in front of a heading is left out', () => {
  const { blocks } = Isk.readPages(Isk.scannedPages([scan([
    read(300, 200, 'What is It', { size: 60, first: { text: '&', sure: 5, back: 170, wide: 110, tall: 130 } }),
    read(160, 300, 'Earth is the only planet that is known to have life on it, and it has liquid water.'),
  ])]));
  assert.equal(blocks[0].text, 'What is It');
});

test('a table that is drawn with lines keeps its cells', () => {
  const cells = [], put = [], texts = [['Term', 'Meaning'], ['Mean', 'the sum of all values divided by how many there are'], ['Mode', 'the value that appears most often']];
  texts.forEach((r, i) => [[160, 498], [502, 1600]].forEach(([x0, x1], c) => { cells.push({ x0, y0: 300 + i * 82, x1, y1: 378 + i * 82 }); put.push(read(x0 + 20, 355 + i * 82, r[c])); }));
  const { blocks } = Isk.readPages(Isk.scannedPages([scan([read(160, 200, 'Statistics', { size: 80 }), ...put], cells)]));
  assert.deepEqual(brief(blocks), ['head: Statistics', ...texts.map((r) => `row: ${r.join(' | ')}`)]);
});

test('odd measures do not stop the work', () => {
  const broken = { size: 40, foot: 100, slope: 0, dot: -1, words: [{ text: 'hello', sure: 90, x0: 10, x1: 80, y0: 100, y1: 100, stroke: 0 }] };
  assert.doesNotThrow(() => Isk.readPages(Isk.scannedPages([scan([broken, { ...broken, size: 0 }, { ...broken, foot: NaN }])])));
  assert.deepEqual(Isk.readPages(Isk.scannedPages([scan([])])).blocks, []);
  assert.deepEqual(Isk.readPages(Isk.scannedPages([])).blocks, []);
});

/* ------------------------------------------------------------------ */
/* PowerPoint and Word                                                 */
/* ------------------------------------------------------------------ */

const files = (list) => Object.fromEntries(Object.entries(list).map(([name, text]) => [name, new TextEncoder().encode(text)]));
const p = (text, props = '') => `<a:p>${props}<a:r><a:t>${text}</a:t></a:r></a:p>`;
const shape = (type, y, ...lines) => `<p:sp><p:nvSpPr><p:nvPr><p:ph type="${type}"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="${y}"/><a:ext cx="9000" cy="1000"/></a:xfrm></p:spPr><p:txBody>${lines.join('')}</p:txBody></p:sp>`;
const slide = (...inside) => `<p:sld><p:cSld><p:spTree>${inside.join('')}</p:spTree></p:cSld></p:sld>`;
const rels = (list) => `<Relationships>${Object.entries(list).map(([id, target]) => `<Relationship Id="${id}" Target="${target}"/>`).join('')}</Relationships>`;

test('slides in their order, with titles, levels, tables and SmartArt', () => {
  const { blocks } = Isk.readPptx(files({
    'ppt/presentation.xml': '<p:presentation><p:sldIdLst><p:sldId id="1" r:id="rId2"/><p:sldId id="2" r:id="rId1"/></p:sldIdLst></p:presentation>',
    'ppt/_rels/presentation.xml.rels': rels({ rId1: 'slides/slide1.xml', rId2: 'slides/slide2.xml' }),
    'ppt/slides/slide2.xml': slide(shape('body', 2000, p('Nucleus &#8211; holds the DNA'), p('It is round', '<a:pPr lvl="1"/>')), shape('title', 100, p('Parts of the Cell')), shape('sldNum', 9000, p('7'))),
    'ppt/slides/slide1.xml': slide(shape('title', 100, p('Kinds of Cells')), '<p:graphicFrame><p:xfrm><a:off x="0" y="3000"/><a:ext cx="1" cy="1"/></p:xfrm><a:graphic><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Plant cell</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>has a cell wall</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphic></p:graphicFrame>', '<p:graphicFrame><p:xfrm><a:off x="0" y="5000"/><a:ext cx="1" cy="1"/></p:xfrm><a:graphic><dgm:relIds r:dm="rId5"/></a:graphic></p:graphicFrame>'),
    'ppt/slides/_rels/slide1.xml.rels': rels({ rId5: '../diagrams/data1.xml' }),
    'ppt/diagrams/data1.xml': `<dgm:dataModel><dgm:ptLst><dgm:pt modelId="0" type="doc"/><dgm:pt modelId="1"><dgm:t>${p('Prokaryotic')}</dgm:t></dgm:pt><dgm:pt modelId="2"><dgm:t>${p('Eukaryotic')}</dgm:t></dgm:pt></dgm:ptLst><dgm:cxnLst><dgm:cxn srcId="0" destId="2" srcOrd="1"/><dgm:cxn srcId="0" destId="1" srcOrd="0"/></dgm:cxnLst></dgm:dataModel>`,
  }));
  assert.deepEqual(brief(blocks), ['head: Parts of the Cell', 'item0: Nucleus \u2013 holds the DNA', 'item1: It is round', 'head: Kinds of Cells', 'row: Plant cell | has a cell wall', 'item0: Prokaryotic', 'item0: Eukaryotic']);
  assert.deepEqual(blocks.map((b) => b.page), [1, 1, 1, 2, 2, 2, 2]);
});

test('a Word file with headings, bold terms and a list', () => {
  const w = (text, props = '', run = '') => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}<w:r>${run && `<w:rPr>${run}</w:rPr>`}<w:t>${text}</w:t></w:r></w:p>`;
  const { blocks } = Isk.readDocx(files({
    'word/styles.xml': '<w:styles><w:style w:styleId="H1"><w:name w:val="heading 1"/></w:style></w:styles>',
    'word/document.xml': `<w:document><w:body>${w('Osmosis', '<w:pStyle w:val="H1"/>')}<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Solvent</w:t></w:r><w:r><w:t xml:space="preserve"> is what dissolves another substance.</w:t></w:r></w:p>${w('Salt water', '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="3"/></w:numPr>')}</w:body></w:document>`,
  }));
  assert.deepEqual(brief(blocks), ['head: Osmosis', 'text: Solvent is what dissolves another substance.', 'item1: Salt water']);
  assert.equal(blocks[1].lead, 'Solvent');
});

/* ------------------------------------------------------------------ */
/* Reviewers                                                           */
/* ------------------------------------------------------------------ */

const head = (text, level = 1, page = 1) => ({ type: 'head', level, text, page }), text = (t, page = 1) => ({ type: 'text', level: 0, text: t, page }), item = (t, level = 0, page = 1) => ({ type: 'item', level, text: t, page }), row = (cells, bold = false) => ({ type: 'row', level: 0, text: '', cells, bold, page: 1 });
const cardsOf = (blocks, name) => Object.fromEntries(Isk.makeReviewer({ blocks }, name).cards.map((c) => [c.term, c.meaning]));

test('cards from the ways teachers write meanings', () => {
  const cards = cardsOf([
    head('Cell Transport', 1),
    item('Diffusion \u2013 the movement of particles from high to low concentration'),
    text('Osmosis is the movement of water through a membrane.'),
    head('What is a Solution?', 2), text('A mixture in which one substance is dissolved in another.'),
    head('Types of Solutions', 2), item('Isotonic'), item('Hypertonic'), item('Hypotonic'),
    text('The World Health Organization (WHO) keeps the standards.'),
    row(['Term', 'Meaning'], true), row(['Solute', 'the substance that is dissolved']),
    text('Ang selula ay ang pinakamaliit na bahagi ng buhay.'),
  ]);
  assert.equal(cards.Diffusion, 'The movement of particles from high to low concentration');
  assert.equal(cards.Osmosis, 'The movement of water through a membrane');
  assert.equal(cards.Solution, 'A mixture in which one substance is dissolved in another');
  assert.equal(cards['Types of Solutions'], 'Isotonic; Hypertonic; Hypotonic');
  assert.equal(cards.WHO, 'World Health Organization');
  assert.equal(cards.Solute, 'The substance that is dissolved');
  assert.equal(cards.Selula, 'Ang pinakamaliit na bahagi ng buhay');
});

test('a reviewer keeps the topics of the file and the words that explain them', () => {
  const file = [head('Cell Transport', 1, 1), text('Prepared by the Science Department', 1),
    head('Kinds of Transport', 2, 2), text('Cells move things in and out all the time, and they need energy only for some of it.', 2), item('Diffusion \u2013 the movement of particles from high to low concentration', 0, 2), item('Osmosis \u2013 the movement of water through a membrane', 0, 2),
    head('Kinds of Solutions', 2, 3), item('Isotonic', 0, 3), item('Hypertonic', 0, 3), item('Hypotonic', 0, 3)];
  const made = Isk.makeReviewer({ blocks: file }, 'x.pdf');
  assert.equal(made.title, 'Cell Transport');
  assert.deepEqual(made.cards.map((c) => [c.topic, c.term]), [['Kinds of Transport', 'Diffusion'], ['Kinds of Transport', 'Osmosis'], ['Kinds of Solutions', 'Kinds of Solutions']]);
  assert.equal(made.notes, '# Kinds of Transport\nCells move things in and out all the time, and they need energy only for some of it.');
});

test('the first page is a cover only if it teaches nothing', () => {
  const more = [head('Magma', 2, 2), text('Magma is melted rock below the ground.', 2)], terms = (first) => Isk.makeReviewer({ blocks: [...first, ...more] }, 'x.pdf').cards.map((c) => c.term);
  assert.deepEqual(terms([head('Earth Science', 1, 1), text('First Semester', 1), text('Department of Education', 1)]), ['Magma']);
  assert.deepEqual(terms([head('Rocks', 1, 1), item('Igneous rock \u2013 a rock that forms from cooled magma', 0, 1)]), ['Igneous rock', 'Magma']);
});

test('notes that begin at once are no cover', () => {
  const more = [head('Protection', 1, 2), text('An antivirus program finds and removes malware.', 2), head('Signs', 1, 2), text('A slow computer can be a sign of malware.', 2)], slide = { type: 'head', level: 1, text: 'Malware', page: 1, title: true };
  const kept = (first, title = head('Malware')) => { const r = Isk.makeReviewer({ blocks: [title, ...first, ...more] }, 'x.pdf'); return [...r.cards.map((c) => `${c.term}: ${c.meaning}`), ...r.notes.split('\n')].filter((l) => l && !/slow computer|antivirus|^#/i.test(l)); };
  for (const title of [head('Malware'), slide]) {
    assert.deepEqual(kept([item('Virus: A program that copies itself into other files'), item('Worm: Spreads over a network by itself')], title), ['Virus: A program that copies itself into other files', 'Worm: Spreads over a network by itself']);
    assert.deepEqual(kept([text('Virus - A program that copies itself into other files'), text('Worm - Spreads over a network by itself')], title), ['Virus: A program that copies itself into other files', 'Worm: Spreads over a network by itself']);
    assert.deepEqual(kept([item('Virus'), item('Worm'), item('Trojan')], title), ['- Virus, Worm, Trojan']);
    assert.equal(kept([item('1. Find the infected computer'), item('2. Take it off the network'), item('3. Remove the malware')], title).length, 3);
    assert.equal(kept([text('A worm spreads over the network without any help')], title).length, 1);
    assert.equal(kept([text('Malware harms computers.'), text('It spreads fast.')], title).length, 2);
    // Who made it, for whom, the school, the date, and what the lecture is about in a few words.
    assert.deepEqual(kept([text('Prepared by: Ms. Ana Cruz'), text('Information Assurance and Security 2'), text('First Semester, 2026-2027')], title), []);
    assert.deepEqual(kept([text('Operating Systems: A short introduction to processes'), text('Juan Reyes')], title), []);
    assert.deepEqual(kept([item('Bachelor of Science in Information Technology'), item('Second Semester')], title), []);
    assert.deepEqual(kept([text('Lecture 4'), text('Based on slides by Jim Kurose and Keith Ross')], title), []);
  }
});

test('objectives, quizzes, references and addresses do not become cards', () => {
  const { cards, notes } = Isk.makeReviewer({ blocks: [
    head('Photosynthesis', 1),
    head('Learning Objectives', 2), item('Explain photosynthesis \u2013 the way plants make food'),
    head('The Process', 2), text('Chlorophyll is the green pigment that takes in light.'), text('E-mail Address: teacher@school.example'), text('Telefax: 555-0100'),
    item('Which of the following is a product of photosynthesis?'), item('Oxygen', 1), item('Iron', 1), item('Salt', 1),
    head('References', 2), item('Reyes, A. \u2013 Plants of the Philippines'),
  ] }, 'plants.pdf');
  assert.deepEqual(cards.map((c) => c.term), ['Chlorophyll']);
  assert.ok(!/Reyes|Iron|Explain|555/.test(notes), notes);
});

/** The same row as it comes out of a table with lines. */
const boxed = (cells, more = {}) => ({ ...row(cells), drawn: true, ...more });

test('a table gives each row its meaning, and the other columns their names', () => {
  // The column with the definitions comes first and needs no name.
  assert.deepEqual(cardsOf([head('Philippine laws on data'), boxed(['Law', 'Year', 'Definition'], { bold: true }), boxed(['Republic Act 10173', '2012', 'Protects the personal data of people']), boxed(['Republic Act 8792', '2000', 'Makes electronic documents valid in court'])]),
    { 'Republic Act 10173': 'Protects the personal data of people. Year: 2012', 'Republic Act 8792': 'Makes electronic documents valid in court. Year: 2000' });
  // Entries of a cell are a list of their own.
  assert.deepEqual(cardsOf([head('Marketing mix'), boxed(['Category', 'Definition', 'Typical marketing decisions'], { bold: true }), boxed(['Product', 'An item that satisfies the needs of a consumer', '\u2022 Branding \u2022 Packaging \u2022 Services']), boxed(['Price', 'The amount that a customer pays', '\u2022 Price strategy \u2022 Discounts'])]),
    { Product: 'An item that satisfies the needs of a consumer', 'Product (typical marketing decisions)': 'Branding; Packaging; Services', Price: 'The amount that a customer pays', 'Price (typical marketing decisions)': 'Price strategy; Discounts' });
  // A comparison keeps all columns, and numbered stages their names.
  assert.deepEqual(cardsOf([head('Networks'), boxed(['Kind', 'Area', 'Speed'], { bold: true }), boxed(['LAN', 'one building', 'high']), boxed(['WAN', 'many countries', 'low'])]), { LAN: 'Area: one building. Speed: high', WAN: 'Area: many countries. Speed: low' });
  assert.deepEqual(cardsOf([head('Mitosis'), boxed(['Stage', 'What happens'], { bold: true }), boxed(['1. Prophase', 'The chromosomes become visible']), boxed(['2. Metaphase', 'The chromosomes line up in the middle'])]), { Prophase: 'The chromosomes become visible', Metaphase: 'The chromosomes line up in the middle' });
});

test('a table that goes on over the page, and a row that is only the name of a group', () => {
  assert.deepEqual(cardsOf([head('OSI layers'), boxed(['Layer', 'What it does'], { bold: true }), boxed(['Physical layer', 'Sends bits over the']), boxed(['', 'cable of a network'], { page: 2 }), boxed(['Layer', 'What it does'], { bold: true, page: 2 }), boxed(['Data link layer', 'Moves frames between two neighbors'], { page: 2 })]),
    { 'Physical layer': 'Sends bits over the cable of a network', 'Data link layer': 'Moves frames between two neighbors' });
  const { cards, notes } = Isk.makeReviewer({ blocks: [head('Attacks'), boxed(['Attack', 'Meaning'], { bold: true }), boxed(['Passive attacks', ''], { whole: true }), boxed(['Sniffing', 'Reading data on its way']), boxed(['Active attacks', ''], { whole: true }), boxed(['Spoofing', 'Pretending to be somebody else'])] }, 'x.pdf');
  assert.deepEqual(cards.map((c) => c.term), ['Sniffing', 'Spoofing']);
  assert.match(notes, /Passive attacks[\s\S]*Active attacks/);
});

test('the boxes at the top of a lesson log teach nothing', () => {
  for (const colon of ['', ':']) {
    const { cards, notes } = Isk.makeReviewer({ blocks: [head('Lesson log'), boxed([`School${colon}`, 'San Isidro High School', `Grade Level${colon}`, '11']), boxed([`Teacher${colon}`, 'Ana Reyes', `Learning Area${colon}`, 'Biology']), head('Cells', 2), text('Osmosis is the movement of water through a membrane.')] }, 'x.pdf');
    assert.deepEqual(cards.map((c) => c.term), ['Osmosis']);
    assert.doesNotMatch(notes, /Reyes|Isidro/);
  }
  const { cards, notes } = Isk.makeReviewer({ blocks: [head('Course outline of the class'), boxed(['Program:', 'Bachelor of Science in Information Technology']), boxed(['Institution:', 'San Isidro University']), text('Department: College of Computer Studies'), head('Programs', 2), text('Program: a set of instructions that a computer follows.')] }, 'x.pdf');
  assert.deepEqual(cards.map((c) => [c.term, c.meaning]), [['Program', 'A set of instructions that a computer follows']], 'the word itself can still be a term');
  assert.doesNotMatch(notes, /Isidro|Bachelor|Studies/);
});

test('text beside a picture is no table', () => {
  const rows = [['time the actions exactly, to produce a convincing', 'Follow through and overlapping action: the'], ['movement. The hair of a character goes on moving', 'loose parts of a body keep moving after the'], ['when the character has stopped, and this makes it', 'character has stopped.'], ['look alive. Animators draw this part last.', '']];
  const { cards, notes } = Isk.makeReviewer({ blocks: [head('Principles of animation'), ...rows.map((r) => row(r))] }, 'x.pdf');
  assert.deepEqual(cards, []);
  assert.match(notes, /The hair of a character goes on moving when the character has stopped, and this makes it look alive\./);
  assert.match(notes, /the loose parts of a body keep moving after the character has stopped\./);
});

test('semicolons between two remarks, or between two things', () => {
  assert.deepEqual(cardsOf([head('Photosystems'), item('Chlorophyll \u2013 the green pigment of plants; Takes in red and blue light')]), { Chlorophyll: 'The green pigment of plants. Takes in red and blue light' });
  assert.deepEqual(cardsOf([head('Kinds of memory'), text('RAM: Holds the data that is used now; ROM: Holds the program that starts the computer')]), { RAM: 'Holds the data that is used now', ROM: 'Holds the program that starts the computer' });
});

test('of two explanations the fuller one counts', () => {
  assert.deepEqual(cardsOf([head('Transport in cells'), item('Osmosis \u2013 movement of water'), text('Osmosis is the movement of water through a membrane from where there is little salt to where there is more.')]), { Osmosis: 'The movement of water through a membrane from where there is little salt to where there is more' });
});

test('marks that point to sources go, and the numbers of an array stay', () => {
  const cited = Isk.makeReviewer({ blocks: [head('Firewalls'), text('A firewall is a network security system that monitors traffic.[1][2] It sits between a trusted network and the internet.[3]'), text('Firewalls are either network-based or host-based.[4]')] }, 'x.pdf');
  assert.doesNotMatch(JSON.stringify([cited.cards, cited.notes]), /\[\d/);
  const code = Isk.makeReviewer({ blocks: [head('Arrays'), text('An array is a row of values that share one name.'), text('The statement scores[0] = 90; puts a value into the first place, and scores[4] is the last of five places.'), text('A loop prints scores[1], scores[2] and scores[3] one after the other.')] }, 'x.pdf');
  for (const part of ['scores[0] = 90', 'scores[4]', 'scores[1], scores[2] and scores[3]']) assert.ok(code.notes.includes(part), code.notes);
});

/** The notes and the cards, "topic > term | meaning", that a file gives. */
const made = (blocks) => { const r = Isk.makeReviewer({ blocks }, 'x.pdf'); return { cards: r.cards.map((c) => `${c.topic} > ${c.term} | ${c.meaning}`), notes: r.notes.trim() }; };

test('the parts of a topic stay under it, each with its depth', () => {
  const title = (t, page) => ({ ...head(t, 1, page), title: true });
  const { notes } = made([title('Rigging', 1), title('Parts of a rig', 2), text('A rig has a skeleton and controls that move it from pose to pose.', 2), head('Bones', 2, 2), text('Bones move the points around them, each of them with its own weight.', 2),
    head('Controls', 2, 2), text('Controls are handles that the animator pulls to move many bones at once.', 2), title('Skinning', 3), text('Skinning ties the surface of a model to its bones, so that both move together.', 3)]);
  assert.deepEqual(notes.split('\n').filter((l) => l.startsWith('#')), ['# Parts of a rig', '## Bones', '## Controls', '# Skinning'], 'the name of the whole file counts for nothing');
  // What stands below a line belongs to it, and the next line does not.
  assert.equal(made([head('Threats'), item('What an attacker wants:'), item('Money', 1), item('Data of other people', 1), item('Firewalls stop some of them.')]).notes, '# Threats\nWhat an attacker wants: money and data of other people. Firewalls stop some of them.');
  const attack = made([head('Attacks'), item('Code-injection attack: an attack in which a program runs what a user typed'), item('The attacker hides a command in a form', 1), item('It works where input is not checked', 1), item('Firewalls do not see it')]);
  assert.deepEqual(attack.cards, ['Attacks > Code-injection attack | An attack in which a program runs what a user typed']);
  assert.equal(attack.notes, '# Attacks\nCode-injection attack:\n  - The attacker hides a command in a form\n  - It works where input is not checked\nFirewalls do not see it.');
});

test('steps of a work and whole statements are no terms', () => {
  const steps = made([head('From model to motion'), item('Prepare the model'), item('Apply the scale', 1), item('Create an armature'), item('Add the bones one by one', 1), item('Test the deformations'), item('Move every bone once', 1)]);
  assert.deepEqual(steps.cards, []);
  assert.deepEqual(['Prepare', 'Create', 'Test'].map((w) => steps.notes.indexOf(w)).sort((a, b) => a - b), ['Prepare', 'Create', 'Test'].map((w) => steps.notes.indexOf(w)), 'in their order');
  const zombies = made([head('Threats'), item('Zombie systems start many attacks'), item('They hide the attacker', 1), item('They send spam', 1), item('Firewalls stop some of them')]);
  assert.deepEqual(zombies.cards, []);
  assert.match(zombies.notes, /Zombie systems start many attacks/);
});

test('talk, tasks, dates to hand something in and lists of sources teach nothing', () => {
  const { cards, notes } = made([head('Animation'), text('Zoom!'), text('Deadline: October 27, 12 PM'), text('Homework: read page 5'), text('LG.2.2. Explain why animation is important'), text('Animation is the process of creating movement.'), text('Aside: nobody knows why.'),
    head('References', 2), text('Cruz, B. (2012). Drawing for everybody.')]);
  assert.deepEqual(cards, ['Animation > Animation | The process of creating movement']);
  assert.doesNotMatch(notes, /Zoom|Deadline|Homework|LG\.2|Cruz/);
  // The page that says what will come is left out, but a short name that it explains is used later.
  const short = made([head('Middleware'), head('In this presentation', 2), item('Enterprise Application Integration (EAI)'), item('What we did'), head('Integration', 2), text('With EAI the programs of a company share what they know, and nobody types the same data twice.')]);
  assert.deepEqual(short.cards, ['Integration > EAI | Enterprise Application Integration']);
  assert.doesNotMatch(short.notes, /presentation|What we did/);
  assert.deepEqual(made([head('The heart'), text('Figure 3 shows the four rooms of the heart.'), text('It never takes a rest.')]).cards, [], 'what is said about a picture is no meaning');
});

test('what stands right under a heading can be its meaning', () => {
  const under = (title, ...lines) => made([head('Security', 1, 1), head(title, 2, 2), ...lines.map((t) => text(t, 2)), head('Backups', 2, 3), text('A backup is a second copy of the data.', 3)]).cards.slice(0, -1);
  assert.deepEqual(under('Containment', 'It is the step in which the infected computers are cut off from the others.'), ['Containment > Containment | The step in which the infected computers are cut off from the others']);
  assert.deepEqual(under('What is a firewall?', 'A wall between a network and the internet that lets only good traffic pass.'), ['What is a firewall? > Firewall | A wall between a network and the internet that lets only good traffic pass']);
  for (const other of ['It is a good idea to test it once a month.', 'This is the reason why nobody trusts it.', 'This is a picture of the first one in the country.', 'It is a program that I wrote for my class.', 'It is important for every company.']) assert.deepEqual(under('Containment', other), [], other);
  assert.deepEqual(made([head('Security'), item('Information Security:'), text('The protection of information from people who should not see it.')]).cards, ['Security > Information Security | The protection of information from people who should not see it']);
  assert.deepEqual(made([head('Classes'), text('Loose coupling means that a change to one part does not change another part.')]).cards, ['Classes > Loose coupling | A change to one part does not change another part']);
});

test('what tells something stays, also beside a foreword, a question to the student or the mark of a source', () => {
  const process = 'A process is a running program with its memory and its open files.';
  assert.equal(made([head('Processes'), text(`In this chapter, we discuss one of the most important ideas of an operating system, the process. ${process}`)]).notes, `# Processes\n${process}`);
  const backup = made([head('Backups'), text('A backup is a second copy of all files. What would you do without one?'), text('Maria works in a small office. What should you tell her?')]);
  assert.deepEqual([backup.cards, backup.notes], [['Backups > Backup | A second copy of all files'], '# Backups\nA backup is a second copy of all files.']);
  assert.equal(made([head('Motion'), text('Slow moves look heavy to everybody who sees them [L+75]. Fast moves look light. The list holds scores[1] and scores[2] of two students.')]).notes, '# Motion\nSlow moves look heavy to everybody who sees them. Fast moves look light. The list holds scores[1] and scores[2] of two students.');
  assert.equal(made([head('Networks'), text('Small networks, e. g. at home, need one router. A router doesn \u2019 t store files.')]).notes, '# Networks\nSmall networks, e.g. at home, need one router. A router doesn\u2019t store files.');
});

test('a name may look like the start of a sentence, and a pair of names is no term with its meaning', () => {
  const loops = made([head('Loops'), item('For loop: repeats a block of code a number of times'), item('If statement: runs a block of code only when a condition is true'), item('For example: a counter'), item('If needed: add a break')]);
  assert.deepEqual(loops.cards, ['Loops > For loop | Repeats a block of code a number of times', 'Loops > If statement | Runs a block of code only when a condition is true']);
  const wars = made([head('Wars'), text('The Philippine\u2013American War began in February of 1899. The Manila\u2013Acapulco trade lasted for 250 years.'), item('August 26, 1896 \u2013 December 14, 1897: the first phase of the revolution')]);
  assert.deepEqual(wars.cards, ['Wars > 1899 | The Philippine\u2013American War began in February of 1899']);
  assert.match(wars.notes, /- August 26, 1896 \u2013 December 14, 1897: the first phase/);
  // Of two meanings the better one counts, and the term goes to the topic that explains it.
  assert.deepEqual(made([head('Overview'), item('Firewall: a filter'), item('Router: a device that sends data on'), head('Firewalls', 1, 2), text('A firewall is a device that filters the traffic between two networks by a set of rules.', 2)]).cards, ['Overview > Router | A device that sends data on', 'Firewalls > Firewall | A device that filters the traffic between two networks by a set of rules']);
});

test('a long lesson gets shorter everywhere and keeps its last topics', () => {
  const words = 'cable router packet signal office server window folder number letter school market garden bridge engine'.split(' '), blocks = [], of = (n) => words[n % 15];
  for (let t = 0; t < 15; t++) {
    blocks.push(head(`Topic ${of(t)}`, 1, t + 1));
    for (let c = 0; c < 14; c++) blocks.push(item(`${of(t + c)} ${of(t * 3 + c * 7)} ${t}-${c}: a thing that belongs to the ${of(c * 4 + t)} and helps the people who work with it`, 0, t + 1));
    for (let p = 0; p < 6; p++) blocks.push(text(Array.from({ length: 7 }, (_, n) => `The ${of(t + p + n)} of part ${t * 100 + p * 10 + n} moves every ${of(t * p + n * 5)} to the next ${of(p + n * 3)}, and it takes some time.`).join(' '), t + 1));
  }
  const { cards, notes } = made(blocks), parts = notes.split(/^# /m).slice(1), terms = words.map((w) => cards.filter((c) => c.startsWith(`Topic ${w} >`)).length);
  assert.ok(notes.length < 24500 && cards.length === 160, `${notes.length} letters, ${cards.length} terms`);
  assert.deepEqual(parts.map((p) => p.split('\n')[0]), words.map((w) => `Topic ${w}`));
  assert.ok(Math.min(...terms) >= 10 && Math.min(...parts.map((p) => p.length)) > 300, JSON.stringify(terms));
});

test('a shortened lesson keeps the steps of a process together', () => {
  const filler = (n) => `The ${['leaf', 'root', 'stem', 'seed', 'petal', 'bark', 'twig', 'bud'][n % 8]} of a plant number ${n} is a part that has its own place, its own color and its own work in the garden of the school.`;
  const stages = ['Photosynthesis occurs in two stages.', 'In the first stage, the light reactions capture the energy of light and use it to make ATP.', 'During the second stage, the light-independent reactions use ATP to build sugar.'];
  const blocks = [head('Plants')];
  for (let p = 0; p < 40; p++) blocks.push(text([...Array.from({ length: 3 }, (_, n) => filler(p * 7 + n)), ...(p === 20 ? stages : []), ...Array.from({ length: 4 }, (_, n) => filler(p * 7 + n + 3))].join(' '), p + 1));
  const { notes } = made(blocks);
  assert.ok(notes.length < blocks.reduce((n, b) => n + b.text.length, 0) * 0.8, 'it is shortened');
  const kept = stages.filter((s) => notes.includes(s)).length;
  assert.ok(kept === 3 || kept === 0, `${kept} of 3 sentences about the two stages`);
});

test('a sentence that goes on behind a picture gets its end, and one that has lost it is left out', () => {
  assert.equal(made([head('War'), text('After Manila fell, the remaining colonial officials of the governor moved to Iloilo in the'), text('Visayas.'), text('The war was over in 1898.')]).notes, '# War\nAfter Manila fell, the remaining colonial officials of the governor moved to Iloilo in the Visayas.\nThe war was over in 1898.');
  assert.match(made([head('War'), text('The general swore allegiance to the United States on April 1, and was free on July 4,'), text('1902. The war was over.')]).notes, /on July 4, 1902\. The war was over\./);
  assert.match(made([head('Plants'), text('Many plants of the old forests on the islands of the south can be seen as the first form of'), text('Map of the forests and rivers on the islands of the south, 1898'), text('grass that people planted in their fields.')]).notes, /the first form of grass that people planted/);
  assert.equal(made([head('War'), text('The war was over in 1898.'), text('After Manila fell, the remaining colonial officials of the governor moved to Iloilo in the')]).notes, '# War\nThe war was over in 1898.');
  assert.match(made([head('Packages'), text('A package holds the files of a program.'), text('Find the package a file belongs to')]).notes, /a file belongs to/);
  // The end was a picture of an equation.
  assert.equal(made([head('Plants'), text('Some microbes use sunlight to live. The equation for this reaction is:'), text('Other microbes live in the dark.')]).notes, '# Plants\nSome microbes use sunlight to live.\nOther microbes live in the dark.');
});

test('headings such as "Advantages" that come back belong to their topics', () => {
  const plus = { bus: ['Easy to install', 'Cheap to build'], star: ['Easy to manage from one place', 'Fast for every computer'] }, bus = 'A bus topology is a network where all computers share one cable.', star = 'A star topology is a network where every computer is connected to a central hub.';
  const sides = ['Bus Topology (advantages) | Easy to install; Cheap to build', 'Star Topology (advantages) | Easy to manage from one place; Fast for every computer'], slide = (t, page) => ({ type: 'head', level: 1, text: t, page, title: true });
  const layouts = {
    headings: [head('Network Topologies'), head('Bus Topology', 2), text(bus), head('Advantages', 3), ...plus.bus.map((s) => item(s)), head('Star Topology', 2), text(star), head('Advantages', 3), ...plus.star.map((s) => item(s))],
    slides: [slide('Bus Topology', 1), text(bus, 1), slide('Advantages', 2), ...plus.bus.map((s) => item(s, 0, 2)), slide('Star Topology', 3), text(star, 3), slide('Advantages', 4), ...plus.star.map((s) => item(s, 0, 4))],
    points: [head('Bus Topology'), item(bus), item('Advantages'), ...plus.bus.map((s) => item(s, 1)), head('Star Topology'), item(star), item('Advantages'), ...plus.star.map((s) => item(s, 1))],
    colons: [head('Bus Topology'), text(bus), text('Advantages:'), ...plus.bus.map((s) => item(s)), head('Star Topology'), text(star), text('Advantages:'), ...plus.star.map((s) => item(s))],
  };
  for (const [name, blocks] of Object.entries(layouts)) assert.deepEqual(made(blocks).cards.filter((c) => /dvantages/.test(c)).map((c) => c.split(' > ')[1]), sides, name);
  // One that comes only once belongs to the heading over it, and one beside it is a topic of its own.
  assert.ok(made([head('Cloud Computing'), text('Cloud computing is the delivery of computing services over the internet.'), head('Advantages', 2), item('Easy to scale'), item('Pay only for what is used')]).cards.includes('Cloud Computing > Cloud Computing (advantages) | Easy to scale; Pay only for what is used'));
  assert.ok(made([slide('Computer Animation', 1), item('Pictures that move are made with a computer', 0, 1), slide('Applications', 2), item('Films and games', 0, 2), item('Training of pilots', 0, 2)]).cards.includes('Applications > Applications | Films and games; Training of pilots'));
  assert.ok(made([slide('Skinning', 1), item('Skinning moves the surface of a character with its bones', 0, 1), item('Skinning needs a weight for every point', 0, 1), slide('Basic Idea', 2), item('Every point follows the bones that are close to it', 0, 2), item('Skinning mixes the movement of these bones', 0, 2), slide('Rigging', 3), item('Rigging gives a character its bones', 0, 3)]).cards.some((c) => c.startsWith('Skinning > Skinning (idea) | Every point follows')));
  // "Strengths" and its sisters are things themselves in a SWOT analysis.
  const swot = made([head('SWOT Analysis'), text('SWOT analysis is a tool that helps a company plan.'), head('Strengths', 2), text('Strengths are what a company does better than others.'), head('Weaknesses', 2), text('Weaknesses are what a company has to improve.')]).cards.map((c) => c.split(' > ')[1].split(' | ')[0]);
  assert.deepEqual(swot, ['SWOT analysis', 'Strengths', 'Weaknesses']);
  // A long one is a part of the lesson and gets its whole name.
  const long = Array.from({ length: 4 }, (_, i) => text(`In the ${i + 2}0th year of the network age, engineers built the filter number ${i + 1} for their company, because the older filters did not see what stood inside the packets, and many attackers used that weakness again and again to reach the servers.`));
  const { cards, notes } = made([head('Firewall', 2), text('A firewall is a system that filters the traffic of a network.'), head('History', 3), ...long, head('Router', 2), text('A router is a device that sends data between networks.'), head('History', 3), text('The first routers were built by students.')]);
  assert.match(notes, /^# Firewall\n[^#]+\n## History of Firewall\nIn the 20th year/);
  assert.ok(cards.includes('Router > Router (history) | The first routers were built by students'));
});

test('what a file says about a term once more stays in the notes', () => {
  const twice = made([head('Mobile Networks'), item('4G: A network that shares one key between the phone and the network'), item('LTE: Another name for 4G'), head('Security of Networks', 1, 2), item('4G: The encryption ends at the base station', 0, 2), item('5G: The encryption can go on to the server', 0, 2)]);
  assert.ok(twice.cards.includes('Mobile Networks > 4G | A network that shares one key between the phone and the network'));
  assert.equal(twice.notes, '# Security of Networks\n4G: The encryption ends at the base station.');
  // The same with fewer words is said already.
  assert.equal(made([head('Malware'), item('Virus: A program that copies itself into other files'), head('Review', 1, 2), item('Virus: A program that copies itself into files', 0, 2)]).notes, '');
  // Points under a term that is explained already, and a list under a name that is taken: only what is new.
  assert.match(made([head('Trojan'), item('Trojan horse: A program that looks useful but harms the computer'), head('Kinds of Malware', 1, 2), item('Trojan horse', 0, 2), item('Uses a trick to get into the computer', 1, 2), item('Often comes with a free game', 1, 2), item('Worm', 0, 2), item('Spreads over the network by itself', 1, 2)]).notes, /Trojan horse:\n  - Uses a trick to get into the computer\n  - Often comes with a free game/);
  assert.match(made([head('Marketing'), item('Goals of marketing: more customers; more sales'), item('A market is a place where people buy and sell goods.'), head('Goals of Marketing', 1, 2), item('More customers', 0, 2), item('Trust in the brand', 0, 2), item('Lower costs', 0, 2)]).notes, /# Goals of Marketing\n- Trust in the brand\n- Lower costs$/);
});

test('what a formula has torn apart is no term', () => {
  const links = made([head('Links'), text('Many programs need many links between them.'), text('Thus, for ten programs to be linked to each other'), text('point-to-point, = 45 point-to-point links are needed, and the number grows fast.')]);
  assert.deepEqual(links.cards, []);
  assert.doesNotMatch(links.notes, /45/);
  assert.deepEqual(made([head('Motion'), text('Force = mass times acceleration')]).cards, ['Motion > Force | Mass times acceleration']);
});

test('the words under a picture are left out', () => {
  const { notes } = made([head('Photosynthesis'), text('Schematic of photosynthesis in plants. The sugar is stored in the plant.'), text('Plants make sugar from water, air and light in their leaves.'), text('Composite image showing the global distribution of photosynthesis. Dark red and blue-green indicate regions of high activity.'), text('The image of a leaf is larger under a microscope than it is in your hand.'), text('Map of the plants of the Philippines at the end of the 19th century.')]);
  assert.equal(notes, '# Photosynthesis\nThe sugar is stored in the plant.\nPlants make sugar from water, air and light in their leaves.\nThe image of a leaf is larger under a microscope than it is in your hand.');
  // Who is who in a photograph, also where it stands in the middle of a sentence.
  assert.equal(made([head('War'), text('The French Revolution of 1789 and the ideas that came from it challenged monarchical'), text('Writers in Madrid, c. 1890; standing clockwise from left: Jose Cruz, Ana Reyes, a writer from Malabon, and Dr. Santos.'), text('rule in many countries of Europe.')]).notes, '# War\nThe French Revolution of 1789 and the ideas that came from it challenged monarchical rule in many countries of Europe.');
  assert.doesNotMatch(made([head('War'), text('Priests Mariano Gomez, Jacinto Zamora, and Jose Burgos (left to right), remembered as Gomburza.'), text('The three priests were executed in 1872.')]).notes, /left to right/);
  // A line on a slide that says what to put into an advertisement is no such text.
  assert.match(made([head('Parts of an advertisement'), item('Picture of the product'), item('Slogan'), item('Price')]).notes, /Picture of the product/);
});

test('short forms and years do not end a sentence', () => {
  const { notes } = made([head('History'), text('Capt. John Reyes met Lt. Cruz in Sta. Cruz on Dec. 8, 1941. He was born c. 1890 in Brgy. San Jose. The war began on that day.')]);
  assert.equal(notes, '# History\nCapt. John Reyes met Lt. Cruz in Sta. Cruz on Dec. 8, 1941. He was born c. 1890 in Brgy. San Jose. The war began on that day.');
  assert.deepEqual([...Isk.inSentences('Capt. John Reyes met Lt. Cruz on Dec. 8, 1941. He was born c. 1890 in Sto. Tomas. The answer is b. The war began.')], ['Capt. John Reyes met Lt. Cruz on Dec. 8, 1941.', 'He was born c. 1890 in Sto. Tomas.', 'The answer is b.', 'The war began.']);
});

test('a word before a name that is no part of it', () => {
  assert.deepEqual(made([head('War'), text('Young Gregorio del Pilar fought at the pass of Tirad with sixty men.')]).cards.map((c) => c.split(' > ').pop().split(' | ')[0]), ['Gregorio del Pilar']);
});

test('names keep the form in which the lesson writes them', () => {
  assert.equal(made([head('MANY CPUS IN ONE COMPUTER'), text('A computer with two CPUs works on two programs at once, and the CPUs share one memory.')]).notes.split('\n')[0], '# Many CPUs in One Computer');
  const json = made([head('WELL-KNOWN FORMATS'), text('JSON-API is a specification for how a client asks a server for data.'), head('JSON-API', 2), text('A client sends a request, and the server answers with a document.')]);
  assert.deepEqual(json.cards, ['Well-Known Formats > JSON-API | A specification for how a client asks a server for data']);
  assert.match(json.notes, /^# Well-Known Formats\n[\s\S]*\n## JSON-API\n/);
  assert.deepEqual(made([head('Scheduling'), item('CPU\u2013I/O Burst Cycle \u2013 Process execution consists of a cycle of CPU execution and I/O wait')]).cards, ['Scheduling > CPU\u2013I/O Burst Cycle | Process execution consists of a cycle of CPU execution and I/O wait']);
  assert.equal(made([head('Firewalls'), text('Firewall policies are typically configured by the administrator of the network.')]).notes, '# Firewalls\nFirewall policies are typically configured by the administrator of the network.', 'without "typically" it would say too much');
});

test('what a reviewer is called', () => {
  const name = (blocks, file) => Isk.makeReviewer({ blocks }, file).title, fact = text('Magma is melted rock below the ground.', 4);
  assert.equal(name([head('Earth Science'), head('Module 2:', 2), head('Rocks and Minerals', 2), fact], 'els_q1.pdf'), 'Module 2: Rocks and Minerals');
  assert.equal(name([head('Rocks'), text('Lesson 4 | General Science'), fact], 'x.pdf'), 'Rocks');
  assert.equal(name([fact], 'Earth_Science-Week3 (1).pdf'), 'Earth Science-Week3');
  // A part without its name, a code, and covers that say it without a heading. The year and the teacher are no part of it.
  assert.equal(name([head('Lecture: (3)'), head('Rocks and Minerals of Luzon Subject: Earth Science', 3), fact], 'x.pdf'), 'Lecture 3: Rocks and Minerals of Luzon');
  assert.equal(name([head('ES101'), text('Earth Science'), fact], 'x.pdf'), 'ES101: Earth Science');
  assert.equal(name([head('ES101'), text('Fall 2026'), fact], 'x.pdf'), 'ES101');
  assert.equal(name([text('Chapter 8'), text('Volcanoes'), fact], 'x.pdf'), 'Chapter 8: Volcanoes');
  assert.equal(name([row(['Course Title:', 'Earth Science']), row(['Course Code:', 'ES101']), head('Table of Contents', 1, 2), fact], 'x.pdf'), 'Earth Science');
  assert.equal(name([head('The Working Class: A History'), fact], 'x.pdf'), 'The Working Class: A History');
});

test('a file finds its subject by name or by code', () => {
  const subjects = [{ id: 'a', name: 'Principles of Marketing', code: 'MKT 101' }, { id: 'b', name: 'Biology' }, { id: 'c', name: 'PE' }];
  assert.equal(Isk.matchSubject(['Lecture 1', 'MKT101 Lecture1'], subjects), 'a');
  assert.equal(Isk.matchSubject(['Biology: The Cell'], subjects), 'b');
  assert.equal(Isk.matchSubject(['People of the Philippines'], subjects), null);
  assert.ok(Isk.codeIn('GEC 101', 'gec-101 notes') && !Isk.codeIn('GEC 101', 'GEC 1012'));
});
