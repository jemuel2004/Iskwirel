/* The reader for schedules and for blurry pages of lessons: a small network that looks at one
 * line of text and says, for every bit of its width, how likely each letter is. It was trained
 * further on such lines, also soft, shaken and tiny ones, so it reads what is blurry too.
 * js/reading/sense.js makes words out of these chances.
 *
 * The large sums are done by vendor/letters/sums.ts, compiled to WebAssembly. The network
 * itself comes from PaddleOCR; both are packed in vendor/letters.js. Like picture.js, this
 * runs in a worker that is started from the function's own source text.
 */
(function (Isk) {
  'use strict';

  Isk.letterTools = function (tools) {
    const HIGH = 48, HEADS = 8; // a line is 48 pixels high for the network

    /** `sums` is the WebAssembly, `data` the network: the size of a list of layers, that list, and then all their numbers.
     *  Afterwards tools.letterChances(gray, wide) reads a line: 48 rows of `wide` pixels, dark letters on white. */
    tools.openLetters = async function (sums, data) {
      const { mix, around, bend, weigh, level, memory } = (await WebAssembly.instantiate(sums)).instance.exports;
      const headSize = new DataView(data.buffer, data.byteOffset).getUint32(0, true), body = data.byteOffset + 4 + headSize;
      const { letters, layers, norms, wide } = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + headSize)));

      // The memory of the sums: first the weights, then room for the picture on its way through the layers.
      const eight = (n) => (n + 7) & -8;
      let F = null, top = 1024;
      const room = (floats) => { const at = top; top += eight(floats) * 4; return at; };
      const grow = () => {
        const more = top - memory.buffer.byteLength;
        if (more > 0) memory.grow(Math.ceil(more / 65536));
        F = new Float32Array(memory.buffer);
      };

      let count = 0;
      for (const l of layers) {
        const [out, ins, kh = 1, kw = 1] = l.dims;
        l.out = eight(out);
        l.size = kh * kw;
        l.near = l.group > 1; // each channel only looks at itself
        l.ins = l.near ? 0 : ins === 1 ? eight(l.size) : eight(ins) * l.size;
        l.at = room(l.out * (1 + (l.near ? l.size : l.ins)));
        count += out * 2;
      }
      grow();

      // Every weight is one byte, with a scale for each output. The file lists them channel by channel, the sums take them pixel by pixel.
      const numbers = new Float32Array(data.buffer.slice(body, body + (count + norms * 2 * wide) * 4)), small = new Int8Array(data.buffer, body + numbers.byteLength);
      let f = 0, w = 0;
      for (const l of layers) {
        const [out, ins] = l.dims, lane = l.near ? 4 : 8, step = lane * (1 + (l.near ? l.size : l.ins));
        for (let o = 0; o < out; o++) {
          const scale = numbers[f + out + o], group = l.at / 4 + Math.floor(o / lane) * step + o % lane;
          F[group] = numbers[f + o];
          if (l.near) for (let k = 0; k < l.size; k++) F[group + lane * (1 + k)] = small[w++] * scale;
          else for (let c = 0; c < ins; c++) for (let k = 0; k < l.size; k++) F[group + lane * (1 + (ins === 1 ? k : k * eight(ins) + c))] = small[w++] * scale;
        }
        f += out * 2;
      }
      const norm = Array.from({ length: norms }, () => { const g = numbers.subarray(f, f + wide), b = numbers.subarray(f + wide, f + 2 * wide); f += 2 * wide; return { g, b }; });
      const fixed = top;
      let most = 0, A = 0, B = 0, edge = 0, note = 0;

      const curve = { relu: (x) => (x > 0 ? x : 0), hsig: (x) => Math.min(1, Math.max(0, x / 6 + 0.5)), swish: (x) => x / (1 + Math.exp(-x)) };

      /** One layer. `x` is { at, h, w, c }: where the picture is, its size and its channels. The result goes to `to`. */
      function layer(i, x, to) {
        const l = layers[i], [down, right] = l.stride || [1, 1], [, , kh = 1, kw = 1] = l.dims;
        const h = Math.ceil(x.h / down), w = Math.ceil(x.w / right), my = (kh - 1) / 2, mx = (kw - 1) / 2, n = h * w * l.out;
        let from = x.at;
        if (l.size > 1) {
          // With an empty margin around it.
          const line = (x.w + 2 * mx) * x.c, pad = edge / 4;
          F.fill(0, pad, pad + line * (x.h + 2 * my));
          for (let y = 0; y < x.h; y++) F.copyWithin(pad + (y + my) * line + mx * x.c, x.at / 4 + y * x.w * x.c, x.at / 4 + (y + 1) * x.w * x.c);
          if (l.near) around(h, w, x.c, kh, edge, line * 4, down, right, l.at, to);
          else {
            // Every pixel together with its neighbours, as one long row.
            from = edge + eight(line * (x.h + 2 * my)) * 4;
            for (let y = 0, p = from / 4; y < h; y++) for (let k = 0; k < w; k++, p += l.ins) {
              F.fill(0, p, p + l.ins);
              for (let r = 0; r < kh; r++) { const s = pad + (y * down + r) * line + k * right * x.c; F.copyWithin(p + r * kw * x.c, s, s + kw * x.c); }
            }
          }
        }
        if (!l.near) mix(h * w, l.ins, l.out, from, l.at, to);
        if (l.act === 'hs') bend(n, to, l.s, l.t);
        else if (curve[l.act]) for (let k = to / 4, end = k + n; k < end; k++) F[k] = curve[l.act](F[k]);
        return { at: to, h, w, c: l.out };
      }
      /** The next layer, into the place that is free. */
      const next = (i, x) => layer(i, x, x.at === A ? B : A);
      /** Some channels louder and some quieter, depending on the whole line. */
      function balance(i, x) {
        level(x.h * x.w, x.c, x.at, note);
        weigh(x.h * x.w, x.c, x.at, layer(i + 1, layer(i, { at: note, h: 1, w: 1, c: x.c }, note + 4096), note + 8192).at);
        return x;
      }

      /** Rows of numbers with the same average and spread. */
      function evened(x, { g, b }, least) {
        const y = new Float32Array(x.length);
        for (let r = 0; r < x.length; r += wide) {
          let mean = 0, spread = 0;
          for (let c = 0; c < wide; c++) mean += x[r + c] / wide;
          for (let c = 0; c < wide; c++) spread += (x[r + c] - mean) ** 2 / wide;
          const s = 1 / Math.sqrt(spread + least);
          for (let c = 0; c < wide; c++) y[r + c] = (x[r + c] - mean) * s * g[c] + b[c];
        }
        return y;
      }
      const dense = (i, x, rows) => { F.set(x, A / 4); const y = layer(i, { at: A, h: 1, w: rows, c: x.length / rows }, B); return F.slice(y.at / 4, y.at / 4 + rows * y.c); };

      /** Every place of the line looks at all the others. */
      function attend(i, x, T, n) {
        const D = wide / HEADS, all = dense(i, evened(x, norm[n], 1e-5), T), y = new Float32Array(T * wide), share = new Float32Array(T), by = 1 / Math.sqrt(D);
        for (let h = 0; h < HEADS; h++) for (let a = 0; a < T; a++) {
          const q = (a * 3 * HEADS + h) * D, to = (a * HEADS + h) * D;
          let best = -Infinity, sum = 0;
          for (let b = 0; b < T; b++) {
            const k = ((b * 3 + 1) * HEADS + h) * D;
            let s = 0;
            for (let d = 0; d < D; d++) s += all[q + d] * all[k + d];
            share[b] = s * by;
            if (share[b] > best) best = share[b];
          }
          for (let b = 0; b < T; b++) sum += share[b] = Math.exp(share[b] - best);
          for (let b = 0; b < T; b++) { const v = ((b * 3 + 2) * HEADS + h) * D, s = share[b] / sum; for (let d = 0; d < D; d++) y[to + d] += s * all[v + d]; }
        }
        const one = dense(i + 1, y, T), mid = x.map((v, k) => v + one[k]), two = dense(i + 3, dense(i + 2, evened(mid, norm[n + 1], 1e-5), T), T);
        return mid.map((v, k) => v + two[k]);
      }

      /** The chances of one line: for each of its T places N numbers, first the chance of no letter there, then one for each of `letters`. */
      tools.letterChances = function (gray, W) {
        const space = HIGH * 16 * (W + 16); // the largest picture on the way: 24 rows, half as wide, 64 channels
        if (space > most) { most = space; top = fixed; A = room(space); B = room(space); edge = room(space * 1.7 + 4e4); note = room(4096); grow(); }
        for (let i = 0; i < HIGH * W; i++) F[A / 4 + i] = gray[i] / 127.5 - 1;
        let x = { at: A, h: HIGH, w: W, c: 1 };
        for (let i = 0; i < 22; i++) x = next(i, x);
        x = balance(26, next(25, next(24, balance(22, x))));
        for (let i = 28; i < 33; i++) x = next(i, x);

        // Three rows and two pixels become one.
        const T = x.w >> 1, C = x.c, N = letters.length + 1, line = new Float32Array(T * C), chance = new Float32Array(T * N), from = x.at / 4;
        for (let t = 0; t < T; t++) for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) for (let c = 0, s = from + (r * x.w + t * 2 + k) * C; c < C; c++) line[t * C + c] += F[s + c] / 6;
        F.set(line, A / 4);
        x = next(34, next(33, { at: A, h: 1, w: T, c: C }));
        const seen = dense(43, evened(attend(39, attend(35, F.slice(x.at / 4, x.at / 4 + T * wide), T, 0), T, 2), norm[4], 1e-6), T);
        for (let t = 0; t < T; t++) { F.set(line.subarray(t * C, (t + 1) * C), A / 4 + t * 2 * C); F.set(seen.subarray(t * C, (t + 1) * C), A / 4 + (t * 2 + 1) * C); }
        x = next(46, next(45, next(44, { at: A, h: 1, w: T, c: 2 * C })));
        for (let t = 0; t < T; t++) {
          const s = x.at / 4 + t * x.c;
          let best = -Infinity, sum = 0;
          for (let k = 0; k < N; k++) if (F[s + k] > best) best = F[s + k];
          for (let k = 0; k < N; k++) sum += chance[t * N + k] = Math.exp(F[s + k] - best);
          for (let k = 0; k < N; k++) chance[t * N + k] /= sum;
        }
        return { T, N, chance, letters };
      };
    };
  };
})(globalThis.Isk = globalThis.Isk || {});
