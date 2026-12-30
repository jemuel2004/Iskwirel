/* Schedule: the weekly timetable, to-dos, and the forms for both.
   Looking at one class, archiving and deleting are in manage.js. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  let picked = null; // the day on screen, as YYYY-MM-DD; null follows today
  const shownDate = () => (picked ? Isk.fromYmd(picked) : Isk.addDays(Isk.now(), 0));

  // Every day has its own column, with its date. Or, as chosen in the settings, days with the same classes share one, such as "MTH".
  const mode = () => Isk.state.settings.schedule, joined = () => Isk.state.settings.days === 'joined';

  Isk.className = (c) => Isk.subject(c.subjectId).name || 'Class';
  /** Which one it is, for a button that is only heard: two classes can have the same name. */
  Isk.whichClass = (c, name = Isk.className(c)) => `${name}, ${Isk.dayList(c.days)} ${Isk.time(c.start)}`;
  /** Where a long word may be broken: "Infor-ma-tion". Not beside its first or last two letters. */
  const SYLLABLE = /[aeiouy](?=(?:ch|sh|th|ph|st|qu|[bcdfgkpt][lr]|[b-df-hj-np-tv-z])[aeiouy])|[aeiouy][b-df-hj-np-tv-z](?=(?:ch|sh|th|ph|[bcdfgkpt][lr]|[b-df-hj-np-tv-z])[aeiouy])/gi;
  const breakable = (name) => name.replace(/\p{L}{8,}/gu, (word) => word.replace(SYLLABLE, (part, at) => (at + part.length > 2 && at + part.length < word.length - 2 ? `${part}\u00ad` : part)));
  /** The same for the first word of a title only: "Assign-ment in English". A later word would start on the line above. */
  const firstBreaks = (title) => title.replace(/^\p{L}{8,}/u, (word) => breakable(word.replace(/^(.{4,})(ments?|sheets?|works?|books?)$/i, '$1\u00ad$2')));
  /** How wide it has to be in a narrow box: the code, or the longest word, which may be broken. */
  const slim = (c) => { const { code } = Isk.subject(c.subjectId); return code ? widest(code) : Math.min(5, widest(Isk.className(c))); };
  /** The name, or the code where only that fits. `whole`: there is one line only, so nothing is broken. */
  const shortName = (c, whole) => { const name = Isk.className(c), short = Isk.subject(c.subjectId).code || (whole ? name : breakable(name)); return short === name ? name : html`<span class="in-wide">${name}</span><span class="in-narrow">${short}</span>`; };

  const tabs = (current, side) => {
    const open = Isk.state.todos.filter((t) => !t.done).length;
    return html`
      <div class="tab-row">
        <nav class="tabs" aria-label="Schedule">
          <a href="#/schedule" ${current === 'classes' && Isk.raw('aria-current="page"')}>Classes</a>
          <a href="#/schedule/todo" ${current === 'todo' && Isk.raw('aria-current="page"')}>To do${open > 0 && html` <span class="count">${open}</span>`}</a>
        </nav>
        ${side}
      </div>`;
  };

  /* ------------------------------------------------------------------ */
  /* Timetable                                                           */
  /* ------------------------------------------------------------------ */

  const monthShort = (d) => d.toLocaleDateString('en-US', { month: 'short' });
  const monthName = (d) => d.toLocaleDateString('en-US', { month: 'long' });

  function toolbar(date, monday, now) {
    const sunday = Isk.addDays(monday, 6), view = mode(), views = Isk.segmented('View', [['day', 'Day'], ['week', 'Week']], view, 'scheduleMode');
    // Days that are put together have no dates, so there is no other week to go to.
    if (joined() && view === 'week') return html`<div class="toolbar">${views}<p class="toolbar-today">Today: ${now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p></div>`;
    const range = `${monthShort(monday)} ${monday.getDate()} – ${monthShort(monday) === monthShort(sunday) ? '' : `${monthShort(sunday)} `}${sunday.getDate()}`;
    const thisWeek = Isk.ymd(monday) === Isk.ymd(Isk.weekStart(now));
    return html`
      <div class="toolbar">
        ${views}
        <div class="stepper">
          ${(!thisWeek || (view === 'day' && Isk.ymd(date) !== Isk.ymd(now))) && html`<button type="button" class="link" data-do="goToday">Today</button>`}
          <button type="button" class="icon-btn" data-do="moveWeek" data-by="-7" aria-label="Previous week">${icon('back')}</button>
          <strong aria-live="polite">${range}</strong>
          <button type="button" class="icon-btn" data-do="moveWeek" data-by="7" aria-label="Next week">${icon('next')}</button>
        </div>
      </div>`;
  }

  /** How wide text gets, in letter heights. This decides how small its letters have to be to fit in a box. */
  const width = (text) => [...text].reduce((sum, c) => sum + (/[mMW]/.test(c) ? 0.92 : /[wOQCGN]/.test(c) ? 0.75 : /[IJijl.,: ]/.test(c) ? 0.28 : /[frt1()-]/.test(c) ? 0.38 : /[A-Z]/.test(c) ? 0.66 : 0.57), 0.1);
  /** Names wrap between words, so their longest word counts. Short ones, like "GEC 105", stay in one piece. */
  const isLong = (name) => name.length > 9;
  const widest = (name) => Math.max(1, ...(isLong(name) ? name.split(/[\s-]+/) : [name]).map(width));

  const dueOn = (ymd) => Isk.sortedTodos().filter((t) => t.due === ymd && !t.done);

  /** One class in the week: its name, then its time, then its room. The time always shows. The room is left out if it does not fit.
   *  `some` are its days, if it is not on all the days of its column. */
  function block({ cls, lane, lanes, some }, { top, hour, on, tap }) {
    const { color } = Isk.subject(cls.subjectId), name = Isk.className(cls), time = Isk.shortRange(cls.start, cls.end).replace(/\u00a0/g, ' ');
    const height = (Isk.mins(cls.end) - Isk.mins(cls.start)) / 60;
    // The "?" stands beside a short name, and before the first word of a long one.
    const mark = cls.check && html`<span class="check-mark" title="Hard to read in the picture">?</span>`, first = isLong(name) && mark, beside = !first && mark;
    const size = `--w:${Math.max(widest(name) + (beside ? 1.3 : 0), first ? width(name.split(/[\s-]/)[0]) + 1.6 : 0).toFixed(1)};--w-code:${slim(cls).toFixed(1)};--most-code:${Isk.subject(cls.subjectId).code || !isLong(name) ? 0.875 : 0.75}rem;--most:${name.length > 28 ? 0.8125 : name.length > 12 ? 0.875 : 1.0625}rem`;
    return html`
      <button type="button" class="block ${on && 'is-on'} ${mark && 'has-check'} ${beside && 'is-marked'}" data-c="${color}" data-do="${tap}" data-id="${cls.id}" title="${name}${some && `, ${some} only`}"
        style="top:${top};height:calc(${height.toFixed(3)} * var(--hour) - 3px);left:${(lane / lanes * 100).toFixed(2)}%;width:calc(${(100 / lanes).toFixed(2)}% - 4px)">
        <span class="block-main"><strong class="${name.length > 12 && 'is-long'}" style="${size}">${first}${shortName(cls, height * hour < 54)}</strong> <span class="block-time ${width(time) > 6 ? 'is-wide' : width(time) < 4 && 'is-slim'}" style="--w:${width(time).toFixed(1)}">${some && html`<b class="block-days">${some}</b> `}<span>${time.split(/( [AP]M)/).map((part, i) => (i % 2 ? html`<span class="ampm">${part}</span>` : part))}</span></span></span>${cls.room && html` <span class="block-line">${cls.room}</span>`}${beside}</button>`;
  }

  /** The columns of the week: every day with its date and what is due, or the days put together. */
  function columnsOf(monday, now) {
    const { classes } = Isk.state, today = Isk.ymd(now);
    if (!joined()) {
      return Array.from({ length: 7 }, (_, i) => {
        const date = Isk.addDays(monday, i), open = Isk.ymd(date), due = dueOn(open), spots = Isk.lanes(Isk.classesOn(classes, date.getDay()));
        return { days: [date.getDay()], date, open, isToday: open === today, due, spots, quiet: i > 4 && !spots.length && !due.length };
      });
    }
    return Isk.weekColumns(classes).map(({ days, boxes }) => {
      // Tapping the name of a column opens the next of its days.
      const next = Array.from({ length: 7 }, (_, i) => Isk.addDays(now, i)).find((d) => days.includes(d.getDay())), some = new Map(boxes.map((b) => [b.cls, b.days]));
      return { days, open: Isk.ymd(next), isToday: Isk.ymd(next) === today, due: [], spots: Isk.lanes(boxes.map((b) => b.cls)).map((s) => ({ ...s, on: some.get(s.cls), some: some.get(s.cls).length < days.length && Isk.dayList(some.get(s.cls)) })) };
    });
  }

  const shortDay = (d) => Isk.DAYS[d].slice(0, 3);
  function columnName({ days, date }) {
    if (date) return html`<span>${shortDay(date.getDay())}</span><strong>${date.getDate()}</strong><span class="sr">${monthName(date)}</span>`;
    const code = Isk.dayCode(days), plain = days.length < 2 || code.includes('–'); // "MON–FRI" says it all, "MTH" gets its days below
    return html`<strong aria-hidden="true">${code}</strong>${!plain && html`<span aria-hidden="true">${days.map(shortDay).join(' · ')}</span>`}<span class="sr">${Isk.daysInWords(days)}</span>`;
  }

  /** `tap`: what a tap on a class does. `still`: a look at how it will be, before it is saved. There is no "now" in it, and nothing else to tap. */
  function week(monday, now, { tap = 'showClass', still } = {}) {
    const { from, to, hour } = Isk.weekSpan(Isk.state.classes), columns = columnsOf(monday, now).map((c) => (still ? { ...c, isToday: false } : c)), together = joined();
    const hours = Array.from({ length: to - from }, (_, i) => from + i), minute = now.getHours() * 60 + now.getMinutes();
    const top = (m) => `calc(${((m - from * 60) / 60).toFixed(3)} * var(--hour))`;
    // Quiet weekends take less room, and none on small screens. A day with classes at the same time takes more.
    const share = (c) => (c.quiet && !c.isToday ? 0.55 : 0.4 + 0.6 * Math.max(1, ...c.spots.map((s) => s.lanes))), wide = (list) => list.map((c) => `minmax(calc(var(--day) * ${share(c).toFixed(2)}), ${share(c).toFixed(2)}fr)`).join(' ');
    // The least a day needs on a phone, in pixels: letters of 11.5 pixels, and the edges of the box.
    const busy = columns.filter((c) => !c.quiet), need = Math.max(...busy.flatMap((c) => c.spots.map((s) => (Math.min(5, slim(s.cls)) * 11.5 + 14) * s.lanes / share(c)))), sum = need * busy.reduce((n, c) => n + share(c), 0);
    const months = together ? [] : [...new Set([monthShort(monday), monthShort(Isk.addDays(monday, 6))])];
    return html`
      <section class="week ${together && 'is-joined'} ${together && columns.length > 4 && 'is-tight'}" data-key="week-${together ? 'joined' : Isk.ymd(monday)}" aria-label="Week timetable" style="--hours:${hours.length};--hour:${hour}px;--need:${need.toFixed(1)};--sum:${sum.toFixed(1)};--all:${wide(columns)};--busy:${wide(busy)}">
        <div class="week-top">
          <span class="week-corner">${months.map((m) => html`<span>${m}</span>`)}</span>
          ${columns.map((c) => (still ? html`<div class="week-head ${c.quiet && 'is-rest'}">${columnName(c)}</div>` : html`<button type="button" class="week-head ${c.isToday && 'is-today'} ${c.quiet && 'is-rest'}" data-do="openDay" data-day="${c.open}">${columnName(c)}<span class="sr">, open ${c.days.length > 1 ? Isk.DAYS[Isk.fromYmd(c.open).getDay()] : 'this day'}</span></button>`))}
        </div>
        <div class="week-body">
          ${columns.some((c) => c.due.length) && html`<span class="week-due-label">Due</span>
            ${columns.map((c) => html`<div class="week-due ${c.quiet && 'is-rest'}">${c.due.map((t) => html`<button type="button" class="due-chip" data-c="${Isk.subject(t.subjectId).color}" data-do="editTodo" data-id="${t.id}" title="${t.title}"><span style="--w:${Math.max(...t.title.split(/\s+/, 2).map(width)).toFixed(1)}">${firstBreaks(t.title)}</span></button>`)}</div>`)}`}
          <div class="week-hours" aria-hidden="true">${hours.map((h) => html`<span>${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}</span>`)}</div>
          ${columns.map((c) => html`<div class="week-day ${c.isToday && 'is-today'} ${c.quiet && 'is-rest'}" ${!still && Isk.raw(`data-do="addAt" data-days="${c.days.join()}" data-from="${from}"`)}>
              ${c.isToday && minute >= from * 60 && minute <= to * 60 && html`<span class="now-line" style="top:${top(minute)}"></span>`}
              ${c.spots.map((spot) => block(spot, { hour, tap, top: top(Isk.mins(spot.cls.start)), on: c.isToday && (!spot.on || spot.on.includes(now.getDay())) && Isk.mins(spot.cls.start) <= minute && minute < Isk.mins(spot.cls.end) }))}
            </div>`)}
        </div>
      </section>
      ${!still && html`<p class="hint">Tap a class to edit, archive or delete it.<span class="only-wide"> Tap an empty space to add a class at that time.</span> <a class="text-link" href="#/settings/schedule">Timetable settings</a></p>`}`;
  }
  /** The classes in Isk.state as they will stand in the week. */
  Isk.weekToCome = (tap) => week(Isk.weekStart(Isk.now()), Isk.now(), { tap, still: true });

  /** On a phone a week with long names is wider than the screen. The names of the days follow its columns, and it opens at today. */
  Isk.startWeek = function (main) {
    const el = main.querySelector('.week');
    if (!el || el.weekReady) return;
    el.weekReady = true;
    const top = el.querySelector('.week-top'), body = el.querySelector('.week-body'), follow = () => { top.scrollLeft = body.scrollLeft; };
    const left = (cell) => cell.offsetLeft - body.querySelector('.week-hours').offsetWidth, today = body.querySelector('.week-day.is-today:not(.is-rest)');
    if (today) body.scrollLeft = left(today);
    follow();
    body.addEventListener('scroll', follow, { passive: true });
    // With the keyboard, a day further along has to come into view in both.
    top.addEventListener('focusin', (e) => {
      const cell = body.querySelectorAll('.week-day')[[...top.querySelectorAll('.week-head')].indexOf(e.target.closest('.week-head'))];
      if (cell && (left(cell) < body.scrollLeft || cell.offsetLeft + cell.offsetWidth > body.scrollLeft + body.clientWidth)) body.scrollLeft = left(cell);
      requestAnimationFrame(follow);
    });
  };

  function day(date, monday, now) {
    const { classes } = Isk.state;
    const ymd = Isk.ymd(date), isToday = ymd === Isk.ymd(now);
    const minute = now.getHours() * 60 + now.getMinutes();
    const list = Isk.classesOn(classes, date.getDay());
    const due = dueOn(ymd);
    const rows = [];
    let end = null, placed = !isToday;
    const nowRow = html`<li class="now-row" data-key="now"><span>${Isk.time(Isk.clock(minute))}</span></li>`;
    list.forEach((c) => {
      const start = Isk.mins(c.start);
      if (end !== null && start - end >= 15) rows.push(html`<li class="gap" data-key="gap-${c.id}">${Isk.duration(start - end)} free</li>`);
      if (!placed && minute < start) { rows.push(nowRow); placed = true; }
      const on = isToday && minute >= start && minute < Isk.mins(c.end);
      if (on) placed = true;
      rows.push(html`<li data-key="${c.id}"><button type="button" class="slot ${on && 'is-on'} ${isToday && Isk.mins(c.end) <= minute && 'is-over'}" data-c="${Isk.subject(c.subjectId).color}" data-do="showClass" data-id="${c.id}">
        <span class="slot-time"><strong>${Isk.time(c.start)}</strong><small>${Isk.time(c.end)}</small></span>
        <span class="slot-main"><strong>${Isk.className(c)}${c.check && html`<span class="check-mark" title="Hard to read in the picture">?</span>`}</strong><small>${[c.room, c.teacher].filter(Boolean).join(' · ') || Isk.duration(Isk.mins(c.end) - start)}</small></span>
        ${on && html`<span class="badge">Now</span>`}</button></li>`);
      end = Math.max(end || 0, Isk.mins(c.end));
    });
    return html`
      <div class="day-tabs" role="group" aria-label="Day of the week">${Array.from({ length: 7 }, (_, i) => Isk.addDays(monday, i)).map((d) => {
        const busy = Isk.classesOn(classes, d.getDay()).length || dueOn(Isk.ymd(d)).length;
        return html`<button type="button" class="${Isk.ymd(d) === Isk.ymd(now) && 'is-today'} ${busy && 'is-busy'}" data-do="pickDay" data-day="${Isk.ymd(d)}" aria-pressed="${Isk.ymd(d) === ymd ? 'true' : 'false'}">
          <span>${Isk.DAYS[d.getDay()].slice(0, 3)}</span><strong>${d.getDate()}</strong><span class="sr">${monthName(d)}</span></button>`;
      })}</div>
      <section class="day-list" data-key="day-${ymd}" data-swipe>
        <h2 class="day-title">${Isk.DAYS[date.getDay()]}, ${monthName(date)} ${date.getDate()}</h2>
        ${due.length > 0 && html`<h3 class="mini">Due</h3><ul class="lines card">${due.map((t) => Isk.todoLine(t, now))}</ul>`}
        ${list.length ? html`${due.length > 0 && html`<h3 class="mini">Classes</h3>`}<ol class="slots">${rows}</ol>`
          : html`<div class="rest">${Isk.mascot('sleep', 'rest-sq')}<p>No classes ${isToday ? 'today' : `on ${Isk.DAYS[date.getDay()]}`}.</p></div>`}
      </section>`;
  }

  Isk.view('schedule', {
    title: 'Schedule',
    tab: 'schedule',
    live: true,
    render() {
      const now = Isk.now(), date = shownDate(), monday = Isk.weekStart(date), view = mode();
      const { classes, archive, sample } = Isk.state, manage = html`<a class="btn btn-small" href="#/schedule/manage">${icon('settings')}Manage</a>`;
      const head = Isk.pageHead({ title: 'Schedule', pose: 'idle' }), notSaved = Isk.draftNotice('schedule');
      if (!classes.length) {
        return html`${head}${tabs('classes', archive.length > 0 && manage)}
          ${Isk.draftZone('schedule') || Isk.uploadZone({ kind: 'schedule', title: 'Upload your schedule', text: 'A screenshot, a photo or a PDF is enough. I read the subjects, days, times and rooms, and build your week.', label: 'Upload schedule',
            more: html`No picture of it? <button type="button" class="text-link" data-do="addClass">Add a class yourself</button>` })}`;
      }
      return html`${head}${tabs('classes', manage)}
        ${sample && !notSaved && html`<section class="notice" data-key="sample"><p>These are sample classes. Upload your own schedule and they make way for it.</p>${Isk.uploadButton('schedule', 'Upload schedule', 'btn btn-small btn-main')}</section>`}
        ${notSaved}
        ${toolbar(date, monday, now)}
        ${view === 'day' ? day(date, monday, now) : week(monday, now)}`;
    },
    mounted(params, main) {
      Isk.startWeek(main);
      const area = main.querySelector('[data-swipe]');
      if (!area || area.swipeReady) return;
      area.swipeReady = true;
      let x = 0, y = 0;
      area.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
      area.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) moveDay(dx < 0 ? 1 : -1);
      }, { passive: true });
    },
  });

  const show = (date) => {
    picked = Isk.ymd(date) === Isk.ymd(Isk.now()) ? null : Isk.ymd(date);
    Isk.render();
  };
  const moveDay = (n) => show(Isk.addDays(shownDate(), n));
  /** After an upload: this week, whatever was on screen before. */
  Isk.showThisWeek = () => { picked = null; };

  Isk.actions({
    moveWeek: (el) => show(Isk.addDays(shownDate(), Number(el.dataset.by))),
    goToday: () => show(Isk.now()),
    pickDay: (el) => show(Isk.fromYmd(el.dataset.day)),
    openDay: (el) => {
      picked = el.dataset.day === Isk.ymd(Isk.now()) ? null : el.dataset.day;
      Isk.update((s) => { s.settings.schedule = 'day'; });
    },
    scheduleMode: (el) => Isk.update((s) => { s.settings.schedule = el.dataset.value; }),
    addAt(el, event) {
      if (event.target !== el) return;
      const { top, height } = el.getBoundingClientRect(), hour = height / Number(getComputedStyle(el).getPropertyValue('--hours'));
      const half = Math.floor((event.clientY - top) / hour * 2);
      const start = Math.min(22 * 60, Number(el.dataset.from) * 60 + half * 30);
      openClass({ days: el.dataset.days.split(',').map(Number), start: Isk.clock(start), end: Isk.clock(start + 60) });
    },
  });

  /* ------------------------------------------------------------------ */
  /* Class form                                                          */
  /* ------------------------------------------------------------------ */

  let draft = null;

  const named = (name) => Isk.state.subjects.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  /** Another subject was typed or tapped: its color and code come along. */
  function followSubject() {
    const known = named(draft.subject);
    draft.color = null;
    if (known) draft.code = known.code;
  }

  /** With `save` it is a class that was read from a file and is not on the schedule yet: that takes what was typed.
   *  `among`: the classes that it can clash with. */
  function openClass(values) {
    draft = { id: null, subject: '', color: null, days: [], start: '08:00', end: '09:00', room: '', teacher: '', note: '', error: '', ...values };
    Isk.openSheet(classSheet);
    // Straight to what is missing. On a phone the keyboard would cover the rest.
    if (draft.lost && matchMedia('(pointer: fine)').matches) document.querySelector({ name: '#f-subject', day: '.day-picks button', time: '#f-start' }[draft.lost]).focus();
  }

  Isk.openClass = openClass;
  function classSheet() {
    const d = draft;
    const known = named(d.subject);
    const color = d.color || (known && known.color);
    const clash = d.days.length && d.start < d.end ? Isk.clashes(d, d.among || Isk.state.classes) : [];
    return Isk.sheetFrame(d.id ? 'Edit class' : 'Add a class', html`
      <form id="class-form" data-submit="saveClass" novalidate>
        ${d.note && html`<p class="note-good" role="status">${icon('check')}${d.note}</p>`}
        ${d.check && html`<p class="note-warn">${icon('eye')}This one was hard to read in your picture. Is all of it right?</p>`}
        ${d.lost && html`<p class="note-warn">${icon('eye')}I could not read this ${d.lost} in your picture. ${{ name: 'Type', day: 'Pick', time: 'Set' }[d.lost]} it here.</p>`}
        ${Isk.subjectPicker({ value: d.subject, input: 'classField', pick: 'classSubject', required: true })}
        <fieldset class="field"><legend>Days</legend>
          <div class="day-picks">${Isk.WEEK.map((n) => html`<button type="button" data-do="classDay" data-day="${n}" aria-pressed="${d.days.includes(n) ? 'true' : 'false'}"><span aria-hidden="true">${['Su', 'M', 'Tu', 'W', 'Th', 'F', 'Sa'][n]}</span><span class="sr">${Isk.DAYS[n]}</span></button>`)}</div>
        </fieldset>
        <div class="pair">
          <div class="field"><label for="f-start">Starts</label><input id="f-start" type="time" data-input="classField" data-field="start" value="${d.start}" required></div>
          <div class="field"><label for="f-end">Ends</label><input id="f-end" type="time" data-input="classField" data-field="end" value="${d.end}" required></div>
        </div>
        <div class="pair">
          <div class="field"><label for="f-room">Room <span class="optional">optional</span></label><input id="f-room" data-input="classField" data-field="room" value="${d.room}" maxlength="60" autocomplete="off"></div>
          <div class="field"><label for="f-teacher">Teacher <span class="optional">optional</span></label><input id="f-teacher" data-input="classField" data-field="teacher" value="${d.teacher}" maxlength="60" autocomplete="off"></div>
        </div>
        ${d.id && d.code !== undefined && html`<div class="field"><label for="f-code">Subject code <span class="optional">shown where the name is too long</span></label><input id="f-code" data-input="classField" data-field="code" value="${d.code}" maxlength="14" autocomplete="off"></div>`}
        ${d.subject.trim() && html`<fieldset class="field"><legend>Color for ${d.subject.trim()}</legend>
          <div class="swatches">${Isk.COLORS.map((c) => html`<button type="button" data-c="${c}" data-do="classColor" data-value="${c}" aria-pressed="${c === color ? 'true' : 'false'}" aria-label="${c}"></button>`)}</div></fieldset>`}
        ${clash.length > 0 && html`<p class="note-warn">${icon('warn')}Same time as ${clash.map((c) => `${c.subject || Isk.className(c)} (${Isk.timeRange(c.start, c.end)})`).join(', ')}. You can still save it.</p>`}
        ${d.error && html`<p class="note-bad" role="alert">${d.error}</p>`}
        ${!d.id && !d.subject && !d.save && html`<button type="button" class="link" data-do="pasteSchedule">${icon('paste')}Paste many classes as text</button>`}
      </form>`, html`
        ${d.save ? html`<button type="button" class="btn" data-do="closeSheet">Cancel</button>` : d.id ? html`<button type="button" class="btn btn-bad" data-do="deleteClass">${icon('trash')}Delete</button>`
          : html`<button type="button" class="btn" data-do="saveClassAgain">Save and add more</button>`}
        <button class="btn btn-main" form="class-form">${d.save ? 'Done' : 'Save'}</button>`);
  }

  function saveClass(again) {
    const d = draft;
    d.error = !d.subject.trim() ? 'Type the subject name first.' : !d.days.length ? 'Pick at least one day.'
      : !d.start || !d.end ? 'Set when it starts and ends.' : d.end <= d.start ? 'The end time needs to be after the start time.' : '';
    if (d.error) {
      Isk.refreshSheet();
      const field = !d.subject.trim() ? '#f-subject' : !d.days.length ? '.day-picks button' : !d.start ? '#f-start' : '#f-end';
      document.querySelector(`#sheet ${field}`).focus();
      return;
    }
    if (d.save) {
      const known = named(d.subject);
      Isk.closeSheet();
      d.save({ subject: d.subject.trim(), code: (d.code || '').trim(), color: d.color || (known && known.color), days: [...d.days], start: d.start, end: d.end, room: d.room.trim(), teacher: d.teacher.trim() });
      return;
    }
    const isNew = !d.id, name = d.subject.trim(), twin = named(name), old = isNew ? null : Isk.subject(Isk.find('classes', d.id).subjectId);
    // A misread name is put right for every class at once.
    const mended = Boolean(old && old.id) && old.name !== name && (twin ? twin === old : Isk.looksLike(old.name, name));
    const ofOld = () => (old && old.id ? Isk.state.classes.filter((c) => c.subjectId === old.id) : []);
    let subjectId = null;
    Isk.update((s) => {
      if (mended) old.name = name;
      subjectId = Isk.subjectId(name);
      const subject = Isk.subject(subjectId);
      if (d.color) subject.color = d.color;
      if (!isNew && d.code !== undefined) { if (d.code.trim()) subject.code = d.code.trim(); else delete subject.code; }
      const data = { subjectId, days: [...d.days], start: d.start, end: d.end, room: d.room.trim(), teacher: d.teacher.trim() };
      if (isNew) s.classes.push({ id: Isk.newId(), ...data });
      else { const c = Object.assign(Isk.find('classes', d.id), data); delete c.check; }
      s.classes = Isk.joinClasses(s.classes);
    });
    if (!again) {
      Isk.closeSheet();
      const count = ofOld().length; // counted now: the same class on other days has become one with this
      if (mended && count > 1) Isk.toast(`Changed to ${Isk.brief(name)} in all ${count} classes.`);
      else if (!isNew && !mended && !twin && count) Isk.toast(`${Isk.brief(name)} updated.`, { label: `Change all ${count + 1}`, undo: () => Isk.update((s) => { ofOld().forEach((c) => { c.subjectId = subjectId; }); s.classes = Isk.joinClasses(s.classes); }) });
      else Isk.toast(`${Isk.brief(name)} ${isNew ? 'added to your schedule' : 'updated'}.`);
      return;
    }
    const length = Isk.mins(d.end) - Isk.mins(d.start);
    const start = Math.min(Isk.mins(d.end), 23 * 60 - length);
    draft = { ...d, subject: '', color: null, room: '', teacher: '', lost: '', start: Isk.clock(start), end: Isk.clock(start + length), note: `${name} added. What’s next?` };
    Isk.refreshSheet();
    document.getElementById('f-subject').focus();
  }

  Isk.actions({
    addClass() {
      const last = Isk.state.classes[Isk.state.classes.length - 1];
      openClass(location.hash.startsWith('#/schedule') && mode() === 'day' && last ? { days: [shownDate().getDay()] } : {});
    },
    editClass(el) {
      const c = Isk.find('classes', el.dataset.id), subject = c && Isk.subject(c.subjectId);
      if (c) openClass({ ...c, days: [...c.days], subject: subject.name, code: subject.code });
    },
    classField(el) {
      const field = el.dataset.field;
      if (field === 'start' && el.value && draft.start && draft.end > draft.start) {
        // Moving the start keeps the length of the class.
        draft.end = Isk.clock(Math.min(23 * 60 + 59, Isk.mins(el.value) + Isk.mins(draft.end) - Isk.mins(draft.start)));
      } else if (field === 'start' && el.value && !draft.end) draft.end = Isk.clock(Math.min(23 * 60 + 59, Isk.mins(el.value) + 60));
      draft[field] = el.value;
      draft.error = '';
      if (field === 'subject') followSubject();
      Isk.refreshSheet();
    },
    classSubject(el) { draft.subject = el.dataset.name; followSubject(); draft.error = ''; Isk.refreshSheet(); },
    classColor(el) { draft.color = el.dataset.value; Isk.refreshSheet(); },
    classDay(el) {
      const n = Number(el.dataset.day);
      draft.days = draft.days.includes(n) ? draft.days.filter((d) => d !== n) : [...draft.days, n];
      draft.error = '';
      Isk.refreshSheet();
    },
    saveClass: () => saveClass(false),
    saveClassAgain: () => saveClass(true),
    deleteClass() { const { id, subject } = draft; Isk.closeSheet(); Isk.remove('classes', id, `${Isk.brief(subject || 'Class')} deleted.`); },
  });

  /* ------------------------------------------------------------------ */
  /* To-dos                                                              */
  /* ------------------------------------------------------------------ */

  Isk.sortedTodos = () => [...Isk.state.todos].sort((a, b) =>
    (a.due || '9999').localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99'));

  /** `acts`: with its buttons, on the page of the to-dos. Elsewhere a tap on it opens it. */
  Isk.todoLine = function (t, now, acts) {
    const late = !t.done && t.due && t.due < Isk.ymd(now);
    return html`
      <li data-key="${t.id}" class="${t.done && 'is-done'}"><div class="line">
        <label class="tick"><input type="checkbox" data-change="toggleTodo" data-id="${t.id}" ${t.done && 'checked'}><span class="sr">Done: ${t.title}</span></label>
        <button type="button" class="line-main" data-do="editTodo" data-id="${t.id}"><strong>${t.title}</strong>
          <small>${t.due && html`<span class="${late && 'late'}">${late && 'Was due '}${Isk.dayLabel(t.due, now)}${t.time && `, ${Isk.time(t.time)}`}</span>`}${t.kind !== 'task' && html`<span>${Isk.KINDS[t.kind]}</span>`}${Isk.tag(t.subjectId)}</small></button>
        ${acts && Isk.acts({ id: t.id, name: t.title }, { edit: 'editTodo', remove: 'removeTodo' }, 'in-row')}
      </div></li>`;
  };

  /** Type it the way you would say it; the line below shows what was understood. */
  Isk.quickTodo = () => html`
    <form class="quick" data-submit="quickAdd">
      <label class="sr" for="quick">Add a to-do</label>
      <input id="quick" data-input="quickRead" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="Math quiz fri 3pm">
      <button class="btn btn-main" aria-label="Add to-do">${icon('plus')}</button>
      <p id="quick-read" class="quick-read" aria-live="polite" data-keep></p>
    </form>`;

  const read = (text) => Isk.parseTodo(text, Isk.now(), Isk.state.subjects);
  const describe = (t) => [t.kind !== 'task' && Isk.KINDS[t.kind], Isk.subject(t.subjectId).name,
    t.due ? Isk.dayLabel(t.due) + (t.time ? ` at ${Isk.time(t.time)}` : '') : 'no date yet'].filter(Boolean).join(' · ');

  let todoDraft = null;
  function openTodo(values) {
    todoDraft = { id: null, title: '', kind: 'task', subject: '', due: '', time: '', ...values };
    Isk.openSheet(todoSheet);
  }

  function todoSheet() {
    const d = todoDraft;
    const inDays = (n) => Isk.ymd(Isk.addDays(Isk.now(), n));
    return Isk.sheetFrame(d.id ? 'Edit to-do' : 'Add a to-do', html`
      <form id="todo-form" data-submit="saveTodo">
        <div class="field"><label for="f-title">What needs doing?</label><input id="f-title" data-input="todoField" data-field="title" value="${d.title}" maxlength="200" required autocomplete="off" data-first></div>
        <fieldset class="field"><legend>Kind</legend><div class="chips">${Object.entries(Isk.KINDS).map(([k, label]) => html`<button type="button" class="chip" data-do="todoKind" data-value="${k}" aria-pressed="${k === d.kind ? 'true' : 'false'}">${label}</button>`)}</div></fieldset>
        <div class="pair">
          <div class="field"><label for="f-due">Due <span class="optional">optional</span></label><input id="f-due" type="date" data-input="todoField" data-field="due" value="${d.due}"></div>
          <div class="field"><label for="f-time">Time <span class="optional">optional</span></label><input id="f-time" type="time" data-input="todoField" data-field="time" value="${d.time}"></div>
        </div>
        <div class="chips">${[['Today', 0], ['Tomorrow', 1], ['In a week', 7]].map(([label, n]) => html`<button type="button" class="chip" data-do="todoDue" data-value="${inDays(n)}" aria-pressed="${d.due === inDays(n) ? 'true' : 'false'}">${label}</button>`)}</div>
        ${Isk.subjectPicker({ value: d.subject, input: 'todoField', pick: 'todoSubject' })}
      </form>`, html`
        ${d.id && html`<button type="button" class="btn btn-bad" data-do="deleteTodo">${icon('trash')}Delete</button>`}
        <button class="btn btn-main" form="todo-form">Save</button>`);
  }

  Isk.actions({
    quickRead(el) {
      document.getElementById('quick-read').textContent = el.value.trim() ? describe(read(el.value)) : '';
    },
    quickAdd() {
      const box = document.getElementById('quick');
      if (!box.value.trim()) { box.focus(); return; }
      const todo = read(box.value);
      box.value = '';
      document.getElementById('quick-read').textContent = '';
      Isk.update((s) => s.todos.push({ id: Isk.newId(), done: false, doneAt: null, ...todo }));
      Isk.toast(`Added: ${Isk.brief(todo.title)} (${describe(todo)}).`);
    },
    toggleTodo(el) {
      const todo = Isk.find('todos', el.dataset.id);
      if (!todo) return;
      const done = el.checked;
      const set = (value) => { todo.done = value; todo.doneAt = value ? Date.now() : null; };
      Isk.updateQuietly(() => set(done));
      el.closest('li').classList.toggle('is-done', done);
      // Let the tick be seen before the line moves away.
      setTimeout(Isk.render, 650);
      if (done) Isk.toast(`Done: ${Isk.brief(todo.title)}`, { undo: () => Isk.update(() => set(false)) });
    },
    addTodo: () => openTodo({}),
    editTodo(el) {
      const t = Isk.find('todos', el.dataset.id);
      if (t) openTodo({ ...t, due: t.due || '', time: t.time || '', subject: Isk.subject(t.subjectId).name });
    },
    todoField(el) { todoDraft[el.dataset.field] = el.value; Isk.refreshSheet(); },
    todoKind(el) { todoDraft.kind = el.dataset.value; Isk.refreshSheet(); },
    todoDue(el) { todoDraft.due = todoDraft.due === el.dataset.value ? '' : el.dataset.value; Isk.refreshSheet(); },
    todoSubject(el) { todoDraft.subject = todoDraft.subject === el.dataset.name ? '' : el.dataset.name; Isk.refreshSheet(); },
    saveTodo() {
      const d = todoDraft;
      if (!d.title.trim()) return;
      Isk.update((s) => {
        const data = { title: d.title.trim(), kind: d.kind, subjectId: Isk.subjectId(d.subject), due: d.due || null, time: d.due && d.time ? d.time : null };
        if (d.id) Object.assign(Isk.find('todos', d.id), data);
        else s.todos.push({ id: Isk.newId(), done: false, doneAt: null, ...data });
      });
      Isk.closeSheet();
      Isk.toast(d.id ? 'To-do updated.' : 'To-do added.');
    },
    removeTodo: (el) => Isk.remove('todos', el.dataset.id, `Deleted: ${Isk.brief(Isk.find('todos', el.dataset.id).title)}`),
    deleteTodo() { const { id } = todoDraft; Isk.closeSheet(); Isk.run('removeTodo', { dataset: { id } }); },
    clearDone() {
      const gone = Isk.state.todos.filter((t) => t.done);
      Isk.update((s) => { s.todos = s.todos.filter((t) => !t.done); });
      Isk.toast(`Cleared ${Isk.plural(gone.length, 'finished to-do')}.`, { undo: () => Isk.update((s) => s.todos.push(...gone)) });
    },
  });

  Isk.view('todo', {
    title: 'To do',
    tab: 'schedule',
    live: true,
    render() {
      const now = Isk.now(), today = Isk.ymd(now);
      const all = Isk.sortedTodos(), open = all.filter((t) => !t.done);
      const done = all.filter((t) => t.done).sort((a, b) => b.doneAt - a.doneAt);
      const weekEnd = Isk.ymd(Isk.addDays(now, 7));
      const groups = [
        ['Overdue', open.filter((t) => t.due && t.due < today)],
        ['Today', open.filter((t) => t.due === today)],
        ['Next 7 days', open.filter((t) => t.due > today && t.due <= weekEnd)],
        ['Later', open.filter((t) => t.due && t.due > weekEnd)],
        ['No date', open.filter((t) => !t.due)],
      ].filter(([, items]) => items.length);
      return html`
        ${Isk.pageHead({ title: 'Schedule', pose: open.length ? 'idle' : 'hold' })}
        ${tabs('todo')}
        <div class="narrow">
          ${Isk.quickTodo()}
          <p class="hint">Type it the way you’d say it, and the day, time and subject are picked up for you. Or <button type="button" class="text-link" data-do="addTodo">fill in a form</button>.</p>
          ${groups.map(([title, items]) => html`<section data-key="g-${title}"><h2 class="mini">${title}</h2><ul class="lines card">${items.map((t) => Isk.todoLine(t, now, true))}</ul></section>`)}
          ${!open.length && Isk.empty({ pose: 'hold', title: all.length ? 'All done' : 'Nothing due yet', text: all.length ? 'Everything on your list is finished. Good work.' : 'Assignments, quizzes and projects you add will line up here by date.' })}
          ${done.length > 0 && html`<details class="done-list"><summary>Finished (${done.length})</summary><ul class="lines card">${done.slice(0, 50).map((t) => Isk.todoLine(t, now, true))}</ul><button type="button" class="link" data-do="clearDone">Clear finished</button></details>`}
        </div>`;
    },
  });
})(window.Isk = window.Isk || {});
