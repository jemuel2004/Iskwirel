/* Reads the words in a picture: a timetable piece by piece (tools.read), a page of text
 * all at once (tools.readPage). A timetable is read by the network of letters.js, and
 * Tesseract is asked about what that is not sure of. Pages are read by Tesseract, blurry
 * ones by the network. Without the network, on older devices, Tesseract does it all.
 * Like picture.js, this runs in a worker that is started from the function's own source text.
 */
(function (Isk) {
  'use strict';

  Isk.wordTools = function (tools) {
    let engine = null, api = null, ruler = null, busy = null, shown = { from: 0, of: 1 };

    /** Start Tesseract. `core` makes the engine, `wasm` and `language` are its two data files. */
    tools.start = async function (core, wasm, language, word) {
      engine = await core({ wasmBinary: wasm, print() {}, printErr() {}, TesseractProgress: (percent) => { if (busy) busy(shown.from + percent / 100 / shown.of); } });
      engine.FS.writeFile('eng.traineddata', language);
      api = new engine.TessBaseAPI();
      if (api.Init(null, 'eng', 1)) throw new Error('The text reader did not start.');
      ruler = word;
    };

    const encoder = new TextEncoder(), NEVER = '€£¥§©®™°¢«»{}<>^~`\\|_='; // signs that no timetable has
    /** Hand a black-on-white picture to the engine and let it read. `mode` says what to expect: 7 one line, 6 one block, 3 a page. */
    function look(cut, mode, parts) {
      const head = encoder.encode(`P5\n${cut.w} ${cut.h}\n255\n`), file = new Uint8Array(head.length + cut.px.length);
      file.set(head);
      file.set(cut.px, head.length);
      engine.FS.writeFile('/input', file);
      api.SetVariable('user_defined_dpi', mode === 3 ? '200' : '300');
      api.SetVariable('tessedit_char_blacklist', mode === 3 ? '' : NEVER);
      api.SetVariable('tessedit_pageseg_mode', String(mode));
      api.SetImageFile(1, 0, false);
      if (!parts) { api.Recognize(null); return []; }
      return parts.map(({ x0, y0, x1, y1 }, i) => {
        api.SetRectangle(x0, y0, x1 - x0, y1 - y0);
        shown = { from: i / parts.length, of: parts.length };
        api.Recognize(null);
        return api.GetHOCRText(0);
      });
    }

    /** The words in one small black-on-white picture, as [text, sureness, x0, y0, x1, y1]. */
    function recognize(cut, block) {
      look(cut, block ? 6 : 7);
      const words = [];
      for (const line of api.GetTSVText(0).split('\n')) {
        const c = line.split('\t');
        if (c[0] !== '5' || !c[11] || !c[11].trim()) continue;
        const x = +c[6], y = +c[7];
        if (cut.from && (x + c[8] / 2 < cut.from || (x < cut.from && /^day$/i.test(c[11])))) continue; // the ruler word
        words.push([c[11].trim(), +c[10], ...cut.toPage(x, y), ...cut.toPage(x + +c[8], y + +c[9])]);
      }
      return words;
    }

    const sure = (words) => (words.length ? words.reduce((sum, w) => sum + w[1] * w[0].length, 0) / words.reduce((sum, w) => sum + w[0].length, 0) : -1);

    // A few small letters alone ("man") are mostly a misread code ("IT 211").
    const odd = (words) => words.map((w) => w[0]).join('').length < 6 && words.every((w) => !/[A-Z0-9]/.test(w[0]));

    const heightOf = (piece) => piece.y1 - piece.y0 + 1;
    const isBlock = (page, piece) => heightOf(piece) > page.tall * 2.6 && piece.letters.length > 6 && piece.letters.every((b) => b.y1 - b.y0 < heightOf(piece) * 0.55);
    const waysOf = (piece) => ((piece.x1 - piece.x0) / heightOf(piece) < 7 ? [[44, ruler], [36, ruler], [42, null], [36, null]] : [[36, null], [44, ruler], [32, null]]);
    /** The first look at a piece, kept for later. */
    const firstLook = (page, piece) => piece.first || (piece.first = isBlock(page, piece) ? recognize(tools.cut(page, piece, 36), true) : recognize(tools.cut(page, piece, ...waysOf(piece)[0]), false));

    /** Read one piece of text, trying again in other ways when the reader is unsure. */
    function readPiece(page, piece) {
      if (isBlock(page, piece)) return { best: firstLook(page, piece), others: [] };
      const tries = [];
      for (const [size, word] of waysOf(piece)) {
        const words = tries.length ? recognize(tools.cut(page, piece, size, word), false) : firstLook(page, piece);
        tries.push({ words, ruled: Boolean(word), sure: sure(words) - (odd(words) ? 40 : 0) });
        if (tries[tries.length - 1].sure >= 80) break;
      }
      // Two ways that agree beat one that is a little surer. Without the ruler they tend to agree on "man" for "IT 211".
      const text = (t) => t.words.map((w) => w[0]).join(' ');
      const pick = () => {
        for (const t of tries) t.score = t.sure + 12 * (tries.filter((o) => text(o) === text(t) && (o.ruled || !odd(t.words) || o === t)).length - 1);
        return tries.reduce((a, b) => (b.score > a.score ? b : a));
      };
      let best = pick();
      if (/[a-z]{2}/.test(text(best)) && (odd(best.words) || /^[A-Z]?[a-z]{1,2} \d/.test(text(best))) && !/^(rm|no|dr)\b/i.test(text(best))) {
        const words = recognize(tools.cut(page, piece, 56, ruler), false);
        tries.push({ words, ruled: true, sure: sure(words) - (odd(words) ? 40 : 0) });
        best = pick();
      }
      if (odd(best.words) && piece.letters.length > 1) {
        // Word by word, then.
        const sorted = [...piece.letters].sort((a, b) => a.x0 - b.x0), gaps = sorted.slice(1).map((b, i) => b.x0 - Math.max(...sorted.slice(0, i + 1).map((a) => a.x1))), at = gaps.indexOf(Math.max(...gaps));
        if (gaps[at] > page.tall * 0.25) {
          const half = (letters) => readPiece(page, { ...piece, first: null, letters, x0: letters[0].x0, x1: Math.max(...letters.map((b) => b.x1)) }).best;
          const both = [half(sorted.slice(0, at + 1)), half(sorted.slice(at + 1))];
          if (both.every((words) => words.length && !odd(words))) return { best: both.flat(), others: [text(best)] };
        }
      }
      return { best: best.words, others: [...new Set(tries.filter((t) => t !== best && t.words.length).map(text))].filter((t) => t !== text(best)) };
    }

    /* ---------- The network ---------- */

    const quantile = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };

    /** A piece with several lines close together, line by line. */
    function linesIn(page, piece) {
      const high = quantile(piece.letters.map(heightOf), 0.6), mid = (b) => (b.y0 + b.y1) / 2;
      if (heightOf(piece) < Math.max(page.tall, high) * 1.7) return [piece];
      const rows = [];
      for (const b of piece.letters.filter((o) => heightOf(o) > high * 0.55).sort((a, c) => mid(a) - mid(c))) {
        const row = rows[rows.length - 1];
        if (row && mid(b) - row.mid < high * 0.6) { row.letters.push(b); row.mid += (mid(b) - row.mid) / row.letters.length; } else rows.push({ mid: mid(b), letters: [b] });
      }
      if (rows.length < 2 || rows.some((r, i) => i && r.mid - rows[i - 1].mid < high * 0.85)) return [piece];
      for (const b of piece.letters) if (!rows.some((r) => r.letters.includes(b))) rows.reduce((a, r) => (Math.abs(r.mid - mid(b)) < Math.abs(a.mid - mid(b)) ? r : a)).letters.push(b);
      return rows.map(({ letters }) => ({ area: piece.area, letters, x0: Math.min(...letters.map((b) => b.x0)), y0: Math.min(...letters.map((b) => b.y0)), x1: Math.max(...letters.map((b) => b.x1)), y1: Math.max(...letters.map((b) => b.y1)) }));
    }

    /** One line cut out for the network: dark on white, 48 pixels high, its neighbours left out. `turned` is upside down. */
    function strip(page, line, turned) {
      const margin = Math.round(Math.min(heightOf(line), page.tall * 1.3) * 0.18), mine = new Set(line.letters.map((b) => b.id));
      const x0 = line.x0 - margin, y0 = line.y0 - margin, w = line.x1 - x0 + 1 + margin, h = line.y1 - y0 + 1 + margin, src = new Uint8Array(w * h), dark = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const X = x0 + x, Y = y0 + y, i = Y * page.w + X;
        if (X < 0 || Y < 0 || X >= page.w || Y >= page.h || (page.marks[i] >= 0 && !mine.has(page.marks[i]) && page.taken.has(page.marks[i]))) continue;
        src[turned ? w * h - 1 - y * w - x : y * w + x] = page.ink[i];
        if (page.ink[i] > 60) dark.push(page.ink[i]);
      }
      const gain = Math.min(3, 255 / Math.max(70, quantile(dark, 0.85) || 255)), fit = Math.max(8, Math.min(1600, Math.round(w * 48 / h))), wide = Math.ceil(fit / 8) * 8, gray = new Uint8Array(48 * wide).fill(128);
      for (let i = 0; i < src.length; i++) src[i] = 255 - Math.min(255, src[i] * gain);
      for (let y = 0; y < 48; y++) for (let x = 0; x < fit; x++) {
        const fx = Math.min(w - 1.001, Math.max(0, (x + 0.5) * w / fit - 0.5)), fy = Math.min(h - 1.001, Math.max(0, (y + 0.5) * h / 48 - 0.5)), a = fx | 0, b = fy | 0, u = fx - a, v = fy - b, i = b * w + a;
        gray[y * wide + x] = (src[i] * (1 - u) + src[i + 1] * u) * (1 - v) + (src[i + w] * (1 - u) + src[i + w + 1] * u) * v + 0.5;
      }
      return { gray, wide, toPage: (part) => x0 + part * wide * w / fit };
    }

    /** The letter chances of the lines of a piece, kept for later. */
    const seen = (page, piece) => piece.seen || (piece.seen = linesIn(page, piece).map((line) => { const cut = strip(page, line); return { line, toPage: cut.toPage, chances: tools.letterChances(cut.gray, cut.wide) }; }));

    /** What the network reads in a piece: its words like those of Tesseract, what it could be as well, and how sure that is. */
    function lookWell(page, piece) {
      const lines = seen(page, piece).map(({ line, toPage, chances }) => { const read = tools.understand(chances); return read && { ...read, words: read.words.map((w) => [w.text, read.sure, toPage(w.from), line.y0, toPage(w.to), line.y1]) }; }).filter(Boolean);
      if (!lines.length) return { best: [], others: [], sure: 0 };
      return { best: lines.flatMap((l) => l.words), others: lines.some((l) => l.others.length) ? [lines.map((l) => l.others[0] || l.text).join(' ')] : [], sure: Math.min(...lines.map((l) => l.sure)) };
    }

    const said = (words) => words.map((w) => w[0]).join(' '), alike = (a, b) => a.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === b.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
    /** Read one piece with both: the network first, and Tesseract where that is not sure. Blurry writing only the network can read. */
    function readWell(page, piece) {
      const own = lookWell(page, piece), text = said(own.best), none = { best: [], others: [], sure: 0 };
      // No letter is that wide: the corner between two round boxes looks like a "T". And only a few are as thin as a bit of a line.
      const wide = piece.x1 - piece.x0 + 1, high = Math.max(heightOf(piece), page.tall * 0.7);
      if (text.length < 4 && (wide > high * (text.length * 1.2 + 0.8) || (wide < high * 0.38 && /[A-HJ-Zabcdeghk-qsu-z02-9]/.test(text)))) return none;
      // One letter more or less in "MWF" is another day, and there are no other words to tell: ask both.
      const days = /^[MTWHFS]{2,5}$/i;
      if (own.sure >= (days.test(text) && page.soft <= 0.2 ? 90 : 60)) return own;
      if (page.soft > 0.2) return text.length < 3 && own.sure < 25 ? none : own;
      const old = readPiece(page, piece), other = said(old.best), how = sure(old.best);
      if (own.sure >= 60) {
        if (!days.test(other) || alike(text, other)) return own;
        const [best, less] = other.length > text.length ? [old.best, text] : [own.best, other];
        return { best, others: [less], sure: Math.min(own.sure, Math.round(how)) >= 75 ? 60 : 45 };
      }
      // On a sharp picture one of the two can read all writing. A speck that means something else to each is none.
      if (text.length < 4 && own.sure < 40 && how < 75 && ![...text].some((c) => c !== ' ' && other.includes(c))) return none;
      if (!old.best.length) return own;
      if (alike(text, other)) return { ...own, sure: Math.max(60, own.sure, Math.round(how)) };
      if (!own.best.length || how >= 80) return { ...old, others: [...old.others, ...(text ? [text] : [])], sure: Math.round(how) };
      return { ...own, others: [...own.others, other] };
    }

    /** The page the right way up. Lines that lie on their side have no clear letters. Upside down some are rather clear, but less
     *  than the right way up. `text` as in tools.prepare. `clear` tells how clear a few lines of the page are, if there are enough of them. */
    function upright(px, w, h, page, text) {
      const long = (p) => p.pieces.filter((o) => o.x1 - o.x0 > p.tall * 3), mean = (list) => (list.length > 2 ? list.reduce((sum, v) => sum + v, 0) / list.length : 0);
      const some = (p) => { const list = long(p), step = Math.max(1, list.length / 6), out = []; for (let i = 0; i < list.length; i += step) out.push(list[Math.floor(i)]); return out; };
      const here = page.clear = mean(some(page).map((o) => tools.clearness(seen(page, o)[0].chances)));
      if (here > 0.935) return page;
      const over = (p) => mean(some(p).map((o) => { const { gray, wide } = strip(p, seen(p, o)[0].line, true); return tools.clearness(tools.letterChances(gray, wide)); }));
      // The page as it is has a lead, but a small one where little is missing.
      const turned = quarter(px, w, h), side = tools.prepare(turned, h, w, text), ways = [Math.min(here + 0.08, (1 + here) / 2), mean(some(side).map((o) => tools.clearness(seen(side, o)[0].chances))), over(page), over(side)], best = ways.indexOf(Math.max(...ways));
      if (!best) return page;
      const half = best > 1 && quarter(turned, h, w), good = best === 1 ? side : best === 2 ? tools.prepare(half, w, h, text) : tools.prepare(quarter(half, w, h), h, w, text);
      good.clear = ways[best];
      return good;
    }

    /** Colour pixels turned by a quarter, clockwise. */
    function quarter(px, w, h) {
      const out = new Uint8Array(w * h * 3);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3) { const o = (x * h + h - 1 - y) * 3; out[o] = px[i]; out[o + 1] = px[i + 1]; out[o + 2] = px[i + 2]; }
      return out;
    }

    /** A PDF says itself which words are where. They only have to find the piece they belong to. */
    function placed(page, known, w, h) {
      const k2 = page.scale ** 2, cos = 1 / Math.sqrt(1 + page.slope ** 2) / page.scale, sin = page.slope * cos, of = new Map(), near = page.tall * 0.4;
      const at = (x, y) => [((x - w / 2) * cos + (y - h / 2) * sin) * k2 + page.w / 2, ((y - h / 2) * cos - (x - w / 2) * sin) * k2 + page.h / 2];
      for (const word of known) {
        const [x0, y0] = at(word.x, word.y - word.size * 0.7), [x1, y1] = at(word.x + word.w, word.y), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
        const piece = page.pieces.find((p) => x > p.x0 - near && x < p.x1 + near && y > p.y0 - near && y < p.y1 + near);
        if (piece) of.set(piece, [...(of.get(piece) || []), [word.text, 100, x0, y0, x1, y1]]);
      }
      // In the order of reading: line by line, then from left to right.
      for (const words of of.values()) {
        words.sort((a, b) => a[3] - b[3]);
        let line = 0;
        words.forEach((v, i) => { if (i && v[3] - words[i - 1][3] > (v[5] - v[3]) * 0.6) line++; v.line = line; });
        words.sort((a, b) => a.line - b.line || a[2] - b[2]);
      }
      return of;
    }

    /** How surely a few longer pieces are read. A picture that is not upright makes little sense. */
    function sense(page) {
      // In a soft photo the letters of a word hang together, so its width counts as well.
      const wide = (p) => p.x1 - p.x0 + 1;
      const long = page.pieces.filter((p) => p.letters.length > 3 || wide(p) > page.tall * 3), step = Math.max(1, long.length / 8), some = [];
      for (let i = 0; i < long.length; i += step) some.push(Math.max(0, sure(firstLook(page, long[Math.floor(i)]))));
      return some.length > 2 ? some.reduce((sum, v) => sum + v, 0) / some.length : 0;
    }

    /** Names that stand on their side, as the days in many class programs do. Upright letters stand beside each other,
     *  these are stacked. Each stack is turned both ways, and what makes sense is one piece of text. */
    function standing(page) {
      const stacks = [], out = [], wide = (p) => p.x1 - p.x0 + 1;
      for (const p of page.pieces.filter((o) => wide(o) < page.tall * 2.2).sort((a, b) => a.y0 - b.y0)) {
        const home = stacks.find((s) => s.area === p.area && Math.min(s.x1, p.x1) - Math.max(s.x0, p.x0) > Math.min(wide(s), wide(p)) * 0.5 && p.y0 - s.y1 < page.tall * 0.6);
        if (home) { home.list.push(p); home.x0 = Math.min(home.x0, p.x0); home.x1 = Math.max(home.x1, p.x1); home.y1 = Math.max(home.y1, p.y1); } else stacks.push({ ...p, list: [p] });
      }
      for (const { list, area, x0, y0, x1, y1 } of stacks) {
        const letters = list.flatMap((p) => p.letters), W = x1 - x0 + 1, H = y1 - y0 + 1;
        if (H < W * 2.5 || (letters.length < 3 && !(page.blurry && H > page.tall * 2.5))) continue; // blurry letters hang together
        const ways = [true, false].map((up) => { // up: written from the bottom to the top
          const w = H + 2, h = W + 2, ink = new Uint8Array(w * h), marks = new Int32Array(w * h).fill(-1);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const from = (y0 + y) * page.w + x0 + x, to = up ? (x + 1) * w + H - y : (W - x) * w + y + 1; ink[to] = page.ink[from]; marks[to] = page.marks[from]; }
          const turned = letters.map((b) => (up ? { ...b, x0: y1 - b.y1 + 1, x1: y1 - b.y0 + 1, y0: b.x0 - x0 + 1, y1: b.x1 - x0 + 1 } : { ...b, x0: b.y0 - y0 + 1, x1: b.y1 - y0 + 1, y0: x1 - b.x1 + 1, y1: x1 - b.x0 + 1 }));
          return (tools.letterChances ? readWell : readPiece)({ w, h, ink, marks, taken: page.taken, tall: page.tall, soft: page.soft }, { x0: 1, y0: 1, x1: H, y1: W, area, letters: turned });
        });
        const [good] = ways.sort((a, b) => sure(b.best) - sure(a.best)), text = good.best.map((v) => v[0]).join(' ');
        if (sure(good.best) < 60 || !/[A-Za-z]{3}/.test(text)) continue;
        out.push({ list, bit: { text, others: good.others, sure: Math.round(sure(good.best)), cell: area, x0, y0, x1, y1, words: [{ text, x0, x1 }] } });
      }
      return out;
    }

    /** Apps show the days of a class as "S M T W T F S" with some letters filled in: only those count. Every row of such
     *  letters becomes one piece of text with its days. One row alone is the top of a calendar, and stays. */
    function dayRows(page, bits) {
      const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], LIKE = { 5: 's', $: 's', 8: 's', 1: 't', 7: 't', i: 't', l: 't', vv: 'w', p: 'f', e: 'f', h: 'th', r: 'th' }, rows = [];
      const is = (text, day) => { const t = text.toLowerCase().replace(/[^a-z0-9$]/g, ''), s = LIKE[t] || t; return s.length > 0 && s.length < 4 && NAMES[day].toLowerCase().startsWith(s); }, mid = (b) => (b.x0 + b.x1) / 2;
      const small = bits.filter((b) => b.x1 - b.x0 < page.tall * 3.2 && b.text.length < 4).sort((a, b) => a.x0 - b.x0), used = new Set();
      for (const first of small) {
        if (used.has(first)) continue;
        const line = small.filter((b) => Math.min(b.y1, first.y1) - Math.max(b.y0, first.y0) > (first.y1 - first.y0) * 0.6 && b.x0 >= first.x0), steps = line.slice(1).map((b, i) => mid(b) - mid(line[i])).sort((a, b) => a - b), step = steps[(steps.length - 1) >> 1];
        // Each letter has its place. One or two may be missing: a letter in a filled circle is the hardest to see.
        const at = line.map((b) => (mid(b) - mid(first)) / step), last = Math.round(at[at.length - 1]);
        if (line.length < 5 || last > 6 || last < 4 || at.some((v, i) => Math.abs(v - Math.round(v)) > 0.3 || (i && Math.round(v) === Math.round(at[i - 1])))) continue;
        const from = [0, 1].map((day) => [line.filter((b, i) => is(b.text, (day + Math.round(at[i])) % 7)).length, day]).sort((a, b) => b[0] - a[0])[0];
        if (from[0] < line.length * 0.7) continue;
        const usual = (test) => line.map(test).sort((a, b) => a - b)[line.length >> 1], wide = usual((b) => b.x1 - b.x0), y0 = usual((b) => b.y0), y1 = usual((b) => b.y1);
        rows.push({ from: from[1], step, list: Array.from({ length: last + 1 }, (_, i) => line[at.findIndex((v) => Math.round(v) === i)] || { sure: 60, cell: first.cell, x0: mid(first) + step * i - wide / 2, x1: mid(first) + step * i + wide / 2, y0, y1 }) });
        line.forEach((b) => used.add(b));
      }
      if (rows.length < 2) return bits;
      const apart = (a, b) => (a && b ? Math.hypot(...a.map((v, i) => v - b[i])) : 0), all = [];
      for (const row of rows) row.list.forEach((b, i) => {
        const edge = page.tall * 0.25, back = page.colour(b.x0 - edge, b.y0 - edge, b.x1 + edge, b.y1 + edge, false), between = mid(b) + (i < row.list.length - 1 ? 0.5 : -0.5) * row.step;
        all.push({ row, i, bright: apart(back, page.colour(between - 2, b.y0, between + 2, b.y1, false)) + apart(back, page.colour(b.x0, b.y0, b.x1, b.y1, true)) * 0.5 });
      });
      all.sort((a, b) => a.bright - b.bright);
      let cut = 0, most = 1.4;
      for (let i = 1; i < all.length; i++) { const jump = (all[i].bright + 8) / (all[i - 1].bright + 8); if (jump > most) { most = jump; cut = i; } }
      if (!cut) return bits;
      const on = all.slice(cut), gone = new Set(rows.flatMap((r) => r.list)), rest = bits.filter((b) => !gone.has(b));
      // A filled circle is a cell of its own. The days belong where the text above them stands.
      const cellOf = (row) => { const y = row.list[0].y0, above = rest.filter((b) => b.y1 < y + page.tall).sort((a, b) => b.y1 - a.y1)[0]; return above ? above.cell : row.list[0].cell; };
      return [...rest, ...rows.map((row) => {
        const lit = on.filter((o) => o.row === row).map((o) => o.i).sort((a, b) => a - b), days = lit.map((i) => NAMES[(row.from + i) % 7]);
        return days.length ? { text: days.join(' '), others: [], sure: Math.min(...row.list.map((b) => Math.max(b.sure, 60))), cell: cellOf(row), x0: row.list[0].x0, y0: row.list[0].y0, x1: row.list[row.list.length - 1].x1, y1: Math.max(...row.list.map((b) => b.y1)), words: lit.map((i, k) => ({ text: days[k], x0: row.list[i].x0, x1: row.list[i].x1 })) } : null;
      }).filter(Boolean)].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    }

    /** Reads piece by piece. */
    function readPieces(page, progress, known) {
      const stood = known ? [] : standing(page), done = new Set(stood.flatMap((s) => s.list)), bits = stood.map((s) => s.bit), blind = []; // writing that could not be read
      page.pieces.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
      for (let n = 0; n < page.pieces.length; n++) {
        if (done.has(page.pieces[n])) continue;
        const piece = page.pieces[n], { best, others, sure: how = Math.round(sure(best)) } = known ? { best: known.get(piece) || [], others: [] } : tools.letterChances ? readWell(page, piece) : readPiece(page, piece);
        if (best.length) {
          bits.push({
            text: said(best), others, sure: how, cell: piece.area, x0: piece.x0, y0: piece.y0, x1: piece.x1, y1: piece.y1,
            words: best.map(([text, , x0, , x1]) => ({ text, x0: Math.round(x0), x1: Math.round(x1) })),
          });
        } else if (!known && piece.x1 - piece.x0 > page.tall * 0.6 && piece.y1 - piece.y0 > page.tall * 0.5 && piece.y1 - piece.y0 < page.tall * 2.2) blind.push({ cell: piece.area, x0: piece.x0, y0: piece.y0, x1: piece.x1, y1: piece.y1 });
        if (progress && n % 4 === 3) progress((n + 1) / page.pieces.length);
      }
      return { w: page.w, h: page.h, scale: page.scale, tall: page.tall, soft: page.soft, bits: dayRows(page, bits), blind, cells: page.areas };
    }

    /** Everything written in a picture: pieces of text with their places, and the cells they stand in.
     *  `known` are the words of a PDF page: [{ text, x, y, w, size }], y at the foot of the letters. */
    tools.read = function (px, w, h, progress, known) {
      let page = tools.prepare(px, w, h);
      if (known && known.length) {
        const words = placed(page, known, w, h);
        if ([...words.values()].flat().length > known.length * 0.6) return readPieces(page, progress, words);
      }
      if (tools.letterChances) return readPieces(page.letters.length > 20 ? upright(px, w, h, page) : page, progress);
      let good = page.letters.length > 20 ? sense(page) : 100;
      // It may lie on its side or upside down.
      if (good < 66) {
        for (let turn = 1; turn < 4; turn++) {
          px = quarter(px, w, h);
          [w, h] = [h, w];
          const other = tools.prepare(px, w, h), sensible = sense(other);
          if (sensible > good + 12) { good = sensible; page = other; }
        }
      }
      return readPieces(page, progress);
    };

    const plain = (s) => s.replace(/<[^>]*>/g, '').replace(/&(lt|gt|quot|#39|amp);/g, (all, name) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' })[name]).trim();

    /** A small dot or square in front of a line: its bullet, which the engine often misses. */
    function dotBefore(px, w, h, x, foot, size) {
      const x0 = Math.max(0, Math.round(x - size * 3)), x1 = Math.round(x - size * 0.12), y0 = Math.max(0, Math.round(foot - size * 0.8)), y1 = Math.min(h - 1, Math.round(foot + size * 0.12));
      let left = -1, right = -1, top = h, low = -1;
      for (let X = x1; X >= x0; X--) {
        let any = false;
        for (let Y = y0; Y <= y1; Y++) if (px[Y * w + X] < 130) { any = true; if (Y < top) top = Y; if (Y > low) low = Y; }
        if (any) { if (right < 0) right = X; left = X; } else if (right >= 0 && left - X > size * 0.1) break;
      }
      const wide = right - left + 1, tall = low - top + 1;
      return right >= 0 && wide > size * 0.08 && wide < size * 0.75 && tall > size * 0.05 && tall < size * 0.6 && top > y0 && low < y1 ? left : -1;
    }

    /** Text in columns, or two pages of a book side by side, is read part by part: the engine mixes columns whose lines are not level. */
    function partsOf({ pieces, tall, w, h }) {
      const split = (box, deep) => {
        const mine = pieces.filter((p) => p.x0 >= box.x0 && p.x1 <= box.x1 && p.y0 >= box.y0 && p.y1 <= box.y1), lines = mine.filter((p) => p.x1 - p.x0 > tall * 8);
        let best = null;
        for (const { x0: at } of deep > 2 ? [] : lines) {
          const cut = at - tall * 0.7;
          if (lines.filter((p) => Math.abs(p.x0 - at) < tall).length < 4 || (best && Math.abs(best.cut - cut) < tall * 0.5)) continue;
          const over = mine.filter((p) => p.x0 < cut && p.x1 > cut - tall * 0.5).sort((a, b) => a.y0 - b.y0), edges = [box.y0, ...over.flatMap((p) => [p.y0, p.y1]), box.y1];
          for (let i = 0; i < edges.length; i += 2) {
            const [top, low] = [edges[i], edges[i + 1]], free = lines.filter((p) => p.y0 >= top && p.y1 <= low), left = free.filter((p) => p.x1 <= cut), right = free.filter((p) => p.x0 > cut);
            if (Math.min(left.length, right.length) < 4) continue;
            const [a, b] = [left, right].map((s) => [Math.min(...s.map((p) => p.y0)), Math.max(...s.map((p) => p.y1))]), both = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
            if (both > Math.min(a[1] - a[0], b[1] - b[0]) * 0.5 && (!best || free.length > best.count)) best = { cut: Math.round(cut), top: Math.round((top + Math.min(a[0], b[0])) / 2), low: Math.round((low + Math.max(a[1], b[1])) / 2), count: free.length };
          }
        }
        if (!best) return [box];
        const { cut, top, low } = best;
        return [{ ...box, y1: top }, ...split({ ...box, y0: top, y1: low, x1: cut }, deep + 1), ...split({ ...box, y0: top, y1: low, x0: cut }, deep + 1), { ...box, y0: low }].filter((b) => mine.some((p) => p.x0 >= b.x0 && p.x1 <= b.x1 && p.y0 >= b.y0 && p.y1 <= b.y1));
      };
      return split({ x0: 0, y0: 0, x1: w, y1: h }, 0);
    }

    /** A page of text, black on white, and what makes a word of a place on it. Each word tells how thick its strokes are, so bold ones can be found. */
    function paper({ w, h, ink }) {
      const px = new Uint8Array(w * h), dark = [];
      for (let i = 0; i < ink.length; i += 7) if (ink[i] > 60) dark.push(ink[i]);
      dark.sort((a, b) => a - b);
      const gain = 255 / Math.max(70, dark[Math.floor(dark.length * 0.85)] || 255);
      for (let i = 0; i < px.length; i++) px[i] = 255 - (ink[i] < 18 ? 0 : Math.min(255, ink[i] * gain));
      // Twice the ink through the length of its edge is how thick a stroke is, also when the picture is blurred.
      const word = (text, sure, x0, y0, x1, y1, size) => {
        let ink2 = 0, edge = 0;
        for (let Y = Math.max(1, y0 - 1); Y < Math.min(h, y1 + 1); Y++) for (let X = Math.max(1, x0 - 1), i = Y * w + X; X < Math.min(w, x1 + 1); X++, i++) {
          const dx = px[i] - px[i - 1], dy = px[i] - px[i - w];
          ink2 += 510 - 2 * px[i];
          edge += Math.sqrt(dx * dx + dy * dy);
        }
        return { text, sure, x0, y0, x1, y1, stroke: edge ? ink2 / edge / size : 0 };
      };
      return { px, word };
    }

    /** The cells of tables that are drawn with lines. */
    const cellsOf = ({ areas, tall, w, h }) => areas.filter((a) => { const wide = a.x1 - a.x0 + 1, high = a.y1 - a.y0 + 1; return wide > tall * 2 && high > tall && wide * high < w * h * 0.6 && a.size > wide * high * 0.6; }).map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 }));

    /** One page of text the right way up, as lines of words. */
    function lines(page) {
      const { w, h } = page, { px, word } = paper(page), out = [];
      // With much empty paper around a few words the engine sees odd letters, so each part ends close to its writing.
      const fit = ({ x0, y0, x1, y1 }) => {
        const across = new Uint16Array(w), edge = Math.round(page.tall * 1.5);
        let top = -1, low = -1;
        for (let y = y0; y < y1; y++) {
          let dark = 0;
          for (let x = x0, i = y * w + x; x < x1; x++, i++) if (px[i] < 130) { dark++; across[x]++; }
          if (dark > 2) { if (top < 0) top = y; low = y; }
        }
        const from = across.findIndex((n) => n > 2);
        let to = x1;
        while (to > from && !(across[to] > 2)) to--;
        return top < 0 || from < 0 ? null : { x0: Math.max(x0, from - edge), y0: Math.max(y0, top - edge), x1: Math.min(x1, to + edge), y1: Math.min(y1, low + edge) };
      };
      for (const part of look({ w, h, px }, 3, partsOf(page).map(fit).filter(Boolean)).join('').split(/<span class='ocr_(?=line|header|textfloat|caption)/).slice(1)) {
        const l = part.match(/bbox (\d+) (\d+) (\d+) (\d+); baseline (\S+) (\S+); x_size ([\d.]+)/);
        if (!l) continue;
        const x = +l[1], foot = (at) => +l[4] + +l[6] + (at - x) * l[5], size = +l[7], words = [];
        for (const m of part.matchAll(/ocrx_word'[^>]*bbox (\d+) (\d+) (\d+) (\d+); x_wconf (\d+)[^>]*>(.*?)<\/span>/g)) {
          const [x0, y0, x1, y1] = m.slice(1, 5).map(Number), text = plain(m[6]);
          if (text) words.push(word(text, +m[5], x0, y0, x1, y1, size));
        }
        if (words.length) out.push({ size, foot: foot(words[0].x0), slope: +l[5], dot: dotBefore(px, w, h, words[0].x0, foot(words[0].x0), size), words });
      }
      // The engine can pass over a heading that stands beside a picture. What it left out is read by itself.
      const found = out.flatMap((l) => l.words), seen = (b) => found.some((v) => v.x0 < b.x1 + 3 && v.x1 > b.x0 - 3 && v.y0 < b.y1 + 3 && v.y1 > b.y0 - 3);
      const even = ({ letters }) => { const high = letters.map(heightOf).sort((a, b) => a - b), mid = high[high.length >> 1]; return letters.length > 2 && mid > page.tall * 0.6 && high.filter((v) => v > mid * 0.55 && v < mid * 1.8).length > letters.length * 0.75; };
      const missed = page.pieces.filter((p) => p.x1 - p.x0 > page.tall * 2 && even(p) && p.letters.filter(seen).length < p.letters.length * 0.2).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0)).slice(0, 12);
      for (const piece of missed) {
        const words = readPiece(page, piece).best, high = piece.letters.map(heightOf).sort((a, b) => a - b), top = high[Math.floor(high.length * 0.8)], size = top / 0.76;
        if (sure(words) < 75 || !words.some((v) => /\p{L}{2}/u.test(v[0]))) continue;
        const feet = piece.letters.filter((b) => heightOf(b) > top * 0.6).map((b) => b.y1 + 1).sort((a, b) => a - b), foot = feet[feet.length >> 1];
        out.push({ size, foot, slope: 0, dot: dotBefore(px, w, h, words[0][2], foot, size), words: words.map(([text, how, ...box]) => word(text, how, ...box.map(Math.round), size)) });
      }
      return { w, h, lines: out, cells: cellsOf(page) };
    }

    /** The lines of a blurry page, from left to right and column by column. Lines that stand close together touch each other
     *  there, so a piece with several is cut where the least ink is, and what stands on one level is joined again. */
    function rowsOf(page) {
      const { w, ink, marks, tall } = page, parts = partsOf(page), boxOf = (letters, area) => ({ area, letters, x0: Math.min(...letters.map((b) => b.x0)), y0: Math.min(...letters.map((b) => b.y0)), x1: Math.max(...letters.map((b) => b.x1)), y1: Math.max(...letters.map((b) => b.y1)) });
      const cut = (piece) => {
        const high = heightOf(piece), sum = new Float64Array(high), near = Math.round(tall * 0.55), far = Math.round(tall * 1.4), cuts = [];
        if (high < tall * 1.7) return [piece];
        for (const b of piece.letters) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0, i = y * w + x; x <= b.x1; x++, i++) if (marks[i] === b.id) sum[y - piece.y0] += ink[i];
        for (let y = near; y < high - near; y++) {
          const around = sum.subarray(y - near, y + near + 1), above = Math.max(...sum.subarray(Math.max(0, y - far), y)), below = Math.max(...sum.subarray(y + 1, y + far + 1));
          if (sum[y] < Math.min(above, below) * 0.5 && sum[y] <= Math.min(...around) && !(cuts.length && y - cuts[cuts.length - 1] < tall * 0.9)) cuts.push(y);
        }
        return [...cuts, high].map((end, i) => {
          const top = piece.y0 + (i ? cuts[i - 1] : 0), low = piece.y0 + end - (i < cuts.length ? 0 : 1);
          return piece.letters.filter((b) => Math.min(b.y1, low) - Math.max(b.y0, top) + 1 > Math.min(heightOf(b) * 0.5, tall * 0.35)).map((b) => ({ ...b, y0: Math.max(b.y0, top), y1: Math.min(b.y1, low) }));
        }).filter((letters) => letters.length).map((letters) => boxOf(letters, piece.area));
      };
      const measured = (row) => {
        const usual = quantile(row.letters.map(heightOf), 0.7), main = row.letters.filter((b) => heightOf(b) > usual * 0.6), foot = quantile(main.map((b) => b.y1), 0.35) + 1, x = (row.x0 + row.x1) / 2, y = (row.y0 + row.y1) / 2;
        return { ...row, foot, part: (parts.findIndex((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) + parts.length + 1) % (parts.length + 1), size: (foot - quantile(main.map((b) => b.y0), 0.25)) / 0.76 };
      };
      const rows = [];
      for (const row of page.pieces.flatMap(cut).map(measured).filter((r) => r.size > 0).sort((a, b) => a.x0 - b.x0)) {
        const home = rows.findIndex((r) => r.part === row.part && r.area === row.area && Math.abs(r.foot - row.foot) < tall * 0.4 && row.x0 - r.x1 < tall * 1.3 && Math.abs(Math.log(r.size / row.size)) < 0.35);
        if (home < 0) rows.push(row); else rows[home] = measured(boxOf([...rows[home].letters, ...row.letters], row.area));
      }
      return rows.sort((a, b) => a.part - b.part || a.foot - b.foot || a.x0 - b.x0);
    }

    /** The words of a blurry page, in the same form. Only the network can read it, line by line. `clear` tells how well, from 0 to 1. */
    function blurryLines(page, progress) {
      const { w, h } = page, { px, word } = paper(page), out = [], rows = rowsOf(page), clear = [];
      if (!tools.knowsEnglish()) tools.openWordList(engine.FS.readFile('eng.traineddata'));
      // Heights that differ only a little are the same, or thin and bold strokes could not be told apart.
      const even = (row) => { const near = rows.filter((o) => Math.abs(Math.log(o.size / row.size)) < 0.13).flatMap((o) => Array(Math.ceil((o.x1 - o.x0) / page.tall)).fill(o.size)); return quantile(near, 0.5); };
      /** A long line in parts of a length that the network knows, cut at the widest gaps. */
      const partsOfLine = (row) => {
        const most = heightOf(row) * 1.36 * 20, list = [...row.letters].sort((a, b) => a.x0 - b.x0);
        if (row.x1 - row.x0 < most) return [row];
        let at = 0, gap = -Infinity;
        for (let i = 1, end = list[0].x1; i < list.length; i++) {
          const x = list[i].x0, middle = 1 - Math.abs((x - row.x0) / (row.x1 - row.x0) - 0.5) * 2;
          if (middle > 0.3 && x - end + middle * page.tall * 0.3 > gap) { gap = x - end + middle * page.tall * 0.3; at = i; }
          end = Math.max(end, list[i].x1);
        }
        return at ? [list.slice(0, at), list.slice(at)].flatMap((letters) => partsOfLine({ ...row, letters, x0: letters[0].x0, x1: Math.max(...letters.map((b) => b.x1)) })) : [row];
      };
      /** The place of a word. `x0` is somewhere in its first letter, `x1` in the gap behind it, and `least` where it can begin at most. */
      const inkIn = (x0, x1, least, y0, y1) => {
        const on = (X, Y) => px[Y * w + X] < 140, column = (X) => { for (let Y = y0; Y <= y1; Y++) if (on(X, Y)) return true; return false; }, level = (Y) => { for (let X = x0; X <= x1; X++) if (on(X, Y)) return true; return false; };
        while (x0 < x1 && !column(x0)) x0++;
        for (let X = x0 - 1; X >= least && x0 - X < page.tall * 0.14; X--) if (column(X)) x0 = X;
        while (x1 > x0 && !column(x1)) x1--;
        while (y0 < y1 && !level(y0)) y0++;
        while (y1 > y0 && !level(y1)) y1--;
        return [x0, y0, x1, y1];
      };
      rows.forEach((row, n) => {
        const { foot } = row, size = even(row), words = [];
        for (const part of partsOfLine(row)) {
          const cut = strip(page, part), chances = tools.letterChances(cut.gray, cut.wide), found = tools.understandText(chances);
          clear.push(...Array(Math.ceil((part.x1 - part.x0) / page.tall)).fill(tools.clearness(chances)));
          found.forEach((v, i) => {
            const [x0, x1, least] = [cut.toPage(v.from), i < found.length - 1 ? cut.toPage(v.to) : part.x1, i ? cut.toPage(found[i - 1].to) : part.x0].map((x) => Math.max(0, Math.min(w - 1, Math.round(x))));
            words.push(word(v.text, v.sure, ...inkIn(x0, Math.max(x0, x1), least, Math.max(0, row.y0), Math.min(h - 1, row.y1)), size));
          });
        }
        if (words.length) out.push({ size, foot, slope: 0, dot: dotBefore(px, w, h, words[0].x0, foot, size), words });
        if (progress && n % 4 === 3) progress((n + 1) / rows.length);
      });
      return { w, h, lines: out, cells: cellsOf(page), clear: quantile(clear, 0.4) };
    }

    /** A page for the network. A few lines already show it when nobody can read it. */
    function blurry(px, w, h, page, progress) {
      const best = page.letters.length > 20 ? upright(px, w, h, page, 'network') : page;
      return best.clear > 0 && best.clear < 0.65 ? { w: best.w, h: best.h, lines: [], cells: [], clear: best.clear } : blurryLines(best, progress);
    }

    /** The words on a photo or scan of a page. A page that lies on its side is turned first. */
    tools.readPage = function (px, w, h, progress) {
      const way = tools.letterChances ? 'either' : true;
      let best = null, good = -1, src = px, W = w, H = h, page = tools.prepare(px, w, h, way);
      for (let turn = 0; turn < 4; turn++) {
        if (turn) { src = quarter(src, W, H); [W, H] = [H, W]; page = tools.prepare(src, W, H, way); }
        // How blurry it is shows only when its lines do not stand on their side.
        if (page.forNetwork) return blurry(src, W, H, page, progress);
        busy = progress || null;
        const read = lines(page), letters = read.lines.reduce((n, l) => n + l.words.reduce((sum, v) => sum + (v.sure >= 70 && /[a-z\d]{2}/i.test(v.text) ? v.text.length : 0), 0), 0);
        if (letters > good) { good = letters; best = page.blurry ? { ...read, clear: quantile(read.lines.flatMap((l) => l.words.map((v) => v.sure)), 0.5) / 100 } : read; }
        busy = null;
        // A page that is upright gives most of its letters back.
        if (page.letters.length < 25 || letters > page.letters.length * 0.4) break;
      }
      return best;
    };
  };
})(globalThis.Isk = globalThis.Isk || {});
