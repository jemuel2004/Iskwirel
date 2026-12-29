/* What is drawn on the pages of a PDF: the lines of tables, and the dots of lists.
 *
 *   Isk.withDrawn(ops, list, view, page) -> the page, with the `grids` that js/reading/pages.js reads tables from
 *
 * A PDF only says which words are where. When a table has lines, these tell which words share a cell, so a cell keeps
 * everything that stands in it, also when it has many lines and the name of its row stands in the middle of them.
 * Browsers draw the dots of a list as small circles instead of letters. Here they become letters again.
 * `ops`: the numbers that PDF.js gives to what is drawn, `list`: what is drawn on this page, `view`: how to turn it so
 * that it counts from the top left, `page`: { w, h, items } with the words of the page.
 */
(function (Isk) {
  'use strict';

  const NEAR = 3; // points: lines that are this close to each other are one
  const MOST = 6000; // more of them is a map or a drawing, and no table

  const times = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

  /** The level and the upright lines of a page: { at, from, to }. A thin bar is a line too, and a coloured cell has four. `dots`: small round or square marks. */
  function shapesIn(ops, { fnArray, argsArray }, view) {
    const level = [], upright = [], dots = [], saved = [], strokes = new Set([ops.stroke, ops.closeStroke, ops.fillStroke, ops.eoFillStroke, ops.closeFillStroke, ops.closeEOFillStroke]), fills = new Set([ops.fill, ops.eoFill]);
    let now = view, parts = [];
    const line = ([x0, y0], [x1, y1]) => {
      if (Math.abs(y0 - y1) < 1 && Math.abs(x0 - x1) > 4) level.push({ at: (y0 + y1) / 2, from: Math.min(x0, x1), to: Math.max(x0, x1) });
      else if (Math.abs(x0 - x1) < 1 && Math.abs(y0 - y1) > 4) upright.push({ at: (x0 + x1) / 2, from: Math.min(y0, y1), to: Math.max(y0, y1) });
    };
    const read = (codes, at) => {
      const put = (x, y) => [now[0] * x + now[2] * y + now[4], now[1] * x + now[3] * y + now[5]];
      let i = 0;
      for (const code of codes) {
        if (code === ops.rectangle) { const [x, y, w, h] = [at[i], at[i + 1], at[i + 2], at[i + 3]]; i += 4; parts.push(Object.assign([put(x, y), put(x + w, y), put(x + w, y + h), put(x, y + h)], { closed: true })); }
        else if (code === ops.moveTo) { parts.push([put(at[i], at[i + 1])]); i += 2; }
        else if (code === ops.lineTo) { if (parts.length) parts[parts.length - 1].push(put(at[i], at[i + 1])); i += 2; }
        else if (code === ops.closePath) { if (parts.length) parts[parts.length - 1].closed = true; }
        else { const n = code === ops.curveTo ? 6 : 4; if (parts.length) { parts[parts.length - 1].round = true; parts[parts.length - 1].push(put(at[i + n - 2], at[i + n - 1])); } i += n; }
      }
    };
    fnArray.forEach((fn, n) => {
      if (level.length + upright.length > MOST) return;
      const args = argsArray[n];
      if (fn === ops.save || fn === ops.paintFormXObjectBegin) { saved.push(now); if (fn !== ops.save && args && args[0]) now = times(now, args[0]); } else if (fn === ops.restore || fn === ops.paintFormXObjectEnd) now = saved.pop() || view;
      else if (fn === ops.transform) now = times(now, args);
      else if (fn === ops.constructPath) read(args[0], args[1]);
      else if (strokes.has(fn) || fills.has(fn)) {
        for (const p of parts) {
          const xs = p.map(([x]) => x), ys = p.map(([, y]) => y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
          if (x1 - x0 > 1.6 && x1 - x0 < 9 && Math.abs(x1 - x0 - y1 + y0) < 1 && dots.length < 600) dots.push({ x0, x1, y: (y0 + y1) / 2 });
          if (p.round) continue;
          const sides = p.map((a, i) => [a, p[i + 1] || (p.closed || fills.has(fn) ? p[0] : a)]);
          if (strokes.has(fn)) sides.forEach(([a, b]) => line(a, b));
          else if (p.every(([x, y]) => Math.min(x - x0, x1 - x) < 1 && Math.min(y - y0, y1 - y) < 1)) {
            if (y1 - y0 <= NEAR && x1 - x0 > 4) line([x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]); else if (x1 - x0 <= NEAR && y1 - y0 > 4) line([(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]); else if (x1 - x0 > 12 && y1 - y0 > 7) sides.forEach(([a, b]) => line(a, b));
          }
        }
        parts = [];
      } else if (fn === ops.endPath) parts = [];
    });
    return { dots, ...(level.length + upright.length > MOST ? { level: [], upright: [] } : { level: joined(level), upright: joined(upright) }) };
  }

  /** Pieces of a line that touch each other are one line. */
  function joined(list) {
    const out = [];
    let row = [];
    const close = () => {
      const at = row.reduce((sum, l) => sum + l.at, 0) / Math.max(1, row.length);
      let last = null;
      for (const l of row.sort((a, b) => a.from - b.from)) if (last && l.from <= last.to + NEAR) last.to = Math.max(last.to, l.to); else out.push(last = { at, from: l.from, to: l.to });
      row = [];
    };
    for (const l of [...list].sort((a, b) => a.at - b.at)) { if (row.length && l.at - row[0].at > NEAR) close(); row.push(l); }
    close();
    return out;
  }

  /** The closed boxes between these lines. Places without a line between them belong together. */
  function cellsIn({ level, upright }) {
    const places = (list) => [...new Set(list.map((l) => l.at))].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 0.01), xs = places(upright), ys = places(level), wide = xs.length - 1, high = ys.length - 1;
    if (wide < 1 || high < 1 || wide * high > MOST) return [];
    // Only a line along the whole side of a box parts it from the next one: the line under a link does not.
    const has = (list, at, all, i) => list.some((l) => l.at === at && l.from < all[i] + NEAR && l.to > all[i + 1] - NEAR), up = Array.from({ length: wide * high }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, open = new Set();
    for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
      const i = r * wide + c;
      if ((!c && !has(upright, xs[0], ys, r)) || (!r && !has(level, ys[0], xs, c))) open.add(i);
      if (!has(upright, xs[c + 1], ys, r)) { if (c < wide - 1) up[root(i + 1)] = root(i); else open.add(i); }
      if (!has(level, ys[r + 1], xs, c)) { if (r < high - 1) up[root(i + wide)] = root(i); else open.add(i); }
    }
    const boxes = new Map(), shut = new Set([...open].map(root));
    for (let i = 0; i < up.length; i++) {
      const key = root(i), r = Math.floor(i / wide), c = i % wide, b = boxes.get(key) || boxes.set(key, { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, size: 0 }).get(key);
      b.size += (xs[c + 1] - xs[c]) * (ys[r + 1] - ys[r]);
      Object.assign(b, { x0: Math.min(b.x0, xs[c]), y0: Math.min(b.y0, ys[r]), x1: Math.max(b.x1, xs[c + 1]), y1: Math.max(b.y1, ys[r + 1]) });
    }
    return [...boxes].filter(([key, b]) => !shut.has(key) && b.x1 - b.x0 > 8 && b.y1 - b.y0 > 6 && b.size > (b.x1 - b.x0) * (b.y1 - b.y0) * 0.99).map(([, { x0, y0, x1, y1 }]) => ({ x0, y0, x1, y1 }));
  }

  /** Is it worth looking for them? In a table words stand far apart on more than one line, and the lines of a list start further in than others. */
  Isk.mayHaveDrawn = function (items) {
    const rows = new Map(), starts = new Map();
    for (const i of items) if (i.text.trim()) { const key = Math.round(i.y / Math.max(4, i.size * 0.5)); rows.set(key, (rows.get(key) || []).concat(i)); }
    let apart = 0;
    for (const row of rows.values()) { row.sort((a, b) => a.x - b.x); if (row.some((i, n) => n && i.x - row[n - 1].x - row[n - 1].w > i.size * 0.9)) apart++; if (!row[0].symbol) { const x = Math.round(row[0].x); starts.set(x, (starts.get(x) || 0) + 1); } }
    return apart > 1 || [...starts.values()].filter((n) => n > 1).length > 1;
  };

  /** A dot right before the first word of a line is the dot of a list. */
  function withDots(items, dots) {
    const out = [...items], words = items.filter((i) => i.text.trim());
    for (const d of dots) {
      const line = words.filter((i) => d.y < i.y + 1 && d.y > i.y - i.size * 0.85), next = line.filter((i) => i.x > d.x1 && i.x - d.x1 < i.size * 2.2).sort((a, b) => a.x - b.x)[0];
      if (next && !next.symbol && d.x1 - d.x0 < next.size * 0.65 && /^\s*["\u201c(]?[\p{L}\p{N}]/u.test(next.text) && !line.some((i) => i.x < d.x1 && i.x + i.w > d.x0 - next.size * 0.4)) out.push({ ...next, text: '\u2022', x: d.x0, w: d.x1 - d.x0, bold: false, symbol: true });
    }
    return out;
  }

  Isk.withDrawn = function (ops, list, view, page) {
    if (page.items.some((i) => Math.abs(i.turn || 0) > 0.05)) return page;
    const shapes = shapesIn(ops, list, view), cells = cellsIn(shapes), grids = cells.length > 3 ? Isk.gridsOf(cells, NEAR + 1) : [], boxes = grids.flatMap((g) => g.boxes);
    page = { ...page, items: withDots(page.items, shapes.dots) };
    if (!grids.length) return page;
    const cellAt = (x, y) => (boxes.find((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) || { i: -1 }).i;
    const items = page.items.flatMap((i) => {
      const y = i.y - i.size * 0.3, from = cellAt(i.x + Math.min(i.w * 0.2, i.size * 0.3), y), to = cellAt(i.x + i.w - Math.min(i.w * 0.2, i.size * 0.3), y);
      if (from === to) return [{ ...i, cell: from }];
      // One piece of text that runs through several cells is cut between its words.
      const each = i.w / i.text.length;
      return [...i.text.matchAll(/\S+\s*/g)].map((m) => { const x = i.x + m.index * each, w = m[0].trim().length * each; return { ...i, text: m[0], x, w, cell: cellAt(x + w / 2, y) }; });
    });
    return { ...page, items, grids };
  };
})(globalThis.Isk = globalThis.Isk || {});
