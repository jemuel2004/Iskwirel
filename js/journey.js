/* The introduction takes place on one school day. The sun rises behind the first step, and the last one is at night,
 * where the squirrel lives. This file has the scenery and moves it. The words and buttons are in js/screens/tour.js.
 *
 * Everything hangs on one number, `at`: 0 is sunrise, 4 is night, and 1.5 is halfway from the second step to the third.
 * So the scene can follow a finger as well as a button. place() moves the few parts that have to move, and only by
 * `transform` and `opacity`. That is smooth on slow phones too, and it was measured. A CSS variable for all would not be.
 *
 * Each step has a stop, drawn on a sheet of 360 x 300 that stands on the branch. It is made as large as the screen allows.
 */
(function (Isk) {
  'use strict';
  const { html, raw, icon } = Isk;

  /* ------------------------------------------------------------------ */
  /* The scenery, from the back to the front                             */
  /* ------------------------------------------------------------------ */

  const svg = (name, box, inside, more = '') => `<svg class="${name}" viewBox="${box}" ${more}>${inside}</svg>`;
  /** A row of hills: 0 is the top of the picture, 100 the height of the branch. They go on below it. */
  const hill = (way) => svg('way-hill', '0 0 1000 100', `<path d="${way}V900H0Z"/>`, 'preserveAspectRatio="none"');

  const cloud = (n) => svg(`way-cloud way-cloud-${n}`, '0 0 160 56', '<path d="M22 56a20 20 0 0 1 0-40l4 .4A34 34 0 0 1 90 12a24 24 0 0 1 36 12h12a16 16 0 0 1 0 32z"/>');

  const volcano = svg('way-volcano', '0 0 420 180', `
    <g class="way-smoke"><circle cx="214" cy="18" r="11"/><circle cx="229" cy="8" r="15"/><circle cx="250" cy="2" r="19"/></g>
    <path fill="var(--far-2)" d="M0 200C92 184 150 118 186 52 191 42 198 40 204 43 208 38 216 38 220 43 226 40 233 42 238 52 270 118 328 184 420 200Z"/>
    <path fill="var(--far-3)" d="M186 52C191 42 198 40 204 43 208 38 216 38 220 43 226 40 233 42 238 52L254 80 241 73 233 95 221 71 211 101 202 75 190 92 183 75 170 82Z"/>`);

  const hut = svg('way-hut', '0 0 128 108', `
    <path d="M32 78v28M54 78v28M76 78v28M94 78v28" stroke="#7b4f2d" stroke-width="4.500"/><path d="M100 80l12 26M107 78l12 26M105 88h7M109 96h8" stroke="#7b4f2d" stroke-width="3" stroke-linecap="round"/>
    <path fill="#e8c78d" d="M28 44h70v32H28z"/><path d="M28 54h70M28 64h70" stroke="#d2a869" stroke-width="2"/><path fill="#7b4f2d" d="M40 50h16v26H40zM68 50h18v13H68z"/><path fill="#c79552" d="M64 49l24-7 2 5-24 7z"/>
    <path fill="#a8734a" d="M22 74h84v7H22z"/>
    <path fill="#c08a45" d="M10 50L42 11Q45 8 49 8H78Q82 8 85 11L116 50Q63 40 10 50Z"/><path fill="#a5732f" d="M10 50Q63 40 116 50L109 41Q63 32 17 41Z"/><path d="M44 9h39" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/>`);

  const palm = (n) => svg(`way-palm way-palm-${n}`, '0 0 140 160', `
    <path d="M66 160C62 118 66 84 78 52" fill="none" stroke="#93653c" stroke-width="8" stroke-linecap="round"/><path d="M62 132l8-2M63 112l8-1M66 92l8 0M70 74l8 2" stroke="#7a5230" stroke-width="2.500"/>
    <g class="way-crown"><path fill="var(--leaf-2)" d="M78 50C56 24 32 22 8 40 34 36 58 42 78 50ZM78 50C104 22 126 26 138 42 116 36 96 42 78 50ZM78 50C70 26 76 10 94 0 92 18 88 34 78 50Z"/>
    <path fill="var(--leaf-1)" d="M78 50C52 46 28 60 16 86 34 68 56 56 78 50ZM78 50C102 48 122 62 130 86 114 68 98 56 78 50ZM78 50C62 24 46 12 26 12 46 22 62 34 78 50Z"/>
    <circle cx="73" cy="55" r="6" fill="#7a4a24"/><circle cx="83" cy="56" r="6" fill="#6a3f1e"/></g>`);

  const school = svg('way-school', '670 40 184 100', `
    <path fill="var(--school)" d="M690 92h96v48h-96z"/><path fill="var(--roof)" d="M682 94l14-20h84l14 20z"/><path fill="var(--school)" d="M724 66h28v74h-28z"/><path fill="var(--roof)" d="M718 68l20-18 20 18z"/>
    <path fill="var(--roof)" d="M732 116h12v24h-12zM700 104h12v13h-12zM764 104h12v13h-12zM732 78h12v12h-12z" opacity=".55"/>
    <path d="M812 140V52" stroke="var(--roof)" stroke-width="3" stroke-linecap="round"/><path class="way-flag" fill="var(--flag)" d="M813 53h30l-8 9 8 9h-30z"/>`);

  const jeepney = `<div class="way-road"><div class="way-ride">${svg('way-jeepney', '0 0 130 62', `
    <path d="M16 9V4H62V9" fill="none" stroke="#5c6b70" stroke-width="2.500"/>
    <path fill="#e2533d" d="M8 50V24Q8 14 18 14H88Q94 14 96 20L100 33H114Q123 33 123 42V50Z"/><rect x="5" y="8" width="93" height="8" rx="4" fill="#f6c445"/>
    <path fill="#dff3f7" d="M15 19h15v12H15zM34 19h15v12H34zM53 19h15v12H53zM72 19h9v12h-9zM85 19h4q3 0 4 3l3 9H85z"/>
    <path fill="#2f7fc1" d="M8 36h114v6H8z"/><path fill="#ffe27a" d="M8 43.500h115v2.500H8z"/>
    <circle cx="119.500" cy="39" r="3" fill="#fff6cf"/><path fill="#cfd8da" d="M118 47h9v4h-9zM2 47h8v4H2z"/>
    <g fill="#2a3038"><circle cx="30" cy="51" r="9.500"/><circle cx="98" cy="51" r="9.500"/></g><g fill="#cfd8da"><circle cx="30" cy="51" r="3.800"/><circle cx="98" cy="51" r="3.800"/></g>`)}</div></div>`;

  // Leaves close to the eye, at the edge of every stop. They pass by faster than everything else.
  const bush = (n) => svg(`way-bush way-bush-${n}`, '0 0 200 190', `
    <path fill="var(--near-2)" d="M96 190C52 150 24 98 34 22 78 58 108 122 96 190ZM104 190C102 122 126 62 178 40 180 104 154 156 104 190Z"/>
    <path fill="var(--near-1)" d="M100 190C66 176 26 160 0 118 44 120 82 146 100 190ZM100 190C82 122 84 60 108 4 132 62 130 130 100 190ZM100 190C122 156 156 128 200 122 184 166 144 188 100 190Z"/>
    <path d="M100 186C94 130 98 74 107 28M97 184C74 156 48 138 18 126M104 186C124 164 152 142 184 132" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"/>`);

  /* ---------- The stops ---------- */

  /** A sheet on the clothesline, held by two pins. It hangs at (x, y) and sways a little. */
  const sheet = (n, x, y, w, h, inside) => `<g class="way-sheet way-sheet-${n}"><g transform="translate(${x - w / 2} ${y})"><path fill="var(--paper-way)" d="M4 0H${w - 4}a4 4 0 0 1 4 4V${h - 4}a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z"/>${inside}</g>
    <path d="M${x - w * 0.3} ${y - 7}v13M${x + w * 0.3} ${y - 7}v13" stroke="#ee9149" stroke-width="6" stroke-linecap="round"/></g>`;
  const lines = (x, y, widths) => `<path d="${widths.map((w, i) => `M${x} ${y + i * 8}h${w}`).join('')}" stroke="#c4d3cb" stroke-width="3.400" stroke-linecap="round"/>`;
  const name = (text, x, color) => `<text x="${x}" y="32" fill="${color}">${text}</text>`;
  const plan = [[0, 0, '#2c7f50'], [2, 0, '#2c7f50'], [1, 1, '#2470b8'], [3, 0.4, '#7450bf'], [0, 2, '#b9501f'], [2, 2, '#b9501f'], [3, 2.1, '#b93468']];

  const sampayan = svg('way-line', '0 0 360 300', `
    <path d="M20 304V46M340 304V46" stroke="var(--wood)" stroke-width="9" stroke-linecap="round"/><path d="M9 62h22M329 62h22" stroke="var(--wood)" stroke-width="7" stroke-linecap="round"/>
    <path d="M20 58Q180 106 340 58" fill="none" stroke="#fff8e8" stroke-width="3.500"/>
    ${sheet(1, 74, 72, 62, 78, `<path fill="#1d6b4d" d="M4 0H58a4 4 0 0 1 4 4V14H0V4a4 4 0 0 1 4-4z"/><path d="M0 34h62M0 54h62M15.500 14v64M31 14v64M46.500 14v64" stroke="#dbe6df" stroke-width="1.500"/>${plan.map(([x, y, color]) => `<rect x="${2 + x * 15.5}" y="${16 + y * 20}" width="12" height="17" rx="2.500" fill="${color}"/>`).join('')}`)}
    ${sheet(2, 146, 81, 58, 76, `${name('PDF', 29, '#b2372d')}${lines(10, 46, [38, 38, 26])}`)}
    ${sheet(3, 223, 81, 76, 58, `<path fill="#b9501f" d="M4 0H72a4 4 0 0 1 4 4V12H0V4a4 4 0 0 1 4-4z"/><text x="24" y="34" fill="#b9501f">PPT</text><path d="M46 46V34M55 46V26M64 46V20" stroke="#ee9149" stroke-width="6" stroke-linecap="round"/>`)}
    ${sheet(4, 294, 71, 58, 76, `${name('DOC', 29, '#2470b8')}${lines(10, 46, [38, 30, 38])}`)}`);

  const badges = [['calendar', 'leaf'], ['book', 'clay'], ['quiz', 'plum'], ['cards', 'sky'], ['check', 'berry']];
  const juggling = html`${badges.map(([name, color], i) => html`<span class="way-badge" data-c="${color}" style="--n:${i}">${icon(name)}</span>`)}`;

  const tree = svg('way-tree', '0 0 360 300', `
    <g class="way-crown-back"><circle cx="216" cy="26" r="62"/><circle cx="398" cy="22" r="76"/><circle cx="306" cy="-40" r="92"/></g>
    <path d="M250 128C222 118 204 98 196 64" fill="none" stroke="var(--wood)" stroke-width="20" stroke-linecap="round"/>
    <path fill="var(--wood)" d="M196 298C230 298 244 280 248 236 251 190 246 140 238 40H364C354 140 352 190 356 236 360 290 372 330 384 380V900H222V380C224 350 220 324 196 318Z"/>
    <path fill="var(--wood-lit)" d="M248 236C251 190 246 140 238 40H252C260 140 264 190 261 238 258 290 242 312 238 380V900H222V380C224 350 220 324 196 318V298C230 298 244 280 248 236Z"/>
    <path d="M338 96C334 130 334 150 336 176M326 120C324 140 324 150 325 162M344 270C346 292 350 306 354 322" fill="none" stroke="#6b4327" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <g class="way-crown-front"><circle cx="258" cy="16" r="50"/><circle cx="350" cy="28" r="58"/><circle cx="300" cy="-14" r="62"/></g>
    <circle cx="300" cy="122" r="17" fill="#5b3820"/><circle cx="300" cy="122" r="12.500" fill="#ffd27a"/><path d="M300 109v26M287 122h26" stroke="#5b3820" stroke-width="3"/>
    <ellipse class="way-light" cx="278" cy="300" rx="78" ry="7" fill="#ffd27a"/>
    <circle cx="300" cy="238" r="55" fill="#5b3820"/><circle cx="300" cy="238" r="46" fill="#ffd27a"/>
    <path fill="#f2b45a" d="M254.500 246H345.500A46 46 0 0 1 254.500 246Z"/><path fill="#c97f35" d="M264 222h30v4h-30z"/><path d="M268 221v-13M273 221v-16M278 221v-12M283 221v-15M288.500 221v-11" stroke-width="4" stroke="#b2572d"/><path d="M273 221v-16M283 221v-15" stroke-width="4" stroke="#2c7f50"/>
    <path d="M322 192v18" stroke="#8a5a35" stroke-width="2.500"/><path fill="#fff3cf" d="M312 218a10 10 0 0 1 20 0z"/>
    <path class="way-sign" fill="#d39443" d="M291 180h18c0 6-4 11-9 13-5-2-9-7-9-13z"/><path fill="#6a3f1e" d="M288 180c0-6 5-9 12-9s12 3 12 9c0 1-1 2-2 2h-20c-1 0-2-1-2-2z"/>`);

  const branch = (i) => `<div class="way-branch ${i % 2 ? 'is-turned' : ''}">${svg('way-wood', '0 0 1000 30', '<path fill="var(--wood)" d="M0 5C110 2 250 8 420 5 600 2 780 8 1000 6V25C820 28 640 22 480 26 300 30 140 24 0 28Z"/><path fill="var(--wood-lit)" d="M0 5C110 2 250 8 420 5 600 2 780 8 1000 6V10C780 13 600 7 420 10 250 13 110 7 0 11Z"/>', 'preserveAspectRatio="none"')}
    ${svg('way-twig', '0 0 70 60', '<path d="M8 2C18 20 30 30 48 36" fill="none" stroke="var(--wood)" stroke-width="5" stroke-linecap="round"/><path fill="var(--leaf-1)" d="M46 34C44 50 54 58 68 58 68 44 62 33 46 34Z"/><path fill="var(--leaf-2)" d="M26 24C12 26 8 38 12 48 24 46 31 36 26 24Z"/>')}</div>`;

  const STOPS = ['', sampayan, juggling, Isk.board, tree];
  const stars = [[8, 12, 2], [19, 30, 1.4], [27, 9, 1.8], [36, 24, 1.3], [45, 6, 2.2], [53, 19, 1.5], [61, 34, 1.7], [68, 10, 1.4], [77, 25, 2], [86, 7, 1.6], [93, 20, 2.1], [13, 47, 1.5], [41, 41, 1.6], [73, 45, 1.3], [90, 40, 1.7]];

  /** What is far away passes by slowly: how many screens a layer moves from one step to the next. Its hills are made that long. */
  const SLOW = { far: 0.08, mid: 0.42, near: 0.62, world: 1, front: 1.3 };
  const layer = (name, inside) => html`<div class="way-layer way-${name}" style="--slow:${SLOW[name]}" aria-hidden="true">${inside}</div>`;

  /** The whole scene, with the squirrel in it. Only the squirrel can be reached with the keyboard; the rest is a picture. */
  Isk.journeyArt = html`
    <div class="way" data-keep>
      <div aria-hidden="true">${raw('<i class="way-sky"></i>'.repeat(5))}</div>
      <div class="way-move way-back" aria-hidden="true">
        <i class="way-sun"><i></i></i>
        ${layer('far', raw(cloud(1) + cloud(2) + cloud(3) + volcano + hill('M0 34C70 10 130 6 200 24S340 60 420 34 540 4 620 22 760 62 840 36 950 14 1000 26')))}
        ${layer('mid', raw(hut + palm(1) + palm(2) + school + palm(3) + hill('M0 26C50 8 100 10 150 26S250 48 310 26 410 4 470 20 570 46 640 28 760 6 820 22 940 44 1000 28')))}
        ${layer('near', raw(jeepney + hill('M0 30C40 12 90 8 140 22S240 48 300 30 400 8 460 16 590 24 640 22 760 44 830 28 950 8 1000 20')))}
      </div>
      <div aria-hidden="true"><i class="way-tint way-shade"></i><i class="way-tint way-dawn"></i><i class="way-tint way-gold"></i><i class="way-tint way-dusk"></i>
        <div class="way-night"><i class="way-moon"></i>${stars.map(([x, y, size], i) => html`<i class="way-star" style="left:${x}%;top:${y}%;--n:${i % 5};--size:${size}"></i>`)}</div></div>
      <div class="way-move way-fore">
        ${layer('world', STOPS.map((stop, i) => html`<div class="way-stop" style="left:${i * 100}%">${raw(branch(i))}<div class="way-set">${typeof stop === 'string' ? raw(stop) : stop}</div></div>`))}
        <div class="way-actor runner"><div class="way-body">
          <button type="button" class="poke" data-do="tourPoke" aria-label="Say hello to Iskwirrel">${Isk.mascot('idle')}</button></div>
          ${Isk.bubble}</div>
        ${layer('front', raw([0, 1, 2, 3, 4].map(bush).join('')))}
      </div>
      <div aria-hidden="true" class="way-flies">${raw('<i></i>'.repeat(6))}</div>
    </div>`;

  /* ------------------------------------------------------------------ */
  /* Where everything is                                                 */
  /* ------------------------------------------------------------------ */

  // For every step, in the units of its stop: the size of the squirrel, how far it stands from the middle, and what it says there.
  // `bubble`: where its words begin, right of its middle and above the branch, and how wide they may be.
  const CAST = [
    { size: 196, x: -12, pose: 'wave', says: 'Kumusta! I’m Iskwirrel.', bubble: [-4, 200, 190] },
    { size: 142, x: -84, pose: 'read', says: 'Your files? I’ll take care of them.', bubble: [70, 66, 176] },
    { size: 160, x: -14, pose: 'juggle', bubble: [74, 60, 120] },
    { size: 150, x: -98, pose: 'throw', bubble: [-70, 156, 160] },
    { size: 152, x: -84, pose: 'idle', says: 'This is my home. Come in!', bubble: [-66, 158, 180] },
  ];
  // The sun: how far right of the middle (as a part of the free width), how high (as a part of the room), and how large.
  const SUN = [[0, 0.4, 1], [0.3, 0.84, 0.34], [0.02, 0.97, 0.34], [-0.32, 0.34, 0.72], [-0.44, -0.4, 0.72], [-0.44, -0.4, 0.72]];

  let el = null, spots = null, now = 0, timer = 0, balls = [], words = -1;
  const part = (name) => el.querySelector(name);
  const seen = (opacity) => Math.max(0, Math.min(1, opacity)).toFixed(3);
  const mix = (list, at) => { const i = Math.max(0, Math.min(list.length - 2, Math.floor(at))), t = at - i; return list[i] + (list[i + 1] - list[i]) * t; };

  /** Fits the scene to the screen. `pages` are the steps, and maybe one page about the account: { rise, top }. `rise` is how
   *  far the branch is above the lower edge, `top` where the free room begins. `free` is the width that nothing covers. */
  function size({ height, free, pages }) {
    const units = pages.map(({ rise, top }) => Math.max(0.3, Math.min(2.3, (height - rise - top) / 300, free / 360))), cast = (i) => CAST[Math.min(i, 4)];
    const base = Math.max(...units.map((unit, i) => unit * cast(i).size)), sun = Math.min(units[0] * 250, free * 0.62);
    spots = {
      rise: pages.map((p) => p.rise), units,
      x: units.map((unit, i) => free / 2 + cast(i).x * unit), scale: units.map((unit, i) => unit * cast(i).size / base), 
      words: units.map((unit, i) => { const [x, y, wide] = cast(i).bubble; return [x * unit, y * unit, Math.max(130, wide * unit)]; }),
      sunX: SUN.map(([x]) => free * (0.5 + x)), sunY: pages.map(({ rise, top }, i) => (height - rise - top) * SUN[i][1]), sunScale: SUN.map((s) => s[2]),
    };
    el.style.setProperty('--free', `${free}px`);
    el.style.setProperty('--sq', `${base}px`);
    el.style.setProperty('--sun', `${sun}px`);
    el.querySelectorAll('.way-stop').forEach((stop, i) => { stop.style.setProperty('--u', units[i]); });
    words = -1;
  }

  /** Puts everything where it belongs at this moment of the day. `page`: 0 to 4 for the steps, and 5 for a page about the account, which is at the last stop too. */
  function place(page) {
    const at = Math.min(4, page), y = `translate3d(0, ${-mix(spots.rise, page)}px, 0)`;
    now = page;
    // One flat colour of the sky over the other, then the light of the hour.
    el.querySelectorAll('.way-sky').forEach((sky, i) => { if (i) sky.style.opacity = seen(at - i + 1); });
    for (const [name, light] of [['dawn', (1 - at) * 0.24], ['gold', Math.min(1, at - 2) * 0.24], ['dusk', (at - 3) * 0.68], ['night', (at - 3.1) * 1.2], ['flies', (at - 3.3) * 1.4]]) part(`.way-${name}`).style.opacity = seen(light);
    for (const name in SLOW) part(`.way-${name}`).style.transform = `translate3d(${(-100 * SLOW[name] * at).toFixed(3)}%, 0, 0)`;
    part('.way-back').style.transform = part('.way-fore').style.transform = part('.way-flies').style.transform = y;
    part('.way-sun').style.transform = `translate3d(${mix(spots.sunX, at)}px, ${-mix(spots.sunY, at)}px, 0) scale(${mix(spots.sunScale, at)})`;
    part('.way-actor').style.transform = `translate3d(${mix(spots.x, page)}px, 0, 0)`;
    part('.way-body').style.transform = `scale(${mix(spots.scale, page)})`;
    if (page >= 4) el.querySelectorAll('.way-stop')[4].style.setProperty('--u', mix(spots.units, page));
    if (words === Math.round(page)) return;
    words = Math.round(page);
    const [x, up, wide] = spots.words[words];
    part('.bubble').style.cssText = `left:${x}px;bottom:${up}px;max-width:${wide}px`;
    el.classList.toggle('is-low', spots.units[words] < 0.5); // too low for words
  }

  /* ------------------------------------------------------------------ */
  /* What the squirrel does                                              */
  /* ------------------------------------------------------------------ */

  const sq = () => part('.sq'), actor = () => part('.way-actor');
  /** Shows only the stops from one step to another. What nobody sees costs nothing. */
  const near = (from, to) => el.querySelectorAll('.way-stop').forEach((stop, i) => stop.classList.toggle('is-near', i >= Math.floor(Math.min(from, to, 4)) && i <= Math.ceil(Math.max(from, to))));

  function juggle(on) {
    balls.forEach((ball) => ball.cancel());
    balls = [];
    if (!on || Isk.calm()) return;
    // From the right paw high over the head to the left one, and quickly back in front of the belly.
    const steps = [], hand = 66, low = -72, high = -262;
    for (let i = 0; i <= 14; i++) { const t = i / 14; steps.push({ offset: t * 0.8, transform: `translate(${(hand - 2 * hand * t).toFixed(1)}px, ${(low + (high - low) * 4 * t * (1 - t)).toFixed(1)}px) rotate(${(-26 + 52 * t).toFixed(1)}deg)` }); }
    steps.push({ offset: 0.9, transform: 'translate(0px, -44px) rotate(0deg)' }, { offset: 1, transform: `translate(${hand}px, ${low}px) rotate(-26deg)` });
    balls = [...el.querySelectorAll('.way-badge')].map((badge, i, { length }) => badge.animate(steps, { duration: 3400, iterations: Infinity, delay: -3400 / length * i }));
  }

  /** What happens once a stop is reached. */
  function act(step) {
    const { pose, says } = CAST[Math.min(step, 4)];
    juggle(step === 2);
    if (step === 3) { Isk.setPose(sq(), 'idle'); Isk.fillBoard(el); return; }
    if (pose === 'wave') Isk.setPose(sq(), 'wave', 2600); else Isk.setPose(sq(), pose);
    if (says && step < 5) Isk.say(actor(), says, 3600);
  }

  const stop = () => { if (!el) return; clearTimeout(timer); juggle(false); el.classList.remove('is-moving', 'is-back'); part('.bubble').classList.remove('is-on'); };

  /** Down it comes, under a leaf. The leaf flies on without it. */
  async function land() {
    const spot = actor(), body = part('.way-body');
    Isk.setPose(sq(), 'glide');
    const high = body.offsetHeight * 2.4 + 60;
    await spot.animate([
      { translate: `-70px ${-high}px`, rotate: '9deg' }, { translate: `34px ${-high * 0.62}px`, rotate: '-9deg', offset: 0.34 },
      { translate: `-20px ${-high * 0.28}px`, rotate: '7deg', offset: 0.66 }, { translate: '0 0', rotate: '0deg' },
    ], { duration: 2500, easing: 'cubic-bezier(.45, .1, .6, 1)' }).finished.catch(() => {});
    if (!el || !spot.isConnected || now !== 0) return;
    const leaf = spot.querySelector('.sq-leaf').getBoundingClientRect(), away = document.createElement('div');
    away.className = 'way-leaf';
    away.setAttribute('aria-hidden', 'true');
    away.innerHTML = '<svg viewBox="14 -188 258 126"><path fill="var(--leaf-1)" d="M20 -84C34 -150 90 -182 143 -182 196 -182 252 -150 266 -84L238 -98 226 -76 199 -95 184 -70 163 -90 143 -66 123 -90 102 -70 87 -95 60 -76 48 -98Z"/><path fill="var(--leaf-2)" d="M143 -182C196 -182 252 -150 266 -84L238 -98 226 -76 199 -95 184 -70 163 -90 143 -66Z"/></svg>';
    const { left, top } = el.getBoundingClientRect();
    away.style.cssText = `left:${leaf.left - left}px;top:${leaf.top - top}px;width:${leaf.width}px`;
    el.append(away);
    away.animate([{ transform: 'none' }, { transform: 'translate(26vw, -14vh) rotate(38deg)', offset: 0.4 }, { transform: 'translate(70vw, -52vh) rotate(-14deg)' }], { duration: 2600, easing: 'ease-in' }).onfinish = () => away.remove();
    body.animate([{ scale: '1.08 .88' }, { scale: '.97 1.05', offset: 0.5 }, { scale: '1 1' }], { duration: 380, easing: 'ease-out' });
    act(0);
  }

  Isk.journey = {
    size, place, stop,

    /** How long the way from one page to another takes, in milliseconds. */
    time(from, to) { const far = Math.abs(Math.min(4, to) - Math.min(4, from)); return far ? 700 + Math.min(3, far) * 260 : 520; },

    use(way) { el = way; },

    /** Starts at a step. `first`: the app was opened for the first time, so the squirrel arrives with a leaf. */
    open(step, first) {
      place(step);
      near(step, step);
      if (first && step === 0 && !Isk.calm()) land(); else act(step);
    },

    /** Follows a finger. */
    drag(page, step) {
      stop();
      el.classList.add('is-dragging');
      el.classList.toggle('is-back', page < step);
      near(page, step);
      if (!Isk.calm()) Isk.setPose(sq(), 'run');
      place(page);
    },

    /** Walks from where the scene is to another page. */
    go(page) {
      const from = now, far = Math.abs(Math.min(4, page) - Math.min(4, from));
      stop();
      el.classList.remove('is-dragging');
      near(from, page);
      if (Isk.calm()) { place(page); near(page, page); act(page); return; }
      const ms = Isk.journey.time(from, page);
      el.classList.add('is-moving');
      if (far > 0.02) { el.classList.toggle('is-back', page < from); Isk.setPose(sq(), 'run'); }
      place(page);
      timer = setTimeout(() => { el.classList.remove('is-moving', 'is-back'); near(page, page); act(page); }, ms);
    },

    say: (words, ms) => Isk.say(actor(), words, ms),
    pose: (...given) => Isk.setPose(sq(), ...given),
    look(x, y) { sq().style.setProperty('--look-x', `${x}px`); sq().style.setProperty('--look-y', `${y}px`); },

    /** In through the door, and the light behind it becomes the app. `then` runs while nothing can be seen. */
    async enter(then) {
      if (!el || Isk.calm() || now < 4) { then(); return; }
      stop();
      const door = part('.way-tree').getBoundingClientRect(), unit = door.width / 360, x = door.left + 300 * unit, y = door.top + 238 * unit;
      const box = sq().getBoundingClientRect(), cover = document.createElement('div');
      Isk.setPose(sq(), 'run');
      const body = part('.way-body').animate([{ translate: '0 0', scale: '1', opacity: 1 }, { translate: `${x - box.left - box.width / 2}px ${-10 * unit}px`, scale: '.55', opacity: 1, offset: 0.86 }, { translate: `${x - box.left - box.width / 2}px ${-10 * unit}px`, scale: '.4', opacity: 0 }], { duration: 640, easing: 'cubic-bezier(.4, 0, .7, .8)', fill: 'forwards' });
      await body.finished.catch(() => {});
      cover.className = 'way-in';
      cover.setAttribute('aria-hidden', 'true');
      cover.innerHTML = '<i></i><i></i>';
      document.body.append(cover);
      const grow = (layer, delay) => layer.animate([{ clipPath: `circle(${30 * unit}px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20}px at ${x}px ${y}px)` }], { duration: 560, delay, easing: 'cubic-bezier(.6, 0, .7, .6)', fill: 'both' }).finished;
      grow(cover.firstChild, 0);
      await Promise.race([grow(cover.lastChild, 90), new Promise((done) => setTimeout(done, 1200))]).catch(() => {});
      then();
      cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 60, fill: 'forwards' });
      setTimeout(() => cover.remove(), 420);
    },
  };
})(window.Isk = window.Isk || {});
