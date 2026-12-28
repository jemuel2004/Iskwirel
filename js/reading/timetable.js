/* Turns the words of a schedule picture into classes. It knows the layouts
 * students get: weekly grids (days across or down), portal tables and
 * registration forms, day-by-day lists, cards, and plain typed lines.
 *
 * A page is { w, h, tall, bits, cells }: `bits` are pieces of text with their
 * places, `cells` are the boxes found in the picture, `tall` is the usual
 * height of a letter.
 */
(function (Isk) {
  'use strict';

  const midX = (b) => (b.x0 + b.x1) / 2, midY = (b) => (b.y0 + b.y1) / 2, high = (b) => b.y1 - b.y0, wide = (b) => b.x1 - b.x0;
  const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  const frame = (list) => ({ x0: Math.min(...list.map((b) => b.x0)), y0: Math.min(...list.map((b) => b.y0)), x1: Math.max(...list.map((b) => b.x1)), y1: Math.max(...list.map((b) => b.y1)) });
  /** The same words come by many times: work each one out once. */
  const remember = (work) => { const seen = new Map(); return (s) => { if (!seen.has(s)) { if (seen.size > 5000) seen.clear(); seen.set(s, work(s)); } return seen.get(s); }; };
  /** Photos that are fine to read stay below this. */
  const isBlurry = (page) => page.soft > 0.185;
  const nearest = (list, y) => list.reduce((a, b) => (Math.abs(midY(b) - y) < Math.abs(midY(a) - y) ? b : a));

  /* ------------------------------------------------------------------ */
  /* Misread letters                                                     */
  /* ------------------------------------------------------------------ */

  const TWINS = ['0oqd', '1il|!tj', '2z', '5s$', '9sgq', '8bs&', '6gb', 'mn', 'ec', 'uvn', 'hb', '4a'];
  const BLENDS = { m: ['rn', 'nn', 'in', 'ni', 'en'], w: ['vv'], d: ['cl'], u: ['li', 'ii'], h: ['li', 'ti', 'fi'], n: ['ri', 'ii'], b: ['lo'] };
  const PAIRS = new Set(TWINS.flatMap((t) => [...t].flatMap((a) => [...t].map((b) => a + b))));
  const twin = (a, b) => PAIRS.has(a + b), digit = (c) => c >= '0' && c <= '9';
  const blend = (two, one) => Boolean(BLENDS[one]) && BLENDS[one].includes(two);

  /** Letters changed to get from one word to another. Look-alikes (S and 9, "rn" and "m") cost little. */
  function distance(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
    for (let i = 1; i <= a.length; i++) {
      const row = [i], x = a[i - 1];
      for (let j = 1; j <= b.length; j++) {
        const y = b[j - 1], swap = x === y ? 0 : twin(x, y) ? 0.4 : digit(x) && digit(y) ? 3 : 1;
        let best = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + swap);
        if (j > 1 && blend(b[j - 2] + y, x)) best = Math.min(best, rows[i - 1][j - 2] + 0.5);
        if (i > 1 && blend(a[i - 2] + x, y)) best = Math.min(best, rows[i - 2][j - 1] + 0.5);
        row.push(best);
      }
      rows.push(row);
    }
    return rows[a.length][b.length];
  }

  const WORDS = Isk.SUBJECT_WORDS, isKnown = (w) => WORDS.has(w.toLowerCase());
  const hasKnown = (text) => text.split(/[^A-Za-zñÑ']+/).some((w) => w.length > 2 && isKnown(w));

  /** "Leaming" is "Learning": known words that are a look-alike or two away. */
  const mendWord = remember((word) => {
    if (isKnown(word) || isKnown(`${word}s`) || isKnown(word.replace(/s$/i, '')) || /\d{2}/.test(word) || !/[a-z]{2}/i.test(word)) return word;
    let best = null, least = word.length > 7 ? 1.1 : 0.85;
    for (const w of WORDS) {
      if (w.length < 5 || Math.abs(w.length - word.length) > 2) continue;
      const d = distance(word, w);
      if (d < least) { least = d; best = w; }
    }
    if (!best) return word;
    return /[a-z]/.test(word.slice(1)) ? (/^[a-z]/.test(word) ? best : best[0].toUpperCase() + best.slice(1)) : best.toUpperCase();
  });
  const mendWords = (text) => text.replace(/[A-Za-z0-9|'$]{5,}/g, mendWord).replace(/\bA[tnl] (?=Appreciation\b)/gi, 'Art ').replace(/\b2D ?[/|\\lI1]? ?[13]D\b/g, '2D/3D').replace(/\b(Animation|Graphics|Modell?ing) [12]?[0OD][:/|][123][0OD]\b/gi, '$1 2D/3D');

  /* ------------------------------------------------------------------ */
  /* Times                                                               */
  /* ------------------------------------------------------------------ */

  const DIGIT = { O: 0, o: 0, Q: 0, C: 0, D: 0, U: 0, I: 1, l: 1, '|': 1, i: 1, S: 5, B: 8, Z: 2, '&': 8 };

  /** Put right what a reader gets wrong in times: "10.30", "09 30 AM", "l0:OO", "930AMRM 12". */
  function mendTimes(text, loose) {
    // "1:300-1400" is 13:00-14:00, and "9:00-1:000" is 9:00-10:00: the colon came too early.
    const early = (h, d, from, to) => { const v = Number(h + d); return v < 24 && (to === undefined ? v >= from && v - from < 6 : v <= to && to - v < 6); };
    let s = text.replace(/[–—~_]/g, '-').replace(/(^|[^\d:])([12]):(\d)([0-5]\d)(?=\s*-\s*(\d{1,2}):?[0-5]\d(?!\d))/g, (whole, lead, h, d, m, next) => (Number(next) > 10 && early(h, d, 0, Number(next)) ? `${lead}${h}${d}:${m}` : whole))
      .replace(/((?:^|[^\d:])(\d{1,2}):?[0-5]\d\s*-\s*)([12]):(\d)([0-5]\d)(?!\d)/g, (whole, first, from, h, d, m) => (Number(from) > 6 && early(h, d, Number(from)) ? `${first}${h}${d}:${m}` : whole)).replace(/(-\s*\d{1,2}:[0-5]0)0(?![\d:])/g, '$1').replace(/(\d\s?(?:[AP]M)?\s*)[+=](?=\s*\d)/gi, '$1-')
      .replace(/(^|[^\d:])([01]\d)\d([0-5]\d)(?=\s?[AP]\.?M)/gi, '$1$2:$3')
      .replace(/\b(\d{3,4})\s?(?:H(?:RS?)?)?(\s*-\s*)(\d{3,4})\s?H(?:RS?)?\b\.?/gi, '$1$2$3')
      .replace(/(\d{1,2}):\s+(?=[0-5]\d(?!\d))/g, '$1:').replace(/([AP])\.?M\.?(?=to\b)/gi, '$1M ')
      .replace(/(^|[^\d:])([1-9])(\d)([0-5]\d)(?=\s?[AP]\.?\s?M\b)/gi, (all, lead, h, sign, m) => (Number(h + sign) > 12 ? `${lead}${h}:${m}` : all)) // the colon was read as a digit
      .replace(/(^|[^\d:])1[.,]([0-2])(?=\s*-\s*1[0-2](?::[0-5]\d)?\s*(?:[AP]\.?M|nn|noon)\b)/gi, '$11$2') // "1.0 - 11 am"
      .replace(/(^|[^\d:])[237](1[0-2])(?=\s*-\s*\d{1,2}\s*[AP]\.?M)/gi, '$1$2').replace(/((?:^|[^\d:])\d{1,2}\s*-\s*)[237](1[0-2])(?=\s*[AP]\.?M)/gi, '$1$2')
      .replace(/(\d)\s?[°'’`´.,;*]\s?(?=[0-5]\d(?!\d))/g, '$1:')
      .replace(/(^|[^\w:])([\dOoIl|B&]{1,2}):([\dOoIlSBZCDU|]{2})(?![\d])/g, (_, a, h, m) => `${a}${[...h].map((c) => DIGIT[c] ?? c).join('')}:${[...m].map((c) => DIGIT[c] ?? c).join('')}`)
      .replace(/(^|\s|-)[$#Sgq](?=:[0-5]\d(?!\d))/g, '$19') // a 9 on its own is easily misread
      .replace(/^(\W*)[\dgq]-(?=[0-5]\d\s?-\s?\d{1,2}:)/, (whole) => whole.replace(/[gq]/, '9').replace('-', ':')).replace(/(\d:[0-5]\d\s?-\s?\d{1,2})-(?=[0-5]\d(?!\d))/g, '$1:') // "9-00-10:30", "8:00-10-00"
      .replace(/(\d{1,2}) ([0-5]\d)(?=\s?[AaPp]\.?\s?[Mm])/g, '$1:$2')
      .replace(/(^|[^\d:])(\d{1,2})[,.:]([0-5])(?=\s?[ap]\.?m\b)/gi, '$1$2:$30') // "9,0 AM" lost a digit
      .replace(/(^|[^\d:])(\d{1,2})-([1-5]\d)(?=\s?[AaPp]\.?\s?[Mm])/g, (whole, a, h, m) => (m > 12 ? `${a}${h}:${m}` : whole))
      .replace(/(\d)\s*([ap])\s?[.,]?\s?[mnvw]\b\.?/gi, (_, d, ap) => `${d} ${ap.toUpperCase()}M`)
      .replace(/(\d)\s*([AP])M(?=[A-Z])/g, '$1 $2M ')
      // "07:30A-09:30P", and an A that was read as one more digit: "09:002-10:30A".
      .replace(/(:[0-5]\d)\s*([ap])(?=$|[^A-Za-z])[^\sA-Za-z0-9-]?/gi, (_, d, ap) => `${d} ${ap.toUpperCase()}M`)
      .replace(/(:[0-5]\d)\d(?=\s?-\s?\d)/g, '$1')
      // Calendar apps write "7:30 - 9am" and "8 - 11am" in small print.
      .replace(/(\d\s*-\s*)[Sg](?=\s?AM\b)/gi, '$19').replace(/(\d\s*-\s*)S(?=\s?PM\b)/gi, '$15').replace(/(\d\s*-\s*)[B&](?=\s?[AP]M\b)/gi, '$18')
      .replace(/^(\W*)[B&](?=\s?-\s?\d{1,2}(:\d\d)?\s?[AP]M\W*$)/gim, '$18')
      .replace(/^(\W*\d{1,2}(?::\d\d)?) +(?=\d{1,2}(:\d\d)?\s?[AP]M\W*$)/gim, '$1 - ')
      .replace(/(\d)\s*(?:nn|noon)\b/gi, '$1 PM')
      .replace(/(^|[^\d:])(\d{1,2})([0-5][05])(?=\s?[AP]M)/g, '$1$2:$3')
      // "7:00 - 800" and "800 - 8:20".
      .replace(/(\d:[0-5]\d\s*(?:[AP]M)?\s*-\s*)(\d{1,2})([0-5][05])(?![\d:])/g, '$1$2:$3')
      .replace(/(^|[^\d:])(\d{1,2})([0-5][05])(?=\s*-\s*\d{1,2}:[0-5]\d)/g, '$1$2:$3');
    // "0800-0900", where a zero with a stroke through it can look like a 6 or an 8.
    s = s.replace(/(^|[^\d:])(\d{1,3}):([0-5]\d)(\s*(?:[AP]M)?\s*-\s*)(\d{1,3}):([0-5]\d)(?![\d:])/g, possible);
    if (loose) s = s.replace(/(^|[^\d:])([1-9])([0-5][05])\s?-\s?(\d{1,2})([0-5][05])(?![\d:])/g, '$1$2:$3-$4:$5')
      .replace(/(^|[^\d:])(\d{1,2})-([0-5][05])\s?-\s?(\d{1,2}):?([0-5][05])(?![\d:])/g, '$1$2:$3-$4:$5') // "10-30-1130"
      .replace(/^([^\d]*)(\d{1,2})([0-5][05])(\d{1,2})([0-5][05])([^\d]*)$/, '$1$2:$3-$4:$5$6') // "730830"
      .replace(/(^|[^\d:])([01]\d)[689]([05])(?=\s?-\s?\d{4}(?!\d))/g, '$1$20$3').replace(/(\d{4}\s?-\s?[012]\d)[689]([05])(?![\d:])/g, '$10$2')
      .replace(/(^|[^\d:])([01]?\d|2[0-3])([0-5][05])\s?-\s?([01]?\d|2[0-3])([0-5][05])(?![\d:])/g, '$1$2:$3-$4:$5');
    return s;
  }

  /** "30:00-33:30": there is no such hour. A thin 1 can look like a 3 or a 7, or be read twice. */
  function possible(whole, lead, h1, m1, between, h2, m2) {
    if (Number(h1) < 25 && Number(h2) < 25) return whole;
    const ways = (h) => (Number(h) < 25 ? [h] : [...new Set([h.replace(/[37]/g, '1'), h.replace(/[37]/, '1'), h.replace(/^./, '1'), h.slice(1), h[0] + h.slice(2)])].filter((x) => Number(x) > 0 && Number(x) < 25));
    let best = null, least = Infinity;
    for (const a of ways(h1)) for (const b of ways(h2)) { const long = ((b % 12) * 60 + Number(m2) - (a % 12) * 60 - Number(m1) + 720) % 720; if (long >= 40 && long < least) { least = long; best = [a, b]; } }
    return best && least <= 300 ? `${lead}${best[0]}:${m1}${between}${best[1]}:${m2}` : whole;
  }

  const ONE = '(\\d{1,2})(?::([0-5]\\d))?\\s*([AP]M)?';
  const RANGE = new RegExp(`(^|[^\\d:])${ONE}\\s*(?:(?:-|=|\\bto\\b|\\buntil\\b)[\\s.]*)+${ONE}(?![\\d:])`, 'gi');
  const PAIR = /(^|[^\d:])(\d{1,2}):([0-5]\d)\s*([AP]M)?\s+(\d{1,2}):([0-5]\d)\s*([AP]M)?(?![\d:])/gi;
  const SINGLE = /(^|[^\d:])(\d{1,2})(?::([0-5]\d)\s*([AP]M)?|\s*([AP]M))(?![\d:])/i;

  const minutes = (h, m, ap) => (Number(h) > 23 ? NaN : (ap ? (Number(h) % 12) + (/p/i.test(ap) ? 12 : 0) : Number(h)) * 60 + Number(m || 0));

  /** One range of times. `after` helps to tell morning from afternoon when it is not written. */
  function settle([h1, m1, a1, h2, m2, a2], after) {
    let start, end, guess = false;
    const nine = h1 === '0', clear = (h, a) => a || Number(h) > 12;
    if (m1 === undefined && /^[03]0$/.test(h1) && h2 !== undefined) { // "00 - 2:30 PM" lost its hour: the last one that makes a whole class
      end = minutes(h2, m2, a2) + (clear(h2, a2) || Number(h2) > 7 ? 0 : 720);
      start = end - 60 - ((end - 60 - h1 + 60) % 60);
      return start >= 360 && end <= 1440 ? { start, end, guess: true } : null;
    }
    if (nine) h1 = '9'; // no class starts at midnight
    if (clear(h1, a1)) start = minutes(h1, m1, a1);
    else if (a2) { start = minutes(h1, m1, a2); if (start >= minutes(h2, m2, a2)) start = minutes(h1, m1, 'AM'); }
    else {
      guess = Number(h1) === 5 || Number(h1) === 6; // the other hours of a school day are clear
      start = minutes(h1, m1, 'AM');
      const early = after === undefined ? Number(h1) % 12 < (/^0/.test(h1) ? 6 : 7) : start < after;
      if (early) start += 720;
    }
    if (start < 300 && a1) { start += 720; guess = true; } // nor before five in the morning
    if (h2 === undefined) return { start, end: null, guess };
    end = minutes(h2, m2, a2);
    if (end === 0) end = 720; // "12:00 AM" after a morning class means noon
    if (end <= start && /^a/i.test(a2 || '') && /^[01]$/.test(h2) && minutes(`1${h2}`, m2, a2) > start) { end = minutes(`1${h2}`, m2, a2); guess = true; } // "8:00 AM to 1:00 AM" lost a digit
    if (end <= start && !clear(h2, a2)) end += 720;
    if (end <= start && a2 && end + 720 > start) end += 720;
    if (start < 300 && end <= 420) { start += 720; end += 720; guess = true; } // "1-2:30 AM" is no hour for a class
    return start >= 0 && end > start && end - start <= 660 && end <= 1440 ? { start, end, guess: guess || nine || end - start >= 300 } : null;
  }

  /** All time ranges in a text, and the text without them. */
  function takeTimes(text, loose) {
    const times = [];
    let rest = mendTimes(text, loose);
    const take = (whole, lead, ...t) => {
      const raw = t.slice(0, 6), found = (raw[1] || raw[2] || raw[4] || raw[5] || loose) && settle(raw);
      if (!found) return whole;
      times.push({ ...found, raw });
      return `${lead} `;
    };
    rest = rest.replace(RANGE, take).replace(PAIR, take);
    return { times, rest };
  }

  /* ------------------------------------------------------------------ */
  /* Days                                                                */
  /* ------------------------------------------------------------------ */

  const DAY_NAMES = [...Isk.DAYS, 'Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
  const inWeek = (d) => Isk.WEEK.indexOf(d);
  const DATE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?(\s*\d{1,2})?(,?\s*\d{4})?\b/i;

  /** The day a long word is nearly the name of: "Wednesdav". Lunes is short, and "Tanes" is a teacher. */
  const dayLike = remember((word) => {
    const near = DAY_NAMES.map((n, i) => [distance(word, n), i % 7, n.length]).sort((a, b) => a[0] - b[0]);
    return near[0][0] <= (near[0][2] < 6 ? 0.9 : word.length > 7 ? 2.4 : 1.4) && near[1][0] - near[0][0] >= 0.5 ? near[0][1] : null;
  });

  /** The day a piece of text names, when that is all it says: "MONDAY", "Tue", "Wed 12", "Fri, Sep 4", "WED NESD AY". */
  function dayOf(bit) {
    for (const text of ways(bit)) {
      if (/^\W*(Mo|We|Fr)\W*$/.test(text) && !/\./.test(text)) return { day: { Mo: 1, We: 3, Fr: 5 }[text.match(/[A-Za-z]+/)[0]], short: true }; // "Fr." is a priest
      const joined = text.replace(/\s+/g, ''), m = (joined !== text && /^[A-Za-z]{6,10}$/.test(joined) && Isk.daysIn(joined) ? joined : text.replace(DATE, '')).match(/^[^A-Za-z]*([A-Za-z]+)\.?[^A-Za-z]*$/);
      if (!m || (m[1].length < 3 && /\d/.test(text) && !/^\W*[A-Za-z]+\.? \d{1,2}\W*$/.test(text))) continue; // "M2" is a room, not a Monday
      const days = Isk.daysIn(m[1]) || Isk.daysIn(m[1][0].toUpperCase() + m[1].slice(1).toLowerCase());
      if (days && days.length === 1) return { day: days[0], short: m[1].length < 3 };
      const near = m[1].length < 5 ? null : dayLike(m[1]);
      if (near !== null) return { day: near, short: false };
    }
    return null;
  }

  // What single letters turn into when they are read without any others around them.
  const DAY_SLIPS = { 8: 'S', 5: 'S', '§': 'S', $: 'S', Ss: 'S', SS: 'S', s: 'S', E: 'F', FE: 'F', P: 'F', f: 'F', 1: 'T', 7: 'T', t: 'T', w: 'W', Ww: 'W', VV: 'W', m: 'M', IH: 'TH', '1H': 'TH', TIH: 'TTH', ITH: 'TTH', T1H: 'TTH', TTK: 'TTH', TTR: 'TTH', '1TH': 'TTH', Mw: 'MW', mw: 'MW', MVV: 'MW', MWE: 'MWF', MWP: 'MWF', MwF: 'MWF', Mwr: 'MWF' };
  function daysInWord(said, slips) {
    const word = said.replace(/:$/, '');
    const slip = slips && Object.hasOwnProperty.call(DAY_SLIPS, word) && Isk.daysIn(DAY_SLIPS[word]);
    if (slip || Isk.daysIn(word)) return slip || Isk.daysIn(word);
    if (/^D(?:[a-z]{1,2}l[yv]|a[il1|]{1,2}[yv])$/i.test(word)) return Isk.daysIn('Daily'); // "Dnly", "Dauly"
    const name = word.length > 4 && dayOf({ text: word });
    return name ? [name.day] : null;
  }

  /** The days a piece of text names, one or several, when that is all it says: "MWF", "T-TH", "Mon / Wed". */
  function daysOf(bit) {
    const one = dayOf(bit);
    if (one) return [one.day];
    for (const text of ways(bit)) { const days = daysIn(text); if (days) return days; }
    return null;
  }
  function daysIn(text) {
    const words = Isk.daySpans(text.replace(DATE, '')).split(/[\s/,;&.+()]+|\band\b/i).filter(Boolean), days = words.map((w) => daysInWord(w, false));
    return words.length && words.length < 8 && days.every(Boolean) ? [...new Set(days.flat())] : null;
  }
  /** The ways a piece was read. When the first makes sense as days, the others do not count: "MW" may have been "M" to someone. */
  const ways = (bit) => (bit.others && bit.others.length && !daysIn(bit.text) ? [bit.text, ...bit.others] : [bit.text]);

  /** "F 1-4" and "8-10 Sat": hours without minutes are times when a day stands beside them. */
  const hourly = (text) => {
    const hour = (h) => Number(h) > 0 && Number(h) < 22, both = (a, b) => hour(a) && hour(b) && Number(a) !== Number(b);
    return text.replace(/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun) (?=days?\b)/gi, '$1').replace(/(^|[^\w:-])([A-Za-z]{1,9}(?:-[A-Za-z]{1,3})*)([\s,.:]+)(\d{1,2})\s?(?:-|–|\bto\b)\s?(\d{1,2})(?![\d:]|\s?[ap]\.?m)/gi, (whole, a, word, gap, h1, h2) => (both(h1, h2) && daysInWord(word, false) ? `${a}${word}${gap}${h1}:00-${h2}:00` : whole))
      .replace(/(^|[^\w:-])(\d{1,2})\s?(?:-|–|\bto\b)\s?(\d{1,2})(\s+)([A-Za-z]{1,9}(?:-[A-Za-z]{1,3})*)(?![\w:])/gi, (whole, a, h1, h2, gap, word) => (both(h1, h2) && daysInWord(word, false) ? `${a}${h1}:00-${h2}:00${gap}${word}` : whole));
  };

  /** Split a schedule text into days, times and the rest, in the order they are written. */
  function readSchedule(text, loose) {
    const joined = Isk.daySpans(hourly(text)), parts = [], { times } = takeTimes(joined, loose);
    // Times were lifted out; note where each one stood.
    let copy = mendTimes(joined, loose), n = 0;
    const mark = (whole, lead, ...t) => (n < times.length && String(times[n].raw) === String(t.slice(0, 6)) ? `${lead} \u0001${n++}\u0001 ` : whole);
    copy = copy.replace(RANGE, mark).replace(PAIR, mark);
    const words = copy.split(/[\s/,;&()]+/).filter(Boolean);
    for (const [i, word] of words.entries()) {
      const t = word.match(/^\u0001(\d+)\u0001$/), last = parts[parts.length - 1];
      if (t) { parts.push({ time: times[t[1]] }); continue; }
      if (Isk.isInitial(word, words[i + 1])) { if (last && last.text !== undefined) last.text += ` ${word}`; else parts.push({ text: word }); continue; }
      const timed = /^\u0001/.test(words[i + 1] || ''), days = daysInWord(word, word.length > 2 && timed) || (timed && /^(Mo|We|Fr)$/.test(word) ? [dayOf({ text: word }).day] : null);
      if (days) parts.push({ days });
      else if (/^(and|at|every)$/i.test(word) && last && last.days) continue;
      else if (last && last.text !== undefined) last.text += ` ${word}`;
      else parts.push({ text: word });
    }
    return parts;
  }

  /** In a column of days and times, what stands alone before a time has to be its days, however it was read: "F\u2022" is "F", and
   *  "Mobile" is "MoWe". */
  function columnSchedule(text) {
    const parts = readSchedule(text, true), [before, at] = parts;
    if (parts.length !== 2 || before.text === undefined || !at.time) return parts;
    const word = before.text.replace(/[^A-Za-z]/g, ''), days = Isk.daysIn(word) || nearDay(word) || (/^Mo[a-z]{0,4}e$/i.test(word) ? [1, 3] : /^Tu[a-z]{0,3}h$/i.test(word) ? [2, 4] : null);
    return days ? [{ days }, { time: { ...at.time, guess: true } }] : parts;
  }

  /** Days and times that belong together: "TTH 1:00-2:00 RM 9 W 1:00-4:00 LAB", "M/TH 7:30-10:30/7:30-9:30". */
  function pairUp(parts) {
    const out = [], dayGroups = parts.filter((p) => p.days), times = parts.filter((p) => p.time);
    if (!times.length) return out;
    const lead = parts.slice(0, parts.findIndex((p) => p.time)).filter((p) => p.days), daysFirst = lead.length > 0;
    if (times.length > 1 && lead.length === times.length && dayGroups.length === times.length) return times.map((t, i) => ({ days: lead[i].days, ...t.time, room: '' }));
    parts.forEach((p, i) => {
      if (!p.time) return;
      const days = [];
      if (daysFirst) {
        let k = i - 1;
        while (k >= 0 && !parts[k].days) k--;
        for (; k >= 0 && (parts[k].days || /^[-.:]*$/.test(parts[k].text ?? 'x')); k--) if (parts[k].days) days.push(...parts[k].days);
      } else for (let k = i + 1; k < parts.length && !parts[k].time; k++) { if (parts[k].days) days.push(...parts[k].days); else if (days.length) break; }
      let room = '';
      for (let k = i + 1; k < parts.length && !parts[k].time && !(daysFirst && parts[k].days); k++) if (parts[k].text) { room = parts[k].text; break; }
      out.push({ days: [...new Set(days)], ...p.time, room });
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* What a piece of text is                                             */
  /* ------------------------------------------------------------------ */

  const PLACE = /\b(rm|room|lab|laboratory|comlab|bldg|building|gym|gymnasium|hall|avr|court|field|library|auditorium|pool|oval|online|zoom|gmeet|google meet|ms teams|virtual|tba|quadrangle|covered|studio|kitchen|annex|theat(?:er|re)|chapel|stadium|dojo|canteen|grounds?|farm|deck|plaza|arena|dome|clinic|hospital|shop|workshop|cent(?:er|re))\b\.?/i;
  const ROOM_FIRST = /^(rm|room|lab|comlab|com lab|computer lab|bldg|building|gym|avr|online|zoom|gmeet)\b\.?.{0,16}$/i;
  const ROOM_CODE = /^[A-Z]{1,5}[- ]?\d{1,4}[A-Z]?$|^\d{3,4}[A-Z]?$/;
  const NEAR_CODE = /^(?=.*[A-Z])[A-Z\d]{2,4} \d{1,4}[A-Z]?$/; // "8A 301" was "BA 301"
  const TITLED = /^\(?(mr|ms|mrs|miss|mx|dr|dra|engr|prof|sir|ma'?am|maam|mam|atty|arch|rev|fr|sr|bb|gng|g|gg|t|tr|instructor|teacher|coach|capt|sgt|maj|col|lt|pastor|sister|bro)(?=[.: ])\.?:?\s*[A-Z]/i;
  /** "Shop 2", "Annex 3": a word that is no school subject, with a number. */
  const numbered = (s) => { const m = s.match(/^([A-Za-z][A-Za-z.]{2,11})[- ]?\d{1,4}[A-Z]?$/); return Boolean(m) && !isKnown(m[1]) && !WHOLE.test(s); };
  const SURNAME = /^\(?[A-Z][A-Za-zñÑ.' -]+,\s*[A-Z][A-Za-zñÑ. -]*\)?$|^([A-Z]\.\s?){1,3}[A-Z][A-Za-zñÑ'-]+(\s[A-Z][A-Za-zñÑ'-]+){0,2}$/;
  const NAME = /^[A-Z][A-Za-zñÑ.'-]+(\s[A-Z][A-Za-zñÑ.'-]*){0,3}$/;
  const SECTION = /^(bs[- ]?[a-z]{1,8}|(ab|ba)[- ]?[a-z]{2,8}|beed|bsed|bped|btled)[- ]*\d[- ]?[a-z\d]{0,3}$|^(grade|section|sec|block|yr|year)\b/i;
  const UNITS = /^\d+(\.\d+)?(\s*units?)?$|^units?\b/i;
  const BREAK = /\b(recess|lunch|vacant|break|breaktime|snacks?|free time|dismissal|no class(es)?)\b/i;
  const CODE = /^[A-Z][A-Za-z]{1,8}[- ]?\d{1,5}(?:[-.]\d{1,2})?[A-Z]{0,2}$/;
  // Subjects that need nothing after them: a name written below is the teacher's.
  const WHOLE = /^(math|mathematics|english|filipino|science|ap|a\.p\.|araling panlipunan|esp|mapeh|tle|epp|music|arts|p\.?e\.?|health|computer|ict|homeroom|values|research|cle|reading|mother tongue|mtb|history|religion|hele)(\s?\d{1,2})?$/i;
  const UNREAD = '?'; // the name of a class whose name is there but could not be read
  const NOISE = /^[^A-Za-z0-9]*$/;
  const HOURS = /^\W*[\dSBOIl&]{1,2}(:\d\d)?\s*(-\s*)?([\dSBOIl&]{1,2}(:\d\d)?\s*)?[ap]\.?m\.?\W*$/i; // what is left of a time that could not be read
  const MODE = /^(a?synchronous|modular|face[- ]to[- ]face|f2f|hybrid|blended|hyflex)\b/i; // how a class is held, which stands where a room would
  const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s,;:|/()\[\]{}\-–—.'"“”‘’*=_~]+|[\s,;:|/(\[\]{}\-–—'"“”‘’*=_~]+$/g, '');

  /** Titles, initials and "SANTOS, M." mean a person; "Science, Technology and Society" does not. */
  function isPerson(s) {
    if (/\d/.test(s) || /^prof\.?\s*ed\b/i.test(s) || !(TITLED.test(s) || SURNAME.test(s))) return false;
    return /^\(?(mr|ms|mrs|miss|dr|dra|engr|sir|ma'?am|atty|coach|capt|sgt)\b/i.test(s) || !hasKnown(s);
  }

  /** "Math (Rm 204)", "Math Rm 204" and "Rm 204 Ms. Cruz" in parts. */
  function partsOf(line) {
    // "(Lab 21" is "(Lab 2)", and "Calculus (204" lost its last sign.
    return line.replace(/\((lab|lec)\.? ?(\d)[1lI|]$/i, '($1 $2)').replace(/^([^()]*\S) ((?:rm|room|lab|lec|comlab|gym|avr|bldg)\b[^()]*)\)$/i, '$1 ($2)').replace(/^([^()]*\([^()]{2,})$/, '$1)').replace(/\b(rm|room|lab|comlab|avr|bldg|gym|hall)(?=\d)/gi, '$1 ').split(/\s+[-–—·•|:[\]¦]+\s+|\s*[|•·@]\s*|\s+(?=(?:Mr|Ms|Mrs|Dr|Prof|Engr|Sir|Atty|Teacher)\b\.?\s+[A-Z])/).flatMap((s) => {
      const inside = s.match(/^(.*?\S)\s*\(([^()]+)\)$/), after = s.match(/^(.{2,}?\S)[\s,]+((?:rm|room|comlab|com lab|computer lab|avr|bldg)\b\.?\s*[\w-]*\d\w*)$/i);
      if (inside && (PLACE.test(inside[2]) || ROOM_CODE.test(tidy(inside[2])) || NEAR_CODE.test(tidy(inside[2])) || isPerson(inside[2]))) return [inside[1], inside[2]];
      return after ? [after[1], after[2]] : [s];
    }).map(tidy).filter((p) => !NOISE.test(p));
  }

  /** "R E C E S S": single letters far apart. Classes are never written like that, breaks often are. */
  const spaced = (s) => { const words = s.trim().split(/\s+/); return words.length > 2 && !/\d/.test(s) && words.every((w) => w.length < 3) && words.filter((w) => w.length === 1).length > words.length / 2; };
  const PAUSE = /^(morning|afternoon|evening|noon|lunch|break|lunchbreak|recess|vacant|umaga|hapon|tanghalian)$/i; // also "AF TE RNO O N"
  const isBreak = (s) => BREAK.test(s) || spaced(s) || (/\S\s+\S+\s+\S/.test(s) && PAUSE.test(s.replace(/[^A-Za-z]/g, ''))) || /^\W*(morning|afternoon|evening|umaga|hapon|gabi|[ap]\.?m\.?)(\s+(session|classes|class|shift|schedule))?\W*$/i.test(s);

  /** Lines as they were meant: a bracket that closes on the next line is one piece, and "1." or a bullet is not part of a name. */
  function whole(lines) {
    const out = [];
    for (const line of lines) {
      const last = out[out.length - 1];
      if (last && /\([^()]*$/.test(last) && /^[^()]*\)/.test(line)) out[out.length - 1] = `${last} ${line}`;
      else out.push(out.some((l) => /[A-Za-z]{2}/.test(l)) ? line : line.replace(/^\W*\d{1,2}[.)]\s+(?=[A-Za-z])/, '').replace(/^(?:[^\sA-Za-z(]{1,2}|[^\w\s(][A-Za-z]|[A-Za-z][^\w\s.'’])\s+(?=[A-Z]?[a-z]{3}|[A-Z]{3})/, ''));
    }
    return out;
  }

  /** Subject, room and teacher from the lines inside one box. An empty line stands where the time was. */
  function describe(all) {
    const lines = whole(all), out = { subject: '', room: '', teacher: '', code: '' }, many = lines.filter((l) => !NOISE.test(l)).length > 1;
    let code = false, section = '', past = false, early = false; // early: a room, or a code, that stood above the time
    for (const line of lines) {
      if (NOISE.test(line)) { past = Boolean(out.subject); continue; }
      // A line in brackets says who or where, never what.
      const inside = line.match(/^\s*\(([^()]{3,})\)\s*$/);
      if (inside && out.subject && !/^lab(oratory)?$|^lec(ture)?$/i.test(inside[1])) {
        const text = tidy(inside[1]), place = PLACE.test(text) || ROOM_CODE.test(text) || /\d/.test(text);
        if (place) out.room = out.room || text; else out.teacher = out.teacher || text;
        continue;
      }
      partsOf(line).forEach((part, i) => {
        if (part.length < 2 && lines.length > 1) return;
        if (HOURS.test(part) || (UNITS.test(part) && !(out.subject && /^\d{3}/.test(part)))) return;
        if (isPerson(part)) { out.teacher = out.teacher || part.replace(/^\(|\)$/g, ''); return; }
        if (SECTION.test(part) && (out.subject || many)) { section = section || part; return; }
        if (!out.subject) {
          if (many && ROOM_FIRST.test(part) && /\d/.test(part)) { out.room = out.room || part; return; }
          out.subject = part;
          code = CODE.test(part) && !WHOLE.test(part);
          return;
        }
        if (/^[A-Z][A-Za-z0-9&%$]$/.test(part) && !/^(PE|AP|IT|CS|ED|II|IV|VI|IX|XI)$/i.test(part) && !out.room && !/^[A-Z]\d$/.test(part)) return; // a section, misread
        const place = PLACE.test(part) || MODE.test(part) || ROOM_CODE.test(part) || NEAR_CODE.test(part) || numbered(part) || (past && PLACE.test(mendWords(part)));
        if (place && !past && out.room && out.room.length < 4 && part.length > out.room.length && !PLACE.test(out.room)) { section = section || out.room; out.room = ''; } // "B1" and then "N107"
        if (place && early && past && !PLACE.test(out.room)) { out.code = out.room; out.room = ''; }
        if (!out.room && place) { out.room = mendWords(part); early = !past; return; }
        const name = (part.length > 2 || (out.room && /^([A-Z][aeiouy]|Ng)$/.test(part))) && NAME.test(part) && !hasKnown(mendWords(part)) && !MODE.test(part);
        // A code with its full title below: the title says more.
        if (code && !name && part.replace(/[^A-Za-z]/g, '').length > 4) { out.code = out.subject; out.subject = part; code = false; return; }
        if (name && !out.teacher && (code || past || WHOLE.test(out.subject))) { out.teacher = part; return; }
        if (!out.teacher && /^[A-Za-z] [A-Z][a-zñ]{2,}(-[A-Z][a-zñ]+)?$/.test(part) && !hasKnown(part)) { out.teacher = `${part[0].toUpperCase()}. ${part.slice(2)}`; return; }
        if (past) { out.room = out.room || part; return; }
        if (!out.code && CODE.test(part) && !WHOLE.test(part) && /\d{2}/.test(part)) { out.code = part; return; }
        if (!out.room && !out.teacher) out.subject = `${out.subject}${i ? ' - ' : ' '}${part}`;
      });
    }
    // An icon before a name looks like a letter: "O Introduction to Biology", "D introduction to Biology".
    out.subject = out.subject.replace(/^(?:[OGQ] (?=[A-Za-z]{4})|[A-Z] (?=[a-z]{4}))(.*)$/, (all, name) => (hasKnown(name) ? name : all)) || section;
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* The page: lines of text and boxes                                   */
  /* ------------------------------------------------------------------ */

  /** Bits side by side into lines. Each one links to its neighbour, so a leaning photo is fine. */
  function linesOf(bits) {
    const lines = [];
    for (const b of [...bits].sort((a, c) => a.x0 - c.x0)) {
      let best = null, score = 0.45;
      for (const line of lines) {
        const last = line[line.length - 1], share = overlap(last.y0, last.y1, b.y0, b.y1) / Math.max(1, Math.min(high(last), high(b)));
        if (last.x1 < b.x0 + high(b) * 0.4 && share > score) { best = line; score = share; }
      }
      if (best) best.push(b); else lines.push([b]);
    }
    return lines.sort((a, b) => median(a.map(midY)) - median(b.map(midY)));
  }
  const textOf = (bits) => linesOf(bits).map((l) => l.map((b) => b.text).join(' '));

  /** Of the ways a piece was read, the one that makes sense as a time, a day, a place or a subject. */
  function bestReading(bit) {
    const letters = (t) => t.replace(/[^A-Za-z]/g, '').length || 1;
    // A class of an hour or three is likelier than one of ten, and no digit should be left over.
    const clock = (t) => { const { times, rest } = takeTimes(t); return times.length ? 3 + (times.every((x) => x.end - x.start >= 30 && x.end - x.start <= 300) ? 0.5 : 0) - (/\d{2}/.test(rest.replace(/[A-Za-z]+[ -]?\d+/g, '')) ? 0.6 : 0) - (/[$#&]/.test(t) ? 0.3 : 0) : 0; };
    const worth = (t) => clock(t) + (clock(t) && readSchedule(t).some((p) => p.days) ? 1 : 0) + (/\d:\d\d\b.*\d:\d\d\b/.test(t) ? 0.6 : 0) + (dayOf({ text: t }) || daysIn(t) ? 2 : 0) + (ROOM_FIRST.test(t) && /\d/.test(t) ? 1.5 : 0) + (CODE.test(t) ? 0.7 : 0)
      + t.split(/[^A-Za-z']+/).filter((w) => w.length > 2 && isKnown(w)).join('').length / letters(t);
    let best = bit.text;
    for (const t of bit.others || []) if (worth(t) > worth(best) + 0.3) best = t;
    if (best === bit.text) return bit;
    const words = best.split(' '), each = wide(bit) / best.length;
    let at = bit.x0;
    return { ...bit, text: best, others: [bit.text, ...bit.others.filter((t) => t !== best)], words: words.length === bit.words.length ? words.map((text, i) => ({ ...bit.words[i], text })) : words.map((text) => { const x0 = at; at += (text.length + 1) * each; return { text, x0, x1: x0 + text.length * each }; }) };
  }

  const LONE = /^\W*\d{1,2}(?::[0-5]\d\s*(?:[AP]M)?|\s*[AP]M)\W*$/i; // one time and nothing else

  /** "CLs" and "ED 1S" beside "CL 1", "CL 2" and "ED 12": the same letters, then a number. */
  function numberRooms(bits) {
    const kinds = new Map(), LIKE = { s: 5, S: 5, l: 1, I: 1, i: 1, t: 1, '|': 1, '!': 1, z: 2, Z: 2, o: 0, O: 0, g: 9, q: 9, b: 6 };
    for (const b of bits) { const m = b.text.trim().match(/^([A-Z]{2,5})([ -]?)(\d{1,4})$/); if (m) { const k = `${m[1]}#${m[3].length}`; kinds.set(k, (kinds.get(k) || new Set()).add(m[3])); } }
    for (const b of bits) {
      const m = b.text.trim().match(/^([A-Z]{2,5}?)([ -]?)([\dsSlIit|!zZoOgqb]{1,4})$/);
      if (!m || /^\d+$/.test(m[3]) || (kinds.get(`${m[1]}#${m[3].length}`) || new Set()).size < 2) continue;
      const text = `${m[1]}${m[2]}${[...m[3]].map((c) => LIKE[c] ?? c).join('')}`;
      Object.assign(b, { text, words: b.words.length === text.split(' ').length ? b.words.map((w, i) => ({ ...w, text: text.split(' ')[i] })) : b.words });
    }
    // "102", or maybe "H 102", beside "H 204" and "S 301".
    const shape = /^([A-Z]{1,4})[ -]?(\d{2,4})$/, lettered = bits.map((b) => b.text.trim().match(shape)).filter(Boolean);
    for (const b of bits) {
      const more = /^\d{2,4}$/.test(b.text.trim()) && (b.others || []).find((t) => { const m = t.trim().match(shape); return m && m[2] === b.text.trim() && lettered.some((o) => o[1] === m[1]) && lettered.filter((o) => o[2].length === m[2].length).length > 1; });
      if (more) Object.assign(b, { text: more, words: [{ text: more, x0: b.x0, x1: b.x1 }] });
    }
  }

  /** What stands above a schedule: "My Classes", "SECOND SEMESTER SCHEDULE". It must not become part of the first subject. */
  const TITLE = /^\W*(?:(?:(?:my|our|the|class|weekly|daily|school|student|study|course|subject|enrolled|current|official|new|sem|semester|term|quarter|trimester|summer|first|second|third|1st|2nd|3rd) )+(?:class(?:es)?|sched(?:ule)?|time ?table|list|program(?:me)?|load|subjects|courses)|(?:sched(?:ule)?|list) of (?:classes|subjects)|time ?table)\W*$/i;
  function titles(bits) {
    const top = Math.min(...bits.map((b) => midY(b))), first = Math.min(...bits.filter((b) => /\d\s?[:.]\s?\d\d|\d\s?[ap]\.?m/i.test(b.text)).map((b) => b.y0));
    return new Set(bits.filter((b) => TITLE.test(b.text) && b.y1 < first && (b.y0 < top || !headingOf(b.text)) && !bits.some((o) => o !== b && overlap(o.y0, o.y1, b.y0, b.y1) > Math.min(high(o), high(b)) * 0.5)));
  }

  /** A time that every other reading of it says differently. */
  function disputed(b) {
    const said = (t) => takeTimes(t, true).times.map((x) => `${x.start}-${x.end}`).join(), digits = (t) => t.replace(/\D/g, '').length, own = b.others && b.others.length ? said(b.text) : '';
    return own !== '' && b.others.every((t) => said(t) !== own) && b.others.some((t) => digits(t) >= digits(b.text) - 1);
  }

  /** The page ready for use: best readings, times over two lines joined, and which cells really close something in. */
  function open(page) {
    const twice = (a, b) => a !== b && a.text.length < b.text.length && overlap(a.x0, a.x1, b.x0, b.x1) > wide(a) * 0.7 && overlap(a.y0, a.y1, b.y0, b.y1) > high(a) * 0.6;
    const speck = (b) => b.sure < 50 && /^[Il|!\[\](){}.,'`"“”‘’_—–-]{1,2}$/.test(b.text); // bits of lines
    // The round ends of a block, read as "1 I" or "( |" before its name.
    const bar = (a) => /^(?:[1Il|!()[\]] ?){1,3}$/.test(a.text) && !/^[\d ]+$/.test(a.text) && page.bits.some((b) => b !== a && b.cell === a.cell && b.x0 > a.x1 && b.x0 - a.x1 < page.tall * 4 && overlap(a.y0, a.y1, b.y0, b.y1) > high(b) * 0.5 && /[A-Za-z]{3}/.test(b.text));
    const above = titles(page.bits), bits = page.bits.filter((a) => !speck(a) && !bar(a) && !above.has(a) && !page.bits.some((b) => twice(a, b))).map(bestReading).map((b) => (disputed(b) ? { ...b, sure: Math.min(b.sure, 45) } : b)).sort((a, b) => a.y0 - b.y0), gone = new Set();
    const join = (a, b, sign) => { Object.assign(a, { text: `${a.text} ${sign}${b.text}`, others: [], words: [...a.words, ...b.words], ...frame([a, b]) }); gone.add(b); };
    // "9:30AM-" and the "10:00AM" below it, or close beside it. In a table, the time below is that of the next class.
    for (const a of bits) {
      if (gone.has(a) || !/^\W*\d[\d:.]*\s*([ap]\.?m\.?)?\s*[-–—~]\s*$/i.test(a.text)) continue;
      const times = bits.filter((o) => o !== a && !gone.has(o) && /^\W*\d[\d:.]*\s*([ap]\.?m\.?)?\W*$/i.test(o.text)), below = times.find((o) => o.y0 > midY(a) && o.y0 - a.y1 < page.tall * 1.7 && overlap(a.x0, a.x1, o.x0, o.x1) > 0);
      const beside = times.find((o) => !/[-–—~]\W*$/.test(o.text) && overlap(a.y0, a.y1, o.y0, o.y1) > high(a) * 0.5 && o.x0 > midX(a) && o.x0 - a.x1 < (below ? Math.min(page.tall, below.y0 - a.y1) : page.tall * 1.5));
      if (beside || below) join(a, beside || below, '');
    }
    // "7:30 AM" and "9:00 AM" close below each other, the next pair farther away: where a class starts and ends.
    const lone = bits.filter((b) => !gone.has(b) && LONE.test(mendTimes(b.text))), seen = new Set();
    for (const first of lone) {
      if (seen.has(first)) continue;
      const column = lone.filter((b) => !seen.has(b) && b.cell === first.cell && overlap(b.x0, b.x1, first.x0, first.x1) > 0), pairs = [], away = (i) => (column[i] && column[i + 1] ? midY(column[i + 1]) - midY(column[i]) : Infinity);
      column.forEach((b) => seen.add(b));
      for (let i = 0; i < column.length - 1; i++) if (away(i) < page.tall * 2.8 && away(i) < Math.min(away(i - 1), away(i + 1)) * 0.72) { pairs.push([column[i], column[i + 1]]); i++; }
      if (pairs.length * 2 >= column.length * 0.6) for (const [a, b] of pairs) join(a, b, '- ');
    }
    // "MF", or maybe "MWF": a W is easily lost, and hardly any class meets on Mondays and Fridays only.
    for (const b of bits) { const more = /\bMF\b/.test(b.text) && (b.others || []).find((t) => t.replace(/\bMWF\b/, 'MF') === b.text && t !== b.text); if (more) Object.assign(b, { text: more, sure: Math.min(b.sure, 45), words: b.words.map((w) => ({ ...w, text: w.text.replace(/^MF$/, 'MWF') })) }); }
    const left = bits.filter((b) => !gone.has(b)), one = (s) => s.replace(/(^|[^\d:])(\d{1,3})!(?=\s|$)/g, '$1$21'); // "ABH 40!"
    for (const b of left) if (/\d!/.test(b.text)) Object.assign(b, { text: one(b.text), words: b.words.map((w) => ({ ...w, text: one(w.text) })) });
    // The I and the T of "IT 211" often touch, and then they look like a small m.
    for (const b of left) if (/^(?:[Iil1|][mrTt]|m|n|rn|rr|tt|mm|wm) \d{2,4}[A-Z]?\b/.test(b.text)) Object.assign(b, { text: b.text.replace(/^\S+/, 'IT'), words: b.words.map((w, i) => (i ? w : { ...w, text: 'IT' })) });
    numberRooms(left);
    // "M-TH" and "T-F" on one page are pairs of days. Alone, each would be a stretch.
    const pair = [/\b(M(?:on)?)\s?[-–]\s?(Th(?:u|urs?)?)\b/i, /\b(T(?:ue|ues)?)\s?[-–]\s?(F(?:ri)?)\b/i];
    if (pair.every((re) => left.some((b) => re.test(b.text)))) {
      const mend = (s) => pair.reduce((t, re) => t.replace(re, '$1/$2'), s);
      for (const b of left) Object.assign(b, { text: mend(b.text), others: b.others.map(mend), words: b.words.map((w) => ({ ...w, text: mend(w.text) })) });
    }
    daysOfDates(left, page.tall);
    return withCells({ ...page, bits: left });
  }

  /** A calendar with "Mon" above a 7 and "Wed" above a 9: the 8 between them is a Tuesday, also when its name could not be read. */
  function daysOfDates(bits, tall) {
    const near = (a, b) => overlap(a.x0, a.x1, b.x0, b.x1) > 0 && midY(a) < midY(b) && b.y0 - a.y1 < tall * 1.2;
    const dates = bits.filter((b) => /^\d{1,2}$/.test(b.text) && Number(b.text) > 0 && Number(b.text) < 32).map((bit) => { const name = bits.filter((o) => o !== bit && near(o, bit)).sort((a, b) => b.y1 - a.y1)[0]; return { bit, name, day: name && (dayOf(name) || {}).day }; });
    const known = dates.filter((d) => d.day !== undefined), shift = (d) => (Number(d.bit.text) - d.day + 35) % 7;
    if (known.length < 2 || known.some((d) => shift(d) !== shift(known[0]))) return;
    for (const { bit, name, day } of dates) {
      if (day !== undefined || !known.some((k) => Math.abs(midX(k.bit) - midX(bit)) < tall || Math.abs(midY(k.bit) - midY(bit)) < tall * 0.6)) continue;
      const text = Isk.DAYS[(Number(bit.text) - shift(known[0]) + 35) % 7], unread = name && !/\s|\d{2}/.test(name.text) && name.text.length < 10 && name;
      const own = unread || { ...bit, y0: bit.y0 - tall * 1.3, y1: bit.y0 - tall * 0.2 };
      Object.assign(own, { text, others: [], words: [{ text, x0: own.x0, x1: own.x1 }] });
      if (!unread) bits.push(own);
    }
    bits.sort((a, b) => a.y0 - b.y0);
  }

  function withCells(page) {
    const cells = new Map(page.cells.map((c) => [c.id, { ...c, bits: [] }]));
    for (const b of page.bits) if (cells.has(b.cell)) cells.get(b.cell).bits.push(b);
    const all = [...cells.values()];
    for (const c of all) {
      const area = wide(c) * high(c), inside = all.some((o) => o !== c && o.bits.length && wide(o) * high(o) < area && midX(o) > c.x0 && midX(o) < c.x1 && midY(o) > c.y0 && midY(o) < c.y1);
      c.closed = !inside && area < page.w * page.h * 0.35 && c.size > area * 0.4 && c.size < area * 1.3;
    }
    return { ...page, cells: all, box: (b) => { const c = cells.get(b.cell); return c && c.closed ? c : null; } };
  }

  /** The same page with left-right and up-down swapped, for grids with the days down the side. */
  const turn = (page) => {
    const flip = (b) => ({ ...b, x0: b.y0, x1: b.y1, y0: b.x0, y1: b.x1, real: b.real || b });
    return withCells({ ...page, w: page.h, h: page.w, bits: page.bits.map(flip), cells: page.cells.map(flip) });
  };
  const upright = (bits) => bits.map((b) => b.real || b);

  /* ------------------------------------------------------------------ */
  /* Layout 1: a weekly grid                                             */
  /* ------------------------------------------------------------------ */

  /** Rows of day names, each with the columns under it. */
  function dayRows(page, sideways) {
    const names = page.bits.map((bit) => ({ bit, ...dayOf(bit) })).filter((n) => n.day !== undefined), rows = [], used = new Set();
    for (const n of names) {
      if (used.has(n.bit)) continue;
      const level = names.filter((o) => !used.has(o.bit) && Math.abs(midY(o.bit) - midY(n.bit)) < Math.max(page.tall, high(n.bit)) * 1.1);
      // A lone "T" beside "Tuesday" is no day of its own.
      const row = level.filter((o) => !o.short || !level.some((p) => !p.short && p.day === o.day)).sort((a, b) => midX(a.bit) - midX(b.bit));
      // The longest run in week order, starting on Monday or on Sunday.
      let best = [];
      for (const order of [inWeek, (d) => d]) {
        const runs = row.map((o) => [o]);
        row.forEach((o, i) => { for (let j = 0; j < i; j++) if (order(row[j].day) < order(o.day) && runs[j].length >= runs[i].length) runs[i] = [...runs[j], o]; });
        for (const r of runs) if (r.length > best.length) best = r;
      }
      if (best.length < 3 || (best.every((o) => o.short) && best.length < 4)) continue;
      best.forEach((o) => used.add(o.bit));
      rows.push(best);
    }
    if (!rows.length && !sideways) { const groups = groupRow(page); if (groups) return [groups]; }
    return rows.sort((a, b) => midY(a[0].bit) - midY(b[0].bit)).map((row) => columns(page, row, sideways));
  }

  /** "TIME | MWF | TTH | SAT": columns that stand for several days. */
  function groupRow(page) {
    for (const line of linesOf(page.bits)) {
      const heads = line.map((bit) => ({ bit, days: daysOf(bit) })), named = heads.filter((h) => h.days), all = named.flatMap((h) => h.days);
      const time = heads.some((h) => !h.days && headingOf(h.bit.text) === 'time' && midX(h.bit) < midX((named[0] || h).bit));
      if (!named.length || named.length + (time ? 1 : 0) < 2 || new Set(all).size < all.length || (named.length > 1 && all.length === named.length)) continue;
      if (heads.some((h) => !h.days && headingOf(h.bit.text) !== 'time')) continue;
      const mids = named.map((h) => midX(h.bit)), first = heads.find((h) => !h.days), step = median(mids.slice(1).map((x, i) => x - mids[i])) || Math.min(page.w - mids[0], first ? mids[0] - midX(first.bit) : page.w) * 1.6;
      const cols = named.map(({ bit, days }, i) => {
        const box = page.box(bit), own = box && box.bits.length <= 2 && !named.some((o) => o.bit !== bit && page.box(o.bit) === box) ? box : null;
        return { days, bit, mid: mids[i], x0: own ? own.x0 : i ? (mids[i - 1] + mids[i]) / 2 : mids[i] - step / 2, x1: own ? own.x1 : i < named.length - 1 ? (mids[i] + mids[i + 1]) / 2 : mids[i] + step / 2 };
      });
      return { cols, step, y0: Math.min(...line.map((b) => b.y0)), y1: Math.max(...line.map((b) => b.y1)), bits: new Set(line) };
    }
    return null;
  }

  /** Where each day's column starts and ends. A name that could not be read is filled in from its neighbours. */
  function columns(page, row, sideways) {
    const order = row.every((o, i) => !i || inWeek(row[i - 1].day) < inWeek(o.day)) ? inWeek : (d) => d;
    const byOrder = order === inWeek ? Isk.WEEK : [0, 1, 2, 3, 4, 5, 6];
    const named = row.map((o) => ({ day: o.day, mid: midX(o.bit), box: page.box(o.bit), bit: o.bit })), cols = [];
    const step = median(named.slice(1).map((c, i) => (c.mid - named[i].mid) / Math.max(1, order(c.day) - order(named[i].day)))) || page.w / 6;
    named.forEach((c, i) => {
      if (i) {
        const prev = named[i - 1], gap = order(c.day) - order(prev.day);
        if (gap > 1 && Math.abs((c.mid - prev.mid) / step - gap) < 0.35 * gap) for (let k = 1; k < gap; k++) cols.push({ day: byOrder[order(prev.day) + k], mid: prev.mid + (c.mid - prev.mid) * k / gap });
      }
      cols.push(c);
    });
    // Unread names beside the row: more days before or after.
    const y = median(row.map((o) => midY(o.bit)));
    const beside = (x) => page.bits.find((b) => Math.abs(midY(b) - y) < page.tall && Math.abs(midX(b) - x) < step * 0.3 && !takeTimes(b.text).times.length && !/time|oras|room|subject|teacher/i.test(b.text));
    for (let last; (last = cols[cols.length - 1]) && order(last.day) < 6 && beside(last.mid + step);) cols.push({ day: byOrder[order(last.day) + 1], mid: midX(beside(last.mid + step)) });
    for (let first; (first = cols[0]) && order(first.day) > 0 && beside(first.mid - step);) cols.unshift({ day: byOrder[order(first.day) - 1], mid: midX(beside(first.mid - step)) });
    cols.forEach((c, i) => {
      const own = c.box && c.box.bits.length <= 2 && wide(c.box) < step * 1.4 ? c.box : null;
      c.x0 = own ? own.x0 : i ? (cols[i - 1].mid + c.mid) / 2 : c.mid - step / 2;
      c.x1 = own ? own.x1 : i < cols.length - 1 ? (cols[i + 1].mid + c.mid) / 2 : c.mid + step / 2;
    });
    const y1 = Math.max(...row.map((o) => o.bit.y1));
    if (sideways && cols.every((c) => c.bit)) fromTops(page, cols, y1);
    // Names at the left edge of their columns, not in the middle: the blocks below start where they do.
    const edges = sideways ? [] : page.cells.filter((c) => c.closed && c.bits.length && c.y0 > y1 && wide(c) > step * 0.6 && wide(c) < step * 1.1), half = median(row.map((o) => midX(o.bit) - o.bit.x0)), from = (c) => (c.bit ? c.bit.x0 : c.mid - half);
    if (!cols.some((c) => c.box) && cols.filter((c) => edges.some((b) => Math.abs(b.x0 - from(c)) < page.tall * 1.3)).length >= cols.length * 0.6) cols.forEach((c, i) => { c.x0 = from(c) - page.tall * 0.9; c.x1 = i < cols.length - 1 ? from(cols[i + 1]) - page.tall * 0.9 : c.x0 + step; });
    return { cols, step, y0: Math.min(...row.map((o) => o.bit.y0)), y1, bits: new Set(row.map((o) => o.bit)) };
  }

  /** An agenda: the day stands beside its first class, and the others of that day follow below. (The page is turned, so "below" is x.) */
  function fromTops(page, cols, side) {
    const boxes = page.cells.filter((c) => c.closed && c.bits.length && c.y0 > side), things = [...boxes, ...page.bits.filter((b) => midY(b) > side && !page.box(b) && b.sure >= 20)];
    const beside = (c) => things.filter((t) => Math.abs(t.x0 - c.bit.x0) < page.tall * 1.4), start = (c) => Math.min(c.bit.x0 - page.tall * 0.7, ...beside(c).map((t) => t.x0 - page.tall * 0.2)), cut = (x) => things.some((t) => t.x0 < x - page.tall * 0.4 && t.x1 > x + page.tall * 0.4);
    const level = cols.filter((c) => beside(c).length).length;
    if (cols.some((c) => page.box(c.bit)) || things.length <= cols.length || level < cols.length * 0.75 || cols.some((c) => cut(start(c)))) return;
    cols.forEach((c, i) => { c.x0 = start(c); c.x1 = i < cols.length - 1 ? start(cols[i + 1]) : page.w; });
  }

  /** Bits that belong together: in one closed cell, or right under each other (and in the same column, when `column` tells which). */
  function clusters(page, bits, near, column = () => 0, aside = 0) {
    const groups = new Map(), free = [];
    for (const b of [...bits].sort((a, c) => a.y0 - c.y0)) {
      const box = page.box(b);
      if (box) { if (!groups.has(box)) groups.set(box, { box, bits: [] }); groups.get(box).bits.push(b); continue; }
      const home = free.find((g) => { const f = frame(g.bits); return g.column === column(b) && b.y0 - f.y1 < page.tall * near && (overlap(f.x0, f.x1, b.x0, b.x1) > -page.tall * 0.8 || (aside && g.bits.some((o) => Math.abs(midY(o) - midY(b)) < page.tall * 0.4 && b.x0 > o.x1 && b.x0 - o.x1 < page.tall * aside))); });
      if (home) home.bits.push(b); else free.push({ box: null, bits: [b], column: column(b) });
    }
    return [...groups.values(), ...free];
  }

  /** One box with several times below each other: the lines between those rows were not seen. Two single times can also be
   *  the start and the end of one row, unless the box is as high as two of the others. */
  function apart(group, _, all) {
    const inside = (g, test) => (g.box ? g.bits.filter((b) => test(b.text)).sort((a, b) => a.y0 - b.y0) : []), single = (t) => LONE.test(mendTimes(t, true));
    let own = inside(group, (t) => takeTimes(t, true).times.length > 0);
    if (!own.length && (own = inside(group, single)).length > 1) {
      const others = all.filter((g) => inside(g, single).length === 1).map((g) => high(g.box));
      if (others.length < 3 || high(group.box) < median(others) * 1.6) return [group];
    }
    if (own.length < 2 || own.some((b, i) => i && b.y0 < own[i - 1].y1)) return [group];
    return own.map((b, i) => ({ bits: [b], box: { ...group.box, y0: i ? (own[i - 1].y1 + b.y0) / 2 : group.box.y0, y1: i < own.length - 1 ? (b.y1 + own[i + 1].y0) / 2 : group.box.y1 } }));
  }

  // Digits that look alike in small print.
  const MIXED = { 0: '68', 1: '4732', 2: '71', 3: '18', 4: '1', 5: '69', 6: '058', 7: '12', 8: '036', 9: '54' };

  /** Every way one label of the time column could be meant, each with what speaks against it. */
  function meanings(raw, against, usual) {
    const free = !raw[2] && !raw[5], out = [];
    const hours = (h) => [[h, 0], ...[...h].flatMap((d, i) => [...MIXED[d]].map((o) => [h.slice(0, i) + o + h.slice(i + 1), 1]))].filter(([x]) => Number(x) > 0 && Number(x) < 24);
    const points = (h, m, ap) => hours(h).flatMap(([x, change]) => {
      const n = Number(x), rest = Number(m || 0);
      if (n > 12) return [{ t: n * 60 + rest, cost: change + (ap ? 0.3 : 0), change }];
      // "12:00 AM" is mostly meant as noon, and "01:30" can be written for half past one in the afternoon.
      return [false, true].map((pm) => { const flip = ap && /p/i.test(ap) !== pm; return { t: (n % 12) * 60 + rest + (pm ? 720 : 0), cost: change + (flip ? (n === 12 ? 0.2 : 1.4) : !ap && pm && /^0/.test(h) ? 0.6 : 0), change: change || (flip && n !== 12) }; });
    });
    // School days start at six or seven, and few classes are in the evening.
    const odd = (t) => (t < 300 ? 3 : t < 360 ? 1 : t < 420 && free ? 0.5 : t >= 1260 ? (free ? 1.5 : 0.5) : t >= 1140 && free ? 0.5 : 0);
    const starts = points(raw[0], raw[1], raw[2]);
    if (raw.length < 4) return starts.map((s) => ({ start: s.t, end: null, cost: against + s.cost + odd(s.t), change: Boolean(s.change), odd }));
    const ends = points(raw[3], raw[4], raw[5]);
    for (const s of starts) for (const e of ends) {
      const long = e.t - s.t;
      if ((s.change && e.change) || long < 10 || long > 660) continue;
      out.push({ start: s.t, end: e.t, cost: against + s.cost + e.cost + odd(s.t) + (long > 300 ? 1.5 : long > 180 ? 0.6 : 0) + (long > usual * 2.2 ? 0.4 : 0), change: Boolean(s.change || e.change), odd });
    }
    const least = Math.min(...out.map((c) => c.cost));
    return out.filter((c) => c.cost < least + 3.5);
  }

  /** Reads all labels of a time column together: each hour follows the one before, so a misread one stands out.
   *  Gives the labels that fit, with their times. */
  function inOrder(labels, ranges, blurry) {
    const at = (h, m) => (Number(h) % 12) * 60 + Number(m || 0), after = (a, b) => (b - a + 720) % 720 || 720, SKIP = 2.2;
    const usual = median(ranges ? labels.map(({ raw }) => after(at(raw[0], raw[1]), at(raw[3], raw[4]))) : labels.slice(1).map(({ raw }, i) => after(at(labels[i].raw[0], labels[i].raw[1]), at(raw[0], raw[1])))) || 60;
    const own = labels.map((l) => [l.raw, ...l.more].flatMap((raw, i) => meanings(raw, i ? 0.5 : 0, usual))), best = [], fits = (a, b) => b - a >= 20 && b - a <= 180;
    // "8:00-8:50" and then "8:00-9:40": in a blurry picture, one half of a label can be misread and the label beside it knows better.
    const ways = own.map((list, i) => (!ranges || !blurry ? list : [...list, ...list.flatMap((c) => [...(own[i - 1] || []).filter((p) => p.end !== c.start && fits(p.end, c.end)).map((p) => ({ ...c, start: p.end })), ...(own[i + 1] || []).filter((n) => n.start !== c.end && fits(c.start, n.start)).map((n) => ({ ...c, end: n.start }))].map((w) => ({ ...w, cost: c.cost + 1, change: true, lost: true })))]));
    const step = (a, b) => {
      const on = b.start - (ranges ? a.end : a.start);
      if (b.start <= a.start) return 5;
      if (on === (ranges ? 0 : usual)) return 0;
      return on < 0 ? 1.2 : on <= 120 ? 0.3 : on <= 300 ? 0.6 : 1.2;
    };
    ways.forEach((list, i) => best.push(list.map((c) => {
      let cost = i * SKIP, from = null;
      for (let j = i - 1; j >= Math.max(0, i - 3); j--) ways[j].forEach((p, k) => { const v = best[j][k].cost + (i - j - 1) * SKIP + step(p, c); if (v < cost) { cost = v; from = [j, k]; } });
      return { cost: cost + c.cost, from };
    })));
    let last = null, least = Infinity;
    best.forEach((list, i) => list.forEach((b, k) => { const v = b.cost + (labels.length - 1 - i) * SKIP; if (v < least) { least = v; last = [i, k]; } }));
    const path = [];
    for (; last; last = best[last[0]][last[1]].from) path.unshift({ l: labels[last[0]], way: ways[last[0]][last[1]] });
    // Without AM or PM, could the whole column just as well be the other half of the day?
    const other = path.every(({ l, way }) => !l.raw[2] && !l.raw[5] && Number(l.raw[0]) < 13) && path.reduce((sum, { way }) => { const t = way.start >= 720 ? way.start - 720 : way.start + 720; return sum + way.odd(t) - way.odd(way.start); }, 0) < 0.9;
    return path.map(({ l, way }) => ({ ...l, start: way.start, end: way.end, lost: way.lost, guess: way.change || (other && /^0?[56]$/.test(l.raw[0])) }));
  }

  /** The same for a blurry picture, where many labels are misread. Most timetables go down in equal steps, so the
   *  readable labels tell what the others are. Null if they do not agree, or if clear labels say something else. */
  function inSteps(labels, ranges) {
    const gaps = labels.slice(1).map((l, i) => midY(l) - midY(labels[i])), away = median(gaps);
    const even = gaps.every((g) => Math.abs(g / away - Math.round(g / away)) < 0.2 && g > away * 0.8);
    if (labels.length < 4 || (!even && (!ranges || gaps.some((g) => g > away * 2.2)))) return null;
    const row = [0];
    gaps.forEach((g) => row.push(row[row.length - 1] + (even ? Math.round(g / away) : 1)));
    // How well one written time fits `t`: 1 is just that, 0.7 has the wrong half of the day.
    const like = (h, m, ap, t) => ((Number(h) % 12) * 60 + Number(m || 0) !== t % 720 ? 0 : ap && /p/i.test(ap) !== t >= 720 ? 0.7 : 1);
    const says = (l, t, long) => Math.max(...[l.raw, ...l.more].map((raw) => (ranges ? (like(raw[0], raw[1], raw[2], t) + like(raw[3], raw[4], raw[5], t + long)) / 2 : like(raw[0], raw[1], raw[2], t))));
    const ways = [];
    for (const long of [30, 60, 90]) for (let first = 360; first <= 780; first += 30) {
      const fits = labels.map((l, i) => says(l, first + row[i] * long, long));
      ways.push({ first, long, fits, sum: fits.reduce((a, b) => a + b, 0) });
    }
    const [best, next] = ways.sort((a, b) => b.sum - a.sum), against = labels.filter((l, i) => l.sure >= 55 && !best.fits[i]).length;
    if (best.sum < Math.max(3, labels.length / 3) || best.sum - next.sum < 1 || against > labels.length * 0.1) return null;
    const shaky = best.sum < labels.length * 0.6;
    return labels.map((l, i) => { const start = best.first + row[i] * best.long; return { ...l, start, end: ranges ? start + best.long : null, guess: best.fits[i] < 0.7, shaky }; });
  }

  /** The times written along the side, in order, each with the stretch of the page it stands for. */
  function timeAxis(page, bits, inside) {
    let labels = clusters(page, bits, 0.55).flatMap(apart).map((g) => {
      const rawOf = (text) => {
        const { times } = takeTimes(text, true), one = !times.length && mendTimes(text, true).match(SINGLE);
        const pair = !times.length && mendTimes(text, true).match(new RegExp(RANGE.source, 'i')); // "2 - 2 pm" cannot be, but it is a range
        return times.length ? times[0].raw : pair ? pair.slice(2, 8) : one ? [one[2], one[3], one[4] || one[5]] : null;
      };
      const [raw, ...more] = [textOf(upright(g.bits)).join(' '), ...(g.bits.length === 1 ? g.bits[0].others || [] : [])].map(rawOf).filter(Boolean);
      return raw && { box: g.box, sure: Math.min(...g.bits.map((b) => b.sure)), raw, more: more.filter((m) => (m.length > 3) === (raw.length > 3)), ...frame(g.bits), range: raw.length > 3 };
    }).filter(Boolean).sort((a, b) => midY(a) - midY(b));
    if (!labels.length) return null;
    // One column of times: the one with the most labels.
    labels = labels.map((a) => labels.filter((b) => overlap(a.x0, a.x1, b.x0, b.x1) > 0)).sort((a, b) => b.length - a.length)[0];
    const ranges = labels.filter((l) => l.range).length * 2 > labels.length, column = labels;
    labels = labels.filter((l) => l.range === ranges);
    labels = (isBlurry(page) && inSteps(labels, ranges)) || inOrder(labels, ranges, isBlurry(page));
    if (!labels.length || (labels.length < 2 && !ranges)) return null;

    // A label that makes no sense beside the others still has a row, so it keeps its place between them.
    const seen = ranges ? column : labels, gaps = seen.slice(1).map((l, i) => midY(l) - midY(seen[i])).sort((a, b) => a - b), beside = (l, way) => seen[seen.findIndex((o) => o.y0 === l.y0) + way];
    const step = median(labels.slice(1).map((l, i) => l.start - labels[i].start)) || 60, away = (ranges ? gaps[(gaps.length - 1) >> 1] : median(gaps)) || page.tall * 3, long = ranges ? median(labels.map((l) => l.end - l.start)) : step;
    const boxed = labels.filter((l) => l.box).length * 2 > labels.length, rows = [];
    // Rows meet halfway between their labels. Is there room for one more, and time as well, then each keeps its own height.
    const half = (i, way) => {
      const l = labels[i], o = beside(l, way), next = labels[i + way], off = o ? Math.abs(midY(o) - midY(l)) : away;
      const room = ranges && next && o && next.y0 === o.y0 && (way > 0 ? next.start - l.end : l.start - next.end) >= 5;
      return (off <= away * 1.6 ? off : room ? away : away * 1.6) / 2;
    };
    const topOf = (i) => (boxed && labels[i].box ? labels[i].box.y0 : midY(labels[i]) - half(i, -1));
    labels.forEach((l, i) => {
      const next = labels[i + 1], row = { ...l, top: topOf(i), bottom: boxed && l.box ? l.box.y1 : midY(l) + half(i, 1) };
      if (boxed && !ranges && l.box) { const size = median(labels.slice(1).map((o, k) => (o.box && labels[k].box ? o.box.y0 - labels[k].box.y0 : 0)).filter(Boolean)); if (next && next.box && next.box.y0 - row.top < size * 1.5) row.bottom = next.box.y0; else if (size) row.bottom = Math.max(row.bottom, row.top + size); }
      if (!ranges) row.end = next && next.start - l.start <= step * 1.5 ? next.start : l.start + step;
      else if (next && next.start > l.start && row.end > next.start) row.end = next.start;
      rows.push(row);
      // A label that could not be read leaves a hole: fill it from both sides. Only when the others are as long is that sure.
      if (next && next.start - row.end >= 5) {
        const top = row.bottom, bottom = topOf(i + 1), size = row.bottom - row.top;
        const many = Math.max(1, Math.round((bottom - top) / size)), free = next.start - row.end, fits = !ranges || Math.abs(free - many * long) < 5;
        if (bottom - top > size * 0.5) {
          if (fits || free < many * long) rows.push({ y0: top, y1: bottom, top, bottom, start: row.end, end: next.start, lost: !fits });
          else for (let k = 0; k < many; k++) { const [y0, y1] = [k, k + 1].map((v) => top + (bottom - top) * v / many); rows.push({ y0, y1, top: y0, bottom: y1, start: row.end + k * long, end: row.end + (k + 1) * long, lost: true }); }
        }
      }
    });
    // Do the times name whole rows, or lines of a calendar drawn to scale? Rows end halfway between two labels.
    const edges = inside.filter((c) => high(c) > away * 0.4).flatMap((c) => [c.y0, c.y1]).map((y) => {
      const i = labels.findIndex((l) => midY(l) > y);
      return i > 0 ? (y - midY(labels[i - 1])) / (midY(labels[i]) - midY(labels[i - 1])) : null;
    }).filter((v) => v !== null);
    const low = inside.filter((c) => c.bits.length && high(c) < away * 0.85), centred = low.filter((c) => labels.some((l) => Math.abs(midY(l) - midY(c)) < away * 0.15)).length > low.length * 0.6;
    const scale = !ranges && !boxed && !centred && labels.length > 2 && edges.length > 0 && edges.filter((v) => Math.abs(v - 0.5) < 0.2).length < edges.length * 0.75;
    // Hours that are read with doubt support each other, but all of them can be wrong in the same way: "7:30, 8:30" as "7:00, 8:00".
    return { labels, rows, step, scale, ranges, clear: !labels.some((l) => l.shaky) && labels.some((l) => l.sure >= 55) };
  }

  /** The likeliest time close to `t`: classes mostly start and end on the hour or half hour. */
  function snap(t) {
    let best = 0, least = Infinity;
    for (let c = Math.round(t / 5) * 5 - 15; c <= t + 17; c += 5) {
      const off = Math.abs(t - c) + (c % 30 === 0 ? 0 : c % 15 === 0 ? 3 : c % 10 === 0 ? 5 : 7);
      if (off < least) { least = off; best = c; }
    }
    return best;
  }

  /** Tells start and end from where a block stands beside the times. */
  function clockOf(page, { labels, rows, step, scale, ranges, clear }, blocks) {
    if (scale) {
      const at = (y) => {
        let i = labels.findIndex((l) => midY(l) > y);
        i = i < 0 ? labels.length - 1 : Math.max(1, i);
        const a = labels[i - 1], b = labels[i];
        return a.start + (y - midY(a)) * (b.start - a.start) / (midY(b) - midY(a));
      };
      // A label may stand a little above or below its line, and a block may be drawn a little inside its hours:
      // slide and stretch until the blocks fit the half hours.
      const boxed = blocks.filter((b) => b.box), edges = boxed.map((b) => [at(b.box.y0), at(b.box.y1)]), miss = (t) => Math.min(10, Math.abs(t - Math.round(t / 30) * 30));
      let slide = 0, lead = 0, tail = 0, least = Infinity;
      for (let d = -25; d <= 25; d++) for (let gap = 0; gap <= 12; gap++) {
        const off = edges.reduce((sum, [a, b]) => sum + miss(a + d - gap) + miss(b + d + gap), 0) + edges.length * 2 * (Math.abs(d) * 0.01 + gap * 0.05 + Math.min(Math.abs(d), gap) * 2.5);
        if (off < least - 1e-6) { least = off; slide = d; lead = d - gap; tail = d + gap; }
      }
      // The times written in the blocks tell it best.
      const told = boxed.flatMap((b, i) => { const { times } = takeTimes(textOf(upright(b.bits)).join('\n')); return times.length === 1 ? [[times[0].start - edges[i][0], times[0].end - edges[i][1]]] : []; });
      if (told.length > 1) {
        const [a, b] = [0, 1].map((side) => median(told.map((t) => t[side])));
        if (Math.max(Math.abs(a), Math.abs(b)) <= 35 && told.filter((t) => Math.abs(t[0] - a) <= 12 && Math.abs(t[1] - b) <= 12).length > told.length * 0.6) { lead = a; tail = b; slide = (a + b) / 2; }
      }
      return (area, box) => {
        if (box) return { start: snap(at(area.y0) + lead), end: snap(at(area.y1) + tail), sure: clear };
        const from = [...labels].reverse().find((l) => l.start <= at(midY(area)) + slide) || labels[0];
        return { start: from.start, end: from.start + step, sure: false };
      };
    }
    const inside = blocks.filter((b) => b.box).flatMap(({ box }) => [['top', box.y0, 1], ['bottom', box.y1, -1]].map(([side, y, way]) => {
      const near = rows.reduce((a, b) => (Math.abs(b[side] - y) < Math.abs(a[side] - y) ? b : a));
      return (y - near[side]) * way / (near.bottom - near.top);
    })).filter((gap) => Math.abs(gap) < 0.35), usual = inside.length ? median(inside) : 0;
    const gap = usual > 0.03 && inside.filter((g) => Math.abs(g - usual) < 0.07).length > inside.length * 0.7 ? usual : 0;
    const edge = (line, end) => {
      const own = rows.find((r) => line >= r.top && line <= r.bottom) || rows[0], y = line + (end ? 1 : -1) * gap * (own.bottom - own.top);
      const side = end ? 'bottom' : 'top', near = rows.reduce((a, b) => (Math.abs(b[side] - y) < Math.abs(a[side] - y) ? b : a));
      const row = rows.find((r) => y >= r.top && y <= r.bottom) || near, size = row.bottom - row.top;
      if (Math.abs(near[side] - y) <= size * (ranges ? 0.3 : 0.1)) return end ? near.end : near.start;
      return snap(row.start + (y - row.top) / size * (row.end - row.start));
    };
    const lost = (area) => rows.some((r) => r.lost && overlap(r.top, r.bottom, area.y0, area.y1) > Math.min(r.bottom - r.top, high(area)) * 0.4);
    return (area, box) => {
      if (area.y1 < rows[0].top - page.tall || area.y0 > rows[rows.length - 1].bottom + page.tall) return null;
      if (box) return { start: edge(area.y0, false), end: edge(area.y1, true), sure: clear && !lost(area) && midY(area) < rows[rows.length - 1].bottom && midY(area) > rows[0].top };
      const own = rows.filter((r) => (r.top + r.bottom) / 2 > area.y0 && (r.top + r.bottom) / 2 < area.y1);
      if (!own.length) own.push(rows.find((r) => midY(area) >= r.top && midY(area) <= r.bottom) || nearest(rows, midY(area)));
      return { start: own[0].start, end: own[own.length - 1].end, sure: clear && !lost(area) && labels.some((l) => l.range) };
    };
  }

  /** A tall box with a subject in the middle of every row it covers is a stack of boxes whose lines were not seen.
   *  When it was cut out of a wider one, a single text in the middle of one row has only that row. */
  function stacked(page, block, axis) {
    if (!block.box || (block.bits.length < 2 && !block.cut)) return [block];
    const parts = [];
    for (const b of [...block.bits].sort((a, c) => a.y0 - c.y0)) {
      const open = parts[parts.length - 1];
      if (open && b.y0 - open.y1 < page.tall * 1.2) { open.bits.push(b); open.y1 = Math.max(open.y1, b.y1); } else parts.push({ bits: [b], y0: b.y0, y1: b.y1 });
    }
    const own = parts.map((p) => axis.rows.find((r) => Math.abs(midY(p) - (r.top + r.bottom) / 2) < (r.bottom - r.top) * 0.25));
    const named = (p) => { const text = tidy(textOf(upright(p.bits))[0] || ''); return /[A-Za-z]{2}/.test(text) && !takeTimes(text).times.length && !ROOM_FIRST.test(text) && !PLACE.test(text) && !isPerson(text); };
    if (block.cut && parts.length === 1 && own[0] && Math.abs(midY(parts[0]) - midY(block.box)) > (own[0].bottom - own[0].top) * 0.3) return [{ box: { ...block.box, y0: own[0].top, y1: own[0].bottom }, bits: block.bits }];
    const covered = axis.rows.filter((r) => { const y = (r.top + r.bottom) / 2; return y > block.box.y0 && y < block.box.y1; }).length;
    if (parts.length < 2 || parts.length < covered * 0.7 || !own.every(Boolean) || new Set(own).size < parts.length || !parts.every(named)) return [block];
    return parts.map((p, i) => ({ box: { ...block.box, y0: own[i].top, y1: own[i].bottom }, bits: p.bits }));
  }

  /** The lines of a block. Some timetables put the room in a corner above the name, in small print: the name comes first. */
  function linesIn(bits) {
    const lines = linesOf(bits), texts = lines.map((l) => l.map((b) => b.text).join(' '));
    const size = lines.map((l) => median(l.map((b) => high(b) / ((/[A-Z0-9bdfhklt]/.test(b.text) ? 0.72 : 0.52) + (/[gjpqy]/.test(b.text) ? 0.21 : 0)))));
    const name = texts.map((t) => /[A-Za-z]{2}/.test(t) && !takeTimes(t).times.length && !/^\W*\d/.test(t)), top = Math.max(0, ...size.filter((_, i) => name[i])), big = lines.map((_, i) => name[i] && size[i] > top * 0.85), first = big.indexOf(true);
    if (first < 1 || !texts.slice(0, first).some((t) => /[A-Za-z]/.test(t)) || size.slice(0, first).some((s, i) => /[A-Za-z]/.test(texts[i]) && s * 1.3 > top)) return texts;
    return [...texts.filter((_, i) => big[i]), ...texts.filter((_, i) => !big[i])];
  }

  function fromGrid(page, sideways) {
    const rows = dayRows(page, sideways), found = [];
    found.missed = [];
    rows.forEach((row, n) => {
      const until = n < rows.length - 1 ? rows[n + 1].y0 : Infinity, { cols } = row, left = cols[0].x0, right = cols[cols.length - 1].x1;
      const under = page.bits.filter((b) => midY(b) > row.y1 && midY(b) < until && !row.bits.has(b));
      const within = (b) => midX(b) > left - row.step * 0.1 && midX(b) < right + row.step * 0.1, columnOf = (b) => cols.findIndex((c) => midX(b) < c.x1);
      let blocks = clusters(page, under.filter(within), 0.95, columnOf).flatMap((block) => {
        const owners = new Map();
        if (block.box && block.bits.length > 1 && cols.filter((c) => c.mid > block.box.x0 && c.mid < block.box.x1).length > 1) for (const b of block.bits) {
          const c = cols[columnOf(b)];
          if (!c || wide(b) > row.step) return [block];
          owners.set(c, [...(owners.get(c) || []), b]);
        }
        // Each has a name in the middle of its day. Room and teacher can stand in the corners.
        const largest = (bits) => bits.reduce((a, b) => (wide(b) * high(b) > wide(a) * high(a) ? b : a));
        return owners.size < 2 || [...owners].some(([c, bits]) => Math.abs(midX(largest(bits)) - c.mid) > row.step * 0.25) ? [block] : [...owners].map(([c, bits]) => ({ box: { ...block.box, x0: c.x0, x1: c.x1 }, bits, cut: true }));
      });
      // A card with an hour line running through it: the name is above the line, the time below it.
      const says = blocks.map((b) => (b.box ? textOf(upright(b.bits)).join('\n') : '')), timed = says.map((s) => takeTimes(s).times.length > 0), named = says.map((s) => takeTimes(s).rest.split('\n').some((l) => hasKnown(l) && !PLACE.test(l)));
      blocks.forEach((low, i) => {
        if (!low.box || !timed[i] || named[i]) return;
        const top = blocks.findIndex((o, k) => o.box && !timed[k] && named[k] && Math.abs(o.box.y1 - low.box.y0) < page.tall * 0.4 && overlap(o.box.x0, o.box.x1, low.box.x0, low.box.x1) > wide(low.box) * 0.6 && columnOf(o.bits[0]) === columnOf(low.bits[0]));
        if (top < 0) return;
        low.bits = [...blocks[top].bits, ...low.bits]; low.box = { ...low.box, y0: blocks[top].box.y0 }; named[top] = false; blocks[top].bits = [];
      });
      blocks = blocks.filter((b) => b.bits.length);
      // Days down the side need their classes beside them. Below a day name is a list, not a grid.
      if (sideways) {
        const named = cols.filter((c) => c.bit && blocks.some((b) => { const a = b.box || frame(b.bits); return midX(a) >= c.x0 && midX(a) < c.x1; }));
        const beside = named.filter((c) => blocks.some((b) => { const a = b.box || frame(b.bits); return overlap(a.x0, a.x1, c.bit.x0, c.bit.x1) > 0; }));
        if (beside.length < named.length * 0.6) return;
      }
      const cells = page.cells.filter((c) => c.closed && within(c) && c.y0 > row.y1 && c.y1 < until);
      const axis = timeAxis(page, under.filter((b) => midX(b) < left), cells) || timeAxis(page, under.filter((b) => midX(b) > right), cells);
      if (axis) blocks = blocks.flatMap((block) => stacked(page, block, axis));
      // No times along the side: each class has its own. Go down a whole column, however far apart its lines are.
      if (!axis && !sideways) {
        const loose = blocks.filter((b) => !b.box);
        blocks = [...blocks.filter((b) => b.box), ...cols.map((c, i) => ({ box: null, bits: loose.filter((b) => columnOf(b.bits[0]) === i).flatMap((b) => b.bits) })).filter((b) => b.bits.length)];
      }
      if (axis) {
        const loose = blocks.filter((b) => !b.box).map((b) => ({ b, area: frame(b.bits), col: columnOf(b.bits[0]), text: textOf(upright(b.bits)).join('\n') })), gone = new Set();
        for (const t of loose) {
          const { times, rest } = takeTimes(t.text);
          if (times.length !== 1 || /[A-Za-z]{2}/.test(rest)) continue;
          const gap = (o) => (o.area.y0 > t.area.y1 ? o.area.y0 - t.area.y1 : t.area.y0 - o.area.y1);
          const name = loose.filter((o) => o !== t && o.col === t.col && !gone.has(o.b) && /[A-Za-z]{3}/.test(o.text) && !takeTimes(o.text).times.length && gap(o) < page.tall * 3.5).sort((a, b) => gap(a) - gap(b))[0];
          if (name) { t.b.bits.push(...name.b.bits); gone.add(name.b); }
        }
        blocks = blocks.filter((b) => !gone.has(b));
      }
      const clock = axis && clockOf(page, axis, blocks), pairs = axis && axis.scale ? blocks.filter((b) => b.box).map((b) => [takeTimes(textOf(upright(b.bits)).join('\n')).times[0], clock(b.box, b.box)]).filter(([own]) => own) : [];
      const fits = (a, b) => Math.abs(a.start - b.start) <= 20 && Math.abs(a.end - b.end) <= 20, trust = pairs.filter(([a, b]) => fits(a, b)).length > Math.max(1, pairs.length * 0.6);
      // A cell of a blurry picture with a time, and something in it that could not be read: a class without a name.
      const nameless = (box, time) => {
        const on = cols.filter((c) => c.mid > box.x0 && c.mid < box.x1), dark = isBlurry(page) && (page.blind || []).some((b) => midX(b) > box.x0 && midX(b) < box.x1 && midY(b) > box.y0 && midY(b) < box.y1);
        if (dark && on.length && time && time.end > time.start) found.missed.push({ subject: '', days: on.flatMap((c) => c.days || [c.day]), start: time.start, end: time.end });
      };
      if (clock) for (const c of cells) if (!c.bits.length) nameless(c, clock(c, c));
      for (const block of blocks) {
        const before = found.length + found.missed.length;
        // "AFTERNOON" across the table, and a class of the row below it.
        const named = isBlurry(page) ? block.bits.filter((b) => !isBreak(b.text)) : block.bits;
        if (named.length < block.bits.length && hasKnown(named.map((b) => b.text).join(' '))) { block.bits = named; block.cut = true; }
        const area = block.box || frame(block.bits), lines = linesIn(upright(block.bits));
        let days = cols.filter((c) => c.mid > area.x0 && c.mid < area.x1);
        if (!days.length || (!block.box && days.length < 2)) days = cols.filter((c) => midX(area) >= c.x0 && midX(area) < c.x1);
        // Boxes of a blurry picture that ran together: the text is in the middle of one day, and not of them all.
        const mid = midX(frame(block.bits)), only = isBlurry(page) && block.box && days.length > 1 && Math.abs(mid - midX(block.box)) > row.step * 0.3 && days.find((c) => Math.abs(mid - c.mid) < row.step * 0.2);
        if (only) { days = [only]; block.cut = true; }
        if (!days.length || isBreak(lines.join(' '))) continue;
        const own = takeTimes(lines.join('\n')), read = Math.min(...block.bits.map((b) => b.sure)) >= 55 && !(block.cut && isBlurry(page)); // two boxes that ran together may differ in height
        const add = (text, time) => {
          let d = describe(text);
          // Subjects down the side, days across, and only the times inside.
          if (!d.subject && own.times.length && !sideways) d = { ...describe(linesOf(upright(page.bits.filter((b) => (midX(b) < left || midX(b) > right) && midY(b) > area.y0 - page.tall && midY(b) < area.y1 + page.tall))).flat().map((b) => b.text)), ...(d.room && { room: d.room }) };
          if (!block.box && !read && d.subject.length < 4 && !hasKnown(d.subject)) return; // a stain on a photo
          const roomOnly = (ROOM_FIRST.test(d.subject) && /\d/.test(d.subject)) || (d.subject && !d.room && !tidy(d.subject.replace(PLACE, ''))); // the name above it was not read
          if (roomOnly && isBlurry(page) && time && time.end > time.start) { found.missed.push({ subject: '', days: days.flatMap((c) => c.days || [c.day]), start: time.start, end: time.end, room: d.subject }); return; }
          if (time && time.end > time.start && d.subject && !dayOf({ text: d.subject })) found.push({ ...d, days: days.flatMap((c) => c.days || [c.day]), start: time.start, end: time.end, sure: read && !roomOnly && time.sure !== false && !time.guess });
        };
        const miss = (text) => { const d = describe(text); if (d.subject) found.missed.push({ subject: d.subject, days: days.flatMap((c) => c.days || [c.day]) }); };
        if (own.times.length > 1 || (own.times.length && lines.some(blurred))) byTime(lines).forEach((part) => (part.time ? add(part.lines, part.time) : miss(part.lines)));
        else {
          const placed = clock && clock(area, block.box), said = own.times[0];
          if (!said && !axis && !sideways && (lines.length > 1 || block.box)) miss(lines.map(unblurred).filter((l, i) => !i || hasKnown(l)));
          add(own.rest.split('\n').map((l, i) => (l !== lines[i] && /^\W*[A-Za-z]{1,3}\W*$/.test(l) && !hasKnown(l) ? '' : l)), said && !(trust && block.box && !fits(said, placed)) ? said : placed);
        }
        if (block.box && found.length + found.missed.length === before) nameless(block.box, own.times[0] || (clock && clock(area, block.box)));
      }
    });
    return found;
  }

  /** What is left of a time that could not be read: "9:?0-10:?0", "1:30-". */
  const blurred = (line) => /\d\s?[:;]\s?\S{0,2}\s?[-–—~]|[-–—~]\s?\d{1,2}\s?[:;]/.test(line) && !takeTimes(line).times.length;
  const unblurred = (line) => (blurred(line) ? line.split(/\s+/).filter((w) => !/\d\S*[:;]|[:;]\S*\d|^[^\w\u00b7]+$|^[ap]\.?m\.?$/i.test(w)).join(' ') : line);

  /** "9:00 AM General Mathematics": a start without an end, before a name. */
  const lonely = (line) => !takeTimes(line).times.length && /^\W*\d{1,2}[:.][0-5]\d(\s?[ap]\.?m\.?)?\s+[A-Za-z]{3}/i.test(line);

  /** Lines that hold several classes, each with its own time: cut them apart. A class whose time cannot be read comes without one. */
  function byTime(lines, alone = () => false) {
    const lost = (l) => blurred(l) || alone(l), has = lines.map((l) => takeTimes(l).times.length > 0 || /\d\s?[:.]\s?\d\d\s*-+\s*\d/.test(l) || lost(l)), parts = [];
    lines.forEach((line, i) => {
      const open = parts[parts.length - 1], full = open && open.some((l) => takeTimes(l).times.length || lost(l));
      if (!open || (has[0] ? has[i] : full && !PLACE.test(line) && !isPerson(tidy(line)) && !ROOM_CODE.test(tidy(line)))) parts.push([]);
      parts[parts.length - 1].push(line);
    });
    return parts.map((p) => { const { times, rest } = takeTimes(p.join('\n')); return times.length ? { time: times[0], lines: rest.split('\n'), whole: p } : { lines: p.map((l) => (alone(l) ? l.replace(SINGLE, '$1') : unblurred(l))), lost: p.some(lost) }; }).filter((p) => p.time || p.lost);
  }

  /* ------------------------------------------------------------------ */
  /* Layout 2: a table with a heading row                                */
  /* ------------------------------------------------------------------ */

  const HEADINGS = [
    ['schedule', /^(class |course |subject )?(sched(ule)?s?|meetings?)( ?(?:[/&-]|and) ?rooms?| patterns?| times?| info| details)?$|^meets$|^(day|days)( ?[/&,-] ?| and | )(time|times)( ?[/&,-] ?(room|rm))?$|^time( ?[/&,-] ?| and | )days?( ?[/&,-] ?room)?$/i],
    ['days', /^((lec|lab|lecture|laboratory)[ .-]*)?days?$|^araw$/i],
    ['start', /^(start|from|time in|(start|starting) time|time start)$/i],
    ['end', /^(end|to|time out|(end|ending) time|time end)$/i],
    ['time', /^((lec|lab|lecture|laboratory|class)[ .-]*)?time$|^oras$|^time slot$/i],
    ['code', /^(subject|subj|course|class|edp|cat|catalog|sched|schedule|offer|offering)?\.? ?(code|no|number)\.?$|^code$/i],
    ['title', /^(subjects?|courses?|description|descriptions|title|learning areas?|asignatura)$|^(subject|subj|course|descriptive|course descriptive)\.? ?(title|name|description|desc)\.?$/i],
    ['room', /^(rooms?|rm|venue|location|room no|room number|classroom|silid)\.?$/i],
    ['teacher', /^(instructors?|teachers?|professors?|prof|faculty|faculty name|adviser|lecturer|guro)\.?( ?name)?$/i],
    ['other', /^(units?|lec|lab|lecture|laboratory|section|sect|sec|sect code|section code|status|type|credits?|hours|hrs|no|#|size|slots?|enrolled|minutes|mins|remarks|grade|final|blk|block|year)\.?$/i],
  ];
  const NEARLY = [['schedule', 'schedule'], ['title', 'description'], ['title', 'descriptive title'], ['code', 'subject code'], ['code', 'course code'], ['teacher', 'instructor'], ['teacher', 'professor'], ['teacher', 'faculty name'], ['title', 'subject'], ['title', 'course title'], ['schedule', 'schedule / room'], ['other', 'section'], ['other', 'units']];
  const headingOf = remember((text) => {
    const s = tidy(text).replace(/\(s\)$/i, 's').replace(/\bN ?[0O]\b\.?/i, 'no');
    if (!s || s.length > 28) return null;
    const hit = HEADINGS.find(([, re]) => re.test(s));
    if (hit || s.length < 5) return hit ? hit[0] : null;
    const near = NEARLY.map(([kind, word]) => [distance(s, word), kind]).sort((a, b) => a[0] - b[0])[0];
    return near[0] <= Math.max(1, s.length * 0.2) ? near[1] : null;
  });

  /** What a column holds when its heading is no help: go by what stands under it. */
  function kindBelow(bits) {
    const share = (test) => bits.filter((b) => test(b.text)).length / (bits.length || 1), timed = (t) => takeTimes(t, true).times.length > 0;
    if (share(timed) >= 0.5) return share((t) => readSchedule(t, true).some((p) => p.days)) >= 0.4 ? 'schedule' : 'time';
    if (share((t) => Boolean(daysOf({ text: t }))) >= 0.6) return 'days';
    if (bits.length > 2 && share((t) => CODE.test(tidy(t)) && !PLACE.test(t)) >= 0.7) return 'code';
    if (share((t) => isPerson(tidy(t))) >= 0.6) return 'teacher';
    if (share((t) => PLACE.test(t) || (ROOM_CODE.test(tidy(t)) && /[A-Z]/.test(t))) >= 0.7) return 'room';
    return bits.length > 2 && share((t) => t.length > 9 && hasKnown(t)) >= 0.6 ? 'title' : null;
  }

  /** The heading row: names of columns side by side. */
  function headings(page) {
    const weeks = dayRows(page);
    let best = null;
    for (const line of linesOf(page.bits)) {
      const heads = [], own = frame(line), extra = [];
      // "M T W TH F" with a mark under each day the class meets, in this row or right below it.
      const week = weeks.find((w) => w.cols[0].day !== undefined && (overlap(w.y0, w.y1, own.y0, own.y1) > 0 || (w.y0 >= own.y1 && w.y0 - own.y1 < page.tall * 3)));
      if (week) for (const c of week.cols) heads.push({ kind: 'day', day: c.day, x0: c.bit ? c.bit.x0 : c.mid - 1, x1: c.bit ? c.bit.x1 : c.mid + 1, y0: week.y0, y1: week.y1, cell: c.bit ? c.bit.cell : 0 });
      for (const b of line) {
        if (week && midX(b) > week.cols[0].x0 && midX(b) < week.cols[week.cols.length - 1].x1) continue;
        const box = page.box(b), lines = box && box.bits.length > 1 && box.bits.length < 5 ? textOf(box.bits) : [], full = lines.length > 1 && headingOf(lines.join(' '));
        if (full) { heads.push({ kind: full, ...b, ...frame(box.bits) }); extra.push(...box.bits); continue; }
        const kind = [b.text, ...(b.others || [])].map(headingOf).find(Boolean), count = heads.length;
        if (kind) {
          // What could not be read in front of it or behind it is a heading of its own.
          const [from, to] = [b.words[0].x0, b.words[b.words.length - 1].x1], lost = page.tall * 4, front = from - b.x0 > lost, back = b.x1 - to > lost;
          if (front) heads.push({ kind: 'other', strange: true, ...b, x1: from - page.tall });
          heads.push({ kind, ...b, ...(front && { x0: from }), ...(back && { x1: to }) });
          if (back) heads.push({ kind: 'other', strange: true, ...b, x0: to + page.tall });
          continue;
        }
        // Two headings read as one: try its words. Next to one that it knows, a word that stands apart is a heading as well.
        const parts = [];
        for (let i = 0; i < b.words.length;) {
          const said = (k) => headingOf(b.words.slice(i, i + k).map((w) => w.text).join(' ')), last = parts[parts.length - 1];
          let k = Math.min(3, b.words.length - i);
          while (k && !(said(k) && /\w/.test(b.words[i + k - 1].text))) k--;
          const { x0, text } = b.words[i], { x1 } = b.words[i + (k || 1) - 1];
          if (!k && last && !last.kind && x0 - last.x1 < page.tall * 0.9) { last.x1 = x1; last.text += text; } else parts.push({ kind: k ? said(k) : null, x0, x1, text });
          i += k || 1;
        }
        // "THEORIES ROOM" was "SCHEDULE AND ROOM": one heading of which only a word is known. What stands below it tells more.
        const known = parts.filter((p) => p.kind), close = parts.every((p, i) => !i || p.x0 - parts[i - 1].x1 < page.tall * 0.9), hazy = b.sure < 30;
        if (known.length === 1 && close && /^(schedule|time|days|room)$/.test(known[0].kind) && (hazy || !/\d/.test(b.text)) && parts.some((p) => !p.kind && (hazy ? p.text.length > 2 : /[A-Za-z]{3}/.test(p.text)))) heads.push({ ...b, kind: known[0].kind, phrase: true });
        else if (known.length) parts.forEach((p, i) => {
          const apart = [parts[i - 1], parts[i + 1]].every((o) => !o || Math.max(o.x0 - p.x1, p.x0 - o.x1) > page.tall * 0.9);
          if (p.kind || (apart && /[A-Za-z]{2}/.test(p.text))) heads.push({ ...b, kind: p.kind || 'other', strange: !p.kind, x0: p.x0, x1: p.x1 });
        });
        // A heading it does not know still has a column of its own.
        if (heads.length === count && /[A-Za-z]{2}/.test(b.text)) heads.push({ kind: 'other', strange: true, ...b });
      }
      // Headings in two rows: "Units" above "Lec" and "Lab", and "Course Code" beside both.
      if (heads.filter((h) => !h.strange).length > 1) for (const b of page.bits) {
        if (line.includes(b) || extra.includes(b) || midY(b) > midY(own) || heads.some((h) => overlap(h.x0, h.x1, b.x0, b.x1) > -page.tall * 0.5)) continue;
        const box = page.box(b), kind = headingOf(b.text);
        if (kind && (midY(own) - midY(b) < page.tall * 1.9 || (box && box.y1 > midY(own)))) { heads.push({ kind, ...b }); extra.push(b); }
      }
      for (const h of heads) if (h.phrase) h.kind = kindBelow(page.bits.filter((b) => b.y0 > own.y1 && overlap(b.x0, b.x1, h.x0, h.x1) > 0)) || h.kind;
      // An end without a start is no such column: "Title" can look like "I To".
      if (!heads.some((h) => h.kind === 'start')) for (const h of heads) if (h.kind === 'end') { h.kind = 'other'; h.strange = true; }
      const kinds = new Set(heads.map((h) => h.kind)), odd = heads.filter((h) => h.strange), y1 = Math.max(own.y1, week ? week.y1 : 0, ...extra.map((b) => b.y1));
      if (odd.length && heads.length - odd.length > 1) {
        const off = (h, b) => Math.max(h.x0 - b.x1, b.x0 - h.x1, 0), under = page.bits.filter((b) => midY(b) > y1), below = (h) => under.filter((b) => heads.every((o) => o === h || off(h, b) < off(o, b)));
        // "Subject" above codes, and the unread heading beside it above their names.
        const named = heads.find((h) => h.kind === 'title'), short = (bits) => bits.length > 2 && bits.filter((b) => /^[A-Z][A-Z\d-]{2,9}$/.test(b.text) && !hasKnown(b.text)).length >= bits.length * 0.6;
        if (named && !kinds.has('code') && (kindBelow(below(named)) === 'code' || short(below(named))) && odd.some((h) => kindBelow(below(h)) === 'title')) { named.kind = 'code'; kinds.delete('title'); kinds.add('code'); }
        const known = (h, bits) => { const kind = kindBelow(bits); if (!kind || kinds.has(kind) || (kinds.has('schedule') && /^(time|days)$/.test(kind))) return false; h.kind = kind; h.strange = false; kinds.add(kind); return true; };
        for (const h of odd) {
          const own = below(h);
          if (known(h, own) || kinds.has('title') || kinds.has('code')) continue;
          // Two headings read as one, and wrong: the columns below them stand apart.
          const columns = [];
          for (const b of [...own].sort((a, c) => a.x0 - c.x0)) { const last = columns[columns.length - 1]; if (last && b.x0 < last.x1 + page.tall * 0.4) { last.bits.push(b); last.x1 = Math.max(last.x1, b.x1); } else columns.push({ x0: b.x0, x1: b.x1, bits: [b] }); }
          const parts = columns.map((c) => ({ ...h, x0: c.x0, x1: c.x1 }));
          if (columns.length > 1 && parts.filter((p, i) => known(p, columns[i].bits)).length) heads.splice(heads.indexOf(h), 1, ...parts);
        }
      }
      if (!(kinds.has('title') || kinds.has('code'))) continue;
      // "Lecture" above a column of names is "Lecturer".
      const names = kinds.has('teacher') ? null : heads.filter((h) => h.kind === 'other').find((h) => kindBelow(page.bits.filter((b) => midY(b) > y1 && overlap(b.x0, b.x1, h.x0, h.x1) > 0 && !heads.some((o) => o !== h && overlap(b.x0, b.x1, o.x0, o.x1) > 0))) === 'teacher');
      if (names) { names.kind = 'teacher'; names.strange = false; kinds.add('teacher'); }
      const when = ['schedule', 'time', 'days', 'start'].some((k) => kinds.has(k));
      if (when && (!best || kinds.size > best.kinds)) best = { heads: heads.sort((a, b) => a.x0 - b.x0), kinds: kinds.size, ...own, y1, line: [...line, ...extra, ...(week ? week.bits : [])] };
    }
    return best;
  }

  function fromTable(page) {
    const top = headings(page);
    if (!top) return [];
    let below = page.bits.filter((b) => midY(b) > top.y1 && !top.line.includes(b));
    const strange = (b) => { const near = top.heads.reduce((a, h) => (Math.abs(midX(h) - midX(b)) < Math.abs(midX(a) - midX(b)) ? h : a)); return near.strange; }; // a table of fees beside it has a total too
    const total = linesOf(below).find((l) => l.some((b, i) => (i ? /^total( units| no)?\b/i : /^(sub)?total\b/i).test(b.text) && !strange(b)));
    if (total) below = below.filter((b) => midY(b) < Math.min(...total.map((t) => t.y0)));
    // The numbers of the rows, under a "#" that could not be read.
    const front = Math.min(...top.heads.map((h) => h.x0)) - page.tall * 0.5;
    below = below.filter((b) => !(b.x1 < front && /^(?:\d{1,2}|[Il|])[.)]?$/.test(b.text)));
    if (!below.length) return [];

    // Day names before the first heading: a column whose heading was left empty.
    const { heads } = top, side = heads.some((h) => /^(days|schedule|day)$/.test(h.kind)) ? [] : below.filter((b) => b.x1 < heads[0].x0 + page.tall && midX(b) < heads[0].x0 && dayOf(b));
    if (side.length) heads.unshift({ ...frame(side), kind: 'days', y0: top.y0, y1: top.y1, cell: 0 });

    // Columns part at the edges of the heading boxes, or where the least text is cut.
    const words = below.flatMap((b) => b.words), slack = page.tall * 0.5;
    const around = (h) => { const c = page.box(h); return c && c.x0 < h.x0 + slack && c.x1 > h.x1 - slack ? c : null; }; // a stain can cut a box in two
    const edges = heads.slice(1).map((h, i) => {
      const a = heads[i], one = around(a), two = around(h);
      if (one && two && one !== two) return (one.x1 + two.x0) / 2;
      let best = (a.x1 + h.x0) / 2, least = Infinity, run = [];
      for (let x = Math.min(a.x0 + 4, midX(a)); x <= h.x1 - 4; x += 3) {
        const cut = (b) => b.x0 < x && b.x1 > x, n = below.filter(cut).length + words.filter(cut).length * 3 + (x > a.x0 && x < a.x1 ? 1 : 0) + (x > h.x0 && x < h.x1 ? 1 : 0);
        if (n < least) { least = n; run = [x]; } else if (n === least && x - run[run.length - 1] <= 3) run.push(x); else if (n === least && run.length < 4) run = [x];
      }
      if (run.length) best = best >= run[0] && best <= run[run.length - 1] ? best : run[run.length >> 1];
      return best;
    });
    const at = (x) => { let i = 0; while (i < edges.length && x > edges[i]) i++; return i; };
    const titles = heads.map((h, i) => ({ h, i })).filter((t) => t.h.kind === 'title');
    if (titles.length > 1) {
      const columns = titles.map(({ h, i }) => { const texts = below.filter((b) => at(midX(b)) === i).map((b) => tidy(b.text)); return { h, texts, long: median(texts.map((t) => t.length)) }; }), longest = Math.max(...columns.map((c) => c.long));
      for (const { h, texts, long } of columns) {
        const coded = texts.filter((t) => CODE.test(t)).length > texts.length * 0.5, shout = long * 1.5 < longest && texts.filter((t) => /^[A-Z][A-Z0-9-]{2,11}$/.test(t)).length > texts.length * 0.5;
        if (coded || shout) h.kind = heads.some((o) => o.kind === 'code') ? 'other' : 'code';
      }
    }
    const codes = heads.map((h, i) => ({ h, i })).filter((t) => t.h.kind === 'code');
    if (codes.length > 1) for (const { h, i } of codes) { const texts = below.filter((b) => at(midX(b)) === i).map((b) => b.text); if (texts.filter((t) => /[A-Za-z]{2}/.test(t)).length < texts.length * 0.4 && heads.some((o) => o !== h && o.kind === 'code')) h.kind = 'other'; }
    const colOf = (x) => { const i = at(x), { kind, day } = heads[i]; return kind === 'other' ? `other${i}` : kind === 'day' ? `day${day}` : kind; };
    const pieces = below.flatMap((b) => {
      const parts = new Map();
      for (const w of b.words) { const col = colOf((w.x0 + w.x1) / 2); parts.set(col, [...(parts.get(col) || []), w]); }
      return [...parts].map(([col, ws]) => ({ ...b, col, nth: at((ws[0].x0 + ws[0].x1) / 2), text: ws.map((w) => w.text).join(' '), others: parts.size === 1 ? b.others : [], x0: ws[0].x0, x1: ws[ws.length - 1].x1, box: page.box(b) }));
    });
    const boxed = pieces.filter((p) => p.box && high(p.box) < page.h * 0.3).length > pieces.length * 0.6;
    const dated = pieces.filter((p) => p.col === 'days'), numbered = dated.length > 2 && dated.filter((p) => NUMBERED.test(p.text)).length > dated.length * 0.6;
    const daysIn = (row) => dayGroups(row, numbered);

    const found = [];
    found.missed = [];
    const above = page.bits.filter((b) => b.y1 < top.y0 && top.y0 - b.y1 < page.tall * 4).sort((a, b) => b.y1 - a.y1).map(daysOf).find(Boolean);
    let lastDays = above || null, before = null;
    // "NSTPCWT" and "S 1" below it: a code too long for its cell.
    const joined = (lines) => lines.reduce((all, l) => (/(^| )[A-Z]{5,}$/.test(all) && /^[A-Z]{1,2}( \d|$)/.test(l) ? all + l : `${all} ${l}`), '');
    // A day can stand once for the rows below it. But where nearly every row has its own, an empty place is one that could not be read.
    const unread = (row, what = /^(title|code)$/) => { const f = frame(row); return (page.blind || []).some((b) => what.test(colOf(midX(b))) && overlap(f.y0, f.y1, b.y0, b.y1) > high(b) * 0.4); };
    const all = boxed ? boxedRows(pieces, page) : openRows(pieces, page, unread), timed = all.filter((row) => row.some((p) => p.col === 'time' && takeTimes(p.text, true).times.length)), each = timed.filter((row) => daysIn(row).length).length > timed.length * 0.6;
    for (const row of all) {
      const get = (col) => textOf(row.filter((p) => p.col === col)).map((t) => t.trim()).filter((t) => !NOISE.test(t));
      const title = tidy(joined(get('title'))), code = tidy(joined(get('code'))), room = get('room'), teacher = tidy(people(row, page));
      const named = row.length < 3 && row.map(daysOf).find(Boolean);
      if (named) { lastDays = named; continue; }
      // A second time, or the lab, on a line without a name: it belongs to the subject above. (Without days it is only a free hour.)
      // But a line with another subject's code, or with something unreadable in the place of the name, has a name of its own.
      const named2 = title || (heads.some((h) => h.kind === 'title') ? '' : code), nameless = !title && !code && unread(row);
      const more = !named2 && !nameless && before && (!CODE.test(code) || code.startsWith(before.code)) && !unread(row, /^title$/) && (daysIn(row).length || readSchedule(get('schedule').join(' '), true).some((p) => p.days)), subject = nameless ? UNREAD : named2 || (more ? before.subject : code);
      if (title || code || nameless) before = nameless ? null : { subject, code };
      if (!subject || BREAK.test(subject) || row.filter((p) => headingOf(p.text)).length > 1) { const d = daysIn(row).flat(); if (d.length) lastDays = d; continue; }

      const when = get('start').length ? get('start').map((t, i) => `${t} - ${get('end')[i] || ''}`) : get('time'), slot = get('schedule');
      let entries = slot.length ? pairUp(columnSchedule(slot.join(' '))) : [], lent = false;
      if (!entries.length) {
        const { times } = takeTimes(when.join(' '), true), groups = daysIn(row);
        if (times.length && !groups.length && lastDays && !row.some((p) => p.col === 'days' && /[A-Za-z0-9]/.test(p.text)) && !unread(row, /^days$/)) { groups.push(lastDays); lent = each; }
        if (times.length > 1 && groups.length === times.length) entries = times.map((t, i) => ({ ...t, days: groups[i], room: '' }));
        else entries = times.map((t) => ({ ...t, days: [...new Set(groups.flat())], room: '' }));
        if (groups.length) lastDays = groups.flat();
        // "Lec time | Lec days | Lab time | Lab days".
        const [timed, dayed] = ['time', 'days'].map((kind) => heads.map((h, i) => (h.kind === kind ? i : -1)).filter((i) => i >= 0));
        if (timed.length > 1 && timed.length === dayed.length) entries = timed.flatMap((i, k) => { const days = [...new Set(daysIn(row.filter((p) => p.nth === dayed[k])).flat())]; return takeTimes(textOf(row.filter((p) => p.nth === i)).join(' '), true).times.map((t) => ({ ...t, days, room: '' })); });
        // A mark, a room or a time under each day.
        const marks = row.filter((p) => /^day\d/.test(p.col) && !/^[-–—_.\s0oO]*$|^(no|none|n\/?a)$/i.test(p.text)).map((p) => ({ day: Number(p.col.slice(3)), time: takeTimes(p.text, true).times[0], room: ROOM_CODE.test(tidy(p.text)) || PLACE.test(p.text) ? tidy(p.text) : '' }));
        if (marks.some((m) => m.time)) entries = marks.filter((m) => m.time).map((m) => ({ ...m.time, days: [m.day], room: '' }));
        else if (marks.length && times.length) entries = [...new Set(marks.map((m) => m.room))].map((r) => ({ ...times[0], days: marks.filter((m) => m.room === r).map((m) => m.day), room: r }));
        // Days and times in the wrong column still count.
        if (!entries.length || !entries[0].days.length) { const more = pairUp(readSchedule([...get('days'), ...when].join(' '), true)); if (more.length && more[0].days.length) entries = more; }
      }
      const sure = Math.min(...row.filter((p) => !/^other/.test(p.col)).map((p) => p.sure)) >= 50;
      if (nameless) { for (const e of entries) if (e.days.length && !lent) found.missed.push({ subject: '', days: e.days, start: e.start, end: e.end, room: room.join(' ') || e.room }); continue; }
      if (!entries.some((e) => e.days.length) && (daysIn(row).length || /\d\D{0,3}\d\D{0,3}\d/.test([...when, ...slot].join(' ')))) found.missed.push({ subject, days: [...new Set(daysIn(row).flat())], ...(entries.length === 1 && !entries[0].guess && { start: entries[0].start, end: entries[0].end, room: room.join(' ') || entries[0].room }) });
      entries.filter((e) => e.days.length).forEach((e, i) => {
        found.push({ subject, coded: subject === code || CODE.test(subject) || /^[A-Z]\d{3}[A-Z]?$/.test(subject), code: title && code, room: tidy(room.length === entries.length ? room[i] : room.join(' ')) || tidy(e.room), teacher, days: e.days, start: e.start, end: e.end, sure: sure && !e.guess && !lent });
      });
    }
    completeCodes(found);
    return found;
  }

  /** "T415" and "414" beside "IT411", "IT412" and "IT413": the first letters were too blurry. */
  function completeCodes(found) {
    const kinds = new Map(), whole = /^([A-Z]{2,5} ?)(\d{3,4})[A-Z]?$/;
    for (const text of new Set(found.flatMap((c) => [c.subject, c.code || '']))) { const m = text.match(whole); if (m) { const k = `${m[1]}#${m[2].length}`; kinds.set(k, (kinds.get(k) || 0) + 1); } }
    const [usual, count] = [...kinds].sort((a, b) => b[1] - a[1])[0] || ['', 0], [letters, long] = usual.split('#');
    if (count > 1) for (const c of found) for (const key of ['subject', 'code']) {
      const m = !c.sure && (c[key] || '').match(/^([A-Z]?) ?(\d{3,4})([A-Z]?)$/);
      if (m && m[2].length === Number(long) && letters.trim().endsWith(m[1])) c[key] = `${letters}${m[2]}${m[3]}`;
    }
  }

  /** Who teaches a row's class. The same name for lecture and lab counts once, and specks away from a name are no part of it. */
  function people(row, page) {
    const name = (p) => /[A-Za-z\u00f1\u00d1]{3}/.test(p.text), away = (a, b) => !b || Math.max(b.x0 - a.x1, a.x0 - b.x1) > page.tall * 1.2;
    const lines = linesOf(row.filter((p) => p.col === 'teacher')).map((l) => l.filter((p, i) => name(p) || !l.some(name) || !away(p, l[i - 1]) || !away(p, l[i + 1])).map((p) => p.text.trim()).join(' ')).filter((t) => !NOISE.test(t));
    return lines.filter((t, i) => !lines.slice(0, i).some((o) => Isk.looksLike(o, t) || (o.length > 7 && t.startsWith(o)))).join(' ');
  }

  /** "Fn" in a column of days is "Fri". */
  const nearDay = (word) => { const near = /^[A-Za-z]{2,4}$/.test(word) ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n, i) => [distance(word, n), i]).sort((a, b) => a[0] - b[0])[0] : [9]; return near[0] <= 0.5 ? [near[1]] : null; };

  /** The days written in a row's day column, one group per line. */
  const NUMBERED = /^\s*[1-7]([\s,/&]+[1-7])*\s*$/;
  function dayGroups(row, numbered) {
    const read = (text) => { if (numbered && NUMBERED.test(text)) return text.match(/[1-7]/g).map((d) => Number(d) % 7); const list = Isk.daySpans(text).split(/[\s/,;&.]+|\band\b/i).filter(Boolean).map((w) => daysInWord(w, true) || nearDay(w)); return list.length && list.every(Boolean) ? list.flat() : null; };
    return linesOf(row.filter((p) => p.col === 'days')).map((line) => [...new Set(line.flatMap((b) => [b.text, ...(b.others || [])].map(read).find(Boolean) || []))]).filter((g) => g.length);
  }

  /** Rows of a ruled table. A tall cell (one day beside three classes) counts for every row it spans. */
  function boxedRows(pieces, page) {
    let bands = [];
    for (const p of pieces.filter((o) => o.box && /^(time|start|schedule|title|code)$/.test(o.col)).sort((a, b) => high(a.box) - high(b.box))) {
      if (!bands.some((b) => overlap(b.y0, b.y1, p.box.y0, p.box.y1) > 0.5 * Math.min(high(b), high(p.box)))) bands.push({ y0: p.box.y0, y1: p.box.y1 });
    }
    // Two rows whose line was not seen: each has its own code (or title) and its own time.
    const id = pieces.some((p) => p.col === 'code') ? 'code' : 'title', within = (band, p) => midY(p) > band.y0 && midY(p) < band.y1;
    bands = bands.flatMap((band) => {
      const own = pieces.filter((p) => within(band, p)), names = linesOf(own.filter((p) => p.col === id)).map(frame);
      const times = linesOf(own.filter((p) => /^(time|start|schedule)$/.test(p.col))).length;
      if (names.length < 2 || times < names.length || names.some((n, i) => i && n.y0 - names[i - 1].y1 < page.tall * 1.1)) return [band];
      const cuts = [band.y0, ...names.slice(1).map((n, i) => (n.y0 + names[i].y1) / 2), band.y1];
      return names.map((_, i) => ({ y0: cuts[i], y1: cuts[i + 1] }));
    });
    // A time beside empty places (the lab of the subject above) is a row too.
    for (const line of linesOf(pieces.filter((p) => /^(time|start|schedule)$/.test(p.col) && takeTimes(p.text, true).times.length && !bands.some((b) => within(b, p))))) {
      const { y0, y1 } = frame(line), pad = page.tall * 0.3;
      bands.push({ y0: y0 - pad, y1: y1 + pad });
    }
    bands.sort((a, b) => a.y0 - b.y0);
    // A tall box with a line for every row it covers is really several cells.
    const spans = (p) => bands.filter((b) => overlap(b.y0, b.y1, p.box.y0, p.box.y1) > 0.5 * high(b));
    const single = (p) => !p.box || linesOf(pieces.filter((o) => o.box === p.box && o.col === p.col)).length >= Math.max(2, spans(p).length);
    // It does not count for a row with a value of its own in that column.
    const has = (band, p) => pieces.some((o) => o !== p && o.col === p.col && o.box !== p.box && within(band, o));
    return bands.map((band) => pieces.filter((p) => within(band, p) || (!single(p) && spans(p).includes(band) && !has(band, p))));
  }

  /** Rows of a table without lines: a new one starts where the code or the subject starts. */
  function openRows(pieces, page, unread) {
    const when = (l) => l.some((p) => /^(schedule|time|start)$/.test(p.col) && (takeTimes(p.text, true).times.length || SINGLE.test(mendTimes(p.text))));
    // "AFTERNOON" on a line of its own is no part of the class above it.
    const lines = linesOf(pieces).filter((l) => when(l) || l.some(daysOf) || !isBreak(l.map((p) => p.text).join(' '))), rows = [];
    const dated = (l) => l.length < 3 && l.some(dayOf) && !when(l);
    const coded = lines.filter((l) => when(l) && l.some((p) => p.col === 'code')).length > lines.filter(when).length * 0.4;
    // A row whose time could not be read still has a name and days of its own, one whole row away from the others.
    const place = (l) => median(l.map(midY)), titled = (l) => l.some((p) => p.col === 'title'), timed = lines.filter((l) => when(l) && titled(l)).map(place), pitch = median(timed.slice(1).map((y, i) => y - timed[i]));
    const blurred = (l) => titled(l) && l.some((p) => (p.col === 'days' && daysOf(p)) || (/^(time|schedule|start)$/.test(p.col) && /\d/.test(p.text))) && timed.every((y) => Math.abs(y - place(l)) > (timed.length > 2 ? pitch * 0.7 : page.tall * 2.2));
    // A code in the middle of its row, beside a name and times over several lines: every time is close to a code, on one of its sides.
    const middle = lines.filter((l) => l.some((p) => p.col === 'code' && CODE.test(tidy(p.text)))), apart = median(middle.slice(1).map((l, i) => place(l) - place(middle[i])));
    const about = (mids, room) => lines.filter(when).every((l) => mids.some((m) => Math.abs(place(l) - place(m)) < Math.min(room * 0.45, page.tall * 1.6)));
    const byCode = middle.length > 1 && !coded && about(middle, apart);
    // The same with only names: most of them have no time on their own line, but one just above and below it.
    const named = lines.filter(titled), gap = Math.min(...named.slice(1).map((l, i) => place(l) - place(named[i]))), byName = !byCode && !coded && named.length > 1 && named.filter(when).length < named.length * 0.5 && lines.filter(when).length > named.length && gap > page.tall * 2.2 && about(named, gap);
    const centred = byCode || byName;
    const begins = (l) => (coded ? l.some((p) => p.col === 'code') : titled(l) && (when(l) || blurred(l))) || (when(l) && !l.some((p) => /^(title|code)$/.test(p.col)) && unread(l));
    const starts = (l) => dated(l) || (centred ? (byCode ? middle : named).includes(l) : begins(l));
    lines.forEach((l) => { if (starts(l)) rows.push([...l]); });
    const heads = rows.map((row) => (dated(row) ? null : median(row.map(midY))));
    if (!heads.some((h) => h !== null)) return [];
    for (const l of lines) {
      if (starts(l)) continue;
      // The rest of a long title, or a second time slot, goes with the nearest row. A slot may stand a little farther below its own.
      const y = median(l.map(midY)), far = (h) => Math.abs(h - y) * (h < y && when(l) ? 0.75 : 1);
      const i = heads.reduce((best, h, k) => (h !== null && (best < 0 || far(h) < far(heads[best])) ? k : best), -1);
      if (when(l) || Math.abs(heads[i] - y) <= page.tall * 2.6) rows[i].push(...l);
    }
    return rows;
  }

  /* ------------------------------------------------------------------ */
  /* Layout 3: every line says what it is                                */
  /* ------------------------------------------------------------------ */

  /** "Room: 204   Teacher: Ms. Cruz" in its parts. Text without a label comes back as it is. `labels` are words that are known to be labels, also without a colon. */
  function labelled(line, labels = new Set()) {
    const parts = [];
    let open = null; // the label that waits for its text
    line.forEach((b, n) => {
      const next = line[n + 1], alone = headingOf(b.text.replace(/\s*[:=]\s*$/, ''));
      if (alone && next && (/[:=]\s*$/.test(b.text) || !(headingOf(next.text) || dayOf(next)))) { open = { kind: alone, text: '', x0: b.x0, sure: b.sure }; parts.push(open); return; }
      const words = b.text.split(/\s+/);
      const put = (list) => { if (!list.length) return; if (open) open.text = `${open.text} ${list.join(' ')}`.trim(); else { open = { kind: null, text: list.join(' '), x0: b.x0, sure: b.sure }; parts.push(open); } open.sure = Math.min(open.sure, b.sure); };
      let from = 0;
      words.forEach((w, i) => {
        if (!/[A-Za-z.][:=]$/.test(w)) return;
        for (let k = Math.min(3, i + 1 - from); k; k--) {
          const kind = headingOf(words.slice(i + 1 - k, i + 1).join(' ').replace(/[:=]$/, ''));
          if (!kind) continue;
          put(words.slice(from, i + 1 - k));
          open = { kind, text: '', x0: b.x0, sure: b.sure }; parts.push(open); from = i + 1;
          return;
        }
      });
      // "Schedule TF 2:30 PM" without a colon.
      const first = from === 0 && words.length > 1 && (!open || labels.has(words[0])) && headingOf(words[0]);
      if (first && (labels.has(words[0]) || (words.length > 2 && /^(schedule|days|time)$/.test(first) && readSchedule(words.slice(1).join(' '), true)[0].text === undefined))) { open = { kind: first, text: '', x0: b.x0, sure: b.sure }; parts.push(open); from = 1; }
      put(words.slice(from));
    });
    return parts;
  }

  /** Cards, or a document, where the lines have labels: "Schedule", "Room", "Faculty". */
  function fromFields(page) {
    // In a blurry picture the colons are lost. "Subject" at the start of several lines is a label all the same.
    const begin = isBlurry(page) ? page.bits.map((b) => b.text.split(/[\s:]/)[0]).filter((w) => /^[A-Z][a-z]{2,}$/.test(w) && headingOf(w)) : [], labels = new Set(begin.filter((w, i) => begin.indexOf(w) !== i));
    const lines = linesOf(page.bits).map((bits) => ({ ...frame(bits), box: page.box(bits[0]), parts: labelled(bits, labels) }));
    const said = lines.flatMap((l) => l.parts.map((p) => p.kind).filter(Boolean)), kinds = new Set(said), about = /^(title|code)$/;
    if (said.length < 3 || kinds.size < 2 || !['schedule', 'time', 'days', 'start'].some((k) => kinds.has(k))) return [];
    const records = [];
    let now = null;
    lines.forEach((l, i) => {
      const own = l.parts.map((p) => p.kind).filter(Boolean), full = now && now.parts.some((p) => p.kind && !about.test(p.kind));
      if (!own.length) {
        const last = now && now.parts[now.parts.length - 1];
        // The rest of a long value stands under it, away from the labels.
        if (full && last.kind && l.x0 > last.x0 + page.tall * 2 && l.y0 - lines[i - 1].y1 < page.tall) { last.text += ` ${l.parts.map((p) => p.text).join(' ')}`; return; }
        if (!now || full) records.push(now = { head: [], parts: [] });
        now.head.push(l);
        return;
      }
      if (!now || (full && own.some((k) => about.test(k))) || own.some((k) => k !== 'other' && now.parts.some((p) => p.kind === k))) records.push(now = { head: [], parts: [] });
      if (!now.first) now.first = l;
      now.parts.push(...l.parts);
    });
    const found = [];
    found.missed = [];
    for (const r of records) {
      if (!r.first) continue;
      // Of the lines above, those that stand close: not the title of the page.
      const head = [];
      for (let below = r.first, i = r.head.length - 1; i >= 0; below = r.head[i--]) {
        if (r.head[i].box !== r.first.box || below.y0 - r.head[i].y1 > page.tall * 1.9) break;
        head.unshift(r.head[i].parts.map((p) => p.text).join(' '));
      }
      const get = (kind) => tidy(r.parts.filter((p) => p.kind === kind).map((p) => p.text).join(' ')), own = describe([...head, ...r.parts.filter((p) => !p.kind).map((p) => p.text)]);
      const said = readSchedule([get('days'), get('start') && `${get('start')} - ${get('end')}`, get('time'), get('schedule')].filter(Boolean).join(' '), true), slots = pairUp(said).filter((s) => s.days.length);
      const subject = get('title') || own.subject || get('code'), room = get('room').replace(/^(?=\d+[A-Za-z]?$)/, 'Room '), sure = Math.min(...r.parts.filter((p) => p.kind !== 'other').map((p) => p.sure)) >= 50;
      if (subject && !slots.length && said.some((p) => p.days)) found.missed.push({ subject, days: [...new Set(said.flatMap((p) => p.days || []))] });
      if (subject && !isBreak(subject)) for (const s of slots) found.push({ subject, code: subject === get('code') ? '' : get('code') || own.code, room: room || tidy(s.room) || own.room, teacher: get('teacher') || own.teacher, days: s.days, start: s.start, end: s.end, sure: sure && !s.guess });
    }
    return found;
  }

  /* ------------------------------------------------------------------ */
  /* Layout 4: lists                                                     */
  /* ------------------------------------------------------------------ */

  /** A day name, or "MWF" on a line of its own, and its classes under it or beside it. `whole`: each day is one run of lines. */
  function fromDays(page, whole) {
    const alone = (bit) => !page.bits.some((o) => o !== bit && overlap(o.y0, o.y1, bit.y0, bit.y1) > high(bit) * 0.5);
    const names = page.bits.map((bit) => ({ bit, one: dayOf(bit), days: daysOf(bit) })).filter((n) => n.days && (n.one ? !n.one.short : n.days.length > 1 && alone(n.bit))).sort((a, b) => midY(a.bit) - midY(b.bit)), found = [];
    for (let i = 0; i < names.length - 1; i++) {
      const row = names.filter((n) => overlap(n.bit.y0, n.bit.y1, names[i].bit.y0, names[i].bit.y1) > 0).sort((a, b) => a.bit.x0 - b.bit.x0);
      if (row.length < 2 || row.length > 3 || row.some((n, k) => k && n.bit.x0 - row[k - 1].bit.x1 > page.tall * 3)) continue;
      const days = [...new Set(row.flatMap((n) => n.days))], bit = { ...row[0].bit, ...frame(row.map((n) => n.bit)) };
      names.splice(names.indexOf(row[0]), 1, { bit, days, all: row.map((n) => n.bit) });
      for (const n of row.slice(1)) names.splice(names.indexOf(n), 1);
    }
    const few = isHard(page) && new Set(names.flatMap((n) => n.days)).size < 3; // the names of other days were probably not read
    const heading = new Set(names.flatMap((n) => n.all || [n.bit])), word = (b) => /[A-Za-z]/.test(b.text) && !takeTimes(b.text, true).times.length && !SINGLE.test(mendTimes(b.text, true));
    found.missed = [];
    const clear = new Map(); // how sure each line is
    const spelled = (bits) => linesOf(bits).map((l) => {
      const text = l.map((b, k) => (k && b.x0 - l[k - 1].x1 > page.tall * 1.5 && word(b) && word(l[k - 1]) ? `\u00b7 ${b.text}` : b.text)).join(' ');
      clear.set(text, Math.min(clear.has(text) ? clear.get(text) : 100, ...l.map((b) => b.sure)));
      return text;
    });
    names.forEach((n, i) => {
      const next = names[i + 1], bits = page.bits.filter((b) => midY(b) > n.bit.y0 - 2 && (!next || midY(b) < next.bit.y0 - 2) && !heading.has(b));
      const beside = bits.filter((b) => midY(b) <= n.bit.y1), under = bits.filter((b) => midY(b) > n.bit.y1);
      const groups = (whole ? [bits] : [beside, ...clusters(page, under, 1.6).map((g) => g.bits)]).filter((g) => g.length).map(spelled);
      for (const group of groups) {
        const { times, rest } = takeTimes(group.join('\n'));
        const parts = times.length > 1 || group.some(blurred) || (times.length && group.some(lonely)) ? byTime(group, lonely) : times.length ? [{ time: times[0], lines: rest.split('\n'), whole: group }] : [];
        for (const p of parts) {
          const d = describe(p.lines);
          if (!d.subject || BREAK.test(d.subject)) continue;
          if (p.time) found.push({ ...d, days: n.days, start: p.time.start, end: p.time.end, sure: !few && !p.time.guess && Math.min(...p.whole.map((l) => clear.get(l))) >= 55 }); else found.missed.push({ subject: d.subject, days: n.days });
        }
      }
    });
    return found;
  }

  /** Whatever stands inside one frame belongs together, small labels in boxes of their own too. */
  function framed(page) {
    const area = (c) => wide(c) * high(c), holds = (c, b) => midX(b) > c.x0 && midX(b) < c.x1 && midY(b) > c.y0 && midY(b) < c.y1;
    let frames = page.cells.filter((c) => area(c) < page.w * page.h * 0.4 && high(c) > page.tall * 3).map((c) => ({ c, bits: page.bits.filter((b) => holds(c, b)) })).filter((f) => f.bits.length > 1);
    // A panel around several cards is no card itself.
    const timed = (f) => f.bits.some((b) => takeTimes(b.text).times.length), inside = (f) => frames.filter((o) => o !== f && area(o.c) < area(f.c) && holds(f.c, o.c));
    frames = frames.filter((f) => inside(f).filter(timed).length < 2);
    return frames.filter((f) => !frames.some((o) => o !== f && area(o.c) > area(f.c) && holds(o.c, f.c)));
  }

  /** How many different subjects these parts of a text name. */
  const namesIn = (parts) => new Set(parts.filter((p) => p.text && hasKnown(p.text) && !PLACE.test(p.text)).map((p) => tidy(p.text).toLowerCase())).size;

  /** Cards or paragraphs, each with its own days and time. */
  function fromCards(page, groups) {
    const found = [];
    found.missed = [];
    for (const group of groups) {
      const texts = textOf(group.bits), lines = texts.map((l) => readSchedule(l)), parts = lines.flat(), slots = pairUp(parts).filter((s) => s.days.length);
      if (!slots.length && texts.length > 1 && texts.some(blurred) && parts.some((p) => p.days)) {
        const d = describe(texts.map((l) => readSchedule(unblurred(l)).filter((p) => p.text).map((p) => p.text).join(' ')));
        if (d.subject) found.missed.push({ subject: d.subject, days: [...new Set(parts.flatMap((p) => p.days || []))] });
      }
      // A card has one name. Another name on, or between, the lines with a time makes a list.
      const timed = lines.map((l, i) => (l.some((p) => p.time) ? i : -1)).filter((i) => i >= 0);
      if (!slots.length || lines.length < 2 || namesIn(timed.flatMap((i) => lines[i])) > 1 || (timed.length > 1 && namesIn(lines.slice(timed[0] + 1, timed[timed.length - 1]).flat()) > 0) || lines.filter((l) => l.some((p) => p.text) && l.some((p) => p.days) && l.some((p) => p.time)).length > 1) continue;
      const d = describe(lines.map((l) => l.filter((p) => p.text).map((p) => p.text).join(' ')));
      if (!d.subject || BREAK.test(d.subject)) continue;
      for (const s of slots) found.push({ ...d, days: s.days, start: s.start, end: s.end, sure: !s.guess && Math.min(...group.bits.map((b) => b.sure)) >= 55 });
    }
    return found;
  }

  /** "7-8" and "1 to 2" among the classes of a day are hours. */
  const hoursOnly = (text) => text.replace(/(^|[^\w:.-])(\d{1,2})\s?(?:-|–|\bto\b)\s?(\d{1,2})(?![\w:.-]|\s?[ap]\.?m)/gi, (whole, lead, a, b, at) => {
    const long = (Number(b) - Number(a) + 12) % 12;
    return Number(a) > 0 && Number(a) < 22 && Number(b) > 0 && Number(b) < 22 && long > 0 && long < 6 && !/(room|rm|lab|grade|gr|page|pp?|unit|quarter|week)\.?\s*$/i.test(text.slice(0, at + lead.length)) ? `${lead}${a}:00-${b}:00` : whole;
  });

  /** Typed notes: a day, and then all its classes in one run of text. "Monday: 7:30-8:30 Math, 8:30-9:30 Science (Lab 1)" */
  function fromNotes(page) {
    const found = [], runs = [];
    for (const line of linesOf(page.bits)) {
      if (line.filter(dayOf).length > 1) return []; // days side by side
      let rest = line.map((b) => b.text).join(' '), days = [];
      for (;;) {
        const m = rest.match(/^[^A-Za-z0-9]*([A-Za-z]{1,9}(?:-[A-Za-z]{1,9})*)(?![A-Za-z0-9.'])/), d = m && daysInWord(m[1], false);
        if (!d) break;
        days = days.concat(d);
        rest = rest.slice(m[0].length);
      }
      if (days.length) runs.push({ days: [...new Set(days)], lines: [] });
      if (runs.length) runs[runs.length - 1].lines.push({ text: hoursOnly(rest).replace(/^\s*[:.,-]\s*/, ''), sure: Math.min(...line.map((b) => b.sure)) });
    }
    let several = false; // one class a line is not this kind of note
    for (const run of runs) {
      let now = null, from = found.length; // the class that further details belong to
      for (const { text, sure } of run.lines) for (const piece of text.split(/\s*[,;|•·]\s*|\s+\/\s+|\)\s+(?=\d)/)) {
        // Between commas there is one class, or several when the commas were forgotten.
        const parts = readSchedule(piece).filter((p) => p.time || p.text), first = parts.findIndex((p) => p.time), early = first === 0;
        if (first < 0) { if (now && now.lines.length) now.lines.push(piece); continue; }
        if (parts.filter((p) => p.time).length === 1) { found.push(now = { days: run.days, time: parts[first].time, sure, lines: [takeTimes(piece).rest] }); continue; }
        parts.forEach((p, i) => { const name = parts[early ? i + 1 : i - 1]; if (p.time) found.push(now = { days: run.days, time: p.time, sure, lines: name && name.text ? [name.text] : [] }); });
      }
      several = several || found.length - from > 1;
    }
    if (!several) return [];
    const all = found.map(({ days, time, sure, lines }) => ({ ...describe(lines), days, start: time.start, end: time.end, sure: sure >= 55 && !time.guess })).filter((c) => c.subject && !BREAK.test(c.subject));
    return all.filter((c) => hasKnown(c.subject)).length >= all.length * 0.6 ? all : []; // "MW 7:30-9:00 S 301" has a room where the name would be
  }

  /** A few lines for each class, without a gap between the classes: its name, its days and time, its room. `above`: how many lines stand before the time. */
  function fromRecords(page, above) {
    const lines = linesOf(page.bits).map((l) => { const text = l.map((b) => b.text).join(' '), parts = readSchedule(text); return { text, parts, slots: pairUp(parts).filter((s) => s.days.length), sure: Math.min(...l.map((b) => b.sure)) }; });
    const timed = lines.map((l, i) => (l.slots.length ? i : -1)).filter((i) => i >= 0), found = [], long = median(timed.slice(1).map((t, i) => t - timed[i]));
    if (timed.length < 2 || long < 2 || long > 6 || timed[0] < above) return [];
    // Days and times beside other days and times: cards side by side.
    const dated = (b) => /\d\s?[:.]\s?\d\d|\d\s?[ap]\.?m/i.test(b.text) && readSchedule(b.text).some((p) => p.days);
    if (linesOf(page.bits).some((l) => l.filter(dated).some((b, i, all) => i && b.x0 - all[i - 1].x1 > page.tall * 3))) return [];
    timed.forEach((at, k) => {
      const own = lines.slice(at - above, k < timed.length - 1 ? timed[k + 1] - above : at - above + long);
      if (k && at - above <= timed[k - 1]) return;
      const d = describe(own.map((l) => (l.slots.length ? l.parts.filter((p) => p.text).map((p) => p.text).join(' ') : l.text)));
      if (d.subject && !BREAK.test(d.subject) && hasKnown(d.subject)) for (const s of lines[at].slots) found.push({ ...d, days: s.days, start: s.start, end: s.end, sure: !s.guess && Math.min(...own.map((l) => l.sure)) >= 55 });
    });
    return found;
  }

  /** A small table for each class, its name in a bar above: the list view of many student portals. */
  function fromSections(page) {
    const lines = linesOf(page.bits), found = [];
    found.missed = [];
    const heads = lines.map((l, i) => ({ i, kinds: l.map((b) => headingOf(b.text)) })).filter(({ kinds }) => kinds.filter(Boolean).length > 1 && kinds.some((k) => /^(schedule|time|days)$/.test(k)) && !kinds.includes('title'));
    if (heads.length < 2 || heads.some((h) => !h.i)) return [];
    heads.forEach(({ i, kinds }, k) => {
      const name = describe([lines[i - 1].map((b) => b.text).join(' ')]), row = lines[i];
      if (!name.subject || !/[A-Za-z]{3}/.test(name.subject)) return;
      // A text belongs to the heading that starts where it starts.
      const kindOf = (b) => kinds[row.reduce((best, h, n) => (Math.abs(h.x0 - b.x0) < Math.abs(row[best].x0 - b.x0) ? n : best), 0)];
      for (const line of lines.slice(i + 1, k < heads.length - 1 ? heads[k + 1].i - 1 : lines.length)) {
        const get = (kind) => tidy(line.filter((b) => kindOf(b) === kind).map((b) => b.text).join(' ')), said = columnSchedule([get('days'), get('time'), get('schedule')].filter(Boolean).join(' ')), slots = pairUp(said).filter((s) => s.days.length);
        for (const s of slots) found.push({ subject: name.subject, code: name.code, room: get('room') || tidy(s.room), teacher: get('teacher'), days: s.days, start: s.start, end: s.end, sure: !s.guess && Math.min(...[...lines[i - 1], ...line].map((b) => b.sure)) >= 50 });
        const time = (said.find((p) => p.time) || {}).time;
        if (!slots.length && (time || said.some((p) => p.days))) found.missed.push({ subject: name.subject, days: said.flatMap((p) => p.days || []), ...(time && !time.guess && { start: time.start, end: time.end, room: get('room') }) });
      }
    });
    return found;
  }

  /** One class on every line: "Calculus 1 MWF 8:00-9:00 AM Rm 402". */
  function fromLines(page) {
    const found = [];
    found.missed = [];
    // Far apart on a line are the columns of a table whose headings could not be read: code, name, units.
    const when = (b) => dayOf(b) || daysOf(b) || takeTimes(b.text, true).times.length > 0 || SINGLE.test(mendTimes(b.text, true));
    for (const line of linesOf(page.bits)) {
      const text = line.map((b, k) => (k && b.x0 - line[k - 1].x1 > page.tall * 1.5 && !when(b) && !when(line[k - 1]) ? `\u00b7 ${b.text}` : b.text)).join(' '), parts = readSchedule(text), slots = pairUp(parts).filter((s) => s.days.length);
      if (!slots.length && (blurred(text) || lonely(text)) && parts.some((p) => p.days)) found.missed.push({ subject: tidy(parts.slice(0, parts.findIndex((p) => p.days)).map((p) => unblurred(p.text || '')).join(' ')), days: [...new Set(parts.flatMap((p) => p.days || []))] });
      if (!slots.length || (slots.length > 1 && namesIn(parts) > 1)) continue;
      const first = parts.findIndex((p) => p.days || p.time), before = parts.slice(0, first).map((p) => p.text).join(' ');
      const after = parts.slice(first).filter((p) => p.text).map((p) => p.text);
      const ahead = tidy(before.replace(/^\s*(?:\d{1,2}[.)]?|\d{4,7})\s+(?=[A-Za-z])/, '').replace(/\s(\d\.\d|\d(\.\d)?\s*units?)$/i, '')), name = ahead || tidy(after.shift() || '');
      if (!name || BREAK.test(name)) continue;
      const unnamed = !ahead && isHard(page) && (PLACE.test(name) || ROOM_CODE.test(name)); // its name was not read: this is the room
      for (const s of slots) {
        const d = describe([name, '', tidy(s.room && before ? s.room : after.join(' '))]);
        found.push({ ...d, days: s.days, start: s.start, end: s.end, sure: !unnamed && !s.guess && Math.min(...line.map((b) => b.sure)) >= 55 });
      }
    }
    return found;
  }

  /* ------------------------------------------------------------------ */
  /* Tidying the result                                                  */
  /* ------------------------------------------------------------------ */

  const KEEP_CAPS = /^(MAPEH|PATHFIT|NSTP|CWTS|ROTC|COMP|STEM|ABM|HUMSS|GAS|TLE|EPP|ESP|ICT|AP|PE|MTB|CLE|HELE|HOPE|TVL|UTS|STS|TCW|OJT|DRRR|[IVX]+)$/;
  const SMALL = /^(of|the|in|and|to|for|on|at|sa|ng|ang|a|an|with|as)$/i;

  /** "MATHEMATICS IN THE MODERN WORLD" is easier to read as a name than as a shout. */
  function calm(name) {
    if (name !== name.toUpperCase() || !/[A-Z]{5}/.test(name)) return name;
    return name.split(' ').map((w, i) => (KEEP_CAPS.test(w.replace(/[^A-Z]/g, '')) || /\d/.test(w) || (/[^AEIOUY\W]{5}/.test(w) && !isKnown(w)) || (w.length < 4 && !SMALL.test(w)) ? w : i && SMALL.test(w) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[-/(])[a-zñ]/g, (c) => c.toUpperCase()))).join(' ');
  }

  // Subjects whose last letter is really a grade level: "APS" next to "ENGLISH 9" is "AP 9".
  const SHORT = 'AP|TLE|ESP|EPP|MAPEH|PE|ICT|CLE|MTB|HELE|MATH|SCIENCE|ENGLISH|FILIPINO|MATHEMATICS|MUSIC|ARTS|HEALTH|STAT|CHEM|PHYS|HIST|BIO';
  function mendGrades(found) {
    const ends = found.map((c) => (c.subject.match(/^[A-Za-z .]+\s?(\d{1,2})$/) || [])[1]).filter(Boolean), count = (e) => ends.filter((o) => o === e).length, grade = [...ends].sort((a, b) => count(b) - count(a))[0];
    const level = count(grade) >= Math.max(2, found.length * 0.25) ? grade : null;
    for (const c of found) {
      c.subject = c.subject.replace(new RegExp(`^(${SHORT})(\\d{1,2})$`, 'i'), '$1 $2');
      const m = level && level.length === 1 && c.subject.match(new RegExp(`^(${SHORT})\\s?([SsBgq&$OoZz]|\\d?[Ss])$`));
      if (m) c.subject = `${m[1]} ${level}`;
      // "PE &" next to "PE 4".
      const sign = c.subject.match(/^(.*[A-Za-z])\s?[&$§?]$/), like = sign && [...new Set(found.map((o) => o.subject).filter((s) => s.replace(/\s?\d$/, '') === sign[1] && s !== sign[1]))];
      if (like && like.length === 1) c.subject = like[0];
    }
  }

  /** The same subject read two ways becomes one. */
  function unite(found) {
    const names = new Map(), to = new Map(), plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const c of found) {
      const k = plain(c.subject), e = names.get(k) || { text: c.subject, n: 0, sure: 0 };
      e.n++; if (c.sure) e.sure++;
      if (c.subject.length > e.text.length) e.text = c.subject;
      names.set(k, e);
    }
    const list = [...names].sort((a, b) => b[1].n - a[1].n || isKnown(b[0]) - isKnown(a[0]) || b[1].sure - a[1].sure);
    list.forEach(([k, e], i) => {
      const same = list.slice(0, i).find(([o]) => distance(k, o) <= (k.length > 7 ? 1.4 : k.length > 2 && o.length > 3 && isKnown(o) && !isKnown(k) ? 1 : 0.5));
      to.set(k, same ? to.get(same[0]) : e.text);
    });
    for (const c of found) c.subject = to.get(plain(c.subject));
    // "B10S" beside "B105": the one with more digits is the room.
    const digits = (s) => s.replace(/\D/g, '').length;
    for (const c of found) {
      if (/^[a-z]{1,3}-?\d/.test(c.room)) c.room = c.room.toUpperCase();
      c.room = c.room.replace(/^([a-z])([a-z]{3,})\s?(?=\d)/, (_, first, rest) => `${first.toUpperCase()}${rest} `);
      const other = c.room && found.find((o) => o.room !== c.room && o.room[0] === c.room[0] && digits(o.room) > digits(c.room) && distance(o.room, c.room) <= 0.5);
      if (other) c.room = other.room;
    }
    // "14" beside "ED 12" and "ED 15".
    const parts = [...new Set(found.map((c) => c.room))].map((r) => r.match(/^([A-Z]{2,5}[ -]?)(\d{1,4})$/)).filter(Boolean), bare = [...new Set(found.map((c) => c.room).filter((r) => /^\d{1,4}$/.test(r)))];
    if (parts.length > 1 && bare.length === 1 && parts.every((m) => m[1] === parts[0][1] && m[2].length === bare[0].length)) for (const c of found) if (c.room === bare[0]) c.room = parts[0][1] + c.room;
    // "R 108" beside "Room 108".
    for (const c of found) { const number = (c.room.match(/^r[o0a-z]{0,3}\.?\s?(\d+[A-Z]?)$/i) || [])[1], full = number && found.find((o) => new RegExp(`^(room|rm\\.?) ${number}$`, 'i').test(o.room)); if (full && !/^(room|rm)/i.test(c.room)) c.room = full.room; }
    const rooms = [...new Set(found.map((c) => c.room).filter((r) => /\d{3}/.test(r)))], lettered = rooms.filter((r) => /^[A-Z]{1,2}\d{3}$/.test(r)).length;
    if (lettered > 1 && lettered >= (rooms.length - 1) * 0.6) for (const c of found) if (/^[5862]\d{3}$/.test(c.room)) c.room = { 5: 'S', 8: 'B', 6: 'G', 2: 'Z' }[c.room[0]] + c.room.slice(1);
    // A teacher's name read in two ways: the one that is there more often.
    const times = (name) => found.filter((o) => o.teacher === name).length;
    for (const c of found) {
      const other = c.teacher.length > 4 && found.find((o) => o.teacher !== c.teacher && times(o.teacher) > times(c.teacher) && distance(o.teacher, c.teacher) <= Math.max(1, c.teacher.length * 0.12));
      if (other) c.teacher = other.teacher;
    }
  }

  /** The letters of course codes, which are no unknown words. */
  const LETTERS = new Set('math emath stat stats chem biochem phys hist engl engr fili fildis psyc psych soci socio socsci polsci econ acct acctg comp prog elec lite comm purcom mgmt mktg biol envi crim nurs educ profed phil theo humss cmsc info agri arch anat pharm medt entrep thes prac semi tech gened'.split(' '));

  const NAMED = new Set(Isk.SUBJECT_NAMES.flatMap((n) => n.toLowerCase().split(/[^a-zñ']+/)));

  /** "Araling Palipaam" is close to a name that many schools have, and to no other. The number after it stays. */
  const commonName = (subject, share) => {
    const [, name, rest] = subject.match(/^(.*?)((?:[\s-]*\(?(?:\d{1,2}|[IVX]{1,4})\)?)?)$/), most = (n) => Math.max(n.length, name.length) * share;
    if (name.length < 9) return null;
    const near = Isk.SUBJECT_NAMES.filter((n) => Math.abs(n.length - name.length) <= most(n)).map((n) => [distance(n, name), n]).filter(([d, n]) => d <= most(n)).sort((a, b) => a[0] - b[0]);
    return near.length && near[0][0] > 0 && (near.length < 2 || near[1][0] - near[0][0] >= 1) ? near[0][1] + rest : null;
  };

  /** Classes on different days explain each other: the same room at the same time is the same
   *  subject, and the same subject at the same time ends at the same time. A picture that is `hard` to read needs a closer look. */
  function compare(found, hard) {
    const clear = (c) => hasKnown(c.subject) || CODE.test(c.subject), elsewhere = (o, c) => o !== c && !o.days.some((d) => c.days.includes(d));
    const odd = (s) => /\([^)]*$|^[^(]*\)/.test(s) || s.split(/\s+/).some((w) => /^(?:[A-Z]\d|\d+[A-Za-z]{2,}|[A-Za-z]+\d+[A-Za-z]+\d*)$/.test(w) && !/^\d(?:D|st|nd|rd|th)$/i.test(w)); // "E3 ROTC", "Chemistry Lab 2)"
    const strange = (s) => odd(s) || s.split(/[^A-Za-zñÑ']+/).some((w) => w.length > 3 && !/^[IVX]+$/.test(w) && !LETTERS.has(w.toLowerCase()) && !NAMED.has(w.toLowerCase()) && ![w, `${w}s`, w.replace(/s$/i, ''), w.replace(/ies$/i, 'y')].some(isKnown));
    if (hard) for (const c of found) {
      // "FBpino" at the hour that has "Filipino" two days before.
      const twinned = strange(c.subject) && found.find((o) => elsewhere(o, c) && o.start === c.start && o.end === c.end && !strange(o.subject) && hasKnown(o.subject) && o.subject[0].toLowerCase() === c.subject[0].toLowerCase() && distance(o.subject, c.subject) <= Math.max(o.subject.length, c.subject.length) * 0.45);
      if (twinned) c.subject = twinned.subject;
      const common = !twinned && (strange(c.subject) ? commonName(c.subject, 0.24) : !c.sure && commonName(c.subject, 0.16));
      if (twinned || strange(c.subject)) c.sure = false;
      if (common) c.subject = c.subject === c.subject.toUpperCase() ? common.toUpperCase() : common;
    }
    // "SIA 101" and "STAT 101" at the same hour in the same room: one of the two is misread.
    if (hard) for (const c of found) for (const o of found) {
      if (elsewhere(o, c) && o.start === c.start && o.end === c.end && o.room === c.room && o.subject !== c.subject && distance(o.subject, c.subject) <= Math.max(o.subject.length, c.subject.length) * 0.3) c.sure = o.sure = false;
    }
    for (const c of found) {
      const twinned = !clear(c) && /\d{2}/.test(c.room) && found.find((o) => o !== c && clear(o) && o.room === c.room && o.start === c.start && !o.days.some((d) => c.days.includes(d)));
      if (twinned) { c.subject = twinned.subject; c.sure = false; }
    }
    const round = (t) => (t % 30 === 0 ? 0 : t % 15 === 0 ? 1 : 2);
    for (const c of found) for (const side of ['start', 'end']) {
      const other = side === 'end' ? 'start' : 'end', twinned = found.find((o) => o.subject === c.subject && o[other] === c[other] && Math.abs(o[side] - c[side]) <= 15 && round(o[side]) < round(c[side]));
      if (twinned) c[side] = twinned[side];
      // It ends together with the one on another day, but starts at another time: one of the two is misread.
      else if (hard && side === 'start' && found.some((o) => elsewhere(o, c) && o.subject === c.subject && o.end === c.end && o.start !== c.start)) c.sure = false;
    }
  }

  /** One short code for each subject, for places too narrow for its name. */
  function codes(found) {
    const seen = new Map();
    for (const c of found) {
      const code = tidy(c.code || '').toUpperCase();
      if (/^(?=.*\d)[A-Z][A-Z0-9 .&/-]{1,13}$/.test(code) && code !== c.subject.toUpperCase()) seen.set(c.subject, [...(seen.get(c.subject) || []), code]);
    }
    const often = (list) => list.reduce((a, b) => (list.filter((x) => x === b).length > list.filter((x) => x === a).length ? b : a));
    for (const c of found) c.code = seen.has(c.subject) ? often(seen.get(c.subject)) : '';
  }

  /** "REYES. A" is "REYES, A.", and "Mr.uy" is "Mr. Uy". */
  const person = (name) => name.replace(/^(mrs|mr|ms|dra|dr|engr|prof|atty|sir|gng|bb|capt|sgt)(?:([.:,;])\s*|\s+)([a-z])/i, (_, title, dot, first) => `${title}${/^sir$/i.test(title) && dot !== '.' ? '' : '.'} ${first.toUpperCase()}`).replace(/^([A-Z][A-Za-z\u00f1\u00d1'\u2019-]{2,}(?: [A-Z][A-Za-z\u00f1\u00d1'\u2019-]+)?)[.,] ?([A-Z])\.?$/, (whole, last, first) => (/^(?:engr|prof|atty|miss|mrs|dra)$/i.test(last) ? whole : `${last}, ${first}.`));

  /** "SCio4" is "SC104": small letters that stand among the digits of a room. "Room: TBA" is "TBA", and "DOJ0" is "DOJO". */
  const mendRoom = (room) => room.replace(/^(?:room|rm|venue|location|classroom)\s*[:=]\s*(?=[A-Za-z])/i, '').replace(/^(room|rm)\s*[:=]\s*(?=\d)/i, '$1 ').replace(/^[A-Z0]{3,}$/, (word) => (PLACE.test(word.replace(/0/g, 'O')) ? word.replace(/0/g, 'O') : word)).replace(/^(?:lec|[jl]ec|lab|tab)\.?\s+(?=(?:[A-Za-z]{2,}))/i, '').replace(/^[A-Za-z]{2,3}\.?\s+(?=online\b)/i, '').replace(/^(?:l[ao0]|[lti1|][ao0]b)\s(?=\d{1,2}$)/i, 'Lab ').replace(/^([A-Z]{1,4})([ -]?)((?=[a-zA-Z|]*\d)[\dilo|O]{3,4})$/, (_, letters, gap, number) => `${letters}${gap}${number.replace(/[il|]/g, '1').replace(/[oO]/g, '0')}`);

  /** Shortened at a word. */
  const cap = (s, n = 60) => (s.length <= n ? s : tidy(s.slice(0, n + 1).replace(/\s+\S*$/, '')) || s.slice(0, n));

  /** Is this writing hard to read: blurry, or tiny? */
  const isHard = (page) => isBlurry(page) || page.tall / (page.scale || 1) < 8.5;

  /** Signs that no name has: a piece of it was not read. */
  const stained = (s) => /["\u201c\u201d]/.test(s) || s.split(' ').some((w) => /^[^\w\s()]{2,}$/.test(w) && !/^[-\u2013\u2014&/+]+$/.test(w));

  /** One digit more or less is another subject: such a code has to be read well. */
  const isCode = (s) => /^[A-Z]{1,6}[ -]?\d{1,4}[A-Z]?$/.test(s), plainly = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  function finish(found, page) {
    const hard = isHard(page), doubts = new Set(hard ? page.bits.filter((b) => b.sure < 85 && isCode(b.text)).map((b) => plainly(b.text)) : []);
    const good = found.filter((c) => (c.coded || /[A-Za-z]{2}/.test(c.subject)) && c.days.length && c.end > c.start && !isBreak(c.subject));
    for (const c of good) { c.subject = cap(tidy(mendWords(c.subject))).replace(/^[a-z]/, (l) => l.toUpperCase()); c.room = mendRoom(cap(tidy(c.room))); c.teacher = person(cap(tidy(c.teacher))); if (!/[A-Za-z]{3}|\d|^[A-Z]{2,}$/.test(c.room)) c.room = ''; }
    // A time in a name was not meant to be there: something beside it could not be read.
    for (const c of good) { const name = tidy(c.subject.replace(/\s+\d{1,2}:[0-5]\d(?!\d).*$/, '')); if (name !== c.subject && hasKnown(name)) { c.subject = name; c.sure = false; } }
    for (const c of good) if (c.end - c.start >= 300 || c.end - c.start < 20 || c.start < 360 || c.start >= 1200 || stained(c.subject)) c.sure = false; // so long, so short, so early or so late is rare
    for (const c of good) if (doubts.has(plainly(c.subject))) c.sure = false;
    mendGrades(good);
    unite(good);
    compare(good, hard);
    good.forEach((c) => { c.subject = calm(c.subject); c.room = c.room.replace(/^l[a-hj-z0]b(?=\s?\d|\s[A-Z]\b|$)/i, 'Lab'); });
    codes(good);

    // The same subject again right after is one longer class; the same time on other days is one class too.
    good.sort((a, b) => a.start - b.start);
    const same = (a, b) => a.subject === b.subject && a.room === b.room && (a.teacher === b.teacher || !a.teacher || !b.teacher), joined = [], out = [];
    for (const c of good.flatMap((g) => g.days.map((d) => ({ ...g, days: [d] })))) {
      const before = joined.find((j) => same(j, c) && j.days[0] === c.days[0] && c.start <= j.end && c.start >= j.start);
      if (before) { before.end = Math.max(before.end, c.end); before.sure = before.sure && c.sure; } else joined.push(c);
    }
    for (const c of joined) {
      const twinned = out.find((o) => same(o, c) && o.start === c.start && o.end === c.end && !o.days.includes(c.days[0]));
      if (twinned) { twinned.days.push(...c.days); twinned.sure = twinned.sure && c.sure; twinned.teacher = twinned.teacher || c.teacher; } else out.push({ ...c, days: [...c.days] });
    }
    out.forEach((c) => c.days.sort((a, b) => inWeek(a) - inWeek(b)));
    return out.sort((a, b) => inWeek(a.days[0]) - inWeek(b.days[0]) || a.start - b.start)
      .map(({ subject, code, room, teacher, days, start, end, sure }) => ({ subject, code, room, teacher, days, start: Isk.clock(start), end: Isk.clock(Math.min(end, 1439)), sure: Boolean(sure) }));
  }

  /** Could one name be a misreading of the other? */
  Isk.looksLike = (a, b) => distance(a, b) <= Math.max(0.9, Math.max(a.length, b.length) * 0.12);

  /** Tables side by side, each with its own headings, are pages of their own. */
  function strips(page) {
    const cuts = [], heads = [];
    for (const line of linesOf(page.bits)) {
      const named = line.map((bit) => ({ bit, kind: headingOf(bit.text) })).filter((h) => h.kind), kinds = new Set(named.map((h) => h.kind));
      if (!named.length || !/^(time|days|schedule)$/.test(named[0].kind) && !(kinds.size > 1 && ['time', 'days', 'schedule'].some((k) => kinds.has(k)))) continue;
      // The first heading comes again, and each part says when: a second table starts there.
      const when = (list) => list.some((h) => /^(time|days|schedule|start)$/.test(h.kind));
      let start = 0;
      named.forEach((h, i) => { if (i && h.kind === named[0].kind && when(named.slice(start, i)) && when(named.slice(i)) && line.some((b) => b.x0 > h.bit.x1)) { heads.push({ line: named.slice(start, i), first: named[start].bit }); start = i; } });
      heads.push({ line: named.slice(start), first: named[start].bit, x1: line[line.length - 1].x1 });
    }
    heads.sort((a, b) => a.first.x0 - b.first.x0);
    heads.forEach((h, i) => {
      const before = heads[i - 1], last = before && before.line[before.line.length - 1].bit;
      if (!before || h.first.x0 < last.x1 + page.tall || Math.abs(midY(h.first) - midY(before.first)) > page.tall * 8) return;
      // The widest empty stretch between the two.
      const y = Math.min(h.first.y0, before.first.y0), below = page.bits.filter((b) => b.y0 >= y - 1 && b.x1 > last.x0 && b.x0 <= h.first.x0).sort((a, b) => a.x0 - b.x0);
      let reach = last.x1, gap = 0, cut = 0;
      for (const b of below) { if (b.x0 - reach > gap) { gap = b.x0 - reach; cut = (b.x0 + reach) / 2; } reach = Math.max(reach, b.x1); }
      const box = page.box(h.first);
      if (box && box.x0 > last.x1) cut = box.x0 - 1;
      if (cut) cuts.push(cut);
    });
    if (!cuts.length) return [page];
    const at = (x) => cuts.filter((c) => x > c).length;
    return Array.from({ length: cuts.length + 1 }, (_, i) => withCells({ ...page, bits: page.bits.filter((b) => at(midX(b)) === i), cells: page.cells.filter((c) => at(midX(c)) === i) }));
  }

  // A good reading has many classes, each with a name, never two at the same time, and no subject where the room or the teacher should be.
  const other = (s) => (!s ? 0 : WHOLE.test(tidy(s)) ? -0.4 : 0.1), named = (s) => /[A-Za-z]{2}/.test(s) && s.length < 90 && !/^(room|rm|venue)\b/i.test(s);
  const worth = (list) => list.reduce((sum, c, i) => sum + 1 + (c.days.length - 1) * 0.15 + other(c.room) + other(c.teacher) - (named(c.subject) ? 0 : 0.9)
    - (list.slice(0, i).some((o) => o.start < c.end && c.start < o.end && o.subject !== c.subject && o.days.some((d) => c.days.includes(d))) ? 0.7 : 0), 0);

  /** A blurry page without the pieces of which hardly a letter was clear and no word is known: something stands there, but nobody
   *  can say what. (In a table they still tell where a column is.) */
  function readable(page) {
    const lost = isBlurry(page) ? page.bits.filter((b) => b.sure < 20 && !hasKnown(b.text) && !daysOf(b) && !CODE.test(b.text) && !/\d\D{0,3}\d\D{0,3}\d/.test(b.text)) : [];
    return lost.length ? withCells({ ...page, bits: page.bits.filter((b) => !lost.includes(b)), blind: [...(page.blind || []), ...lost] }) : page;
  }

  /** The layout that explains a page best, and the classes it gives. */
  function look(whole) {
    const best = (tries) => tries.reduce((a, b) => (worth(b[1]) > worth(a[1]) ? b : a));
    const sections = fromSections(whole);
    if (sections.length + (sections.missed || []).length > 1) return ['sections', sections];
    const page = readable(whole), table = ['table', fromTable(whole)], grid = best([['grid', fromGrid(page, false)], ['grid', fromGrid(turn(page), true)]]), fields = ['fields', fromFields(page)];
    // Labels say what is what, and so does a table with headings: safer guesses than the rest. Loose
    // lists only when the page has no clear structure: they would misread one.
    if (worth(fields[1]) > Math.max(worth(table[1]), worth(grid[1])) * 0.6) return fields;
    if (worth(table[1]) > worth(grid[1]) * 0.4) return table;
    // Day names below each other can look like the side of a grid. A list that finds far more is right.
    const list = best([fromLines(page), fromDays(page), fromDays(page, true), fromCards(page, framed(page)), ...[1.1, 1.5, 2, 3].map((near) => fromCards(page, clusters(page, page.bits, near, undefined, 1.6))), fromNotes(page), ...[0, 1, 2].map((above) => fromRecords(page, above))].map((l) => ['list', l]));
    if (grid[1].length || list[1].length) return grid[1].length && worth(list[1]) < worth(grid[1]) * 1.6 ? grid : list;
    // Not one time could be read. Then the names say what is missing.
    const names = (tried) => (tried[1].missed || []).length;
    return [table, grid, fields, list].reduce((a, b) => (names(b) > names(a) ? b : a));
  }

  /** For a schedule that only says when classes start. Each one lasts until the next, or as long as classes on so many days usually do. */
  function untilNext(page) {
    const lone = new RegExp(SINGLE.source, 'gi'), all = [], heads = page.bits.filter((b) => daysOf(b));
    let pairs = 0;
    for (const line of linesOf(page.bits)) {
      const days = new Set(readSchedule(line.map((b) => b.text).join(' ')).flatMap((p) => p.days || [])).size, own = [];
      for (const bit of line) if (!takeTimes(bit.text, true).times.length) for (const m of mendTimes(bit.text, true).matchAll(lone)) { const t = settle([m[2], m[3], m[4] || m[5]]); if (t) own.push({ bit, start: t.start }); }
      own.forEach((t, i) => { const o = own[i + 1]; t.beside = o && (days || o.bit === t.bit) ? o : null; t.days = own.length === 1 ? days : 0; }); // without a day in the line, the next time beside it is another day's
      all.push(...own);
      pairs += own.filter((t, i) => own[i + 1] && own[i + 1].bit !== t.bit && own[i + 1].bit.x0 - t.bit.x1 < page.tall * 2 && own[i + 1].start > t.start).length;
    }
    // "9:00 AM   10:30 AM" on most lines: the dash between them was not read, so these are no starts.
    if (isBlurry(page) && pairs * 2 > all.length * 0.6) return null;
    // A message app shows times too, but not such round ones.
    if (all.length < 3 || all.filter((t) => t.start % 5 === 0).length < all.length * 0.8) return null;
    const after = (t, o) => (o && o.start - t.start >= 20 && o.start - t.start <= 180 ? o.start - t.start : 0);
    for (const t of all) {
      const under = all.filter((o) => midY(o.bit) > t.bit.y1 && overlap(o.bit.x0, o.bit.x1, t.bit.x0, t.bit.x1) > 0).sort((a, b) => midY(a.bit) - midY(b.bit))[0];
      if (!t.days) t.long = after(t, t.beside) || (!t.beside && !heads.some((h) => under && midY(h) > midY(t.bit) && midY(h) < midY(under.bit)) && after(t, under)) || 0;
    }
    const known = all.map((t) => t.long).filter((v) => v >= 40), usual = known.length ? Math.min(...known) : 60; // the shortest: the others may have a break after them
    const bits = page.bits.map((bit) => {
      const own = all.filter((t) => t.bit === bit);
      if (!own.length) return bit;
      const text = mendTimes(bit.text, true).replace(lone, (whole, lead) => { const t = own.shift(); return t ? `${lead}${Isk.clock(t.start)}-${Isk.clock(t.start + (t.long || (t.days === 2 ? 90 : t.days ? 60 : usual)))}` : whole; }), step = wide(bit) / text.length;
      return { ...bit, text, others: [], words: [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: bit.x0 + m.index * step, x1: bit.x0 + (m.index + m[0].length) * step })) };
    });
    const classes = finish(look(withCells({ ...page, bits }))[1], page);
    return classes.filter((c) => hasKnown(c.subject) || CODE.test(c.subject)).length >= Math.max(2, classes.length * 0.5) ? classes.map((c) => ({ ...c, sure: false })) : null;
  }

  /** Classes of which something could not be read, as far as they are not there after all: the time (a name and maybe days), the days
   *  (a name and a time), or the name (days and a time). */
  function without(missed, classes) {
    const out = [];
    for (const m of missed || []) {
      if (!m.subject) {
        const start = Isk.clock(m.start), end = Isk.clock(m.end), days = m.days.filter((d) => m.end > m.start && ![...classes, ...out.filter((o) => o.start)].some((c) => c.days.includes(d) && c.start < end && start < c.end));
        const twin = out.find((o) => !o.subject && o.start === start && o.end === end); // most classes meet twice a week
        if (twin) twin.days = [...twin.days, ...days].sort(); else if (days.length) out.push({ subject: '', days, start, end, room: mendRoom(cap(tidy(m.room || ''))) });
        continue;
      }
      const subject = calm(cap(tidy(mendWords(m.subject)))).replace(/^[a-z]/, (l) => l.toUpperCase()), days = m.days.filter((d) => !classes.some((c) => c.days.includes(d) && Isk.looksLike(c.subject, subject)));
      if (!(hasKnown(subject) || CODE.test(subject)) || isBreak(subject) || dayOf({ text: subject }) || (m.days.length ? !days.length : classes.some((c) => Isk.looksLike(c.subject, subject)))) continue;
      const same = out.find((o) => Isk.looksLike(o.subject, subject));
      if (same) same.days = [...new Set([...same.days, ...days])].sort();
      else out.push({ subject, days, ...(m.end > m.start && !days.length && { start: Isk.clock(m.start), end: Isk.clock(m.end), room: mendRoom(cap(tidy(m.room || ''))) }) });
    }
    return out.slice(0, 12);
  }

  /** Every class in a picture of a schedule, and what is known of those that cannot be read fully. */
  Isk.readTimetable = function (page) {
    const p = open(page), parts = strips(p), one = look(p);
    if (parts.length > 1) {
      const each = parts.map(look), all = each.flatMap((e) => e[1]);
      if (worth(all) >= worth(one[1])) { const classes = finish(all, p); return { layout: `${each[0][0]} x${parts.length}`, classes, missed: without(each.flatMap((e) => e[1].missed || []), classes) }; }
    }
    const classes = finish(one[1], p), many = (list) => list.reduce((n, c) => n + c.days.length, 0), alone = p.bits.filter((b) => SINGLE.test(mendTimes(b.text)) && !takeTimes(b.text).times.length).length;
    const starts = many(classes) < Math.max(2, alone * 0.6) && untilNext(p), found = many(classes) + many((one[1].missed || []).filter((m) => m.end));
    return starts && many(starts) > found * 1.3 ? { layout: 'starts', classes: starts, missed: [] } : { layout: one[0], classes, missed: without(one[1].missed, classes) };
  };
})(globalThis.Isk = globalThis.Isk || {});
