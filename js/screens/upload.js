/* "Upload it, check it, done": a picture of a schedule becomes the calendar, and a PDF, PowerPoint,
 * Word file or photos of pages become a reviewer. Nothing has to be typed. What was found is shown
 * first, in js/screens/check.js, and only saved from there.
 *
 * The reading itself is in js/reading/. This file has the buttons, what is seen while it reads
 * (drawn by js/making.js), and the words for when something is wrong.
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
  Isk.whyLeftOut = (problem) => LEFT_OUT[problem] || 'could not be read';

  function failed(kind, problem) {
    const [title, text, tips] = PROBLEMS[problem], schedule = kind === 'schedule';
    return Isk.sheetFrame(title, html`
      <div class="reading">${Isk.mascot('think', 'reading-sq')}
        ${text && html`<p role="alert">${text}</p>`}
        ${tips && html`<div role="alert"><ul class="tips">${tips.map((t) => html`<li>${t}</li>`)}</ul></div>`}
      </div>`, html`
        <button type="button" class="btn" data-do="${schedule ? 'addClass' : 'pasteNotes'}">${schedule ? 'Add a class yourself' : 'Paste notes'}</button>
        ${Isk.uploadButton(kind, schedule ? 'Try another picture' : 'Try another file')}`);
  }

  /* ------------------------------------------------------------------ */
  /* While it reads                                                      */
  /* ------------------------------------------------------------------ */

  const STEPS = {
    schedule: { names: ['Open', 'Read', 'Build'], titles: ['Opening your file', 'Reading your schedule', 'Building your week'] },
    lesson: { names: ['Open', 'Read', 'Write'], titles: ['Opening your file', 'Reading your lesson', 'Making your reviewer'] },
    quiz: { names: ['Open', 'Read', 'Find terms'], titles: ['Opening your file', 'Reading your lesson', 'Finding the key terms'] },
  };
  let work = null; // what is being read: { kind, from, job, news, shown, done }

  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  const left = (seconds) => (seconds < 8 ? '' : seconds < 55 ? `About ${Math.ceil(seconds / 10) * 10} seconds left` : `About ${Isk.plural(Math.max(1, Math.round(seconds / 60)), 'minute')} left`);

  function reading() {
    if (!work) return '';
    const { kind, from, shown, done, news: { step, text, left: seconds, some, name, file, files } } = work, { names, titles } = STEPS[kind];
    return Isk.making({
      kind, from, names, percent: Math.round(shown), done: Boolean(done),
      title: done ? 'Done!' : files > 1 ? 'Reading your files' : titles[step],
      name: done || (files > 1 ? `${name} (${file + 1} of ${files})` : name),
      text: done ? '' : [text, left(seconds)].filter(Boolean).join(' \u00b7 '),
      note: 'Your file stays on this device.',
    }, html`${!done && html`${some && seconds > 25 && html`<button type="button" class="btn" data-do="readEnough">Use ${some}</button>`}
      <button type="button" class="btn" data-do="closeSheet">Cancel</button>`}`);
  }

  /** How far all of the files are together, from 0 to 100. */
  const farOf = ({ step, part, file, files }) => (file * 100 + Isk.STEPS[step] + part * (Isk.STEPS[step + 1] - Isk.STEPS[step])) / files;

  /** What came out of it, in a few words. */
  function inShort(draft) {
    if (!draft) return 'All of it is on your schedule already';
    const { classes, reviewers = [] } = draft, terms = reviewers.reduce((n, r) => n + Isk.usableCards(r.cards).length, 0), said = Isk.plural(terms, 'key term');
    return classes ? `${Isk.plural(classes.length, 'class', 'classes')} found` : reviewers.length > 1 ? `${reviewers.length} reviewers${terms ? `, with ${said}` : ''}` : terms ? `${said} found` : 'Your notes are ready';
  }

  async function read(kind, files) {
    const began = Date.now(), mine = work = {
      kind, from: Isk.whatGoesIn(files), shown: 0, done: '',
      news: { step: 0, part: 0, text: '', left: 0, some: '', name: files.length > 1 ? `${files.length} files` : files[0].name, file: 0, files: 1 },
    };
    const job = mine.job = Isk.readingJob((news) => { mine.news = news; });
    // The picture follows the work at its own pace. So a quick file can be watched, and the beginning, where nothing can be measured, still moves.
    let last = '', caughtUp = null;
    const clock = setInterval(() => {
      const goal = Math.max(farOf(mine.news), mine.news.step ? 0 : 11 - 11 * Math.exp((began - Date.now()) / 5000)), way = goal - mine.shown;
      if (way > 0) mine.shown = way < 0.7 || document.hidden ? goal : mine.shown + Math.min(12, way * 0.3);
      const now = JSON.stringify([Math.round(mine.shown), mine.news]);
      if (now !== last) { last = now; Isk.refreshSheet(); }
      if (caughtUp && mine.shown >= goal) { caughtUp(); caughtUp = null; }
    }, 70);
    job.seen = () => new Promise((done) => { caughtUp = done; });
    Isk.openSheet(reading, { stage: true, touched: true, onClose() {
      clearInterval(clock);
      job.stop();
      if (caughtUp) caughtUp();
      if (mine.from.url) URL.revokeObjectURL(mine.from.url);
      if (work === mine) work = null;
    } });
    try {
      const result = await (kind === 'schedule' ? Isk.readScheduleFiles(files, job) : Isk.readLessonFiles(files, job));
      job.tell({ step: 2, part: 1 });
      await job.seen();
      if (job.stopped) return;
      const draft = Isk.draftFrom(kind, result);
      mine.done = inShort(draft);
      Isk.refreshSheet();
      Isk.madeIt();
      await pause(1000);
      if (job.stopped) return;
      if (draft) Isk.toCheck(draft, result.pictures || result.made.flatMap((f) => f.photos)); else { Isk.closeSheet(); Isk.go('#/schedule'); }
    } catch (error) {
      if (job.stopped) return;
      if (!error.problem) console.error(error);
      const problem = error.problem in PROBLEMS ? error.problem : 'other';
      Isk.openSheet(() => failed(kind, problem));
    }
  }

  /* ------------------------------------------------------------------ */
  /* Which files, and for what                                           */
  /* ------------------------------------------------------------------ */

  let picked = null; // files that wait for an answer: { kind, files }

  function start(kind, files) {
    if (!files.length) return;
    if (!Isk.state.draft) { read(kind, files); return; }
    // Something else was read before and is not saved yet. It would be lost, so that is asked first.
    picked = { kind, files };
    Isk.openSheet(() => Isk.sheetFrame(Isk.notSavedYet(), html`
      <div class="reading">${Isk.mascot('hold', 'reading-sq')}<p>Check and save it first, or let the new file take its place.</p></div>`, html`
        <button type="button" class="btn" data-do="readPicked" data-kind="${kind}">Use the new file</button>
        <button type="button" class="btn btn-main" data-do="openDraft" data-first>Check it first</button>`));
  }

  Isk.actions({
    upload(el) { const files = [...el.files]; el.value = ''; start(el.dataset.kind, files); },
    readEnough() { if (work) { work.job.enough = true; work.news = { ...work.news, text: 'Finishing the page', left: 0, some: '' }; Isk.refreshSheet(); } },
    readPicked: (el) => read(el.dataset.kind, picked.files),
  });

  /** Dropping a file on the page, or pasting a screenshot. What it is follows from the screen. Elsewhere a picture could be either, so that is asked. */
  function take(files) {
    if (!files.length || !Isk.state.welcomed || document.getElementById('sheet').open) return;
    const pictures = files.every((f) => f.type.startsWith('image/')), { hash } = location, { draft } = Isk.state;
    const kind = hash.startsWith('#/schedule') || (hash.startsWith('#/check') && draft && draft.kind === 'schedule') ? 'schedule' : hash.startsWith('#/quizzes') ? 'quiz' : 'lesson';
    if (kind !== 'lesson' || hash.startsWith('#/reviewers') || !pictures) { start(kind, files); return; }
    picked = { files };
    const run = draft ? 'startPicked' : 'readPicked';
    Isk.openSheet(() => Isk.sheetFrame(files.length > 1 ? 'What are these pictures?' : 'What is this picture?', html`
      <div class="add-menu">
        <button type="button" data-do="${run}" data-kind="schedule" data-first>${icon('calendar')}<span><strong>My class schedule</strong><small>Fill in my calendar with it</small></span></button>
        <button type="button" data-do="${run}" data-kind="lesson">${icon('book')}<span><strong>A lesson or notes</strong><small>Make a reviewer from it</small></span></button>
      </div>`));
  }
  Isk.actions({ startPicked: (el) => start(el.dataset.kind, picked.files) });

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
