/* Home: a greeting under the sky of this hour, then today's classes, the first steps, and what to study. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const minuteOf = (d) => d.getHours() * 60 + d.getMinutes();
  const greeting = (now) => {
    const h = now.getHours();
    return h < 5 ? 'Magandang gabi' : h < 11 ? 'Magandang umaga' : h < 13 ? 'Magandang tanghali' : h < 18 ? 'Magandang hapon' : 'Magandang gabi';
  };

  Isk.actions({
    tellName(form) {
      const name = form.elements.name.value.trim(), runner = document.getElementById('home-runner');
      if (!name) { form.elements.name.focus(); return; }
      Isk.update((s) => { s.name = name; });
      scrollTo({ top: 0, behavior: Isk.calm() ? 'auto' : 'smooth' });
      Isk.setPose(runner.querySelector('.sq'), 'cheer', 1500, runner.querySelector('.poke').dataset.rest);
      Isk.say(runner, `Nice to meet you, ${name}!`, 3600);
    },
    lookAround() {
      const { settings, noAccount, draft } = Isk.state;
      Isk.update((s) => { Isk.state = Isk.cleanState({ ...Isk.sampleData(s.name), settings, noAccount, draft }); });
      scrollTo(0, 0);
    },
    clearSample: () => Isk.replaceAll({ ...Isk.freshStart(), draft: Isk.state.draft }, 'Sample data cleared. This is your fresh start.'),
    hideSetup: () => Isk.update((s) => { s.setupHidden = true; }),
    noAccount: () => Isk.update((s) => { s.noAccount = true; }),
  });

  /* ------------------------------------------------------------------ */
  /* The header: a greeting, and one short line. The rest is in the cards */
  /* ------------------------------------------------------------------ */

  /** Keeps "7:00" and "AM" on the same line. */
  const clock = (hhmm) => Isk.time(hhmm).replace(' ', '\u00a0');

  /** The day in a few words. It has to fit beside the squirrel on a phone, in one line. */
  function inShort(todays, status) {
    if (!Isk.state.classes.length) return 'Let’s set up your week.';
    if (status.current) return `In class until ${clock(status.current.end)}`;
    if (status.next) return Isk.mins(todays[0].start) === Isk.mins(status.next.start) ? `${Isk.plural(todays.length, 'class', 'classes')} today` : `Next class at ${clock(status.next.start)}`;
    return todays.length ? 'No more classes today' : 'No classes today';
  }

  function restingPose(todays, status, now) {
    if (now.getHours() >= 21 || now.getHours() < 5) return 'sleep';
    if (status.current) return 'read';
    if (Isk.state.classes.length && !status.left) return 'hold';
    return 'idle';
  }

  const STARS = [[56, 13, 2], [63, 38, 1.5], [70, 9, 1.5], [77, 24, 1.5], [97, 36, 2]];

  function scene(now, todays, status) {
    const { name } = Isk.state, sky = Isk.sky(now);
    return html`
      <header class="scene" data-sky="${sky}">
        <div class="scene-back" aria-hidden="true"><span class="scene-stars">${STARS.map(([x, y, size]) => html`<i style="left:${x}%;top:${y}%;width:${size * 2}px;height:${size * 2}px"></i>`)}</span><span class="scene-sun"></span>${Isk.hills}</div>
        <div class="scene-text">
          <p class="scene-date">${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 tabindex="-1" class="${name.length > 14 && 'is-long'}">${name ? html`<span>${greeting(now)}, </span>${name}!` : `${greeting(now)}!`}</h1>
          <p class="scene-now">${inShort(todays, status)}</p>
        </div>
        <div class="runner" id="home-runner">
          ${Isk.bubble}
          <button type="button" class="poke" data-do="poke" data-rest="${restingPose(todays, status, now)}" aria-label="Tip from Iskwirrel">${Isk.mascot('idle')}</button>
        </div>
        <a class="icon-btn scene-settings" href="#/settings" aria-label="Settings">${icon('settings')}</a>
      </header>`;
  }

  function setup() {
    const { name, classes, archive, reviewers, todos, attempts } = Isk.state, ready = Isk.reviewers().find((r) => Isk.usableCards(r.cards).length);
    const steps = [
      { done: classes.length || archive.length, title: 'Upload your schedule', text: 'A screenshot or photo is enough. I will turn it into your weekly calendar.', action: Isk.uploadButton('schedule', 'Upload schedule') },
      { done: reviewers.length, title: 'Upload a lesson', text: 'PDF, PowerPoint, Word or photos of the pages. I will make a reviewer from it.', action: Isk.uploadButton('lesson', 'Upload a file') },
      { done: attempts.length, title: 'Quiz yourself', text: 'Your reviewer turns into a quiz in one tap.', action: ready && html`<button type="button" class="btn btn-main" data-do="quizMe" data-id="${ready.id}">${icon('quiz')}Start a quiz</button>` },
    ];
    const next = steps.findIndex((s) => !s.done);
    if (Isk.state.setupHidden || next < 0) return null;
    return html`
      <section class="setup" data-key="setup">
        <div class="section-head"><h2>Three steps to get going</h2><button type="button" class="link" data-do="hideSetup">Hide this</button></div>
        ${!name && html`<form class="ask-name" data-submit="tellName" data-key="ask-name"><label for="your-name">What should I call you? <span class="optional">optional</span></label>
          <div><input id="your-name" name="name" maxlength="40" autocomplete="given-name" placeholder="Your name"><button class="btn">Save</button></div></form>`}
        <ol class="steps">${steps.map((s, i) => html`
          <li class="step ${s.done && 'is-done'} ${i === next && 'is-next'}">
            <span class="step-mark">${s.done ? icon('check') : i + 1}</span>
            <div><h3>${s.title}</h3><p>${s.text}</p>${!s.done && s.action && html`<div class="row">${s.action}</div>`}</div>
          </li>`)}</ol>
        ${!classes.length && !archive.length && !reviewers.length && !todos.length && html`<p class="setup-more">Nothing to upload yet? <button type="button" class="text-link" data-do="lookAround">Look around with sample data</button></p>`}
      </section>`;
  }

  /* ------------------------------------------------------------------ */
  /* The cards                                                           */
  /* ------------------------------------------------------------------ */

  /** The one class that matters most: on now, or coming next. `day` is for one that is not today. */
  function upNext(c, { now, day }) {
    const { name, color } = Isk.subject(c.subjectId), minute = minuteOf(now), start = Isk.mins(c.start), end = Isk.mins(c.end), on = !day && start <= minute;
    const when = day ? '' : on ? `${Isk.duration(end - minute)} left` : `in ${Isk.duration(start - minute)}`;
    return html`
      <button type="button" class="up-next" data-c="${color}" data-key="up-${c.id}" data-do="showClass" data-id="${c.id}">
        <span class="up-top"><span class="badge ${!on && 'badge-soft'}">${on ? 'Now' : 'Next'}</span><span>${day || when}</span></span>
        <strong>${name || 'Class'}</strong>
        <span class="up-facts"><span>${icon('clock')}${Isk.timeRange(c.start, c.end)}</span>${c.room && html`<span>${icon('pin')}${c.room}</span>`}${c.teacher && html`<span>${icon('person')}${c.teacher}</span>`}</span>
        ${on && html`<span class="bar" aria-hidden="true"><span style="width:${Math.round((minute - start) / (end - start) * 100)}%"></span></span>`}
      </button>`;
  }

  const classLine = (c, side) => html`
    <li data-key="${c.id}"><button type="button" class="line" data-do="showClass" data-id="${c.id}"><span class="dot" data-c="${Isk.subject(c.subjectId).color}"></span>
      <span class="line-main"><strong>${Isk.className(c)}</strong><small>${[Isk.timeRange(c.start, c.end), c.room].filter(Boolean).join(' · ')}</small></span>${side}</button></li>`;

  function today(todays, status, now) {
    const { classes } = Isk.state, minute = minuteOf(now), first = status.current || status.next, over = todays.filter((c) => Isk.mins(c.end) <= minute), others = todays.filter((c) => c !== first && !over.includes(c));
    if (!classes.length) return null;
    const later = !first && Isk.nextClassAfterToday(classes, now), away = later && Isk.daysBetween(now, later.date);
    return html`
      <section class="card" data-key="today">
        <div class="section-head"><h2>Today’s classes</h2><a class="link" href="#/schedule">Full schedule</a></div>
        ${!first && html`<p class="quiet">${todays.length ? 'All done for today.' : 'Nothing today.'} Enjoy the break, or get ahead on a reviewer.</p>`}
        ${first ? upNext(first, { now }) : later && upNext(later.cls, { now, day: away === 1 ? 'Tomorrow' : away > 6 ? `Next ${Isk.DAYS[later.date.getDay()]}` : Isk.DAYS[later.date.getDay()] })}
        ${others.length > 0 && html`<ul class="lines">${others.map((c) => classLine(c, c === status.next && html`<span class="badge badge-soft">Next</span>`))}</ul>`}
        ${over.length > 0 && html`<details class="done-list" data-key="over"><summary>Finished today (${over.length})</summary><ul class="lines is-over">${over.map((c) => classLine(c))}</ul></details>`}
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
            ${Isk.studyButtons(r)}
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
        ${Isk.draftNotice()}
        ${Isk.accountNotice()}
        ${setup()}
        <div class="columns">
          ${today(todays, status, now)}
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
      // The words are in the heading already, so it only waves.
      Isk.runIn(runner, sq, { rest, wave: true, back: true });
    },
  });
})(window.Isk = window.Isk || {});
