/* Flashcards: the terms of a reviewer, one at a time. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  let deck = null;

  function deal(reviewerId, ids) {
    const r = Isk.find('reviewers', reviewerId);
    const cards = Isk.usableCards(r.cards);
    const chosen = ids ? cards.filter((c) => ids.includes(c.id)) : cards;
    // Least known first, mixed within the same level.
    const queue = Isk.shuffle(chosen).sort((a, b) => Math.min(2, a.streak) - Math.min(2, b.streak)).map((c) => c.id);
    deck = { reviewerId, queue, at: 0, missed: [], flipped: false, busy: false };
  }

  Isk.view('flashcards', {
    title: 'Flashcards',
    tab: 'reviewers',
    focus: true,
    exists: (p) => Isk.find('reviewers', p.id) && Isk.usableCards(Isk.find('reviewers', p.id).cards).length,
    entered: (p) => deal(p.id),
    render({ id }) {
      const r = Isk.find('reviewers', id);
      const total = deck.queue.length;
      const card = r.cards.find((c) => c.id === deck.queue[deck.at]);
      const top = html`<header class="focus-top"><a class="icon-btn" href="#/reviewers/${id}" aria-label="Close flashcards">${icon('close')}</a>
        <div class="bar" role="progressbar" aria-label="Cards done" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${deck.at}"><span style="width:${deck.at / total * 100}%"></span></div>
        <span class="focus-count">${Math.min(deck.at + 1, total)} of ${total}</span></header>`;
      if (!card) {
        const missed = deck.missed.length, knew = total - missed;
        return html`<div class="focus">${top}
          <section class="finish">${Isk.mascot(missed ? 'hold' : 'cheer', 'finish-sq')}
            <h1 tabindex="-1">${missed ? `You knew ${knew} of ${total}` : 'You knew every card!'}</h1>
            <p>${missed ? `Go through the ${missed === 1 ? 'one' : 'ones'} you missed once more while it is fresh.` : 'Try a quiz to make sure it sticks.'}</p>
            <div class="row row-mid">
              ${missed > 0 && html`<button type="button" class="btn btn-main" data-do="againMissed">Study the ${missed === 1 ? 'one' : missed} I missed</button>`}
              <button type="button" class="btn ${!missed && 'btn-main'}" data-do="quizMe" data-id="${id}">${icon('quiz')}Quiz me</button>
              <a class="btn" href="#/reviewers/${id}">Done</a>
            </div>
          </section></div>`;
      }
      const flip = Isk.state.settings.meaningFirst;
      const term = html`<span class="card-term">${card.term}</span>`, items = Isk.listItems(card.meaning), table = items ? null : Isk.columnsIn(card.meaning);
      const meaning = html`<span class="card-meaning">${items ? items.map((text, i) => html`<span>${i + 1}. ${Isk.capital(text)}</span>`)
        : table ? table.map(([label, value]) => html`<span><b>${label}:</b> ${value}</span>`) : Isk.capital(card.meaning)}</span>`;
      return html`<div class="focus">${top}
        <h1 class="sr" tabindex="-1">Flashcards: ${r.title}</h1>
        <div class="stage">
          <div class="perch" aria-hidden="true">${Isk.mascot('idle', 'stage-sq')}</div>
          <button type="button" class="flash ${deck.flipped && 'is-flipped'}" data-key="card-${deck.at}-${card.id}" data-do="flip">
            <span class="flash-in">
              <span class="face front" aria-hidden="${deck.flipped ? 'true' : 'false'}">${flip ? meaning : term}<small>Tap to flip</small></span>
              <span class="face back" aria-hidden="${deck.flipped ? 'false' : 'true'}">${flip ? term : meaning}</span>
            </span>
          </button>
          <p class="sr" aria-live="polite">${deck.flipped && (flip ? card.term : card.meaning)}</p>
        </div>
        <div class="answer-row">
          <button type="button" class="btn btn-big" data-do="again">Still learning</button>
          <button type="button" class="btn btn-main btn-big" data-do="gotIt">${icon('check')}Got it</button>
        </div>
        <div class="row row-mid"><button type="button" class="link" data-do="swapSides">${icon('swap')}${flip ? 'Show the term first' : 'Show the meaning first'}</button><span class="hint only-keys">Space flips, ← still learning, → got it</span></div>
      </div>`;
    },
    keys(e) {
      if (!deck || deck.at >= deck.queue.length) return;
      if (e.key === ' ' && e.target.closest('button, a')) return; // the button handles it
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); Isk.run('flip'); }
      else if (e.key === 'ArrowRight') mark(true);
      else if (e.key === 'ArrowLeft') mark(false);
    },
    mounted(p, main) {
      const card = main.querySelector('.flash');
      if (card && !card.dragReady) drag(card);
    },
  });

  function mark(knew) {
    if (deck.busy) return;
    deck.busy = true;
    const cardId = deck.queue[deck.at], card = document.querySelector('.flash'), sq = document.querySelector('.stage-sq');
    if (!knew) deck.missed.push(cardId);
    Isk.updateQuietly(() => Isk.markCard(deck.reviewerId, cardId, knew));
    Isk.setPose(sq, knew ? 'cheer' : 'think', 620);
    card.classList.add(knew ? 'go-right' : 'go-left');
    setTimeout(() => {
      Object.assign(deck, { at: deck.at + 1, flipped: false, busy: false });
      Isk.render();
      if (deck.at >= deck.queue.length && !deck.missed.length) Isk.celebrate();
    }, document.documentElement.classList.contains('calm') ? 0 : 230);
  }

  /** Swipe right for "got it", left for "still learning". */
  function drag(card) {
    card.dragReady = true;
    let from = null, dx = 0;
    card.addEventListener('pointerdown', (e) => { from = e.clientX; dx = 0; });
    card.addEventListener('pointermove', (e) => {
      if (from === null) return;
      dx = e.clientX - from;
      if (Math.abs(dx) > 8) {
        if (!card.hasPointerCapture(e.pointerId)) card.setPointerCapture(e.pointerId);
        card.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`;
        card.style.transition = 'none';
      }
    });
    const drop = () => {
      if (from === null) return;
      from = null;
      card.style.transform = card.style.transition = '';
      if (Math.abs(dx) > 90) mark(dx > 0);
    };
    card.addEventListener('pointerup', drop);
    card.addEventListener('pointercancel', () => { dx = 0; drop(); });
    // A drag is not a tap.
    card.addEventListener('click', (e) => { if (Math.abs(dx) > 8) { e.stopPropagation(); dx = 0; } });
  }

  Isk.actions({
    flip() { if (deck && !deck.busy) { deck.flipped = !deck.flipped; Isk.render(); } },
    gotIt: () => mark(true),
    again: () => mark(false),
    againMissed() { deal(deck.reviewerId, deck.missed); Isk.render(); },
    swapSides: () => { deck.flipped = false; Isk.update((s) => { s.settings.meaningFirst = !s.settings.meaningFirst; }); },
  });
})(window.Isk = window.Isk || {});
