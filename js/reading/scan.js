/* What the text reader saw on photos or scans of pages, as placed words for
 * js/reading/pages.js.
 *
 * The reader measures every line a little differently, turns bullets into odd
 * letters and does not say which words are bold. This evens that out.
 */
(function (Isk) {
  'use strict';

  const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, '').length;

  const WORD = /^\p{Lu}?\p{Ll}*[aeiouy]\p{Ll}*(?:['\u2019]\p{Ll}{1,2})?[.,;:]?$/u;
  /** Leaves out what is clearly not writing: a photo or a drawing on the page gives a few unsure letters. */
  function real(lines) {
    const junk = (w) => !letters(w.text) && w.sure < 45, sureOf = (w) => (w.sure < 60 && letters(w.text) > 3 && WORD.test(w.text) ? 60 : w.sure);
    return lines.map((l) => {
      const words = withoutPicture(l);
      while (words.length > 1 && junk(words[words.length - 1])) words.pop();
      // A piece of a table's line in front of a text is read as "~~".
      while (words.length > 1 && /^[~^`\\]+$|^[~^`\\|]{2,}$/.test(words[0].text) && words[0].sure < 60) words.shift();
      return { ...l, words, size: l.even || l.size };
    }).filter(({ words, size }) => {
      const all = words.reduce((n, w) => n + letters(w.text), 0);
      return size > 0 && all > 1 && words.reduce((n, w) => n + sureOf(w) * letters(w.text), 0) / all >= 45;
    });
  }

  const wide = (w) => w.x1 - w.x0, high = (w) => w.y1 - w.y0;

  /** A little picture in front of a heading is read as one tall letter or as loose signs. */
  function withoutPicture(l) {
    const tall = (w) => high(w) > l.size * 1.25, at = l.words.findIndex((w) => letters(w.text) > 1 && (!tall(w) || w.text.length > 2)), front = l.words.slice(0, Math.max(0, at));
    const drop = front.length && front.length < 4 && l.words[at].x0 - front[front.length - 1].x1 > l.size * 0.5 && (front.some(tall) || (front.every((w) => !letters(w.text)) && !signOf(l, l.size) && !/^[-\u2013\u2014]$/.test(front[0].text)));
    return drop ? l.words.slice(at) : [...l.words];
  }

  /** Is the first word of a line really the sign of a list? That is small, about as wide as high, and clearly apart
   *  from the text behind it, but it is read as "e", "m", "=" or "\u00ab". 2 is yes, 1 is yes if there are more of them. */
  function signOf({ words, foot }, size) {
    const [a, b] = words, gap = b ? b.x0 - a.x1 : 0;
    if (!b || a.text.length > 2 || /^[\dAI]/.test(a.text) || high(a) > size * 0.68 || wide(a) > high(a) * 1.75 || wide(a) < high(a) * 0.4 || foot - a.y1 > size * 0.5) return 0;
    if (gap > size * 0.15 && high(a) < size * 0.62 && (/^[\u00ab\u00bb\u00a2\u00a9\u00ae\u00b0\u2022\u00b7*+\u00a4\u00a7]+$/.test(a.text) || a.sure < 60)) return 2;
    const usual = median(words.slice(2).map((w, i) => w.x0 - words[i + 1].x1)) || size * 0.4;
    if (gap < size * (a.text === '.' ? 0.45 : 0.5) || gap > size * 2.6 || (a.text !== '.' && gap < usual * 1.45)) return 0;
    return a.sure < 80 || !letters(a.text) ? 2 : 1;
  }

  /** Boxes that touch each other in rows and columns: a table drawn with lines. `cells` are all closed places of the picture, `NEAR`: how far apart two that touch can be. */
  const gridsOf = Isk.gridsOf = function (cells, NEAR = 12) {
    const near = (a, b) => Math.abs(a - b) < NEAR, shared = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > Math.min(a1 - a0, b1 - b0) * 0.5;
    const touch = (a, b) => ((near(a.x1, b.x0) || near(b.x1, a.x0)) && shared(a.y0, a.y1, b.y0, b.y1)) || ((near(a.y1, b.y0) || near(b.y1, a.y0)) && shared(a.x0, a.x1, b.x0, b.x1));
    // Cells that ran together lie over others: then the drawn lines are no help.
    const size = (c) => Math.max(0, c.x1 - c.x0) * Math.max(0, c.y1 - c.y0), torn = cells.map((a) => cells.some((b) => a !== b && size({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) }) > Math.min(size(a), size(b)) * 0.1));
    const starts = (list) => list.sort((a, b) => a - b).filter((v, i) => !i || !near(v, list[i - 1])), groups = [];
    cells.forEach((c, i) => { const mine = groups.filter((g) => g.some((k) => touch(cells[k], c))); for (const g of mine) groups.splice(groups.indexOf(g), 1); groups.push([i, ...mine.flat()]); });
    return groups.filter((g) => g.length > 3).map((g) => {
      const boxes = g.map((i) => ({ ...cells[i], i })), xs = starts(boxes.map((b) => b.x0)), ys = starts(boxes.map((b) => b.y0));
      // The box at each place of the table. One that covers several columns says its text only once.
      const at = ys.map((y) => xs.map((x) => boxes.filter((b) => b.x0 < x + NEAR && b.x1 > x + NEAR && b.y0 < y + NEAR && b.y1 > y + NEAR))), all = at.flat();
      return { x0: xs[0], y0: ys[0], x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)), boxes, rows: at.map((r) => r.map(([b], c) => (b ? { i: b.i, first: near(b.x0, xs[c]) } : null))), good: !g.some((i) => torn[i]) && xs.length > 1 && ys.length > 1 && all.every((b) => b.length < 2) && all.filter((b) => b.length).length > all.length * 0.8 };
    }).filter((g) => g.good).sort((a, b) => a.y0 - b.y0);
  };

  /** A line that runs through several cells of a table becomes one line for each. */
  function byCell(l, boxes) {
    const parts = [], cellAt = (w) => (boxes.find((c) => (w.x0 + w.x1) / 2 > c.x0 && (w.x0 + w.x1) / 2 < c.x1 && (w.y0 + w.y1) / 2 > c.y0 && (w.y0 + w.y1) / 2 < c.y1) || { i: -1 }).i;
    for (const w of l.words) {
      const cell = cellAt(w), last = parts[parts.length - 1];
      if (last && last.cell === cell) last.words.push(w); else parts.push({ ...l, cell, words: [w], foot: l.foot + (w.x0 - l.words[0].x0) * l.slope, dot: parts.length ? -1 : l.dot });
    }
    return parts;
  }

  /** The size the engine gives jumps from line to line, so the letters themselves are measured: how far tall ones reach up, or else small ones. */
  function measure(lines) {
    const seen = lines.map((l) => {
      const up = [], low = [];
      for (const w of l.words) {
        const high = l.foot + (w.x0 - l.words[0].x0) * l.slope - w.y0;
        if (w.sure < 50 || high < l.size * 0.25 || high > l.size * 1.5 || /[()[\]{}|/\\]/.test(w.text)) continue;
        if (/[\p{Lu}\p{N}bdfhkl]/u.test(w.text)) up.push(high / 0.77); else if (/^[acegmnopqrsuvwxyz]+[.,;:]?$/.test(w.text)) low.push(high / 0.52);
      }
      return { l, up: median(up), low: median(low) };
    });
    const both = seen.filter((s) => s.up && s.low), small = median(both.map((s) => s.low / s.up)) || 1, known = seen.map((s) => ({ ...s, size: s.up || s.low / small })), engine = median(known.filter((s) => s.size).map((s) => s.size / s.l.size)) || 1;
    return known.map(({ l, size }) => ({ ...l, even: size || l.size * engine }));
  }

  /** In a photo taken at an angle the near side of the page has bigger letters. This takes that slant away. */
  function flatten(lines, w, h) {
    const at = lines.map((l) => ({ l, x: (l.words[0].x0 + l.words[l.words.length - 1].x1) / 2 / w, y: l.foot / h, size: Math.log(l.size), n: l.words.reduce((n, v) => n + v.text.length, 0) }));
    if (at.length < 8) return lines;
    const off = (p, [a, b, c]) => p.size - a - b * p.x - c * p.y, spread = (fit) => median(at.flatMap((p) => Array(Math.ceil(p.n / 8)).fill(Math.abs(off(p, fit)))));
    const level = [median(at.flatMap((p) => Array(Math.ceil(p.n / 8)).fill(p.size))), 0, 0];
    let use = at, fit = level;
    for (let round = 0; round < 6; round++) {
      // Least squares through the lines that are nearest to the last fit: headings drop out.
      const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
      for (const p of use) [1, p.x, p.y].forEach((u, i, v) => { v.forEach((t, j) => { m[i][j] += p.n * u * t; }); m[i][3] += p.n * u * p.size; });
      for (let i = 0; i < 3; i++) {
        m[i][i] += 0.01;
        for (let k = 0; k < 3; k++) if (k !== i) { const q = m[k][i] / m[i][i]; for (let j = i; j < 4; j++) m[k][j] -= q * m[i][j]; }
      }
      fit = m.map((row, i) => row[3] / row[i]);
      use = [...at].sort((a, b) => Math.abs(off(a, fit)) - Math.abs(off(b, fit))).slice(0, Math.ceil(at.length * 0.75));
    }
    if (spread(level) < 0.035 || spread(fit) > spread(level) * 0.6) return lines;
    return at.map((p) => ({ ...p.l, size: Math.exp(level[0] + off(p, fit)) }));
  }

  /** Sizes that differ only a little are one size. Gives a function from a measured size to the real one. */
  function sizesOf(lines) {
    const bins = new Map(), key = (size) => Math.round(Math.log(size) / 0.02), sizes = new Map();
    for (const l of lines) bins.set(key(l.size), (bins.get(key(l.size)) || 0) + l.words.reduce((n, w) => n + w.text.length, 0));
    while (bins.size) {
      const start = [...bins][0];
      let best = [start], most = start[1];
      for (const at of bins.keys()) {
        const near = [...bins].filter(([k]) => Math.abs(k - at) <= 5), n = near.reduce((sum, [, count]) => sum + count, 0);
        if (n > most) { most = n; best = near; }
      }
      const size = Math.exp((best.reduce((sum, [k, n]) => sum + k * n, 0) / most) * 0.02);
      for (const [k] of best) { sizes.set(k, size); bins.delete(k); }
    }
    return (size) => sizes.get(key(size));
  }

  /** Bold words have thicker strokes than the words around them. */
  function markBold(lines) {
    const words = lines.flatMap((l) => l.words.filter((w) => letters(w.text) > 2 && w.stroke > 0).map((w) => ({ w, l })));
    for (const l of lines) {
      const same = words.filter((o) => o.l.even === l.even);
      if (same.length < 12) continue;
      const around = same.map((o) => ({ far: Math.abs(o.w.y1 - l.words[0].y1), stroke: o.w.stroke, x: o.w.x0 })).sort((a, b) => a.far - b.far).slice(0, 40);
      for (const w of l.words) w.thick = w.stroke / median(around.map((o) => o.stroke));
      const long = l.words.filter((w) => letters(w.text) > 2), all = long.reduce((n, w) => n + w.thick * w.text.length, 0) / Math.max(1, long.reduce((n, w) => n + w.text.length, 0));
      if (long.length && all > 1.15 && long.every((w) => w.thick > 1.08)) { for (const w of l.words) w.bold = true; continue; }
      for (const w of long) w.bold = w.thick > 1.18;
      // Short words between two bold ones, and what is joined to one, are bold too.
      l.words.forEach((w, i) => { if (letters(w.text) < 3) w.bold = Boolean((l.words[i - 1] || {}).bold && (l.words[i + 1] || {}).bold && /[\p{L}\p{N}]/u.test(w.text)); });
    }
  }

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  /** "Il." and "HI." are misread roman numbers, "4," is a misread "4.", and a "|" is a capital I, as is the l of "llocos" and "ln".
   *  `numbers` are those in front of the other lines. */
  function mend(text, first, tall, numbers) {
    if (text === '|' && tall) return text; // "Lesson 4 | Biology"
    if (first && /^[IiLlH1|!VX]{2,5}[.,]$/.test(text) && !/^\d{1,2}[.,]$/.test(text)) {
      const number = text.slice(0, -1).replace(/H/g, 'II').replace(/[iLl1|!]/g, 'I');
      if (ROMAN.includes(number)) return `${number}.`;
    }
    if (first && /^(?:\d{1,2}|[A-Z]),$/.test(text)) return `${text.slice(0, -1)}.`;
    // "S." after "4." is a "5.", but "S. Freud" is not.
    const like = { S: 5, Z: 2 }[text[0]];
    if (first && like && /^.[.)]$/.test(text) && (numbers.has(like - 1) || numbers.has(like + 1))) return like + text[1];
    // An f leans over the space behind it: "ofcreating". One apostrophe can be read as two.
    return text.replace(/['\u2018\u2019]{2}(?=\p{L})/gu, '\u2019').replace(/^\|(?=$|\p{Ll}|['\u2019])/u, 'I').replace(/^(["'\u201c\u2018(]?)l(?=[bcdfghjkmnpqrstvwxz]|l(?!anos?\b|amas?\b|anero)[a-z])/, '$1I').replace(/^([Oo]f)(?!f|t(?:en|times|$))(?=\p{Ll}{2})/u, '$1 ');
  }

  /** Pages from js/reading/words.js (`tools.readPage`) as pages for `Isk.readPages`. */
  Isk.scannedPages = function (reads) {
    const pages = reads.map((r) => {
      const k = 600 / Math.min(r.w, r.h); // as if every page were 600 points wide
      const grids = gridsOf(r.cells || []), boxes = grids.flatMap((g) => g.boxes), onPage = (b) => ({ ...b, x0: b.x0 * k, y0: b.y0 * k, x1: b.x1 * k, y1: b.y1 * k });
      return { w: r.w * k, h: r.h * k, k, grids: grids.map((g) => ({ ...onPage(g), boxes: g.boxes.map(onPage) })), lines: flatten(real(measure(r.lines.flatMap((l) => byCell(l, boxes)))), r.w, r.h).map((l) => ({ ...l, size: l.size * k * 1.1 })) };
    });
    const even = sizesOf(pages.flatMap((p) => p.lines)), full = median(pages.map((p) => p.lines.length)) > 21;
    // A slide has few and short lines.
    const long = median(pages.map((p) => Math.max(0, ...p.lines.map((l) => l.words.reduce((n, w) => n + w.text.length + 1, 0)))));
    return pages.map(({ w, h, k, grids, lines }) => {
      const items = [];
      for (const l of lines) l.even = even(l.size);
      markBold(lines);
      const signs = lines.map((l) => signOf(l, l.even / k / 1.1)), numbers = new Set(lines.map((l) => parseInt(l.words[0].text, 10)));
      for (const [n, l] of lines.entries()) {
        const a = l.words[0], last = l.words.length - 1, foot = (x) => (l.foot + (x - a.x0) * l.slope) * k;
        const bullet = signs[n] > 1 || (signs[n] && lines.some((o, i) => i !== n && signs[i] && Math.abs(o.words[0].x0 - a.x0) < l.size / k * 0.4));
        if (l.dot >= 0 && !bullet) items.push({ text: '\u2022', x: l.dot * k, y: foot(l.dot), w: l.even * 0.3, size: l.even, symbol: true, bold: false, cell: l.cell });
        // Part of a bullet can stick to the first word as a quote that never ends.
        const text = (v, i) => (i === (bullet ? 1 : 0) && /^['"\u2018\u201c]\p{L}/u.test(v.text) && !l.words.some((o) => /['"\u2019\u201d]\W*$/.test(o.text)) ? v.text.slice(1) : v.text);
        l.words.forEach((v, i) => items.push({ text: (i || !bullet ? mend(text(v, i), !i, high(v) > l.even / k * 0.8, numbers) : '\u2022') + (i < last ? ' ' : ''), x: v.x0 * k, y: foot(v.x0), w: (v.x1 - v.x0) * k, size: l.even, bold: Boolean(v.bold), symbol: Boolean(!i && bullet), cell: l.cell }));
      }
      return { w, h, items, grids, scan: true, slide: w > h * 1.15 && !full && long < 85 };
    });
  };
})(globalThis.Isk = globalThis.Isk || {});
