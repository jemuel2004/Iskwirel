/* Everything a student saves lives here, in this browser's localStorage. That works
 * without internet and without an account. With one, js/account/sync.js keeps a copy online.
 * Change data only through Isk.update(), which saves it and redraws the screen.
 */
(function (Isk) {
  'use strict';

  const KEY = 'iskwirrel';
  Isk.COLORS = ['leaf', 'sky', 'clay', 'plum', 'lagoon', 'berry', 'sun', 'slate'];
  Isk.newId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

  /* ------------------------------------------------------------------ */
  /* Reading data back safely. Old saves, hand-edited backups and broken  */
  /* files all pass through here, so the screens can trust every field.  */
  /* ------------------------------------------------------------------ */

  const str = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').slice(0, max);
  /** No two things in a list keep the same id: a button would not know which of them it is for. */
  function list(v, read, max = 5000) {
    const seen = new Set();
    return (Array.isArray(v) ? v : []).slice(0, max).map((x) => (x && typeof x === 'object' ? read(x) : null)).filter((x) => {
      if (x && x.id) { if (seen.has(x.id)) x.id = Isk.newId(); seen.add(x.id); }
      return x;
    });
  }
  const strings = (v, max, size) => (Array.isArray(v) ? v : []).slice(0, max).map((x) => str(x, size));
  const oneOf = (v, allowed) => (allowed.includes(v) ? v : allowed[0]);
  const id = (v) => (/^[\w-]{1,40}$/.test(str(v)) ? str(v) : Isk.newId());
  const clock = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
  const day = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) && Isk.ymd(Isk.fromYmd(v)) === v ? v : null);
  const count = (v, max = 1e6) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0);
  const stamp = (v) => (Number.isFinite(v) && v > 0 ? v : Date.now());

  /** `topic`: the part of the lesson that it belongs to. */
  const card = (c) => { const topic = str(c.topic, 120).trim(); return { id: id(c.id), term: str(c.term), meaning: str(c.meaning, 1000), streak: count(c.streak, 99), ...(topic && { topic }), ...(typeof c.life === 'string' && { life: str(c.life, 500) }) }; };

  const question = (q) => {
    const type = oneOf(q.type, ['choice', 'truefalse', 'identify', 'list']);
    const base = { id: id(q.id), type, prompt: str(q.prompt, 1000) };
    if (type === 'choice') {
      const options = strings(q.options, 6, 300);
      while (options.length < 2) options.push('');
      return { ...base, options, correct: count(q.correct, options.length - 1) };
    }
    if (type === 'truefalse') return { ...base, correct: q.correct !== false };
    if (type === 'identify') return { ...base, answer: str(q.answer) };
    return { ...base, answers: strings(q.answers, 20, 200) };
  };

  const weekdays = (v) => [...new Set((Array.isArray(v) ? v : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];

  /** When and where a class is. `check`: read from a picture that was hard to read, so worth a second look. */
  const meeting = (c) => {
    const days = weekdays(c.days);
    if (!days.length || !clock(c.start) || !clock(c.end) || c.start >= c.end) return null;
    return { id: id(c.id), days, start: c.start, end: c.end, room: str(c.room, 60), teacher: str(c.teacher, 60), ...(c.check === true && { check: true }) };
  };
  const code = (v) => str(v, 14).trim();
  /** A class that carries the name of its subject. */
  const named = (c) => { const m = meeting(c); return m && { ...m, subject: str(c.subject, 60).trim(), color: oneOf(c.color, Isk.COLORS), ...(code(c.code) && { code: code(c.code) }) }; };

  /** What a reviewer is made of. `from`: the file that it came from. */
  const lesson = (v) => ({ id: id(v.id), title: str(v.title, 120), notes: str(v.notes, 50000), cards: list(v.cards, card, 1000), ...(v.from && { from: str(v.from, 120) }) });

  /** What was read from a file and is not saved yet (js/screens/check.js). It carries the names of its subjects too. */
  function draft(d) {
    if (!d || typeof d !== 'object') return null;
    if (d.kind === 'schedule') {
      const classes = list(d.classes, named, 500), missed = list(d.missed, (m) => ({ id: id(m.id), subject: str(m.subject, 60).trim(), days: weekdays(m.days), start: clock(m.start), end: clock(m.end), room: str(m.room, 60) }), 100);
      return classes.length + missed.length > 0 ? { id: id(d.id), kind: 'schedule', classes, missed, blurry: d.blurry === true, old: oneOf(d.old, ['archive', 'keep']) } : null;
    }
    const reviewers = list(d.reviewers, (v) => ({ ...lesson(v), subject: str(v.subject, 60).trim(), cut: str(v.cut, 200), blurry: v.blurry === true, photos: v.photos === true }), 100);
    return reviewers.length ? { id: id(d.id), kind: 'lesson', quiz: d.quiz === true, reviewers, skipped: list(d.skipped, (s) => ({ name: str(s.name, 120), problem: str(s.problem, 30) }), 100) } : null;
  }

  function readState(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const s = r.settings && typeof r.settings === 'object' ? r.settings : {};
    const subjects = list(r.subjects, (x) => (str(x.name).trim() ? { id: id(x.id), name: str(x.name, 60).trim(), color: oneOf(x.color, Isk.COLORS), ...(code(x.code) && { code: code(x.code) }) } : null), 200);
    const known = new Set(subjects.map((x) => x.id));
    const subject = (v) => (known.has(v) ? v : null);
    const types = (Array.isArray(s.quizTypes) ? s.quizTypes : []).filter((t) => t in Isk.TYPES);
    const days = {};
    if (r.days && typeof r.days === 'object') Object.keys(r.days).filter(day).sort().slice(-400).forEach((d) => { days[d] = count(r.days[d]) || 1; });

    return {
      version: 1,
      name: str(r.name, 40).trim(),
      toured: r.toured === true || r.welcomed === true, // has seen or skipped the introduction
      welcomed: r.welcomed === true, // is inside, with an account or without
      noAccount: r.noAccount === true, // does not want one, so it is not offered again
      sample: r.sample === true,
      setupHidden: r.setupHidden === true,
      settings: {
        theme: oneOf(s.theme, ['auto', 'light', 'dark']),
        motion: oneOf(s.motion, ['auto', 'off']),
        schedule: oneOf(s.schedule, ['week', 'day']),
        days: oneOf(s.days, ['separate', 'joined']), // the columns of the week: every day, or "MTH"
        quizCount: oneOf(s.quizCount, [10, 5, 20]),
        quizLevel: oneOf(s.quizLevel, ['average', 'easy', 'difficult']),
        quizTypes: types.length ? types : Object.keys(Isk.TYPES),
        meaningFirst: s.meaningFirst === true,
      },
      subjects,
      classes: list(r.classes, (c) => { const m = meeting(c); return m && { ...m, subjectId: subject(c.subjectId) }; }, 500),
      // Classes put away. They carry the name of their subject, because the list of subjects moves on without them.
      archive: list(r.archive, (a) => {
        const classes = list(a.classes, named, 500);
        return classes.length ? { id: id(a.id), name: str(a.name, 60).trim(), at: stamp(a.at), classes } : null;
      }, 300),
      todos: list(r.todos, (t) => (str(t.title).trim() ? {
        id: id(t.id), title: str(t.title).trim(), kind: oneOf(t.kind, Object.keys(Isk.KINDS)), subjectId: subject(t.subjectId),
        due: day(t.due), time: clock(t.time), done: t.done === true, doneAt: t.done === true ? stamp(t.doneAt) : null,
      } : null)),
      reviewers: list(r.reviewers, (v) => ({
        ...lesson(v), subjectId: subject(v.subjectId), updatedAt: stamp(v.updatedAt), studiedAt: Number.isFinite(v.studiedAt) ? v.studiedAt : null,
        ...(v.archived === true && { archived: true }),
      }), 1000),
      quizzes: list(r.quizzes, (v) => ({
        id: id(v.id), title: str(v.title, 120), subjectId: subject(v.subjectId), questions: list(v.questions, question, 500), updatedAt: stamp(v.updatedAt),
      }), 1000),
      attempts: list(r.attempts, (a) => ({
        id: id(a.id), from: oneOf(a.from, ['reviewer', 'quiz']), fromId: id(a.fromId), title: str(a.title, 120),
        got: count(a.got, 5000), points: Math.max(1, count(a.points, 5000)), at: stamp(a.at),
      }), 300),
      days,
      draft: draft(r.draft),
    };
  }

  /* ------------------------------------------------------------------ */
  /* Loading and saving                                                  */
  /* ------------------------------------------------------------------ */

  let timer = 0, warned = false;
  Isk.cleanState = readState;
  Isk.state = readState(null);

  Isk.load = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { Isk.noStorage = true; }
    try {
      Isk.state = readState(raw && JSON.parse(raw));
    } catch {
      // Unreadable save: set it aside instead of overwriting it.
      try { localStorage.setItem(`${KEY}.unreadable`, raw); } catch { /* nothing more to do */ }
      Isk.state = readState(null);
    }
  };

  function save() {
    clearTimeout(timer);
    timer = 0;
    try {
      localStorage.setItem(KEY, JSON.stringify(Isk.state));
      warned = false;
    } catch {
      if (!warned) Isk.toast('Could not save on this device. Storage may be full or blocked by the browser.');
      warned = true;
    }
    Isk.afterSave();
  }

  /** Change the data, save it, redraw. */
  Isk.update = function (change) {
    change(Isk.state);
    save();
    Isk.render();
  };

  /** For typing: change now, save a moment later, and leave the screen alone. */
  Isk.updateQuietly = function (change) {
    change(Isk.state);
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  };

  const flush = () => { if (timer) save(); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  // Another tab saved something: pick it up instead of overwriting it later.
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    clearTimeout(timer);
    timer = 0;
    Isk.load();
    Isk.render();
  });

  /** Delete one item, with Undo that puts it back where it was. */
  Isk.remove = function (key, itemId, message) {
    const at = Isk.state[key].findIndex((x) => x.id === itemId);
    if (at < 0) return;
    const [item] = Isk.state[key].splice(at, 1);
    save();
    Isk.render();
    Isk.toast(message, { undo: () => Isk.update((s) => s[key].splice(Math.min(at, s[key].length), 0, item)) });
  };

  /** The way back to how these lists are right now, for Undo. */
  Isk.wayBack = function (...keys) {
    const before = keys.map((key) => [key, [...Isk.state[key]]]);
    return () => Isk.update((s) => before.forEach(([key, items]) => { s[key] = items; }));
  };

  /** Replace everything at once (restore, clear), with Undo. */
  Isk.replaceAll = function (raw, message) {
    const before = Isk.state;
    Isk.state = readState(raw);
    save();
    Isk.applySettings();
    Isk.render();
    Isk.toast(message, { undo: () => { Isk.state = before; save(); Isk.applySettings(); Isk.render(); } });
  };

  /** Nothing in it, but for the same person on the same device. */
  Isk.freshStart = () => { const { name, settings, noAccount } = Isk.state; return { name, settings, noAccount, welcomed: true }; };

  /** The example data makes way as soon as something real is uploaded. Gives a way back. */
  Isk.dropSample = function () {
    if (!Isk.state.sample) return null;
    const before = Isk.state;
    Isk.state = readState(Isk.freshStart());
    return () => { Isk.state = before; save(); Isk.render(); };
  };

  /* ------------------------------------------------------------------ */
  /* Subjects: made by typing a name, never managed up front             */
  /* ------------------------------------------------------------------ */

  Isk.find = (key, itemId) => Isk.state[key].find((x) => x.id === itemId) || null;
  Isk.subject = (subjectId) => Isk.find('subjects', subjectId) || { id: null, name: '', color: 'slate' };

  /** The id for a subject name, creating the subject when it is new. `code` is its short
   *  name ("GEC 101"), shown where the full one does not fit. */
  Isk.subjectId = function (name, code) {
    const wanted = name.trim().slice(0, 60);
    if (!wanted) return null;
    const { subjects } = Isk.state;
    const found = subjects.find((s) => s.name.toLowerCase() === wanted.toLowerCase());
    if (found && code && !found.code) found.code = code;
    if (found) return found.id;
    const uses = (color) => subjects.filter((s) => s.color === color).length;
    const color = [...Isk.COLORS].sort((a, b) => uses(a) - uses(b) || Isk.COLORS.indexOf(a) - Isk.COLORS.indexOf(b))[0];
    const subject = { id: Isk.newId(), name: wanted, color, ...(code && { code }) };
    subjects.push(subject);
    return subject.id;
  };

  /** Subjects nothing uses any more. Dropped at start-up, so Undo still works. */
  Isk.dropUnusedSubjects = function () {
    const { classes, todos, reviewers, quizzes } = Isk.state;
    const used = new Set([...classes, ...todos, ...reviewers, ...quizzes].map((x) => x.subjectId));
    Isk.state.subjects = Isk.state.subjects.filter((s) => used.has(s.id));
  };

  /* ------------------------------------------------------------------ */
  /* The archive: put away, not gone                                     */
  /* ------------------------------------------------------------------ */

  /** For use inside Isk.update(): moves classes into the archive as one entry and gives its id. */
  Isk.putAway = function (s, classes, name) {
    const ids = new Set(classes.map((c) => c.id)), entry = { id: Isk.newId(), name, at: Date.now(), classes: classes.map(({ subjectId, ...c }) => {
      const { name: subject, color, code: short } = Isk.subject(subjectId);
      return { ...c, subject, color, ...(short && { code: short }) };
    }) };
    s.archive.unshift(entry);
    s.classes = s.classes.filter((c) => !ids.has(c.id));
    return entry.id;
  };

  /** For use inside Isk.update(): puts the classes of an entry back on the schedule and gives their ids. */
  Isk.takeBack = function (s, entryId) {
    const entry = s.archive.find((a) => a.id === entryId);
    if (!entry) return [];
    s.archive = s.archive.filter((a) => a !== entry);
    return entry.classes.map(({ subject, color, code: short, ...c }) => {
      const known = s.subjects.length, subjectId = Isk.subjectId(subject, short);
      if (s.subjects.length > known) Isk.subject(subjectId).color = color;
      const back = { ...c, id: Isk.find('classes', c.id) ? Isk.newId() : c.id, subjectId };
      s.classes.push(back);
      return back.id;
    });
  };

  /** Reviewers in use, without the archived ones. */
  Isk.reviewers = () => Isk.state.reviewers.filter((r) => !r.archived);

  /* ------------------------------------------------------------------ */
  /* Studying                                                            */
  /* ------------------------------------------------------------------ */

  /** Remember how a term went. Two right in a row counts as mastered. */
  Isk.markCard = function (reviewerId, cardId, right) {
    const reviewer = Isk.find('reviewers', reviewerId);
    const found = reviewer && reviewer.cards.find((c) => c.id === cardId);
    if (found) found.streak = right ? Math.min(99, found.streak + 1) : 0;
    if (reviewer) reviewer.studiedAt = Date.now();
    Isk.studied();
  };
  Isk.studied = () => {
    const today = Isk.ymd(Isk.now());
    Isk.state.days[today] = (Isk.state.days[today] || 0) + 1;
  };

  /* ------------------------------------------------------------------ */
  /* Backup                                                              */
  /* ------------------------------------------------------------------ */

  Isk.backup = function () {
    flush();
    Isk.download(`Iskwirrel backup ${Isk.ymd(Isk.now())}.json`, JSON.stringify({ app: 'iskwirrel', data: { ...Isk.state, draft: undefined } }, null, 1));
  };

  /** What is in a backup file: the data in it, or null when it is something else. */
  Isk.readBackup = async function (file) {
    try {
      const { app, data } = JSON.parse(await file.text());
      return app === 'iskwirrel' && data ? readState(data) : null;
    } catch { return null; }
  };

  /** Puts a backup in the place of what is here. */
  Isk.restore = function (data) {
    const { noAccount, draft: waiting } = Isk.state;
    Isk.replaceAll({ ...data, welcomed: true, noAccount, draft: waiting }, 'Your backup is restored.');
  };
})(window.Isk = window.Isk || {});
