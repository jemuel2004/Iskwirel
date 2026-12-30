/* Signing up, logging in, a new password, and what the app says about the account in Settings and in the menu.
 *
 * The pages stand after the last step of the introduction (tour.js), in front of the squirrel's home. It looks away while
 * a password is typed. How accounts work and what they save is in js/account/.
 */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const TITLES = { signup: 'Sign up', login: 'Log in', forgot: 'New password' };
  Isk.accountTitle = (at) => TITLES[at];

  // On your own computer the pages also say what is missing. Visitors of a website cannot do anything about that.
  const atHome = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  /** Can somebody make an account here, or will they soon? */
  Isk.accountsHere = () => Isk.accountsOn() || atHome;

  /** The page in view: { at, email, busy, problem, detail, open, sent, who, ask, name }. `open`: the password can be read.
   *  `who` has given the right password and waits to be let in. The password itself is never kept. */
  let form = {};
  const set = (change) => { Object.assign(form, change); Isk.render(); };

  /* ------------------------------------------------------------------ */
  /* What can go wrong, in words                                         */
  /* ------------------------------------------------------------------ */

  const WORDS = {
    taken: () => html`There is an account with this email already. <a class="text-link" href="#/login">Log in</a> instead.`,
    email: () => 'Check the email address. It should look like name@gmail.com.',
    empty: () => 'Type your password.',
    short: () => 'The password needs at least 8 characters.',
    weak: () => 'This password is too easy to guess. Try a longer one.',
    wrong: () => 'The email or the password is not right. Check both and try again.',
    closed: () => 'This account is closed. Ask the owner of this website.',
    slow: () => 'Too many tries. Wait a few minutes, then try again.',
    offline: () => 'No connection. Check your internet and try again.',
    full: () => 'This browser has no room to keep both apart. Add them, or delete something first.',
    setup: () => (atHome ? html`Accounts are not ready yet${form.detail && html` (${form.detail})`}. See “Turn on accounts” in README.md.` : 'Accounts are not ready yet on this website. You can use everything without one.'),
    other: () => 'That did not work. Please try again in a moment.',
  };
  const trouble = () => form.problem && html`<p class="tour-trouble" role="alert">${icon('warn')}<span>${WORDS[form.problem]()}</span></p>`;

  /** People often mistype these. "ana@gmial.com" gives "ana@gmail.com". */
  const MAILS = ['gmail.com', 'yahoo.com', 'yahoo.com.ph', 'outlook.com', 'hotmail.com', 'icloud.com', 'ymail.com'];
  function steps(a, b) { // how many letters differ
    let row = [...b].map((x, i) => i + 1);
    [...a].forEach((letter, i) => { let corner = i, left = i + 1; row = row.map((up, k) => { const best = Math.min(up + 1, left + 1, corner + (letter === b[k] ? 0 : 1)); corner = up; left = best; return best; }); });
    return row[row.length - 1];
  }
  Isk.mailHint = function (email) {
    const [name, place, more] = email.trim().toLowerCase().split('@');
    if (!name || !place || more !== undefined || MAILS.includes(place)) return '';
    const best = MAILS.map((mail) => [steps(place, mail), mail]).sort((a, b) => a[0] - b[0])[0];
    return best[0] <= (place.length < 9 ? 1 : 2) || /^g?mai?l?\.co?$/.test(place) ? `${name}@${best[1]}` : '';
  };
  const isMail = (email) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email);

  /* ------------------------------------------------------------------ */
  /* The pages                                                           */
  /* ------------------------------------------------------------------ */

  const lost = () => (Isk.account() && Isk.account().lost ? Isk.account().email : '');
  const head = (at, words, text) => html`
    <div class="tour-head"><button type="button" class="tour-return" data-do="tourReturn" aria-label="Back">${icon('back')}</button><h1 tabindex="-1" id="tour-${at}">${words}</h1></div>
    ${text && html`<p class="tour-lead">${text}</p>`}`;

  const emailField = () => html`
    <div class="field"><label for="a-email">Email</label>
      <input id="a-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" value="${lost() || form.email}" data-input="accountEmail" ${lost() && 'readonly'} ${form.problem === 'email' && 'aria-invalid="true"'}>
      ${form.hint && html`<button type="button" class="tour-hint" data-do="takeHint">Did you mean <b>${form.hint}</b>?</button>`}</div>`;
  const passwordField = (kind, note) => html`
    <div class="field"><label for="a-password">Password</label>
      <div class="secret"><input id="a-password" name="password" type="${form.open ? 'text' : 'password'}" autocomplete="${kind}" autocapitalize="none" spellcheck="false" maxlength="200" ${note && 'aria-describedby="a-note"'} data-input="accountPassword">
        <button type="button" data-do="seePassword" aria-pressed="${form.open ? 'true' : 'false'}" aria-label="Show the password">${icon(form.open ? 'eyeoff' : 'eye')}</button></div>
      ${note && html`<p class="tour-note" id="a-note">${note}</p>`}</div>`;
  const submit = (words) => html`<button class="btn btn-main btn-big btn-wide" ${form.busy && 'disabled'}>${form.busy ? 'One moment…' : words}</button>`;
  const missing = () => !Isk.accountsOn() && html`<p class="tour-trouble is-calm">${icon('info')}<span>Only you see this: accounts are switched off until your keys are in js/account/keys.js. See “Turn on accounts” in README.md.</span></p>`;

  const PAGES = {
    signup: () => html`
      ${head('signup', 'Make your account')}
      ${missing()}
      <form class="tour-form" data-submit="signUp" novalidate>
        <div class="field"><label for="a-name">What should I call you? <span class="optional">optional</span></label><input id="a-name" name="name" maxlength="40" autocomplete="given-name" value="${Isk.state.sample ? '' : Isk.state.name}"></div>
        ${emailField()}
        ${passwordField('new-password', 'At least 8 characters')}
        ${trouble()}
        ${submit('Sign up')}
      </form>
      <p class="tour-other">Do you have an account? <a class="text-link" href="#/login">Log in</a></p>
      <p class="tour-note">Your classes, to-dos, reviewers and scores are saved online. The files you upload stay on this device.</p>`,

    login: () => html`
      ${lost() ? head('login', 'Log in again', 'Your password was changed. What you made on this device is still here.') : head('login', 'Welcome back!')}
      ${missing()}
      <form class="tour-form" data-submit="logIn" novalidate>
        ${emailField()}
        ${passwordField('current-password')}
        ${trouble()}
        ${submit('Log in')}
      </form>
      <p class="tour-other"><a class="text-link" href="#/forgot">Forgot your password?</a></p>
      ${lost() ? html`<p class="tour-other"><button type="button" class="text-link" data-do="askLogOut">Log out instead</button></p>` : html`<p class="tour-other">New here? <a class="text-link" href="#/signup">Sign up</a></p>`}`,

    forgot: () => (form.sent ? html`
      ${head('forgot', 'Check your email')}
      <p class="tour-lead">If <b>${form.sent}</b> has an account, a link is on its way. Open it and choose a new password. No email after a few minutes? Look in the spam folder too.</p>
      <a class="btn btn-main btn-big btn-wide" href="#/login">Back to log in</a>` : html`
      ${head('forgot', 'Forgot your password?', 'It happens. Type your email, and you get a link to choose a new one.')}
      ${missing()}
      <form class="tour-form" data-submit="forgotPassword" novalidate>
        ${emailField()}
        ${trouble()}
        ${submit('Send me the link')}
      </form>`),
  };

  /** Somebody has logged in where work without an account is already. Whose is it? */
  const whose = (at) => html`
    <h1 tabindex="-1" id="tour-${at}">Is this your work?</h1>
    <p class="tour-lead">On this device there ${Isk.whatIsHere().startsWith('1 ') && !/ and |,/.test(Isk.whatIsHere()) ? 'is' : 'are'} ${Isk.whatIsHere()}, made without an account.</p>
    ${trouble()}
    <div class="tour-doors">
      <button type="button" class="btn btn-main btn-big" data-do="openAccount" data-take="yes" ${form.busy && 'disabled'}>${form.busy ? 'One moment…' : 'Yes, add it to my account'}</button>
      <button type="button" class="btn btn-big" data-do="openAccount" ${form.busy && 'disabled'}>No, leave it out</button>
    </div>
    <p class="tour-note">Left out, it waits on this device and comes back when you log out.</p>`;

  const closed = (at) => html`
    ${head(at, 'Not open yet', 'This website has no accounts yet. You can use everything without one, and what you make is saved on this device.')}
    <button type="button" class="btn btn-main btn-big btn-wide" data-do="${Isk.state.welcomed ? 'tourLeave' : 'tourGuest'}">Use it without an account</button>`;

  Isk.accountPage = function (at) {
    if (form.at !== at) form = { at, email: form.email || '' };
    if (!Isk.accountsHere()) return closed(at);
    return form.ask ? whose(at) : PAGES[at]();
  };

  /* ------------------------------------------------------------------ */
  /* What the squirrel thinks of it                                      */
  /* ------------------------------------------------------------------ */

  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  /** It reads along while an email is typed, and covers its eyes for a password. */
  function watch(field) {
    if (!document.body.classList.contains('is-tour') || !form.at || form.busy) return;
    const { id, value } = field || {};
    if (id === 'a-password') { Isk.journey.pose(form.open ? 'peek' : 'hide'); return; }
    Isk.journey.pose('idle');
    if (id === 'a-email' || id === 'a-name') Isk.journey.look(Math.min(4, -3 + value.length / 3.5).toFixed(1), 5);
  }
  document.addEventListener('focusin', (e) => watch(e.target));
  document.addEventListener('focusout', (e) => { if (e.target.id === 'a-password') setTimeout(() => watch(document.activeElement), 60); });

  function fail(problem, detail = '') {
    const field = { email: 'a-email', taken: 'a-email', short: 'a-password', weak: 'a-password', empty: 'a-password', wrong: 'a-password' }[problem];
    set({ busy: false, problem: problem in WORDS ? problem : 'other', detail });
    if (field && document.getElementById(field)) document.getElementById(field).focus();
    Isk.journey.pose('oops', 1900);
    setTimeout(() => watch(document.activeElement), 1950);
  }

  /* ------------------------------------------------------------------ */
  /* Going in                                                            */
  /* ------------------------------------------------------------------ */

  async function check(kind, el) {
    if (form.busy) return;
    const email = el.elements.email.value.trim(), password = el.elements.password.value, name = el.elements.name ? el.elements.name.value.trim() : '';
    const wrong = !isMail(email) ? 'email' : !password ? 'empty' : kind === 'signup' && password.length < 8 ? 'short' : !Isk.accountsOn() ? 'setup' : '';
    if (wrong) { fail(wrong); return; }
    set({ busy: true, problem: '', hint: '', email, name });
    Isk.journey.pose('think');
    try {
      // When only the last part failed before, for lack of internet, the account is there already.
      const known = form.who && form.who.email === email.toLowerCase();
      form.who = kind === 'signup' && known ? form.who : await (kind === 'signup' ? Isk.signUp : Isk.logIn)(email, password);
    } catch (error) { fail(error.problem, error.detail); return; }
    if (form.at !== kind) { form.busy = false; return; } // has gone to another page meanwhile
    if (Isk.whatIsHere()) { set({ busy: false, ask: true }); Isk.journey.pose('think'); return; }
    await open(false);
  }

  async function open(take) {
    set({ busy: true, problem: '' });
    const { at, who, name } = form;
    Isk.stayHere(true);
    try { await Isk.enter(who, { take, name }); } catch (error) {
      if (!error.problem) console.error(error);
      Isk.stayHere(false);
      fail(error.problem, error.detail);
      return;
    }
    form = { ...form, busy: true, who: null };
    const { name: called } = Isk.state;
    Isk.journey.pose('cheer');
    Isk.journey.say(called ? `Come in, ${called}!` : 'Come in!', 1600);
    if (!Isk.calm()) await pause(1300);
    form = {};
    Isk.goInside(() => setTimeout(() => Isk.toast(at === 'signup' ? 'Your account is ready. What you make is now saved online too.' : 'You are logged in. Everything is here.'), 500));
  }

  /* ------------------------------------------------------------------ */
  /* In Settings and in the menu                                         */
  /* ------------------------------------------------------------------ */

  const ago = (at) => {
    const minutes = Math.round((Date.now() - at) / 60e3);
    if (!at) return '';
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${Isk.plural(minutes, 'minute')} ago`;
    const day = new Date(at), days = Isk.daysBetween(day, Isk.now());
    return days < 1 ? 'today' : days === 1 ? 'yesterday' : day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  /** Where the work is kept, in a few words. */
  function whereSaved() {
    const saved = Isk.savedOnline();
    if (!saved) return 'Saved on this device. Works offline.';
    return {
      saved: `Saved online${saved.at ? ` ${ago(saved.at)}` : ''}`, saving: 'Saving online…', waiting: 'No internet. Saved on this device for now.',
      login: 'Log in again to save online.', trouble: 'Not saved online yet. Trying again soon.',
    }[saved.state];
  }

  /** Called whenever this changes: the menu and Settings say how it stands. */
  Isk.showSaved = function () {
    const note = document.querySelector('.nav-note');
    if (note) note.textContent = whereSaved();
    if (location.hash.startsWith('#/settings')) Isk.render();
  };

  /** The lines about the account in Settings. `what` draws the icon and the words of a line. */
  Isk.accountRows = function (what) {
    const account = Isk.account();
    if (!account) return Isk.accountsHere() && html`
      <div class="set-row set-wrap set-offer" data-key="guest">${what('cloud', 'Save your work online', 'A free account keeps it the same on all your devices')}<div class="row set-doors"><a class="btn btn-small btn-main" href="#/signup">Sign up</a><a class="btn btn-small" href="#/login">Log in</a></div></div>`;
    return html`
      <div class="set-row" data-key="account">${what('cloud', account.email, whereSaved())}${account.lost ? html`<a class="btn btn-small btn-main" href="#/login">Log in</a>` : Isk.savedOnline().state === 'saved' && html`<span class="set-ok">${icon('check')}</span>`}</div>
      ${!account.lost && html`<button type="button" class="set-row" data-key="password" data-do="newPassword">${what('lock', 'Change your password', 'You get a link by email')}</button>`}
      <button type="button" class="set-row" data-key="logout" data-do="askLogOut">${what('logout', 'Log out', 'Your work stays in your account')}</button>
      ${!account.lost && html`<button type="button" class="set-row is-bad" data-key="close" data-do="askClose">${what('trash', 'Delete the account', 'And everything it has saved online')}</button>`}`;
  };

  /** On Home: the password is needed again, or what is here is worth an account by now. */
  Isk.accountNotice = function () {
    const account = Isk.account();
    if (account) return account.lost && html`<div class="notice" data-key="lost"><p>Your password was changed. Until you log in again, your work is only saved on this device.</p><a class="btn" href="#/login">Log in again</a></div>`;
    if (!Isk.accountsOn() || Isk.state.noAccount || !Isk.whatIsHere()) return null;
    return html`<div class="notice" data-key="offer"><p>Your work is only on this device. A free account keeps it safe online, and the same on your other devices.</p><div class="row"><a class="btn" href="#/signup">Sign up</a><button type="button" class="link" data-do="noAccount">No, thanks</button></div></div>`;
  };

  let leaving = null; // the sheet that is open: { copy, busy, problem }

  function logOutSheet() {
    if (!leaving) return null;
    const aside = Isk.putAside(), orCopy = aside ? '.' : ', or leave a copy here.';
    return Isk.sheetFrame('Log out?', html`<div class="sheet-text">
      <p>Your classes, to-dos, reviewers and scores stay in your account. On this device they are removed, so nobody else sees them.</p>
      ${Isk.unsaved() && html`<p class="note-warn">${icon('warn')}<span>Your last changes are not online yet, and they would be lost. ${navigator.onLine === false ? 'Connect to the internet first' : 'Wait a moment'}${orCopy}</span></p>`}
      ${Isk.state.draft && html`<p class="note-warn">${icon('warn')}<span>${Isk.notSavedYet()} and would be lost. <button type="button" class="text-link" data-do="openDraft">Check it first</button>${orCopy}</span></p>`}
      ${aside ? html`<p class="quiet">What was here before you logged in comes back.</p>` : html`<label class="tick-line"><span class="tick"><input type="checkbox" data-change="keepCopy" ${leaving.copy && 'checked'}></span>Leave a copy on this device</label>`}</div>`,
    html`<button type="button" class="btn" data-do="closeSheet" data-first>Stay logged in</button><button type="button" class="btn btn-main" data-do="logOut">Log out</button>`);
  }

  const closeSheet = () => leaving && Isk.sheetFrame('Delete the account?', html`
    <form id="close-account" data-submit="closeAccount">
      <p>This removes <b>${Isk.account().email}</b> and everything it has saved online. What is on this device stays here. This cannot be undone.</p>
      <div class="field"><label for="c-password">Your password</label><input id="c-password" name="password" type="password" autocomplete="current-password" data-first></div>
      ${leaving.problem && html`<p class="note-bad" role="alert">${WORDS[leaving.problem]()}</p>`}
    </form>`,
  html`<button type="button" class="btn" data-do="closeSheet">Keep it</button><button class="btn btn-bad" form="close-account" ${leaving.busy && 'disabled'}>${leaving.busy ? 'One moment…' : 'Delete the account'}</button>`);

  Isk.actions({
    signUp: (el) => check('signup', el),
    logIn: (el) => check('login', el),
    openAccount: (el) => open(el.dataset.take === 'yes'),
    async forgotPassword(el) {
      const email = el.elements.email.value.trim();
      if (form.busy) return;
      if (!isMail(email) || !Isk.accountsOn()) { fail(isMail(email) ? 'setup' : 'email'); return; }
      set({ busy: true, problem: '', email });
      try { await Isk.forgotPassword(email); } catch (error) { fail(error.problem, error.detail); return; }
      set({ busy: false, sent: email });
      Isk.journey.pose('wave', 2200);
    },
    accountEmail(el) {
      form.email = el.value;
      watch(el);
      const hint = Isk.mailHint(el.value);
      if (hint !== (form.hint || '') || form.problem) set({ hint, problem: '' });
    },
    accountPassword: () => { if (form.problem) set({ problem: '' }); },
    takeHint() { const { hint } = form; set({ email: hint, hint: '' }); document.getElementById('a-password').focus(); },
    seePassword() {
      const field = document.getElementById('a-password');
      set({ open: !form.open });
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
      watch(field);
    },

    askLogOut() { leaving = { copy: false }; Isk.openSheet(logOutSheet, { onClose: () => { leaving = null; } }); if (Isk.unsaved()) Isk.saveOnline().then(() => { if (leaving) Isk.refreshSheet(); }); },
    keepCopy(el) { leaving.copy = el.checked; },
    logOut() {
      const { copy } = leaving;
      Isk.closeSheet();
      Isk.logOut(copy);
      if (copy) { Isk.toast('You are logged out. The copy on this device is no longer saved online.'); return; }
      // A fresh start, so that nothing of this student is left in the memory either.
      try { sessionStorage.clear(); } catch { /* blocked, so nothing is in it */ }
      history.replaceState(Isk.historyPlace(), '', Isk.state.welcomed ? '#/home' : '#/login');
      location.reload();
    },
    async newPassword() {
      const { email } = Isk.account();
      try { await Isk.forgotPassword(email); Isk.toast(`A link is on its way to ${email}. Look in the spam folder too.`); } catch (error) { Isk.toast(String(error.problem === 'offline' ? WORDS.offline() : error.problem === 'slow' ? WORDS.slow() : WORDS.other())); }
    },
    askClose() { leaving = {}; Isk.openSheet(closeSheet, { onClose: () => { leaving = null; } }); },
    async closeAccount(el) {
      const mine = leaving, { value } = el.elements.password;
      if (!mine || mine.busy) return;
      if (!value) { mine.problem = 'empty'; Isk.refreshSheet(); return; }
      Object.assign(mine, { busy: true, problem: '' });
      Isk.refreshSheet();
      try { await Isk.closeAccount(value); } catch (error) {
        Object.assign(mine, { busy: false, problem: error.problem in WORDS ? error.problem : 'other' });
        if (leaving === mine) Isk.refreshSheet();
        return;
      }
      if (leaving === mine) Isk.closeSheet();
      Isk.toast('Your account was deleted. What is on this device stays here.');
    },
  });
})(window.Isk = window.Isk || {});
