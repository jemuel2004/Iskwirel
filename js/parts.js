/* Pieces of interface used by more than one screen. */
(function (Isk) {
  'use strict';
  const { html, raw, icon } = Isk;

  Isk.views = {};
  Isk.view = (name, view) => { Isk.views[name] = view; };
  Isk.mascot = (pose, className) => raw(Isk.squirrel(pose, className));
  /** Less motion is asked for, or this browser cannot animate from here. */
  const calm = Isk.calm = () => document.documentElement.classList.contains('calm') || !document.body.animate;

  /* ---------- Speech bubble: talks, then goes quiet ---------- */

  const TIPS = [
    'Upload a photo of your schedule. You check it, and I fill in the calendar.',
    'Give me a PDF or PowerPoint and I will make the reviewer and the quiz.',
    'New term? Upload the new schedule and I will archive the old one.',
    'Type "Math quiz fri 3pm" and I will set the date.',
    'My quizzes ask your weakest terms first.',
    'Get a term right twice in a row and it counts as mastered.',
    'Everything works without internet.',
    'Back up your data in Settings now and then.',
    'Kaya mo ’yan! You can do this.',
  ];
  let tip = Math.floor(Math.random() * TIPS.length);

  /** `spot` is any element that holds a mascot and a .bubble. */
  Isk.say = function (spot, words, ms = 4200) {
    const bubble = spot && spot.querySelector('.bubble');
    if (!bubble) return;
    clearTimeout(bubble.timer);
    bubble.textContent = words;
    bubble.classList.add('is-on');
    bubble.timer = setTimeout(() => bubble.classList.remove('is-on'), ms);
  };
  Isk.bubble = html`<span class="bubble" role="status" data-keep></span>`;

  Isk.actions({
    poke(el) {
      const sq = el.querySelector('.sq');
      const rest = el.dataset.rest || 'idle';
      Isk.hop(sq);
      Isk.setPose(sq, 'wave', 2200, rest);
      Isk.say(el.parentElement, TIPS[tip++ % TIPS.length]);
    },
  });

  /* ---------- Page header: a branch with the squirrel on it ---------- */

  Isk.pageHead = ({ title, pose = 'idle', actions }) => html`
    <header class="head">
      <div class="head-text"><h1 tabindex="-1">${title}</h1></div>
      ${actions && html`<div class="head-actions">${actions}</div>`}
      <div class="head-perch">
        ${Isk.bubble}
        <button type="button" class="poke" data-do="poke" data-rest="${pose}" aria-label="Tip from Iskwirrel">${Isk.mascot(pose)}</button>
      </div>
      <div class="head-branch" aria-hidden="true">${Isk.branch}</div>
    </header>`;

  /** The branch. It stretches to any width without looking stretched. */
  Isk.branch = raw(`
    <svg class="wood" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true">
      <path fill="var(--wood)" d="M0 5C110 1 250 8 420 5 600 2 780 9 1000 8V17C820 20 640 16 480 19 300 22 140 18 0 21Z"/>
      <path fill="var(--wood-lit)" d="M0 5C110 1 250 8 420 5 600 2 780 9 1000 8V10.500C780 12 600 6 420 8.500 250 11 110 5 0 9Z"/>
    </svg>
    <svg class="twig twig-a" viewBox="0 0 70 60" aria-hidden="true"><path d="M8 58C18 40 30 30 48 24" fill="none" stroke="var(--wood)" stroke-width="5" stroke-linecap="round"/><path fill="var(--leaf-1)" d="M46 26C44 10 54 2 68 2 68 16 62 27 46 26Z"/><path fill="var(--leaf-2)" d="M26 36C12 34 8 22 12 12 24 14 31 24 26 36Z"/></svg>
    <svg class="twig twig-b" viewBox="0 0 60 56" aria-hidden="true"><path d="M52 2C42 16 32 24 20 28" fill="none" stroke="var(--wood)" stroke-width="5" stroke-linecap="round"/><path fill="var(--leaf-2)" d="M22 26C22 42 12 50 0 50 0 36 6 26 22 26Z"/><path fill="var(--leaf-1)" d="M36 18C50 22 52 34 48 44 36 40 31 30 36 18Z"/></svg>`);

  /** Two soft hills behind a scene. They stretch to its width. */
  Isk.hills = raw('<svg class="soft-hills" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--hill-1)" d="M0 92C160 70 330 84 500 82 680 80 830 10 1000 24V120H0Z"/><path fill="var(--hill-2)" d="M0 110C240 98 420 110 620 100 780 92 880 62 1000 66V120H0Z"/></svg>');

  /** Hills with a small school and its flagpole, for the show after an upload. */
  Isk.scenery = raw(`
    <svg class="hills" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="var(--hill-1)" d="M0 150C150 90 300 120 430 145 570 170 700 88 860 118 1000 142 1100 104 1200 124V300H0Z"/>
      <g class="school">
        <path fill="var(--school)" d="M690 92h96v46h-96z"/><path fill="var(--roof)" d="M682 94l14-20h84l14 20z"/>
        <path fill="var(--school)" d="M724 66h28v72h-28z"/><path fill="var(--roof)" d="M718 68l20-18 20 18z"/>
        <path fill="var(--roof)" d="M732 116h12v22h-12zM700 104h12v13h-12zM764 104h12v13h-12zM732 78h12v12h-12z" opacity=".55"/>
        <path d="M810 140V62" stroke="var(--roof)" stroke-width="3"/><path fill="var(--flag)" d="M811 62h26l-7 8 7 8h-26z"/>
      </g>
      <path fill="var(--hill-2)" d="M0 196C190 146 370 184 560 192 760 200 900 148 1200 178V300H0Z"/>
      <g fill="var(--tree)"><circle cx="112" cy="146" r="22"/><circle cx="142" cy="156" r="17"/><circle cx="410" cy="164" r="17"/><circle cx="930" cy="146" r="22"/><circle cx="962" cy="154" r="17"/><circle cx="1090" cy="150" r="19"/></g>
      <path d="M112 164v18M142 170v12M410 178v12M930 164v14M962 168v12M1090 166v12" stroke="var(--wood)" stroke-width="5" stroke-linecap="round"/>
      <path fill="var(--hill-3)" d="M0 244C300 218 700 262 1200 226V300H0Z"/>
    </svg>`);

  /** For empty pages: what goes in, and what comes out of it. */
  const file = (name, color, x, turn, w, h) => `
    <g transform="rotate(${turn} ${x} 66)"><g class="zone-file"><rect class="zone-sheet" x="${x - w / 2}" y="${66 - h / 2}" width="${w}" height="${h}" rx="7"/><text x="${x}" y="72" fill="${color}">${name}</text></g></g>`;
  const arrow = '<path class="zone-arrow" d="M158 66h26M175 56l10 10-10 10"/>';
  const lesson = `${file('PDF', 'var(--bad)', 42, -7, 58, 76)}<g data-c="clay">${file('PPT', 'var(--c)', 108, 6, 72, 54)}</g>${arrow}`;
  const paper = '<rect class="zone-sheet" x="206" y="14" width="84" height="104" rx="4"/><path class="zone-rule" d="M206 38h84M206 57h84M206 76h84M206 95h84"/><path class="zone-margin" d="M224 14v104"/>';
  const week = [[0, 0, 'leaf'], [1, 0, 'plum'], [2, 0, 'leaf'], [4, 0, 'plum'], [0, 1, 'sky'], [2, 1, 'sky'], [3, 1, 'clay'], [1, 2, 'berry'], [3, 2, 'lagoon'], [4, 2, 'berry']];
  const ART = {
    schedule: `
      <g transform="rotate(-5 88 66)"><g class="zone-file"><rect class="zone-sheet" x="54" y="14" width="68" height="104" rx="11"/><path class="zone-lines" d="M64 36h48M64 52h48M64 68h48M64 84h48M64 100h48M64 36v64M80 36v64M96 36v64M112 36v64"/></g></g>${arrow}
      <rect class="zone-sheet" x="198" y="16" width="96" height="100" rx="10"/><path fill="var(--brand)" d="M208 16h76a10 10 0 0 1 10 10v10h-96V26a10 10 0 0 1 10-10z"/>
      ${week.map(([x, y, color]) => `<rect data-c="${color}" fill="var(--c)" x="${205 + x * 17}" y="${43 + y * 23}" width="14" height="19" rx="3.500"/>`).join('')}`,
    lesson: `${lesson}${paper}<path class="zone-ink" d="M233 31h28M233 50h46M233 69h22M233 88h42"/>`,
    quiz: `${lesson}${paper}<path class="zone-pen" d="M236 60l10 11 20-28"/><text class="zone-score" x="257" y="108">10/10</text>`,
  };
  Isk.uploadArt = (kind) => raw(`<svg class="zone-art" viewBox="0 0 300 132" aria-hidden="true">${ART[kind]}</svg>`);

  /** Morning, day, dusk or night, from the clock. */
  Isk.sky = (now) => {
    const h = now.getHours() + now.getMinutes() / 60;
    return h < 5 || h >= 18.5 ? 'night' : h < 7 ? 'dawn' : h < 16.75 ? 'day' : 'dusk';
  };

  /* ---------- What can be done with one thing ---------- */

  // Every action has the same picture, word, color and place, wherever it stands: in the card of a class, on a reviewer, in a line of a list.
  const ACTS = { edit: ['edit', 'Edit'], share: ['share', 'Share'], print: ['print', 'Print'], restore: ['restore', 'Restore'], archive: ['archive', 'Archive'], remove: ['trash', 'Delete'], drop: ['trash', 'Remove'] };

  /** The buttons for one thing. `does` says which there are, and what they run: { edit: 'editClass', remove: 'removeClass' }.
   *  With "in-row" they are small and show their word when one points at them. */
  Isk.acts = ({ id, name }, does, className) => html`
    <div class="acts ${className}" role="group" aria-label="Actions for ${name}">${Object.keys(ACTS).filter((act) => does[act]).map((act) => {
      const [picture, word] = ACTS[act];
      return html`<button type="button" class="act act-${act}" data-do="${does[act]}" data-id="${id}" aria-label="${word} ${name}">${icon(picture)}<span>${word}</span></button>`;
    })}</div>`;

  /* ---------- Small bits ---------- */

  Isk.nameOf = (reviewer) => reviewer.title || 'Untitled reviewer';

  Isk.tag = (subjectId) => {
    const s = Isk.subject(subjectId);
    return s.id && html`<span class="tag" data-c="${s.color}">${s.name}</span>`;
  };

  Isk.empty = ({ pose, title, text }) => html`
    <section class="empty">
      ${Isk.mascot(pose, 'empty-sq')}
      <h2>${title}</h2><p>${text}</p>
    </section>`;

  Isk.progress = (cards) => {
    const total = Isk.usableCards(cards).length;
    const done = Isk.masteredCount(cards);
    return html`
      <div class="mastery">
        <div class="bar" aria-hidden="true"><span style="width:${total ? Math.round(done / total * 100) : 0}%"></span></div>
        <span class="mastery-text">${total ? `${done} of ${total} mastered` : 'No terms yet'}</span>
      </div>`;
  };

  /** A subject box: type a new name, or tap one you already have. */
  Isk.subjectPicker = function ({ value, input, pick, required, label = 'Subject' }) {
    const typed = value.trim().toLowerCase();
    const exact = Isk.state.subjects.find((s) => s.name.toLowerCase() === typed);
    const shown = Isk.state.subjects.filter((s) => !typed || exact || s.name.toLowerCase().includes(typed)).slice(0, 12);
    return html`
      <div class="field">
        <label for="f-subject">${label}${!required && html` <span class="optional">optional</span>`}</label>
        <input id="f-subject" data-input="${input}" data-field="subject" value="${value}" maxlength="60" autocomplete="off" placeholder="e.g. Math" ${required && 'required'} data-first>
        ${shown.length > 0 && html`<div class="chips">${shown.map((s) => html`
          <button type="button" class="chip" data-c="${s.color}" data-do="${pick}" data-name="${s.name}" aria-pressed="${exact === s ? 'true' : 'false'}">${s.name}</button>`)}</div>`}
      </div>`;
  };

  Isk.segmented = (label, options, current, action, extra) => html`
    <div class="segmented" role="group" aria-label="${label}">${options.map(([value, text]) => html`
      <button type="button" data-do="${action}" ${extra} data-value="${value}" aria-pressed="${value === current ? 'true' : 'false'}">${text}</button>`)}</div>`;

  /** Acorns and leaves for a perfect score. */
  Isk.celebrate = function () {
    if (calm()) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    const kinds = ['<svg viewBox="0 0 24 24"><path fill="#d39443" d="M5 10h14c0 6-3 10-7 12-4-2-7-6-7-12z"/><path fill="#7a4a24" d="M3 10c0-5 4-7 9-7s9 2 9 7c0 1-1 2-2 2H5c-1 0-2-1-2-2z"/><path d="M12 4V1" stroke="#7a4a24" stroke-width="2.500" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 24 24"><path fill="#4aa56f" d="M3 21C2 9 9 2 22 2c0 13-7 20-19 19z"/></svg>', '<svg viewBox="0 0 24 24"><path fill="#e8944a" d="M3 21C2 9 9 2 22 2c0 13-7 20-19 19z"/></svg>'];
    for (let i = 0; i < 26; i++) {
      const bit = document.createElement('i');
      bit.innerHTML = kinds[i % 3];
      bit.style.cssText = `left:${Math.random() * 100}%;width:${14 + Math.random() * 14}px;--turn:${Math.random() * 900 - 450}deg;--drift:${Math.random() * 120 - 60}px;animation-delay:${Math.random() * 0.7}s;animation-duration:${1.900 + Math.random() * 1.300}s`;
      box.append(bit);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 4200);
  };

  /** Move an element in at a run, then stop and greet: with words, or only with a `wave`. It comes from the left, or from the
   *  right edge of its scene with `back`. Ends on arrival. */
  Isk.runIn = (runner, sq, { greet, wave, back, rest = 'idle' }) => new Promise((done) => {
    if (calm()) { sq.dataset.pose = rest; if (greet) Isk.say(runner, greet, 3800); done(); return; }
    const from = back ? runner.offsetParent.offsetWidth - runner.offsetLeft : -(runner.offsetLeft + runner.offsetWidth);
    sq.dataset.pose = 'run';
    sq.classList.toggle('is-back', Boolean(back));
    const run = runner.animate([{ translate: `${from}px 0` }, { translate: '0 0' }], {
      duration: Math.min(1500, Math.max(650, Math.abs(from) * 1.500)), easing: 'cubic-bezier(.3,.45,.55,1)',
    });
    run.onfinish = () => {
      if (greet || wave) Isk.setPose(sq, 'wave', 2600, rest); else sq.dataset.pose = rest;
      if (greet) Isk.say(runner, greet, 3800);
      done();
    };
    run.oncancel = () => { sq.dataset.pose = rest; };
  });
})(window.Isk = window.Isk || {});
