/* The introduction: five steps for people who open Iskwirrel for the first time. The school day behind it is in
 * js/journey.js. The pages for signing up and logging in stand in the same place, after the last step. They are in account.js.
 *
 * It comes once. `toured` in the saved data tells that it was seen or skipped, and `welcomed` that somebody is inside the
 * app. Who has seen it but is not inside yet starts at the last step, where one can sign up, log in, or go on without.
 *
 * All pages lie next to each other. `shown.page` says which one is in view, and 1.5 is halfway to the next one, for a finger.
 */
(function (Isk) {
  'use strict';
  const { html, icon, raw } = Isk;

  const LAST = 5, FORMS = ['login', 'signup', 'forgot'];
  const NAMES = ['Welcome to Iskwirrel', 'What is Iskwirrel?', 'What can it do?', 'How does it work?', 'Ready for tomorrow?'];

  let again = false;    // somebody inside the app wants to see the introduction once more
  let staying = null;   // the page that stays in view while an account opens, and while the squirrel walks through its door
  let inside = false;   // was somebody inside the app already when that began?
  let fresh = false;    // walking through the steps now; otherwise the last one is only a place to log in
  let began = null;     // where in the history all of this was opened
  let trail = [];       // the steps in the order in which they were seen
  let shown = { page: 0, rise: 0, pan: 700, heights: [] };
  let goal = 0, hold = null, watching = null;

  /** What to show for an address: a number from 1 to 5, "login", "signup" or "forgot". `null`: a screen of the app. */
  Isk.tourAt = function (page, id) {
    const { welcomed, toured } = Isk.state, account = Isk.account();
    if (staying) return staying;
    if (FORMS.includes(page) && (!account || account.lost)) return page;
    if (page === 'tour' && (!welcomed || again)) return Math.max(1, Math.min(LAST, Math.round(Number(id)) || 1));
    return welcomed ? null : toured ? LAST : 1;
  };
  const pageOf = (at) => (typeof at === 'number' ? at - 1 : LAST);

  /* ------------------------------------------------------------------ */
  /* The five pages                                                      */
  /* ------------------------------------------------------------------ */

  const chalk = (words) => html`<span class="chalk">${words}${raw('<svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M3 8C38 3 78 3 112 6 146 9 172 8 197 4"/></svg>')}</span>`;

  const GOOD = [
    ['clock', 'It saves you time', 'No typing, and no copying from slides.'],
    ['motion', 'It helps you remember', 'Quizzes ask first what you know least.'],
    ['offline', 'It works without internet', 'And the files you upload never leave your device.'],
  ];

  const cards = () => [
    ['calendar', 'leaf', 'Schedule', 'Your classes in one weekly timetable'],
    ['book', 'clay', 'Reviewers', 'Lessons explained in short paragraphs'],
    ['quiz', 'plum', 'Quizzes', 'Ready to take, easy to difficult'],
    ['cards', 'sky', 'Flashcards', 'Flip them and test yourself'],
    ['check', 'berry', 'To-do list', 'Type “quiz fri 3pm”, and the date is set'],
    Isk.accountsOn() ? ['cloud', 'lagoon', 'All devices', 'Log in, and your work is there'] : ['download', 'lagoon', 'Backup', 'Save everything in one file'],
  ];

  const HOW = [
    ['plus', html`<span class="tour-phone">Tap the orange + button</span><span class="tour-wide">Click Add new</span>`, html`<span class="tour-phone">It is at the bottom of every screen.</span><span class="tour-wide">It is at the top of the menu.</span>`],
    ['upload', 'Pick your file', 'A photo of your schedule, or a lesson as PDF, PowerPoint or Word.'],
    ['check', 'Check it, then save', 'Iskwirrel reads it and shows you what it found.'],
    ['quiz', 'Study and test yourself', 'Read the reviewer, flip the flashcards, then take the quiz.'],
  ];

  function closing() {
    const { welcomed } = Isk.state;
    if (Isk.account() && !Isk.account().lost) return html`
      <h1 tabindex="-1" id="tour-5">You are ${chalk('all set!')}</h1>
      <p class="tour-lead">Your classes, reviewers and scores are saved online and on this device.</p>
      <button type="button" class="btn btn-main btn-big btn-wide" data-do="tourLeave">Back to the app</button>`;
    return html`
      <h1 tabindex="-1" id="tour-5">Ready for ${chalk('tomorrow?')}</h1>
      <p class="tour-lead">${Isk.accountsHere() ? 'With a free account, your schedule, reviewers and scores are safe online and the same on all your devices.' : 'Everything you make is saved on this device. You do not need an account.'}</p>
      <div class="tour-doors">
        <a class="btn btn-main btn-big" href="#/signup">Sign up</a>
        <a class="btn btn-big" href="#/login">Log in</a>
        <button type="button" class="btn btn-quiet" data-do="${welcomed ? 'tourLeave' : 'tourGuest'}">${welcomed ? 'Go on without an account' : 'Use it without an account'}</button>
      </div>`;
  }

  const pages = () => [
    html`<h1 tabindex="-1" id="tour-1">Welcome to ${chalk('Iskwirrel!')}</h1>
      <p class="tour-lead">Your schedule, your reviewers and your quizzes in one place, made from the files you already have.</p>
      <button type="button" class="btn btn-main btn-big btn-wide" data-do="tourNext">Get started</button>`,
    html`<h1 tabindex="-1" id="tour-2">What is ${chalk('Iskwirrel?')}</h1>
      <p class="tour-lead">A study helper for students. You upload your class schedule and your lessons, and it turns them into a calendar, reviewers and quizzes.</p>
      <ul class="tour-rows">${GOOD.map(([name, title, text]) => html`<li><span class="tour-mark">${icon(name)}</span><span><strong>${title}</strong><small>${text}</small></span></li>`)}</ul>`,
    html`<h1 tabindex="-1" id="tour-3">What can ${chalk('it do?')}</h1>
      <ul class="tour-cards">${cards().map(([name, color, title, text], i) => html`<li data-c="${color}" style="--n:${i}"><span class="tour-tile">${icon(name)}</span><strong>${title}</strong><small>${text}</small></li>`)}</ul>`,
    html`<h1 tabindex="-1" id="tour-4">How does ${chalk('it work?')}</h1>
      <ol class="tour-rows tour-how">${HOW.map(([name, title, text], i) => html`<li><span class="tour-number">${i + 1}</span><span><strong>${title}</strong><small>${text}</small></span><span class="tour-mark ${i === 0 && 'is-plus'}">${icon(name)}</span></li>`)}</ol>`,
    closing(),
  ];

  /* ------------------------------------------------------------------ */
  /* The frame around them                                               */
  /* ------------------------------------------------------------------ */

  // How far each page is, and whether it can be seen. put() writes the same, so drawing the page again changes nothing.
  const styleOf = (i) => `transform:translate3d(${((i - shown.page) * 72).toFixed(2)}%,0,0);opacity:${Math.max(0, 1 - 1.8 * Math.abs(i - shown.page)).toFixed(3)}${shown.heights[i] ? `;height:${shown.heights[i]}px` : ''}`;
  const boardStyle = () => `transform:translate3d(0,calc(100% - ${shown.rise - 8}px),0)`;
  const acornStyle = () => `transform:translate3d(${(shown.page * 100).toFixed(2)}%,0,0)`;
  const sheet = (i, name, body) => html`<section class="tour-page ${i === shown.page && 'is-here'}" data-key="page-${name}" style="${styleOf(i)}" aria-labelledby="tour-${name}"><div class="tour-in">${body}</div></section>`;

  function bar(at) {
    const step = typeof at === 'number' ? at : 0;
    if (!step || (step === LAST && !fresh)) return null;
    return html`
      <nav class="tour-bar" aria-label="Steps of the introduction">
        <button type="button" class="tour-back" data-do="tourBack" ${step === 1 && 'hidden'} aria-label="Back">${icon('back')}<span>Back</span></button>
        <ol class="tour-dots">${NAMES.map((name, i) => html`<li><button type="button" data-do="tourTo" data-step="${i + 1}" ${i + 1 === step && raw('aria-current="step"')} aria-label="Step ${i + 1}: ${name}"></button></li>`)}
          <li class="tour-acorn" style="${acornStyle()}" aria-hidden="true">${raw('<svg viewBox="0 0 24 28" data-keep><path fill="#d9973f" d="M4.500 12h15c0 7-3 11.500-7.500 14C7.500 23.500 4.500 19 4.500 12z"/><path fill="#f0b866" d="M7.500 13h3.500c0 4 .5 7.500 1 10-2.800-2-4.500-5.500-4.500-10z"/><path fill="#7a4a24" d="M2.500 11.500C2.500 6.500 6.500 4 12 4s9.500 2.500 9.500 7.500c0 1-1 2-2 2h-15c-1 0-2-1-2-2z"/><path d="M12 4.500V1.500" stroke="#7a4a24" stroke-width="2.600" stroke-linecap="round"/></svg>')}</li></ol>
        <button type="button" class="btn btn-main tour-next" data-do="tourNext" ${(step === 1 || step === LAST) && 'hidden'}>Next${icon('next')}</button>
      </nav>`;
  }

  Isk.view('tour', {
    title: ({ at }) => (typeof at === 'number' ? NAMES[at - 1] : Isk.accountTitle(at)),
    focus: true,
    entered({ at }) {
      shown = { page: pageOf(at), rise: 0, pan: 700, heights: [] };
      fresh = fresh || again || !Isk.state.toured;
      trail = [];
      began = Isk.state.welcomed ? Isk.historyPlace() : 0;
    },
    render({ at }) {
      const step = typeof at === 'number' ? at : 0;
      return html`
        <div class="tour ${!step && 'is-form'} ${shown.page > 3.4 && 'is-night'} ${shown.low && 'is-tiny'}" style="--pan:${shown.pan}ms">
          ${Isk.journeyArt}
          <header class="tour-top">
            <p class="tour-brand" data-keep><img src="assets/icons/icon.svg" alt="" width="34" height="34"><span>Iskwirrel</span></p>
          </header>
          <div class="tour-board">
            <div class="tour-sheet" style="${boardStyle()}">${pages().map((body, i) => sheet(i, i + 1, body))}${!step && sheet(LAST, at, Isk.accountPage(at))}</div>
            ${bar(at)}
            ${step > 0 && step < LAST ? html`<button type="button" class="tour-skip" data-do="tourSkip">Skip</button>` : step === LAST && !fresh && html`<button type="button" class="tour-skip" data-do="tourTo" data-step="1">Introduction</button>`}
          </div>
          <p class="sr" role="status">${step > 0 && `Step ${step} of ${LAST}: ${NAMES[step - 1]}`}</p>
        </div>`;
    },
    mounted({ at }, main, entered) {
      const tour = main.querySelector('.tour'), way = tour.querySelector('.way');
      goal = pageOf(at);
      if (entered) { Isk.journey.use(way); open(tour, way); }
      fit();
      if (entered) {
        Isk.journey.open(goal, fresh && !again);
        requestAnimationFrame(() => requestAnimationFrame(() => tour.classList.remove('is-still')));
      } else if (goal !== shown.page) move(goal);
      if (trail[trail.length - 1] !== at) { if (trail[trail.length - 2] === at) trail.pop(); else trail.push(at); }
      if (at === LAST && !Isk.state.toured) Isk.updateQuietly((s) => { s.toured = true; });
      // The button that was used may be gone now.
      const { activeElement } = document;
      if (!entered && (activeElement === document.body || !activeElement.offsetParent || (activeElement.closest('.tour-page') && !activeElement.closest('.is-here')))) {
        const heading = document.getElementById(`tour-${at}`);
        if (heading) heading.focus({ preventScroll: true });
      }
    },
    left() {
      Isk.journey.stop();
      if (watching) { watching(); watching = null; }
      again = false;
      fresh = false;
      Isk.applySettings();
    },
    keys(e) {
      const step = goal + 1;
      if (step > LAST) return;
      if (e.key === 'ArrowRight' && step < LAST) walk(step + 1);
      if (e.key === 'ArrowLeft' && step > 1 && fresh) walk(step - 1);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Sizes and movement                                                  */
  /* ------------------------------------------------------------------ */

  const wideScreen = matchMedia('(min-width: 860px), (min-width: 620px) and (max-height: 480px)');
  const SKY = { light: ['#ffd9b6', '#c5ebf7', '#8fd6f3', '#ffc570', '#152a4e', '#152a4e'], dark: ['#4a3350', '#1f4d64', '#1a5876', '#6b3d22', '#0e1b36', '#0e1b36'] };
  const root = () => document.querySelector('.tour');

  /** Measures the pages, and gives each one the room that it needs. On phones a page with more words leaves less for the scene. */
  function fit() {
    const tour = root();
    if (!tour) return;
    const { clientWidth: width, clientHeight: height } = tour, wide = wideScreen.matches, all = [...tour.querySelectorAll('.tour-page')];
    const board = tour.querySelector('.tour-board'), foot = tour.querySelector('.tour-bar'), low = foot ? foot.offsetHeight : 0, top = tour.querySelector('.tour-top').offsetHeight;
    const pages = all.map((page, i) => {
      const inner = page.firstElementChild.offsetHeight, ground = wide ? Math.round(Math.max(64, Math.min(230, height * 0.2))) : 0;
      if (wide) { shown.heights[i] = board.clientHeight - (i < LAST ? low : 0); return { rise: ground, top: height < 480 ? 8 : top }; }
      const lead = 26, foot = i < LAST ? low || 18 : 0, least = Math.max(i < LAST ? 156 : height < 460 ? 64 : 96, height * (i < LAST ? 0.24 : 0.15)), rise = Math.round(Math.min(inner + lead + foot, height - least));
      shown.heights[i] = rise - lead - foot;
      return { rise, top: i ? Math.min(top, (height - rise) * 0.16) : top + 62 };
    });
    while (pages.length <= LAST) pages.push(pages[LAST - 1]); // no page about the account yet
    all.forEach((page, i) => page.classList.toggle('is-long', page.firstElementChild.offsetHeight > shown.heights[i] + 12));
    shown.rises = pages.map((page) => page.rise);
    shown.low = !wide && pages.some(({ rise }, i) => i > 0 && i < LAST && height - rise < 200); // no room for the name beside the scene
    tour.classList.toggle('is-tiny', shown.low);
    // The name of the app is large and in the middle at first, and then moves to the corner.
    const brand = tour.querySelector('.tour-brand'), free = wide ? board.offsetLeft - 8 : width, large = wide ? Math.max(1, Math.min(2.6, height / 260)) : Math.min(2, height / 360);
    shown.brand = [(free - brand.offsetWidth * large) / 2 - brand.offsetLeft, wide ? height * 0.035 : top - 14, large];
    Isk.journey.size({ height, free, pages });
    Isk.journey.place(shown.page);
    put(shown.page);
  }

  /** Puts everything in its place for this page. */
  function put(page) {
    const tour = root(), i = Math.max(0, Math.min(LAST - 1, Math.floor(page))), part = page - i, [x, y, large] = shown.brand, left = Math.max(0, 1 - page);
    shown.page = page;
    shown.rise = Math.round(shown.rises[i] + (shown.rises[i + 1] - shown.rises[i]) * part);
    if (tour.style.getPropertyValue('--pan') !== `${shown.pan}ms`) tour.style.setProperty('--pan', `${shown.pan}ms`);
    tour.querySelector('.tour-sheet').setAttribute('style', boardStyle());
    const acorn = tour.querySelector('.tour-acorn');
    if (acorn) acorn.setAttribute('style', acornStyle());
    Object.assign(tour.querySelector('.tour-brand').style, { transform: `translate(${x * left}px, ${y * left}px) scale(${1 + (large - 1) * left})`, opacity: shown.low ? left : 1 });
    tour.querySelectorAll('.tour-page').forEach((one, n) => { one.setAttribute('style', styleOf(n)); one.classList.toggle('is-here', n === Math.round(page)); });
    tour.classList.toggle('is-night', page > 3.4);
    const bar = document.querySelector('meta[name="theme-color"]'), sky = SKY[document.documentElement.dataset.theme || 'light'][Math.round(page)];
    if (bar.content !== sky) bar.content = sky;
  }

  function move(page) {
    shown.pan = Isk.journey.time(shown.page, page);
    root().classList.remove('is-dragging');
    put(page);
    Isk.journey.go(page);
  }

  const walk = (step) => { if (trail[trail.length - 2] === step) history.back(); else Isk.go(`#/tour/${step}`); };

  /** Listens to the size of the screen and to fingers, as long as the introduction is there. */
  function open(tour, way) {
    tour.classList.add('is-still'); // nothing slides on the first look
    const resized = () => {
      tour.classList.add('is-still');
      fit();
      // Often it was the keyboard that opened. The field one types in has to stay in view.
      const field = document.activeElement;
      if (field && field.nodeName === 'INPUT' && tour.contains(field)) field.scrollIntoView({ block: 'nearest' });
      requestAnimationFrame(() => tour.classList.remove('is-still'));
    };
    addEventListener('resize', resized);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (tour.isConnected) resized(); });

    const start = (e) => {
      if (e.pointerType === 'mouse' || !e.isPrimary || goal >= LAST || (goal === LAST - 1 && !fresh)) return;
      hold = { id: e.pointerId, first: e.clientX, x: e.clientX, y: e.clientY, since: e.timeStamp, from: goal, dragging: false };
    };
    const follow = (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const x = e.clientX - hold.x, y = e.clientY - hold.y;
      if (!hold.dragging) {
        if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { hold = null; return; } // reading on, not turning the page
        if (Math.abs(x) < 10) return;
        Object.assign(hold, { dragging: true, x: e.clientX, since: e.timeStamp });
        tour.setPointerCapture(e.pointerId);
        tour.classList.add('is-dragging');
        return;
      }
      const to = hold.from - Math.max(-1, Math.min(1, x / way.clientWidth)), last = LAST - 1;
      const page = to < 0 ? to * 0.2 : to > last ? last + (to - last) * 0.2 : to;
      Isk.journey.drag(page, hold.from);
      put(page);
    };
    const end = (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const { dragging, from, first, since } = hold, far = e.clientX - first, quick = Math.abs(far) > 24 && Math.abs(far) / Math.max(1, e.timeStamp - since) > 0.35;
      const flat = Math.abs(far) > Math.abs(e.clientY - hold.y); // a flick can be over before the browser tells of any movement
      hold = null;
      if (!dragging && !(quick && flat)) return;
      const to = Math.max(0, Math.min(LAST - 1, e.type === 'pointerup' && (quick || Math.abs(far) > way.clientWidth * 0.22) ? from - Math.sign(far) : from));
      // The end of a swipe is not a tap on what lies under the finger.
      const swallow = (click) => { click.stopPropagation(); click.preventDefault(); };
      tour.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => tour.removeEventListener('click', swallow, { capture: true }), 60);
      if (to === from) move(from); else walk(to + 1);
    };
    tour.addEventListener('pointerdown', start);
    tour.addEventListener('pointermove', follow);
    tour.addEventListener('pointerup', end);
    tour.addEventListener('pointercancel', end);
    watching = () => removeEventListener('resize', resized);
  }

  /* ------------------------------------------------------------------ */
  /* Into the app                                                        */
  /* ------------------------------------------------------------------ */

  const here = () => { const [page, id] = location.hash.replace(/^#\/?/, '').split('/'); return Isk.tourAt(page, id); };
  let leaving = false;

  /** Keeps this page in view while an account is opened. From then on, its address would lead into the app. */
  Isk.stayHere = function (on) {
    if (on && !staying) inside = Isk.state.welcomed;
    staying = on ? staying || here() : null;
  };

  /** Leaves the introduction and the pages about the account behind, also in the history: Back does not lead to them again.
   *  `change` is made while the squirrel has gone inside. */
  Isk.goInside = function (change = () => {}) {
    if (leaving) return;
    leaving = true;
    Isk.stayHere(true);
    const steps = Isk.historyPlace() - began + (inside && began > 0 ? 1 : 0); // opened from a screen of the app: back to it
    Isk.journey.enter(() => {
      leaving = false;
      Isk.stayHere(false);
      again = false;
      Isk.update(change);
      if (steps > 0) history.go(-steps); else Isk.go('#/home', true);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    });
  };

  /** Back to where one came from. */
  const comeBack = (otherwise) => { if (trail.length > 1 || (Isk.state.welcomed && Isk.historyPlace() > 0 && began)) history.back(); else Isk.go(otherwise, true); };

  const HELLO = ['Kumusta!', 'PDF, PowerPoint or a photo: I read them all.', 'Look, I can juggle!', null, 'Kaya mo ’yan! You can do this.', 'I am not looking!'];

  Isk.actions({
    tourNext: () => walk(Math.min(LAST, goal + 2)),
    tourBack: () => walk(Math.max(1, goal)),
    tourTo: (el) => { fresh = true; walk(Number(el.dataset.step)); },
    tourSkip: () => { if (Isk.state.welcomed) Isk.goInside(); else Isk.go(`#/tour/${LAST}`, true); },
    tourGuest: () => Isk.goInside((s) => { s.welcomed = true; s.noAccount = Isk.accountsOn(); }),
    tourLeave: () => Isk.goInside(),
    tourReturn: () => comeBack(Isk.state.welcomed ? '#/settings' : `#/tour/${LAST}`),
    tourAgain: () => { again = true; fresh = true; Isk.go('#/tour/1'); },
    tourPoke(el) {
      const sq = el.querySelector('.sq'), page = Math.min(LAST, goal);
      if (sq.dataset.pose === 'run' || sq.dataset.pose === 'glide') return;
      if (page === 3) { if (!Isk.calm()) { Isk.fillBoard(root().querySelector('.way')); return; } }
      Isk.hop(sq);
      if (HELLO[page]) Isk.journey.say(HELLO[page], 3000);
    },
  });
})(window.Isk = window.Isk || {});
