/* "Upload it, done": a picture of a schedule becomes the calendar, and a PDF,
 * PowerPoint, Word file or photos of pages become a reviewer. Nothing has to be
 * typed; whatever was found is saved and opened right away, with Undo. From the
 * Quizzes screen a lesson goes straight on to its quiz.
 *
 * The reading itself is in js/reading/. This file has the buttons, the progress
 * sheet, the words for when something is wrong, and what happens with the result.
 */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const ACCEPT = {
    schedule: 'image/*,.pdf,application/pdf',
    lesson: '.pdf,.ppt,.pptx,.pps,.ppsx,.pptm,.docx,image/*,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.presentationml.slideshow,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  const chooser = (kind) => html`<input type="file" class="sr" accept="${ACCEPT[kind === 'schedule' ? 'schedule' : 'lesson']}" multiple data-change="upload" data-kind="${kind}">`;

  /** A button that opens the file chooser: 'schedule', 'lesson', or 'quiz' for a lesson that goes straight to its quiz. */
  Isk.uploadButton = (kind, label, className = 'btn btn-main') => html`<label class="${className}">${icon('upload')}${label}${chooser(kind)}</label>`;
  /** The same, as a line of the Add menu. */
  Isk.uploadLine = (kind, title, text) => html`<label>${icon('upload')}<span><strong>${title}</strong><small>${text}</small></span>${chooser(kind)}</label>`;

  /** An empty page has one thing to do: put a file in. `more` is a line for those who have none. */
  Isk.uploadZone = ({ kind, title, text, label, more }) => html`
    <section class="zone">
      ${Isk.uploadArt(kind)}
      <h2>${title}</h2><p>${text}</p>
      ${Isk.uploadButton(kind, label, 'btn btn-main btn-big')}
      <p class="hint only-keys">You can also drop the file anywhere on this page.</p>
      ${more && html`<p class="hint">${more}</p>`}
    </section>`;

  /* ------------------------------------------------------------------ */
  /* When it does not work                                               */
  /* ------------------------------------------------------------------ */

  const SHARPER = ['For a photo, tap the screen to focus, hold the phone still, and take it in good light.', 'Did you get the picture in a chat? Open it there in full size first, or ask for the original file.'];
  const PROBLEMS = {
    tools: ['The reading tools are not on this device yet', 'Connect to the internet once and try again. After that, uploads also work offline.'],
    'schedule type': ['This kind of file cannot be read', 'Upload a screenshot, a photo or a PDF of your schedule.'],
    type: ['This kind of file cannot be read', 'Upload a PDF, a PowerPoint (.ppt or .pptx), a Word file (.docx) or pictures of the pages.'],
    'old word': ['This is an older Word file', 'Open it in Word, choose Save As, and pick PDF or Word Document (.docx). Then upload that copy.'],
    empty: ['This file is empty', 'Download it again, then upload the new copy.'],
    big: ['This file is too big', 'Files up to 300 MB can be read. Try saving only the pages you need as a PDF.'],
    open: ['This file could not be opened', 'If it is in Google Drive or iCloud, download it to this device first.'],
    damaged: ['This file could not be read', 'It may be damaged or only partly downloaded. Check that it opens on your device, then try again.'],
    password: ['This file is locked with a password', 'Save a copy without the password, then upload the copy.'],
    picture: ['This picture could not be opened', 'Take a screenshot of it, then upload the screenshot.'],
    blurry: ['This picture is too blurry to read', null, ['A screenshot is always sharp. Use one if you can.', ...SHARPER]],
    'blurry lesson': ['This is too blurry to read', null, ['The PDF or PowerPoint file itself is read best. Use it if you can.', ...SHARPER]],
    'no classes': ['I could not find classes in that picture', null, ['Use a screenshot if you can. It is sharper than a photo.', 'Show the whole schedule, with its days and times.', 'For a photo, hold the phone straight above the page, in good light.', 'Handwriting cannot be read yet.']],
    'no times': ['I could see your classes, but not read their times', null, ['Use a screenshot if you can. It is sharper than a photo.', 'For a photo, come closer and hold the phone straight above the page, in good light.', 'Very small or pale print is hard to read. Try the picture in its full size.']],
    'no lesson': ['I could not find a lesson in that file', null, ['Files with headings, terms and explanations work best.', 'For photos, show one full page at a time, straight and in good light.', 'Handwriting cannot be read yet.']],
    other: ['Something went wrong while reading', 'Please try again. If it happens again, upload a screenshot or a PDF of the same page.'],
  };

  /** The same in a few words, for one file among others that did work. */
  const LEFT_OUT = { type: 'not a PDF, PowerPoint or Word file', 'old word': 'an older Word file', empty: 'empty', big: 'too big', open: 'could not be opened', damaged: 'could not be read', password: 'locked with a password', picture: 'could not be opened', 'blurry lesson': 'too blurry to read', 'no lesson': 'no lesson found in it' };

  function failed() {
    const [title, text, tips] = PROBLEMS[work.problem], schedule = work.kind === 'schedule';
    return Isk.sheetFrame(title, html`
      <div class="reading">${Isk.mascot('think', 'reading-sq')}
        ${text && html`<p role="alert">${text}</p>`}
        ${tips && html`<div role="alert"><ul class="tips">${tips.map((t) => html`<li>${t}</li>`)}</ul></div>`}
      </div>`, html`
        <button type="button" class="btn" data-do="${schedule ? 'addClass' : 'pasteNotes'}">${schedule ? 'Add a class yourself' : 'Paste notes'}</button>
        ${Isk.uploadButton(work.kind, schedule ? 'Try another picture' : 'Try another file')}`);
  }

  /* ------------------------------------------------------------------ */
  /* While it reads                                                      */
  /* ------------------------------------------------------------------ */

  let work = null; // { kind, job, news, problem, found }

  const left = (seconds) => (seconds < 8 ? '' : seconds < 55 ? `About ${Math.ceil(seconds / 10) * 10} seconds left. ` : `About ${Isk.plural(Math.max(1, Math.round(seconds / 60)), 'minute')} left. `);

  function reading() {
    if (!work) return '';
    if (work.problem) return failed();
    if (work.found) return askOld();
    const { text, part, left: seconds, some } = work.news, percent = Math.round(part * 100);
    return Isk.sheetFrame({ schedule: 'Reading your schedule', lesson: 'Making your reviewer', quiz: 'Making your quiz' }[work.kind], html`
      <div class="reading">
        ${Isk.mascot('read', 'reading-sq')}
        <p class="reading-text" role="status">${text}</p>
        <div class="bar is-busy" role="progressbar" aria-label="How far it is" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${Math.max(4, percent)}%"></span></div>
        <p class="hint">${left(seconds)}Your file stays on this device.</p>
      </div>`, html`
        ${some && seconds > 25 && html`<button type="button" class="btn" data-do="readEnough">Use what is read so far</button>`}
        <button type="button" class="btn" data-do="closeSheet">Cancel</button>`);
  }

  const pause = (ms) => new Promise((done) => setTimeout(done, Math.max(0, ms)));

  async function start(kind, files) {
    if (!files.length) return;
    const began = Date.now(), job = Isk.readingJob((news) => { if (work === mine) { mine.news = { left: 0, some: false, ...news }; Isk.refreshSheet(); } });
    const mine = { kind, job, news: { text: 'Opening your file', part: 0, left: 0, some: false }, problem: null, found: null };
    work = mine;
    Isk.openSheet(reading, { touched: true, onClose: () => { job.stop(); if (work === mine) work = null; } });
    try {
      const found = await (kind === 'schedule' ? Isk.readScheduleFiles(files, job) : Isk.readLessonFiles(files, job));
      // Very quick files: let the sheet be seen instead of flashing by.
      await pause(800 - (Date.now() - began));
      if (job.stopped) return;
      if (kind === 'schedule') gotSchedule(found); else saveLessons(found, kind === 'quiz');
    } catch (error) {
      if (job.stopped) return;
      if (!error.problem) console.error(error);
      mine.problem = error.problem in PROBLEMS ? error.problem : 'other';
      Isk.refreshSheet();
    }
  }

  /* ------------------------------------------------------------------ */
  /* What was found                                                      */
  /* ------------------------------------------------------------------ */

  let note = null; // the message above a fresh upload: { kind, ids, missed, blurry, pictures, cuts, back }

  function dropNote() {
    if (note) for (const url of note.pictures || []) URL.revokeObjectURL(url);
    note = null;
  }

  /** Already on the schedule? A name can be read a little differently in a second picture, but no room holds two classes at once. */
  const sameClass = (a) => (b) => b.start === a.start && b.end === a.end && [...b.days].sort().join() === [...a.days].sort().join()
    && (Isk.looksLike(Isk.subject(b.subjectId).name, a.subject) || (a.room !== '' && (b.room || '').toLowerCase() === a.room.toLowerCase()));

  function gotSchedule(found) {
    const { classes, sample } = Isk.state;
    if (sample || !classes.length) { saveSchedule(found); return; }
    // A second picture can be the other half of the schedule, or the one of a new term.
    if (found.classes.every((c) => classes.some(sameClass(c)))) { Isk.closeSheet(); Isk.go('#/schedule'); Isk.toast('These classes are already on your schedule.'); return; }
    work.found = found;
    Isk.refreshSheet();
  }

  function askOld() {
    const n = work.found.classes.length, old = Isk.state.classes.length;
    return Isk.sheetFrame(`Found ${Isk.plural(n, 'class', 'classes')}`, html`
      <div class="reading">${Isk.mascot('hold', 'reading-sq')}
        <p>You already have ${Isk.plural(old, 'class', 'classes')} on your schedule. Is this a new schedule, or more of the same one?</p>
      </div>`, html`
        <button type="button" class="btn" data-do="keepOldClasses">Add to my schedule</button>
        <button type="button" class="btn btn-main" data-do="archiveOldClasses" data-first>New, archive the old one</button>`);
  }

  function saveSchedule({ classes, missed, blurry, pictures }, archive) {
    const fresh = Isk.dropSample(), old = Isk.state.classes, view = Isk.state.settings.schedule, ids = new Set(), first = !old.length && !Isk.state.archive.length;
    let put = null;
    const added = archive ? classes : classes.filter((c) => !old.some(sameClass(c)));
    Isk.closeSheet();
    dropNote();
    Isk.showThisWeek();
    Isk.update((s) => {
      if (archive) put = Isk.putAway(s, old, Isk.archiveName());
      const mine = Isk.joinClasses(added.map((c) => ({ id: Isk.newId(), subjectId: Isk.subjectId(c.subject, c.code), days: [...c.days], start: c.start, end: c.end, room: c.room || '', teacher: c.teacher || '', ...(!c.sure && { check: true }) })));
      mine.forEach((c) => ids.add(c.id));
      s.classes.push(...mine);
      if (view === 'day') s.settings.schedule = 'week';
    });
    note = {
      kind: 'schedule', ids, missed, blurry, pictures: [], archived: archive && old.length,
      back: fresh || (() => Isk.update((s) => { s.classes = s.classes.filter((c) => !ids.has(c.id)); if (put) Isk.takeBack(s, put); s.settings.schedule = view; })),
    };
    const mine = note, words = `${Isk.plural(ids.size, 'class', 'classes')}${missed.length ? '' : ', all'} in place!`;
    Isk.throwIn(ids, { first, words }).catch(console.error).then((shown) => {
      cheer(shown ? '' : words); // or it has said so already
      // The picture stays at hand for comparing, until the message is closed.
      pictures.forEach((canvas, i) => canvas.toBlob((blob) => { if (blob && note === mine) { mine.pictures[i] = URL.createObjectURL(blob); Isk.render(); } canvas.width = 0; }, 'image/jpeg', 0.85));
    });
  }

  function saveLessons({ made: found, skipped }, quiz) {
    const fresh = Isk.dropSample(), ids = found.map(() => Isk.newId());
    Isk.closeSheet();
    dropNote();
    Isk.update((s) => {
      found.forEach((f, i) => s.reviewers.unshift({
        id: ids[i], title: f.title || 'Notes from my pictures', subjectId: Isk.matchSubject(f.about, s.subjects), notes: f.notes, from: f.name.slice(0, 120),
        cards: f.cards.map((c) => ({ id: Isk.newId(), term: c.term, meaning: c.meaning, streak: 0, ...(c.topic && { topic: c.topic }) })), updatedAt: Date.now() + i, studiedAt: null,
      }));
    });
    const terms = found.reduce((n, f) => n + f.cards.length, 0), back = fresh || (() => Isk.update((s) => { s.reviewers = s.reviewers.filter((r) => !ids.includes(r.id)); }));
    note = { kind: 'lesson', ids: new Set(ids), cuts: new Map(found.map((f, i) => [ids[i], f.cut])), blurry: new Set(ids.filter((id, i) => found[i].blurry)), back };
    const left = skipped.map((s) => `${s.name} was left out: ${LEFT_OUT[s.problem] || 'could not be read'}.`).join(' ');
    const askable = ids.filter((id) => Isk.usableCards(Isk.find('reviewers', id).cards).length);
    if (quiz && askable.length) {
      Isk.go('#/quizzes');
      // One lesson: straight on to "How long?". It is made from terms, so a lesson without any stays a reviewer.
      if (found.length === 1) Isk.run('quizMe', { dataset: { id: askable[0] } }); else Isk.toast(`${Isk.plural(askable.length, 'quiz', 'quizzes')} ready. ${left}`, { undo: back });
    } else if (found.length === 1) { Isk.go(`#/reviewers/${ids[0]}`); if (quiz || left) Isk.toast(`${quiz ? 'I found no terms to ask about, so here are your notes. ' : ''}${left}`); }
    else { Isk.go('#/reviewers'); Isk.toast(`${Isk.plural(found.length, 'reviewer')} made, with ${Isk.plural(terms, 'term')}. ${left}`, { undo: back }); }
    cheer(terms ? `${Isk.plural(terms, 'term')} found!` : 'All done!');
  }

  /** Classes whose time, day or name could not be read, as long as they are not on the schedule. */
  const stillMissed = () => note.missed.filter((m) => !Isk.state.classes.some((c) => {
    const meets = m.days.some((d) => c.days.includes(d));
    return m.subject ? Isk.looksLike(Isk.subject(c.subjectId).name, m.subject) && (!m.days.length || meets) : meets && c.start < m.end && m.start < c.end;
  }));
  const lost = (m) => (!m.subject ? 'name' : m.start ? 'day' : 'time');
  const whenMissed = (m) => [m.days.length > 0 && Isk.dayList(m.days), m.start && Isk.timeRange(m.start, m.end)].filter(Boolean).join(' · ');

  /** The squirrel on the new screen is happy with you. */
  function cheer(words) {
    setTimeout(() => {
      const perch = document.querySelector('main .head-perch, main .cover-sq'), sq = perch && perch.querySelector('.sq');
      if (!sq) return;
      const poke = perch.querySelector('.poke');
      Isk.hop(sq);
      Isk.setPose(sq, 'cheer', 2200, poke ? poke.dataset.rest : 'read');
      if (words) Isk.say(perch, words);
    }, 260);
  }

  /** Shown above the calendar, or above the new reviewer, until it is closed. */
  Isk.uploadNote = function (kind, id) {
    if (!note || note.kind !== kind || (kind === 'lesson' && !note.ids.has(id))) return null;
    const close = html`<button type="button" class="icon-btn" data-do="closeUploadNote" data-id="${id || ''}" aria-label="Close this message">${icon('close')}</button>`;
    if (kind === 'schedule') {
      const mine = Isk.state.classes.filter((c) => note.ids.has(c.id)), unsure = mine.filter((c) => c.check).length, missed = stillMissed();
      if (!mine.length) return null;
      return html`
        <section class="notice notice-new" data-key="upload-note">
          <p role="status"><strong>${Isk.plural(mine.length, 'class', 'classes')} added from your picture.</strong> ${unsure ? `${unsure === 1 ? 'One was' : `${unsure} were`} hard to read and ${unsure === 1 ? 'has' : 'have'} a “?”. ` : ''}${note.blurry && unsure + missed.length > 0 ? 'The picture is a little blurry, and a sharper one is read better. ' : ''}Tap a class to check or fix it.${note.archived ? ' Your old schedule is under Manage.' : ''}</p>
          <div class="row">${note.pictures.some(Boolean) && html`<button type="button" class="btn btn-small" data-do="comparePicture">${icon('eye')}Compare</button>`}
            ${unsure > 0 && html`<button type="button" class="btn btn-small" data-do="allRight">${icon('check')}All right</button>`}
            <button type="button" class="btn btn-small" data-do="undoUpload">Undo</button></div>${close}
          ${missed.length > 0 && html`<div class="notice-ask" role="group" aria-label="Classes to add yourself"><span>I could not read the ${[...new Set(missed.map(lost))].join(' or the ')} of ${missed.length === 1 ? 'this one. Tap it to add it.' : 'these. Tap one to add it.'}</span><div class="chips notice-chips">${missed.map((m) => html`<button type="button" class="chip" data-do="addMissed" data-n="${note.missed.indexOf(m)}">${[m.subject, whenMissed(m)].filter(Boolean).join(' · ')}</button>`)}</div></div>`}
        </section>`;
    }
    const r = Isk.find('reviewers', id), subjects = Isk.state.subjects.slice(0, 12), cut = note.cuts.get(id);
    return html`
      <section class="notice notice-new notice-lesson" data-key="upload-note">
        <p role="status"><strong>${r.cards.length ? `${Isk.plural(r.cards.length, 'term')} found in ${r.from}.` : `Your notes from ${r.from} are ready.`}</strong> ${cut && `Made from ${cut}. `}${note.blurry.has(id) ? 'Parts of it are a little blurry, so read it through once and fix what is wrong.' : 'Read it through once, because a file can be misread.'}</p>
        ${note.ids.size === 1 && html`<div class="row"><button type="button" class="btn btn-small" data-do="undoUpload">Undo</button></div>`}${close}
        ${!r.subjectId && subjects.length > 0 && html`<div class="notice-ask" role="group" aria-label="Which subject is it for?"><span>Which subject is it for?</span><div class="chips notice-chips">${subjects.map((s) => html`<button type="button" class="chip" data-c="${s.color}" data-do="uploadSubject" data-id="${id}" data-subject="${s.id}">${s.name}</button>`)}</div></div>`}
      </section>`;
  };

  /** The picture and the classes that came out of it, side by side. */
  function compare() {
    if (!note) return '';
    const mine = Isk.inWeekOrder(Isk.state.classes.filter((c) => note.ids.has(c.id)));
    return Isk.sheetFrame('Compare with your picture', html`<div class="compare">
      <div>${note.pictures.filter(Boolean).map((url) => html`<button type="button" class="compare-pic" data-do="zoomPicture" aria-label="Make the picture larger or smaller"><img src="${url}" alt="The schedule you uploaded"></button>`)}
        <p class="hint">Tap the picture to zoom in. Tap a class to fix it.</p></div>
      <ul class="found-list compare-list">${mine.map((c) => html`<li data-key="${c.id}"><button type="button" data-do="fixCompared" data-id="${c.id}"><strong>${Isk.className(c)}${c.check && html`<span class="check-mark" title="Hard to read">?</span>`}</strong>
        <small>${Isk.subject(c.subjectId).code && `${Isk.subject(c.subjectId).code} · `}${Isk.dayList(c.days)} · ${Isk.timeRange(c.start, c.end)}${c.room && ` · ${c.room}`}${c.teacher && ` · ${c.teacher}`}</small></button></li>`)}${stillMissed().map((m) => html`<li><button type="button" data-do="addMissed" data-back="compare" data-n="${note.missed.indexOf(m)}"><strong>${m.subject || 'No name'}<span class="check-mark" title="Could not be read">?</span></strong><small>${whenMissed(m) && `${whenMissed(m)} · `}Not added yet: ${{ name: 'type its name', day: 'pick its day', time: 'set its time' }[lost(m)]}</small></button></li>`)}</ul></div>`,
      html`<button type="button" class="btn btn-main" data-do="closeSheet">Done</button>`);
  }

  /** Several classes can be fixed in a row: closing the form leads back to the picture. */
  const backToCompare = () => { if (note && location.hash.startsWith('#/schedule')) Isk.run('comparePicture'); };

  Isk.actions({
    upload(el) { const files = [...el.files]; el.value = ''; start(el.dataset.kind, files); },
    readEnough() { if (work) { work.job.enough = true; work.news = { ...work.news, text: 'Finishing the page', some: false }; Isk.refreshSheet(); } },
    keepOldClasses: () => saveSchedule(work.found, false),
    archiveOldClasses: () => saveSchedule(work.found, true),
    closeUploadNote(el) { if (note.kind === 'lesson' && note.ids.size > 1) note.ids.delete(el.dataset.id); else dropNote(); Isk.render(); },
    undoUpload() {
      const { back, kind } = note;
      dropNote();
      if (kind === 'lesson') Isk.go('#/reviewers');
      back();
      Isk.toast(kind === 'schedule' ? 'Your schedule is back to how it was.' : 'The new reviewer was removed.');
    },
    uploadSubject: (el) => Isk.update(() => { Isk.find('reviewers', el.dataset.id).subjectId = el.dataset.subject; }),
    addMissed(el) {
      const mine = note, m = mine.missed[el.dataset.n], before = new Set(Isk.state.classes.map((c) => c.id)), { back } = el.dataset;
      Isk.openClass({ subject: m.subject, days: [...m.days], start: m.start || '', end: m.end || '', room: m.room || '', lost: lost(m) }, () => {
        // It came out of the picture too: it is in the list, and Undo takes it back.
        const added = Isk.state.classes.find((c) => !before.has(c.id));
        if (added) mine.ids.add(added.id);
        Isk.render();
        if (back) backToCompare();
      });
    },
    fixCompared: (el) => Isk.editClass(el.dataset.id, backToCompare),
    comparePicture: () => Isk.openSheet(compare, { wide: true }),
    zoomPicture: (el) => el.classList.toggle('is-large'),
    readPicked(el) { const { files } = picked; start(el.dataset.kind, files); },
  });

  /* ------------------------------------------------------------------ */
  /* Dropping a file on the page, or pasting a screenshot                */
  /* ------------------------------------------------------------------ */

  let picked = null;

  /** What it is follows from the screen. Elsewhere a picture could be either, so that is asked. */
  function take(files) {
    if (!files.length || !Isk.state.welcomed || document.getElementById('sheet').open) return;
    const pictures = files.every((f) => f.type.startsWith('image/')), { hash } = location;
    const kind = hash.startsWith('#/schedule') ? 'schedule' : hash.startsWith('#/quizzes') ? 'quiz' : 'lesson';
    if (kind !== 'lesson' || hash.startsWith('#/reviewers') || !pictures) { start(kind, files); return; }
    picked = { files };
    Isk.openSheet(() => Isk.sheetFrame(files.length > 1 ? 'What are these pictures?' : 'What is this picture?', html`
      <div class="add-menu">
        <button type="button" data-do="readPicked" data-kind="schedule" data-first>${icon('calendar')}<span><strong>My class schedule</strong><small>Fill in my calendar with it</small></span></button>
        <button type="button" data-do="readPicked" data-kind="lesson">${icon('book')}<span><strong>A lesson or notes</strong><small>Make a reviewer from it</small></span></button>
      </div>`));
  }

  const carries = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let over = 0;
  addEventListener('dragover', (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    document.body.classList.add('is-dropping');
    clearTimeout(over);
    over = setTimeout(() => document.body.classList.remove('is-dropping'), 250);
  });
  addEventListener('drop', (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    document.body.classList.remove('is-dropping');
    take([...e.dataTransfer.files]);
  });
  addEventListener('paste', (e) => {
    const { files, types } = e.clipboardData || { files: [], types: [] };
    if (files.length && !types.includes('text/plain')) { e.preventDefault(); take([...files]); }
  });

  /* ------------------------------------------------------------------ */
  /* Ready for uploads without internet                                  */
  /* ------------------------------------------------------------------ */

  const served = location.protocol.startsWith('http') && 'caches' in window && 'serviceWorker' in navigator;

  /** Are the reading tools kept on this device? */
  Isk.toolsKept = async function () {
    if (!served) return true;
    for (const file of Isk.toolFiles()) if (!(await caches.match(file))) return false;
    return true;
  };

  /** Fetching them once is enough: sw.js keeps what it sees, as soon as it looks after this page. */
  Isk.keepTools = async function (tell = () => {}) {
    if (!served) return;
    const { serviceWorker } = navigator;
    await serviceWorker.ready;
    if (!serviceWorker.controller) await new Promise((done) => { serviceWorker.addEventListener('controllerchange', done, { once: true }); setTimeout(done, 5000); });
    await Isk.fetchTools(Isk.readingJob(tell));
    // The last one is put away a moment after it has arrived.
    for (let i = 0; i < 20 && !(await Isk.toolsKept()); i++) await new Promise((done) => setTimeout(done, 150));
    dispatchEvent(new Event('toolskept'));
  };

  // On Wi-Fi this happens by itself, a little after the start. On mobile data it waits for the first upload.
  const net = navigator.connection || {};
  if (served && !net.saveData && net.type !== 'cellular') addEventListener('load', () => setTimeout(() => Isk.keepTools().catch(() => {}), 4000));
})(window.Isk = window.Isk || {});
