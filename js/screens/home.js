/* Welcome (first visit) and Home. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const minuteOf = (d) => d.getHours() * 60 + d.getMinutes();
  const greeting = (now) => {
    const h = now.getHours();
    return h < 5 ? 'Magandang gabi' : h < 11 ? 'Magandang umaga' : h < 13 ? 'Magandang tanghali' : h < 18 ? 'Magandang hapon' : 'Magandang gabi';
  };

  /* ------------------------------------------------------------------ */
  /* Welcome: one optional question, then straight in                    */
  /* ------------------------------------------------------------------ */

  Isk.view('welcome', {
    title: 'Welcome',
    focus: true,
    render: () => html`
      <div class="welcome" data-sky="${Isk.sky(Isk.now())}">
        <div class="welcome-art" id="welcome-art">
          <span class="sun" aria-hidden="true"></span>
          ${Isk.scenery}
          <span class="leaf leaf-1" aria-hidden="true"></span><span class="leaf leaf-2" aria-hidden="true"></span><span class="leaf leaf-3" aria-hidden="true"></span>
          <div class="branch-line" aria-hidden="true">${Isk.branch}</div>
          ${Isk.board}
          <div class="runner" id="welcome-runner">
            ${Isk.bubble}
            <button type="button" class="poke" data-do="showAgain" aria-label="What do you do, Iskwirrel?">${Isk.mascot('idle')}</button>
          </div>
        </div>
        <form class="welcome-card" data-submit="start">
          <h1 tabindex="-1">Iskwirrel</h1>
          <p class="welcome-lead">Upload your class schedule and your lessons. I turn them into a calendar, reviewers and quizzes, even without internet. There is no account to make.</p>
          <div class="field">
            <label for="your-name">What should I call you? <span class="optional">optional</span></label>
            <input id="your-name" name="name" maxlength="40" autocomplete="given-name" placeholder="Your name">
          </div>
          <button class="btn btn-main btn-big">Get started</button>
          <button type="button" class="btn btn-quiet" data-do="lookAround">Look around with sample data</button>
        </form>
      </div>`,
    mounted(params, main, entered) {
      if (!entered) return;
      const art = document.getElementById('welcome-art'), runner = document.getElementById('welcome-runner');
      Isk.runIn(runner, runner.querySelector('.sq'), { greet: 'Hi, I’m Iskwirrel!' }).then(() => setTimeout(() => Isk.fillBoard(art), Isk.calm() ? 0 : 2000));
    },
  });

  /** The squirrel cheers and dashes off, then meets you on Home. */
  function leaveWelcome(change) {
    const runner = document.getElementById('welcome-runner');
    const go = () => {
      Isk.update(change);
      Isk.applySettings();
      Isk.go('#/home');
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    };
    if (Isk.calm()) { go(); return; }
    runner.querySelector('.sq').dataset.pose = 'run';
    runner.animate([{ translate: '0 0' }, { translate: `${innerWidth}px 0` }], { duration: 620, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).onfinish = go;
  }

  Isk.actions({
    start: (form) => {
      const name = form.elements.name.value.trim();
      leaveWelcome((s) => { s.name = name; s.welcomed = true; });
    },
    lookAround: () => {
      const name = document.getElementById('your-name').value.trim();
      leaveWelcome(() => { Isk.state = Isk.cleanState(Isk.sampleData(name)); });
    },
    showAgain(el) { if (Isk.calm()) Isk.run('poke', el); else Isk.fillBoard(document.getElementById('welcome-art')); },
    clearSample: () => Isk.replaceAll({ name: Isk.state.name, settings: Isk.state.settings, welcomed: true }, 'Sample data cleared. This is your fresh start.'),
    hideSetup: () => Isk.update((s) => { s.setupHidden = true; }),
  });

  /* ------------------------------------------------------------------ */
  /* Home                                                                */
  /* ------------------------------------------------------------------ */

  /** Keeps "7:00" and "AM" on the same line. */
  const clock = (hhmm) => Isk.time(hhmm).replace(' ', '\u00a0');

  /** One sentence that answers "what now?" */
  function summary(todays, status, now) {
    const { classes } = Isk.state;
    const name = (c) => Isk.subject(c.subjectId).name || 'your class';
    const at = (c) => (c.room ? ` in ${c.room}` : '');
    if (!classes.length) return 'Upload your schedule and I will keep track of what comes next.';
    if (status.current) {
      const then = status.next ? ` Then ${name(status.next)} at ${clock(status.next.start)}.` : ' It is your last class today.';
      return `${name(status.current)} is on until ${clock(status.current.end)}${at(status.current)}.${then}`;
    }
    if (status.next) {
      return `Next is ${name(status.next)} at ${clock(status.next.start)}${at(status.next)}, in ${Isk.duration(Isk.mins(status.next.start) - minuteOf(now))}.`;
    }
    const later = Isk.nextClassAfterToday(classes, now);
    const start = todays.length ? 'You are done with classes for today.' : 'No classes today.';
    if (!later) return start;
    const when = Isk.daysBetween(now, later.date) === 1 ? 'tomorrow' : `on ${Isk.DAYS[later.date.getDay()]}`;
    return `${start} Next is ${name(later.cls)} ${when} at ${clock(later.cls.start)}.`;
  }

  function restingPose(todays, status, now) {
    if (now.getHours() >= 21 || now.getHours() < 5) return 'sleep';
    if (status.current) return 'read';
    if (Isk.state.classes.length && !status.left) return 'hold';
    return 'idle';
  }

  function scene(now, todays, status) {
    const minute = minuteOf(now);
    const from = Math.min(7 * 60, ...todays.map((c) => Isk.mins(c.start)));
    const to = Math.max(18 * 60, ...todays.map((c) => Isk.mins(c.end)));
    const spot = (m) => (Math.min(to, Math.max(from, m)) - from) / (to - from) * 100;
    const at = spot(minute);
    const name = Isk.state.name;
    return html`
      <section class="scene ${at > 52 && 'is-late'}" data-sky="${Isk.sky(now)}">
        <span class="sun" aria-hidden="true"></span>
        ${Isk.scenery}
        <span class="leaf leaf-1" aria-hidden="true"></span><span class="leaf leaf-2" aria-hidden="true"></span>
        <div class="scene-text">
          <p class="scene-date">${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 tabindex="-1">${greeting(now)}${name && `, ${name}`}!</h1>
          <p>${summary(todays, status, now)}</p>
        </div>
        <a class="icon-btn scene-settings" href="#/settings" aria-label="Settings">${icon('settings')}</a>
        <div class="day">
          <div class="branch-line" aria-hidden="true">${Isk.branch}</div>
          <div class="day-axis">
            ${todays.map((c) => {
              const left = spot(Isk.mins(c.start));
              const subject = Isk.subject(c.subjectId);
              const over = Isk.mins(c.end) <= minute;
              return html`<button type="button" class="band ${over && 'is-over'} ${c === status.current && 'is-on'}" data-c="${subject.color}" data-key="band-${c.id}" data-do="showClass" data-id="${c.id}"
                style="left:${left.toFixed(2)}%;width:${(spot(Isk.mins(c.end)) - left).toFixed(2)}%" >
                <span class="band-name">${subject.name || 'Class'}</span><span class="band-time">${Isk.time(c.start).replace(':00', '')}</span><span class="sr">to ${Isk.time(c.end)}</span></button>`;
            })}
            <div class="runner" id="home-runner" style="--at:${at.toFixed(2)}%">
              ${Isk.bubble}
              <button type="button" class="poke" data-do="poke" data-rest="${restingPose(todays, status, now)}" aria-label="Tip from Iskwirrel">${Isk.mascot('idle')}</button>
            </div>
          </div>
        </div>
      </section>`;
  }

  function setup() {
    const { classes, archive, reviewers, attempts } = Isk.state, ready = Isk.reviewers().find((r) => Isk.usableCards(r.cards).length);
    const steps = [
      { done: classes.length || archive.length, title: 'Upload your schedule', text: 'A screenshot or photo is enough. I will turn it into your weekly calendar.', action: Isk.uploadButton('schedule', 'Upload schedule') },
      { done: reviewers.length, title: 'Upload a lesson', text: 'PDF, PowerPoint, Word or photos of the pages. I will make a reviewer from it.', action: Isk.uploadButton('lesson', 'Upload a file') },
      { done: attempts.length, title: 'Quiz yourself', text: 'Your reviewer turns into a quiz in one tap.', action: ready && html`<button type="button" class="btn btn-main" data-do="quizMe" data-id="${ready.id}">Quiz me</button>` },
    ];
    const next = steps.findIndex((s) => !s.done);
    if (Isk.state.setupHidden || next < 0) return null;
    return html`
      <section class="setup" data-key="setup">
        <div class="section-head"><h2>Three steps to get going</h2><button type="button" class="link" data-do="hideSetup">Hide this</button></div>
        <ol class="steps">${steps.map((s, i) => html`
          <li class="step ${s.done && 'is-done'} ${i === next && 'is-next'}">
            <span class="step-mark">${s.done ? icon('check') : i + 1}</span>
            <div><h3>${s.title}</h3><p>${s.text}</p>${!s.done && s.action && html`<div class="row">${s.action}</div>`}</div>
          </li>`)}</ol>
      </section>`;
  }

  function today(todays, status, minute) {
    if (!Isk.state.classes.length) return null;
    return html`
      <section class="card" data-key="today">
        <div class="section-head"><h2>Today’s classes</h2><a class="link" href="#/schedule">Full schedule</a></div>
        ${todays.length ? html`<ul class="lines">${todays.map((c) => {
          const s = Isk.subject(c.subjectId);
          const over = Isk.mins(c.end) <= minute;
          return html`<li data-key="${c.id}"><button type="button" class="line ${over && 'is-over'}" data-do="showClass" data-id="${c.id}">
            <span class="dot" data-c="${s.color}"></span>
            <span class="line-main"><strong>${s.name || 'Class'}</strong><small>${[Isk.timeRange(c.start, c.end), c.room].filter(Boolean).join(' · ')}</small></span>
            ${c === status.current ? html`<span class="badge">Now</span>` : c === status.next && !status.current ? html`<span class="badge badge-soft">Next</span>` : over && html`<span class="line-side">Done</span>`}
          </button></li>`;
        })}</ul>` : html`<p class="quiet">Nothing today. Enjoy the break, or get ahead on a reviewer.</p>`}
      </section>`;
  }

  /** Reviewers worth opening today: upcoming quizzes first, then the least mastered. */
  function review(now) {
    const { todos, days } = Isk.state;
    const ready = Isk.reviewers().filter((r) => Isk.usableCards(r.cards).length);
    if (!ready.length) return null;
    const soon = todos.filter((t) => !t.done && t.due && t.subjectId && (t.kind === 'quiz' || t.kind === 'exam'))
      .map((t) => ({ ...t, away: Isk.daysBetween(now, Isk.fromYmd(t.due)) })).filter((t) => t.away >= 0 && t.away <= 7).sort((a, b) => a.away - b.away);
    const test = (r) => soon.find((t) => t.subjectId === r.subjectId);
    const share = (r) => Isk.masteredCount(r.cards) / Isk.usableCards(r.cards).length;
    const picks = [...ready].sort((a, b) => (test(a) ? test(a).away : 99) - (test(b) ? test(b).away : 99) || share(a) - share(b) || (a.studiedAt || 0) - (b.studiedAt || 0)).slice(0, 3);
    const streak = Isk.studyStreak(days, now);
    return html`
      <section class="card card-wide" data-key="review">
        <div class="section-head"><h2>Review next</h2>${streak > 1 && html`<span class="quiet only-wide">${streak} days in a row</span>`}<a class="link" href="#/reviewers">All reviewers</a></div>
        <ul class="picks">${picks.map((r) => html`
          <li class="pick" data-key="${r.id}">
            <a class="pick-name" href="#/reviewers/${r.id}"><span class="dot" data-c="${Isk.subject(r.subjectId).color}"></span><strong>${r.title || 'Untitled reviewer'}</strong></a>
            ${test(r) && html`<p class="due-note">${Isk.KINDS[test(r).kind]} ${test(r).away === 0 ? 'today' : test(r).away === 1 ? 'tomorrow' : `in ${test(r).away} days`}</p>`}
            ${Isk.progress(r.cards)}
            <div class="row"><button type="button" class="btn btn-main" data-do="quizMe" data-id="${r.id}">Quiz me</button><a class="btn" href="#/reviewers/${r.id}/cards">${icon('cards')}Flashcards</a></div>
          </li>`)}</ul>
      </section>`;
  }

  let lastGreeted = 0;

  Isk.view('home', {
    title: 'Home',
    tab: 'home',
    live: true,
    render() {
      const now = Isk.now();
      const todays = Isk.classesOn(Isk.state.classes, now.getDay());
      const status = Isk.dayStatus(todays, minuteOf(now));
      const open = Isk.sortedTodos().filter((t) => !t.done);
      return html`
        ${scene(now, todays, status)}
        ${Isk.state.sample && html`<div class="notice" data-key="sample"><p>You are looking at sample data. Tap anything to try it.</p><button type="button" class="btn" data-do="clearSample">Clear it and start fresh</button></div>`}
        ${setup()}
        <div class="columns">
          ${today(todays, status, minuteOf(now))}
          <section class="card" data-key="todo">
            <div class="section-head"><h2>To do</h2>${open.length > 5 && html`<a class="link" href="#/schedule/todo">See all ${open.length}</a>`}</div>
            ${Isk.quickTodo()}
            ${open.length > 0 && html`<ul class="lines">${open.slice(0, 5).map((t) => Isk.todoLine(t, now))}</ul>`}
          </section>
          ${review(now)}
        </div>`;
    },
    mounted(params, main, entered) {
      const runner = document.getElementById('home-runner');
      const poke = runner.querySelector('.poke'), sq = runner.querySelector('.sq');
      const rest = poke.dataset.rest;
      if (!entered) {
        // The day moved on: change pose quietly, unless it is mid-gesture.
        if (['idle', 'read', 'hold', 'sleep'].includes(sq.dataset.pose)) sq.dataset.pose = rest;
        return;
      }
      if (Date.now() - lastGreeted < 20 * 60e3) { sq.dataset.pose = rest; return; }
      lastGreeted = Date.now();
      const { name, classes, archive, reviewers } = Isk.state, isNew = !classes.length && !archive.length && !reviewers.length;
      Isk.runIn(runner, sq, { greet: `${isNew ? 'Welcome' : name ? 'Hi' : 'Hi there'}${name && `, ${name}`}!`, rest });
    },
  });
})(window.Isk = window.Isk || {});
