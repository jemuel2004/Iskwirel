/* Before anything is saved: what was read from a file is shown here first, so that it can be checked. A schedule stands beside
 * its picture, as a list or as the week it will become. A lesson can be read through, with its key terms. What is wrong can be
 * fixed or taken out. Only "Save" puts it among your things, and "Discard" leaves everything as it was.
 *
 * Until then it waits in Isk.state.draft, on this device only: see draft() in js/store.js. The files are read in upload.js.
 */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const now = () => Isk.state.draft;
  /** The page that it belongs to. */
  const home = (d) => (d.kind === 'schedule' ? ['#/schedule', 'Schedule'] : d.quiz ? ['#/quizzes', 'Quizzes'] : ['#/reviewers', 'Reviewers']);
  const count = (n) => Isk.plural(n, 'class', 'classes');

  /** Takes something out of a list in the draft. Undo puts it back. */
  function leaveOut(owner, key, id, words) {
    const before = [...owner()[key]];
    Isk.update(() => { owner()[key] = before.filter((x) => x.id !== id); });
    Isk.toast(words, { undo: () => { if (owner()) Isk.update(() => { owner()[key] = before; }); } });
  }

  /* ------------------------------------------------------------------ */
  /* The pictures, to compare with                                       */
  /* ------------------------------------------------------------------ */

  // They stay in the memory of this page. A smaller copy is kept for a refresh, if there is room for it.
  const KEEP = 'iskwirrel.pictures';
  let pictures = { id: '', urls: [] }, folded = false;
  try { pictures = JSON.parse(sessionStorage.getItem(KEEP)) || pictures; } catch { /* then without them */ }

  /** `sources`: picture files, or the canvases that were read. */
  function keepPictures(id, sources) {
    for (const url of pictures.urls) if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
    const mine = pictures = { id, urls: sources.map((s) => (s instanceof Blob ? URL.createObjectURL(s) : '')) };
    const drawn = sources.map((source, i) => source instanceof Blob || new Promise((done) => source.toBlob((blob) => {
      if (blob && pictures === mine) { mine.urls[i] = URL.createObjectURL(blob); if (location.hash === '#/check') Isk.render(); }
      done();
    }, 'image/jpeg', 0.88)));
    try { sessionStorage.removeItem(KEEP); } catch { return; }
    if (sources.length) Promise.all(drawn).then(() => setTimeout(() => copy(id, sources).catch(() => {}), 1500));
  }

  async function copy(id, sources) {
    const most = Math.max(1200, 2000 / Math.sqrt(sources.length)), urls = [];
    for (const source of sources) {
      const from = source instanceof Blob ? await createImageBitmap(source) : source, by = Math.min(1, most / Math.max(from.width, from.height)), small = document.createElement('canvas');
      if (pictures.id !== id) return;
      small.width = Math.round(from.width * by);
      small.height = Math.round(from.height * by);
      small.getContext('2d').drawImage(from, 0, 0, small.width, small.height);
      urls.push(small.toDataURL('image/jpeg', 0.75));
    }
    sessionStorage.setItem(KEEP, JSON.stringify({ id, urls }));
  }

  /** The picture stays in view while one goes through the list. */
  function pictureBox(d, what) {
    const urls = pictures.id === d.id ? pictures.urls.filter(Boolean) : [];
    return urls.length > 0 && html`
      <section class="check-pic ${folded && 'is-folded'}" data-key="picture" aria-label="${what}">
        <div class="check-pic-top"><h2>${what}</h2><span class="hint">${!folded && 'Tap to zoom'}</span><button type="button" class="link" data-do="checkPicture" aria-expanded="${folded ? 'false' : 'true'}">${folded ? 'Show' : 'Hide'}</button></div>
        ${!folded && html`<div class="check-view">${urls.map((url, i) => html`<button type="button" class="check-shot" data-key="shot-${i}" data-do="checkZoom" aria-label="Make the picture larger or smaller"><img src="${url}" alt="${what}${urls.length > 1 ? `, ${i + 1} of ${urls.length}` : ''}"></button>`)}</div>`}
      </section>`;
  }

  /* ------------------------------------------------------------------ */
  /* A schedule                                                          */
  /* ------------------------------------------------------------------ */

  /** The classes that one has. Sample classes make way, so they do not count. */
  const mine = () => (Isk.state.sample ? [] : Isk.state.classes);

  /** Already on the schedule? A name can be read a little differently in a second picture, but no room holds two classes at once. */
  const isThere = (a) => mine().some((b) => b.start === a.start && b.end === a.end && [...b.days].sort().join() === [...a.days].sort().join()
    && (Isk.looksLike(Isk.className(b), a.subject) || (a.room !== '' && (b.room || '').toLowerCase() === a.room.toLowerCase())));

  /** What saving adds. If the old classes stay, those that are among them already are left out. */
  const added = (d) => (d.old === 'keep' ? d.classes.filter((c) => !isThere(c)) : d.classes);

  /** Classes whose time, day or name could not be read, as long as no other one is the same. */
  const missing = (d) => {
    const have = [...d.classes, ...(d.old === 'keep' ? mine().map((c) => ({ ...c, subject: Isk.className(c) })) : [])];
    return d.missed.filter((m) => !have.some((c) => {
      const meets = m.days.some((day) => c.days.includes(day));
      return m.subject ? Isk.looksLike(c.subject, m.subject) && (!m.days.length || meets) : meets && c.start < m.end && m.start < c.end;
    }));
  };
  const lost = (m) => (!m.subject ? 'name' : m.start ? 'day' : 'time');

  /** For use inside Isk.update(): puts its classes on the schedule. The old ones go to the archive, unless they stay. */
  function place(s, d) {
    const more = added(d);
    if (d.old !== 'keep' && s.classes.length) Isk.putAway(s, s.classes, Isk.archiveName());
    s.classes = [...s.classes, ...more.map(({ subject, code, color, ...c }) => {
      const subjectId = Isk.subjectId(subject, code), own = Isk.subject(subjectId);
      if (own.id) Object.assign(own, color && { color }, code && { code });
      return { ...c, days: [...c.days], subjectId };
    })];
  }

  /** How things would be if this was saved now: `look` sees Isk.state that way, and nothing of it stays. */
  function asIfSaved(d, look) {
    const real = Isk.state;
    Isk.state = real.sample ? Isk.cleanState(Isk.freshStart()) : { ...real, subjects: real.subjects.map((s) => ({ ...s })), archive: [...real.archive], todos: [] };
    try { place(Isk.state, d); return look(); } finally { Isk.state = real; }
  }

  /** After every change: the color and the code go with the subject, and the same class on several days is one class. */
  function settle(d) {
    const dressed = asIfSaved(d, () => d.classes.map((c) => { const { color, code } = Isk.subject(Isk.subjectId(c.subject, c.code)); return { ...c, color, code, subjectId: c.subject }; }));
    d.classes = Isk.joinClasses(dressed).map(({ subjectId, code, ...c }) => ({ ...c, ...(code && { code }) }));
  }

  /** What was typed for a class: a new one, or `old`. A misread name is put right in all of its classes, and so are the color and the code. */
  function put(old, { subject, code, color, ...when }) {
    const d = now(), isIt = (c) => c.subject.toLowerCase() === subject.toLowerCase(), twin = d.classes.find((c) => c !== old && isIt(c));
    const was = old && !twin && old.subject !== subject && Isk.looksLike(old.subject, subject) ? old.subject : null;
    const look = { subject, color: color || (twin ? twin.color : was && old.color) || '', code: code || (twin && (!old || old.subject !== subject) && twin.code) || '' }, fixed = { id: old ? old.id : Isk.newId(), ...when, ...look };
    Isk.update(() => {
      d.classes = (old ? d.classes.map((c) => (c === old ? fixed : c)) : [...d.classes, fixed]).map((c) => (isIt(c) || (was && c.subject === was) ? { ...c, ...look } : c));
      settle(d);
    });
    const all = d.classes.filter(isIt).length;
    if (was && all > 1) Isk.toast(`Changed to ${Isk.brief(subject)} in all ${all} classes.`);
  }

  /** All classes as they will stand on the schedule: for finding two at the same time. */
  const toCome = (d) => asIfSaved(d, () => Isk.state.classes.map((c) => ({ ...c, subject: Isk.className(c) })));

  const facts = (c) => html`<small>${[c.code !== c.subject && c.code, c.days.length > 0 && Isk.dayList(c.days), c.start && Isk.shortRange(c.start, c.end), c.room, c.teacher].filter(Boolean).map((text) => html`<span>${text}</span>`)}</small>`;
  const line = (c, words, side) => html`<div class="line"><span class="dot" data-c="${c.color || 'slate'}"></span>${words}${side}</div>`;

  function classLine(c, among) {
    const clash = Isk.clashes(c, among), name = c.subject || 'Class', which = Isk.whichClass(c, name);
    return html`<li data-key="${c.id}">${line(c, html`
      <button type="button" class="line-main" tabindex="-1" data-do="checkEdit" data-id="${c.id}"><strong>${name}</strong>${facts(c)}
        ${clash.length > 0 && html`<small class="late">Same time as ${Isk.listing(clash.map((x) => x.subject))}</small>`}</button>`,
      Isk.acts({ id: c.id, name: which }, { edit: 'checkEdit', drop: 'checkDrop' }, 'in-row'))}
      ${c.check && html`<div class="row check-ask"><span>Hard to read. Is it right?</span><button type="button" class="btn btn-small" data-do="checkRight" data-id="${c.id}" aria-label="Yes, this is right: ${which}">${icon('check')}Yes</button></div>`}</li>`;
  }

  function missedLine(m) {
    const what = lost(m), name = m.subject || 'A class without a name';
    return html`<li data-key="${m.id}">${line(m, html`<span class="line-main"><strong>${name}</strong>${facts(m)}</span>`, Isk.acts({ id: m.id, name }, { drop: 'checkDropMissed' }, 'in-row'))}
      <div class="row check-ask"><span>I could not read its ${what}.</span><button type="button" class="btn btn-small" data-do="checkMissed" data-id="${m.id}" aria-label="${name}: add the ${what}">${icon('edit')}Add the ${what}</button></div></li>`;
  }

  let shape = 'list';

  function schedule(d) {
    const have = mine().length, more = added(d), same = d.classes.filter((c) => !more.includes(c)), unread = missing(d), among = toCome(d), order = Isk.inWeekOrder(more);
    const ask = order.filter((c) => c.check), good = order.filter((c) => !c.check), asking = ask.length + unread.length;
    const picture = pictureBox(d, 'Your picture'), group = (key, title, n, lines, side) => html`<section class="card check-group ${key === 'ask' && 'is-asking'}" data-key="${key}"><div class="check-head"><h2>${title} <span class="count">${n}</span></h2>${side}</div><ul class="lines">${lines}</ul></section>`;
    return html`
      <div class="check-side ${picture && !folded && 'has-pic'} ${shape === 'week' && 'is-week'}">
        ${picture}
        <div class="check-main">
          ${have > 0 && html`<fieldset class="check-old"><legend>You have ${count(have)} on your schedule now. What is this?</legend>
            <div class="choices">${[['archive', 'A new schedule', `The old ${have === 1 ? 'class goes' : 'classes go'} to the archive.`], ['keep', 'More classes', 'They join the ones you have.']].map(([value, title, text]) => html`
              <label class="choice"><input type="radio" class="sr" name="old" value="${value}" data-change="checkOld" ${d.old === value && 'checked'}><span class="choice-frame"></span><span class="choice-text"><strong>${title}</strong><small>${text}</small></span></label>`)}</div></fieldset>`}
          ${more.length > 0 && Isk.segmented('How to show it', [['list', 'List'], ['week', 'Week']], shape, 'checkShape')}
          ${shape === 'week' && more.length > 0 ? html`${asIfSaved(d, () => Isk.weekToCome('checkEdit'))}<p class="hint center">This is how your week will look. Tap a class to fix it.</p>` : html`
            ${asking > 0 && group('ask', 'Please check', asking, [...ask.map((c) => classLine(c, among)), ...unread.map(missedLine)], ask.length > 1 && html`<button type="button" class="link" data-do="checkAllRight">${icon('check')}Yes to all</button>`)}
            ${good.length > 0 && group('good', asking || same.length ? 'Looks good' : 'Your classes', good.length, good.map((c) => classLine(c, among)))}
            ${same.length > 0 && group('same', 'On your schedule already', same.length, Isk.inWeekOrder(same).map((c) => html`<li data-key="${c.id}">${line(c, html`<span class="line-main"><strong>${c.subject}</strong>${facts(c)}</span>`)}</li>`))}`}
          <button type="button" class="link" data-do="checkAdd">${icon('plus')}Add a class that is missing</button>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* A lesson                                                            */
  /* ------------------------------------------------------------------ */

  /** A reviewer that is not saved yet. js/screens/editor.js can change it as well. */
  Isk.draftReviewer = (id) => (now() && now().kind === 'lesson' && now().reviewers.find((r) => r.id === id)) || null;

  let part = 'summary', open = '', term = null;
  const shown = (d) => d.reviewers.find((r) => r.id === open) || d.reviewers[0];
  const termsIn = (r) => Isk.usableCards(r.cards).length;
  const hasWords = (r) => termsIn(r) > 0 || r.notes.trim() !== '';

  function lesson(d, topics) {
    const r = shown(d), picture = r.photos && pictureBox(d, 'Your pictures'), several = d.reviewers.length > 1, terms = termsIn(r), show = terms ? part : 'summary', groups = topics.filter((t) => t.cards.length);
    const known = Isk.state.subjects.find((s) => s.name.toLowerCase() === r.subject.trim().toLowerCase());
    const notes = [
      r.cut && `Made from ${r.cut}.`, r.blurry && 'Parts of it are a little blurry, so look for wrong words.',
      d.quiz && !terms && 'I found no key terms to ask about. You can save it as a reviewer.', ...d.skipped.map((s) => `${s.name} was left out: ${Isk.whyLeftOut(s.problem)}.`),
    ].filter(Boolean);
    return html`
      ${notes.length > 0 && html`<div class="note-warn check-notes" data-key="notes">${icon('info')}<div>${notes.map((text) => html`<p>${text}</p>`)}</div></div>`}
      ${several && html`<div class="check-files" data-key="files"><div class="chips" role="group" aria-label="Your reviewers">${d.reviewers.map((x) => html`<button type="button" class="chip" data-key="${x.id}" data-do="checkOpen" data-id="${x.id}" aria-pressed="${x === r ? 'true' : 'false'}">${Isk.nameOf(x)}</button>`)}</div>
        <button type="button" class="link check-out" data-do="checkLeaveOut" data-id="${r.id}">${icon('trash')}Leave this one out</button></div>`}
      <div class="check-side ${picture && !folded && 'has-pic'}">
        ${picture}
        <article class="reviewer check-main" data-key="lesson-${r.id}" data-c="${known ? known.color : 'leaf'}">
          <section class="card check-about">
            <div class="field"><label for="check-title">Title</label><input id="check-title" data-input="checkTitle" value="${r.title}" maxlength="120" placeholder="e.g. Cell Biology, Chapter 3" autocomplete="off">${r.from && html`<p class="hint">From ${r.from}</p>`}</div>
            ${Isk.subjectPicker({ value: r.subject, input: 'checkSubject', pick: 'checkSubjectPick' })}
          </section>
          ${terms > 0 && Isk.segmented('What to show', [['summary', 'Summary'], ['terms', 'Key terms']], show, 'checkPart')}
          ${!topics.length && html`<p class="quiet center">There is nothing left in it.</p>`}
          ${show === 'summary' && topics.length > 0 && html`<div class="part summary" data-key="summary">${Isk.summaryOf(Isk.lesson(r), r)}</div>`}
          ${show === 'terms' && html`<div class="part" data-key="terms">${groups.map((t, i) => html`<section class="card check-group check-terms" data-key="group-${i}">${groups.length > 1 && html`<h2>${t.title || 'Key ideas'}</h2>`}
            <ul class="lines">${t.cards.map((c) => html`<li data-key="${c.id}"><div class="line"><button type="button" class="line-main" tabindex="-1" data-do="checkTerm" data-id="${c.id}"><strong>${c.term}</strong><span>${c.meaning}</span></button>${Isk.acts({ id: c.id, name: c.term }, { edit: 'checkTerm', drop: 'checkDropTerm' }, 'in-row')}</div></li>`)}</ul></section>`)}</div>`}
          ${show === 'terms' && html`<button type="button" class="link" data-do="checkTerm">${icon('plus')}Add a term that is missing</button>`}
        </article>
      </div>`;
  }

  const termSheet = () => Isk.sheetFrame(term.id ? 'Edit term' : 'Add a term', html`
    <form id="term-form" data-submit="checkTermDone">
      <div class="field"><label for="t-term">Term</label><input id="t-term" data-input="checkTermField" data-field="term" value="${term.term}" maxlength="200" required autocomplete="off" data-first></div>
      <div class="field"><label for="t-meaning">Meaning</label><textarea id="t-meaning" data-input="checkTermField" data-field="meaning" rows="4" maxlength="1000" required>${term.meaning}</textarea></div>
    </form>`, html`<button type="button" class="btn" data-do="closeSheet">Cancel</button><button class="btn btn-main" form="term-form">Done</button>`);

  /* ------------------------------------------------------------------ */
  /* The page                                                            */
  /* ------------------------------------------------------------------ */

  const heading = (d) => (d.kind === 'schedule' ? 'Check your schedule' : d.quiz ? 'Check your lesson' : d.reviewers.length > 1 ? 'Check your reviewers' : 'Check your reviewer');

  /** What to do, what the button says and whether there is anything to save, and what will be left out. */
  function texts(d, topics) {
    if (d.kind === 'schedule') {
      const n = added(d).length, all = d.classes.length, left = missing(d).length, compare = pictures.id === d.id && pictures.urls.length > 0;
      return {
        any: n > 0, save: n ? `Save ${count(n)}` : 'Nothing new to save',
        lead: all ? `I found ${count(all)}. ${compare ? `Compare ${all === 1 ? 'it' : 'them'} with your picture, fix` : 'Fix'} what is wrong, then save.${d.blurry ? ' The picture is a little blurry, so look twice.' : ''}` : 'There is no class in it right now.',
        note: left ? `${left === 1 ? 'One class is' : `${left} classes are`} not complete and will be left out.` : '',
      };
    }
    const full = d.reviewers.filter(hasWords), n = full.length, terms = termsIn(shown(d)), asks = full.some(termsIn);
    return {
      any: n > 0,
      lead: d.reviewers.length > 1 ? `I made ${d.reviewers.length} reviewers. Look at each of them, fix what is wrong, then save.`
        : `${terms ? `I found ${Isk.plural(terms, 'key term')}${topics.length > 1 ? ` in ${topics.length} topics` : ''}` : 'Your notes are ready'}. Read it through, fix what is wrong, then save.`,
      save: d.quiz && asks ? 'Save and quiz me' : n > 1 ? `Save all ${n}` : n ? 'Save reviewer' : 'Nothing to save', note: '',
    };
  }

  let last = '', spot = 0; // how far down one was before the editor was opened
  Isk.view('check', {
    title: () => heading(now()),
    tab: 'home',
    focus: true,
    exists: now,
    entered() {
      const d = now();
      if (last !== d.id) { shape = 'list'; part = d.quiz ? 'terms' : 'summary'; open = ''; folded = false; last = d.id; }
    },
    render() {
      const d = now(), topics = d.kind === 'lesson' ? Isk.topicsIn(shown(d)) : [], { lead, save, any, note } = texts(d, topics), [page, name] = home(d);
      return html`
        <div class="check">
          <div class="check-top"><a class="crumb" href="${page}">${icon('back')}${name}</a><span class="not-saved">Not saved yet</span></div>
          ${Isk.pageHead({ title: heading(d), pose: 'read' })}
          <p class="check-lead">${lead}</p>
          ${Isk.state.sample && html`<p class="hint">The sample data makes way when you save.</p>`}
          ${d.kind === 'schedule' ? schedule(d) : lesson(d, topics)}
          <footer class="check-bar">${note && html`<p role="status">${note}</p>`}
            <button type="button" class="btn btn-bad" data-do="checkDiscard">Discard</button>
            ${d.kind === 'lesson' && html`<a class="btn" href="#/reviewers/${shown(d).id}/edit" data-do="checkText">${icon('edit')}Edit</a>`}
            <button type="button" class="btn btn-main" data-do="checkSave" ${!any && 'disabled'}>${save}</button></footer>
        </div>`;
    },
    mounted(params, main, entered) {
      Isk.startWeek(main);
      Isk.startSummary(main);
      if (entered && spot) { const y = spot; spot = 0; setTimeout(() => scrollTo(0, y)); }
    },
  });

  /** The card that one is looking at: in the list of terms, or the first one of the topic that is read. */
  function lookingAt() {
    const passed = (el) => el.getBoundingClientRect().top < innerHeight * 0.55, lines = [...document.querySelectorAll('.check-terms li')].filter(passed);
    if (lines.length) return lines[lines.length - 1].dataset.key;
    const at = [...document.querySelectorAll('.summary .topic h2')].filter(passed).length - 1, topic = at > 0 && Isk.lesson(shown(now())).topics.slice(at).find((t) => t.cards.length);
    return topic ? topic.cards[0].id : '';
  }

  /* ------------------------------------------------------------------ */
  /* It is not saved yet: said on the other pages                         */
  /* ------------------------------------------------------------------ */

  Isk.notSavedYet = function () {
    const d = now();
    return d.kind === 'schedule' ? 'Your new schedule is not saved yet' : d.reviewers.length > 1 ? `Your ${d.reviewers.length} new reviewers are not saved yet` : 'Your new reviewer is not saved yet';
  };

  /** `kind`: only for a schedule, or only for lessons. */
  const waits = (kind) => now() && (!kind || kind === now().kind);
  Isk.draftNotice = (kind) => waits(kind) && html`
    <section class="notice notice-slim" data-key="draft"><p>${Isk.notSavedYet()}.</p><button type="button" class="btn btn-small btn-main" data-do="openDraft">Check it</button></section>`;
  /** The same on a page that is empty otherwise, in place of the one that asks for a file. */
  Isk.draftZone = (kind) => waits(kind) && html`
    <section class="zone" data-key="draft">${Isk.mascot('hold', 'reading-sq')}<h2>${Isk.notSavedYet()}</h2><p>See if everything is right, then save it.</p><button type="button" class="btn btn-main btn-big" data-do="openDraft">Check it</button></section>`;

  /* ------------------------------------------------------------------ */
  /* From the files to here                                              */
  /* ------------------------------------------------------------------ */

  /** What the reader found, as a draft. Null when the schedule has all of it already. */
  Isk.draftFrom = function (kind, found) {
    const d = { id: Isk.newId() };
    if (kind === 'schedule') {
      const classes = found.classes.map((c) => ({ id: Isk.newId(), subject: c.subject, code: c.code, days: [...c.days], start: c.start, end: c.end, room: c.room || '', teacher: c.teacher || '', check: !c.sure }));
      // Classes that are there already mean that it is more of the same schedule.
      Object.assign(d, { kind, classes, missed: found.missed.map((m) => ({ ...m, id: Isk.newId() })), blurry: found.blurry, old: classes.some(isThere) ? 'keep' : 'archive' });
      settle(d);
      if (!added(d).length && !missing(d).length) return null;
    } else {
      const subjects = Isk.state.sample ? [] : Isk.state.subjects;
      Object.assign(d, { kind: 'lesson', quiz: kind === 'quiz', skipped: found.skipped, reviewers: found.made.map((f) => ({
        id: Isk.newId(), title: f.title || 'Notes from my pictures', notes: f.notes, from: f.name, cards: f.cards.map(({ term: name, meaning, topic }) => ({ term: name, meaning, topic, streak: 0 })),
        subject: Isk.subject(Isk.matchSubject(f.about, subjects)).name, cut: f.cut, blurry: f.blurry, photos: f.photos.length > 0,
      })) });
    }
    return Isk.cleanState({ draft: d }).draft; // the same rules as after a refresh
  };

  /** An open sheet closes together with the page below it. */
  function openCheck() {
    if (location.hash !== '#/check') { Isk.go('#/check'); return; }
    if (document.getElementById('sheet').open) Isk.closeSheet();
    Isk.render(true);
  }

  /** Opens the page with it. `sources`: the pictures that it was read from. */
  Isk.toCheck = function (d, sources) {
    Isk.updateQuietly((s) => { s.draft = d; });
    keepPictures(d.id, sources);
    if (d.kind === 'lesson') Isk.readLife();
    openCheck();
  };

  /* ------------------------------------------------------------------ */
  /* Save, or discard                                                    */
  /* ------------------------------------------------------------------ */

  /** The way back to before it was saved, for Undo. The draft waits on its page again. */
  function wayBack(d) {
    const lists = Isk.wayBack('classes', 'archive', 'reviewers'), subjects = Isk.state.subjects.map((s) => ({ ...s })), view = Isk.state.settings.schedule, sample = Isk.dropSample();
    return () => {
      if (sample) sample(); else { Isk.updateQuietly((s) => { s.subjects = subjects; s.settings.schedule = view; s.draft = d; }); lists(); }
      Isk.go('#/check');
    };
  }

  /** The squirrel on the new page is happy with you. */
  function cheer(said) {
    setTimeout(() => {
      const perch = document.querySelector('main .head-perch, main .cover-sq'), sq = perch && perch.querySelector('.sq'), poke = perch && perch.querySelector('.poke');
      if (!sq) return;
      Isk.hop(sq);
      Isk.setPose(sq, 'cheer', 2200, poke ? poke.dataset.rest : 'read');
      if (said) Isk.say(perch, said);
    }, 260);
  }

  let saving = false;
  async function saveSchedule(d) {
    const classes = added(d), n = classes.length, old = d.old !== 'keep' && mine().length > 0, first = !mine().length && !(Isk.state.archive.length && !Isk.state.sample), said = `${count(n)}, all in place!`;
    let undo = null, shown = false;
    const save = () => {
      if (undo) return;
      undo = wayBack(d);
      Isk.showThisWeek();
      Isk.updateQuietly((s) => { place(s, d); s.draft = null; if (s.settings.schedule === 'day') s.settings.schedule = 'week'; });
      Isk.go('#/schedule', true);
    };
    // The squirrel throws them into the week, and out of sight they are saved. If the show cannot go on, they are saved without it.
    saving = true;
    try { shown = await Isk.throwIn(new Set(classes.map((c) => c.id)), { first, words: said, go: save }); } catch (error) { console.error(error); }
    saving = false;
    save();
    cheer(shown ? '' : said);
    Isk.toast(`${count(n)} saved.${old ? ' Your old schedule is under Manage.' : ''}`, { undo });
  }

  function saveLesson(d) {
    const full = d.reviewers.filter(hasWords), ids = full.map((r) => r.id), asks = full.filter(termsIn), undo = wayBack(d);
    Isk.updateQuietly((s) => {
      s.reviewers = [...full.map(({ id, title, notes, from, cards, subject }, i) => ({
        id, title: title.trim(), notes, ...(from && { from }), cards: cards.filter((c) => c.term.trim() || c.meaning.trim()).map((c) => ({ ...c })), subjectId: Isk.subjectId(subject), updatedAt: Date.now() - i, studiedAt: null,
      })), ...s.reviewers];
      s.draft = null;
    });
    const quiz = d.quiz && asks.length > 0, many = full.length > 1;
    Isk.go(quiz ? '#/quizzes' : many ? '#/reviewers' : `#/reviewers/${ids[0]}`, true);
    // One lesson goes straight on to "How long?".
    if (quiz && !many) { Isk.run('quizMe', { dataset: { id: ids[0] } }); return; }
    cheer(quiz ? 'Ready when you are!' : 'Ready to study!');
    Isk.toast(quiz ? `${Isk.plural(asks.length, 'quiz', 'quizzes')} ready to take.` : many ? `${full.length} reviewers saved.` : 'Reviewer saved.', { undo });
  }

  /** The reviewer that is open, wherever it is by now. */
  const reviewer = () => shown(now());
  const owner = ({ id }) => () => (now() && now().id === id ? now() : null);

  Isk.actions({
    openDraft: openCheck,
    checkSave() { const d = now(); if (saving || !d) return; if (d.kind === 'schedule') saveSchedule(d); else saveLesson(d); },
    checkDiscard() {
      const d = now();
      Isk.updateQuietly((s) => { s.draft = null; });
      Isk.go(home(d)[0], true);
      Isk.toast('Discarded. Nothing was saved.', { undo() { Isk.updateQuietly((s) => { s.draft = d; }); Isk.go('#/check'); } });
    },
    checkPicture() { folded = !folded; Isk.render(); },
    /** Larger, with the spot that was tapped in the middle. */
    checkZoom(el, e) {
      const view = el.parentElement, box = el.getBoundingClientRect(), x = e.detail ? (e.clientX - box.left) / box.width : 0.5, y = e.detail ? (e.clientY - box.top) / box.height : 0;
      el.classList.toggle('is-large');
      view.scrollTo(el.offsetLeft + el.offsetWidth * x - view.clientWidth / 2, el.offsetTop + el.offsetHeight * y - view.clientHeight / 2);
    },

    checkShape(el) { shape = el.dataset.value; Isk.render(); },
    checkOld: (el) => Isk.update((s) => { s.draft.old = el.value; }),
    checkRight: (el) => Isk.update((s) => { delete s.draft.classes.find((c) => c.id === el.dataset.id).check; }),
    checkAllRight() {
      const own = owner(now()), before = own().classes;
      Isk.update(() => { own().classes = before.map(({ check, ...c }) => c); });
      Isk.toast('All marked as right.', { undo: () => { if (own()) Isk.update(() => { own().classes = before; }); } });
    },
    checkEdit(el) {
      const d = now(), c = d.classes.find((x) => x.id === el.dataset.id);
      // In the week there can also be classes that one has already.
      if (c) Isk.openClass({ ...c, days: [...c.days], among: toCome(d), save: (typed) => put(c, typed) }); else Isk.run('showClass', el);
    },
    checkAdd: () => Isk.openClass({ among: toCome(now()), save: (typed) => put(null, typed) }),
    checkMissed(el) {
      const d = now(), m = d.missed.find((x) => x.id === el.dataset.id);
      Isk.openClass({ subject: m.subject, days: [...m.days], start: m.start || '', end: m.end || '', room: m.room, lost: lost(m), among: toCome(d), save(typed) { d.missed = d.missed.filter((x) => x !== m); put(null, typed); } });
    },
    checkDrop: (el) => leaveOut(owner(now()), 'classes', el.dataset.id, `${Isk.brief(now().classes.find((c) => c.id === el.dataset.id).subject || 'Class')} removed.`),
    checkDropMissed: (el) => leaveOut(owner(now()), 'missed', el.dataset.id, 'Removed.'),

    checkOpen(el) { open = el.dataset.id; Isk.render(); },
    checkLeaveOut: (el) => leaveOut(owner(now()), 'reviewers', el.dataset.id, `"${Isk.brief(Isk.nameOf(reviewer()))}" is left out.`),
    checkPart(el) { part = el.dataset.value; Isk.render(); },
    /** The editor opens where one is reading, and leads back to there. */
    checkText() { spot = scrollY; Isk.editNear(lookingAt()); },
    checkTitle: (el) => Isk.updateQuietly(() => { reviewer().title = el.value; }),
    checkSubject(el) { Isk.updateQuietly(() => { reviewer().subject = el.value; }); Isk.render(); },
    checkSubjectPick(el) { const r = reviewer(), { name } = el.dataset; Isk.updateQuietly(() => { r.subject = r.subject === name ? '' : name; }); Isk.render(); },
    checkTerm(el) {
      const c = reviewer().cards.find((x) => x.id === el.dataset.id);
      term = c ? { id: c.id, term: c.term, meaning: c.meaning } : { term: '', meaning: '' };
      Isk.openSheet(termSheet);
    },
    checkTermField(el) { term[el.dataset.field] = el.value; },
    checkTermDone(form) {
      const r = reviewer(), typed = { term: term.term.trim(), meaning: term.meaning.trim() }, empty = ['term', 'meaning'].find((key) => !typed[key]);
      if (empty) { form.querySelector(`#t-${empty}`).focus(); return; }
      Isk.closeSheet();
      const last = Isk.topicsIn(r).flatMap((t) => t.cards).pop(), topic = last && last.topic; // a new one stands at the end
      Isk.update(() => { r.cards = term.id ? r.cards.map((c) => (c.id === term.id ? { ...c, ...typed } : c)) : [...r.cards, { id: Isk.newId(), ...typed, streak: 0, ...(topic && { topic }) }]; });
    },
    checkDropTerm(el) {
      const { id, cards } = reviewer();
      leaveOut(() => Isk.draftReviewer(id), 'cards', el.dataset.id, `"${Isk.brief(cards.find((c) => c.id === el.dataset.id).term)}" removed.`);
    },
  });
})(window.Isk = window.Isk || {});
