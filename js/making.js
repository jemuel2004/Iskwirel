/* The picture for while something is being made: a file is read, or a quiz is written. On the left is what goes in, on the
 * right what comes out of it, and the squirrel in the middle juggles the pieces from one to the other. The right side fills
 * up as far as the work really is.
 *
 * Everything that moves without a break is a plain box that the browser moves by itself (css/upload.css). So it stays smooth
 * while the device is busy reading. With less motion nothing moves, and the same picture shows how far it is.
 */
(function (Isk) {
  'use strict';
  const { html, raw, icon } = Isk;

  /* ------------------------------------------------------------------ */
  /* What goes in                                                        */
  /* ------------------------------------------------------------------ */

  const PAPERS = { pdf: ['PDF', 'berry'], ppt: ['PPT', 'clay'], doc: ['DOC', 'sky'], photo: ['Photo', 'leaf'] };

  /** `url`: the picture itself. `count`: how many files there are; the others lie behind it. `cover`: the color of a reviewer. */
  function goesIn({ type, url, count = 1, cover }) {
    const [name, color] = PAPERS[type] || ['', cover];
    return html`
      <div class="making-from ${cover && 'is-cover'}" data-c="${color}">
        ${count > 2 && html`<i class="making-more"></i>`}${count > 1 && html`<i class="making-more"></i>`}
        <div class="making-sheet">${url ? html`<img src="${url}" alt="" decoding="async">` : html`${name && html`<b>${name}</b>`}${raw('<i></i>'.repeat(7))}`}<span class="making-light"></span></div>
      </div>`;
  }

  /** The type of a file, from its name. A picture is shown itself, if the browser can. */
  Isk.whatGoesIn = function (files) {
    const [file] = files, ending = (file.name.match(/\.(\w+)$/) || [])[1] || '', type = /^pdf$/i.test(ending) ? 'pdf' : /^pp/i.test(ending) ? 'ppt' : /^doc/i.test(ending) ? 'doc' : 'photo';
    const shows = type === 'photo' && /^image\/(?:png|jpe?g|webp|gif|bmp|avif)$/.test(file.type);
    return { type, count: files.length, url: shows ? URL.createObjectURL(file) : '' };
  };

  /* ------------------------------------------------------------------ */
  /* What comes out                                                      */
  /* ------------------------------------------------------------------ */

  // Column, row, how many rows, color
  const WEEK = [[1, 1, 2, 'leaf'], [2, 1, 1, 'plum'], [3, 1, 2, 'leaf'], [5, 1, 1, 'plum'], [2, 2, 2, 'sky'], [4, 1, 2, 'clay'], [1, 3, 1, 'berry'], [5, 2, 2, 'sky'], [3, 3, 2, 'lagoon'], [4, 3, 1, 'berry'], [1, 4, 1, 'clay'], [2, 4, 1, 'lagoon'], [5, 4, 1, 'leaf']];
  // What kind of line, and how wide
  const LINES = [['title', 58], ['', 94], ['mark', 44], ['', 86], ['', 70], ['title', 46], ['', 90], ['mark', 60], ['box', 100]];
  const QUESTIONS = [84, 62, 76, 56, 80];

  const OUT = {
    schedule: { size: WEEK.length, art: (on) => html`<div class="making-week">${WEEK.map(([x, y, tall, color], i) => html`<i class="${on(i)}" data-c="${color}" style="grid-area:${y} / ${x} / span ${tall}"></i>`)}</div>` },
    lesson: { size: LINES.length, art: (on) => html`<div class="making-page">${LINES.map(([kind, wide], i) => html`<i class="${kind && `is-${kind}`} ${on(i)}" style="width:${wide}%"></i>`)}</div>` },
    quiz: { size: QUESTIONS.length, art: (on) => html`<div class="making-quiz">${QUESTIONS.map((wide, i) => html`<div class="${on(i)}"><b>${i + 1}</b><i style="width:${wide}%"></i>${icon('check')}</div>`)}</div>` },
  };

  // The pieces in the air: their colors, and what stands on them.
  const PIECES = { schedule: [['leaf', ''], ['sky', ''], ['plum', '']], lesson: [['sky', 'Aa'], ['clay', 'Bb'], ['leaf', 'Cc']], quiz: [['plum', '?'], ['berry', '!'], ['sky', '?']] };

  /* ------------------------------------------------------------------ */
  /* The whole picture, with its words                                   */
  /* ------------------------------------------------------------------ */

  /** How far each of the three steps goes, in percent of the whole. */
  Isk.STEPS = [0, 14, 90, 100];

  /** `kind`: what comes out of it: "schedule", "lesson" or "quiz". `from`: what goes in, see goesIn(). `title` and `name` stand in the sky,
   *  `text` beside the `percent` that it is done. `names`: the three steps. `tap`: what a tap on it does. `foot`: what stands below. */
  Isk.making = ({ kind, from, title, name, text, names, percent, done, note, tap }, foot) => {
    const { size, art } = OUT[kind], many = Math.round(percent / 100 * size), step = done ? 3 : Isk.STEPS.findIndex((end, i) => i && percent < end) - 1;
    return html`
      <div class="making ${done && 'is-done'}" ${tap && raw(`data-do="${tap}"`)}>
        <div class="making-scene" data-sky="${Isk.sky(Isk.now())}">
          <div class="scene-back" aria-hidden="true"><span class="making-sun"></span>${Isk.hills}</div>
          <div class="making-title"><h1 tabindex="-1" role="status">${title}</h1><p>${name}</p></div>
          <div class="branch-line" aria-hidden="true">${Isk.branch}</div>
          <div class="making-set" aria-hidden="true">
            ${goesIn(from)}
            <div class="making-to">${art((i) => i < many && 'is-in')}<span class="making-good">${icon('check')}</span></div>
            ${Isk.mascot(Isk.calm() ? 'read' : 'juggle', 'making-sq')}
            ${PIECES[kind].map(([color, sign]) => html`<span class="making-hop"><i data-c="${color}">${sign}</i></span>`)}
          </div>
        </div>
        <div class="making-words">
          <p class="making-far"><b>${percent}%</b><span>${text}</span></p>
          <div role="progressbar" aria-label="How far it is" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
            <ol class="making-steps" aria-hidden="true">${names.map((name, i) => { const start = Isk.STEPS[i], part = Math.max(0, Math.min(1, (percent - start) / (Isk.STEPS[i + 1] - start))); return html`
              <li class="${i < step ? 'is-over' : i === step && 'is-now'}"><span><i style="transform:translateX(${(part * 100 - 100).toFixed(1)}%)"></i></span><small>${i < step && icon('check')}${name}</small></li>`; })}</ol>
          </div>
          ${note && html`<p class="making-note">${icon('lock')}${note}</p>`}
        </div>
        ${foot && html`<div class="making-foot">${foot}</div>`}
      </div>`;
  };

  /** It is finished: the squirrel is happy about it. */
  Isk.madeIt = () => Isk.setPose(document.querySelector('.making-sq'), 'cheer');
})(window.Isk = window.Isk || {});
