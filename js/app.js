/* Starts the app: which screen to show, theme and motion, the clock, keyboard
   shortcuts, and offline support. */
(function (Isk) {
  'use strict';
  const root = document.documentElement;
  const main = document.getElementById('view');

  /* ---------- Which screen ---------- */

  function route() {
    const [page, id, part] = location.hash.replace(/^#\/?/, '').split('/'), at = Isk.tourAt(page, id);
    if (at) return ['tour', { at }];
    if (page === 'schedule') return [id === 'todo' || id === 'manage' ? id : 'schedule', {}];
    if (page === 'reviewers') return [!id ? 'reviewers' : part === 'edit' ? 'reviewerEdit' : part === 'cards' ? 'flashcards' : 'reviewer', { id }];
    if (page === 'quizzes') return ['quizzes', {}];
    if (page === 'quiz') return [id === 'score' ? 'quizScore' : 'quiz', {}];
    if (page === 'settings') return id === 'subjects' ? ['subjects', {}] : ['settings', { part: id }];
    if (page === 'check') return ['check', {}];
    return ['home', {}];
  }

  let shown = null;          // the screen on display
  let goingBack = false;     // Back and Forward return to where you were scrolled
  const scrolled = new Map();
  history.scrollRestoration = 'manual';

  // Every page of the history gets a number, counted from where the app was opened. It tells new pages from those one comes back to.
  let place = 0;
  function count() {
    if (typeof history.state === 'number') place = history.state; else history.replaceState(place += 1, '');
  }
  Isk.historyPlace = () => place;

  /** Draw the current screen. Same screen: update in place. New one: replace. */
  Isk.render = function (fresh) {
    const [name, params] = route();
    // Who is inside does not see the introduction again by going back to it, and who is not does not get past it.
    if (name === 'tour' ? !/^#\/(tour\/\d|login|signup|forgot)/.test(location.hash) : /^#\/(tour|login|signup|forgot)/.test(location.hash)) history.replaceState(place, '', name === 'tour' ? `#/tour/${params.at}` : '#/home');
    const view = Isk.views[name];
    const key = `${name}/${params.id || ''}`;
    const before = shown;
    const entered = fresh === true || !before || before.key !== key;

    // Leaving comes first, because it can remove what we are heading to:
    // Back from a reviewer that was emptied leads to nothing.
    if (entered && shown && !shown.gone) {
      shown.gone = true;
      scrolled.set(shown.key, scrollY);
      if (shown.view.left) shown.view.left(shown.params);
    }
    if (view.exists && !view.exists(params)) { Isk.go(`#/${view.tab}`, true); return; }

    if (!entered) {
      shown.gone = false;
      const at = document.activeElement, alike = () => [...main.querySelectorAll(`[data-do="${at.dataset.do}"]`)], nth = main.contains(at) && at.dataset.do ? alike().indexOf(at) : -1;
      Isk.paint(main, view.render(params));
      // A pressed button can go away with its line. The same one of the next line takes its place, so that the keyboard goes on from there.
      if (nth >= 0 && !main.contains(at)) { const all = alike(), next = all[Math.min(nth, all.length - 1)]; if (next) next.focus({ preventScroll: true }); }
    } else {
      shown = { key, view, params };
      if (view.entered) view.entered(params);
      main.innerHTML = String(view.render(params));
      main.classList.remove('is-entering');
      if (before) { void main.offsetWidth; main.classList.add('is-entering'); }
      document.body.classList.toggle('is-focus', Boolean(view.focus));
      document.body.classList.toggle('is-tour', name === 'tour');
      document.body.dataset.view = name;
      document.querySelectorAll('[data-tab]').forEach((a) => {
        if (a.dataset.tab === view.tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }
    document.title = `${typeof view.title === 'function' ? view.title(params) : view.title} · Iskwirrel`;
    if (view.mounted) view.mounted(params, main, entered);

    if (entered) {
      scrollTo(0, goingBack ? scrolled.get(key) || 0 : 0);
      goingBack = false;
      const heading = main.querySelector('h1');
      if (heading && before && !main.contains(document.activeElement)) heading.focus({ preventScroll: true });
    }
  };

  Isk.go = function (hash, replace) {
    if (replace) { history.replaceState(place, '', hash); Isk.render(); } else if (location.hash === hash) Isk.render(); else location.hash = hash;
  };
  addEventListener('popstate', (e) => { goingBack = typeof e.state === 'number'; });
  addEventListener('hashchange', () => { count(); if (document.getElementById('sheet').open) Isk.closeSheet(); Isk.render(); });

  /* ---------- Theme and motion ---------- */

  const prefersDark = matchMedia('(prefers-color-scheme: dark)'), prefersCalm = matchMedia('(prefers-reduced-motion: reduce)');
  Isk.applySettings = function () {
    const { theme, motion } = Isk.state.settings;
    const dark = theme === 'dark' || (theme === 'auto' && prefersDark.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.classList.toggle('calm', motion === 'off' || prefersCalm.matches);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#10211b' : '#f3f8f4';
  };
  prefersDark.addEventListener('change', Isk.applySettings);
  prefersCalm.addEventListener('change', Isk.applySettings);

  /* ---------- The clock: keeps "now" and "next" right ---------- */

  let minute = '';
  const tick = () => {
    const now = Isk.now(), current = `${Isk.ymd(now)} ${now.getHours()}:${now.getMinutes()}`;
    if (current === minute) return;
    const first = !minute;
    minute = current;
    if (!first && shown && shown.view.live && !document.hidden) Isk.render();
  };
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  /* ---------- Keyboard ---------- */

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.getElementById('sheet').open) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.nodeName)) return;
    if (shown.view.keys) shown.view.keys(e);
    else if (e.key.toLowerCase() === 'n' && Isk.state.welcomed) { e.preventDefault(); Isk.run('add'); }
  });
  Isk.actions({ skip: () => main.focus() });

  /* ---------- Start ---------- */

  Isk.load();
  Isk.startSync();
  place = typeof history.state === 'number' ? history.state : -1;
  count();
  Isk.dropUnusedSubjects();
  Isk.applySettings();
  Isk.initSheet();
  tick();
  Isk.render();
  Isk.showSaved();
  if (Isk.state.reviewers.length || Isk.state.draft) Isk.readLife();
  if (Isk.noStorage) Isk.toast('This browser is blocking storage, so nothing you add will be kept.');

  // Offline and installable whenever it is served; opened from a file it is offline anyway.
  if (location.protocol.startsWith('http')) {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = 'manifest.webmanifest';
    document.head.append(link);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})(window.Isk = window.Isk || {});
