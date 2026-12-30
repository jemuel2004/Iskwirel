/* The list of reviewers, and what can be done with one: view, edit, share, print, archive, delete. They are made from uploads
   (upload.js, check.js) or from pasted notes (paste.js). Reading one is in summary.js, fixing one in editor.js. */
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
        return html`${head}${Isk.draftZone('lesson') || Isk.uploadZone({ kind: 'lesson', title: 'Turn a lesson into a reviewer', text: 'Pick the PDF, PowerPoint or Word file from your teacher, or photos of the pages. I explain the lesson, find the key terms and make the flashcards.', label: 'Upload a file',
          more: html`No file? <button type="button" class="text-link" data-do="pasteNotes">Paste your notes</button>` })}${archived()}`;
      }
      return html`${head}${Isk.draftNotice('lesson')}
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
    const terms = Isk.usableCards(r.cards).length, topics = Isk.topicsIn(r).length, more = topics > 1 && `${topics} topics`;
    return [terms ? Isk.plural(terms, 'key term') : 'Summary only', more].filter(Boolean).join(' \u00b7 ');
  }

  const tile = (r) => html`
    <li class="tile" data-key="${r.id}" data-c="${r.subjectId ? Isk.subject(r.subjectId).color : 'leaf'}">
      <a class="tile-link" href="#/reviewers/${r.id}" tabindex="-1">${Isk.tag(r.subjectId)}<h2>${nameOf(r)}</h2><small>${sizeOf(r)}</small></a>
      <div class="tile-foot">${Isk.usableCards(r.cards).length > 0 && Isk.progress(r.cards)}${Isk.studyButtons(r)}</div>
      ${Isk.reviewerActs(r, 'is-bar')}
    </li>`;

  /** The two ways to study: reading it, and its flashcards if it has terms. Its quiz is under Quizzes. */
  Isk.studyButtons = (r) => html`
    <div class="row"><a class="btn btn-main" href="#/reviewers/${r.id}" aria-label="View ${nameOf(r)}">${icon('eye')}View</a>${Isk.usableCards(r.cards).length > 0 && html`<a class="btn" href="#/reviewers/${r.id}/cards" aria-label="Flashcards of ${nameOf(r)}">${icon('cards')}Flashcards</a>`}</div>`;

  /** The same on the list and on its page, where it can also be printed. */
  Isk.reviewerActs = (r, className, print) => Isk.acts({ id: r.id, name: nameOf(r) }, { edit: 'editReviewer', share: 'shareReviewer', print, [r.archived ? 'restore' : 'archive']: r.archived ? 'restoreReviewer' : 'archiveReviewer', remove: 'deleteReviewer' }, className);

  /** The ones put away, at the end of the list. */
  function archived() {
    const away = Isk.state.reviewers.filter((r) => r.archived).sort((a, b) => b.updatedAt - a.updatedAt);
    return away.length > 0 && html`
      <details class="done-list" data-key="archived"><summary>Archived (${away.length})</summary>
        <ul class="lines card">${away.map((r) => html`<li data-key="${r.id}"><div class="line"><span class="dot" data-c="${Isk.subject(r.subjectId).color}"></span>
          <a class="line-main" href="#/reviewers/${r.id}"><strong>${nameOf(r)}</strong><small>${Isk.plural(Isk.usableCards(r.cards).length, 'term')}</small></a>
          ${Isk.acts({ id: r.id, name: nameOf(r) }, { restore: 'restoreReviewer', remove: 'deleteReviewer' }, 'in-row')}</div></li>`)}</ul></details>`;
  }

  /** Away from the page of a reviewer that leaves the list. */
  const leave = (id) => { if (location.hash.startsWith(`#/reviewers/${id}`)) Isk.go('#/reviewers'); };

  const setArchived = (id, away) => Isk.update(() => {
    const r = Isk.find('reviewers', id);
    if (r && away) r.archived = true; else if (r) delete r.archived;
  });

  Isk.actions({
    searchReviewers(el) { search = el.value; Isk.render(); },
    filterReviewers(el) { filter = filter === el.dataset.id ? null : el.dataset.id; Isk.render(); },
    editReviewer: (el) => Isk.go(`#/reviewers/${el.dataset.id}/edit`),
    archiveReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
      leave(r.id);
      setArchived(r.id, true);
      Isk.toast(`"${Isk.brief(nameOf(r))}" archived. It is at the end of the list.`, { undo: () => setArchived(r.id, false) });
    },
    restoreReviewer(el) {
      const r = Isk.find('reviewers', el.dataset.id);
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
