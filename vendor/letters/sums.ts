/* The large sums of the network that reads schedules (js/reading/letters.js), in AssemblyScript.
 * vendor/build.js tells how this becomes vendor/letters.js.
 *
 * A picture lies in memory pixel by pixel: all channels of the first pixel, then all of the next one.
 * All numbers are 32-bit floats, and channels come in multiples of eight.
 */

/** Each output is a weighted sum of all inputs, for every row. The weights lie in groups of eight outputs:
 *  first eight starting values, then eight weights for each input. */
export function mix(rows: i32, inputs: i32, outputs: i32, from: usize, w: usize, to: usize): void {
  const inStep = <usize>inputs << 2, outStep = <usize>outputs << 2, groupStep = (<usize>inputs + 1) << 5;
  // 32 rows at a time, so that rows and weights stay close at hand.
  for (let first = 0; first < rows; first += 32) {
    const last = min(first + 32, rows);
    let group = w;
    for (let o: usize = 0; o < outStep; o += 32) {
      let r = first, p0 = from + <usize>first * inStep, out = to + <usize>first * outStep + o;
      for (; r + 4 <= last; r += 4) {
        const stop = p0 + inStep;
        let p1 = p0 + inStep, p2 = p1 + inStep, p3 = p2 + inStep, q = group + 32;
        let a0 = v128.load(group), a1 = v128.load(group, 16), b0 = a0, b1 = a1, c0 = a0, c1 = a1, d0 = a0, d1 = a1;
        while (p0 < stop) {
          let w0 = v128.load(q), w1 = v128.load(q, 16), x = v128.load32_splat(p0);
          a0 = f32x4.add(a0, f32x4.mul(x, w0)); a1 = f32x4.add(a1, f32x4.mul(x, w1));
          x = v128.load32_splat(p1);
          b0 = f32x4.add(b0, f32x4.mul(x, w0)); b1 = f32x4.add(b1, f32x4.mul(x, w1));
          x = v128.load32_splat(p2);
          c0 = f32x4.add(c0, f32x4.mul(x, w0)); c1 = f32x4.add(c1, f32x4.mul(x, w1));
          x = v128.load32_splat(p3);
          d0 = f32x4.add(d0, f32x4.mul(x, w0)); d1 = f32x4.add(d1, f32x4.mul(x, w1));
          w0 = v128.load(q, 32); w1 = v128.load(q, 48); x = v128.load32_splat(p0, 4);
          a0 = f32x4.add(a0, f32x4.mul(x, w0)); a1 = f32x4.add(a1, f32x4.mul(x, w1));
          x = v128.load32_splat(p1, 4);
          b0 = f32x4.add(b0, f32x4.mul(x, w0)); b1 = f32x4.add(b1, f32x4.mul(x, w1));
          x = v128.load32_splat(p2, 4);
          c0 = f32x4.add(c0, f32x4.mul(x, w0)); c1 = f32x4.add(c1, f32x4.mul(x, w1));
          x = v128.load32_splat(p3, 4);
          d0 = f32x4.add(d0, f32x4.mul(x, w0)); d1 = f32x4.add(d1, f32x4.mul(x, w1));
          p0 += 8; p1 += 8; p2 += 8; p3 += 8; q += 64;
        }
        v128.store(out, a0); v128.store(out, a1, 16); out += outStep;
        v128.store(out, b0); v128.store(out, b1, 16); out += outStep;
        v128.store(out, c0); v128.store(out, c1, 16); out += outStep;
        v128.store(out, d0); v128.store(out, d1, 16); out += outStep;
        p0 = p3;
      }
      for (; r < last; r++) {
        const stop = p0 + inStep;
        let q = group + 32, a0 = v128.load(group), a1 = v128.load(group, 16);
        while (p0 < stop) {
          const x = v128.load32_splat(p0);
          a0 = f32x4.add(a0, f32x4.mul(x, v128.load(q))); a1 = f32x4.add(a1, f32x4.mul(x, v128.load(q, 16)));
          p0 += 4; q += 32;
        }
        v128.store(out, a0); v128.store(out, a1, 16); out += outStep;
      }
      group += groupStep;
    }
  }
}

/** Every channel for itself: a weighted sum over the 3 x 3 or 5 x 5 pixels around. `from` is a picture with a margin, `line` bytes
 *  a row, of which every `down`-th row and `right`-th pixel is used. The weights lie in groups of four channels: four starting values, then four for each pixel. */
export function around(high: i32, wide: i32, channels: i32, size: i32, from: usize, line: usize, down: i32, right: i32, w: usize, to: usize): void {
  const pixel = <usize>channels << 2, step = pixel * right;
  for (let y = 0; y < high; y++) {
    let p = from + line * down * y;
    for (let x = 0; x < wide; x++, p += step) {
      let q = w;
      for (let c: usize = 0; c < pixel; c += 16) {
        let sum = v128.load(q), r = p + c;
        q += 16;
        if (size == 3) {
          for (let i = 0; i < 3; i++, r += line, q += 48) {
            const m = r + pixel;
            sum = f32x4.add(sum, f32x4.mul(v128.load(r), v128.load(q)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(m), v128.load(q, 16)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(m + pixel), v128.load(q, 32)));
          }
        } else {
          for (let i = 0; i < 5; i++, r += line, q += 80) {
            const a = r + pixel, b = a + pixel, d = b + pixel;
            sum = f32x4.add(sum, f32x4.mul(v128.load(r), v128.load(q)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(a), v128.load(q, 16)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(b), v128.load(q, 32)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(d), v128.load(q, 48)));
            sum = f32x4.add(sum, f32x4.mul(v128.load(d + pixel), v128.load(q, 64)));
          }
        }
        v128.store(to, sum); to += 16;
      }
    }
  }
}

/** The bend after nearly every layer: x * (x / 6 + 0.5, kept between 0 and 1) * scale + shift. */
export function bend(count: i32, at: usize, scale: f32, shift: f32): void {
  const end = at + (<usize>count << 2), sixth = f32x4.splat(1.0 / 6.0), half = f32x4.splat(0.5), one = f32x4.splat(1), none = f32x4.splat(0), s = f32x4.splat(scale), t = f32x4.splat(shift);
  for (; at < end; at += 16) {
    const x = v128.load(at), gate = f32x4.pmin(one, f32x4.pmax(none, f32x4.add(f32x4.mul(x, sixth), half)));
    v128.store(at, f32x4.add(f32x4.mul(f32x4.mul(x, gate), s), t));
  }
}

/** Every channel times its own number. */
export function weigh(rows: i32, channels: i32, at: usize, by: usize): void {
  const step = <usize>channels << 2;
  for (let r = 0; r < rows; r++, at += step) {
    for (let c: usize = 0; c < step; c += 16) v128.store(at + c, f32x4.mul(v128.load(at + c), v128.load(by + c)));
  }
}

/** The average of every channel. */
export function level(rows: i32, channels: i32, from: usize, to: usize): void {
  const step = <usize>channels << 2, share = f32x4.splat(1 / <f32>rows);
  for (let c: usize = 0; c < step; c += 16) {
    let sum = f32x4.splat(0), p = from + c;
    for (let r = 0; r < rows; r++, p += step) sum = f32x4.add(sum, v128.load(p));
    v128.store(to + c, f32x4.mul(sum, share));
  }
}
