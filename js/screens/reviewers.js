/* The list of reviewers, and what can be done with one: share, print, archive, delete. They are made from uploads
   (upload.js) or from pasted notes (paste.js). Reading one is in summary.js, fixing one in editor.js. */
(function (Isk) {
  'use strict';
  const { html, icon, nameOf } = Isk;

  let search = '', filter = null;

  Isk.view('reviewers', {
    title: 'Reviewers',
    tab: 'reviewers',
    render() {
      const all = Isk.reviewers().sort((a, b) => b.updatedAt - a.updatedAt);
      const subjects = Isk.state.subjects.filter((s) => all.some((r) => r.subjectId === s.id));
      if (filter && !subjects.some((s) => s.id === filter)) filter = null;
      const words = search.trim().toLowerCase();
      const shown = all.filter((r) => (!filter || r.subjectId === filter)
        && (!words || r.title.toLowerCase().includes(words) || r.cards.some((c) => c.term.toLowerCase().includes(words))));
      const head = Isk.pageHead({ title: 'Reviewers', pose: 'read', actions: all.length > 0 && Isk.uploadButton('lesson', 'Upload a file') });
      if (!all.length) {
        return html`${head}${Isk.uploadZone({ kind: 'lesson', title: 'Turn a lesson into a reviewer', text: 'Pick the PDF, PowerPoint or Word file from your teacher, or photos of the pages. I find the terms and make the flashcards and the quiz.', label: 'Upload a file',
          more: html`No file? <button type="button" class="text-link" data-do="pasteNotes">Paste your notes</button>` })}${archived()}`;
      }
      return html`${head}
        ${all.length > 3 && html`<div class="finder">
          <div class="search">${icon('search')}<input type="search" data-input="searchReviewers" value="${search}" placeholder="Search titles and terms" aria-label="Search reviewers"></div>
          ${subjects.length > 1 && html`<div class="chips">${subjects.map((s) => html`<button type="button" class="chip" data-c="${s.color}" data-do="filterReviewers" data-id="${s.id}" aria-pressed="${s.id === filter ? 'true' : 'false'}">${s.name}</button>`)}</div>`}
        </div>`}
        <ul class="shelf">${shown.map(tile)}</ul>
        ${!shown.length && html`<p class="quiet center">No reviewer matches that.</p>`}
        ${archived()}`;
    },
  });

  /** How much is in it, without reading all of it. */
  function sizeOf(r) {
    const terms = Isk.usableCards(r.cards).length, topics = Isk.topicsIn(r), more = topics > 1 && `${topics} topics`;
    return [terms ? Isk.plural(terms, 'key term') : 'Summary only', more].filter(Boolean).join(' \u00b7 ');
  }

  const tile = (r) => html`
    <li class="tile" data-key="${r.id}" data-c="${r.subjectId ? Isk.subject(r.subjectId).color : 'leaf'}">
      <div class="tile-top">
        <a class="tile-link" href="#/reviewers/${r.id}">${Isk.tag(r.subjectId)}<h2>${nameOf(r)}</h2><small>${sizeOf(r)}</small></a>
        <button type="button" class="icon-btn" data-do="reviewerMenu" data-id="${r.id}" aria-label="More for ${nameOf(r)}">${icon('more')}</button>
      </div>
      <div class="tile-foot">${Isk.usableCards(r.cards).length ? html`${Isk.progress(r.cards)}
        <div class="row"><button type="button" class="btn btn-main" data-do="quizMe" data-id="${r.id}">${icon('quiz')}Quiz me</button><a class="btn" href="#/reviewers/${r.id}/cards">${icon('cards')}Flashcards</a></div>`
        : html`<div class="row"><a class="btn" href="#/reviewers/${r.id}">${icon('book')}Read it</a></div>`}</div>
    </li>`;

  /** The ones put away, at the end of the list. */
  function archived() {
    const away = Isk.state.reviewers.filter((r) => r.archived).sort((a, b) => b.updatedAt - a.updatedAt);
    return away.length > 0 && html`
      <details class="done-list" data-key="archived"><summary>Archived (${away.length})</summary>
        <ul class="lines card">${away.map((r) => html`<li data-key="${r.id}"><div class="line"><span class="dot" data-c="${Isk.subject(r.subjectId).color}"></span>
          <a class="line-main" href="#/reviewers/${r.id}"><strong>${nameOf(r)}</strong><small>${Isk.plural(Isk.usableCards(r.cards).length, 'term')}</small></a>
          <span class="line-acts"><button type="button" class="btn btn-small" data-do="restoreReviewer" data-id="${r.id}">Restore</button><button type="button" class="icon-btn" data-do="deleteReviewer" data-id="${r.id}" aria-label="Delete ${nameOf(r)}" title="Delete">${icon('trash')}</button></span></div></li>`)}</ul></details>`;
  }

  /** What can be done with a reviewer, besides studying it. */
  function menu(id) {
    const r = Isk.find('reviewers', id), open = location.hash === `#/reviewers/${id}`;
    if (!r) return '';
    const line = (action, name, title, text, kind) => html`<button type="button" class="${kind}" data-do="${action}" data-id="${id}">${icon(name)}<span><strong>${title}</strong><small>${text}</small></span></button>`;
    return Isk.sheetFrame(nameOf(r), html`
      <div class="add-menu">
        ${!open && line('editReviewer', 'edit', 'Edit', 'Fix or add a term, or change the title')}
        ${line('shareReviewer', 'share', 'Share', 'Send it to classmates as text')}
        ${open && line('print', 'print', 'Print', 'What is open now, on paper or as a PDF')}
        ${r.archived ? line('restoreReviewer', 'restore', 'Restore', 'Back to the list of reviewers') : line('archiveReviewer', 'archive', 'Archive', 'Put it away without losing it')}
        ${line('deleteReviewer', 'trash', 'Delete', 'Remove it from this device', 'is-bad')}
      </div>`);
  }

  /** Away from the sheet, and from the page of a reviewer that leaves the list. */
  function leave(id) {
    if (document.getElementById('sheet').open) Isk.closeSheet();
    if (location.hash.startsWith(`#/reviewers/${id}`)) Isk.go('#/reviewers');
  }

  const setArchived = (id, away) => Isk.update(() => {
    const r = Isk.find('reviewers', id);
    if (r && away) r.archived = true; else if (r) delete r.archived;
  });

  Isk.actions({
    searchReviewers(el) { search = el.value; Isk.render(); },
    filterReviewers(el) { filter = filter === el.dataset.id ? null : el.dataset.id; Isk.render(); },
    reviewerMenu(el) { const { id } = el.dataset; Isk.openSheet(() => menu(id)); },
    editReviewer: (el) => Isk.go(`#/reviewers/${el.dataset.id}/edit`),
    archiveReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
      leave(r.id);
      setArchived(r.id, true);
      Isk.toast(`"${Isk.brief(nameOf(r))}" archived. It is at the end of the list.`, { undo: () => setArchived(r.id, false) });
    },
    restoreReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
      if (document.getElementById('sheet').open) Isk.closeSheet();
      setArchived(r.id, false);
      Isk.toast(`"${Isk.brief(nameOf(r))}" is back on the list.`, { undo: () => setArchived(r.id, true) });
    },
    deleteReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
      leave(r.id);
      Isk.remove('reviewers', r.id, `Deleted "${Isk.brief(nameOf(r))}".`);
    },
  });
})(window.Isk = window.Isk || {});
