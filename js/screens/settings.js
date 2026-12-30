/* Settings: one line for each thing, in five groups. What needs more room opens on a page or
   sheet of its own. Subjects are in subject-list.js. */
(function (Isk) {
  'use strict';
  const { html, icon, raw } = Isk;

  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
  // Messenger, Instagram and others open links in a small browser of their own. It cannot install apps, and it keeps its own data.
  const insideApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|BytedanceWebview|; wv\)/i.test(navigator.userAgent);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let installEvent = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; Isk.render(); });
  addEventListener('appinstalled', () => { installEvent = null; Isk.render(); Isk.toast('Iskwirrel is installed. Open it like any other app.'); });

  // Can uploads be read without internet? null until that is known, then true, false, or how far the download is (0 to 1).
  let ready = null;
  const setReady = (value) => { if (value === ready) return; ready = value; if (location.hash.startsWith('#/settings')) Isk.render(); };
  // The app also fetches the tools by itself, a little after the start.
  addEventListener('toolskept', () => { if (typeof ready !== 'number') Isk.toolsKept().then(setReady); });

  /* ------------------------------------------------------------------ */
  /* Pieces: a group, and what stands in its lines                       */
  /* ------------------------------------------------------------------ */

  const group = (id, title, about, lines, note) => html`
    <section class="set-group" data-key="${id}" id="set-${id}" aria-labelledby="set-${id}-name">
      <header><h2 id="set-${id}-name">${title}</h2><p>${about}</p></header>
      <div><div class="card set-card">${lines}</div>${note && html`<p class="hint">${note}</p>`}</div>
    </section>`;
  const what = (name, title, text) => html`<span class="set-icon">${icon(name)}</span><span class="set-text"><strong>${title}</strong>${text && html`<small>${text}</small>`}</span>`;
  const more = html`<span class="set-more">${icon('next')}</span>`;
  /** An installed app and another browser start empty. How one's work gets there. */
  const bring = () => (Isk.account() ? 'Log in there, and your work is back.' : Isk.accountsOn() ? 'Sign up here first and log in there, and your work comes along. Or back up here, and restore the file there.' : 'Back up here first, and restore the file there.');

  /* ------------------------------------------------------------------ */
  /* How the week can look, drawn with your own classes                  */
  /* ------------------------------------------------------------------ */

  function weekArt(joined) {
    const { classes, subjects } = Isk.state.classes.length ? Isk.state : Isk.sampleData(''), { from, to } = Isk.weekSpan(classes);
    const color = (c) => (subjects.find((s) => s.id === c.subjectId) || { color: 'slate' }).color, y = (time) => 21 + (Isk.mins(time) / 60 - from) / (to - from) * 71;
    const columns = joined ? Isk.weekColumns(classes).map(({ days, boxes }) => ({ name: Isk.dayCode(days), spots: Isk.lanes(boxes.map((b) => b.cls)) }))
      : Isk.WEEK.filter((d, i) => i < 5 || Isk.classesOn(classes, d).length).map((d) => ({ name: ['SU', 'M', 'T', 'W', 'TH', 'F', 'S'][d], spots: Isk.lanes(Isk.classesOn(classes, d)) }));
    const wide = 148 / columns.length, small = joined && columns.some((c) => c.name.length * 6 > wide) ? 6.5 : 8.5;
    return raw(`<svg class="choice-art" viewBox="0 0 148 96" aria-hidden="true"><rect class="art-sheet" width="148" height="96" rx="9"/><path class="art-top" d="M0 17V9a9 9 0 0 1 9-9h130a9 9 0 0 1 9 9v8z"/>
      ${columns.map(({ name, spots }, i) => `${i ? `<path class="art-line" d="M${(i * wide).toFixed(1)} 17v79"/>` : ''}<text x="${((i + 0.5) * wide).toFixed(1)}" y="11.800" font-size="${small}">${name}</text>${spots.map(({ cls, lane, lanes }) => {
        const w = (wide - 3) / lanes;
        return `<rect data-c="${color(cls)}" fill="var(--c)" x="${(i * wide + 1.5 + lane * w).toFixed(1)}" y="${y(cls.start).toFixed(1)}" width="${Math.max(2, w - 0.6).toFixed(1)}" height="${Math.max(3, y(cls.end) - y(cls.start) - 1).toFixed(1)}" rx="2"/>`;
      }).join('')}`).join('')}</svg>`);
  }

  const choice = (value, title, text) => html`
    <label class="choice"><input type="radio" class="sr" name="days" value="${value}" data-change="setDays" ${Isk.state.settings.days === value && 'checked'}>
      <span class="choice-frame"></span>${weekArt(value === 'joined')}
      <span class="choice-text"><strong>${title}</strong><small>${text}</small></span></label>`;

  /* ------------------------------------------------------------------ */
  /* The page                                                            */
  /* ------------------------------------------------------------------ */

  const first = (name) => [...name.trim()][0] || '';

  function offline() {
    if (ready === null) return false;
    const title = 'Read files offline';
    if (ready === true) return html`<div class="set-row" data-key="tools">${what('offline', title, 'Ready on this device')}<span class="set-ok">${icon('check')}</span></div>`;
    if (ready === false) return html`<div class="set-row" data-key="tools">${what('offline', title, 'One download, about 9 MB')}<button type="button" class="btn btn-small" data-do="getTools">Get it</button></div>`;
    return html`<div class="set-row" data-key="tools">${what('offline', title, html`<span class="bar is-busy" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ready * 100)}"><span style="width:${Math.max(3, Math.round(ready * 100))}%"></span></span>`)}</div>`;
  }

  Isk.view('settings', {
    title: 'Settings',
    tab: 'settings',
    entered() { if (typeof ready !== 'number') Isk.toolsKept().then(setReady); },
    render() {
      const { name, settings, subjects } = Isk.state, still = lessMotion.matches, moving = !still && settings.motion !== 'off', account = Isk.account();
      return html`
        ${Isk.pageHead({ title: 'Settings', pose: 'idle' })}
        <div class="settings">
          ${group('you', 'Profile', Isk.accountsHere() ? 'Your name and your account.' : 'How Iskwirrel greets you.', html`
            <div class="set-row"><span class="avatar" aria-hidden="true">${first(name) || icon('person')}</span>
              <div class="field"><label for="s-name">Your name</label><input id="s-name" data-input="setName" value="${name}" maxlength="40" autocomplete="given-name" placeholder="For your greeting and quiz papers"></div></div>
            ${Isk.accountRows(what)}`)}

          ${group('look', 'Appearance', 'Colors and movement.', html`
            <div class="set-row set-wrap">${what('theme', 'Theme')}${Isk.segmented('Theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], settings.theme, 'setTheme')}</div>
            <button type="button" class="set-row" role="switch" aria-checked="${moving ? 'true' : 'false'}" data-do="setMotion" ${still && 'disabled'}>${what('motion', 'Animations', still ? 'Your device asks for less motion' : 'Lets the squirrel move')}<span class="switch"></span></button>`)}

          ${group('schedule', 'Schedule', 'How your week is shown, and the subjects in it.', html`
            <fieldset class="set-row set-days"><legend>${what('calendar', 'Days in the timetable', 'On the screen and in print')}</legend>
              <div class="choices">${choice('separate', 'Separate days', 'One column for each day')}${choice('joined', 'Joined days', 'Shared columns, such as MTH')}</div></fieldset>
            ${subjects.length > 0 && html`<a class="set-row" href="#/settings/subjects">${what('palette', 'Subjects', 'Names, codes, colors')}
              <span class="set-dots" aria-hidden="true">${subjects.slice(0, 5).map((s) => html`<i data-c="${s.color}"></i>`)}</span>${more}</a>`}`)}

          ${group('data', 'Your data', account ? 'Saved online and on this device.' : 'Everything stays on this device.', html`
            <button type="button" class="set-row" data-do="backup">${what('download', 'Back up', 'Save everything in one file')}</button>
            <label class="set-row">${what('upload', 'Restore a backup', 'Open a file you saved before')}<input type="file" class="sr" accept=".json,application/json" data-change="restore"></label>
            ${offline()}
            <button type="button" class="set-row is-bad" data-do="askErase">${what('trash', 'Delete everything', 'Classes, to-dos, reviewers and scores')}</button>`,
            account ? 'The files you upload never leave this device. Only what was made from them is saved in your account.' : 'Nothing is sent anywhere, not even the files you upload. Clearing your browser data clears Iskwirrel too, so back up before you do that.')}

          ${group('app', 'App', 'Iskwirrel on this device.', html`
            ${!installed() && (installEvent ? html`<div class="set-row" data-key="install">${what('phone', 'Install Iskwirrel', 'Opens in its own window and works offline')}<button type="button" class="btn btn-small btn-main" data-do="install">Install</button></div>`
              : html`<button type="button" class="set-row" data-key="install" data-do="howToInstall">${what('phone', 'Install Iskwirrel', 'See how it works on this device')}${more}</button>`)}
            <button type="button" class="set-row only-keys" data-do="showKeys">${what('keys', 'Keyboard shortcuts', 'For flashcards, quizzes and adding')}${more}</button>
            <button type="button" class="set-row" data-do="tourAgain">${what('play', 'Show the introduction', 'What Iskwirrel can do, once more')}${more}</button>
            <div class="set-row">${what('info', 'Version', `Iskwirrel ${Isk.VERSION}`)}</div>`)}
        </div>`;
    },
    mounted({ part }, main, entered) {
      // "Timetable settings" leads straight to them. The page starts at its top first.
      const group = entered && part && main.querySelector(`#set-${part}`);
      if (group) requestAnimationFrame(() => group.scrollIntoView({ block: 'start' }));
    },
  });

  /** Browsers differ in how a website is installed. */
  function installSteps() {
    if (insideApp) return html`<p>You opened Iskwirrel inside another app, such as Messenger, and it cannot install apps.</p>
      <ol class="how-to"><li>Copy the link of this page.</li><li>Open Chrome or Safari and paste it there.</li><li>Choose Install or Add to Home screen in its menu.</li></ol>
      <p class="hint">It starts empty there, because every browser keeps its own data. ${bring()}</p>`;
    if (isApple) return html`<ol class="how-to"><li>Open this page in Safari.</li><li>Tap Share, then Add to Home Screen.</li><li>Open Iskwirrel from your Home Screen.</li></ol>
      <p class="hint">It is worth doing: Safari may clear the data of websites that you have not opened for about a week, but not of apps on your Home Screen. The app starts empty. ${bring()}</p>`;
    if (location.protocol === 'file:') return html`<p>You opened Iskwirrel straight from a file. That works offline already.</p><p>To install it as an app, open <b>start.bat</b> in its folder, or put it on a website first.</p>`;
    return html`<ol class="how-to"><li>Open the menu of your browser.</li><li>Choose Install or Add to Home screen.</li><li>Open Iskwirrel like any other app.</li></ol>`;
  }

  let backup = null; // read, and waiting for a yes

  /** What is in a backup, before it takes the place of what is here. */
  function backupSheet(data) {
    const all = [['calendar', 'classes', 'class', 'classes'], ['check', 'todos', 'to-do'], ['book', 'reviewers', 'reviewer'], ['quiz', 'quizzes', 'quiz of your own', 'quizzes of your own'], ['archive', 'archive', 'archived schedule']];
    const lines = all.filter(([, key]) => data[key].length), here = all.some(([, key]) => Isk.state[key].length) && !Isk.state.sample;
    return Isk.sheetFrame('Restore this backup?', html`
      <div class="sheet-text">
        ${lines.length > 0 ? html`<ul class="backup-list">${lines.map(([picture, key, one, many]) => html`<li><span class="set-icon">${icon(picture)}</span>${Isk.plural(data[key].length, one, many)}</li>`)}</ul>` : html`<p>There is nothing in this backup.</p>`}
        ${here && html`<p class="note-warn">${icon('warn')}It takes the place of everything you have ${Isk.account() ? 'in your account' : 'on this device'} now.</p>`}
      </div>`, html`
        <button type="button" class="btn" data-do="closeSheet">Cancel</button>
        <button type="button" class="btn btn-main" data-do="restoreNow" data-first>${icon('restore')}Restore</button>`);
  }

  const KEYS = [[['N'], 'Add something new'], [['A', 'B', 'C', 'D'], 'Pick an answer in a quiz'], [['T', 'F'], 'True or false'], [['Enter'], 'Next question'], [['Space'], 'Flip a flashcard'], [['←', '→'], 'Still learning, or got it']];

  Isk.actions({
    setName(el) {
      Isk.updateQuietly((s) => { s.name = el.value.trim(); });
      document.querySelector('.avatar').innerHTML = String(html`${first(el.value) || icon('person')}`);
    },
    setTheme: (el) => { Isk.update((s) => { s.settings.theme = el.dataset.value; }); Isk.applySettings(); },
    setMotion: () => { Isk.updateQuietly((s) => { s.settings.motion = s.settings.motion === 'off' ? 'auto' : 'off'; }); Isk.applySettings(); Isk.render(); },
    setDays: (el) => Isk.update((s) => { s.settings.days = el.value; }),
    async getTools() {
      setReady(0);
      try {
        await Isk.keepTools((news) => setReady(Math.min(0.99, news.part)));
        ready = 0; // so the answer below is always shown
        setReady(await Isk.toolsKept());
      } catch { setReady(false); Isk.toast('That did not work. Check your internet connection and try again.'); }
    },
    backup: () => { Isk.backup(); Isk.toast('Backup saved to your downloads.'); },
    async restore(el) {
      const [file] = el.files;
      el.value = '';
      if (!file) return;
      backup = await Isk.readBackup(file);
      if (backup) Isk.openSheet(() => backupSheet(backup)); else Isk.toast('That file is not an Iskwirrel backup, so nothing was changed.');
    },
    restoreNow() { Isk.closeSheet(); Isk.restore(backup); },
    howToInstall: () => Isk.openSheet(() => Isk.sheetFrame('Install Iskwirrel', html`<div class="install">${installSteps()}</div>`, insideApp && html`<button type="button" class="btn btn-main" data-do="copyLink" data-first>${icon('paste')}Copy the link</button>`)),
    copyLink: async () => Isk.toast(await Isk.copy(location.href.split('#')[0]) ? 'Link copied. Paste it in Chrome or Safari.' : 'This browser would not let me copy the link.'),
    showKeys: () => Isk.openSheet(() => Isk.sheetFrame('Keyboard shortcuts', html`<dl class="keys">${KEYS.map(([keys, does]) => html`<div><dt>${keys.map((k) => html`<kbd>${k}</kbd> `)}</dt><dd>${does}</dd></div>`)}</dl>`)),
    askErase: () => Isk.openSheet(() => Isk.sheetFrame('Delete everything?', html`<p>This removes your classes, to-dos, reviewers, quizzes, scores and everything in the archive from ${Isk.account() ? 'your account, so from all your devices' : 'this device'}. If you might want them later, back up to a file first.</p>`,
      html`<button type="button" class="btn" data-do="closeSheet" data-first>Keep my data</button><button type="button" class="btn btn-bad" data-do="erase">Delete everything</button>`)),
    erase() {
      Isk.closeSheet();
      Isk.replaceAll(Isk.freshStart(), 'Everything was deleted.');
      Isk.go('#/home');
    },
    async install() {
      if (!installEvent) return;
      installEvent.prompt();
      await installEvent.userChoice;
      installEvent = null;
      Isk.render();
    },
  });
})(window.Isk = window.Isk || {});
