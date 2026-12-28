/* Prepares a picture for the text reader: finds the cells, turns every colour
 * scheme into black on white, straightens, removes table lines, and cuts out
 * each piece of text on its own.
 *
 * It runs in a worker, which is started from this function's own source text
 * (a page opened by double-click may not load worker files). So everything it
 * needs must stay inside.
 */
(function (Isk) {
  'use strict';

  Isk.pictureTools = function (tools) {
    const PIXELS = 4e6; // working size: small print stays legible, phones stay quick
    const F = 3;        // colours are judged on a copy this many times smaller

    /* ---------- Pixels ---------- */

    /** Colour pixels (3 bytes each) at another size, turned by a slope. */
    function resample(src, w, h, k, slope) {
      const W = Math.max(F, Math.round(w * k)), H = Math.max(F, Math.round(h * k)), out = new Uint8Array(W * H * 3);
      const each = k < 0.75 ? 2 : 1; // shrinking: average four samples, so thin strokes survive
      const cos = 1 / Math.sqrt(1 + slope * slope) / k, sin = slope * cos, cx = W / 2, cy = H / 2, right = w - 1.001, low = h - 1.001;
      for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 3) {
        let r = 0, g = 0, b = 0;
        for (let s = 0; s < each * each; s++) {
          const px = x + (each === 2 ? 0.25 + 0.5 * (s & 1) : 0.5) - cx, py = y + (each === 2 ? 0.25 + 0.5 * (s >> 1) : 0.5) - cy;
          let fx = px * cos - py * sin + w / 2 - 0.5, fy = px * sin + py * cos + h / 2 - 0.5;
          fx = fx < 0 ? 0 : fx > right ? right : fx;
          fy = fy < 0 ? 0 : fy > low ? low : fy;
          const x0 = fx | 0, y0 = fy | 0, a = fx - x0, c = fy - y0, i = (y0 * w + x0) * 3, j = i + w * 3;
          const p = (1 - a) * (1 - c), q = a * (1 - c), u = (1 - a) * c, v = a * c;
          r += src[i] * p + src[i + 3] * q + src[j] * u + src[j + 3] * v;
          g += src[i + 1] * p + src[i + 4] * q + src[j + 1] * u + src[j + 4] * v;
          b += src[i + 2] * p + src[i + 5] * q + src[j + 2] * u + src[j + 5] * v;
        }
        const t = each * each;
        out[o] = r / t; out[o + 1] = g / t; out[o + 2] = b / t;
      }
      return { px: out, w: W, h: H };
    }

    /** A copy F times smaller, each pixel the average of F x F. Camera noise mostly cancels out. */
    function shrink({ px, w, h }) {
      const W = Math.floor(w / F), H = Math.floor(h / F), out = new Uint8Array(W * H * 3);
      for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++, o++) {
        let sum = 0;
        for (let v = 0; v < F; v++) for (let u = 0, i = ((y * F + v) * w + x * F) * 3 + c; u < F; u++, i += 3) sum += px[i];
        out[o] = sum / (F * F);
      }
      return { px: out, w: W, h: H };
    }

    /** How strongly neighbouring pixels differ by chance: near 0 for screenshots, more for photos. */
    function grain({ px, w, h }) {
      const diffs = new Uint32Array(256), n = w * h - 1;
      let count = 0, seen = 0, v = 0;
      for (let i = 0; i < n; i += 5, count++) diffs[Math.abs(px[i * 3 + 1] - px[i * 3 + 4])]++;
      while ((seen += diffs[v]) < count * 0.6) v++;
      return v;
    }

    /* ---------- Connected parts ---------- */

    const root = (up, i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
    const join = (up, a, b) => { a = root(up, a); b = root(up, b); if (a < b) up[b] = a; else up[a] = b; };

    /** Join neighbouring pixels that `same(i, j)` allows; keep the parts big enough to be a page or a cell: at least a letter high (`tall`), if that is known, and higher than `low`. */
    function bigParts(w, h, free, same, step, tall, low = 0) {
      const { label, boxes } = partsIn(w, h, free, same, tall, low);
      return fill(label, w, h, boxes, step);
    }
    function partsIn(w, h, free, same, tall, low) {
      const n = w * h, up = new Int32Array(n), size = new Int32Array(n);
      for (let i = 0; i < n; i++) up[i] = i;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (free && !free[i]) continue;
        if (x < w - 1 && (!free || free[i + 1]) && same(i, i + 1)) join(up, i, i + 1);
        if (y < h - 1 && (!free || free[i + w]) && same(i, i + w)) join(up, i, i + w);
      }
      for (let i = 0; i < n; i++) { up[i] = root(up, i); size[up[i]]++; }
      const page = Math.min(w, h) * 0.012, across = Math.max(14 / F, tall ? Math.min(page, tall * 0.9) : page), least = tall ? Math.min(n * 0.0006, tall * tall * 3) : n * 0.0006, id = new Map(), boxes = [];
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const r = up[i];
        if (size[r] < least || (free && !free[i])) continue;
        const b = id.get(r);
        if (!b) id.set(r, { x0: x, y0: y, x1: x, y1: y, size: size[r] });
        else { if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; b.y1 = y; }
      }
      const label = new Int32Array(n).fill(-1);
      for (const [r, b] of id) if (b.x1 - b.x0 >= across && b.y1 - b.y0 >= Math.max(across, low)) { b.id = boxes.length; boxes.push(b); } else id.delete(r);
      for (let i = 0; i < n; i++) if (!free || free[i]) { const b = id.get(up[i]); if (b) label[i] = b.id; }
      return { label, boxes };
    }

    /** Give every pixel to a part. `core` still tells which ones were sure from the start. */
    function fill(label, w, h, parts, step) {
      const core = label.slice();
      spread(label, w, h, step);
      measure(label, w, h, parts);
      return { label, core, parts };
    }

    /** The box around each part, without the odd pixels that stick out of it. */
    function measure(label, w, h, parts) {
      const rows = new Int32Array(parts.length * h), cols = new Int32Array(parts.length * w);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (parts.length) { rows[label[i] * h + y]++; cols[label[i] * w + x]++; }
      // The main stretch of rows (or columns) that are not nearly empty. A page with holes has no main stretch.
      const ends = (counts, from, length) => {
        const line = counts.subarray(from, from + length), all = line.reduce((sum, v) => sum + v, 0);
        let half = 0, best = [line.findIndex((v) => v), line.length - 1 - [...line].reverse().findIndex((v) => v)], start = -1, sum = 0;
        for (const v of line.slice().sort()) { half += v; if (half * 2 >= all) { half = v * 0.4; break; } }
        for (let i = 0; i <= length; i++) {
          if (i < length && line[i] && line[i] >= half) { if (start < 0) start = i; sum += line[i]; continue; }
          if (sum > all * 0.75) best = [start, i - 1];
          start = -1; sum = 0;
        }
        return best;
      };
      for (const p of parts) { [p.y0, p.y1] = ends(rows, p.id * h, h); [p.x0, p.x1] = ends(cols, p.id * w, w); }
    }

    /** Every pixel left over joins a part beside it: over the gentlest steps first, so the
     *  page never flows into a coloured cell. `step(i, j)` says how different two pixels are. */
    function spread(label, w, h, step) {
      const n = w * h, queue = new Int32Array(n);
      if (!label.some((v) => v >= 0)) { label.fill(0); return; }
      for (const limit of step ? [6, 14, 28, 60, 999] : [999]) {
        let head = 0, tail = 0;
        const reach = (i, j) => { if (label[j] < 0 && (limit === 999 || step(i, j) <= limit)) { label[j] = label[i]; queue[tail++] = j; } };
        for (let i = 0; i < n; i++) if (label[i] >= 0) queue[tail++] = i;
        while (head < tail) {
          const i = queue[head++], x = i % w;
          if (x > 0) reach(i, i - 1);
          if (x < w - 1) reach(i, i + 1);
          if (i >= w) reach(i, i - w);
          if (i < n - w) reach(i, i + w);
        }
        if (tail === n) break;
      }
    }

    /** Connected strokes as boxes: mostly one per letter. */
    function strokes(ink, w, h, level) {
      const n = w * h, up = new Int32Array(n).fill(-1), boxes = [];
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (ink[i] <= level) continue;
        up[i] = i;
        if (x && up[i - 1] >= 0) join(up, i - 1, i);
        if (y) {
          if (up[i - w] >= 0) join(up, i - w, i);
          if (x && up[i - w - 1] >= 0) join(up, i - w - 1, i);
          if (x < w - 1 && up[i - w + 1] >= 0) join(up, i - w + 1, i);
        }
      }
      // A pixel's link always points back to an earlier one, so numbers can be handed down in one pass.
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (up[i] < 0) continue;
        if (up[i] === i) {
          up[i] = -2 - boxes.length;
          boxes.push({ x0: x, y0: y, x1: x, y1: y, size: 1, id: boxes.length });
        } else {
          up[i] = up[up[i]];
          const b = boxes[-2 - up[i]];
          if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; b.y1 = y;
          b.size++;
        }
      }
      for (let i = 0; i < n; i++) up[i] = up[i] < -1 ? -2 - up[i] : -1;
      return { boxes, label: up };
    }

    const H = (b) => b.y1 - b.y0 + 1, W = (b) => b.x1 - b.x0 + 1;
    const quantile = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };

    /* ---------- Colours and ink ---------- */

    /** Places of one colour: the page, coloured cells, blocks. `blurry` is how high blurry letters are, if they are,
     *  and `tall` how high the letters are, once that is known. */
    function findTones(small, blurry, tall) {
      const { px, w, h } = small, noise = grain(small), limit = Math.min(8, 3 + noise);
      const step = (i, j) => Math.max(Math.abs(px[i * 3] - px[j * 3]), Math.abs(px[i * 3 + 1] - px[j * 3 + 1]), Math.abs(px[i * 3 + 2] - px[j * 3 + 2]));
      const first = bigParts(w, h, null, (i, j) => step(i, j) <= limit, step, 0, blurry * 0.8);
      // A whole blurry word can look like a place too, but it is no higher than a line of writing.
      const real = (tones) => {
        const keep = tones.parts.filter((p) => H(p) > blurry * 1.8 || (H(p) > blurry * 1.4 && W(p) > blurry * 4.5)), id = new Map(keep.map((p, i) => [p.id, i]));
        return keep.length === tones.parts.length ? tones : fill(tones.core.map((v) => (id.has(v) ? id.get(v) : -1)), w, h, keep.map((p, i) => ({ ...p, id: i })), step);
      };
      // The noise of a small picture tears a dark strip into thin layers. What is left over and holds together a little more
      // loosely is a place too, if it is higher than a line of writing, wide, and mostly filled.
      if (noise < 2 && tall && !blurry) {
        const { label, boxes } = partsIn(w, h, first.core.map((v) => (v < 0 ? 1 : 0)), (i, j) => step(i, j) <= 14, 0, tall * 1.5), more = new Map();
        for (const b of boxes) if (W(b) >= H(b) * 1.6 && b.size > W(b) * H(b) * 0.55) more.set(b.id, first.parts.length + more.size);
        if (more.size) return fill(first.core.map((v, i) => (more.has(label[i]) ? more.get(label[i]) : v)), w, h, [...first.parts, ...boxes.filter((b) => more.has(b.id)).map((b) => ({ ...b, id: more.get(b.id) }))], step);
      }
      if (noise < 2) return real(first);
      // Edges are soft on a photo, so a pale block may run into the page. Cut every place along its edges.
      const flat = plain(small, 6 + noise * 1.2), cut = bigParts(w, h, flat, (i, j) => first.core[i] >= 0 && first.core[i] === first.core[j], step, 0, blurry * 0.8);
      const label = cut.core, whole = new Map();
      for (let i = 0; i < label.length; i++) if (label[i] >= 0) whole.set(first.core[i], -1);
      // Places that are all edge, like a small cell full of writing, stay as they were.
      for (let i = 0; i < label.length; i++) {
        const f = first.core[i];
        if (f < 0 || label[i] >= 0) continue;
        if (!whole.has(f)) { whole.set(f, cut.parts.length); cut.parts.push({ ...first.parts[f], id: cut.parts.length }); }
        label[i] = whole.get(f);
      }
      return real(fill(label, w, h, cut.parts, step));
    }

    /** Marks the pixels where the colour does not change much from one side to the other. */
    function plain({ px, w, h }, limit) {
      const n = w * h, out = new Uint8Array(n).fill(1), one = new Uint8Array(n);
      for (let c = 0; c < 3; c++) {
        for (let i = 0; i < n; i++) one[i] = px[i * 3 + c];
        const calm = soften(one, w, h);
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
          if (Math.abs(calm[y > 1 ? i - w * 2 : i] - calm[y < h - 2 ? i + w * 2 : i]) > limit || Math.abs(calm[x > 1 ? i - 2 : i] - calm[x < w - 2 ? i + 2 : i]) > limit) out[i] = 0;
        }
      }
      return out;
    }

    /** The usual colour around every spot, for each place in it. Writing covers less than the
     *  paper does, so the most common colour is the background, whatever the colour scheme. */
    function findTints({ px, w, h }, { label, core, parts }, near = 1) {
      const SIZE = 12, BINS = 32, cols = Math.ceil(w / SIZE), rows = Math.ceil(h / SIZE), index = new Map(), keys = [];
      let sums = new Float32Array(4 * BINS * cols * rows * 2);
      const whole = parts.map(() => [0, 0, 0, 0]);
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
        let last = -1, at = 0;
        for (let y = ty * SIZE; y < Math.min(h, (ty + 1) * SIZE); y++) for (let x = tx * SIZE, i = y * w + x; x < Math.min(w, (tx + 1) * SIZE); x++, i++) {
          if (label[i] !== last) {
            last = label[i];
            const key = (ty * cols + tx) * 4096 + last;
            at = index.get(key);
            if (at === undefined) {
              at = keys.length;
              index.set(key, at); keys.push([ty, tx, last]);
              if ((at + 1) * 4 * BINS > sums.length) { const more = new Float32Array(sums.length * 2); more.set(sums); sums = more; }
            }
          }
          if (core[i] !== last) continue; // writing and edges say nothing about the background
          const a = i * 3, r = px[a], g = px[a + 1], b = px[a + 2], o = (at * BINS + ((r * 3 + g * 6 + b) / 10 >> 3)) * 4, all = whole[last];
          sums[o]++; sums[o + 1] += r; sums[o + 2] += g; sums[o + 3] += b;
          if (all) { all[0]++; all[1] += r; all[2] += g; all[3] += b; }
        }
      }
      // Look a little around each square too, so one big bold letter cannot pass for the background.
      const tint = new Float32Array(keys.length * 4), hist = new Float32Array(BINS * 4);
      keys.forEach(([ty, tx, part], t) => {
        hist.fill(0);
        // Squares full of writing have no background of their own: look farther until there is some.
        for (let r = near, seen = 0; r < 14 && seen < 6; r = r * 2 + 1) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
          const at = tx + u < 0 || tx + u >= cols || (r > near && Math.max(Math.abs(u), Math.abs(v)) <= (r - 1) / 2) ? undefined : index.get(((ty + v) * cols + tx + u) * 4096 + part);
          if (at !== undefined) for (let k = 0, o = at * BINS * 4; k < BINS * 4; k++) { hist[k] += sums[o + k]; if (k % 4 === 0) seen += sums[o + k]; }
        }
        let best = 0, most = -1, total = 0;
        for (let v = 0; v < BINS; v++) {
          const c = (v ? hist[v * 4 - 4] : 0) + hist[v * 4] * 1.01 + (v < BINS - 1 ? hist[v * 4 + 4] : 0);
          total += hist[v * 4];
          if (c > most) { most = c; best = v; }
        }
        let c = 0, r = 0, g = 0, b = 0;
        // Nothing sure around here: the colour of the place as a whole, counted for little.
        if (total < 6) { const [n, x, y, z] = whole[part] && whole[part][0] ? whole[part] : [1, 255, 255, 255]; tint.set([0.02, x / n * 0.02, y / n * 0.02, z / n * 0.02], t * 4); return; }
        for (let v = Math.max(0, best - 1); v <= Math.min(BINS - 1, best + 1); v++) { c += hist[v * 4]; r += hist[v * 4 + 1]; g += hist[v * 4 + 2]; b += hist[v * 4 + 3]; }
        const weight = Math.min(total, 150) / 150 / c;
        tint.set([weight * c, r * weight, g * weight, b * weight], t * 4);
      });
      return { SIZE: SIZE * F, cols, rows, at: (row, col, part) => { const k = index.get((row * cols + col) * 4096 + part); return k === undefined ? -1 : k * 4; }, tint };
    }

    /** How much every pixel stands out from the background around it, 0 to 255.
     *  What is a little lighter than a light background is paper of another shade, not writing. */
    function inkMap({ px, w, h }, small, label, { SIZE, cols, rows, at, tint }) {
      const ink = new Uint8Array(w * h), t = [0, 0, 0, 0];
      for (let y = 0; y < h; y++) {
        const fy = Math.max(0, Math.min(rows - 1, (y + 0.5) / SIZE - 0.5)), y0 = fy | 0, y1 = Math.min(rows - 1, y0 + 1), v = fy - y0, line = Math.min(small.h - 1, y / F | 0) * small.w;
        let part = -1, square = -1;
        for (let x = 0, i = y * w; x < w; x++, i++) {
          const fx = Math.max(0, Math.min(cols - 1, (x + 0.5) / SIZE - 0.5)), x0 = fx | 0, u = fx - x0, here = label[line + Math.min(small.w - 1, x / F | 0)];
          if (here !== part || x0 !== square) {
            const x1 = Math.min(cols - 1, x0 + 1);
            part = here; square = x0;
            t[0] = at(y0, x0, part); t[1] = at(y0, x1, part); t[2] = at(y1, x0, part); t[3] = at(y1, x1, part);
          }
          let c = 0, r = 0, g = 0, b = 0;
          for (let k = 0; k < 4; k++) {
            const o = t[k];
            if (o < 0) continue;
            const m = (k & 1 ? u : 1 - u) * (k & 2 ? v : 1 - v) + 1e-4;
            c += tint[o] * m; r += tint[o + 1] * m; g += tint[o + 2] * m; b += tint[o + 3] * m;
          }
          const a = i * 3;
          r /= c; g /= c; b /= c;
          const dr = Math.abs(px[a] - r) / (r > 127 ? r : 255 - r), dg = Math.abs(px[a + 1] - g) / (g > 127 ? g : 255 - g), db = Math.abs(px[a + 2] - b) / (b > 127 ? b : 255 - b);
          const d = dr > dg ? (dr > db ? dr : db) : dg > db ? dg : db;
          const shade = (r * 3 + g * 6 + b) / 10, pale = shade > 190 && d < 0.24 && (px[a] * 3 + px[a + 1] * 6 + px[a + 2]) / 10 > shade;
          ink[i] = d >= 1 ? 255 : d * 255 * (pale ? Math.max(0.1, (d - 0.16) / 0.08) : 1);
        }
      }
      return ink;
    }

    /** Average of three by three, to calm the noise of a photo. */
    function soften(src, w, h) {
      const mid = new Uint8Array(src.length), out = new Uint8Array(src.length);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) mid[i] = (src[x ? i - 1 : i] + src[i] + src[x < w - 1 ? i + 1 : i]) / 3;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) out[i] = (mid[y ? i - w : i] + mid[i] + mid[y < h - 1 ? i + w : i]) / 3;
      return out;
    }

    /** How dark the writing is around every square of a grid, as the factor that would make it black enough. */
    function lifts(ink, w, h, SIZE, black, most) {
      const cols = Math.ceil(w / SIZE), rows = Math.ceil(h / SIZE), top = new Float32Array(cols * rows), gain = new Float32Array(cols * rows), hist = new Uint32Array(256);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        hist.fill(0);
        let count = 0;
        for (let y = r * SIZE; y < Math.min(h, (r + 1) * SIZE); y++) for (let x = c * SIZE, i = y * w + x; x < Math.min(w, (c + 1) * SIZE); x++, i++) if (ink[i] > 30) { hist[ink[i]]++; count++; }
        let v = 255;
        for (let left = count * 0.1; v > 0 && (left -= hist[v]) > 0;) v--;
        top[r * cols + c] = count > Math.min(12, SIZE * SIZE * 0.06) ? v : 0;
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        let dark = 0;
        for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (r + v >= 0 && r + v < rows && c + u >= 0 && c + u < cols) dark = Math.max(dark, top[(r + v) * cols + c + u]);
        gain[r * cols + c] = dark < 45 ? 1 : Math.min(most, Math.max(1, black / dark));
      }
      return { SIZE, cols, rows, gain };
    }

    /** Lift faint writing, so one rule for "this is ink" fits all of it. A wide look round is steady;
     *  a close one, no farther than a line of text, sees grey small print right below black. */
    function evenOut(ink, w, h, tall) {
      const far = lifts(ink, w, h, 36, 165, 2.2), near = lifts(ink, w, h, Math.max(8, Math.round(tall * 0.55)), 140, 2), { SIZE, cols, rows, gain } = near;
      for (let y = 0, i = 0; y < h; y++) {
        const fy = Math.max(0, Math.min(rows - 1, (y + 0.5) / SIZE - 0.5)), r0 = fy | 0, r1 = Math.min(rows - 1, r0 + 1), v = fy - r0, row = (y / 36 | 0) * far.cols;
        for (let x = 0; x < w; x++, i++) {
          if (ink[i] < 20) continue;
          // Smoothly from square to square, so no letter is cut where two of them meet.
          const fx = Math.max(0, Math.min(cols - 1, (x + 0.5) / SIZE - 0.5)), c0 = fx | 0, c1 = Math.min(cols - 1, c0 + 1), u = fx - c0;
          const close = (gain[r0 * cols + c0] * (1 - u) + gain[r0 * cols + c1] * u) * (1 - v) + (gain[r1 * cols + c0] * (1 - u) + gain[r1 * cols + c1] * u) * v;
          const g = Math.max(close, far.gain[row + (x / 36 | 0)]);
          if (g > 1) ink[i] = Math.min(255, ink[i] * g);
        }
      }
    }

    /* ---------- Lines and cells ---------- */

    /** The lines of a table: thin, straight, and longer than any stroke of a letter.
     *  Marks 1 for the line itself, 2 where it carries on through a crossing or a small break.
     *  On a page of `text` a short one can also be a bracket, a tall letter of a heading or a dash.
     *  `blurry` ones are thicker, pale at the sides, and some are paler than the sides of others. */
    function findLines(ink, w, h, level, tall, text, blurry) {
      const n = w * h, thin = blurry ? Math.round(tall * 1.15) : Math.max(5, Math.min(12, Math.round(tall * 0.5))), long = blurry ? tall * 2.4 : Math.max(30, tall * 1.6), past = blurry ? Math.round(tall * 0.5) : thin + 4, line = new Uint8Array(n), mask = new Uint8Array(n);
      /** How thick is a run of ink across a line? 0 if it is no line. A blurry one is measured where it is at least half as dark as its middle. */
      const across = (from, count, step, limit) => {
        if (count > thin || !blurry) return count > thin ? 0 : 1;
        let most = 0, a = 0, b = count - 1;
        for (let k = 0, i = from; k < count; k++, i += step) if (ink[i] > most) most = ink[i];
        while (ink[from + a * step] * 2 < most) a++;
        while (ink[from + b * step] * 2 < most) b--;
        return b - a < tall * limit ? b - a + 1 : 0;
      };
      /** How much of a small place is taken: by lines that were found, or by ink. */
      const taken = (x0, x1, y0, y1, on) => { let sum = 0, all = 0; for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) { all++; if (on(y * w + x)) sum++; } return all ? sum / all : 0; };
      const isLine = (i) => (line[i] & 1) > 0, isInk = (i) => ink[i] > level, beside = Math.round(tall * 0.45);
      const tied = (b) => taken(b.x0 - 1, b.x1 + 1, b.y0 - thin - 4, b.y0, isLine) > 0 && taken(b.x0 - 1, b.x1 + 1, b.y1, b.y1 + thin + 4, isLine) > 0;
      const alone = (b) => taken(b.x0, b.x1, b.y0 - beside, b.y0 - 2, isInk) < 0.04 && taken(b.x0, b.x1, b.y1 + 2, b.y1 + beside, isInk) < 0.04;
      /** Thickness is measured across the line; a row of letters is far too thick to pass. */
      const measure = (down, limit) => {
        mask.fill(0);
        if (down) {
          for (let y = 0; y < h; y++) for (let x = 0, start = -1, i = y * w; x <= w; x++, i++) {
            const on = x < w && ink[i] > level;
            if (on && start < 0) start = x;
            if (!on && start >= 0) { mask.fill(across(y * w + start, x - start, 1, limit), y * w + start, i); start = -1; }
          }
        } else {
          const start = new Int32Array(w).fill(-1);
          for (let y = 0, i = 0; y <= h; y++) for (let x = 0; x < w; x++, i++) {
            const on = y < h && ink[i] > level;
            if (on && start[x] < 0) start[x] = y;
            if (!on && start[x] >= 0) { const thick = across(start[x] * w + x, y - start[x], w, limit); if (thick) for (let k = start[x]; k < y; k++) mask[k * w + x] = thick; start[x] = -1; }
          }
        }
      }, usual = [0, 0];
      for (const [turn, down] of [false, true, false].entries()) {
        // The lines of a blurry table are all as thick, so in the last round small print does not pass any more.
        const strict = turn > 1 && usual[0] > 0;
        measure(down, strict ? Math.min(0.65, usual[0] * 1.4 / tall) : down ? 0.9 : 0.65);
        // Where two lines cross, each goes on through the other: in low rows and narrow columns the pieces between are too short to be lines.
        const [rows, along, side, on] = down ? [w, h, 1, w] : [h, w, w, 1];
        if (turn) for (let a = 0; a < rows; a++) for (let s = 1, i = a * side + on, from = 0; s < along; s++, i += on) {
          if (mask[i]) { if (from && s - from <= thin + 3) for (let k = i - on; !mask[k]; k -= on) mask[k] = mask[i]; from = 0; }
          else if (!line[i] || ink[i] <= level) from = 0;
          else if (mask[i - on]) from = s;
        }
        const { boxes, label } = strokes(mask, w, h, 0);
        // The lines of a blurry table are about equally thick. A short stretch that is thicker is a word without tall letters.
        const thick = new Float32Array(boxes.length), dark = new Float32Array(boxes.length), length = (b) => (down ? H(b) : W(b));
        if (blurry) for (let i = 0; i < n; i++) if (label[i] >= 0) { thick[label[i]] += mask[i] / boxes[label[i]].size; dark[label[i]] += ink[i] / boxes[label[i]].size; }
        const most = Math.max(tall * 0.48, quantile(boxes.filter((b) => length(b) > tall * 8).map((b) => thick[b.id]), 0.75) * 1.1 + 1);
        const good = boxes.map((b) => { const along = length(b); return along >= long && (down ? W(b) : H(b)) <= (strict ? usual[0] * 3 + 4 + along * 0.03 : thin + 2 + along * 0.06) && (!text || along > tall * 5 || (down ? tied(b) : !alone(b))) && (along > tall * 8 || thick[b.id] <= most); });
        for (let i = 0; i < n; i++) if (label[i] >= 0 && good[label[i]]) line[i] |= down ? 9 : 5;
        // The usual thickness, if these are the lines of a table: more than the edges of the paper, and not as pale as noise.
        const clear = blurry ? boxes.filter((b) => good[b.id] && dark[b.id] > 15) : [];
        if (clear.length > 3) usual[down ? 1 : 0] = quantile(clear.map((b) => thick[b.id]), 0.75);
        for (const b of boxes) {
          if (!good[b.id]) continue;
          const [from, to, low, high, last] = down ? [b.y0, b.y1, b.x0, b.x1, h] : [b.x0, b.x1, b.y0, b.y1, w];
          for (const [edge, way] of [[from, -1], [to, 1]]) for (let k = low; k <= high; k++) {
            if (label[down ? edge * w + k : k * w + edge] !== b.id) continue;
            for (let s = 1, m = edge + way; s <= past && m >= 0 && m < last; s++, m += way) line[down ? m * w + k : k * w + m] |= 2;
          }
        }
      }
      if (blurry && !text) for (const down of [false, true]) if (usual[down ? 1 : 0]) mendLines(ink, line, w, h, tall, down, usual[down ? 1 : 0], () => { measure(down, usual[down ? 1 : 0] * 1.5 / tall); return strokes(mask, w, h, 0); });
      if (!text) bends(ink, line, w, h, level, tall, thin);
      return line;
    }

    /** Where small print touches a line of a blurry table, the two are too thick to pass as a line. From each end that was found the
     *  ink is followed on: it has to stay dark in the middle, clear on one side at least, and lead to another line. `bare` finds
     *  the places where a line stands free, for those of which no part was long enough. */
    function mendLines(ink, line, w, h, tall, down, usual, bare) {
      const [step, side, last, wide] = down ? [w, 1, h, w] : [1, w, w, h], half = Math.max(2, Math.round(usual / 2)), off = half + 4, found = [];
      const place = (s, c) => s * step + c * side, at = (s, c) => (c >= 0 && c < wide ? ink[place(s, c)] : 0);
      const ridge = (s, c, reach) => { let best = c; for (let d = 1; d <= reach; d++) for (const o of [c - d, c + d]) if (at(s, o) > at(s, best)) best = o; return best; };
      /** From the end of a line at (s, c) onwards. `lean` is how far it moves sideways with each step, `dark` how dark it is. */
      const follow = (s, c, way, lean, dark) => {
        const path = [];
        for (let k = 1, weak = 0, thick = 0; k < tall * 12; k++) {
          const y = s + way * k, x = Math.round(c + lean * k * way);
          if (y < 1 || y >= last - 1 || x < off || x >= wide - off) return null;
          const mid = ridge(y, x, 2), v = at(y, mid);
          if (k > 3 && line[place(y, mid)] & 1) return path;
          weak = v < dark * 0.55 ? weak + 1 : 0;
          thick = Math.min(at(y, x - off), at(y, x + off)) > v * 0.6 ? thick + 1 : 0;
          if (weak > 2 || thick > usual * 1.5 + 6) return null;
          path.push([y, x]);
        }
        return null;
      };
      const mark = (path) => found.push(...path);
      /** Where a line is at both ends, how it leans and how dark it is, seen a little `inside`: the ends mostly lie in another line. */
      const measured = (from, to, low, high, inside) => {
        const mid = (s) => { let best = low; for (let c = low; c <= high; c++) if (at(s, c) > at(s, best)) best = c; return best; }, gap = Math.min(inside, (to - from) >> 2), a = mid(from + gap), b = mid(to - gap), lean = (b - a) / Math.max(1, to - from - 2 * gap), darks = [];
        for (let s = from + gap; s <= to - gap; s += 2) darks.push(at(s, Math.round(a + (s - from - gap) * lean)));
        const dark = quantile(darks, 0.5);
        return { a: a - lean * gap, b: b + lean * gap, lean, dark, even: quantile(darks, 0.1) > dark * 0.55 };
      };
      const own = new Uint8Array(w * h), bit = down ? 8 : 4;
      for (let i = 0; i < own.length; i++) if ((line[i] & (1 | bit)) === (1 | bit)) own[i] = 1;
      // The rim of a coloured block is no line that could go on: it turns round at its ends.
      const flat = (from, to, low, high) => high - low <= tall * 1.3 + (to - from) * 0.06, level = (l) => Math.abs(l.lean) <= 0.12;
      const lines = strokes(own, w, h, 0).boxes.map((b) => (down ? [b.y0, b.y1, b.x0, b.x1] : [b.x0, b.x1, b.y0, b.y1])).filter(([from, to, low, high]) => to - from > tall * 1.2 && flat(from, to, low, high)).map(([from, to, low, high]) => ({ from, to, ...measured(from, to, low, high, Math.round(tall)) })).filter(level);
      // The edge of the paper is much darker than the lines on it, and the lines round a class can be darker than the rest.
      const darks = lines.filter((l) => l.even && l.dark > 12).map((l) => l.dark), pale = quantile(darks, 0.2) * 0.5, deep = quantile(darks, 0.8) * 1.8;
      for (const l of lines) if (l.even && l.dark > 12 && l.dark >= pale) for (const [s, c, way] of [[l.from, l.a, -1], [l.to, l.b, 1]]) { const path = follow(s, c, way, l.lean, l.dark); if (path) mark(path); }
      // The free part of a line between two places that are touched: thin, as dark as the others, and with nothing beside it.
      const clear = Math.round(half + tall * 0.35);
      for (const b of bare().boxes) {
        const [from, to, low, high] = down ? [b.y0, b.y1, b.x0, b.x1] : [b.x0, b.x1, b.y0, b.y1], long = to - from + 1;
        if (long < tall * 0.5 || !flat(from, to, low, high)) continue;
        const l = measured(from, to, low, high, 6);
        if (line[place((from + to) >> 1, Math.round((l.a + l.b) / 2))] & 1 || l.dark < pale || l.dark > deep || !l.even || !level(l)) continue;
        let free = 0;
        for (let s = from; s <= to; s++) { const c = Math.round(l.a + (s - from) * l.lean); if (Math.max(at(s, c - clear), at(s, c + clear)) < l.dark * 0.35) free++; }
        if (free < long * 0.6) continue;
        const before = follow(from, l.a, -1, l.lean, l.dark), after = before && follow(to, l.b, 1, l.lean, l.dark);
        if (!after || long + before.length + after.length < tall * 1.3) continue;
        mark(before); mark(after);
        mark(Array.from({ length: long }, (_, k) => [from + k, Math.round(l.a + k * l.lean)]));
      }
      for (const [s, c] of found) for (let d = -half - 1; d <= half + 1; d++) if (c + d >= 0 && c + d < wide) line[place(s, c + d)] |= 1 | bit;
    }

    /** The round corners of a box: from the end of an upright line, follow the ink row by row until it reaches a level one.
     *  Where another line crosses, the row is suddenly wide for a moment. */
    function bends(ink, line, w, h, level, tall, thin) {
      const reach = Math.round(thin * 2.5), found = [];
      const follow = (a, b, y, way) => {
        const path = [];
        for (let left = tall * 12, wide = 0, gap = 0; left > 0; left--) {
          y += way;
          if (y < 1 || y >= h - 1) return;
          // The ink on this row that carries on most of the last one.
          const row = y * w, last = Math.min(w - 2, b + 1);
          let x0 = 0, x1 = -1, met = false;
          for (let x = Math.max(1, a - 1), most = 0; x <= last; x++) {
            if (ink[row + x] <= level) continue;
            let from = x, to = x;
            while (from > 1 && ink[row + from - 1] > level && x - from <= reach) from--;
            while (to < w - 2 && ink[row + to + 1] > level && to - x <= reach) to++;
            const share = Math.min(to, last) - x + 1;
            if (share > most) { most = share; x0 = from; x1 = to; }
            x = to;
          }
          if (x1 < 0) { if (++gap > 2) return; continue; }
          for (let k = x0; k <= x1 && !met; k++) met = (line[row + k] & 4) > 0;
          if (met) { found.push(...path); return; }
          gap = 0;
          if (x1 - x0 >= Math.min(reach, (b - a) * 1.5 + 4)) { if (++wide > thin + 3) return; path.push([row + Math.max(x0, a - 1), row + Math.min(x1, b + 1)]); continue; }
          wide = 0; a = x0; b = x1;
          path.push([row + x0, row + x1]);
        }
      };
      for (let y = 1; y < h - 1; y++) for (let x = 0, start = -1; x <= w; x++) {
        const on = x < w && (line[y * w + x] & 8) > 0;
        if (on && start < 0) start = x;
        if (on || start < 0) continue;
        for (const way of [-1, 1]) {
          let more = false;
          for (let k = start; k < x && !more; k++) more = (line[(y + way) * w + k] & 8) > 0;
          if (!more) follow(start, x - 1, y, way);
        }
        start = -1;
      }
      for (const [a, b] of found) for (let i = a; i <= b; i++) line[i] |= 1;
    }

    /** Tells whether two pixels side by side are parted: by a change of colour, or by a line,
     *  which is thin and evenly dark all along the seam. Places split by noise or a word are really one.
     *  1 means parted, 2 a clean cut as well: there is nothing but the seam itself between the two places. */
    function findSeams(small, { label, core }, { SIZE, at, tint }, blurry) {
      const { px, w, h } = small, S = SIZE / F, n = w * h, pairs = new Map(), clean = new Uint8Array(n), key = (i, j) => (label[i] < label[j] ? label[i] * 4096 + label[j] : label[j] * 4096 + label[i]);
      // Straight in from the seam: is this really the place itself, and how much writing or line lies before it?
      const enter = (i, step, t) => {
        let dark = 0;
        for (let k = i, s = 0; s < 12 && k >= 0 && k < n && label[k] === label[i]; s++, k += step) {
          if (core[k] === label[i]) return dark;
          if (unlike(k, t) > 12) dark++;
        }
        return -1;
      };
      // How far it is from the seam to any place that is sure. Lines are a few pixels wide, writing is more.
      const gap = (i, step) => { let s = 0; for (let k = i; s < 9 && k >= 0 && k < n && core[k] < 0; k += step) s++; return s; }, thin = grain(small) < 2 ? 7 : 8;
      const unlike = (k, t) => Math.max(Math.abs(tint[t + 1] / tint[t] - px[k * 3]), Math.abs(tint[t + 2] / tint[t] - px[k * 3 + 1]), Math.abs(tint[t + 3] / tint[t] - px[k * 3 + 2]));
      const narrow = (i, j, step, a, b) => {
        const back = gap(i, -step), on = gap(j, step);
        let dark = 0;
        if (back + on <= thin) for (let s = 1 - back; s <= on; s++) if (Math.min(unlike(i + s * step, a), unlike(i + s * step, b)) > 24) dark++;
        return back + on <= thin && dark <= 4;
      };
      // Borders are straight; a seam through writing wanders.
      const long = thin === 7 ? 12 : 24;
      const straight = (i, step, along) => {
        let run = 1;
        for (const way of [-along, along]) for (let k = i + way, s = 1; s < long && k > w && k < n - w - 1 && [k, k - step, k + step].some((q) => label[q] !== label[q + step]); s++, k += way) run++;
        return run >= long;
      };
      const look = (i, j, step) => {
        const a = at((i / w | 0) / S | 0, (i % w) / S | 0, label[i]), b = at((j / w | 0) / S | 0, (j % w) / S | 0, label[j]), k = key(i, j);
        const one = enter(i, -step, a), two = enter(j, step, b), d = { far: false, real: one >= 0 && two >= 0, thick: one + two, rgb: [0, 0, 0] }, most = d.real ? 14 : 30;
        for (let c = 0; c < 3; c++) {
          const u = tint[a + c + 1] / tint[a], v = tint[b + c + 1] / tint[b];
          if (Math.abs(u - v) > most) d.far = true;
          d.rgb[c] = (u + v - px[i * 3 + c] - px[j * 3 + c]) / 2;
        }
        // The round corners of a coloured block are thin only when crossed at a slant.
        const slant = (s) => gap(i, -s) + gap(j, s) < 7, block = Math.max(...[1, 2, 3].map((c) => Math.abs(tint[a + c] / tint[a] - tint[b + c] / tint[b]))) > 30;
        d.clean = narrow(i, j, step, a, b) || (block && [w + 1, w - 1, -w - 1, 1 - w].some(slant)) || straight(i, step, step === 1 ? w : 1);
        // In a blurry picture, what is as thick as a word is one.
        if (blurry && !d.far && (!d.real || d.thick * F > blurry * 0.55)) d.clean = false;
        if (d.clean) clean[i] |= step === 1 ? 1 : 2;
        if (pairs.has(k)) pairs.get(k).push(d); else pairs.set(k, [d]);
      };
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (x < w - 1 && label[i] !== label[i + 1]) look(i, i + 1, 1);
        if (y < h - 1 && label[i] !== label[i + w]) look(i, i + w, w);
      }
      const least = 2.5 + grain(small) * 1.2, one = new Set();
      for (const [k, all] of pairs) {
        const real = all.filter((d) => d.real), seam = real.length > 3 ? real : all, near = seam.filter((d) => !d.far);
        // Another colour, or places that only meet at a corner.
        if (near.length * 2 < seam.length || all.length < 8) continue;
        // Round blurry words the seam wanders too.
        if (blurry && all.filter((d) => d.clean).length < all.length * 0.4) { one.add(k); continue; }
        if (real.length < 4 || quantile(near.map((d) => d.thick), 0.5) > 5) { one.add(k); continue; }
        // How far each spot is from the paper, along the colour of the seam as a whole.
        const mean = [0, 1, 2].map((c) => near.reduce((sum, d) => sum + Math.max(-40, Math.min(40, d.rgb[c])), 0)), size = Math.hypot(...mean) || 1;
        const dark = near.map((d) => (d.rgb[0] * mean[0] + d.rgb[1] * mean[1] + d.rgb[2] * mean[2]) / size), low = quantile(dark, 0.2);
        if (low < least || quantile(dark, 0.8) > low * 3.5 + 2) one.add(k);
      }
      return (i, j) => (label[i] === label[j] || one.has(key(i, j)) ? 0 : clean[i] & (j - i === 1 ? 1 : 2) ? 2 : 1);
    }

    /** Cells: places closed in by lines or by a change of colour. */
    function findCells(line, w, small, apart, tall) {
      const free = new Uint8Array(small.w * small.h);
      for (let y = 0, i = 0; y < small.h; y++) for (let x = 0; x < small.w; x++, i++) {
        let on = 0;
        for (let v = 0; v < F; v++) for (let u = 0, k = (y * F + v) * w + x * F; u < F; u++, k++) on |= line[k];
        free[i] = on ? 0 : 1;
      }
      return bigParts(small.w, small.h, free, (i, j) => !apart(i, j), (i, j) => (apart(i, j) ? 99 : 0), tall / F);
    }

    /** Erase the lines, and the soft seam between two places. */
    function dropLines(ink, line, w, h, edges) {
      for (let i = 0; i < ink.length; i++) if (line[i] & 1) ink[i] = 0;
      const wipe = (x, y, dx, dy) => { for (let k = 0; k < 6 && x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x] > 14; k++, x += dx, y += dy) ink[y * w + x] = 0; };
      for (const { x, y, flat } of edges) for (let k = 0; k < F; k++) {
        if (flat) { wipe(x * F + k, y * F - 1, 0, -1); wipe(x * F + k, y * F, 0, 1); } else { wipe(x * F - 1, y * F + k, -1, 0); wipe(x * F, y * F + k, 1, 0); }
      }
    }

    /** The edges between places, in steps of one small pixel. Steps that meet, or nearly do, are one edge: the
     *  round end of a cell has many. An edge no longer than a letter is only a flaw inside one, and stays. */
    function edgesOf(small, apart, tall) {
      const wide = small.w + 1, up = Array.from({ length: wide * (small.h + 1) }, (_, i) => i), steps = [], long = new Map(), used = new Set(), near = Math.max(1, Math.round((tall * 0.22) / F));
      const join = (a, b) => { up[root(up, a)] = root(up, b); }, add = (x, y, flat) => { const a = y * wide + x, b = flat ? a + 1 : a + wide; steps.push({ x, y, flat, a }); used.add(a).add(b); join(a, b); };
      for (let y = 0, i = 0; y < small.h; y++) for (let x = 0; x < small.w; x++, i++) {
        if (y + 1 < small.h && apart(i, i + small.w) === 2) add(x, y + 1, true);
        if (x + 1 < small.w && apart(i, i + 1) === 2) add(x + 1, y, false);
      }
      for (const a of used) for (let v = 0; v <= near; v++) for (let u = v ? -near : 1; u <= near; u++) { const x = (a % wide) + u, b = a + v * wide + u; if (x >= 0 && x < wide && used.has(b)) join(a, b); }
      for (const s of steps) { const r = root(up, s.a); long.set(r, (long.get(r) || 0) + F); }
      return steps.filter((s) => long.get(root(up, s.a)) >= tall * 1.4);
    }

    /* ---------- Writing ---------- */

    /** The slope of the text lines, from where the letters stand. */
    function tilt(letters, tall) {
      if (letters.length < 25) return 0;
      let best = 0, bestScore = 0;
      const score = (slope) => {
        const bins = new Map();
        let sum = 0;
        for (const b of letters) { const k = Math.round((b.y1 - ((b.x0 + b.x1) / 2) * slope) / (tall * 0.22)); bins.set(k, (bins.get(k) || 0) + 1); }
        for (const v of bins.values()) sum += v * v;
        return sum * (1 - Math.abs(slope) * 0.3);
      };
      const look = (from, to, step) => { for (let s = from; s <= to + 1e-9; s += step) { const v = score(s); if (v > bestScore) { bestScore = v; best = s; } } };
      look(-0.16, 0.16, 0.004);
      look(best - 0.004, best + 0.004, 0.001);
      return Math.abs(best) < 0.0025 ? 0 : best;
    }

    /** Letters into pieces of text: same height, close together, and nothing between them. In a blurry picture `pale(a, b)` tells
     *  whether faint writing goes on between two pieces that are farther apart. */
    function pieces(letters, tall, parted, pale) {
      const apart = (a, b) => a.area !== b.area && parted(a, b);
      const up = letters.map((_, i) => i), order = letters.map((_, i) => i).sort((a, b) => letters[a].x0 - letters[b].x0);
      const rows = new Map(), size = Math.max(8, tall * 2);
      for (const i of order) {
        const b = letters[i];
        let best = -1, bestGap = Infinity;
        for (let r = Math.floor((b.y0 - tall) / size); r <= Math.floor((b.y1 + tall) / size); r++) {
          const row = rows.get(r) || [];
          for (let k = row.length - 1; k >= 0; k--) {
            const a = letters[row[k]];
            if (b.x0 - a.x0 > tall * 14) break;
            const gap = b.x0 - a.x1, over = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1, low = Math.min(H(a), H(b)), high = Math.max(H(a), H(b));
            if (gap >= bestGap || gap > Math.max(tall, Math.min(low, tall * 2)) * 1.05) continue;
            if (over < low * 0.5 || high > 3.2 * Math.max(tall * 0.8, low) || apart(a, b)) continue;
            best = row[k]; bestGap = gap;
          }
        }
        if (best >= 0) join(up, best, i);
        const r = Math.floor((b.y0 + b.y1) / 2 / size);
        if (!rows.has(r)) rows.set(r, []);
        rows.get(r).push(i);
      }
      const groups = new Map();
      letters.forEach((b, i) => { const r = root(up, i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(b); });
      const whole = (list) => {
        const areas = new Map();
        for (const b of list) areas.set(b.area, (areas.get(b.area) || 0) + b.size);
        return {
          x0: Math.min(...list.map((b) => b.x0)), y0: Math.min(...list.map((b) => b.y0)), x1: Math.max(...list.map((b) => b.x1)), y1: Math.max(...list.map((b) => b.y1)),
          area: [...areas].sort((a, b) => b[1] - a[1])[0][0], letters: list,
        };
      };
      // Faint letters fall apart into bits. Pieces on the same line that touch or overlap are one.
      const found = [...groups.values()].map(whole).sort((a, b) => a.x0 - b.x0);
      for (let i = 0; i < found.length; i++) for (let k = i + 1; k < found.length; k++) {
        const a = found[i], b = found[k], over = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1;
        if (b.x0 - a.x1 > tall * (pale ? 3 : 1)) break;
        if (b.x0 - a.x1 > tall && !pale(a, b)) continue;
        if (over < Math.min(H(a), H(b)) * 0.6 || Math.max(H(a), H(b)) > Math.max(tall, Math.min(H(a), H(b))) * 2 || apart(a, b)) continue;
        found[i] = whole([...a.letters, ...b.letters]);
        found.splice(k, 1);
        k = i;
      }
      return found.filter((p) => H(p) >= tall * 0.45 && p.letters.some((b) => b.size > tall * tall * 0.05));
    }

    /** White writing on a small dark label. In a blurry or tiny picture the label is no place of its own, but one dark spot: it has
     *  a rim that is dark all around, and lighter writing inside. Then the writing becomes the ink, and the label the paper. */
    function turnLabels(ink, w, h, tall) {
      const inset = Math.round(tall * 0.24), round = Math.round(tall * 0.45), soft = Math.round(tall * 0.35);
      for (const b of strokes(ink, w, h, 70).boxes) {
        if (H(b) < tall * 1.5 || H(b) > tall * 4.5 || W(b) < H(b) * 0.8 || W(b) > tall * 30 || b.size < W(b) * H(b) * 0.55) continue;
        const rim = [], inside = [], x0 = b.x0 + inset, x1 = b.x1 - inset, y0 = b.y0 + inset, y1 = b.y1 - inset;
        for (let x = b.x0 + round; x <= b.x1 - round; x++) rim.push(ink[y0 * w + x], ink[y1 * w + x]);
        for (let y = b.y0 + round; y <= b.y1 - round; y++) rim.push(ink[y * w + x0], ink[y * w + x1]);
        const full = quantile(rim, 0.5);
        if (full < 110 || quantile(rim, 0.06) < full * 0.72) continue;
        for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) inside.push(ink[y * w + x]);
        const least = quantile(inside, 0.02), written = inside.filter((v) => v < (full + least) / 2).length / inside.length;
        if (least > full * 0.75 || written < 0.03 || written > 0.6) continue;
        const more = Math.min(5, 215 / (full - least));
        for (let y = Math.max(0, b.y0 - soft); y <= Math.min(h - 1, b.y1 + soft); y++) for (let x = Math.max(0, b.x0 - soft); x <= Math.min(w - 1, b.x1 + soft); x++) {
          const i = y * w + x;
          ink[i] = x >= x0 && x <= x1 && y >= y0 && y <= y1 ? Math.max(0, Math.min(255, (full * 0.93 - ink[i]) * more)) : 0;
        }
      }
    }

    /* ---------- Putting it together ---------- */

    /** How soft the writing is: how wide its edges are, as a share of the height of a letter. Sharp pictures and good photos stay below 0.2. */
    function softness({ ink, w, h, letters, tall }) {
      const across = [], down = [];
      for (const b of letters) {
        if (H(b) < tall * 0.6 || H(b) > tall * 1.8) continue;
        let top = 0, x1 = 0, y1 = 0;
        for (let y = Math.max(1, b.y0 - 1); y <= Math.min(h - 2, b.y1 + 1); y++) for (let x = Math.max(1, b.x0 - 1), i = y * w + x; x <= Math.min(w - 2, b.x1 + 1); x++, i++) {
          if (ink[i] > top) top = ink[i];
          x1 = Math.max(x1, Math.abs(ink[i + 1] - ink[i - 1]));
          y1 = Math.max(y1, Math.abs(ink[i + w] - ink[i - w]));
        }
        if (top > 40) { across.push(2 * top / x1); down.push(2 * top / y1); }
      }
      return Math.max(quantile(across, 0.5), quantile(down, 0.5)) / tall;
    }

    /** Everything about a picture at one size: its ink, letters and cells. `blurry` is the height of its letters, if they are blurry,
     *  and `known` their height in any case, if they were looked at before. */
    function study(px, w, h, k, slope, text, blurry, known = 0) {
      const page = resample(px, w, h, k, slope), small = shrink(page);
      const tone = findTones(small, blurry / F, known / F), tints = findTints(small, tone, blurry ? 3 : 1), apart = findSeams(small, tone, tints, blurry);
      const ink = inkMap(page, small, tone.label, tints);
      if (blurry || known) turnLabels(ink, page.w, page.h, blurry || known);
      const calm = soften(ink, page.w, page.h);
      const height = (boxes) => Math.max(8, quantile(boxes.filter((b) => H(b) >= 6 && H(b) <= page.h * 0.12 && W(b) <= page.w * 0.12 && b.size > 8).map(H), 0.7));
      const about = blurry || height(strokes(calm, page.w, page.h, 70).boxes), line = findLines(calm, page.w, page.h, blurry ? 10 : Math.min(40, 14 + grain(page) * 3), about, text, blurry);
      const cells = findCells(line, page.w, small, apart, about), edges = edgesOf(small, apart, about);
      for (const map of [ink, calm]) dropLines(map, line, page.w, page.h, edges);
      evenOut(calm, page.w, page.h, about);
      const { boxes, label } = strokes(calm, page.w, page.h, 70), seen = height(boxes);
      // The soft round ends of coloured boxes can be as many as the words, and much higher.
      const tall = known && seen > known * 1.3 ? known : seen;
      // In a shaken picture a whole line of words can hang together.
      // The letters of a word on its side hang together too: that one is as wide as a line of writing is high.
      const onSide = (b) => blurry > 0 && H(b) > tall * 1.6 && H(b) < tall * 11 && W(b) > tall * 0.7 && W(b) < tall * 1.5 && b.size < W(b) * H(b) * 0.88;
      const marks = boxes.filter((b) => b.size >= Math.max(3, tall * tall * 0.008) && (H(b) <= tall * 5 || onSide(b)) && W(b) <= tall * (blurry && H(b) < tall * 2.2 ? 45 : 12) && !(W(b) > tall * 2.5 && H(b) < tall * 0.3));
      // The coloured stripe at the side of a card is no letter: tall, thin, filled, and nothing of its height beside it.
      const stripe = (b) => H(b) > tall * 2.2 && W(b) < H(b) * 0.25 && b.size > W(b) * H(b) * 0.7 && !onSide(b), beside = (a, b) => H(a) > H(b) * 0.6 && a.y0 < b.y1 && a.y1 > b.y0 && a.x0 < b.x1 + H(b) && a.x1 > b.x0 - H(b);
      // What is left of the lines between blurry cells: too tall and thin, too flat, or too empty for blurry writing.
      const bar = (b) => blurry > 0 && !onSide(b) && ((H(b) > tall * 1.3 && (W(b) < H(b) * (H(b) > tall * 1.6 ? 0.3 : 0.2) || b.size < W(b) * H(b) * 0.3)) || (W(b) > tall * 2.5 && H(b) < tall * 0.45));
      for (const b of marks) if (bar(b)) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0, i = y * page.w + x; x <= b.x1; x++, i++) if (label[i] === b.id) line[i] |= 1;
      const letters = marks.filter((b) => !bar(b) && (!stripe(b) || marks.some((o) => o !== b && !stripe(o) && beside(o, b))));
      const cellAt = (x, y) => cells.label[Math.min(small.h - 1, y / F | 0) * small.w + Math.min(small.w - 1, x / F | 0)];
      letters.forEach((b) => { b.area = cellAt((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); });
      // Is there a line or a clean change of colour between two letters side by side?
      const parted = (a, b) => {
        const top = Math.max(a.y0, b.y0), low = Math.min(a.y1, b.y1), from = Math.max(0, Math.min(a.x1, b.x0) - 1), to = Math.min(page.w - 1, Math.max(a.x1, b.x0) + 1);
        let cuts = 0;
        for (const part of [0.2, 0.5, 0.8]) {
          const y = Math.max(0, Math.min(page.h - 1, Math.round(top + (low - top) * part))), row = Math.min(small.h - 1, y / F | 0) * small.w;
          let cut = false;
          for (let x = from; x <= to && !cut; x++) { const i = row + Math.min(small.w - 2, x / F | 0); cut = line[y * page.w + x] > 0 || apart(i, i + 1) === 2; }
          if (cut) cuts++;
        }
        return cuts > 1;
      };
      /** What stands in one column of pixels beside writing: 0 nothing, 1 something pale, 2 a line that goes on above and below. */
      const column = (x, top, low) => {
        const edge = Math.round((low - top) * 0.2), off = Math.round(tall * 0.25), on = (y) => y >= 0 && y < page.h && calm[y * page.w + x] > 28;
        if (line[((top + low) >> 1) * page.w + x] || (on(top - off) && on(low + off))) return 2;
        for (let y = top + edge; y <= low - edge; y++) if (on(y)) return 1;
        return 0;
      };
      /** Is there something pale between two pieces, like the blurry dash of "8:00 - 9:30"? */
      const pale = (a, b) => {
        const top = Math.max(a.y0, b.y0), low = Math.min(a.y1, b.y1);
        let seen = 0;
        for (let x = a.x1 + 1; x < b.x0; x++) { const v = column(x, top, low); if (v > 1) return false; seen += v; }
        return seen > (b.x0 - a.x1 - 1) * 0.35;
      };
      /** A thin first or last letter can be so pale that a blurry piece starts too late or ends too soon. */
      const grow = (p, others) => {
        for (const way of [-1, 1]) {
          let last = way < 0 ? p.x0 : p.x1;
          for (let x = last + way, gap = 0; x >= 0 && x < page.w && gap < tall * 0.4 && Math.abs(x - last) < tall * 2; x += way) {
            const v = column(x, p.y0, p.y1);
            if (v > 1 || others.some((o) => x >= o.x0 && x <= o.x1)) break;
            if (v) { last = x; gap = 0; } else gap++;
          }
          if (way < 0) p.x0 = last; else p.x1 = last;
        }
      };
      /** The usual colour in a part of the page: of the writing there, or of the paper around it. */
      const colour = (x0, y0, x1, y1, written) => {
        const sum = [0, 0, 0, 0];
        for (let y = Math.max(0, Math.round(y0)); y <= Math.min(page.h - 1, y1); y++) for (let x = Math.max(0, Math.round(x0)), i = y * page.w + x; x <= Math.min(page.w - 1, x1); x++, i++) {
          if (written ? ink[i] < 130 : ink[i] > 25) continue;
          for (let c = 0; c < 3; c++) sum[c] += page.px[i * 3 + c];
          sum[3]++;
        }
        return sum[3] ? sum.slice(0, 3).map((v) => v / sum[3]) : null;
      };
      return { parted, pale: blurry || text === 'network' ? pale : null, grow, colour, w: page.w, h: page.h, ink, marks: label, tall, letters, areas: cells.parts.map((a) => ({ id: a.id, x0: a.x0 * F, y0: a.y0 * F, x1: a.x1 * F + F - 1, y1: a.y1 * F + F - 1, size: a.size * F * F })) };
    }

    /** The whole preparation. `px` holds red, green, blue for each pixel. `text` is false for a timetable, true for a page of text
     *  that Tesseract will read, and 'network' for one that the network will read. With 'either' the page itself decides:
     *  `forNetwork` tells how it was prepared. */
    tools.prepare = function (px, w, h, text) {
      const k = Math.min(2.2, Math.sqrt(PIXELS / (w * h)));
      // How far the page leans shows well enough at half size.
      const first = study(px, w, h, k * 0.6, 0, false, 0);
      const slope = tilt(first.letters.filter((b) => H(b) > first.tall * 0.55 && H(b) < first.tall * 1.6), first.tall);
      // Blurry writing runs together, so it is looked at in another way. Tesseract wants a page of text as it is, and
      // reads it well as long as it is not blurry, or small and a little soft.
      const soft = softness(first), blurry = soft > 0.235, forNetwork = text === 'network' || (text === 'either' && (blurry || (soft > 0.19 && first.tall / 0.6 / k < 9)));
      const page = study(px, w, h, k, slope, forNetwork ? 'network' : Boolean(text), blurry && (!text || forNetwork) ? first.tall / 0.6 : 0, first.tall / 0.6);
      page.soft = softness(page);
      page.blurry = blurry;
      page.forNetwork = forNetwork;
      page.scale = k;
      page.slope = slope;
      page.pieces = pieces(page.letters, page.tall, page.parted, page.pale);
      if (page.pale) for (const p of page.pieces) page.grow(p, page.pieces.filter((o) => o !== p && o.y0 < p.y1 && o.y1 > p.y0));
      page.taken = new Set(page.pieces.flatMap((p) => p.letters.map((b) => b.id)));
      return page;
    };

    /** One piece of text as its own picture, black on white, letters `size` pixels tall.
     *  `ruler` is a known word to put in front: next to it, the reader can tell how tall
     *  the letters are, which it cannot from "IT 211" or "S" alone. */
    tools.cut = function (page, piece, size, ruler) {
      const top = quantile(piece.letters.map(H), 0.8) || page.tall, k = Math.min(6, Math.max(0.3, size / top)), pad = Math.round(size * 0.45);
      const mine = new Set(piece.letters.map((b) => b.id));
      // The soft edge of a letter lies outside its frame.
      const edge = 1, x0 = piece.x0 - edge, y0 = piece.y0 - Math.round(top * 0.3), w = piece.x1 - x0 + 1 + edge, h = piece.y1 + Math.round(top * 0.2) - y0 + 1;
      const src = new Uint8Array(w * h), dark = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const X = x0 + x, Y = y0 + y;
        if (X < 0 || Y < 0 || X >= page.w || Y >= page.h) continue;
        const i = Y * page.w + X, m = page.marks[i];
        // Bits of the lines above and below stay out; a loose dot belongs to an i or a j.
        if (m >= 0 && !mine.has(m) && (page.taken.has(m) || Y > piece.y1)) continue;
        const v = page.ink[i];
        src[y * w + x] = v;
        if (v > 60) dark.push(v);
      }
      // Faint writing is stretched to full black.
      const gain = 255 / Math.max(70, quantile(dark, 0.85));
      for (let i = 0; i < src.length; i++) src[i] = src[i] < 18 ? 0 : Math.min(255, src[i] * gain);

      const wide = Math.round(w * k), high = Math.round(h * k);
      let left = pad, above = pad, below = pad, word = null, from = 0;
      if (ruler) {
        const feet = piece.letters.filter((b) => H(b) > top * 0.6).map((b) => b.y1), base = Math.round((quantile(feet, 0.5) - y0 + 1) * k), r = size / ruler.tall;
        word = { k: r, w: Math.round(ruler.w * r), h: Math.round(ruler.h * r) };
        left = pad + word.w + Math.round(size * 0.55);
        above = Math.max(pad, Math.round(ruler.base * r) - base + 6);
        from = above + base - Math.round(ruler.base * r);
        below = Math.max(pad, from + word.h - above - high + 6);
      }
      const W2 = left + wide + pad, H2 = above + high + below, out = new Uint8Array(W2 * H2).fill(255);
      for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
        const fx = Math.min(w - 1.001, Math.max(0, (x + 0.5) / k - 0.5)), fy = Math.min(h - 1.001, Math.max(0, (y + 0.5) / k - 0.5)), a = fx | 0, b = fy | 0, u = fx - a, v = fy - b, i = b * w + a;
        out[(y + above) * W2 + x + left] = 255 - (src[i] * (1 - u) * (1 - v) + src[i + 1] * u * (1 - v) + src[i + w] * (1 - u) * v + src[i + w + 1] * u * v);
      }
      if (word) for (let y = 0; y < word.h; y++) for (let x = 0; x < word.w; x++) {
        let sum = 0, n = 0;
        for (let v = Math.floor(y / word.k); v < Math.min(ruler.h, (y + 1) / word.k); v++) for (let u = Math.floor(x / word.k); u < Math.min(ruler.w, (x + 1) / word.k); u++, n++) sum += ruler.px[v * ruler.w + u];
        if (n) out[(from + y) * W2 + pad + x] = sum / n;
      }
      return { px: out, w: W2, h: H2, from: left - Math.round(size * 0.25), toPage: (x, y) => [x0 + (x - left) / k, y0 + (y - above) / k] };
    };
  };
})(globalThis.Isk = globalThis.Isk || {});
