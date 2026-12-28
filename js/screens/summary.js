/* One reviewer, open for reading: a cover in the color of its subject, then two parts. The summary, which
   js/lesson.js lays out and js/life.js compares with real life, and the key terms with their meanings. */
(function (Isk) {
  'use strict';
  const { html, icon, nameOf } = Isk;

  let last = null, part = 'summary', covered = false, seen = new Set();

  /* ------------------------------------------------------------------ */
  /* The summary                                                         */
  /* ------------------------------------------------------------------ */

  /** The labels inside a lesson are in its own language. */
  const LABELS = {
    en: { life: 'In real life', lifeOf: (name) => `${Isk.capital(name)} in real life`, more: 'More from the lesson' },
    tl: { life: 'Sa totoong buhay', lifeOf: (name) => `${Isk.capital(name)} sa totoong buhay`, more: 'Higit pa mula sa aralin' },
  };

  /** Points with the ones that belong under them. */
  function nested(items) {
    const out = [];
    for (const i of items) if (i.level && out.length) out[out.length - 1].under.push(i.text); else out.push({ ...i, under: [] });
    return out;
  }

  /* How the blocks of a lesson look. `d` is what they need to be drawn: `mark` puts the marker over key terms,
     `life` finds the comparison for a card, `say` has the labels. */

  const life = (hit, d) => hit && html`<p class="life"><b>${hit.name ? d.say.lifeOf(hit.name) : d.say.life}</b> ${hit.text}</p>`;
  const lifeOf = (i, d) => i.card && d.life.of(i.card);
  /** A term: what the lesson says about it, and right with it what it is like in real life. */
  const idea = (i, d) => html`<h3>${i.name}</h3>${i.said && html`<p>${i.said}</p>`}${life(lifeOf(i, d), d)}`;
  const ideas = (items, d) => html`<div class="ideas">${items.map((i) => html`<div class="idea ${lifeOf(i, d) && 'has-life'}">${idea(i, d)}</div>`)}</div>`;

  const leadIn = (b, d) => b.lead && html`<p class="lead-in">${d.mark(b.lead)}</p>`;
  const points = (items, d) => html`<ul class="points">${nested(items).map((i) => html`
    <li>${i.name && html`<b>${i.name}:</b> `}${d.mark(i.text)}${life(lifeOf(i, d), d)}${i.under.length > 0 && html`<ul>${i.under.map((text) => html`<li>${d.mark(text)}</li>`)}</ul>`}</li>`)}</ul>`;

  const BLOCKS = {
    main(b, d) {
      const hit = b.card ? d.life.of(b.card) : d.life.main(d.topic);
      return html`<div class="idea is-main ${hit && 'has-life'}"><p>${d.mark(b.text)}</p>${life(hit, d)}</div>`;
    },
    ideas: (b, d) => ideas(b.items, d),
    text: (b, d) => html`<p>${d.mark(b.text)}</p>`,
    points: (b, d) => html`${leadIn(b, d)}${points(b.items, d)}`,
    list(b, d) {
      const { items, ordered } = b, told = items.filter((i) => i.said).length, short = !told && items.every((i) => i.name.length < 30 && i.name.split(' ').length < 4);
      if (ordered) return html`${leadIn(b, d)}<ol class="flow ${short && 'is-short'}">${items.map((i) => (i.said ? html`<li class="idea ${lifeOf(i, d) && 'has-life'}">${idea(i, d)}</li>` : html`<li>${i.name}</li>`))}</ol>`;
      // Names in a row, terms where most are explained, and points for all others.
      if (short) return html`${leadIn(b, d)}<ul class="kinds">${items.map((i) => html`<li>${i.name}</li>`)}</ul>`;
      return html`${leadIn(b, d)}${told * 2 > items.length ? ideas(items, d) : points(items.map((i) => (i.said ? { ...i, text: i.said } : { text: i.name })), d)}`;
    },
    table: (b) => html`<div class="table-box" role="region" aria-label="Table: ${Isk.listing(b.rows.map(([name]) => name))}"><table>
      <thead><tr>${b.head.map((text) => (text ? html`<th scope="col">${text}</th>` : html`<td></td>`))}</tr></thead>
      <tbody>${b.rows.map(([name, ...cells]) => html`<tr><th scope="row">${name}</th>${cells.map((text) => html`<td>${text}</td>`)}</tr>`)}</tbody></table></div>`,
    dates: (b) => html`<ol class="timeline">${b.items.map((i) => html`<li><strong>${i.name}</strong><span>${i.said}</span></li>`)}</ol>`,
    more: (b, d) => html`<details class="more"><summary>${d.say.more}</summary><div>${blocks(b.blocks, d)}</div></details>`,
  };
  const blocks = (list, d) => list.map((b) => BLOCKS[b.kind](b, d));

  const titleOf = (topic) => topic.title || 'Key ideas';

  function topicHtml(topic, n, many, lessonLife, say) {
    const terms = topic.cards.map((c) => c.term), marked = new Set();
    const mark = (text) => Isk.markTerms(text, terms, marked).map((s) => (s.term ? html`<mark>${s.text}</mark>` : s.text)), d = { topic, mark, life: lessonLife, say };
    // A topic of terms only can still be compared as a whole, right under its heading.
    const whole = !topic.blocks.some((b) => b.kind === 'main') && lessonLife.main(topic);
    return html`<section class="topic"><h2 id="topic-${n}" tabindex="-1">${many && html`<span class="topic-n" aria-hidden="true">${n}</span>`}<span>${titleOf(topic)}</span></h2>${life(whole, d)}${blocks(topic.blocks, d)}</section>`;
  }

  // A long lesson is drawn once and kept, so tapping around in it stays quick.
  const drawn = new WeakMap();
  function summary(lesson, reviewer) {
    const { topics } = lesson;
    if (!drawn.has(lesson)) {
      const compared = Isk.inRealLife(lesson, reviewer), say = LABELS[lesson.known.tagalog ? 'tl' : 'en'];
      drawn.set(lesson, html`
        ${topics.length > 1 && html`<details class="contents"><summary>In this lesson</summary>
          <ol>${topics.map((t, i) => html`<li><button type="button" data-do="toTopic" data-n="${i + 1}"><span aria-hidden="true">${i + 1}</span>${titleOf(t)}</button></li>`)}</ol></details>`}
        <div class="topics">${topics.map((t, i) => topicHtml(t, i + 1, topics.length > 1, compared, say))}</div>`);
    }
    return drawn.get(lesson);
  }

  /* ------------------------------------------------------------------ */
  /* The key terms                                                       */
  /* ------------------------------------------------------------------ */

  const MARKS = ['New', 'Right once', 'Mastered'];
  const acorn = (streak, label) => { const n = Math.min(Isk.MASTERED, streak); return Isk.raw(`<svg class="acorn acorn-${n}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${MARKS[n]}"` : 'aria-hidden="true"'}><path class="nut" d="M5 10.500h14c0 5.500-3 9-7 11-4-2-7-5.500-7-11z"/><path class="cap" d="M3.500 10.500c0-4.500 3.500-6.500 8.500-6.500s8.500 2 8.500 6.500zM12 4V1.500"/></svg>`); };

  function meaning(text) {
    const items = Isk.listItems(text), table = items ? null : Isk.columnsIn(text);
    if (items) return html`<ol class="in-order">${items.map((i) => html`<li>${Isk.capital(i)}</li>`)}</ol>`;
    return table ? html`<ul class="in-rows">${table.map(([label, value]) => html`<li><b>${label}:</b> ${value}</li>`)}</ul>` : Isk.capital(text);
  }

  const termRow = (c) => html`
    <div class="term" data-key="${c.id}"><dt>${acorn(c.streak, true)}<span>${c.term}</span></dt>
      <dd>${covered && !seen.has(c.id) ? html`<button type="button" class="peek" data-do="peek" data-id="${c.id}">Tap to check</button>` : meaning(c.meaning)}</dd></div>`;

  function keyTerms(topics) {
    const groups = topics.filter((t) => t.cards.length);
    return html`
      <div class="terms-bar">
        <ul class="legend">${[1, 2].map((n) => html`<li>${acorn(n)}${MARKS[n]}</li>`)}</ul>
        <button type="button" class="btn btn-small" data-do="cover" aria-pressed="${covered ? 'true' : 'false'}">${icon(covered ? 'eye' : 'eyeoff')}${covered ? 'Show meanings' : 'Hide meanings'}</button>
      </div>
      <h2 class="print-only">Key terms</h2>
      <div class="glossary">${groups.map((t, i) => html`<section data-key="group-${i}">${groups.length > 1 && html`<h2>${titleOf(t)}</h2>`}<dl>${t.cards.map(termRow)}</dl></section>`)}</div>`;
  }

  /* ------------------------------------------------------------------ */
  /* The page                                                            */
  /* ------------------------------------------------------------------ */

  function facts(lesson) {
    const { terms, topics, minutes } = lesson;
    return [[terms, terms === 1 ? 'key term' : 'key terms'], [topics.length > 1 && topics.length, 'topics'], [minutes, 'min read']].filter(([n]) => n)
      .map(([n, what]) => html`<li><b>${n}</b> ${what}</li>`);
  }

  Isk.view('reviewer', {
    title: (p) => nameOf(Isk.find('reviewers', p.id) || {}),
    tab: 'reviewers',
    exists: (p) => Isk.find('reviewers', p.id),
    entered({ id }) { if (last !== id) { part = 'summary'; covered = false; seen = new Set(); last = id; } },
    render({ id }) {
      const r = Isk.find('reviewers', id), lesson = Isk.lesson(r), any = lesson.terms > 0, show = any ? part : 'summary';
      return html`
        <div class="crumb-row"><a class="crumb" href="#/reviewers">${icon('back')}Reviewers</a>
          <span><a class="icon-btn" href="#/reviewers/${id}/edit" aria-label="Edit" title="Edit">${icon('edit')}</a><button type="button" class="icon-btn" data-do="reviewerMenu" data-id="${id}" aria-label="More" title="More">${icon('more')}</button></span></div>
        ${!r.archived && Isk.uploadNote('lesson', id)}
        ${r.archived && html`<section class="notice" data-key="archived"><p>This reviewer is archived.</p><button type="button" class="btn btn-small" data-do="restoreReviewer" data-id="${id}">${icon('restore')}Restore</button></section>`}
        <article class="reviewer" data-key="reviewer" data-c="${r.subjectId ? Isk.subject(r.subjectId).color : 'leaf'}">
          <header class="cover ${!lesson.topics.length && 'is-empty'}">
            <div class="cover-top">${Isk.tag(r.subjectId)}<h1 tabindex="-1">${nameOf(r)}</h1>${r.from && html`<p class="cover-from">From ${r.from}</p>`}
              ${lesson.topics.length > 0 && html`<ul class="facts">${facts(lesson)}</ul>`}
              <div class="cover-sq" aria-hidden="true">${Isk.mascot('read')}</div></div>
            ${any && html`<div class="cover-foot">${Isk.progress(r.cards)}
              <div class="row"><button type="button" class="btn btn-main" data-do="quizMe" data-id="${id}">${icon('quiz')}Quiz me</button><a class="btn" href="#/reviewers/${id}/cards">${icon('cards')}Flashcards</a></div></div>`}
          </header>
          ${any && Isk.segmented('What to show', [['summary', 'Summary'], ['terms', 'Key terms']], show, 'readerPart')}
          ${lesson.topics.length > 0 ? html`<div class="part summary" ${show !== 'summary' && 'hidden'}>${summary(lesson, r)}</div>`
            : html`<p class="quiet center">This reviewer is empty. <a class="text-link" href="#/reviewers/${id}/edit">Add some terms</a></p>`}
          ${any && html`<div class="part" ${show !== 'terms' && 'hidden'}>${keyTerms(lesson.topics)}</div>`}
        </article>`;
    },
    mounted(p, main, entered) {
      const list = main.querySelector('.contents');
      if (list && entered) list.open = beside.matches;
      // A table that is wider than the screen can be scrolled with the keyboard too.
      main.querySelectorAll('.table-box').forEach((box) => { if (box.scrollWidth > box.clientWidth) box.tabIndex = 0; });
      here();
    },
  });

  /* ---------- The contents beside the lesson show where you are ---------- */

  const beside = matchMedia('(min-width: 1240px)');

  function here() {
    const list = document.querySelector('.contents');
    if (!list || !beside.matches) return;
    const heads = [...document.querySelectorAll('.summary .topic h2')], atEnd = innerHeight + scrollY > document.documentElement.scrollHeight - 4;
    const now = atEnd ? heads.length - 1 : Math.max(0, heads.filter((h) => h.getBoundingClientRect().top < 140).length - 1);
    list.querySelectorAll('button').forEach((b, i) => {
      if (i !== now) { b.removeAttribute('aria-current'); return; }
      if (!b.hasAttribute('aria-current')) list.scrollTop += b.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
      b.setAttribute('aria-current', 'true');
    });
  }

  // On paper nothing is folded away.
  let folded = [];
  addEventListener('beforeprint', () => { folded = [...document.querySelectorAll('.more:not([open])')]; folded.forEach((el) => { el.open = true; }); });
  addEventListener('afterprint', () => { folded.forEach((el) => { el.open = false; }); folded = []; });

  let waiting = false;
  addEventListener('scroll', () => {
    if (waiting || !beside.matches) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; here(); });
  }, { passive: true });
  beside.addEventListener('change', () => { const list = document.querySelector('.contents'); if (list && beside.matches) list.open = true; here(); });

  Isk.actions({
    readerPart(el) { part = el.dataset.value; Isk.render(); },
    toTopic(el) {
      const head = document.getElementById(`topic-${el.dataset.n}`);
      head.focus({ preventScroll: true });
      head.scrollIntoView({ block: 'start', behavior: Isk.calm() ? 'auto' : 'smooth' });
    },
    cover() { covered = !covered; seen = new Set(); Isk.render(); },
    peek(el) { seen.add(el.dataset.id); Isk.render(); },
    print() { Isk.closeSheet(); window.print(); },
    shareReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
      Isk.closeSheet();
      Isk.shareText(r.title || 'Reviewer', Isk.reviewerText(r), 'Paste notes');
    },
  });
})(window.Isk = window.Isk || {});
