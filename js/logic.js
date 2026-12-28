/* The rules of the app: dates, the timetable, reading pasted text and checking
 * answers. Nothing in this file touches the page, so tests/logic.test.js can run
 * it with plain Node. The same goes for language.js, lesson.js and quiz.js.
 */
(function (Isk) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Dates and times                                                     */
  /* ------------------------------------------------------------------ */

  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  Isk.DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  Isk.WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first

  Isk.now = () => new Date();
  Isk.ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  Isk.fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  Isk.addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  Isk.daysBetween = (a, b) => Math.round((Isk.addDays(b, 0) - Isk.addDays(a, 0)) / 864e5);
  Isk.weekStart = (d) => Isk.addDays(d, -((d.getDay() + 6) % 7));

  Isk.mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  Isk.clock = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;

  Isk.time = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
  };
  Isk.timeRange = (a, b) => {
    const from = Isk.time(a), to = Isk.time(b);
    return `${from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from} – ${to}`;
  };
  /** The same in as few letters as possible, for the boxes of the calendar: "8:30–10 AM". */
  Isk.shortRange = (a, b) => {
    const brief = (t) => Isk.time(t).replace(':00', '').replace(' ', '\u00a0');
    // "11–12:30 PM" is clear without the AM, "8–5 PM" is not.
    const clear = (a < '12:00') === (b < '12:00') || Isk.mins(b) - Isk.mins(a) <= 5 * 60;
    return `${clear ? brief(a).slice(0, -3) : brief(a)}–${brief(b)}`;
  };
  Isk.duration = (mins) => {
    const h = Math.floor(mins / 60), m = mins % 60;
    return [h && `${h} hr`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
  };

  /** "Today", "Tomorrow", "Friday", or "Mon, Jan 4" for anything further away. */
  Isk.dayLabel = (ymd, now = Isk.now()) => {
    const date = Isk.fromYmd(ymd);
    const away = Isk.daysBetween(now, date);
    if (away === 0) return 'Today';
    if (away === 1) return 'Tomorrow';
    if (away === -1) return 'Yesterday';
    if (away > 1 && away < 7) return Isk.DAYS[date.getDay()];
    const label = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return date.getFullYear() === now.getFullYear() || Math.abs(away) < 180 ? label : `${label}, ${date.getFullYear()}`;
  };

  Isk.plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  /* ------------------------------------------------------------------ */
  /* Classes                                                             */
  /* ------------------------------------------------------------------ */

  Isk.classesOn = (classes, weekday) =>
    classes.filter((c) => c.days.includes(weekday)).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

  /** "Mon, Thu", or "Mon to Fri". */
  Isk.dayList = (days) => {
    const found = Isk.WEEK.filter((d) => days.includes(d));
    return found.join() === '1,2,3,4,5' ? 'Mon to Fri' : found.map((d) => Isk.DAYS[d].slice(0, 3)).join(', ');
  };

  /** "Monday and Thursday", "Monday to Friday". */
  Isk.daysInWords = (days) => {
    const names = Isk.WEEK.filter((d) => days.includes(d)).map((d) => Isk.DAYS[d]);
    if (names.join() === 'Monday,Tuesday,Wednesday,Thursday,Friday') return 'Monday to Friday';
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  };

  /** By day, then by time: the order of the week. */
  Isk.inWeekOrder = (classes) => {
    const first = (c) => Math.min(...c.days.map((d) => Isk.WEEK.indexOf(d)));
    return [...classes].sort((a, b) => first(a) - first(b) || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  };

  /** What the week view shows: from which hour to which, and how tall an hour is (in pixels),
   *  so that even the shortest class has room for its name and its time. */
  Isk.weekSpan = (classes) => {
    let from = 8, to = 16, shortest = 60;
    if (classes.length) {
      from = Math.min(...classes.map((c) => Math.floor(Isk.mins(c.start) / 60)));
      to = Math.max(...classes.map((c) => Math.ceil(Isk.mins(c.end) / 60)));
      shortest = Math.min(...classes.map((c) => Isk.mins(c.end) - Isk.mins(c.start)));
    }
    while (to - from < 8) if (to < 18) to++; else from--;
    return { from, to, hour: Math.round(Math.min(120, Math.max(66, 52 * 60 / shortest))) };
  };

  /** What is on now, what is next, and how many are left, for one day's sorted classes. */
  Isk.dayStatus = (todays, minute) => ({
    current: todays.find((c) => Isk.mins(c.start) <= minute && minute < Isk.mins(c.end)) || null,
    next: todays.find((c) => Isk.mins(c.start) > minute) || null,
    left: todays.filter((c) => Isk.mins(c.end) > minute).length,
  });

  /** The first class on a later day, as { cls, date }. */
  Isk.nextClassAfterToday = (classes, now) => {
    for (let i = 1; i <= 7; i++) {
      const date = Isk.addDays(now, i);
      const cls = Isk.classesOn(classes, date.getDay())[0];
      if (cls) return { cls, date };
    }
    return null;
  };

  /** Classes that clash with `cls` (same day, overlapping time). */
  Isk.clashes = (cls, classes) =>
    classes.filter((c) => c.id !== cls.id && c.start < cls.end && cls.start < c.end && c.days.some((d) => cls.days.includes(d)));

  /** Side-by-side columns for overlapping classes: [{ cls, lane, lanes }]. */
  Isk.lanes = (todays) => {
    const out = [];
    let group = [], groupEnd = '';
    const close = () => {
      const lanes = Math.max(0, ...group.map((g) => g.lane + 1));
      group.forEach((g) => { g.lanes = lanes; out.push(g); });
      group = [];
    };
    for (const cls of todays) {
      if (group.length && cls.start >= groupEnd) close();
      const busy = new Set(group.filter((g) => g.cls.end > cls.start).map((g) => g.lane));
      let lane = 0;
      while (busy.has(lane)) lane++;
      group.push({ cls, lane, lanes: 1 });
      groupEnd = group.length === 1 || cls.end > groupEnd ? cls.end : groupEnd;
    }
    close();
    return out;
  };

  /** How days are written in one word: "MTH", "TF", "MWF". A day alone is "WED", three or more in a row "MON–FRI". */
  Isk.dayCode = (days) => {
    const found = Isk.WEEK.filter((d) => days.includes(d)), short = (d) => Isk.DAYS[d].slice(0, 3).toUpperCase(), from = Isk.WEEK.indexOf(found[0]);
    if (found.length === 1) return short(found[0]);
    if (found.length > 2 && found.every((d, i) => d === Isk.WEEK[from + i])) return `${short(found[0])}–${short(found[found.length - 1])}`;
    return found.map((d) => ['SU', 'M', 'T', 'W', 'TH', 'F', 'S'][d]).join('');
  };

  const sameBox = (c) => [c.subjectId, c.start, c.end, c.room, c.teacher].join('\n').toLowerCase();

  /** The same class entered day by day is one class on all of those days. */
  Isk.joinClasses = (classes) => {
    const out = new Map();
    for (const c of classes) {
      const key = sameBox(c), known = out.get(key);
      if (!known) out.set(key, c);
      else out.set(key, { ...known, days: [...new Set([...known.days, ...c.days])], ...((known.check || c.check) && { check: true }) });
    }
    return [...out.values()];
  };

  /** The week in as few columns as possible, for small screens: days with the same classes share one, so that
   *  Monday and Thursday become "MTH". At least half of the classes in a column have to be on all of its days, and
   *  nothing may come to stand side by side that did not before.
   *  Gives [{ days, boxes: [{ cls, days }] }]; the `days` of a box are those of the column that it is on. */
  Isk.weekColumns = (classes) => {
    const busy = Isk.WEEK.filter((d) => classes.some((c) => c.days.includes(d)));
    const column = (days) => {
      const boxes = new Map();
      for (const d of days) for (const cls of Isk.classesOn(classes, d)) {
        const box = boxes.get(sameBox(cls));
        if (!box) boxes.set(sameBox(cls), { cls, days: [d] }); else if (!box.days.includes(d)) box.days.push(d);
      }
      const list = [...boxes.values()].sort((a, b) => a.cls.start.localeCompare(b.cls.start) || a.cls.end.localeCompare(b.cls.end));
      return { days, boxes: list, some: list.filter((b) => b.days.length < days.length).length, lanes: Math.max(...Isk.lanes(list.map((b) => b.cls)).map((l) => l.lanes)) };
    };
    const alone = new Map(busy.map((d) => [d, column([d]).lanes]));
    const fits = (c) => c.days.length === 1 || (c.some * 2 <= c.boxes.length && c.lanes <= Math.max(...c.days.map((d) => alone.get(d))));
    // A week has few enough days to try every way of putting them together.
    let best = null;
    const tried = new Map(), made = (days) => { const key = days.join(); if (!tried.has(key)) tried.set(key, column(days)); return tried.get(key); };
    const place = (i, groups) => {
      if (best && groups.length > best.columns.length) return;
      if (i === busy.length) {
        const columns = groups.map(made);
        if (!columns.every(fits)) return;
        const some = columns.reduce((sum, c) => sum + c.some, 0);
        if (!best || columns.length < best.columns.length || some < best.some) best = { columns, some };
        return;
      }
      for (let g = 0; g < groups.length; g++) place(i + 1, groups.map((days, k) => (k === g ? [...days, busy[i]] : days)));
      place(i + 1, [...groups, [busy[i]]]);
    };
    place(0, []);
    return best.columns.map(({ days, boxes }) => ({ days, boxes }));
  };

  /* ------------------------------------------------------------------ */
  /* Reading a pasted class schedule                                     */
  /* ------------------------------------------------------------------ */

  const DAY_WORDS = Object.create(null);
  [['sun', 'sunday', 'sundays', 'linggo'], ['mon', 'monday', 'mondays', 'lunes', 'lun'], ['tue', 'tues', 'tuesday', 'tuesdays', 'martes'],
    ['wed', 'weds', 'wednesday', 'wednesdays', 'miyerkules', 'miy'], ['thu', 'thur', 'thurs', 'thursday', 'thursdays', 'huwebes', 'huw'],
    ['fri', 'friday', 'fridays', 'biyernes', 'biy'], ['sat', 'saturday', 'saturdays', 'sabado']]
    .forEach((words, day) => words.forEach((w) => { DAY_WORDS[w] = [day]; }));
  for (const w of ['daily', 'everyday', 'weekdays', 'araw-araw']) DAY_WORDS[w] = [1, 2, 3, 4, 5];
  DAY_WORDS.weekends = [6, 0];

  const DAY_CODES = { SU: 0, SUN: 0, M: 1, MON: 1, T: 2, TU: 2, TUE: 2, W: 3, WED: 3, TH: 4, THU: 4, H: 4, F: 5, FRI: 5, S: 6, SA: 6, SAT: 6 };

  /** Days in one word: "Mon", "MWF", "TTh", "M-F", "T-Th", "MoWe", "Daily". Null when it is not a day. */
  function daysIn(word) {
    if (/^(?:Ms\.?|MS\.)$/.test(word)) return null; // a teacher, not Monday and Saturday
    const plain = word.replace(/\./g, '');
    if (plain.toLowerCase() in DAY_WORDS) return [...DAY_WORDS[plain.toLowerCase()]];
    if (/^(?:Mo|Tu|We|Th|Fr|Sa|Su){2,}$/.test(plain)) return [...new Set(plain.match(/../g).map((c) => ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].indexOf(c)))];

    const parts = plain.split(/[-–—]/);
    if (parts.length > 1) {
      const each = parts.map(daysIn);
      if (!each.every(Boolean)) return null;
      // "T-Th" and "M-W-F" are lists of days, "M-F" is a stretch of them.
      if (parts.length > 2 || each.flat().length > 2 || /^(t.th|m.w|w.f)$/i.test(plain)) return [...new Set(each.flat())];
      const from = Isk.WEEK.indexOf(each[0][0]), to = Isk.WEEK.indexOf(each[1][0]);
      return from < to ? Isk.WEEK.slice(from, to + 1) : null;
    }

    if (!/^[A-Z][A-Za-z]*$/.test(plain)) return null;
    const codes = plain.toUpperCase().match(/SUN|SU|SAT|SA|S|TUE|TU|THU|TH|T|MON|M|WED|W|H|FRI|F/g);
    if (!codes || codes.join('') !== plain.toUpperCase()) return null;
    // In "MTWTF" the second T is Thursday.
    const days = codes.map((c, i) => (c === 'T' && codes.slice(0, i).includes('W') ? 4 : DAY_CODES[c]));
    // Real day codes run in week order, which rules out names such as "STS" or "SW".
    const inOrder = days.every((d, i) => !i || Isk.WEEK.indexOf(d) > Isk.WEEK.indexOf(days[i - 1]));
    return inOrder ? days : null;
  }

  Isk.daysIn = daysIn;

  /** Is this the initial of a person, as in "M. Roxas"? Then it is no Monday. */
  Isk.isInitial = (word, next = '') => /^[A-Z]\.$/.test(word) && /^[A-Z][a-z\u00f1'\u2019-]{2,}/.test(next) && !daysIn(next.replace(/[^A-Za-z]+$/, ''));

  /** "Mon to Fri" and "Mon - Fri" as one word. */
  Isk.daySpans = (text) => text.replace(/\b([A-Za-z]{1,9})\s*(?:-|–|\bto\b|\bthru\b|\bthrough\b)\s*([A-Za-z]{1,9})\b/g, (whole, a, b) => (daysIn(a) && daysIn(b) && daysIn(`${a}-${b}`) ? `${a}-${b}` : whole));

  /** Day words at the start or end of `text`; returns the days and what is left. */
  function takeDays(text, fromEnd) {
    const words = [...text.matchAll(/[^\s,/&|;()]+/g)];
    if (fromEnd) words.reverse();
    const days = [];
    let edge = null;
    for (const m of words) {
      if (/^(and|at|every|on|from)$/i.test(m[0])) continue;
      if (Isk.isInitial(m[0], text.slice(m.index + m[0].length).trim())) break;
      const found = daysIn(m[0]);
      if (!found || found.some((d) => days.includes(d))) break;
      days.push(...found);
      edge = fromEnd ? m.index : m.index + m[0].length;
    }
    if (!days.length) return null;
    days.sort((a, b) => Isk.WEEK.indexOf(a) - Isk.WEEK.indexOf(b));
    return { days, rest: fromEnd ? text.slice(0, edge) : text.slice(edge) };
  }

  const TIME = '(\\d{1,2})(?:[:.]?([0-5]\\d))?\\s*(am|pm|a\\.m\\.?|p\\.m\\.?|nn)?';
  const TIME_RANGE = new RegExp(`(^|[^\\d:])${TIME}\\s*(?:-|–|—|\\bto\\b|\\buntil\\b)\\s*${TIME}(?![\\d:])`, 'gi');

  /** Turn "8 - 9:30 am" style parts into minutes, guessing AM/PM from school hours. */
  function readRange(h1, m1, ap1, h2, m2, ap2) {
    const half = (ap) => (ap ? (/^(p|nn)/i.test(ap) ? 'pm' : 'am') : null);
    const at = (h, m, ap) => {
      h = Number(h);
      if (h > 23) return NaN;
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
      return h * 60 + Number(m || 0);
    };
    const guess = (h) => (Number(h) >= 1 && Number(h) <= 6 && String(h).length < 2 ? 'pm' : null);
    const a = half(ap1), b = half(ap2);
    let start, end;
    if (!a && b) {
      end = at(h2, m2, b);
      start = at(h1, m1, b);
      if (start >= end) start = at(h1, m1, 'am');
    } else {
      start = at(h1, m1, a || guess(h1));
      end = at(h2, m2, b || (a ? a : guess(h2)));
      if (end <= start && !b && end < 12 * 60) end += 12 * 60;
    }
    return start < end && end < 24 * 60 ? [Isk.clock(start), Isk.clock(end)] : null;
  }

  const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s,;:|/()\-–—]+|[\s,;:|/(\-–—]+$/g, '');
  const ROOM = /\b(rm|room|lab|laboratory|bldg|building|gym|gymnasium|hall|avr|court|field|online|zoom|gmeet|meet|virtual|tba)\b/i;

  /** One line such as "Math MWF 8-9:30am Rm 204". */
  Isk.parseClassLine = function (line) {
    const text = Isk.daySpans(line.replace(/\t/g, ' ').trim());
    let best = null;
    for (const m of text.matchAll(TIME_RANGE)) {
      const range = readRange(m[2], m[3], m[4], m[5], m[6], m[7]);
      if (!range) continue;
      const before = text.slice(0, m.index + m[1].length);
      const after = text.slice(m.index + m[0].length);
      const end = takeDays(before, true);
      const start = !end && takeDays(after, false);
      const first = !end && !start && takeDays(before, false);
      const found = end || start || first;
      const score = (found ? 4 : 0) + (/[:apn]/i.test(m[0]) ? 1 : 0);
      if (best && best.score > score) continue;
      best = {
        score, range, days: found && found.days,
        before: tidy(end ? end.rest : first ? first.rest : before),
        after: tidy(start ? start.rest : after),
      };
    }
    if (!best) return { line: text, problem: 'no time found' };
    if (!best.days) return { line: text, problem: 'no day found' };

    let subject = best.before, room = best.after;
    if (!subject) {
      const at = room.search(ROOM);
      subject = tidy(at > 0 ? room.slice(0, at) : at === 0 ? '' : room);
      room = at >= 0 ? tidy(room.slice(at)) : '';
    }
    if (!subject) return { line: text, problem: 'no subject name' };
    return { subject: subject.slice(0, 60), days: best.days, start: best.range[0], end: best.range[1], room: room.slice(0, 60) };
  };

  Isk.parseSchedule = function (text) {
    const found = [], problems = [];
    for (const line of text.split('\n')) {
      if (!line.trim() || /^\W*(subject|course|code|day|time)\b.*\b(day|days|time|schedule|room)\b/i.test(line) && !/\d/.test(line)) continue;
      const cls = Isk.parseClassLine(line);
      (cls.problem ? problems : found).push(cls);
    }
    return { found, problems };
  };

  /* ------------------------------------------------------------------ */
  /* Reading a quick to-do: "Math quiz fri 3pm"                          */
  /* ------------------------------------------------------------------ */

  Isk.KINDS = { task: 'To-do', assignment: 'Assignment', quiz: 'Quiz', exam: 'Exam', project: 'Project' };
  const KIND_WORDS = [
    ['exam', /\b(exams?|midterms?|finals?|prelims?|periodicals?|pagsusulit)\b/i],
    ['quiz', /\b(quiz|quizzes|quizbee|long test|test|recitation)\b/i],
    ['project', /\b(project|thesis|capstone|presentation|report|reporting|proyekto|pt)\b/i],
    ['assignment', /\b(assignment|homework|hw|essay|worksheet|module|activity|seatwork|takdang[- ]aralin)\b/i],
  ];

  /** Finds a subject code however it is typed: "GEC 101", "gec101", "GEC-101". */
  Isk.codeIn = (code, text) => Boolean(code) && new RegExp(`(^|[^a-z0-9])${(code.match(/[a-z]+|\d+/gi) || ['-']).join('[^a-z0-9]*')}(?![a-z0-9])`, 'i').test(text);

  Isk.parseTodo = function (text, now = Isk.now(), subjects = []) {
    let rest = ` ${text.trim()} `;
    const out = { title: '', due: null, time: null, kind: 'task', subjectId: null };
    const take = (re, use) => {
      const m = rest.match(re);
      if (!m || use(m) === false) return false;
      rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
      return true;
    };
    const lead = '\\s(?:due\\s+|on\\s+|by\\s+|this\\s+|sa\\s+|ngayong\\s+)*';
    const re = (body, flags = 'i') => new RegExp(`${lead}(?:${body})(?=[\\s,.!?])`, flags);
    const setDay = (n) => { out.due = Isk.ymd(Isk.addDays(now, n)); };
    const setDate = (y, m, d) => {
      const year = y ? Number(y) + (Number(y) < 100 ? 2000 : 0) : now.getFullYear();
      let date = new Date(year, m, d);
      if (date.getMonth() !== m || date.getDate() !== Number(d)) return false;
      if (!y && Isk.daysBetween(now, date) < 0) date = new Date(year + 1, m, d);
      out.due = Isk.ymd(date);
      return true;
    };

    // Time
    take(/\s(?:at\s+|@\s*|by\s+)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm|nn)(?=[\s,.!?])/i, (m) => {
      let h = Number(m[1]);
      if (h < 1 || h > 12) return false;
      h = h % 12 + (/am/i.test(m[3]) ? 0 : 12);
      out.time = `${pad(h)}:${m[2] || '00'}`;
    }) || take(/\s(?:at\s+|@\s*|by\s+)?(\d{1,2}):([0-5]\d)(?=[\s,.!?])/, (m) => {
      let h = Number(m[1]);
      if (h > 23) return false;
      if (h >= 1 && h <= 6 && m[1].length === 1) h += 12;
      out.time = `${pad(h)}:${m[2]}`;
    });

    // Day
    // A to-do is due on one day. "Mondays" and "daily" say something else, so they stay in its title.
    const names = Object.keys(DAY_WORDS).filter((w) => DAY_WORDS[w].length === 1 && !w.endsWith('ys')).sort((a, b) => b.length - a.length).join('|');
    const month = `(${MONTHS.join('|')})[a-z]*\\.?`;
    take(re('today|tonight|ngayon|mamaya(?:ng\\s+\\w+)?'), () => setDay(0))
      || take(re('day after tomorrow|makalawa'), () => setDay(2))
      || take(re('tomorrow|tmrw|tmr|bukas'), () => setDay(1))
      || take(re('tom', ''), () => setDay(1))
      || take(re('next week|susunod na linggo'), () => setDay(7))
      || take(re('in\\s+(\\d{1,2})\\s+(day|week)s?'), (m) => setDay(m[1] * (/week/i.test(m[2]) ? 7 : 1)))
      || take(re('(\\d{4})-(\\d{2})-(\\d{2})'), (m) => setDate(m[1], m[2] - 1, m[3]))
      || take(re(`${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`), (m) => setDate(m[3], MONTHS.indexOf(m[1].toLowerCase()), m[2]))
      || take(re(`(\\d{1,2})\\s+${month}(?:\\s+(\\d{4}))?`), (m) => setDate(m[3], MONTHS.indexOf(m[2].toLowerCase()), m[1]))
      || take(re('(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?'), (m) => setDate(m[3], m[1] - 1, m[2]))
      || take(re(`(next\\s+|susunod na\\s+)?(${names})`), (m) => {
        let away = (DAY_WORDS[m[2].toLowerCase()][0] - now.getDay() + 7) % 7 || 7;
        const sameWeek = Isk.daysBetween(Isk.weekStart(now), Isk.addDays(now, away)) < 7;
        if (m[1] && sameWeek) away += 7;
        setDay(away);
      });

    if (out.time && !out.due) setDay(0);
    for (const [kind, words] of KIND_WORDS) if (words.test(text)) { out.kind = kind; break; }

    const has = (name) => new RegExp(`(^|\\W)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`, 'i').test(text);
    const subject = subjects.find((s) => has(s.name)) || subjects.find((s) => Isk.codeIn(s.code, text)) ||
      subjects.find((s) => s.name.split(/\s+/).some((w) => w.length > 3 && has(w)));
    if (subject) out.subjectId = subject.id;

    const title = rest.replace(/\s+/g, ' ').trim().replace(/[\s,;:\-–—]+$/, '').replace(/\s+(due|on|by|at|sa)$/i, '').trim();
    out.title = title ? title[0].toUpperCase() + title.slice(1) : text.trim();
    return out;
  };

  /* ------------------------------------------------------------------ */
  /* Reading pasted notes into terms                                     */
  /* ------------------------------------------------------------------ */

  const BULLET = /^\s*(?:[-*•▪◦‣·●○■➢✓]|\(?\d{1,3}[.)]|\(?[a-zA-Z][.)])\s+/;
  const NOT_A_TERM = /^(notes?|tips?|examples?|ex|e\.?g|reminders?|sources?|references?|page|date|name|section|teacher|instructor|objectives?|http|https)$/i;
  const HEADING = /^(topic|title|lesson|chapter|unit|module|subject|reviewer)\b/i;
  const PRONOUN = /^(there|it|this|that|these|those|he|she|they|we|you|i|here|what|which|who|when|where|why|how|some|many|most|all|one|if|because|and|but|so)\b/i;
  const clean = (s) => s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

  function splitPair(line) {
    if (line.includes('\t')) {
      const [term, ...rest] = line.split(/\t+/);
      const meaning = clean(rest.join(' '));
      if (clean(term) && meaning) return [clean(term), meaning];
    }
    let m = line.match(/^(.{1,90}?)(?:\s+[-–—=]+\s+|\s*:\s+|\s*(?:->|=>|→)\s*|\s*[–—]\s*)(\S.*)$/);
    if (m && !NOT_A_TERM.test(m[1].trim()) && !HEADING.test(m[1]) && m[1].trim().split(/\s+/).length <= 12) {
      return [clean(m[1]), clean(m[2])];
    }
    // "Osmosis is the movement of water..." reads as a term too.
    m = line.match(/^((?:the |an? )?[A-Z][^.,;:?!]{1,60}?)\s+(?:is defined as|are defined as|refers? to|means|is|are)\s+(.{12,280})$/i);
    if (m && /^(the |an? )?[A-Z0-9]/.test(m[1]) && !PRONOUN.test(m[1]) && m[1].split(/\s+/).length <= 5) {
      return [clean(m[1]).replace(/^(the|an?)\s+/i, ''), clean(m[2]).replace(/\.$/, '')];
    }
    return null;
  }

  /** `# Topic` starts a new part of the lesson: the terms and the notes below it belong to it. */
  Isk.parseNotes = function (text) {
    const cards = [], notes = [];
    let title = '', topic = '', noted = '', last = null, list = null, question = null, onlyNotes = false;

    const add = (term, meaning) => {
      last = { term: term.slice(0, 200), meaning: meaning.slice(0, 1000), ...(topic && { topic }) };
      if (!cards.some((c) => c.term === last.term && c.meaning === last.meaning)) cards.push(last);
    };
    const note = (...lines) => {
      if (topic !== noted) { noted = topic; notes.push(`# ${topic}`); }
      notes.push(...lines);
    };
    const closeList = () => {
      if (!list) return;
      if (list.items.length > 1) add(list.head, list.items.join('; '));
      else if (!title && !cards.length && !notes.length && !list.items.length) title = list.head;
      else note(`${list.head}:`, ...list.items.map((i) => `- ${i}`));
      list = null;
    };

    for (const raw of text.replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (onlyNotes) { notes.push(raw.trimEnd()); continue; }
      if (!line) { closeList(); last = null; continue; }
      if (/^notes?\s*:$/i.test(line)) { closeList(); onlyNotes = true; continue; }
      if (/^#{1,4}(?:\s|$)/.test(line)) {
        closeList();
        const name = clean(line.replace(/^#+/, '')).slice(0, 120);
        if (!title && !cards.length && !notes.length && !topic) title = name; else topic = name;
        last = null;
        continue;
      }

      let m = line.match(/^(?:q|question|tanong)\s*\d*\s*[:.)]\s*(.+)$/i);
      if (m) {
        closeList();
        const both = m[1].match(/^(.+?)\s+(?:a|ans|answer|sagot)\s*:\s*(.+)$/i);
        if (both) add(clean(both[2]), clean(both[1])); else question = clean(m[1]);
        continue;
      }
      m = question && line.match(/^(?:a|ans|answer|sagot)\s*[:.)]\s*(.+)$/i);
      if (m) { add(clean(m[1]), question); question = null; continue; }

      const bullet = BULLET.test(raw);
      const body = clean(line.replace(BULLET, '').replace(/^#+\s*/, ''));
      const pair = splitPair(line.replace(BULLET, '').replace(/^#+\s*/, ''));

      if (list) {
        if (bullet && !pair) { list.items.push(body.replace(/[;,.]$/, '')); continue; }
        closeList();
      }
      if (!pair && /[^:]:$/.test(body) && body.split(' ').length <= 12) {
        list = { head: body.replace(/\s*:$/, ''), items: [] };
        continue;
      }
      if (pair) { add(pair[0], pair[1]); continue; }
      if (last && !bullet && /^[a-z(]/.test(line)) { last.meaning = `${last.meaning} ${body}`.slice(0, 1000); continue; }
      last = null;
      if (!title && !cards.length && !notes.length && body.length <= 80) { title = body.replace(/^(topic|title|reviewer)\s*:\s*/i, ''); continue; }
      note(bullet ? `- ${body}` : line);
    }
    closeList();
    if (question) note(question);
    return { title, cards, notes: notes.join('\n').trim() };
  };

  /* ------------------------------------------------------------------ */
  /* Sharing as plain text (the exact format the reader above accepts)   */
  /* ------------------------------------------------------------------ */

  const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ').trim();

  Isk.reviewerText = function (r) {
    const out = [oneLine(r.title) || 'Reviewer', ''];
    let topic = '';
    for (const c of r.cards.filter((x) => x.term && x.meaning)) {
      if ((c.topic || '') !== topic) { topic = c.topic || ''; if (out[out.length - 1]) out.push(''); out.push(`# ${topic}`.trim()); }
      const term = oneLine(c.term);
      out.push(`${term}${/\s[-–—=]\s|:\s|→|->|[–—]/.test(term) ? '\t' : ' - '}${oneLine(c.meaning)}`);
    }
    if (r.notes.trim()) out.push('', 'Notes:', r.notes.trim());
    return out.join('\n');
  };

  /* ------------------------------------------------------------------ */
  /* Checking answers                                                    */
  /* ------------------------------------------------------------------ */

  /** Same words, ignoring capitals, accents, punctuation and "the". */
  function plain(s) {
    const base = String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[−–—]/g, '-').trim();
    const words = base.replace(/^(the|an?|ang|si|sina)\s+/, '');
    // Signs and decimal points matter in numbers: -5 is not 5, and 3.14 is not 314.
    if (/\d/.test(words)) return words.replace(/(\d),(?=\d{3})/g, '$1').replace(/[^\p{L}\p{N}.+\-*/^%=()]/gu, '').replace(/\.$/, '');
    return words.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || words;
  }

  /** One typing slip: a wrong, missing, extra or swapped letter. */
  function oneSlip(a, b) {
    if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    let x = a.length - 1, y = b.length - 1;
    while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
    if (x <= i && y <= i) return true;
    return x === i + 1 && y === i + 1 && a[i] === b[x] && a[x] === b[i];
  }

  const SMALL_WORDS = new Set('the a an of and or to in on for by with at from as is are was were its their his her ang ng mga sa si ni na o ay'.split(' '));
  const TITLES = new Set('president general gen dr doctor mr mrs ms sir king queen emperor empress senator governor captain colonel father fr saint st professor prof pangulo pangulong heneral gat don dona'.split(' '));
  const MONTH_NAMES = 'january february march april may june july august september october november december'.split(' ');
  const DENIES = /^(?:non|not|no|without|anti|hindi|di|wala)$/;

  /** The words that count, one of each thing: "Freedom of speech and of the press" -> freedom, speech, press. */
  function keyWords(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u2019']/g, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL_WORDS.has(w))
      .map((w) => (w.length > 2 && MONTH_NAMES.find((m) => m.startsWith(w))) || (Isk.singularOf ? Isk.singularOf(w) : w));
  }

  /**
   * The same thing in other words: 'right' for "7 July 1892" and "Harry Truman", 'full' for a short form that can only mean
   * this answer, such as "Rizal", "RAM" or "equality of Filipinos and Spaniards". Otherwise ''.
   */
  function otherWay(given, answer, others, { prompt = '', person = false }) {
    if (/[=+*^/%<>]|\d\.\d|(?:^|\s)[-\u2212]\d/.test(`${given} ${answer}`)) return '';
    const bare = answer.replace(/\([^)]*\)/g, ' '), all = keyWords(given), full = keyWords(bare), asked = keyWords(prompt), number = (w) => /\d/.test(w);
    if (!all.length || !full.length || all.some((w) => DENIES.test(w)) !== full.some((w) => DENIES.test(w))) return '';
    // Words taken over from the question are no mistake: "photosynthesis process", "nucleus of the cell". Two answers in one are.
    const typed = /[,/&]|\b(?:and|or|at|o)\b/i.test(given) ? all : all.filter((w) => full.includes(w) || number(w) || !asked.includes(w));
    const same = (a, b) => a.length > 0 && a.length === b.length && a.every((w, i) => w === b[i]), named = (list) => list.filter((w) => !TITLES.has(w));
    if (same(typed, full) || (full.some(number) && same([...typed].sort(), [...full].sort())) || (person && same(named(typed), named(full)))) return 'right';
    const initials = (s) => { const all = s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); return all.length > 1 ? [all, all.filter((w) => !SMALL_WORDS.has(w))].map((l) => l.map((w) => w[0]).join('')) : []; }, letters = given.trim().toLowerCase().replace(/\./g, '');
    if (letters.length > 1 && initials(bare).includes(letters)) return others.some((o) => initials(o).includes(letters)) ? '' : 'full';
    const holds = (list, w) => list.some((x) => x === w || (x.length > 4 && w.length > 4 && !number(x + w) && x[0] === w[0] && oneSlip(x, w))), found = (list) => typed.filter((w) => holds(list, w)).length;
    const hits = found(full), extra = typed.length - hits, missing = full.filter((w) => !holds(typed, w));
    // A number has to be there and right, and the words may not fit another term just as well.
    if (!hits || missing.some(number) || typed.some((w) => number(w) && !full.includes(w)) || others.some((o) => found(keyWords(o)) >= hits)) return '';
    if (!extra && ((person && holds(typed, full[full.length - 1])) || missing.every((w) => asked.includes(w)))) return 'full';
    return full.length > 2 && hits / full.length >= 0.6 && extra < 2 ? 'full' : '';
  }

  /**
   * 'right', 'close' (one slip in the spelling), 'full' (a short form) or 'wrong'. The middle two count as right too, and the
   * answer is shown the way the lesson writes it. `about`: { prompt, person }, what is asked and whether the answer is a name.
   */
  Isk.checkText = function (given, answer, others = [], about = {}) {
    const typed = plain(given);
    if (!typed) return 'wrong';
    const accepted = [answer, answer.replace(/\([^)]*\)/g, ' '), ...answer.split(/\s+\/\s+|\s+or\s+/i), ...(answer.match(/\(([^)]+)\)/g) || [])]
      .map(plain).filter(Boolean);
    if (accepted.includes(typed)) return 'right';
    // "100" for "100 \u00b0C".
    if (about.value && typed === plain((answer.match(/-?\d[\d,.]*/) || [''])[0])) return 'full';
    if (others.some((o) => plain(o) === typed)) return 'wrong';
    const other = otherWay(given, answer, others, about);
    if (other === 'right') return other;
    const slip = accepted.some((a) => a.length > 4 && !/\d/.test(a + typed) && a[0] === typed[0] && oneSlip(a, typed));
    return slip ? 'close' : other || 'wrong';
  };

  const RESULTS = ['right', 'close', 'full', 'wrong'];
  /** Mark a response. `got` out of `points`, so half an enumeration still counts. */
  Isk.grade = function (q, response) {
    if (q.type === 'choice') {
      const right = q.options[response] === q.answer;
      return { got: right ? 1 : 0, points: 1, right };
    }
    if (q.type === 'truefalse') {
      const right = response === q.answer;
      return { got: right ? 1 : 0, points: 1, right };
    }
    if (q.type === 'identify') {
      // Two books by one author: "Which term goes with 'Jose Rizal'?" has two right answers.
      const result = [q.answer, ...(q.also || [])].map((a) => Isk.checkText(response, a, q.others, q)).sort((a, b) => RESULTS.indexOf(a) - RESULTS.indexOf(b))[0];
      return { got: result === 'wrong' ? 0 : 1, points: 1, right: result !== 'wrong', close: /close|full/.test(result) ? result : '' };
    }
    // "Input" is enough for "Input devices" when the others are devices too, and "Burgos" for one of three priests.
    const left = [...q.answers], words = q.answers.map(keyWords), often = words.flat().filter((w) => words.filter((list) => list.includes(w)).length > 1);
    const about = { prompt: `${q.prompt} ${often.join(' ')}`, person: q.answers.every((a) => /^(?:\p{Lu}[\p{L}.'\u2019-]*|de|del|la|van|von)(?: (?:\p{Lu}[\p{L}.'\u2019-]*|de|del|la|van|von)){1,4}$/u.test(a)) };
    const marks = response.map((text) => {
      const fits = (a) => Isk.checkText(text, a, q.answers.filter((o) => o !== a), about), exact = left.findIndex((a) => fits(a) === 'right'), i = exact >= 0 ? exact : left.findIndex((a) => fits(a) !== 'wrong');
      if (i >= 0) left.splice(i, 1);
      return i >= 0;
    });
    const got = q.answers.length - left.length;
    return { got, points: q.answers.length, right: !left.length, marks, missing: left };
  };

  /* ------------------------------------------------------------------ */
  /* Cards and mastery. js/quiz.js makes the questions                    */
  /* ------------------------------------------------------------------ */

  Isk.MASTERED = 2; // right this many times in a row

  Isk.shuffle = function (items, rnd = Math.random) {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const usable = (c) => c.term.trim() && c.meaning.trim();
  Isk.usableCards = (cards) => cards.filter(usable);
  Isk.masteredCount = (cards) => cards.filter((c) => usable(c) && c.streak >= Isk.MASTERED).length;

  /** Quizzes written by hand in earlier versions can still be taken. A question is ready once it can be answered. */
  Isk.isReady = function (q) {
    if (!q.prompt.trim()) return false;
    if (q.type === 'choice') return q.options.filter((o) => o.trim()).length > 1 && Boolean((q.options[q.correct] || '').trim());
    if (q.type === 'truefalse') return typeof q.correct === 'boolean';
    if (q.type === 'identify') return Boolean(q.answer.trim());
    return q.answers.some((a) => a.trim());
  };

  /** Turn hand-written questions into the same shape makeQuiz() produces. */
  Isk.playable = (questions, rnd = Math.random) => questions.filter(Isk.isReady).map((q) => {
    const base = { type: q.type, questionId: q.id, prompt: q.prompt };
    if (q.type === 'choice') {
      const options = q.options.map((o) => o.trim()).filter(Boolean);
      return { ...base, ask: 'Choose the best answer', options: Isk.shuffle([...new Set(options)], rnd), answer: q.options[q.correct].trim() };
    }
    if (q.type === 'truefalse') return { ...base, ask: 'True or false?', answer: q.correct };
    if (q.type === 'identify') return { ...base, ask: 'Type your answer', answer: q.answer.trim(), others: [] };
    const answers = q.answers.map((a) => a.trim()).filter(Boolean);
    return { ...base, ask: `Give all ${answers.length}, in any order`, answers };
  });

  /** Days in a row with some studying, counting today only once it happens. */
  Isk.studyStreak = function (days, now = Isk.now()) {
    let date = days[Isk.ymd(now)] ? now : Isk.addDays(now, -1);
    let n = 0;
    while (days[Isk.ymd(date)]) { n++; date = Isk.addDays(date, -1); }
    return n;
  };
})(globalThis.Isk = globalThis.Isk || {});
