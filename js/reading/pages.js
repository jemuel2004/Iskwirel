/* Turns words placed on a page back into headings, bullets, paragraphs and tables.
 *
 * A PDF, or a picture that was read, only says which words are where. This finds
 * the lines, the columns and the order of reading, and gives the same blocks as
 * js/reading/office.js:
 *   { type: 'head' | 'item' | 'text' | 'row', level, text, lead, marks, bold, marker, cells, page }
 *
 * Input: pages [{ w, h, items: [{ text, x, y, w, size, bold, symbol, turn }] }],
 * where y is the foot of the letters, counted from the top of the page. Pages that
 * were read from a picture (`scan`) also bring the `grids` of lines drawn on them.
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
  const ENDED = /[.!?:;]["\u201d\u2019')\]]*$/;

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
    return rows;
  }

  /** Lines are cut where a wide gap could be the space between two columns. */
  function linesOf(rows) {
    const lines = [];
    for (const row of rows) {
      let line = null;
      for (const i of row.items.sort((a, b) => a.x - b.x)) {
        const last = line && line.items[line.items.length - 1];
        // Some programs make letters bold by printing them twice.
        if (last && last.text === i.text && Math.abs(last.x - i.x) < i.size * 0.15) { last.bold = true; continue; }
        const gap = last ? i.x - line.x1 : 0, only = line && line.items.length === 1 && isMarker(last), em = last && Math.max(last.size, i.size) > Math.min(last.size, i.size) * 1.3 ? Math.min(last.size, i.size) : i.size;
        if (!line || gap > em * (only ? 5 : 0.65) || i.cell !== line.cell) lines.push(line = { x0: i.x, x1: i.x + i.w, y: row.y, items: [], cell: i.cell });
        line.items.push({ ...i });
        line.x1 = Math.max(line.x1, i.x + i.w);
      }
    }
    return lines.map(finish).filter((l) => l.text);
  }
  const isMarker = (i) => i.symbol || new RegExp(`^[${DOTS}\\-\\u2013\\u2014o]$`).test(i.text.trim()) || new RegExp(NUMBER.source + '$', 'u').test(i.text.trim());

  /** Joins the pieces of a line, putting spaces where there were gaps. */
  function finish(line) {
    const runs = [], sizes = new Map();
    let end = null, text = '';
    for (const i of line.items) {
      const words = i.symbol && i.text.trim().length === 1 && !text ? '\u2022' : i.text, space = end !== null && i.x - end > i.size * (/\p{L}-$/u.test(text) && /^\p{L}/u.test(words) ? 0.4 : 0.14) && !/\s$/.test(text) && !/^\s/.test(words);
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
    return rows.flatMap((row, at) => {
      const gaps = row.slice(1).map((l, i) => l.x0 - row[i].x1), mid = median(gaps), even = gaps.length > 2 && mid < row[0].size * 2.5 && gaps.every((g) => Math.abs(g - mid) < mid * 0.3);
      const joined = row.slice(1).map((b, i) => {
        const a = row[i], gap = gaps[i], near = [asks(at, -1, a.x1, b.x0), asks(at, 1, a.x1, b.x0)];
        if (Math.max(a.size, b.size) > Math.min(a.size, b.size) * 1.3 || a.cell !== b.cell) return false;
        if (even || (gap < a.size * 1.6 && (/^[-\u2013\u2014=:]/.test(b.text) || /[-\u2013\u2014=]$/.test(a.text)))) return true;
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
    for (const s of sheets) s.lines = s.lines.filter((l) => { const at = edge(s, l); return !at || !(PAGE_NO.test(l.text) || small(s, l) || (key(l) && seen.get(at + key(l)) >= often)); });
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

  /** The parts of a page that are read one after the other. A table with lines is one of them; when its cells hold whole texts, each cell is. */
  function partsOf(lines, grids) {
    const parts = [];
    let rest = lines;
    for (const g of grids) {
      const inside = (i) => rest.filter((l) => l.cell === i).sort((a, b) => a.y - b.y || a.x0 - b.x0), text = new Map(g.boxes.map((b) => [b.i, inside(b.i).map((l) => l.text).reduce(glue, '')])), all = g.boxes.flatMap((b) => inside(b.i));
      if (all.length < 3) continue;
      const long = (list) => { const full = list.map((c) => (c ? text.get(c.i).length : 0)).filter(Boolean); return full.reduce((sum, n) => sum + n, 0) / Math.max(1, full.length); };
      rest = rest.filter((l) => !all.includes(l));
      if (long(g.rows.map((r) => r[0])) < 90 && long(g.rows.flatMap((r) => r.slice(1))) < 320) {
        const rows = g.rows.map((r) => { const mine = all.filter((l) => r.some((c) => c && c.i === l.cell)); return { cells: r.map((c) => (c && c.first ? text.get(c.i) : '')), bold: mine.length > 0 && mine.every((l) => l.bold) }; }).filter((r) => r.cells.some(Boolean));
        rest.push({ x0: g.x0, x1: g.x1, y: g.y0, end: g.y1, size: median(all.map((l) => l.size)), text: '', rows });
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

  /** Two columns of running text, or two lists side by side, are not a table. */
  function isProse(rows, cells, cols) {
    const by = cols.map((c) => cells.filter((l) => over(l, c) > 0));
    if (cells.some((l) => BULLET.test(l.text)) || (cells.filter(listed).length > cells.length * 0.3 && by.filter((list) => list.some(listed)).length > 1)) return true;
    const full = by.map((list, i) => list.filter((l) => l.x1 - l.x0 > (cols[i].x1 - cols[i].x0) * 0.72 && l.text.length > 18).length / list.length);
    const wraps = by.filter((list) => list.filter((l) => /^\p{Ll}/u.test(l.text)).length > list.length * 0.3).length;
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

  /** Adds a line to a text. A word cut in two by a hyphen is made whole again. */
  function glue(text, line) {
    if (!text) return line;
    if (/\u00ad$/.test(text)) return text.slice(0, -1) + line;
    if (/\p{L}-$/u.test(text) && /^\p{Ll}/u.test(line)) return /-\p{L}+-$/u.test(text) || /(?:^|\s)(?:self|non|well|pre|semi|multi|co|high|low|long|short|mag|nag|pag|ika)-$/i.test(text) ? text + line : text.slice(0, -1) + line;
    return /\p{L}-$/u.test(text) && /^\p{Lu}/u.test(line) ? text + line : `${text} ${line}`;
  }

  const wraps = (a, b) => /^[\p{Ll})]/u.test(b.text) || (OPEN.test(a.text) && !ENDED.test(a.text));

  Isk.readPages = function (pages) {
    const sheets = pages.map((p) => { const u = upright(p); return { ...u, grids: p.grids || [], scan: Boolean(p.scan), lines: heal(linesOf(rowsOf(u.items))) }; });
    const weigh = (lines, of) => { const n = new Map(); for (const l of lines) n.set(of(l), (n.get(of(l)) || 0) + l.text.length); return [...n].sort((a, b) => b[1] - a[1])[0]; };
    const everything = sheets.flatMap((s) => s.lines), body = (weigh(everything, (l) => Math.round(l.size * 2) / 2) || [12])[0];
    dropRunning(sheets, body);

    // How far lines are apart, and where they turn, is learned from lines that surely go on.
    const sure = [];
    for (const s of sheets) {
      s.lines = s.lines.filter((l) => !/(?:\.\s?){5,}\s*(?:\d+|[ivx]+)?$/.test(l.text)); // a table of contents
      for (const l of s.lines) { const next = s.lines.find((o) => o.y > l.y + l.size * 0.5 && o.y < l.y + l.size * 3 && Math.abs(o.size - l.size) < l.size * 0.1 && over(l, o) > 0); if (next && wraps(l, next)) sure.push({ gap: (next.y - l.y) / l.size, x0: l.x0, x1: l.x1, sheet: s }); }
    }
    const lead = median(sure.map((s) => s.gap)) || 1.25, slides = pages.filter((p) => (p.slide === undefined ? p.w > p.h * 1.15 : p.slide)).length > pages.length / 2;
    const heads = [...new Set(everything.filter((l) => l.size > body * 1.12).map((l) => Math.round(l.size)))].sort((a, b) => b - a), blocks = [];

    sheets.forEach((s, at) => {
      const page = at + 1, zones = partsOf(s.lines, s.grids).flatMap((part) => zonesOf(part)), own = sure.filter((x) => x.sheet === s), first = blocks.length;
      const stacks = zones.flatMap((zone, n) => inOrder(stacksOf(s.scan ? withoutLabels(takeTables(zone, true), body, s.h) : takeTables(zone), lead)).map((stack) => Object.assign(stack, { zone: n })));
      const gapOf = own.length > 1 ? median(own.map((x) => x.gap)) : lead, left = Math.min(...s.lines.map((l) => l.x0));
      let block = null, marks = [], zone = 0;
      for (const stack of stacks) {
        if (stack.zone !== zone) { marks = []; zone = stack.zone; }
        const turns = (own.length ? own : sure).filter((x) => Math.abs(x.x0 - stack.x0) < stack.last.size * 4 && x.x1 > stack.x0).map((x) => x.x1);
        const beside = stacks.filter((o) => o !== stack && o.x0 >= stack.x1 && o.y < stack.end && o.end > stack.y).map((o) => o.x0 - stack.last.size);
        const limit = turns.length ? Math.max(...turns) : Math.min(s.w - left, ...beside);
        for (const l of stack.lines) {
          if (l.rows) { for (const r of l.rows) blocks.push({ type: 'row', level: 0, text: '', cells: r.cells, bold: r.bold, page }); block = null; continue; }
          // "(1) water; (2) air" inside a sentence is not a list, also when a line starts with "(2)".
          const inside = l.text.match(/^\((\d)\)/), mark = inside && block && block.text.includes(`(${inside[1] - 1})`) ? '' : markerOf(l, marks);
          if (!mark && block && goesOn(block, l, limit, gapOf, s.w)) { block.runs.push({ text: '\n', bold: l.bold }, ...l.runs); block.text = glue(block.text, l.text); block.bold = block.bold && l.bold; block.last = l; continue; }
          block = { type: 'text', level: 0, text: l.text, runs: [...l.runs], bold: l.bold, size: l.size, x: l.x0, first: l, last: l, page };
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
      if (Math.abs(l.size - p.size) > p.size * 0.12) return false;
      const near = gap > 0 && gap < Math.max(usual * 1.28, 1.18) * p.size && over(p, l) > 0;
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
        if (b.title) continue;
        const text = b.marker && !BULLET.test(b.first.text) ? `${b.marker} ${b.text}` : b.text, large = b.size > (slide ? median(mine.map((o) => o.size)) * 1.2 : body * 1.12), short = text.length < 100 && !/[.,;]$/.test(text) && /\p{L}{2}/u.test(text);
        const loud = (o) => /\p{Lu}{3}/u.test(o.text) && !/\p{Ll}/u.test(o.text) && o.text.length > 5;
        if (!short || (b.marker && BULLET.test(b.first.text))) continue;
        // A short line on its own, right above a text or a list, names it.
        const i = list.indexOf(b), next = list[i + 1], prev = list[i - 1], caps = loud(b) && (!b.marker || Boolean(next && !loud(next) && !(prev && prev.type !== 'head' && loud(prev)))), lone = (o) => o && o.type === 'text' && o.first === o.last && o.text.length < 60 && o.text.split(' ').length < 9 && /^[\p{Lu}\d]/u.test(o.text) && (!ENDED.test(o.text) || (/:$/.test(o.text) && o.text.split(' ').length < 6));
        const label = next && (next.type === 'item' || (next.text.length > 40 && !next.bold)), names = lone(b) && !lone(prev) && next && next.first && !lone(next) && (next.type === 'item' || next.text.length > 80 || /:$/.test(next.text));
        if (large && (!b.marker || b.bold)) Object.assign(b, { type: 'head', level: slide ? 2 : Math.min(8, 1 + heads.indexOf(Math.round(b.size))), text });
        else if (((b.bold || caps) && (!slide || (!b.marker && label))) || names) Object.assign(b, { type: 'head', level: 9, text });
      }
    }

    // One text can go over to the next page. Then the bold words of each block are kept, and the rest is dropped.
    const out = [];
    for (const b of blocks) {
      const p = out[out.length - 1];
      if (p && p.type !== 'row' && p.type !== 'head' && b.type === 'text' && b.page === p.page + 1 && /^\p{Ll}/u.test(b.text) && !ENDED.test(p.text) && p.text.length > 40 && Math.abs(p.size - b.size) < 1) { p.text = glue(p.text, b.text); continue; }
      out.push(b);
    }
    return { title: '', pictures: [], blocks: out.map(({ type, level, text, runs, bold, marker, title, cells, page }) => (cells ? { type, level, text, cells, bold, page }
      : { type, level, text, ...boldOf(runs, bold, marker), bold, ...(marker ? { marker } : {}), ...(title ? { title } : {}), page })) };
  };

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
    for (const r of runs) { const p = parts[parts.length - 1]; if (r.text === '\n') { if (p) p.text += ' '; } else if (p && p.bold === r.bold) p.text += r.text; else parts.push({ ...r }); }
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
