/* The subjects, under Settings: their names, short codes and colors. They are made by adding
   classes, to-dos and reviewers, and are gone once nothing uses them. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  /** What a subject is used for: "IT413 · 2 classes · 1 reviewer". */
  function uses(s) {
    const { classes, todos } = Isk.state, of = (list) => list.filter((x) => x.subjectId === s.id).length;
    return [s.code, ...[[of(classes), 'class', 'classes'], [of(todos.filter((t) => !t.done)), 'to-do'], [of(Isk.state.reviewers), 'reviewer']].filter(([n]) => n).map(([n, one, many]) => Isk.plural(n, one, many))].filter(Boolean).join(' · ');
  }

  Isk.view('subjects', {
    title: 'Subjects',
    tab: 'settings',
    exists: () => Isk.state.subjects.length,
    render: () => html`
      <a class="crumb" href="#/settings">${icon('back')}Settings</a>
      ${Isk.pageHead({ title: 'Subjects', pose: 'idle' })}
      <div class="settings"><ul class="card set-card">${[...Isk.state.subjects].sort((a, b) => a.name.localeCompare(b.name)).map((s) => html`
        <li data-key="${s.id}"><button type="button" class="set-row" data-do="editSubject" data-id="${s.id}">
          <span class="set-color" data-c="${s.color}"></span><span class="set-text"><strong>${s.name}</strong><small>${uses(s)}</small></span><span class="set-more">${icon('next')}</span></button></li>`)}</ul>
        <p class="hint">A change here shows in your timetable, to-dos and reviewers too.</p></div>`,
  });

  let draft = null;

  const form = () => Isk.sheetFrame('Edit subject', html`
    <form id="subject-form" data-submit="saveSubject">
      <div class="field"><label for="su-name">Name</label><input id="su-name" data-input="subjectField" data-field="name" value="${draft.name}" maxlength="60" autocomplete="off" required data-first></div>
      <div class="field"><label for="su-code">Short code <span class="optional">optional</span></label><input id="su-code" data-input="subjectField" data-field="code" value="${draft.code}" maxlength="14" autocomplete="off" placeholder="e.g. IT413">
        <p class="hint">Stands in for a long name where a box of the timetable is narrow.</p></div>
      <fieldset class="field"><legend>Color</legend>
        <div class="swatches">${Isk.COLORS.map((c) => html`<button type="button" data-c="${c}" data-do="subjectColor" data-value="${c}" aria-pressed="${c === draft.color ? 'true' : 'false'}" aria-label="${c}"></button>`)}</div></fieldset>
      ${draft.error && html`<p class="note-bad" role="alert">${draft.error}</p>`}
    </form>`, html`<button type="button" class="btn" data-do="closeSheet">Cancel</button><button class="btn btn-main" form="subject-form">Save</button>`);

  Isk.actions({
    editSubject(el) {
      const { id, name, code = '', color } = Isk.subject(el.dataset.id);
      draft = { id, name, code, color, error: '' };
      Isk.openSheet(form);
    },
    subjectField(el) { draft[el.dataset.field] = el.value; },
    subjectColor(el) { draft.color = el.dataset.value; Isk.refreshSheet(); },
    saveSubject() {
      const name = draft.name.trim(), code = draft.code.trim(), twin = Isk.state.subjects.find((s) => s.id !== draft.id && s.name.toLowerCase() === name.toLowerCase());
      if (!name || twin) { draft.error = twin ? `You already have a subject called ${twin.name}.` : 'Give it a name.'; Isk.refreshSheet(); return; }
      Isk.update((s) => {
        const subject = s.subjects.find((x) => x.id === draft.id);
        Object.assign(subject, { name, color: draft.color });
        if (code) subject.code = code; else delete subject.code;
      });
      Isk.closeSheet();
    },
  });
})(window.Isk = window.Isk || {});
