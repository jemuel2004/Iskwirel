/* Iskwirrel fills in a timetable: a small one in the introduction (js/journey.js),
   and your own one after an upload. Both are only pictures: nothing has to be done in
   them, a tap or a key skips the second one, and with less motion neither of them moves. */
(function (Isk) {
  'use strict';
  const { html, raw } = Isk;

  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  /** The way of a thrown card, as keyframes: up in an arc while it turns and grows, then a small bounce where it lands.
   *  It starts (x, y) away from its place. */
  function flight(x, y) {
    const lift = 26 + Math.hypot(x, y) * 0.16, steps = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, left = 1 - t;
      steps.push({ offset: t * 0.8, transform: `translate(${(x * left).toFixed(1)}px, ${(y * left - 4 * lift * t * left).toFixed(1)}px) rotate(${(-170 * left * left).toFixed(1)}deg) scale(${(1 - 0.7 * left).toFixed(3)})` });
    }
    return [...steps, { offset: 0.9, transform: 'scale(1.06, .92)' }, { offset: 1, transform: 'none' }];
  }

  /** Throws every group of cards to where it belongs, one throw every `gap` milliseconds. `unit` is the size of one of their pixels on the screen. */
  async function throwAll(sq, groups, { gap, wait, unit, going }) {
    for (const cards of groups) {
      if (!going()) return;
      sq.querySelector('.sq-card').dataset.c = cards[0].dataset.c;
      const spots = cards.map((card) => card.getBoundingClientRect()), paw = Isk.pawOf(sq), free = Isk.toss(sq, gap);
      const far = Math.hypot(spots[0].left - paw.x, spots[0].top - paw.y) || 1;
      sq.style.setProperty('--look-x', `${((spots[0].left - paw.x) / far * 4).toFixed(1)}px`);
      sq.style.setProperty('--look-y', `${((spots[0].top - paw.y) / far * 5).toFixed(1)}px`);
      await wait(free);
      if (!going()) return;
      cards.forEach((card, i) => {
        const { left, top, width, height } = spots[i];
        card.classList.add('is-in');
        card.animate(flight((paw.x - left - width / 2) / unit, (paw.y - top - height / 2) / unit), { duration: 620 });
      });
      await wait(gap - free);
    }
  }

  /* ------------------------------------------------------------------ */
  /* In the introduction: a small timetable that fills itself            */
  /* ------------------------------------------------------------------ */

  // Name, time, column, first and last hour, color
  const SAMPLE = [['Math', '7–8:30', 0, 0, 1.5, 'leaf'], ['English', '9–10', 0, 2, 3.1, 'plum'], ['Biology', '8–9:30', 1, 0.9, 2.4, 'sky'], ['Filipino', '10–11', 1, 2.9, 4, 'clay'], ['PE', '7:30–10', 2, 0.4, 2.7, 'berry']];
  const X = (column) => 7 + column * 62.5, Y = (hour) => 39 + hour * 33;

  Isk.board = raw(`
    <svg class="board" viewBox="0 0 200 204" aria-hidden="true" data-keep>
      <path class="board-legs" d="M36 176V204M164 176V204"/>
      <rect class="board-sheet" x="4" y="4" width="192" height="176" rx="12"/>
      <path class="board-top" d="M4 34V16A12 12 0 0 1 16 4H184A12 12 0 0 1 196 16V34Z"/>
      <path class="board-lines" d="M67 34V180M129.500 34V180M4 72H196M4 105H196M4 138H196M4 171H196"/>
      ${['MTH', 'TF', 'WED'].map((days, i) => `<text class="board-day" x="${X(i) + 29}" y="24">${days}</text>`).join('')}
      ${SAMPLE.map(([name, time, column, from, to, color]) => `<g class="board-card" data-c="${color}"><rect x="${X(column)}" y="${Y(from)}" width="58" height="${(to - from) * 33 - 3}" rx="5"/><path d="M${X(column) + 1.5} ${Y(from) + 4}v${(to - from) * 33 - 11}"/><text x="${X(column) + 7}" y="${Y(from) + 14}">${name}</text><text class="board-time" x="${X(column) + 7}" y="${Y(from) + 26}">${time}</text></g>`).join('')}
    </svg>`);

  let showing = false;

  /** `spot` holds a runner with the squirrel, and a board. */
  Isk.fillBoard = async function (spot) {
    const runner = spot.querySelector('.runner'), sq = runner.querySelector('.sq'), board = spot.querySelector('.board'), cards = [...board.querySelectorAll('.board-card')];
    // Whoever is already on the way into the app needs no show.
    const going = () => spot.isConnected && sq.dataset.pose !== 'run';
    const again = board.classList.contains('is-up');
    if (showing || !going()) return;
    board.classList.add('is-up');
    if (Isk.calm()) { cards.forEach((card) => card.classList.add('is-in')); return; }
    showing = true;
    if (again) {
      cards.forEach((card, i) => { card.animate([{ transform: 'none' }, { transform: `translateY(70px) rotate(${i % 2 ? 24 : -20}deg)`, opacity: 0 }], { duration: 340, easing: 'ease-in' }).onfinish = () => card.classList.remove('is-in'); });
    } else board.animate([{ transform: 'translateY(24%) scale(.5)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    Isk.setPose(sq, 'throw');
    Isk.say(runner, 'Give me your schedule…', 3000);
    await pause(1000);
    await throwAll(sq, cards.map((card) => [card]), { gap: 380, wait: pause, unit: board.getBoundingClientRect().width / 200, going });
    await pause(250);
    showing = false;
    if (!going()) return;
    Isk.setPose(sq, 'cheer', 1300);
    Isk.say(runner, '…and I put every class in place!', 4600);
  };

  /* ------------------------------------------------------------------ */
  /* After an upload: your own classes fly into your own timetable       */
  /* ------------------------------------------------------------------ */

  /** The squirrel throws the new classes into the schedule. `ids` are those classes, and `go` saves them and opens the
   *  schedule, out of sight. `first` is for a first schedule: it takes a little longer. Ends when the app is back in view,
   *  and tells if there was a show. */
  Isk.throwIn = async function (ids, { first, words, go }) {
    if (Isk.calm()) { go(); return false; }
    const stage = document.createElement('div'), name = Isk.state.name;
    stage.className = 'show';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = String(html`
      <div class="show-scene" data-sky="${Isk.sky(Isk.now())}">
        <span class="sun"></span>${Isk.scenery}<div class="branch-line">${Isk.branch}</div>
        <i class="show-leg"></i><i class="show-leg"></i>
        <div class="runner">${Isk.bubble}${Isk.mascot('throw')}</div>
      </div>`);

    // A tap, a key, Back, or turning the phone ends the show.
    let over = false, wake = null, real = null;
    const end = () => { over = true; if (wake) wake(); };
    const wait = (ms) => (over ? undefined : new Promise((done) => { wake = done; setTimeout(done, ms); }));
    const signs = ['keydown', 'resize', 'hashchange'];
    stage.addEventListener('pointerdown', end);

    document.body.append(stage);
    const scene = stage.firstElementChild, runner = scene.querySelector('.runner'), sq = runner.querySelector('.sq');
    const cover = stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }).finished;
    try {
      await Promise.race([cover, pause(700)]);
      go(); // out of sight
      for (let i = 0; i < 40 && !real; i++) {
        await pause(25);
        const week = document.querySelector('main .week');
        if (week && [...week.querySelectorAll('.block')].some((box) => ids.has(box.dataset.id))) real = week;
      }
      if (!real) return false;
      scrollTo(0, 0);
      signs.forEach((sign) => addEventListener(sign, end));

      // The very same timetable with all of its days, as large as fits beside the squirrel, or above it on a phone.
      const board = real.cloneNode(true), perch = runner.getBoundingClientRect(), beside = innerWidth > innerHeight * 1.1;
      const area = beside ? { left: perch.right + 14, top: 18, right: innerWidth - 22, bottom: innerHeight - 30 } : { left: 12, top: 12, right: innerWidth - 12, bottom: perch.top - 10 };
      const { offsetWidth: w, offsetHeight: h } = real, unit = Math.min(1, (area.right - area.left) / w, (area.bottom - area.top) / h);
      const x = (area.left + area.right - w * unit) / 2, y = (area.top + area.bottom - h * unit) / 2, place = `translate(${x}px, ${y}px) scale(${unit})`;
      board.removeAttribute('data-key');
      board.style.width = `${w}px`;
      board.style.setProperty('--day', '0px');
      board.style.transform = place;
      const groups = new Map();
      for (const box of board.querySelectorAll('.block')) {
        const { id } = box.dataset;
        if (ids.has(id)) groups.set(id, [...(groups.get(id) || []), box]); else box.classList.add('is-in');
      }
      scene.querySelectorAll('.show-leg').forEach((leg, i) => { leg.style.left = `${x + w * unit * (i ? 0.86 : 0.14)}px`; leg.style.top = `${y + h * unit - 12}px`; });
      stage.append(board);
      board.animate([{ transform: `translate(0, -50px) ${place}`, opacity: 0 }, { transform: place, opacity: 1 }], { duration: 300, easing: 'ease-out' });

      if (first) {
        await Promise.race([Isk.runIn(runner, sq, { rest: 'throw' }), wait(1600)]);
        Isk.setPose(sq, 'throw');
        Isk.say(runner, name ? `Watch this, ${name}!` : 'Watch this!', 1500);
        await wait(560);
      } else await wait(420);
      const gap = Math.max(130, Math.min(first ? 340 : 240, (first ? 2800 : 1700) / groups.size));
      await throwAll(sq, [...groups.values()], { gap, wait, unit, going: () => !over });
      await wait(440);
      Isk.setPose(sq, 'cheer');
      Isk.say(runner, words, 3000);
      await wait(first ? 950 : 700);

      if (over) { await stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished; return true; }
      // The scene fades, and the timetable moves to its place in the app. One that is wider than the screen fades as well: it shows only some of its days there.
      const body = real.querySelector('.week-body'), whole = body.scrollWidth < body.clientWidth + 3;
      const nav = document.querySelector('.nav'), home = real.getBoundingClientRect(), leave = { duration: 520, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' };
      stage.classList.add('is-leaving');
      if (whole) real.style.visibility = 'hidden';
      nav.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, fill: 'forwards' });
      await board.animate([{ transform: place, opacity: 1 }, { transform: `translate(${home.left}px, ${home.top}px) scale(1)`, opacity: whole ? 1 : 0 }], leave).finished;
      return true;
    } finally {
      signs.forEach((sign) => removeEventListener(sign, end));
      if (real) real.style.visibility = '';
      stage.remove();
    }
  };
})(window.Isk = window.Isk || {});
