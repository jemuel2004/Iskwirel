/* Looking after the schedule: one class up close, and the page where classes
   are archived, brought back or deleted. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const count = (n) => Isk.plural(n, 'class', 'classes');
  const facts = (c) => html`<small><span>${Isk.dayList(c.days)} · <span class="nowrap">${Isk.shortRange(c.start, c.end)}</span>${c.room && ` · ${c.room}`}</span></small>`;
  const date = (at) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  /* ------------------------------------------------------------------ */
  /* One class: everything about it, and what can be done with it        */
  /* ------------------------------------------------------------------ */

  function classCard(id) {
    const c = Isk.find('classes', id);
    if (!c) return '';
    const { code, color } = Isk.subject(c.subjectId);
    return Isk.sheetFrame(Isk.className(c), html`
      <div class="class-card" data-c="${color}">
        <p class="class-time">${Isk.timeRange(c.start, c.end)}</p>
        <p>${Isk.daysInWords(c.days)}, ${Isk.duration(Isk.mins(c.end) - Isk.mins(c.start))}</p>
        ${(c.room || c.teacher || code) && html`<ul class="class-facts">
          ${c.room && html`<li>${icon('pin')}<span><span class="sr">Room: </span>${c.room}</span></li>`}
          ${c.teacher && html`<li>${icon('person')}<span><span class="sr">Teacher: </span>${c.teacher}</span></li>`}
          ${code && html`<li>${icon('book')}<span><span class="sr">Subject code: </span>${code}</span></li>`}</ul>`}
      </div>
      ${c.check && html`<div class="note-warn note-ask"><p>This one was hard to read in your picture. Is it right?</p><button type="button" class="btn btn-small" data-do="classRight" data-id="${id}">${icon('check')}Yes</button></div>`}
      <div class="acts">
        <button type="button" data-do="editClass" data-id="${id}">${icon('edit')}Edit</button>
        <button type="button" data-do="archiveClass" data-id="${id}">${icon('archive')}Archive</button>
        <button type="button" class="is-bad" data-do="removeClass" data-id="${id}">${icon('trash')}Delete</button>
      </div>`);
  }

  const closed = () => { if (document.getElementById('sheet').open) Isk.closeSheet(); };

  Isk.actions({
    showClass(el) { const { id } = el.dataset; if (Isk.find('classes', id)) Isk.openSheet(() => classCard(id)); },
    classRight(el) { Isk.update(() => { delete Isk.find('classes', el.dataset.id).check; }); Isk.refreshSheet(); },
    archiveClass(el) {
      const c = Isk.find('classes', el.dataset.id), name = Isk.className(c), undo = Isk.wayBack('classes', 'archive');
      closed();
      Isk.update((s) => Isk.putAway(s, [c], name));
      Isk.toast(`${Isk.brief(name)} archived.${location.hash.endsWith('/manage') ? '' : ' You can bring it back under Manage.'}`, { undo });
    },
    removeClass(el) {
      const name = Isk.className(Isk.find('classes', el.dataset.id));
      closed();
      Isk.remove('classes', el.dataset.id, `${Isk.brief(name)} deleted.`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* The page: all classes, a new term, and the archive                  */
  /* ------------------------------------------------------------------ */

  /** The subjects of an archived schedule, as many as fit in a line. */
  function subjectsOf(classes) {
    const names = [...new Set(classes.map((c) => c.subject || 'Class'))];
    return names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
  }

  Isk.view('manage', {
    title: 'Manage schedule',
    tab: 'schedule',
    render() {
      const { classes, archive } = Isk.state;
      return html`
        <a class="crumb" href="#/schedule">${icon('back')}Schedule</a>
        <h1 tabindex="-1" class="page-title">Manage schedule</h1>
        <div class="columns manage">
          <section class="card" data-key="now">
            <div class="section-head"><h2>My schedule</h2>${classes.length > 0 && html`<span class="quiet">${count(classes.length)}</span>`}</div>
            ${classes.length > 0 ? html`
              <div class="row both"><button type="button" class="btn" data-do="archiveAll">${icon('archive')}Archive all</button><button type="button" class="btn btn-bad" data-do="deleteAll">${icon('trash')}Delete all</button></div>
              <ul class="lines">${Isk.inWeekOrder(classes).map((c) => {
                const name = Isk.className(c);
                return html`<li data-key="${c.id}"><div class="line"><span class="dot" data-c="${Isk.subject(c.subjectId).color}"></span>
                  <button type="button" class="line-main" data-do="showClass" data-id="${c.id}"><strong>${name}${c.check && html`<span class="check-mark" title="Hard to read in the picture">?</span>`}</strong>${facts(c)}</button>
                  <span class="line-acts"><button type="button" class="icon-btn" data-do="archiveClass" data-id="${c.id}" aria-label="Archive ${name}" title="Archive">${icon('archive')}</button><button type="button" class="icon-btn" data-do="removeClass" data-id="${c.id}" aria-label="Delete ${name}" title="Delete">${icon('trash')}</button></span></div></li>`;
              })}</ul>` : html`<p class="quiet">There are no classes on it right now.</p>`}
            <button type="button" class="link" data-do="addClass">${icon('plus')}Add a class</button>
          </section>
          <div class="manage-side">
            <section class="card" data-key="new">
              <h2>${classes.length > 0 ? 'New term, or more classes?' : 'Upload your schedule'}</h2>
              <p>${classes.length > 0 ? 'Upload the picture. I will ask if the classes you have now should stay or go to the archive.' : 'A screenshot, a photo or a PDF is enough. I build your week from it.'}</p>
              ${Isk.uploadButton('schedule', 'Upload schedule')}
            </section>
            <section class="card" data-key="archive">
              <div class="section-head"><h2>Archived</h2></div>
              ${archive.length > 0 ? html`<ul class="lines">${archive.map((a) => html`<li data-key="${a.id}"><div class="line">
                  <button type="button" class="line-main" data-do="openArchived" data-id="${a.id}"><strong>${a.name || 'Schedule'}</strong>${a.classes.length > 1 ? html`<small>${count(a.classes.length)}: ${subjectsOf(a.classes)}</small>` : facts(a.classes[0])}</button>
                  <span class="line-acts"><button type="button" class="btn btn-small" data-do="restoreArchived" data-id="${a.id}">Restore</button><button type="button" class="icon-btn" data-do="deleteArchived" data-id="${a.id}" aria-label="Delete ${a.name || 'this schedule'}" title="Delete">${icon('trash')}</button></span></div></li>`)}</ul>`
                : html`<p class="quiet">Nothing here yet. Archiving puts classes away without losing them, for example when a term ends.</p>`}
            </section>
          </div>
        </div>`;
    },
  });

  /** What is in an archived schedule. Its name can be changed here. */
  function archivedSheet(id) {
    const a = Isk.find('archive', id);
    if (!a) return '';
    return Isk.sheetFrame(a.classes.length > 1 ? 'Archived schedule' : 'Archived class', html`
      <div class="stack">
        ${a.classes.length > 1 && html`<div class="field"><label for="a-name">Name</label><input id="a-name" data-input="renameArchived" data-id="${id}" value="${a.name}" maxlength="60" autocomplete="off" placeholder="e.g. 1st semester"></div>`}
        <ul class="found-list">${Isk.inWeekOrder(a.classes).map((c) => html`<li><strong>${c.subject || 'Class'}</strong>${facts(c)}</li>`)}</ul>
        <p class="hint">Archived on ${date(a.at)}.</p>
      </div>`, html`
        <button type="button" class="btn btn-bad" data-do="deleteArchived" data-id="${id}">${icon('trash')}Delete</button>
        <button type="button" class="btn btn-main" data-do="restoreArchived" data-id="${id}">${icon('restore')}Restore</button>`);
  }

  /** The schedule in use makes room, or both are kept together. */
  function askBoth(id) {
    const n = Isk.state.classes.length;
    return Isk.sheetFrame('Bring this schedule back?', html`
      <div class="reading">${Isk.mascot('hold', 'reading-sq')}
        <p>You have ${count(n)} on your schedule now. What should happen to ${n === 1 ? 'it' : 'them'}?</p>
      </div>`, html`
        <button type="button" class="btn" data-do="restoreBeside" data-id="${id}">Keep ${n === 1 ? 'it' : 'them'} too</button>
        <button type="button" class="btn btn-main" data-do="restoreInstead" data-id="${id}" data-first>Archive ${n === 1 ? 'it' : 'them'}</button>`);
  }

  Isk.archiveName = () => `Schedule until ${date(Isk.now())}`;

  function restore(id, instead) {
    const { classes, name } = Isk.find('archive', id), whole = classes.length > 1, undo = Isk.wayBack('classes', 'archive');
    closed();
    Isk.update((s) => {
      if (instead) Isk.putAway(s, s.classes, Isk.archiveName());
      Isk.takeBack(s, id);
    });
    if (whole) { Isk.showThisWeek(); Isk.go('#/schedule'); }
    Isk.toast(whole ? `${count(classes.length)} back on your schedule.` : `${Isk.brief(name || 'Class')} is back on your schedule.`, { undo });
  }

  Isk.actions({
    archiveAll() {
      const { classes } = Isk.state, undo = Isk.wayBack('classes', 'archive');
      Isk.update((s) => Isk.putAway(s, classes, Isk.archiveName()));
      Isk.toast('Schedule archived.', { undo });
    },
    deleteAll() {
      const n = Isk.state.classes.length, undo = Isk.wayBack('classes');
      Isk.update((s) => { s.classes = []; });
      Isk.toast(`${count(n)} deleted.`, { undo });
    },
    openArchived(el) { const { id } = el.dataset; Isk.openSheet(() => archivedSheet(id)); },
    renameArchived: (el) => Isk.updateQuietly(() => { Isk.find('archive', el.dataset.id).name = el.value.trim(); }),
    restoreArchived(el) {
      const { id } = el.dataset;
      if (Isk.find('archive', id).classes.length > 1 && Isk.state.classes.length) Isk.openSheet(() => askBoth(id)); else restore(id, false);
    },
    restoreBeside: (el) => restore(el.dataset.id, false),
    restoreInstead: (el) => restore(el.dataset.id, true),
    deleteArchived(el) {
      const { name } = Isk.find('archive', el.dataset.id);
      closed();
      Isk.remove('archive', el.dataset.id, `Deleted "${Isk.brief(name || 'Schedule')}".`);
    },
  });
})(window.Isk = window.Isk || {});
