/* Fixing a reviewer by hand. It saves by itself as you type. One that was read from a file and is not saved yet can be
   fixed here as well: then "Done" leads back to js/screens/check.js, where its title and its subject are. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const isBlank = (r) => !r.title.trim() && !r.notes.trim() && !Isk.usableCards(r.cards).length && !r.cards.some((c) => c.term || c.meaning);
  /** `near`: the card that it stands behind. Both belong to the same topic. */
  const blankCard = (near) => ({ id: Isk.newId(), term: '', meaning: '', streak: 0, ...(near && near.topic && { topic: near.topic }) });

  /* A topic is written with its cards and as "# Topic" in the text. Renaming it in one place renames it in the other. */
  const HEADING = /^(\s*#{1,4}\s*)(\S.*?)\s*$/;
  const headings = (r) => r.notes.split('\n').map((line) => line.match(HEADING)).filter(Boolean).map((m) => m[2]);
  let before = [];
  const renameCards = (r, from, to) => r.cards.forEach((c) => { if (c.topic === from) c.topic = to; });
  function followHeadings(r) {
    const now = headings(r);
    if (now.length === before.length) before.forEach((old, i) => { if (old !== now[i] && !now.includes(old)) renameCards(r, old, now[i].slice(0, 120)); });
    before = now;
  }

  let editing = null;
  /** The example of js/life.js that the summary shows with a card: it stands in the box already. */
  let offered = new Map();
  const reviewerAt = (id) => Isk.find('reviewers', id) || Isk.draftReviewer(id);
  const edited = () => reviewerAt(editing);
  const touch = (change) => Isk.updateQuietly(() => { const r = edited(); change(r); r.updatedAt = Date.now(); });
  const focusOn = (cardId, field) => {
    const el = document.querySelector(`[data-card="${cardId}"][data-field="${field}"]`);
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  };

  let near = ''; // the card to begin with
  Isk.editNear = (cardId) => { near = cardId; };

  Isk.view('reviewerEdit', {
    title: 'Edit reviewer',
    tab: 'reviewers',
    exists: (p) => reviewerAt(p.id),
    entered(p) { editing = p.id; subjectText = Isk.subject(edited().subjectId).name; before = headings(edited()); if (!edited().cards.length) edited().cards.push(blankCard()); },
    left(p) {
      const r = reviewerAt(p.id);
      if (!r) return;
      if (isBlank(r) && !Isk.draftReviewer(p.id)) { Isk.updateQuietly((s) => { s.reviewers = s.reviewers.filter((x) => x !== r); }); return; }
      Isk.updateQuietly(() => { followHeadings(r); r.cards = r.cards.filter((c) => c.term.trim() || c.meaning.trim()); });
    },
    render({ id }) {
      const r = reviewerAt(id), waits = Boolean(Isk.draftReviewer(id)), back = waits ? '#/check' : `#/reviewers/${id}`, topics = r.cards.some((c) => c.topic), real = Isk.inRealLife(Isk.lesson(r), r);
      offered = new Map(r.cards.map((c) => [c.id, real.ours(c)]));
      const life = (c, i) => offered.get(c.id) !== null && html`<label class="life-field"><span>In real life</span><textarea data-card="${c.id}" data-field="life" data-input="cardLife" data-change="cardLifeLeft" rows="1" maxlength="500" placeholder="An example from real life" aria-label="In real life ${i + 1}">${c.life ?? offered.get(c.id)}</textarea></label>`;
      return html`
        <div class="edit-bar"><a class="crumb" href="${back}">${icon('back')}Back</a><span class="quiet">${waits ? 'Not saved yet' : 'Autosaves'}</span><a class="btn btn-main" href="${back}">Done</a></div>
        <h1 class="${waits ? 'page-title' : 'sr'}" tabindex="-1">${waits ? Isk.nameOf(r) : 'Edit reviewer'}</h1>
        <div class="editor">
          ${!waits && html`<div class="field"><label class="sr" for="r-title">Title</label><input id="r-title" class="title-input" data-input="reviewerTitle" value="${r.title}" maxlength="120" placeholder="Title, e.g. Cell Biology, Chapter 3" autocomplete="off"></div>
            ${Isk.subjectPicker({ value: subjectText, input: 'reviewerSubject', pick: 'reviewerPick' })}`}
          <section>
            <div class="section-head"><h2>Key terms</h2>${!waits && html`<button type="button" class="btn btn-small" data-do="pasteNotes" data-id="${id}">${icon('paste')}Paste notes</button>`}</div>
            <p class="hint">Press Enter to jump to the next box. For a list to memorize, separate the items with semicolons: <em>Luzon; Visayas; Mindanao</em></p>
            <ol class="rows">${r.cards.map((c, i) => html`
              ${topics && (!i || c.topic !== r.cards[i - 1].topic) && html`<li class="topic-row" data-key="topic-${c.id}"><input data-change="topicName" data-card="${c.id}" value="${c.topic || ''}" maxlength="120" placeholder="Topic" aria-label="Name of this topic" autocomplete="off"></li>`}
              <li class="term-row" data-key="${c.id}">
                <span class="row-n" aria-hidden="true">${i + 1}</span>
                <input data-card="${c.id}" data-field="term" data-input="cardField" data-keys="cardKeys" data-paste="cardPaste" value="${c.term}" maxlength="200" placeholder="Term" aria-label="Term ${i + 1}" autocomplete="off">
                <textarea data-card="${c.id}" data-field="meaning" data-input="cardField" data-keys="cardKeys" data-paste="cardPaste" rows="1" maxlength="1000" placeholder="Meaning" aria-label="Meaning ${i + 1}">${c.meaning}</textarea>
                ${life(c, i)}
                <button type="button" class="icon-btn" data-do="deleteCard" data-id="${c.id}" aria-label="Delete term ${i + 1}">${icon('close')}</button>
              </li>`)}</ol>
            <button type="button" class="btn btn-wide" data-do="addCard">${icon('plus')}Add a term</button>
          </section>
          <section class="field"><label for="r-notes">More for the summary <span class="optional">optional</span></label>
            <p class="hint">Start a line with <em>#</em> for a new topic, or with <em>-</em> for a point.</p>
            <textarea id="r-notes" class="notes-box" data-input="reviewerNotes" rows="5" maxlength="50000" placeholder="Anything else to remember">${r.notes}</textarea></section>
        </div>`;
    },
    mounted(p, main, entered) {
      Isk.fit([...main.querySelectorAll('textarea')]);
      const title = document.getElementById('r-title');
      if (entered && title && !title.value && matchMedia('(pointer: fine)').matches) title.focus();
      const row = entered && near && (main.querySelector(`[data-key="topic-${near}"]`) || main.querySelector(`[data-key="${near}"]`));
      if (row) setTimeout(() => row.scrollIntoView());
      near = '';
    },
  });

  let subjectText = '';

  function addCardAfter(cardId) {
    const { cards } = edited(), at = cardId ? cards.findIndex((c) => c.id === cardId) + 1 : cards.length, card = blankCard(cards[at - 1]);
    Isk.update(() => { cards.splice(at, 0, card); });
    focusOn(card.id, 'term');
  }

  Isk.actions({
    topicName(el) {
      const r = edited(), at = r.cards.findIndex((c) => c.id === el.dataset.card), old = r.cards[at].topic || '', name = el.value.trim();
      if (!name || name === old) { el.value = old; return; } // a topic keeps a name
      Isk.update(() => {
        if (old) {
          renameCards(r, old, name);
          r.notes = r.notes.split('\n').map((line) => { const m = line.match(HEADING); return m && m[2] === old ? m[1] + name : line; }).join('\n');
        } else for (let i = at; r.cards[i] && !r.cards[i].topic; i++) r.cards[i].topic = name;
        r.updatedAt = Date.now();
      });
      before = headings(r);
      Isk.fit([document.getElementById('r-notes')]);
    },
    reviewerTitle: (el) => touch((r) => { r.title = el.value; }),
    reviewerNotes(el) { touch((r) => { r.notes = el.value; }); Isk.fit([el]); },
    reviewerSubject(el) {
      subjectText = el.value;
      // A half-typed name must not become a subject, so it is saved on leaving the box.
      const known = Isk.state.subjects.find((s) => s.name.toLowerCase() === subjectText.trim().toLowerCase());
      if (known || !subjectText.trim()) touch((r) => { r.subjectId = known ? known.id : null; });
      Isk.render();
    },
    reviewerPick(el) {
      subjectText = subjectText === el.dataset.name ? '' : el.dataset.name;
      touch((r) => { r.subjectId = Isk.subjectId(subjectText); });
      Isk.render();
    },
    cardField(el) {
      touch((r) => { const c = r.cards.find((x) => x.id === el.dataset.card); if (c) c[el.dataset.field] = el.value; });
      if (el.nodeName === 'TEXTAREA') Isk.fit([el]);
    },
    /** Only what differs from the collection is saved. An empty box means that this term has none. */
    cardLife(el) {
      touch((r) => { const c = r.cards.find((x) => x.id === el.dataset.card); if (!c) return; if (el.value.trim() === offered.get(c.id)) delete c.life; else c.life = el.value; });
      Isk.fit([el]);
    },
    cardLifeLeft(el) {
      const c = edited().cards.find((x) => x.id === el.dataset.card);
      if (c && !el.value.trim() && offered.get(c.id)) Isk.toast(`"${Isk.brief(c.term)}" is shown without real life.`, { undo: () => Isk.update(() => { delete c.life; }) });
    },
    cardKeys(el, e) {
      const { cards } = edited();
      const at = cards.findIndex((c) => c.id === el.dataset.card);
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (el.dataset.field === 'term') focusOn(el.dataset.card, 'meaning');
        else if (cards[at + 1]) focusOn(cards[at + 1].id, 'term');
        else addCardAfter(el.dataset.card);
      } else if (e.key === 'Backspace' && !el.value && el.dataset.field === 'term' && !cards[at].meaning && cards.length > 1) {
        e.preventDefault();
        const next = cards[at - 1] || cards[at + 1];
        Isk.update(() => { edited().cards.splice(at, 1); });
        focusOn(next.id, 'meaning');
      }
    },
    /** Pasting several lines into any box fills in the rows. */
    cardPaste(el, e) {
      const text = e.clipboardData.getData('text');
      const found = Isk.parseNotes(text).cards;
      if (found.length < 2) return;
      e.preventDefault();
      const here = edited().cards.find((c) => c.id === el.dataset.card), added = found.map((c) => ({ ...blankCard(here), ...c }));
      Isk.update(() => {
        const { cards } = edited();
        const at = cards.findIndex((c) => c.id === el.dataset.card);
        const empty = !cards[at].term && !cards[at].meaning;
        cards.splice(empty ? at : at + 1, empty ? 1 : 0, ...added);
      });
      const ids = new Set(added.map((c) => c.id)), reviewerId = editing;
      Isk.toast(`${Isk.plural(added.length, 'term')} added.`, { undo: () => Isk.update(() => {
        const r = reviewerAt(reviewerId);
        r.cards = r.cards.filter((c) => !ids.has(c.id));
        if (!r.cards.length) r.cards.push(blankCard());
      }) });
    },
    addCard: () => addCardAfter(null),
    deleteCard(el) {
      const r = edited(), at = r.cards.findIndex((c) => c.id === el.dataset.id), [card] = r.cards.slice(at, at + 1);
      Isk.update(() => { r.cards.splice(at, 1); if (!r.cards.length) r.cards.push(blankCard(card)); });
      if (card.term || card.meaning) Isk.toast(`Deleted "${Isk.brief(card.term || 'term')}".`, { undo: () => Isk.update(() => r.cards.splice(at, 0, card)) });
    },
  });

  document.addEventListener('focusout', (e) => {
    if (e.target.dataset && e.target.dataset.input === 'reviewerSubject' && edited()) touch((r) => { r.subjectId = Isk.subjectId(subjectText); });
  });
})(window.Isk = window.Isk || {});
