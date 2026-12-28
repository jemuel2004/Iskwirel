/* "Paste it, done": one sheet that reads a schedule or notes from text and shows
   what it found before anything is saved. Also the Add menu. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const KINDS = {
    schedule: {
      title: 'Paste your schedule',
      hint: 'One class per line, the way it looks on your registration form.',
      example: 'Math MWF 8:00-9:30 AM Rm 204\nBiology TTh 1-2:30pm Lab 2\nPE Sat 7-9am Gym',
      read: Isk.parseSchedule,
      what: (n) => Isk.plural(n, 'class', 'classes'),
      row: (c) => html`<strong>${c.subject}</strong><small>${Isk.dayList(c.days)} · ${Isk.timeRange(c.start, c.end)}${c.room && ` · ${c.room}`}</small>`,
    },
    notes: {
      title: 'Paste or type your notes',
      hint: 'Lines like “Term - meaning” become terms. Headings with bullets become lists to memorize. Everything else goes into the summary.',
      example: 'Cell Biology\nNucleus - holds the DNA\nRibosome: builds proteins\nStages of mitosis:\n- Prophase\n- Metaphase\n- Anaphase\n- Telophase',
      read(text) { const { title, cards, notes } = Isk.parseNotes(text); return { title, found: cards, problems: [], notes }; },
      what: (n) => Isk.plural(n, 'term'),
      row: (c) => html`<strong>${c.term}</strong><small>${c.meaning}</small>`,
    },
  };

  let paste = null;

  function open(kind, intoId = null) {
    paste = { kind, intoId, text: '', title: '', titled: false, subject: '', result: { found: [], problems: [], notes: '' } };
    Isk.openSheet(render);
  }

  function render() {
    const k = KINDS[paste.kind];
    const { found, problems, notes } = paste.result;
    const names = paste.kind === 'notes' && !paste.intoId && (found.length > 0 || notes);
    return Isk.sheetFrame(k.title, html`
      <form id="paste-form" data-submit="pasteSave">
        <p class="hint">${k.hint}</p>
        <div class="field"><label class="sr" for="f-paste">${k.title}</label>
          <textarea id="f-paste" class="paste-box" data-input="pasteRead" rows="7" placeholder="${k.example}" spellcheck="false" data-first>${paste.text}</textarea></div>
        ${!paste.text && html`<button type="button" class="link" data-do="pasteExample">Try it with an example</button>`}
        <div aria-live="polite">
          ${paste.text.trim() && html`<p class="found ${!found.length && 'is-none'}">${found.length ? html`${icon('check')}Found ${k.what(found.length)}${notes && html`, and the other lines go into the summary`}` : notes ? 'No terms yet. These lines become the summary.' : 'Nothing found yet. Check the example format above.'}</p>`}
        </div>
        ${found.length > 0 && html`<ul class="found-list">${found.slice(0, 5).map((item) => html`<li>${k.row(item)}</li>`)}${found.length > 5 && html`<li class="quiet">and ${found.length - 5} more</li>`}</ul>`}
        ${problems.length > 0 && html`<details class="problems" open><summary>${Isk.plural(problems.length, 'line')} skipped</summary><ul>${problems.slice(0, 6).map((p) => html`<li>${p.line} <span>(${p.problem})</span></li>`)}</ul></details>`}
        ${names && html`
          <div class="field"><label for="f-name">Title</label><input id="f-name" data-input="pasteTitle" value="${paste.title}" maxlength="120" autocomplete="off" placeholder="e.g. Cell Biology, Chapter 3"></div>
          ${Isk.subjectPicker({ value: paste.subject, input: 'pasteSubject', pick: 'pastePick' })}`}
      </form>`, html`
        <button type="button" class="btn" data-do="closeSheet">Cancel</button>
        <button class="btn btn-main" form="paste-form" ${!found.length && !notes && 'disabled'}>${found.length ? `Add ${k.what(found.length)}` : notes ? 'Save as notes' : 'Add'}</button>`);
  }

  function reread(text) {
    paste.text = text;
    paste.result = KINDS[paste.kind].read(text);
    if (!paste.titled) paste.title = paste.result.title || '';
    Isk.refreshSheet();
  }

  Isk.actions({
    pasteSchedule: () => open('schedule'),
    pasteNotes: (el) => open('notes', el.dataset.id),
    pasteRead: (el) => reread(el.value),
    pasteExample() { reread(KINDS[paste.kind].example); },
    pasteTitle(el) { paste.title = el.value; paste.titled = true; Isk.refreshSheet(); },
    pasteSubject(el) { paste.subject = el.value; Isk.refreshSheet(); },
    pastePick(el) { paste.subject = paste.subject === el.dataset.name ? '' : el.dataset.name; Isk.refreshSheet(); },

    pasteSave() {
      const { kind, intoId, title, subject, result } = paste, { found, notes } = result;
      if (!found.length && !notes) return;
      const added = found.length ? KINDS[kind].what(found.length) : 'Notes';

      if (kind === 'schedule') {
        const ids = found.map(() => Isk.newId());
        Isk.update((s) => found.forEach((c, i) => s.classes.push({ id: ids[i], subjectId: Isk.subjectId(c.subject), days: c.days, start: c.start, end: c.end, room: c.room, teacher: '' })));
        Isk.closeSheet();
        Isk.go('#/schedule');
        Isk.toast(`${added} added.`, { undo: () => Isk.update((s) => { s.classes = s.classes.filter((c) => !ids.includes(c.id)); }) });
        return;
      }

      const newId = Isk.newId();
      Isk.update((s) => {
        let target = intoId && Isk.find('reviewers', intoId);
        if (!target) {
          target = { id: newId, title: title.trim(), subjectId: Isk.subjectId(subject), notes: '', cards: [], updatedAt: 0, studiedAt: null };
          s.reviewers.unshift(target);
        }
        // What is added to a reviewer becomes a part of its own, under its title. A leftover blank row makes way.
        const topic = intoId && Isk.usableCards(target.cards).length + target.notes.trim().length > 0 && result.title;
        target.cards = [...target.cards.filter((c) => c.term || c.meaning), ...found.map((c) => ({ id: Isk.newId(), ...(topic && { topic }), ...c, streak: 0 }))];
        if (notes) target.notes = [target.notes, topic && !notes.startsWith('# ') && `# ${topic}`, notes].filter(Boolean).join('\n');
        target.updatedAt = Date.now();
      });
      Isk.closeSheet();
      if (!intoId) Isk.go(`#/reviewers/${newId}`);
      Isk.toast(`${added} added.`);
    },

    /* ---------- The Add menu ---------- */
    add() {
      Isk.openSheet(() => Isk.sheetFrame('What would you like to add?', html`
        <div class="add-menu">
          ${Isk.uploadLine('schedule', 'Upload schedule', 'A screenshot, photo or PDF becomes your week')}
          ${Isk.uploadLine('lesson', 'Upload a lesson', 'A PDF, PowerPoint, Word file or photos become a reviewer and a quiz')}
          <button type="button" data-do="pasteNotes">${icon('paste')}<span><strong>Paste notes</strong><small>Copied or typed text becomes a reviewer and a quiz</small></span></button>
          <button type="button" data-do="addTodo" data-first>${icon('check')}<span><strong>To-do</strong><small>An assignment, quiz, exam or project with its date</small></span></button>
        </div>`));
    },
  });
})(window.Isk = window.Isk || {});
