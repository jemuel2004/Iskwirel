/* Turns words placed on a page back into headings, bullets, paragraphs and tables.
 *
 * A PDF, or a picture that was read, only says which words are where. This finds
 * the lines, the columns and the order of reading, and gives the same blocks as
 * js/reading/office.js:
 *   { type: 'head' | 'item' | 'text' | 'row', level, text, lead, marks, bold, marker, cells, page }
 * A row also says if lines are `drawn` around its cells, and if one of them runs across the `whole` table.
 *
 * Input: pages [{ w, h, items: [{ text, x, y, w, size, bold, symbol, turn }] }],
 * where y is the foot of the letters, counted from the top of the page. Pages can
 * also bring the `grids` of lines drawn on them (js/reading/drawn.js, or js/reading/scan.js
 * for a page that was read from a picture).
 */
(function (Isk) {
  'use strict';

  const tidy = (s) => s.replace(/[\s\u00a0\u200b]+/g, ' ').trim();
  const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

  const DOTS = '\u2022\u2023\u25e6\u2043\u2219\u25aa\u25ab\u25cf\u25cb\u25a0\u25a1\u25ba\u25b6\u25b8\u25c6\u25c7\u2756\u27a2\u27a4\u2714\u2713\u2794\u2192\u2605\u2606\u00b7\u00a7\u00d8\u00bb\u203a\ue000-\uf8ff*';
  const BULLET = new RegExp(`^(?:[${DOTS}]+|[-\\u2013\\u2014o](?=\\s))\\s*`);
  const NUMBER = /^\(?(?:(\d{1,2}|[A-Za-z]|[ivxIVX]{2,4})[.)](?=\s|$)|(\d{1,2})[.)](?=\p{Lu}\p{Ll}))\s*/u;
  // A line that ends like this goes on in the next one.
  const OPEN = /(?:[,\-\u2013(&/]|\b(?:a|an|the|of|in|on|at|to|for|from|by|with|and|or|nor|but|that|which|who|as|is|are|was|were|be|than|into|its|their|his|her|this|these|between|ang|ng|sa|mga|ay|at|na|si|ni|kay|o|para|ito))$/i;
  const ENDED = /[.!?:;]["\u201d\u2019')\]]*(?:\u2060[\d,]+)?$/;

  /* ------------------------------------------------------------------ */
  /* Words into lines                                                    */
  /* ------------------------------------------------------------------ */

  /** The page the right way up, without words that are turned against the rest. */
  function upright({ w, h, items }) {
    const quarter = (t) => (((Math.round((t || 0) / (Math.PI / 2)) % 4) + 4) % 4), count = [0, 0, 0, 0];
    const straight = items.filter((i) => i.text.trim() && i.size > 0 && Math.abs((i.turn || 0) - Math.round((i.turn || 0) / (Math.PI / 2)) * (Math.PI / 2)) < 0.12);
    for (const i of straight) count[quarter(i.turn)] += i.text.length;
    const q = count.indexOf(Math.max(...count));
    const put = [(i) => [i.x, i.y], (i) => [i.y, w - i.x], (i) => [w - i.x, h - i.y], (i) => [h - i.y, i.x]][q];
    const all = straight.filter((i) => quarter(i.turn) === q).map((i) => { const [x, y] = put(i); return { ...i, x, y }; });
    const [wide, tall] = q % 2 ? [h, w] : [w, h];
    return { w: wide, h: tall, items: all.filter((i) => i.x > -5 && i.y > -5 && i.x < wide && i.y < tall + 5) };
  }

  /** Words on one line, small raised or lowered ones included. */
  function rowsOf(items) {
    const rows = [];
    for (const i of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
      let best = null, far = Infinity;
      for (let k = rows.length - 1; k >= 0 && k > rows.length - 9; k--) {
        const r = rows[k], big = Math.max(r.size, i.size), off = Math.abs(r.y - i.y);
        const close = off < big * 0.25 || (off < big * 0.5 && Math.min(r.size, i.size) < big * 0.85 && r.items.some((j) => Math.max(j.x, i.x) - Math.min(j.x + j.w, i.x + i.w) < big * 0.3));
        if (close && off < far) { best = r; far = off; }
      }
      if (!best) { rows.push({ y: i.y, size: i.size, items: [i] }); continue; }
      if (i.size > best.size * 1.1) Object.assign(best, { y: i.y, size: i.size });
      best.items.push(i);
    }
    // "2nd": raised letters come before the line in which they stand, and a dot at its start may have opened that line.
    const gap = (i, j) => Math.max(j.x, i.x) - Math.min(j.x + j.w, i.x + i.w);
    for (const r of [...rows]) {
      // Pieces side by side, "[", "31" and "]", go together. Something else may stand at the same height: the text of a box.
      const chains = [];
      for (const i of [...r.items].sort((a, b) => a.x - b.x)) { const last = chains[chains.length - 1]; if (last && gap(i, last[last.length - 1]) < i.size * 0.3) last.push(i); else chains.push([i]); }
      for (const chain of chains.filter((c) => c.length < 16 && !c.some((i) => /_{2}/.test(i.text)))) {
        // In "HCO3" with its charge the sign stands right above the number, and so a little higher.
        const sign = /^\d?[+\u2212\u2013-]$|^\d$/.test(chain.map((i) => i.text.trim()).join('')), high = sign && !/^\d$/.test(chain[0].text.trim());
        const home = rows.find((b) => b !== r && Math.abs(chain[0].y - b.y) < b.size * (high ? 0.75 : 0.5) && [chain[0], chain[chain.length - 1]].some((i) => b.items.some((j) => gap(i, j) < j.size * (sign && i.x < j.x ? 0.5 : 0.3) && chain.every((c) => c.size < j.size * 0.85))) && chain.every((c) => b.items.every((j) => (sign && j.size < b.size * 0.85) || gap(c, j) > -b.size * 0.15)));
        if (home) { home.items.push(...chain); r.items = r.items.filter((i) => !chain.includes(i)); }
      }
    }
    for (let k = rows.length - 1; k >= 0; k--) if (!rows[k].items.length) rows.splice(k, 1);
    return rows;
  }

  const isSign = (i) => /^(?:\d{1,2}|[+\u2212\u2013-])$/.test(i.text.trim());
  /** Lines are cut where a wide gap could be the space between two columns. */
  function linesOf(rows, slides) {
    const lines = [];
    for (const row of rows) {
      let line = null;
      // Of a number and a sign above each other the number comes first: "HCO3" and then its charge.
      for (const i of row.items.sort((a, b) => (Math.abs(a.x - b.x) < 0.5 && isSign(a) && isSign(b) ? b.y - a.y : a.x - b.x))) {
        const last = line && line.items[line.items.length - 1];
        // Some programs make letters bold by printing them twice.
        if (last && last.text === i.text && Math.abs(last.x - i.x) < i.size * 0.15) { last.bold = true; continue; }
        const gap = last ? i.x - line.x1 : 0, only = line && line.items.length === 1 && isMarker(last), em = last && Math.max(last.size, i.size) > Math.min(last.size, i.size) * 1.3 ? Math.min(last.size, i.size) : i.size;
        if (!line || gap > em * (only ? 5 : 0.65) || i.cell !== line.cell) lines.push(line = { x0: i.x, x1: i.x + i.w, y: row.y, items: [], cell: i.cell });
        line.items.push({ ...i });
        line.x1 = Math.max(line.x1, i.x + i.w);
      }
    }
    return lines.map((line) => finish(line, slides)).filter((l) => l.text);
  }
  const isMarker = (i) => i.symbol || new RegExp(`^[${DOTS}\\-\\u2013\\u2014o]$`).test(i.text.trim()) || new RegExp(NUMBER.source + '$', 'u').test(i.text.trim());

  const NOTE = '\u2060'; // stands in front of the number of a note, and nobody sees it
  const MEASURE = /(?:inch(?:es)?|feet|foot|yards?|miles?|met(?:er|re)s?|seconds?|\b(?:sec|min|mol|rad|sine?|cos(?:ine)?|tan|log|radius|side|length))$/i;
  /** Joins the pieces of a line, putting spaces where there were gaps. */
  function finish(line, slides) {
    const runs = [], sizes = new Map();
    let end = null, text = '', big = null;
    for (const i of line.items) {
      // "non-repudiation" with a small raised 1 points to a note, but "mass \u00d7 velocity" with a small raised 2 is a formula.
      const note = big && /^\d{1,2}(?:,\d{1,2})*$/.test(i.text.trim()) && i.size < big.size * 0.85 && big.y - i.y > big.size * 0.12 && i.x - end < big.size * 0.2 && /\p{Ll}{3}[.,;:)"\u201d]?$/u.test(text) && !MEASURE.test(text) && !/[=\u00d7\u00f7*^\u221a][^.;:]*$/.test(text);
      if (note && slides) { end = i.x + i.w; continue; } // a slide leaves out its small print
      if (!note) big = i;
      const words = note ? NOTE + i.text.trim() : i.symbol && i.text.trim().length === 1 && !text ? '\u2022' : i.text, space = end !== null && i.x - end > i.size * (/\p{L}-$/u.test(text) && /^\p{L}/u.test(words) ? 0.4 : 0.14) && !/\s$/.test(text) && !/^\s/.test(words);
      if (runs.length && runs[runs.length - 1].bold === Boolean(i.bold)) runs[runs.length - 1].text += (space ? ' ' : '') + words;
      else runs.push({ text: (space ? ' ' : '') + words, bold: Boolean(i.bold) });
      text += (space ? ' ' : '') + words;
      sizes.set(i.size, (sizes.get(i.size) || 0) + words.trim().length);
      end = i.x + i.w;
    }
    // "C H A P T E R" is one word.
    const spaced = /(?:^|\s)(?:\p{L} ){4,}\p{L}(?=\s|$)/u;
    if (spaced.test(text)) for (const r of runs) r.text = r.text.replace(new RegExp(spaced, 'gu'), (s) => (/^\s/.test(s) ? ' ' : '') + s.replace(/\s/g, ''));
    const size = [...sizes].sort((a, b) => b[1] - a[1])[0][0];
    return { ...line, runs, size, text: tidy(runs.map((r) => r.text).join('')), bold: runs.every((r) => r.bold || !/[\p{L}\p{N}]/u.test(r.text)) && runs.some((r) => r.bold) };
  }

  /** In text spread to both edges some gaps are only wide spaces: the lines around run across them. */
  function heal(lines) {
    const rows = [];
    for (const l of [...lines].sort((a, b) => a.y - b.y || a.x0 - b.x0)) { const r = rows[rows.length - 1]; if (r && Math.abs(r[0].y - l.y) < l.size * 0.25) r.push(l); else rows.push([l]); }
    for (const row of rows) row.sort((a, b) => a.x0 - b.x0);
    /** 1 when a row runs across a gap, -1 when it is parted there too, 0 when it says nothing. */
    const says = (row, from, to) => (row.some((l) => l.x0 < from - 2 && l.x1 > to + 2) ? 1 : row.some((l, i) => i && row[i - 1].x1 <= to + 1 && l.x0 >= from - 1 && Math.min(l.x0, to) - Math.max(row[i - 1].x1, from) > 0) ? -1 : 0);
    const asks = (at, step, from, to) => { for (let k = at + step; rows[k] && Math.abs(rows[k][0].y - rows[at][0].y) < rows[at][0].size * 5; k += step) { const s = says(rows[k], from, to); if (s) return s; } return 0; };
    /** Pieces that begin and end exactly where a line near them does are one line of the same narrow text: "Hong   Kong,   though   fighting". */
    const filled = (row, at) => {
      const all = new Set();
      for (const step of [-1, 1]) for (let k = at + step; rows[k] && Math.abs(rows[k][0].y - row[0].y) < row[0].size * 6; k += step) for (const l of rows[k]) {
        const from = l.text.length > 24 ? row.findIndex((p) => Math.abs(p.x0 - l.x0) < 1.5) : -1, to = from < 0 ? -1 : row.findIndex((p, i) => i > from && Math.abs(p.x1 - l.x1) < 1.5);
        if (to > 0 && row.slice(from + 1, to + 1).every((p, i) => p.x0 - row[from + i].x1 < p.size * 3.2 && p.cell === row[from].cell)) for (let i = from; i < to; i++) all.add(i);
      }
      return all;
    };
    /** Words with the very same gap between them, as in "one   of   them   to   another", are a line that was spread, unless they stand in columns. */
    const spread = (row, at, all) => {
      const near = rows.slice(Math.max(0, at - 4), at + 5).filter((r) => r !== row && Math.abs(r[0].y - row[0].y) < row[0].size * 6);
      const inColumn = (p) => near.filter((r) => r.some((l) => Math.abs(l.x0 - p.x0) < 1)).length >= Math.min(2, near.length || 1);
      for (let i = 0, j; i < row.length - 1; i = j) {
        const gap = row[i + 1].x0 - row[i].x1, like = (p) => p.cell === row[i].cell && Math.abs(p.size - row[i].size) < 0.6;
        for (j = i + 1; j < row.length - 1 && Math.abs(row[j + 1].x0 - row[j].x1 - gap) < Math.max(0.8, gap * 0.06); j++);
        const words = row.slice(i, j + 1), after = words.slice(1);
        if (words.length > 3 && gap < row[i].size * 2.4 && words.every(like) && after.filter((p) => /^\p{Ll}/u.test(p.text)).length > 1 && after.filter(inColumn).length <= after.length / 2) for (let k = i; k < j; k++) all.add(k);
      }
      return all;
    };
    return rows.flatMap((row, at) => {
      const sure = row.length > 1 ? spread(row, at, filled(row, at)) : new Set(), gaps = row.slice(1).map((l, i) => l.x0 - row[i].x1), mid = median(gaps), even = gaps.length > 2 && mid < row[0].size * 2.5 && gaps.every((g) => Math.abs(g - mid) < mid * 0.3);
      const joined = row.slice(1).map((b, i) => {
        if (sure.has(i)) return true;
        const a = row[i], gap = gaps[i], near = [asks(at, -1, a.x1, b.x0), asks(at, 1, a.x1, b.x0)];
        if (Math.max(a.size, b.size) > Math.min(a.size, b.size) * 1.3 || a.cell !== b.cell) return false;
        if ((even && !(near.includes(-1) && Math.max(a.size, b.size) > Math.min(a.size, b.size) * 1.06)) || (gap < a.size * 1.6 && (/^[-\u2013\u2014=:]/.test(b.text) || /[-\u2013\u2014=]$/.test(a.text)))) return true;
        return !near.includes(-1) && gap < a.size * (near.includes(1) ? 3 : 1.5);
      });
      const out = [row[0]];
      joined.forEach((yes, i) => { const a = out[out.length - 1], b = row[i + 1]; if (yes) out[out.length - 1] = finish({ x0: a.x0, x1: b.x1, y: a.y, items: [...a.items, ...b.items], cell: a.cell }); else out.push(b); });
      return out;
    });
  }

  /* ------------------------------------------------------------------ */
  /* What is on every page                                               */
  /* ------------------------------------------------------------------ */

  const PAGE_NO = /^[-\u2013\u2014|\s]*(?:(?:page|pahina|p\.|slide)\s*[|:]?\s*)?(?:\d{1,4}|[ivxl]{1,6})(?:\s*(?:of|\/|\|)\s*\d{1,4})?(?:\s*\|?\s*(?:page|pahina))?[-\u2013\u2014|\s]*$/i;

  /** Takes away page numbers and the names that run along the top or the foot of every page. */
  function dropRunning(sheets, body) {
    const seen = new Map(), key = (l) => l.text.toLowerCase().replace(/\d+/g, '#').replace(/[^\p{L}#]+/gu, ' ').trim();
    const edge = (s, l) => (l.y < s.h * 0.12 && l.size <= body * 1.1 ? 'top' : l.y > s.h * 0.86 ? 'foot' : '');
    for (const s of sheets) for (const k of new Set(s.lines.filter((l) => edge(s, l)).map((l) => edge(s, l) + key(l)))) seen.set(k, (seen.get(k) || 0) + 1);
    const often = sheets.length < 3 ? 2 : Math.max(3, Math.ceil(sheets.length * 0.25));
    const small = (s, l) => (s.w > s.h ? l.y > s.h * 0.9 && l.size < body * 0.7 : (l.y < s.h * 0.08 || l.y > s.h * 0.92) && l.size < body * 0.86);
    for (const s of sheets) if (s.lines.length > 3 && s.w < s.h) { const low = s.lines.reduce((a, l) => (l.y > a.y ? l : a)); if (/^\d{1,4}$/.test(low.text) && low.y > s.h * 0.75 && !(low.cell >= 0)) s.lines = s.lines.filter((l) => l !== low); }
    // The name of the school in large letters on top of every page is no heading.
    const stands = (l) => `${key(l)} ${Math.round(l.y / 4)} ${Math.round(l.x0 / 4)}`, always = new Map(), onTop = (s, l) => l.y < s.h * 0.12 && key(l) && !(l.cell >= 0);
    if (sheets.length > 5) for (const s of sheets) for (const k of new Set(s.lines.filter((l) => onTop(s, l)).map(stands))) always.set(k, (always.get(k) || 0) + 1);
    for (const s of sheets) s.lines = s.lines.filter((l) => !(onTop(s, l) && always.get(stands(l)) >= Math.max(5, sheets.length * 0.6)));
    for (const s of sheets) s.lines = s.lines.filter((l) => { const at = edge(s, l); return !at || !((PAGE_NO.test(l.text) || small(s, l)) && !(l.cell >= 0) || (key(l) && seen.get(at + key(l)) >= often)); });
  }

  /* ------------------------------------------------------------------ */
  /* Columns                                                             */
  /* ------------------------------------------------------------------ */

  const over = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const listed = (l) => BULLET.test(l.text) || NUMBER.test(l.text);

  /** Parts of a page, in the order they are read. Text in two columns is parted before anything else is looked at. */
  function zonesOf(lines, deep = 0) {
    const all = [...lines].sort((a, b) => a.y - b.y || a.x0 - b.x0), x0 = Math.min(...all.map((l) => l.x0)), x1 = Math.max(...all.map((l) => l.x1));
    let best = null;
    // A column starts where many lines start.
    for (const x of new Set(all.map((l) => Math.round(l.x0)))) {
      if (deep > 2 || x < x0 + (x1 - x0) * 0.2 || all.filter((l) => Math.abs(l.x0 - x) < 4).length < 4) continue;
      const bands = [[]];
      for (const l of all) if (l.x0 < x - 3 && l.x1 > x - l.size * 0.3) bands.push([l], []); else bands[bands.length - 1].push(l);
      const parts = [];
      let count = 0;
      for (const band of bands) {
        const sides = [band.filter((l) => l.x0 < x - 3), band.filter((l) => l.x0 >= x - 3)], [left, right] = sides, tall = Math.min(...[left, right].map((s) => (s.length ? s[s.length - 1].y - s[0].y : 0)));
        const both = Math.min((left[left.length - 1] || { y: 0 }).y, (right[right.length - 1] || { y: 0 }).y) - Math.max((left[0] || { y: 0 }).y, (right[0] || { y: 0 }).y);
        // Only lines that have something beside them count, so a small table under a list stays a table.
        const near = sides.map((s, i) => s.filter((l) => sides[1 - i].length && l.y > sides[1 - i][0].y - l.size && l.y < sides[1 - i][sides[1 - i].length - 1].y + l.size)), text = (s) => s.length > 3 && (s.reduce((n, l) => n + l.text.length, 0) / s.length > 24 || s.filter(listed).length > 1);
        if (near.every(text) && both > tall * 0.5) { parts.push(left, right); count += band.length; } else if (parts.length && parts[parts.length - 1].wide) parts[parts.length - 1].push(...band); else parts.push(Object.assign([...band], { wide: true }));
      }
      if (count && (!best || count > best.count)) best = { count, parts };
    }
    return best ? best.parts.filter((p) => p.length).flatMap((p) => zonesOf(p, deep + 1)) : [all];
  }

  /* ------------------------------------------------------------------ */
  /* Tables                                                              */
  /* ------------------------------------------------------------------ */

  /** Paragraphs of a cell in one text. When they are entries ("Branding", "Packaging") and no sentences, each gets a dot. */
  Isk.inEntries = function (texts) {
    const all = [];
    for (const t of texts.map(tidy).filter(Boolean)) if (all.length && !BULLET.test(t) && !(/[\p{L}\p{N})\]"\u201d]$/u.test(all[all.length - 1]) && !OPEN.test(all[all.length - 1]))) all[all.length - 1] = glue(all[all.length - 1], t); else all.push(t);
    if (all.length < 4 && all.every((t, i) => /^[\p{L}-]+$/u.test(t) && (!i || /^\p{Ll}/u.test(t)))) return all.join(' '); // "source" / "address" in a narrow column
    return all.length > 1 && !all.slice(1).some((t) => BULLET.test(t) && !BULLET.test(all[0])) ? all.map((t) => `\u2022 ${t.replace(BULLET, '')}`).join(' ') : all.join(' ');
  };

  /** What stands in a cell. An entry of its own has more space above it, or comes after a line that ends early. */
  function cellText(lines, box) {
    const foot = lines.map((l) => median(l.items.flatMap((i) => Array(i.text.length).fill(i.y)))), gaps = foot.map((y, i) => (i ? y - foot[i - 1] : 0)), real = gaps.filter((g, i) => g > lines[i].size * 0.9).sort((a, b) => a - b), kinds = real.filter((g, i) => !i || g > real[i - 1] * 1.08), entries = [];
    // Lists have two kinds of spaces, in a line and after it. With more kinds only the spaces next to one tell.
    const wide = (i) => { const near = kinds.length === 2 ? kinds[0] : Math.min(...[gaps[i - 1], gaps[i + 1]].filter((g) => g > lines[i].size * 0.9)); return near < Infinity && gaps[i] > near * 1.2; };
    lines.forEach((l, i) => {
      const p = lines[i - 1], word = l.text.split(' ')[0].length / Math.max(1, l.text.length) * (l.x1 - l.x0), early = p && p.x1 + word + p.size < box.x1 - Math.max(0, Math.min(p.x0 - box.x0, p.size)) && /^[\p{Lu}\d]/u.test(l.text);
      if (!p || early || wide(i) || BULLET.test(l.text)) entries.push(l.text); else entries[entries.length - 1] = glue(entries[entries.length - 1], l.text);
    });
    return Isk.inEntries(entries);
  }

  /** The rows of a table with lines: { cells, whole }. Columns that never start in the same row are one: the head often does not stand exactly over its column. `whole`: one cell runs across all of them. */
  function cellsOf({ rows, boxes }, text) {
    const starts = (r, c) => Boolean(r[c] && r[c].first), columns = [];
    for (let c = 0; c < rows[0].length; c++) { const last = columns[columns.length - 1]; if (c > 1 && !rows.some((r) => starts(r, c) && last.some((k) => starts(r, k)))) last.push(c); else columns.push([c]); }
    return rows.map((r) => { const at = columns.map((list) => r[list.find((c) => starts(r, c))]), rest = [...new Set(r.slice(1).filter(Boolean).map((c) => c.i))]; return { cells: at.map((c) => (c ? text.get(c.i) : '')), whole: columns.length > 2 && rest.length === 1 && rest[0] !== (r[0] || {}).i }; });
  }

  /** The parts of a page that are read one after the other. A table with lines is one of them; when its cells hold whole texts, each cell is. */
  function partsOf(lines, grids) {
    const parts = [];
    let rest = lines;
    for (const g of grids) {
      const inside = (i) => rest.filter((l) => l.cell === i).sort((a, b) => a.y - b.y || a.x0 - b.x0), text = new Map(g.boxes.map((b) => [b.i, cellText(inside(b.i), b)])), all = g.boxes.flatMap((b) => inside(b.i));
      if (all.length < 3) continue;
      const long = (list) => { const full = list.map((c) => (c ? text.get(c.i).length : 0)).filter(Boolean); return full.reduce((sum, n) => sum + n, 0) / Math.max(1, full.length); };
      rest = rest.filter((l) => !all.includes(l));
      if (long(g.rows.map((r) => r[0])) < 90 && long(g.rows.flatMap((r) => r.slice(1))) < 320) {
        const rows = cellsOf(g, text).map((made, n) => { const mine = all.filter((l) => g.rows[n].some((c) => c && c.i === l.cell)); return { ...made, bold: mine.length > 0 && mine.every((l) => l.bold) }; }).filter((r) => r.cells.some(Boolean));
        rest.push({ x0: g.x0, x1: g.x1, y: g.y0, end: g.y1, size: median(all.map((l) => l.size)), text: '', rows, drawn: true });
      } else {
        parts.push(rest.filter((l) => l.y < g.y0 + 5), ...g.boxes.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0).map((b) => all.filter((l) => l.cell === b.i)));
        rest = rest.filter((l) => l.y >= g.y0 + 5);
      }
    }
    return [...parts, rest].filter((p) => p.length);
  }

  /** The words in a drawing are short and stand all over the place. They say little without it. */
  function withoutLabels(lines, body, h) {
    const bits = lines.filter((l) => !l.rows && !listed(l) && l.text.split(' ').length < 5 && l.text.length < 30 && (l.size < body * 1.3 || l.y > h * 0.3)), places = (at) => bits.reduce((seen, l) => (seen.some((x) => Math.abs(x - at(l)) < l.size) ? seen : [...seen, at(l)]), []).length;
    return bits.length > 4 && bits.length > lines.length * 0.5 && places((l) => l.x0) > 2 && places((l) => (l.x0 + l.x1) / 2) > 2 ? lines.filter((l) => !bits.includes(l)) : lines;
  }

  /** Rows of short texts that stand under each other become one table. */
  function takeTables(all, scan) {
    const at = all.findIndex((l) => l.rows);
    if (at >= 0) return [...takeTables(all.slice(0, at), scan), all[at], ...takeTables(all.slice(at + 1), scan)];
    const rows = [], out = [], lines = all;
    for (const l of lines) { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - l.y) < l.size * 0.5) r.lines.push(l); else rows.push({ y: l.y, lines: [l] }); }
    for (let i = 0; i < rows.length;) {
      let cols = null, end = i, last = i;
      for (let j = i; j < rows.length; j++) {
        const row = rows[j], next = columnsWith(cols, row.lines);
        if (!next || (j > i && row.y - rows[j - 1].y > row.lines[0].size * 4.5) || (!cols && row.lines.length < 2)) break;
        cols = next; end = j;
        if (row.lines.length > 1) last = j;
      }
      const part = cols && end > i ? rows.slice(i, trailing(rows, last, end, cols) + 1) : [], cells = part.flatMap((r) => r.lines);
      if (part.length && isBesideText(cells, cols)) { out.push(...cells); i += part.length; continue; }
      const made = part.filter((r) => r.lines.length > 1).length > 1 && !isProse(part, cells, cols) ? tableOf(cells, cols) : null, table = made && scan ? withoutLines(made) : made;
      if (table) { out.push(table); i += part.length; } else out.push(...rows[i++].lines);
    }
    return out;
  }

  /** The rows of a real table have something in most places, above all a name in front. Labels in a drawing do not. */
  const isFull = ({ rows }) => { const all = rows.flatMap((r) => r.cells); return rows.length > 2 && rows[0].cells.length > 1 && all.filter(Boolean).length > all.length * 0.6 && rows.filter((r) => r.cells[0]).length > rows.length * 0.6; };
  /** The lines between the columns of a small table can be read as "I", "1" or "|". */
  function withoutLines(table) {
    const keep = table.rows[0].cells.map((_, c) => { const all = table.rows.map((r) => r.cells[c]).filter(Boolean); return !all.every((t) => /^[|IiLl1!\][jJ]{1,2}$/.test(t)) || (all.length > table.rows.length * 0.7 && all.every((t) => t === '1')); });
    const made = { ...table, rows: table.rows.map((r) => ({ ...r, cells: r.cells.filter((_, c) => keep[c]) })).filter((r) => r.cells.some(Boolean)) };
    return isFull(made) ? made : null;
  }

  /** Columns after adding a row, or null when the row runs across two of them. */
  function columnsWith(cols, lines) {
    let list = (cols || []).map((c) => ({ ...c }));
    for (const l of lines) {
      const hit = list.filter((c) => over(c, l) > -l.size * 0.4);
      if (hit.length > 1) return null;
      if (hit.length) { hit[0].x0 = Math.min(hit[0].x0, l.x0); hit[0].x1 = Math.max(hit[0].x1, l.x1); }
      else if (cols && lines.length < 2) return null;
      else list.push({ x0: l.x0, x1: l.x1 });
    }
    list = list.sort((a, b) => a.x0 - b.x0);
    return list.length > 1 && list.every((c, i) => !i || c.x0 - list[i - 1].x1 > 0) && list.length < 9 ? list : null;
  }

  /** Single lines after the last full row belong to it only while they follow closely, in a later column. */
  function trailing(rows, last, end, cols) {
    let at = last;
    while (at < end && rows[at + 1].y - rows[at].y < rows[at + 1].lines[0].size * 1.7 && over(rows[at + 1].lines[0], cols[0]) < 0) at++;
    return at;
  }

  /** A text that runs beside a list of names, such as the box of a web page: its lines go on in the middle of a sentence where something new begins beside them. */
  function isBesideText(cells, cols) {
    const [text, ...others] = cols.map((c) => cells.filter((l) => over(l, c) > 0)), rest = others.flat(), long = (list) => list.reduce((n, l) => n + l.text.length, 0) / Math.max(1, list.length);
    const inside = text.filter((l, i) => i && /^\p{Ll}/u.test(l.text) && !ENDED.test(text[i - 1].text)), beside = inside.filter((l) => rest.some((o) => Math.abs(o.y - l.y) < l.size * 0.6 && /^[\p{Lu}\d\u2248]/u.test(o.text)));
    // A printed page often has all lines of a text end at the same place. No column of a table does.
    const edge = Math.max(...text.map((l) => l.x1)), full = text.filter((l) => edge - l.x1 < l.size * 0.12).length;
    return text.length > 3 && rest.length > 1 && long(text) > 28 && long(rest) < 28 && ((inside.length > text.length * 0.3 && beside.length > 1 && beside.length > inside.length * 0.4) || (full > 2 && full > text.length * 0.5));
  }

  /** Two columns of running text, or two lists side by side, are not a table. */
  function isProse(rows, cells, cols) {
    const by = cols.map((c) => cells.filter((l) => over(l, c) > 0));
    if (cells.some((l) => BULLET.test(l.text)) || (cells.filter(listed).length > cells.length * 0.3 && by.filter((list) => list.some(listed)).length > 1)) return true;
    const full = by.map((list, i) => list.filter((l) => l.x1 - l.x0 > (cols[i].x1 - cols[i].x0) * 0.72 && l.text.length > 18).length / list.length);
    const wraps = by.filter((list) => list.filter((l) => /^\p{Ll}/u.test(l.text)).length > list.length * 0.3).length;
    if (rows.length < 5 && wraps === cols.length && by.every((list) => list.length > 1 && list.slice(0, -1).every((l) => l.text.length > 24))) return true; // a few lines beside the words under a picture
    return rows.length > 4 && by.every((list) => list.length > rows.length * 0.6) && (full.every((f) => f > 0.55) || (wraps > 1 && wraps === cols.length && rows.length > 9));
  }

  /** Lines of cells into rows: a clear space marks a new row, or else a new entry in the first column. */
  function tableOf(cells, cols) {
    const lines = [...cells].sort((a, b) => a.y - b.y || a.x0 - b.x0), size = median(lines.map((l) => l.size)), col = (l) => cols.reduce((best, c, i) => (over(l, c) > over(l, cols[best]) ? i : best), 0);
    const gaps = lines.slice(1).map((l, i) => l.y - lines[i].y).filter((g) => g > size * 0.8), low = Math.min(...gaps), spaced = Math.max(...gaps) > low * 1.18;
    const rows = [];
    let before = null;
    for (const l of lines) {
      const c = col(l), gap = before ? l.y - before.y : 0, row = rows[rows.length - 1], start = c === 0 && gap > size * 0.8;
      const goesOn = row && row[0].length && (/^\p{Ll}/u.test(l.text) || OPEN.test(row[0][row[0].length - 1].text));
      if (!row || (spaced ? gap > low * 1.12 : start && !goesOn)) rows.push(cols.map(() => []));
      rows[rows.length - 1][c].push(l);
      before = l;
    }
    if (rows.length < 2) return null;
    const box = { x0: cols[0].x0, x1: cols[cols.length - 1].x1, y: lines[0].y, end: lines[lines.length - 1].y, size };
    return { ...box, rows: rows.map((r) => ({ cells: r.map((c) => c.map((l) => l.text).reduce(glue, '')), bold: r.flat().length > 1 && r.flat().every((l) => l.bold) })) };
  }

  /* ------------------------------------------------------------------ */
  /* The order of reading                                                */
  /* ------------------------------------------------------------------ */

  /** Lines right under each other, in one column. */
  function stacksOf(parts, lead) {
    const stacks = [], under = (p, l) => l.y - (p.end || p.y) > 0 && l.y - (p.end || p.y) < Math.max(2.4, lead * 1.5) * Math.max(l.size, p.size) && over(p, l) > Math.min(p.x1 - p.x0, l.x1 - l.x0) * 0.4;
    const beside = (l) => parts.some((o) => o !== l && Math.abs(o.y - l.y) < l.size * 0.5);
    for (const l of parts) {
      const above = stacks.filter((s) => !s.done && !l.rows && under(s.last, l)), s = above.length === 1 ? above[0] : null;
      // A line over two columns ends its own stack, so both columns come after it.
      const split = s && parts.some((o) => o !== l && Math.abs(o.y - l.y) < l.size * 0.5 && under(s.last, o));
      if (above.length > 1 || split) above.forEach((a) => { a.done = true; });
      if (s && !split && !s.last.rows) { s.lines.push(l); s.last = l; s.x0 = Math.min(s.x0, l.x0); s.x1 = Math.max(s.x1, l.x1); s.end = l.end || l.y; }
      else stacks.push({ x0: l.x0, x1: l.x1, y: l.y - l.size * 0.8, end: l.end || l.y, lines: [l], last: l, done: Boolean(l.rows), alone: !beside(l) });
    }
    return stacks;
  }

  /** What is above comes first; beside each other, the left column comes first. */
  function inOrder(stacks) {
    const before = (a, b) => {
      if (over(a, b) > 0) return a.y < b.y;
      return a.x1 <= b.x0 && !stacks.some((c) => c !== a && c !== b && over(a, c) > 0 && over(b, c) > 0 && c.y > Math.min(a.y, b.y) && c.y < Math.max(a.y, b.y));
    };
    const left = [...stacks].sort((a, b) => a.y - b.y || a.x0 - b.x0), out = [];
    while (left.length) {
      const at = left.findIndex((b) => !left.some((a) => a !== b && before(a, b)));
      out.push(...left.splice(Math.max(0, at), 1));
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Lines into blocks                                                   */
  /* ------------------------------------------------------------------ */

  // A hyphen at the end of a line: "computer-" / "animated" is written with one, "implemen-" / "tation" was only cut in two.
  // The rest of the file tells which it is: its words, and whether it cuts words at the end of a line at all.
  let here = { words: new Set(), cuts: true };
  const PREFIX = /^(?:self|non|well|pre|semi|multi|co|high|low|long|short|mag|nag|pag|ika)$/i, ONE_WORD = /^(?:under|over|with|some|every|there|where|other|back|fore|further|more|never|none|work|data|soft|hard|fire|pass|work|every|after|down|life|time|news|home|head|hand|book|class|house|land|water|foot|frame|key|web)$/;
  const halves = (text, line) => [(text.match(/[\p{L}'\u2019-]+(?=-$)/u) || [''])[0].toLowerCase(), (line.match(/^[\p{L}'\u2019-]+/u) || [''])[0].toLowerCase()];
  /** Does this hyphen belong to the word? null: nobody knows. */
  function belongs(a, b, { words, cuts }) {
    const verb = (w) => Isk.VERBS.all.has(w) || Boolean(Isk.VERBS.fromPast(w)), known = (w) => w.length > 3 && (words.has(w) || verb(w));
    if (/-/.test(a) || words.has(`${a}-${b}`)) return true;
    if (words.has(a + b) || verb(a + b) || (cuts && ONE_WORD.test(a))) return false;
    return PREFIX.test(a) ? !cuts || known(b) : known(a) && known(b) ? true : null;
  }
  function learnWords(lines) {
    const words = new Set(), ends = [], isCut = (l, next) => /\p{L}-$/u.test(l.text) && next && /^\p{Ll}/u.test(next.text);
    lines.forEach((l, i) => {
      const all = l.text.toLowerCase().match(/[\p{L}'\u2019]+(?:-[\p{L}'\u2019]+)*/gu) || [];
      if (isCut(l, lines[i + 1])) { all.pop(); ends.push(halves(l.text, lines[i + 1].text)); }
      if (i && isCut(lines[i - 1], l)) all.shift();
      for (const w of all) words.add(w);
    });
    const sure = ends.map(([a, b]) => belongs(a, b, { words, cuts: false })), kept = sure.filter((x) => x === true).length, long = lines.filter((l) => l.text.length > 30).length;
    return { words, cuts: sure.filter((x) => x === false).length > kept || ends.length - kept > Math.max(2, long * 0.025) };
  }

  /** Adds a line to a text. A word cut in two by a hyphen is made whole again. */
  function glue(text, line) {
    if (!text) return line;
    if (/(?:^|[\s(])(?:\p{Lu}\p{Ll}?\d*)+$/u.test(text) && /^\d?[\u2212+] /u.test(line)) return text + line; // "HCO" and "3" with its charge
    if (/\u00ad$/.test(text)) return text.slice(0, -1) + line;
    if (/\p{L}-$/u.test(text) && /^\p{Ll}/u.test(line)) return (belongs(...halves(text, line), here) ?? !here.cuts) ? text + line : text.slice(0, -1) + line;
    return /\p{L}-$/u.test(text) && /^\p{Lu}/u.test(line) ? text + line : `${text} ${line}`;
  }

  const wraps = (a, b) => /^[\p{Ll})]/u.test(b.text) || (OPEN.test(a.text) && !ENDED.test(a.text));

  /* ------------------------------------------------------------------ */
  /* What stands between the parts of a text                             */
  /* ------------------------------------------------------------------ */

  /**
   * A note at the foot of a page, in smaller letters: "1 If you do not understand it, ...". It is only an aside, so it goes,
   * and with it the small number in the text that points to it.
   */
  function withoutFootnotes(blocks, body) {
    const gone = new Set();
    for (const page of new Set(blocks.map((b) => b.page))) {
      const mine = blocks.filter((b) => b.page === page && b.first), end = Math.max(...mine.filter((b) => b.size > body * 0.9).map((b) => b.last.y)), low = mine.filter((b) => b.size < body * 0.9 && b.first.y > end).sort((a, b) => a.first.y - b.first.y);
      const from = low.findIndex((b) => /^\d{1,2}\s?["\u201c(]?\p{Lu}/u.test(b.first.text));
      if (from < 0) continue;
      for (const note of low.slice(from)) {
        const [n] = note.first.text.match(/^\d{1,2}(?=\s?["\u201c(]?\p{Lu})/u) || [], mark = n && new RegExp(`(\\p{L}{2}|[.,;:!?)"\u201d\u2019])\u2060?${n}(?=[\\s.,;:)"\u201d]|$)`, 'u');
        if (!n) { if (gone.size) gone.add(note); continue; }
        const lone = mine.find((b) => b.text === n && b.size < body * 0.8), at = lone || mine.find((b) => !low.includes(b) && mark.test(b.text));
        if (!at) continue;
        gone.add(note);
        if (lone) gone.add(lone); else at.text = at.text.replace(mark, '$1');
      }
    }
    return blocks.filter((b) => !gone.has(b));
  }

  const FIGURE = /^(?:figure|fig\.?|diagram|illustration|listing|larawan)\s*\d+(?:[.-]\d+)*\s*(?:[.:)\u2013\u2014-]\s*|$)/i, CODE_LINE = /[{};]\s*$|^\/\/|^[{}]/;
  /**
   * "Figure 4.1: Loading": the picture itself is not in a reviewer, so its name goes, and so do the words that stand in it,
   * here and there above its name. A whole sentence under a picture stays.
   */
  function withoutPictures(blocks) {
    const gone = new Set(), full = (b) => ENDED.test(b.text) && b.text.split(' ').length > 5;
    blocks.forEach((b, i) => {
      if (b.type === 'row' || b.title || !FIGURE.test(b.text)) return;
      const says = b.text.replace(FIGURE, ''), bits = [];
      let k = i - 1;
      for (; k >= 0 && blocks[k].page === b.page && blocks[k].type !== 'head' && (blocks[k].type === 'row' || CODE_LINE.test(blocks[k].text) || (!full(blocks[k]) && blocks[k].text.split(' ').length < 14)); k--) bits.push(blocks[k]);
      const words = bits.filter((o) => o.type !== 'row'), code = words.filter((o) => CODE_LINE.test(o.text)).length > words.length * 0.4, places = new Set(words.map((o) => Math.round(o.first.x0 / (o.size * 1.5)))).size;
      if (words.length > 2 && (code || places > 2)) for (const o of bits) gone.add(o);
      if (Isk.isWholeSentence(says.replace(/[.\s]+$/, ''))) Object.assign(b, { type: 'text', level: 0, text: says }); else gone.add(b);
    });
    return blocks.filter((b) => !gone.has(b));
  }

  const BOX = /^(?:asides?|tips?|box|sidebar|did you know|fun facts?|trivia|focus|crux|the crux|warning|caution|alam mo ba)\b/i;
  /**
   * A box at the top of a page can cut a text in two: "... how to implement a context", then "TIP: USE TIME SHARING" with its
   * own text, then "switch, which gives ...". The two halves are joined, and the box waits until this part of the text is over.
   */
  function aroundBoxes(blocks) {
    const out = [], waiting = [], cut = (b) => b.type !== 'row' && b.type !== 'head' && b.text.length > 60 && !ENDED.test(unmarked(b.text));
    /** Where was the text cut that goes on with this block? -1: nowhere. */
    const placeOf = (b) => {
      if (b.type === 'head' || b.type === 'row') return -1;
      const goes = b.type === 'text' && /^\p{Ll}/u.test(b.text) && !/^\S+\(/.test(b.text);
      // The page before ends with a box, in letters of another size: the text goes on above it.
      if (goes && out[out.length - 1].page === b.page - 1) for (let i = out.length - 1; i >= 0 && out[i].page === b.page - 1; i--) {
        const o = out[i], same = o.type !== 'row' && Math.abs(o.size - b.size) < 0.5;
        if (same && cut(o)) return i < out.length - 1 ? i : -1;
        if ((same && o.text.length > 60) || (o.type === 'head' && (o.level || 1) < 9)) break;
      }
      for (let i = out.length - 2; i >= 0 && out.length - i < 40 && b.page - out[i].page < 2; i--) {
        const next = out[i + 1];
        if (out[i].type === 'head' && (out[i].level || 1) < 9) return -1; // a new part of the lesson
        if (next.type !== 'head' || (next.level || 1) < 9 || next.page !== b.page) continue;
        if (goes) { if (out[i].type === 'head') continue; return cut(out[i]) && Math.abs(out[i].size - b.size) < 1 ? i : -1; }
        if (b.type === 'item' && out[i].type === 'item' && BOX.test(next.text) && out[i].page < b.page && out[i].level === b.level && (out[i].marker === '\u2022') === (b.marker === '\u2022') && out.slice(i + 1).every((o) => o.type !== 'item')) return i;
      }
      return -1;
    };
    for (const b of blocks) {
      if (b.type === 'text' && /^\d{1,4}$/.test(b.text)) continue; // the large number of a chapter
      const at = out.length > 2 ? placeOf(b) : -1;
      if (at >= 0) { waiting.push(...out.splice(at + 1)); if (b.type === 'text') { const a = out[at]; a.text = glue(a.text, b.text); a.runs.push({ text: '\n', bold: false }, ...b.runs); a.last = b.last; continue; } }
      if (b.type === 'head' && waiting.length && (b.level || 1) <= (waiting[0].level || 9)) out.push(...waiting.splice(0));
      out.push(b);
    }
    return [...out, ...waiting];
  }

  Isk.readPages = function (pages) {
    const slides = pages.filter((p) => (p.slide === undefined ? p.w > p.h * 1.15 : p.slide)).length > pages.length / 2;
    const sheets = pages.map((p) => { const u = upright(p); return { ...u, grids: p.grids || [], scan: Boolean(p.scan), lines: heal(linesOf(rowsOf(u.items), slides)) }; });
    here = learnWords(sheets.flatMap((s) => s.lines));
    const weigh = (lines, of) => { const n = new Map(); for (const l of lines) n.set(of(l), (n.get(of(l)) || 0) + l.text.length); return [...n].sort((a, b) => b[1] - a[1])[0]; };
    const everything = sheets.flatMap((s) => s.lines), body = (weigh(everything, (l) => Math.round(l.size * 2) / 2) || [12])[0];
    dropRunning(sheets, body);

    // How far lines are apart, and where they turn, is learned from lines that surely go on.
    const sure = [];
    for (const s of sheets) {
      s.lines = s.lines.filter((l) => !/(?:\.\s?){5,}\s*(?:\d+|[ivx]+)?$/.test(l.text)); // a table of contents
      for (const l of s.lines) { const next = s.lines.find((o) => o.y > l.y + l.size * 0.5 && o.y < l.y + l.size * 3 && Math.abs(o.size - l.size) < l.size * 0.1 && over(l, o) > 0); if (next && wraps(l, next)) sure.push({ gap: (next.y - l.y) / l.size, x0: l.x0, x1: l.x1, sheet: s }); }
    }
    const lead = median(sure.map((s) => s.gap)) || 1.25;
    const heads = [...new Set(everything.filter((l) => l.size > body * 1.12).map((l) => Math.round(l.size)))].sort((a, b) => b - a), blocks = [];

    sheets.forEach((s, at) => {
      const page = at + 1, zones = partsOf(s.lines, s.grids).flatMap((part) => zonesOf(part)), own = sure.filter((x) => x.sheet === s), first = blocks.length;
      const stacks = zones.flatMap((zone, n) => inOrder(stacksOf(s.scan ? withoutLabels(takeTables(zone, true), body, s.h) : takeTables(zone), lead)).map((stack) => Object.assign(stack, { zone: n })));
      const gapOf = own.length > 1 ? median(own.map((x) => x.gap)) : lead, left = Math.min(...s.lines.map((l) => l.x0));
      // A box beside the text, in smaller letters: what is bold in it begins no new part of the lesson, and a mere list of names or numbers is left out.
      const sizeOf = (stack) => median(stack.lines.map((l) => l.size)), long = (stack) => stack.lines.reduce((n, l) => n + l.text.length, 0) / stack.lines.length, main = slides ? [] : stacks.filter((o) => !o.lines[0].rows && o.lines.length > 5 && sizeOf(o) > body * 0.95 && long(o) > 28 && o.lines.filter((l, i) => i && /^\p{Ll}/u.test(l.text)).length > 1);
      const isBox = (stack) => stack.lines.every((l) => !l.rows && l.size < body * 0.95) && main.some((o) => o !== stack && (o.x1 < stack.x0 + body || o.x0 > stack.x1 - body) && Math.min(o.end, stack.end) - Math.max(o.y, stack.y) > (stack.end - stack.y) * 0.6);
      let block = null, marks = [], zone = 0;
      for (const stack of stacks) {
        const box = isBox(stack);
        if (box && stack.lines.length > 2 && !stack.lines.some((l) => listed(l) || l.text.length > 34 || /:/.test(l.text)) && long(stack) < 24) continue;
        if (stack.zone !== zone) { marks = []; zone = stack.zone; }
        const turns = (own.length ? own : sure).filter((x) => Math.abs(x.x0 - stack.x0) < stack.last.size * 4 && x.x1 > stack.x0).map((x) => x.x1);
        const beside = stacks.filter((o) => o !== stack && o.x0 >= stack.x1 && o.y < stack.end && o.end > stack.y).map((o) => o.x0 - stack.last.size);
        const limit = turns.length ? Math.max(...turns) : Math.min(s.w - left, ...beside);
        for (const l of stack.lines) {
          if (l.rows) { for (const r of l.rows) blocks.push({ type: 'row', level: 0, text: '', cells: r.cells, bold: r.bold, drawn: Boolean(l.drawn), whole: r.whole, page }); block = null; continue; }
          // "(1) water; (2) air" inside a sentence is not a list, also when a line starts with "(2)".
          const inside = l.text.match(/^\((\d)\)/), mark = inside && block && block.text.includes(`(${inside[1] - 1})`) ? '' : markerOf(l, marks);
          // Lines that end at the very same place are full, also in a narrow column beside a picture.
          const p = block && block.last, straight = p && p.text.length > 24 && stack.lines.filter((o) => Math.abs(o.y - p.y) < p.size * 14 && Math.abs(o.x1 - p.x1) < p.size * 0.12).length > 3;
          if (!mark && block && goesOn(block, l, straight ? Math.min(limit, p.x1) : limit, gapOf, s.w)) { block.runs.push({ text: '\n', bold: l.bold }, ...l.runs); block.text = glue(block.text, l.text); block.bold = block.bold && l.bold; block.last = l; continue; }
          block = { type: 'text', level: 0, text: l.text, runs: [...l.runs], bold: l.bold, size: l.size, x: l.x0, first: l, last: l, page, box };
          if (mark) {
            while (marks.length && marks[marks.length - 1].x > l.x0 + 3) marks.pop();
            if (!marks.length || marks[marks.length - 1].x < l.x0 - 3) marks.push({ x: l.x0 });
            Object.assign(marks[marks.length - 1], { last: mark });
            Object.assign(block, { type: 'item', level: marks.length - 1, marker: mark, text: bare(l.text) });
          } else if (l.x0 < (marks[0] || { x: 0 }).x + 1) marks = marks.length && l.x0 > marks[0].x - 1 && marks[0].last ? marks : [];
          blocks.push(block);
        }
      }
      nameHeads(blocks, first, s, slides);
    });

    /** Does this line belong to the text above it? */
    function goesOn(b, l, limit, usual, across) {
      const p = b.last, gap = l.y - p.y;
      // "Phase C: ..." and then "Phase D: ...": each line begins something new.
      const label = (t) => (t.match(/^(\p{Lu}\p{L}+) (?:\p{Lu}|\d{1,2}|[IVX]{1,4})\b[^:.]{0,16}:/u) || [''])[1];
      if (label(l.text) && label(l.text) === label(b.text)) return false;
      if (Math.abs(l.size - p.size) > p.size * 0.12) return false;
      // A raised or lowered sign pushes the lines apart, so one that clearly goes on may stand a little lower.
      const on = p.text.length > 40 && /^(?:\p{Ll}|\d?[\u2212+] )/u.test(l.text) && !ENDED.test(p.text) && Math.abs(l.x0 - p.x0) < 3;
      const near = gap > 0 && gap < Math.max(usual * (on ? 1.5 : 1.28), 1.18) * p.size && over(p, l) > 0;
      // The next column or page goes on only if the sentence is clearly unfinished.
      if (!near) return b.type !== 'head' && (gap < 0 || p.x1 < l.x0) && /^\p{Ll}/u.test(l.text) && !ENDED.test(p.text) && b.text.length > 40 && l.bold === p.bold;
      if (p.bold !== l.bold && p.bold && !wraps(p, l)) return false;
      if (wraps(p, l)) return true;
      if (b.type === 'item' && l.x0 < b.first.x0 - 2) return false;
      // Right under the text of a bullet, not under the bullet itself.
      const start = b.type === 'item' && b.first.items.length > 1 && isMarker(b.first.items[0]) ? b.first.items[1].x : 0;
      if (start > b.first.x0 + p.size * 0.6 && Math.abs(l.x0 - start) < p.size * 0.3 && !ENDED.test(p.text)) return true;
      const wide = p.x1 - p.x0, middle = Math.abs(p.x0 + p.x1 - l.x0 - l.x1) < p.size && Math.abs(p.x0 - l.x0) > p.size;
      const letter = wide / Math.max(1, p.text.length), word = l.text.split(' ')[0].length * letter;
      if (middle && wide + word < across * 0.88) return false;
      // Beside a picture the lines are shorter, and all of about the same length.
      if (!slides && b.type === 'text' && p.text.length > 42 && !ENDED.test(p.text) && Math.abs(l.x0 - p.x0) < p.size * 0.4 && l.text.length > 24 && p.x1 + word > (b.edge || Math.max(p.x1, l.x1)) - p.size * 0.6 && Math.abs(p.x1 - l.x1) < wide * 0.16) return true;
      const full = p.x1 + word > limit - p.size * 0.3;
      return full && (p.text.length > 24 || (p.size > body * 1.12 && p.text.length > 12)) && !(ENDED.test(p.text) && l.x0 > p.x0 + 2 * p.size);
    }

    /** Sizes, bold letters and capitals tell what a heading is. */
    function nameHeads(list, from, s, slide) {
      const mine = list.slice(from).filter((b) => b.type !== 'row');
      if (slide && mine.length) {
        const big = Math.max(...mine.map((b) => b.size)), rest = median(mine.filter((b) => b.size < big * 0.94).map((b) => b.size)) || big, top = Math.min(...mine.map((b) => b.first.y));
        const title = mine.find((b) => b.size > big * 0.94 && b.text.length < 140 && (b.first.y < s.h * 0.42 || big > rest * 1.25)) || mine.find((b) => b.first.y === top && b.text.length < 90 && b.type === 'text' && (b.bold || mine.length > 2));
        if (title && (title.size > rest * 1.08 || title.first.y === top || mine.length === 1)) {
          Object.assign(title, { type: 'head', level: 1, title: true, text: tidy(title.marker && !BULLET.test(title.first.text) ? `${title.marker} ${title.text}` : title.text) });
          list.splice(list.indexOf(title), 1); list.splice(from, 0, title);
        }
      }
      for (const b of mine) {
        if (b.title || b.box) continue;
        const text = b.marker && !BULLET.test(b.first.text) ? `${b.marker} ${b.text}` : b.text, bareText = unmarked(text), large = b.size > (slide ? median(mine.map((o) => o.size)) * 1.2 : body * 1.12), short = text.length < 100 && !/[.,;]$|\[[^\]]*$/.test(bareText) && !SUM.test(text) && /\p{L}{2}/u.test(text);
        const loud = (o) => /\p{Lu}{3}/u.test(o.text) && !/\p{Ll}/u.test(o.text) && o.text.length > 5;
        if (!short || (b.marker && BULLET.test(b.first.text))) continue;
        // A short line on its own, right above a text or a list, names it.
        const i = list.indexOf(b), next = list[i + 1], prev = list[i - 1], caps = loud(b) && (!b.marker || Boolean(next && !loud(next) && !(prev && prev.type !== 'head' && loud(prev)))), lone = (o) => o && o.type === 'text' && o.first === o.last && o.text.length < 60 && o.text.split(' ').length < 9 && /^[\p{Lu}\d]/u.test(o.text) && (!ENDED.test(unmarked(o.text)) || (/:$/.test(o.text) && o.text.split(' ').length < 6));
        const label = next && (next.type === 'item' || (next.text.length > 40 && !next.bold)), names = lone(b) && !lone(prev) && next && next.first && !lone(next) && (next.type === 'item' || next.text.length > 80 || /:$/.test(next.text));
        if (large && (!b.marker || b.bold)) Object.assign(b, { type: 'head', level: slide ? 2 : Math.min(8, 1 + heads.indexOf(Math.round(b.size))), text });
        else if (((b.bold || caps) && (!slide || (!b.marker && label))) || names) Object.assign(b, { type: 'head', level: 9, text });
      }
    }

    // One text can go over to the next page. Then the bold words of each block are kept, and the rest is dropped.
    const out = [];
    const noted = new RegExp(`${NOTE}[\\d,]*\\d`, 'g'), unnoted = (list) => { for (const b of list) if ((b.text || '').includes(NOTE)) { b.text = b.text.replace(noted, ''); b.runs = (b.runs || []).map((r) => ({ ...r, text: r.text.replace(noted, '') })); } return list; };
    for (const b of slides ? blocks : aroundBoxes(withoutPictures(unnoted(withoutFootnotes(blocks, body))))) {
      const p = out[out.length - 1];
      if (p && p.type === 'text' && b.type === 'text' && /\[\p{L}{0,8}$/u.test(p.text) && /^\d{0,3}\]/.test(b.text)) { p.text = glue(p.text, b.text); if (p.bold) { p.bold = false; p.runs = [{ text: p.text.replace(/\[.*$/s, ''), bold: true }, ...b.runs]; } continue; } // "Photosynthesis[note" / "1] is a system ..."
      if (p && p.type !== 'row' && p.type !== 'head' && b.type === 'text' && b.page === p.page + 1 && (/^\p{Ll}/u.test(b.text) || (/^\p{Lu}/u.test(b.text) && /\s(?:the|an?|of|and|or|by|with|from|in|on|at|their|its|this|these|into|than)$/.test(p.text))) && !ENDED.test(p.text) && p.text.length > 40 && Math.abs(p.size - b.size) < 1) { p.text = glue(p.text, b.text); continue; }
      out.push(b);
    }
    return { title: '', pictures: [], blocks: out.map(({ type, level, text, runs, bold, marker, title, cells, drawn, whole, page }) => (cells ? { type, level, text, cells, bold, drawn, ...(whole ? { whole } : {}), page }
      : { type, level, text, ...boldOf(runs, bold, marker), bold, ...(marker ? { marker } : {}), ...(title ? { title } : {}), page })) };
  };

  // "... to the Second World War.[163][20]" is the last line of a text, "3 CO2 + 9 ATP" a part of a formula.
  const unmarked = (t) => t.replace(/(?:\s?\[(?:\d{1,3}|\p{Ll}|(?:n|nb|note) \d+)\])+$/u, ''), SUM = /^[+=\u2192]|^\d+ ?\p{Lu}[\p{L}\d]* \+ /u;
  const cut = (text) => (text.match(BULLET) || text.match(NUMBER) || [''])[0].length;
  /** A line without its bullet. Some have two: "1. 1. Atmosphere". */
  const bare = (text) => { const once = text.slice(cut(text)).trim(), twice = NUMBER.test(once) && /^\W*\d/.test(once) ? once.slice(cut(once)).trim() : ''; return twice || once; };

  /** The bullet or number a line starts with. A number has to follow the one before, so "J. Rizal" is not a list. */
  function markerOf(line, marks) {
    const dot = line.text.match(BULLET), n = line.text.match(NUMBER);
    if (dot) return dot[0].length < line.text.length && /[\p{L}\p{N}]/u.test(line.text) ? '\u2022' : '';
    if (!n || n[0].length >= line.text.length) return '';
    const value = n[1] || n[2], near = marks.filter((m) => m.last && !m.last.includes('\u2022')).map((m) => m.last.replace(/[^\p{L}\d]/gu, ''));
    const follows = (a) => (/^\d+$/.test(value) ? /^\d+$/.test(a) && Number(value) - Number(a) >= 0 && Number(value) - Number(a) < 4 : value.length === 1 && a.length === 1 && value.charCodeAt(0) - a.charCodeAt(0) > 0 && value.charCodeAt(0) - a.charCodeAt(0) < 3) || roman(value) - roman(a) === 1;
    const apart = line.items.length > 1 && isMarker(line.items[0]) && line.items[1].x - line.items[0].x - line.items[0].w > line.size * 0.45;
    return /^(?:1|0|a|i|A|I)$/.test(value) || apart || /^\d+$/.test(value) || near.some(follows) ? n[0].trim() : '';
  }
  const roman = (s) => ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'].indexOf(s.toLowerCase());

  /** The bold start of a text, and other bold words inside it. */
  function boldOf(runs, bold, marker) {
    if (bold) return { lead: '' };
    const parts = [];
    let over = false; // a new line begins
    for (const r of runs) { const p = parts[parts.length - 1]; if (r.text === '\n') { over = true; continue; } if (p && p.bold === r.bold) p.text = over ? glue(p.text, r.text) : p.text + r.text; else parts.push({ ...r }); over = false; }
    let lead = '', begun = false;
    const marks = [];
    for (const p of parts) {
      const text = tidy(begun ? p.text : marker ? bare(`${tidy(p.text)} `) : p.text);
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      if (p.bold && !begun) lead = text; else if (p.bold && text.length < 70) marks.push(text);
      begun = true;
    }
    return { lead, ...(marks.length ? { marks } : {}) };
  }
})(globalThis.Isk = globalThis.Isk || {});
