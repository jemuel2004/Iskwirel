/* What an account keeps online, so that it is the same on every device: classes, to-dos, reviewers, quizzes, scores
 * and how the student likes to study. The files that were uploaded are never sent.
 *
 * All of it is cut into small pieces, such as "classes:k3x9" or "reviewers:b71c", and only pieces that changed travel.
 * That saves mobile data. Online, every piece has a mark, a short text made from what is in it. This device remembers
 * the marks of the last time. So it can tell what was changed here, what on another device, and what on both.
 * `rev` counts the savings, and the database takes only the next number (see rules.json). A device that has missed
 * something is refused, reads what is new and tries again. That way nothing is overwritten unseen.
 */
(function (Isk) {
  'use strict';

  const LISTS = ['subjects', 'classes', 'archive', 'todos', 'reviewers', 'quizzes', 'attempts'];
  const ORDERED = ['subjects', 'classes', 'todos', 'quizzes']; // the others have a time to sort them by
  const TIMES = { archive: 'at', reviewers: 'updatedAt', attempts: 'at' };
  const SHARED = ['days', 'quizCount', 'quizLevel', 'quizTypes', 'meaningFirst']; // the theme and the like belong to a device

  /* ------------------------------------------------------------------ */
  /* Pieces: cutting everything up, and putting it together again        */
  /* ------------------------------------------------------------------ */

  const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
  const pick = (from, names) => Object.fromEntries(names.map((name) => [name, from[name]]));

  /** Everything that is kept online, as { "classes:k3x9": '{"id":"k3x9",...}' }. */
  function cut(state) {
    const s = Isk.cleanState(state);
    const out = { me: { name: s.name, settings: pick(s.settings, SHARED), setupHidden: s.setupHidden }, days: s.days, order: Object.fromEntries(ORDERED.map((list) => [list, s[list].map((x) => x.id)])) };
    for (const list of LISTS) for (const x of s[list]) out[`${list}:${x.id}`] = x;
    for (const r of s.reviewers) {
      // How well the terms are known changes with every quiz, the lesson hardly ever. So they are two pieces.
      const known = r.cards.filter((c) => c.streak).map((c) => [c.id, c.streak]);
      out[`reviewers:${r.id}`] = { ...r, studiedAt: null, cards: r.cards.map((c) => ({ ...c, streak: 0 })) };
      if (known.length || r.studiedAt) out[`marks:${r.id}`] = { at: r.studiedAt, known: Object.fromEntries(known) };
    }
    for (const key in out) out[key] = JSON.stringify(out[key]);
    return out;
  }

  /** The pieces put together again. What belongs to this device alone stays as it is `here`. */
  function glue(pieces, here) {
    const me = parse(pieces.me) || pick(here, ['name', 'settings', 'setupHidden']), order = parse(pieces.order) || {}, raw = { ...here, name: me.name, setupHidden: me.setupHidden, days: parse(pieces.days) || {}, settings: { ...here.settings, ...pick(me.settings || {}, SHARED) } };
    for (const list of LISTS) raw[list] = [];
    for (const key of Object.keys(pieces)) {
      const list = key.split(':')[0], thing = LISTS.includes(list) && parse(pieces[key]);
      if (thing) raw[list].push(thing);
    }
    for (const list of ORDERED) {
      const place = new Map((Array.isArray(order[list]) ? order[list] : []).map((id, i) => [id, i])), at = (x) => (place.has(x.id) ? place.get(x.id) : Infinity);
      raw[list].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
    }
    for (const list in TIMES) raw[list].sort((a, b) => (b[TIMES[list]] || 0) - (a[TIMES[list]] || 0));
    for (const r of raw.reviewers) {
      const marks = parse(pieces[`marks:${r.id}`]);
      if (!marks || !Array.isArray(r.cards)) continue;
      r.studiedAt = marks.at;
      for (const c of r.cards) if (c) c.streak = (marks.known || {})[c.id] || 0;
    }
    return Isk.cleanState(raw);
  }

  /** A short mark for a text. The same text always has the same one. (cyrb53 by bryc, public domain) */
  function markOf(text) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const marksOf = (pieces) => Object.fromEntries(Object.entries(pieces).map(([key, text]) => [key, markOf(text)]));

  /* ------------------------------------------------------------------ */
  /* What is new, and where                                              */
  /* ------------------------------------------------------------------ */

  /** Remembered for a piece: its mark online and its mark here, or one for both. They differ when another version of the app wrote it. */
  const pair = (online, here) => (online === here ? online : `${online} ${here}`);

  /** Compares the marks here and online with those of the last time. */
  function compare(here, online, known) {
    const plan = { take: [], drop: [], put: [], remove: [], both: [] };
    for (const key of new Set([...Object.keys(here), ...Object.keys(online)])) {
      const [then, mine = then] = (known[key] || '').split(' '), h = here[key] || '', o = online[key] || '';
      if (h === o) continue;
      const changedHere = h !== mine, changedThere = o !== then;
      // Changed on one side and deleted on the other: what was changed stays, so no work is lost.
      if (changedHere && changedThere) (!h ? plan.take : !o ? plan.put : plan.both).push(key);
      else if (changedHere) (h ? plan.put : plan.remove).push(key);
      else if (changedThere) (o ? plan.take : plan.drop).push(key);
    }
    return plan;
  }

  /** The same piece was changed on two devices. Gives what stays, and maybe a copy to keep besides. `first`: this device meets the account for the first time. */
  function settle(key, mine, theirs, first) {
    const a = parse(mine), b = parse(theirs);
    if (!a || !b) return { stays: a ? mine : theirs };
    const list = key.split(':')[0];
    if (key === 'me') return { stays: JSON.stringify(first ? { ...b, name: b.name || a.name } : { ...a, name: a.name || b.name }) };
    if (key === 'days') { const days = { ...b }; for (const d in a) days[d] = Math.max(a[d], b[d] || 0); return { stays: JSON.stringify(days) }; }
    if (key === 'order') return { stays: JSON.stringify(Object.fromEntries(ORDERED.map((name) => [name, [...new Set([...(b[name] || []), ...(a[name] || [])])]]))) };
    if (list === 'marks') return { stays: (a.at || 0) >= (b.at || 0) ? mine : theirs };
    if (list !== 'reviewers') return { stays: first ? theirs : mine };
    // Of a lesson that was edited twice, the newer one keeps its place. The other one is kept as a copy, because edits are work.
    const [newer, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a], content = (r) => JSON.stringify([r.title, r.notes, r.cards]);
    const id = Isk.newId();
    return { stays: JSON.stringify(newer), ...(content(a) !== content(b) && { copy: [`reviewers:${id}`, JSON.stringify({ ...older, id, title: `${older.title} (copy)`.trim() })] }) };
  }

  /** Two devices can have made the same subject or class. One of each is enough, and every device picks the same one. Tells if there was something to do. */
  function tidy(s) {
    const same = (list, sign, join) => {
      const kept = new Map(), moved = new Map();
      for (const x of [...list].sort((a, b) => (a.id < b.id ? -1 : 1))) { const k = sign(x); if (kept.has(k)) { moved.set(x.id, kept.get(k).id); join(kept.get(k), x); } else kept.set(k, x); }
      return moved;
    };
    const subjects = same(s.subjects, (x) => x.name.toLowerCase(), (a, b) => { if (!a.code && b.code) a.code = b.code; });
    if (subjects.size) {
      s.subjects = s.subjects.filter((x) => !subjects.has(x.id));
      for (const list of ['classes', 'todos', 'reviewers', 'quizzes']) for (const x of s[list]) if (subjects.has(x.subjectId)) x.subjectId = subjects.get(x.subjectId);
    }
    const classes = same(s.classes, (c) => (c.subjectId ? [c.subjectId, [...c.days].sort(), c.start, c.end].join() : c.id), (a, b) => { a.room = a.room || b.room; a.teacher = a.teacher || b.teacher; });
    if (classes.size) s.classes = s.classes.filter((x) => !classes.has(x.id));
    return subjects.size + classes.size > 0;
  }

  /* ------------------------------------------------------------------ */
  /* The database                                                        */
  /* ------------------------------------------------------------------ */

  let entering = false; // While somebody logs in, nothing is written on this device before everything has worked.
  const remember = (change) => Isk.keepAccount(change, entering);

  /** Asks for something of this account. Writing answers `false` when the rules refuse it. */
  async function ask(method, path, body) {
    const { uid } = Isk.account();
    for (const again of [false, true]) {
      const pass = await Isk.pass(again);
      const response = await Isk.askServer(`${Isk.KEYS.databaseURL.replace(/\/+$/, '')}/users/${uid}${path}.json?auth=${pass}${body ? '&print=silent' : ''}`, { method, ...(body && { body: JSON.stringify(body) }) });
      if (!Isk.account() || Isk.account().uid !== uid) throw Isk.trouble('left'); // logged out meanwhile
      if (response.ok) return body ? true : response.json();
      const { error = '' } = await response.json().catch(() => ({}));
      if (response.status !== 401 && response.status !== 403) throw Isk.trouble(response.status === 404 ? 'setup' : response.status >= 500 || response.status === 429 ? 'offline' : 'other', `database: ${response.status} ${error}`);
      if (!/permission denied/i.test(error)) continue; // the pass is too old, so once more with a new one
      if (body) return false;
      throw Isk.trouble('setup', 'The rules of the database do not let a student read their own data. Publish js/account/rules.json.');
    }
    throw Isk.trouble('login');
  }

  /** The texts of some pieces. Many are fetched all at once. */
  async function fetchPieces(keys, all) {
    if (!keys.length) return {};
    if (keys.length > 30 || (keys.length > 5 && keys.length > all / 3)) return (await ask('GET', '/items')) || {};
    const texts = await Promise.all(keys.map((key) => ask('GET', `/items/${encodeURIComponent(key)}`)));
    return Object.fromEntries(keys.map((key, i) => [key, texts[i]]));
  }

  /** Puts what is new online into the app, and tells what has to go there: { key: text, or null when it was deleted }. Nothing waits in here, so nobody can change anything in between. */
  function takeOver(online, got, first) {
    const { known } = Isk.account(), mine = cut(Isk.state), plan = compare(marksOf(mine), online, known), next = { ...mine }, seen = { ...known };
    let news = false;
    for (const key of plan.take) if (typeof got[key] === 'string') { next[key] = got[key]; news = true; }
    for (const key of plan.both) {
      if (typeof got[key] !== 'string') continue;
      const { stays, copy } = settle(key, mine[key], got[key], first);
      if (stays !== next[key]) { next[key] = stays; news = true; }
      if (copy) { [next[copy[0]]] = [copy[1]]; news = true; }
    }
    for (const key of plan.drop) { delete next[key]; news = true; }
    // A subject that something still uses stays, even if one device has removed it.
    if (news) for (const key of Object.keys(next)) { const [, id] = next[key].match(/"subjectId":"([\w-]+)"/) || [], subject = id && `subjects:${id}`; if (subject && !next[subject] && (mine[subject] || got[subject])) next[subject] = mine[subject] || got[subject]; }

    let pieces = mine, taken = {};
    if (news) {
      const state = glue(next, Isk.state);
      pieces = cut(state);
      taken = marksOf(pieces);
      if (tidy(state)) pieces = cut(state);
      if (entering) Isk.state = state; else { Isk.update(() => { Isk.state = state; }); Isk.applySettings(); }
    }
    const here = marksOf(pieces);
    // What came from there is known now. What both had changed is known as well, but still has to go there.
    for (const key of plan.take) if (typeof got[key] === 'string') seen[key] = pair(online[key], taken[key] || '');
    for (const key of plan.both) if (typeof got[key] === 'string') seen[key] = pair(online[key], here[key] === online[key] ? here[key] : '-');
    for (const key of Object.keys(seen)) if (!online[key]) delete seen[key];
    for (const key of Object.keys(here)) if (here[key] === online[key]) seen[key] = here[key];
    const { put, remove } = compare(here, online, seen);
    remember({ known: seen });
    return Object.fromEntries([...put.map((key) => [key, pieces[key]]), ...remove.map((key) => [key, null])]);
  }

  /** One exchange with the database. `look`: first see if something is new there. After a change here that is not needed,
   *  because the database refuses the change when this device has missed something. */
  async function exchange(look, first) {
    let { rev, known } = Isk.account(), online = Object.fromEntries(Object.entries(known).map(([key, marks]) => [key, marks.split(' ')[0]])), gone = false;
    for (let turn = 0; turn < 5; turn++, look = true) {
      let got = {};
      if (look) {
        const same = rev > 0 && (await ask('GET', '/head/rev')) === rev;
        if (same && turn) break;
        if (!same) {
          const head = await ask('GET', '/head');
          gone = Boolean(head && head.gone);
          if (gone && !entering) throw Isk.trouble('gone');
          // Nothing there: a new account, or its data was removed by hand. Then everything goes there (again).
          if (!head || gone) remember({ known: {} });
          online = (!gone && head && head.index) || {};
          rev = head ? head.rev : 0;
        }
        const { take, both, remove } = compare(marksOf(cut(Isk.state)), online, Isk.account().known);
        got = await fetchPieces([...take, ...both, ...(take.length ? remove.filter((key) => key.startsWith('subjects:')) : [])], Object.keys(online).length);
      }
      const news = takeOver(online, got, first), keys = Object.keys(news);
      remember({ rev });
      if (!keys.length) return;
      const body = { 'head/rev': rev + 1, ...(gone && { 'head/gone': null }) }, marks = Object.fromEntries(keys.map((key) => [key, news[key] && markOf(news[key])]));
      for (const key of keys) { body[`items/${key}`] = news[key]; body[`head/index/${key}`] = marks[key]; }
      if (await ask('PATCH', '', body)) {
        const now = { ...Isk.account().known, ...marks };
        for (const key of keys) if (!marks[key]) delete now[key];
        remember({ rev: rev + 1, known: now });
        return;
      }
    }
    throw Isk.trouble('other', 'The database refused to save. Publish js/account/rules.json as it is.');
  }

  /* ------------------------------------------------------------------ */
  /* When it happens                                                     */
  /* ------------------------------------------------------------------ */

  let state = 'saved'; // saved, saving, waiting (no internet), login (the password is needed again), trouble
  let timer = 0, due = 0, looked = 0, failed = 0, running = null, again = null;

  /** Can this be kept online now? The sample data never is. */
  const on = () => Boolean(Isk.account()) && !Isk.account().lost && !Isk.state.sample;

  /** How it stands, for the screens: { state, at }. */
  Isk.savedOnline = () => { const account = Isk.account(); return account && { state: account.lost ? 'login' : state, at: account.savedAt || 0 }; };

  const show = () => { if (Isk.showSaved) Isk.showSaved(); };
  function tell(news) {
    if (state === news) return;
    state = news;
    show();
  }

  /** Is there something here that is not online yet? */
  Isk.unsaved = function () {
    if (!Isk.account() || Isk.state.sample) return false;
    const { known } = Isk.account(), { put, remove } = compare(marksOf(cut(Isk.state)), Object.fromEntries(Object.entries(known).map(([key, marks]) => [key, marks.split(' ')[0]])), known);
    return put.length + remove.length > 0;
  };

  function later(ms) {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; Isk.saveOnline(); }, ms);
  }

  /** Saves online what is new here. `look`: also get what is new there. Ends when that is done or has failed, and tells how it went. */
  Isk.saveOnline = function (look = false) {
    if (!on() || entering) return Promise.resolve(false);
    if (running) { again = { look: look || Boolean(again && again.look) }; return running; }
    clearTimeout(timer);
    due = 0;
    running = (async () => {
      const wanted = look || failed > 0 || !Isk.account().rev;
      if (!wanted && !Isk.unsaved()) { tell('saved'); return true; }
      tell('saving');
      try {
        await exchange(wanted);
        failed = 0;
        if (wanted) looked = Date.now();
        remember({ savedAt: Date.now() });
        tell('saved');
        return true;
      } catch (error) {
        if (error.problem === 'left') return false;
        if (error.problem === 'gone') { goOnWithout(); Isk.toast('This account was deleted. What is on this device stays here.'); return false; }
        if (error.problem === 'login') { Isk.render(); show(); return false; }
        if (error.problem !== 'offline') console.error(error);
        failed++;
        tell(error.problem === 'offline' ? 'waiting' : 'trouble');
        // Again after 15 seconds, then a minute, then every five minutes. Coming back online tries at once.
        later([15e3, 60e3][failed - 1] || 300e3);
        return false;
      }
    })().finally(() => { running = null; if (again) { const next = again; again = null; Isk.saveOnline(next.look); } });
    return running;
  };

  /** store.js calls this after every change. A few seconds of quiet, and it goes online; at the latest after twenty. */
  Isk.afterSave = function () {
    if (!on() || entering) return;
    due = due || Date.now() + 20e3;
    if (!failed) later(Math.max(0, Math.min(4000, due - Date.now())));
  };

  /* ------------------------------------------------------------------ */
  /* Coming and going                                                    */
  /* ------------------------------------------------------------------ */

  const ASIDE = 'iskwirrel.guest';

  /** What somebody without an account has made on this device, in words: "5 classes and 2 reviewers". Empty when there is nothing. */
  Isk.whatIsHere = function () {
    const s = Isk.state;
    if (s.sample || Isk.account()) return '';
    const found = [[s.classes.length, 'class', 'classes'], [s.reviewers.length, 'reviewer'], [s.todos.length, 'to-do'], [s.archive.length, 'archived schedule']].filter(([n]) => n).map(([n, one, many]) => Isk.plural(n, one, many)), last = found.pop();
    return found.length ? `${found.join(', ')} and ${last}` : last || '';
  };

  const look = ({ settings: { theme, motion, schedule } }) => ({ theme, motion, schedule });

  /** Lets somebody in who has just signed up or logged in. `take`: what is on this device joins the account. Otherwise it
   *  is put aside until they log out. Nothing changes on this device when this fails. */
  Isk.enter = async function (who, { take = false, name = '' } = {}) {
    if (running) await running;
    const before = Isk.state, mine = Boolean(Isk.whatIsHere()), old = Isk.account(), back = Boolean(old && old.uid === who.uid);
    entering = true;
    try {
      // Whoever logs in again after "lost" goes on where it stopped.
      if (!back && !(take && mine)) Isk.state = Isk.cleanState({ settings: look(before), name: before.sample ? '' : before.name, ...(!mine && { draft: before.draft }) });
      if (name) Isk.state.name = name;
      Isk.keepAccount(back ? who : { ...who, rev: 0, known: {}, savedAt: 0 }, true);
      await exchange(true, !back);
      Object.assign(Isk.state, { welcomed: true, toured: true });
      const now = Isk.state;
      if (!back && !take && mine) try { localStorage.setItem(ASIDE, JSON.stringify(before)); } catch { throw Isk.trouble('full'); }
      entering = false;
      Isk.keepAccount({ savedAt: Date.now() });
      Isk.update(() => { Isk.state = now; });
    } catch (error) {
      Isk.state = before;
      entering = false;
      Isk.keepAccount(old);
      throw error;
    }
    looked = Date.now();
    failed = 0;
    state = 'saved';
    Isk.applySettings();
    show();
  };

  /** Is something put aside that comes back when the student logs out? */
  Isk.putAside = () => { try { return Boolean(localStorage.getItem(ASIDE)); } catch { return false; } };

  /** From now on without an account. What is on this device stays, and an account is not offered again. */
  function goOnWithout() {
    Isk.keepAccount(null);
    clearTimeout(timer);
    Isk.update((s) => { s.noAccount = true; });
    show();
  }

  /** Logs out. What the account has saved leaves this device, unless `copy` is wanted. */
  Isk.logOut = function (copy) {
    // The account goes first, so that no other tab can take the empty app for a change.
    Isk.keepAccount(null);
    clearTimeout(timer);
    let aside = null;
    try { aside = parse(localStorage.getItem(ASIDE)); localStorage.removeItem(ASIDE); } catch { /* nothing there */ }
    if (copy) { goOnWithout(); return; }
    Isk.update((s) => { Isk.state = Isk.cleanState(aside || { settings: look(s), toured: true }); });
    Isk.applySettings();
    show();
  };

  /** Deletes the account and all that it has saved online. What is on this device stays. */
  Isk.closeAccount = async function (password) {
    const { uid, email } = Isk.account(), who = await Isk.logIn(email, password);
    if (running) await running;
    Isk.keepAccount({ ...who, uid });
    clearTimeout(timer);
    // The note "gone" stays behind, without any data, so that the student's other devices do not save theirs there again.
    const rev = (await ask('GET', '/head/rev')) || 0;
    if (!(await ask('PUT', '', { head: { rev: rev + 1, gone: true } }))) throw Isk.trouble('other');
    await Isk.removeAccount(who.token);
    goOnWithout();
  };

  /** Called once, when the app starts. */
  Isk.startSync = function () {
    Isk.loadAccount();
    if (on()) later(1200);
    looked = 0;
    addEventListener('online', () => { failed = Math.min(failed, 1); Isk.saveOnline(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (timer && !failed) Isk.saveOnline(); } else if (Date.now() - looked > 60e3) Isk.saveOnline(true);
    });
    setInterval(() => { if (!document.hidden && Date.now() - looked > 600e3) Isk.saveOnline(true); }, 60e3);
  };

  Isk.syncParts = { cut, glue, compare, settle, tidy, markOf }; // for the tests
})(window.Isk = window.Isk || {});
