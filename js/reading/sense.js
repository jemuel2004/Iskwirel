/* Makes words out of the letter chances of js/reading/letters.js. In a blurry line "8:30" and
 * "0:30" can look the same, but only one of them is a time. So the likeliest line of real
 * times, days, codes and known words is looked for, and other letters stay possible. For the
 * page of a lesson, the known words are those of the English language.
 *
 * It also says how sure it is. For a time, every time that it could be is compared with what
 * was seen. "Sure" then really is: a wrong time that looks right would be worse than a gap.
 * This runs in the same worker as letters.js, from its own source text.
 */
(function (Isk) {
  'use strict';

  Isk.senseTools = function (tools) {
    // What speaks against each thing before anything is seen, like the logarithm of how rare it is.
    const COST = { word: 6.46, letter: 3.49, capital: 3.89, digit: 1.93, sign: 4.5, start: 3.46, space: 0.7, dash: 1.6, mark: 3.6, twice: 4, lone: 3, mixed: 8 };
    const WEIGHT = 0.55, SHARP = 1.11, BONUS = 1.05; // how much that counts, how much the letters count, and what each letter is worth
    const LEAST = 1e-4, KEEP = 48;                   // letters less likely than this are passed over; so many lines are followed at a time
    const NAMED = 0.55;                              // from here on a name counts as read for sure

    /* ---------- What a schedule says ---------- */

    const LITTLE = 'of and in the for to with on at ng sa mga';
    const LABELS = 'subject subjects code course title description descriptive units unit time day days room section instructor teacher faculty professor schedule semester lunch break vacant bachelor department college lec lab program enrolled class total name year elective breakfast homework consultation asynchronous synchronous assessment portfolio preparation submission output homeroom activities learning task free time week online modular';
    const NAMES = 'monday tuesday wednesday thursday friday saturday sunday';
    const MONTHS = 'january february march april may june july august september october november december';
    const DAYS = {
      M: 4, T: 4, W: 4, F: 4, S: 4.3, TH: 4.2, Th: 4.6, Su: 6, MTH: 4, MTh: 4.8, TF: 4, WF: 4.6, MW: 4.2, MWF: 4, TTH: 4, TTh: 4.6, WS: 5, MF: 5, FS: 5.5, MT: 5.5, THS: 5.5, ThS: 6, WTH: 5.5, WTh: 6,
      Daily: 5.2, DAILY: 5.6, daily: 7, Everyday: 7, MoWe: 6, TuTh: 6, MoWeFr: 6, TuThFr: 7, MoTuWeThFr: 7, MoTuWeTh: 7.5, WeFr: 7, MoTh: 7, TuFr: 7, Mo: 6.2, Tu: 6.2, We: 6.2, Fr: 6.2, Sa: 6.2,
      MTWTHF: 5.5, MTWThF: 6, MTWTH: 6, MTWTh: 6.5, TWTHF: 6.5, THF: 6, ThF: 6.5, TTHS: 6, TTHF: 6.5, SAT: 4.8, SUN: 5, MTW: 6, TW: 6, Tues: 6, Thurs: 6, Thur: 6, 'Tues.': 6, 'Thurs.': 6,
    };
    const CODES = 'IT CS IS CC GE GEC GEE MATH ENG FIL PE NSTP CWTS ROTC PATHFIT SOCSCI HIST CHEM BIO PHYS STAT ACCTG BA MGT MKTG FIN ECON HRM TM HM EDUC PROFED ED CRIM NCM NUR ANAT CE EE ME ECE CPE ES ALG RIZAL LIT ART HUM SCI TLE ICT CAPSTONE ELEC EL BSIT BSCS BSBA BSED BEED ITE ITP CIS CSC COMP PROG NET DBMS HCI SIA OJT AY SY ENGL BIOL PSYC PSYCH PHIL SOC ACCT MUS MKT GEO COMM THEO POLSCI LTS TCW UTS STS RPH MMW PURCOM AAP ETHICS FILDIS';
    const PLACES = {
      TBA: 3, 'T.B.A.': 7, Online: 5, ONLINE: 5, RM: 4.5, Rm: 5, 'Rm.': 5.5, Room: 4.5, ROOM: 4.8, LAB: 5, Lab: 5, Comlab: 5.5, ComLab: 6, COMLAB: 5.5, GYM: 5.5, Gym: 5.5, AVR: 5.5,
      Prof: 6, 'Prof.': 5.5, 'Mr.': 5.5, 'Ms.': 5.5, 'Mrs.': 6, 'Dr.': 5.5, 'Engr.': 6, 'MR.': 6, 'MS.': 6, 'DR.': 6, II: 5, III: 6, IV: 6, I: 5, '2D': 7, '3D': 7, '2D/3D': 7, '1st': 6, '2nd': 6, '3rd': 6, '4th': 6, '1ST': 7, '2ND': 7, '3RD': 7, '4TH': 7,
    };
    // Classes start on the hour or at half past, sometimes at a quarter, rarely at ten past.
    const MINUTES = { '00': 0.7, 30: 0.9, 15: 3.6, 45: 3.6, 10: 4.2, 20: 4.2, 40: 4.2, 50: 4.2, '05': 5.2, 25: 5.2, 35: 5.2, 55: 5.2 };
    const HALVES = {
      '': 1.2, AM: 1.6, PM: 1.6, ' AM': 1.6, ' PM': 1.6, am: 2.2, pm: 2.2, ' am': 2.2, ' pm': 2.2, 'a.m.': 4, 'p.m.': 4, ' a.m.': 4, ' p.m.': 4,
      'A.M.': 4.5, 'P.M.': 4.5, ' A.M.': 4.5, ' P.M.': 4.5, A: 4.5, P: 4.5, NN: 6, ' NN': 6,
    };
    const HOURS = [9, 1.6, 1.6, 1.7, 1.8, 2, 2.6, 1.6, 1.5, 1.5, 1.4, 1.5, 2]; // 7 in the morning to 6 in the evening
    const LENGTHS = { 60: 0.5, 90: 0.6, 120: 1, 180: 1, 30: 2.5, 45: 2.5, 50: 2.5, 75: 2.5, 150: 2.5, 240: 2, 300: 2, 40: 3 };

    let root = null, nodes = 0, dayForms = [];

    /** All words that are looked for, letter by letter: a tree. `list` are the words of subjects. */
    tools.learnWords = function (list) {
      const plant = () => ({ id: ++nodes, next: new Map(), cost: Infinity, kind: '' });
      const add = (text, cost, kind) => {
        let n = root;
        for (const c of text) { let m = n.next.get(c); if (!m) n.next.set(c, m = plant()); n = m; }
        if (cost < n.cost) { n.cost = cost; n.kind = kind; }
        if (kind === 'day') dayForms.push([text, cost]);
      };
      const forms = (words, cost, kind) => { for (const w of words) { add(w[0].toUpperCase() + w.slice(1), cost, kind); add(w.toUpperCase(), cost + 0.7, kind); add(w, cost + (w.length > 3 ? 1.5 : 0.3), kind); } };
      const all = (table, kind) => { for (const [text, cost] of Object.entries(table)) add(text, cost, kind); };
      root = plant();
      dayForms = [];
      forms(list, COST.word, 'word');
      forms(LITTLE.split(' '), 4, 'word');
      forms(LABELS.split(' '), COST.word - 0.5, 'word');
      forms(MONTHS.split(' '), 6.5, 'word');
      forms(NAMES.split(' '), 4.5, 'day');
      forms(NAMES.split(' ').map((d) => d.slice(0, 3)), 4.8, 'day');
      for (const d of NAMES.split(' ')) add(`${d[0].toUpperCase()}${d.slice(1, 3)}.`, 6.5, 'day');
      all(DAYS, 'day');
      all(PLACES, 'word');
      for (const w of CODES.split(' ')) add(w, 6, 'code');
      for (let h = 1; h < 23; h++) for (const [end, form] of Object.entries(HALVES)) {
        if (h > 12 && end) continue;
        for (const [m, less] of Object.entries(MINUTES)) for (const [colon, more] of [[':', 0], ['.', 3.5]]) {
          const cost = (h > 12 ? 5 : h === 6 ? 3.6 : h > 6 && h < 12 ? 2.2 : 2.5) + less + form + more;
          add(`${h}${colon}${m}${end}`, cost, 'time');
          if (h < 10) add(`0${h}${colon}${m}${end}`, cost + 1.2, 'time');
        }
        if (end && h < 13) add(`${h}${end}`, 5.5 + form, 'time');
      }
    };

    /* ---------- What a lesson says ---------- */

    // The words that stand in every text, the most frequent first. "ng" and "mga" are in most Filipino ones.
    const OFTEN = 'the of and to in a is that it for was as with be by on are or from this at which have an were they not one all has but their there can other been if more when these will may some its also into only two time no what so than them would about such first most between many after used over then where each through how must both because his her he she you we your our who any very same being different another part during while people life called often use new made three several important within without following ang ng mga sa na ay at si ni kay para';
    let english = null;

    tools.knowsEnglish = () => Boolean(english);
    /** The list of English words inside the language file of Tesseract: a net in which every way is a word. */
    tools.openWordList = function (language) {
      const data = new DataView(language.buffer, language.byteOffset, language.byteLength), place = (part) => Number(data.getBigInt64(4 + part * 8, true)), start = place(19);
      const signs = new TextDecoder().decode(language.subarray(place(21), place(22))).split('\n'), count = Number(signs[0]), size = data.getInt32(start + 6, true), ids = new Map();
      signs.slice(1, count + 1).forEach((line, id) => { const sign = line.split(' ')[0]; if (sign.length === 1) ids.set(sign, id); });
      english = { ids, edges: new Uint32Array(new Uint8Array(language.subarray(start + 10, start + 10 + size * 8)).buffer), bits: Math.ceil(Math.log2(count + 1)), often: new Map(OFTEN.split(' ').map((w, i) => [w, 2.8 + 0.9 * Math.log(i + 1)])), costs: new Map() };
    };

    /** A place in that net, used like a part of the tree above. `edge` is the letter that led there. */
    class Place {
      constructor(edge, text) { this.edge = edge; this.id = edge + 2; this.text = text; this.kind = 'word'; }
      get next() { return this; }
      get(letter) {
        const { ids, edges, bits } = english, id = ids.get(letter), at = this.edge < 0 ? 0 : Math.floor((edges[this.edge * 2 + 1] * 4294967296 + edges[this.edge * 2]) / 2 ** (bits + 3));
        if (id === undefined || (this.edge >= 0 && !at)) return undefined;
        for (let e = at; ; e++) {
          const low = edges[e * 2];
          if ((low & ((1 << bits) - 1)) === id && !(low >>> bits & 2)) return new Place(e, this.text + letter);
          if (low >>> bits & 1) return undefined; // the last letter that can follow here
        }
      }
      get ends() { return this.edge >= 0 && (english.edges[this.edge * 2] >>> english.bits & 4) > 0; }
      /** A word that is also listed with other capitals is a common one. Nearly any two letters are in the list, so short words count little. */
      get cost() {
        if (!this.ends) return Infinity;
        const { often, costs } = english;
        if (!costs.has(this.text)) {
          const small = this.text.toLowerCase(), forms = [small, small[0].toUpperCase() + small.slice(1), small.toUpperCase()], form = forms.indexOf(this.text), common = often.get(small);
          const cost = common || Math.max(11.8 - forms.filter(isWord).length, small.length < 4 ? 10.5 : 0);
          costs.set(this.text, form < 0 ? 11.5 : cost + (common ? [0, 1.2, 2.5] : [0, 0.5, 1.5])[form]);
        }
        return costs.get(this.text);
      }
    }
    const isWord = (text) => { let p = new Place(-1, ''); for (const c of text) { p = p.get(c); if (!p) return false; } return p.ends; };

    /* ---------- From chances to words ---------- */

    // Where a line that is followed stands: in a word of the tree (the number of its node), in other letters, or between words.
    const FREE = 1e6, GAP = 2e6;
    let known = null; // what each letter costs, for the letters of the network

    function costs(letters) {
      if (known && known.letters === letters) return known;
      const free = [], gap = [], digit = [], small = [];
      for (const c of letters) {
        free.push(/[a-zñé]/.test(c) ? COST.letter : /[A-ZÑ]/.test(c) ? COST.capital : /\d/.test(c) ? COST.digit : c === ' ' ? Infinity : COST.sign);
        gap.push(c === ' ' ? COST.space : c === '-' ? COST.dash : /[/,.():&|+"#*;•]/.test(c) ? COST.mark : Infinity);
        digit.push(/\d/.test(c));
        small.push(/[a-zñé]/.test(c));
      }
      return known = { letters, free, gap, digit, small };
    }

    /** The likeliest text behind the chances of a line, and its words: [{ kind, text, begin, end, from, to }], with their letters
     *  in the text (begin, end) and their places in the line (from, to). `root` is where the known words begin. */
    function likeliest({ T, N, chance, letters }, root) {
      const { free, gap, digit, small } = costs(letters);
      let beam = new Map([[GAP, { id: GAP, node: null, last: -1, blank: 0, ink: -Infinity, text: '', words: null, from: 0 }]]);
      for (let t = 0; t < T; t++) {
        const row = t * N, now = new Map(), none = Math.log(Math.max(chance[row], 1e-9)) * SHARP, likely = [];
        for (let k = 1; k < N; k++) if (chance[row + k] > LEAST) likely.push([k - 1, Math.log(chance[row + k]) * SHARP]);
        const put = (id, node, last, score, text, words, from, isBlank) => {
          const h = now.get(id);
          if (!h) { now.set(id, { id, node, last, blank: isBlank ? score : -Infinity, ink: isBlank ? -Infinity : score, text, words, from }); return; }
          if (score > Math.max(h.blank, h.ink)) { h.text = text; h.words = words; h.from = from; }
          if (isBlank) h.blank = Math.max(h.blank, score); else h.ink = Math.max(h.ink, score);
        };
        for (const h of beam.values()) {
          const best = Math.max(h.blank, h.ink), inWord = h.id < FREE, isGap = h.id >= GAP;
          put(h.id, h.node, h.last, best + none, h.text, h.words, h.from, true);
          for (const [k, p] of likely) {
            if (k === h.last) put(h.id, h.node, k, h.ink + p, h.text, h.words, h.from, false); // the same letter, still
            const score = (k === h.last ? h.blank : best) + p + BONUS;
            if (score === -Infinity) continue;
            const text = h.text + letters[k];
            if (inWord) {
              const next = h.node.next.get(letters[k]);
              if (next) put(next.id, next, k, score, text, h.words, h.from, false);
              if (h.node.cost === Infinity) continue;
              // A word ends here. A time follows a day, a line or another time, rarely a name.
              const odd = h.node.kind === 'time' && h.words && /word|free|code/.test(h.words.kind) ? COST.lone : 0;
              const done = score - WEIGHT * (h.node.cost + odd), words = { kind: h.node.kind, from: h.from, to: t, text: h.text, before: h.words };
              if (gap[k] < Infinity) put(GAP + k, null, k, done - WEIGHT * gap[k], text, words, t, false);
              if (digit[k] && h.node.kind === 'code') put(FREE + k, null, k, done - WEIGHT * (free[k] + 0.5), text, words, t, false);
              continue;
            }
            const next = isGap && root.next.get(letters[k]);
            if (next) put(next.id, next, k, score, text, h.words, t, false);
            // Digits and small letters rarely touch: "Domingo", not "Doming0".
            const more = isGap ? COST.start : (digit[k] && small[h.last]) || (small[k] && digit[h.last]) ? COST.mixed : 0;
            if (free[k] < Infinity) put(FREE + k, null, k, score - WEIGHT * (free[k] + more), text, h.words, isGap ? t : h.from, false);
            // Two signs in a row are rare too, unlike a sign and a space.
            const twice = isGap && letters[k] !== ' ' && /[^\w\sñÑ]\s*$/.test(h.text) ? COST.twice : 0;
            if (gap[k] < Infinity) put(GAP + k, null, k, score - WEIGHT * (gap[k] + twice), text, isGap ? h.words : { kind: 'free', from: h.from, to: t, text: h.text, before: h.words }, t, false);
          }
        }
        beam = now.size > KEEP ? new Map([...now.values()].sort((a, b) => Math.max(b.blank, b.ink) - Math.max(a.blank, a.ink)).slice(0, KEEP).map((h) => [h.id, h])) : now;
      }
      let win = null, top = -Infinity;
      for (const h of beam.values()) {
        const score = Math.max(h.blank, h.ink) - (h.id < FREE ? WEIGHT * h.node.cost : 0);
        if (score > top) { top = score; win = h; }
      }
      if (!win) return { text: '', words: [] };
      const list = win.id < GAP ? [{ kind: win.id < FREE ? win.node.kind : 'free', from: win.from, to: T, text: win.text }] : [];
      for (let w = win.words; w; w = w.before) list.unshift(w);
      // Each word so far knows the text up to its end. It starts after the signs that follow the word before.
      let end = 0;
      const words = list.map(({ kind, from, to, text }) => {
        let begin = end;
        while (begin < text.length && gap[letters.indexOf(text[begin])] < Infinity) begin++;
        end = text.length;
        return { kind, begin, end, from, to, text: text.slice(begin, end) };
      });
      return { text: win.text, words };
    }

    /* ---------- How sure? ---------- */

    /** How well a line fits a text, for many texts that differ in one place: head(before), tail(after) and middle(head, text, tail). */
    function fitter({ T, N, chance, letters }) {
      // Beside the likeliest letter of each place, and none quite impossible.
      const p = new Float64Array(T * N);
      for (let t = 0; t < T; t++) {
        let most = 0;
        for (let k = 0; k < N; k++) if (chance[t * N + k] > most) most = chance[t * N + k];
        for (let k = 0; k < N; k++) p[t * N + k] = Math.max(chance[t * N + k] / most, LEAST);
      }
      const labels = (s) => [...s].map((c) => letters.indexOf(c) + 1).filter((k) => k > 0);
      /** From `state` on, also `s` is written. For each place: the chance to be on its last letter there, and to be in the gap after it. */
      const write = (state, s) => {
        let { last, gap, before } = state;
        for (const k of labels(s)) {
          const on = new Float64Array(T), off = new Float64Array(T);
          for (let t = 0; t < T; t++) {
            const from = t ? gap[t - 1] + (k !== before ? last[t - 1] : 0) + on[t - 1] : before ? 0 : 1;
            on[t] = from * p[t * N + k];
            if (t) off[t] = (off[t - 1] + on[t - 1]) * p[t * N];
          }
          last = on; gap = off; before = k;
        }
        return { last, gap, before };
      };
      const head = (s) => {
        const gap = new Float64Array(T);
        for (let t = 0, all = 1; t < T; t++) gap[t] = all *= p[t * N];
        return write({ last: new Float64Array(T), gap, before: 0 }, s);
      };
      const tail = (s) => {
        let first = new Float64Array(T + 1), gap = new Float64Array(T + 1), after = 0;
        gap[T] = 1;
        for (let t = T - 1; t >= 0; t--) gap[t] = gap[t + 1] * p[t * N];
        for (const k of labels(s).reverse()) {
          const on = new Float64Array(T + 1), off = new Float64Array(T + 1);
          for (let t = T - 1; t >= 0; t--) {
            on[t] = p[t * N + k] * (gap[t + 1] + (k !== after ? first[t + 1] : 0) + on[t + 1]);
            off[t] = p[t * N] * (on[t + 1] + off[t + 1]);
          }
          first = on; gap = off; after = k;
        }
        return { first, gap, after };
      };
      const middle = (from, s, to) => {
        const { last, before } = write(from, s);
        let sum = 0;
        for (let t = 0; t < T; t++) sum += last[t] * (to.gap[t + 1] + (before !== to.after ? to.first[t + 1] : 0));
        return sum;
      };
      return { head, tail, middle };
    }

    const TIME = /(^|[^\d:.])(0?)(\d{1,2})([:.])(\d\d)(?!\d)(\s?)([AaPp]\.?[Mm]?\.?|NN|nn)?(?![A-Za-z])/g;
    // A blurry colon can look like a 1 or like nothing. Beside another time it has to be one: "12115 - 1:45 PM".
    const colons = (text) => text
      .replace(/(^|[^\d:.])(\d{1,2})[1Il! ]([0-5][05])(\s?(?:-|to)\s?\d{1,2}[:.]\d\d)/gi, '$1$2:$3$4')
      .replace(/(\d[:.]\d\d\s?(?:[ap]\.?m\.?)?\s?(?:-|to)\s?)(\d{1,2})[1Il! ]([0-5][05])(?!\d)/gi, '$1$2:$3');
    const clock = ({ h, min, pm }) => `${h}:${String(min).padStart(2, '0')}${pm < 0 || h > 12 ? '' : pm ? ' PM' : ' AM'}`; // pm: 1 or 0, -1 when it does not say

    /** Every time in the text, compared with all that it could be: [{ begin, end, text, sure, second }]. */
    function weighTimes(fit, text) {
      const found = [];
      for (const m of text.matchAll(TIME)) {
        const begin = m.index + m[1].length, end = m.index + m[0].length, half = (m[7] || '')[0], small = half && half === half.toLowerCase();
        // "AM" and "PM" in the way it is written there.
        const ends = half ? ['a', 'p'].map((c) => m[6] + (small ? c : c.toUpperCase()) + (/^nn$/i.test(m[7]) ? (small ? 'm' : 'M') : m[7].slice(1))) : [''];
        const before = fit.head(text.slice(0, begin)), after = fit.tail(text.slice(end)), day = !half && +m[3] > 12, list = [];
        for (let h = day ? 7 : 1; h <= (half ? 12 : 22); h++) for (const [min, less] of Object.entries(MINUTES)) ends.forEach((half2, pm) => {
          let sum = fit.middle(before, `${h}${m[4]}${min}${half2}`, after) * (m[2] && h < 10 ? 0.15 : 1);
          if (h < 10) sum += fit.middle(before, `0${h}${m[4]}${min}${half2}`, after) * (m[2] ? 1 : 0.15);
          if (sum <= 0) return;
          const usual = !half || (h >= 7 && h < 12) === (pm === 0) ? 0 : h === 6 ? 1.1 : 2.9;
          list.push({ h, min: +min, pm: half ? pm : h > 12 ? 1 : -1, score: Math.log(sum) - WEIGHT * ((h > 12 ? 5.5 : HOURS[h]) + less + usual) });
        });
        list.sort((a, b) => b.score - a.score);
        if (list.length) found.push({ begin, end, list: list.slice(0, 24) });
      }
      // Two times with a line between them are the start and the end of a class.
      const minutes = (x) => (x.h % 12) * 60 + x.min + (x.pm === 1 ? 720 : 0);
      const long = (a, b) => {
        const d = minutes(b) - minutes(a), length = a.pm < 0 || b.pm < 0 ? ((d % 720) + 720) % 720 : d;
        return length <= 0 || length > 660 ? 7 : LENGTHS[length] || (length % 30 === 0 ? 3.5 : length % 15 === 0 ? 4 : 5);
      };
      for (let i = 0; i + 1 < found.length; i++) {
        const [a, b] = [found[i], found[i + 1]];
        if (!/^\s*(?:-|to)?\s*$/i.test(text.slice(a.end, b.begin))) continue;
        const pairs = a.list.flatMap((x) => b.list.map((y) => ({ x, y, score: x.score + y.score - WEIGHT * long(x, y) }))), best = pairs.reduce((p, q) => (q.score > p.score ? q : p)), share = new Map();
        for (const { x, y, score } of pairs) for (const o of [x, y]) share.set(o, (share.get(o) || 0) + Math.exp(score - best.score));
        for (const t of [a, b]) { for (const o of t.list) o.score = Math.log(share.get(o) || 1e-30); t.list.sort((p, q) => q.score - p.score); }
        a.best = best.x; b.best = best.y;
        i++;
      }
      return found.map(({ begin, end, list, best = list[0] }) => {
        const share = (o) => Math.exp(o.score - list[0].score), all = list.reduce((sum, o) => sum + share(o), 0), other = list.find((o) => clock(o) !== clock(best));
        return { begin, end, text: clock(best), sure: share(best) / all, second: other ? clock(other) : '' };
      });
    }

    /** The days that a word like "MTH", "Thu." or "TUESDAY" stands for, as one number. */
    function daysOf(word) {
      const up = word.toUpperCase().replace(/[^A-Z]/g, ''), names = NAMES.toUpperCase().split(' '), full = up.length > 2 ? names.findIndex((n) => n.startsWith(up.slice(0, 3))) : -1;
      if (full >= 0) return 1 << full;
      if (/^(?:DAILY|EVERYDAY)$/.test(up)) return 31;
      let sum = 0;
      for (const c of up.match(/SU|TH|M|T|W|F|S/g) || []) sum |= 1 << (c === 'T' && sum & 4 ? 3 : { M: 0, T: 1, W: 2, TH: 3, F: 4, S: 5, SU: 6 }[c]); // the second T of "MTWTF" is Thursday
      return sum;
    }

    /** The days in the text, compared with all that they could be. */
    function weighDays(fit, text, words) {
      const found = [];
      words.forEach(({ kind, begin, end, text: own }, i) => {
        // What stands first in a line, right before a time, is most likely a day as well: "5 8:00 AM" is "S 8:00 AM".
        const maybe = kind !== 'day' && !i && words[1] && words[1].kind === 'time' && own.length < 6 && /^\s*$/.test(text.slice(end, words[1].begin));
        if (kind !== 'day' && !maybe) return;
        const before = fit.head(text.slice(0, begin)), after = fit.tail(text.slice(end)), days = new Map(), self = maybe ? fit.middle(before, own, after) * Math.exp(-WEIGHT * (6 + own.length * 2.5 + (kind === 'free' ? 6 : 0))) : 0;
        let all = self;
        for (const [form, cost] of dayForms) {
          const v = fit.middle(before, form, after) * Math.exp(-WEIGHT * cost), key = daysOf(form), d = days.get(key) || { sum: 0, top: -1, text: '' };
          all += v; d.sum += v;
          if (v > d.top) { d.top = v; d.text = form; }
          days.set(key, d);
        }
        const [best, second] = [...days.values()].sort((a, b) => b.sum - a.sum);
        if (best.sum > self) found.push({ begin, end, text: best.text, sure: best.sum / all, second: second.text });
      });
      return found;
    }

    /* ---------- One line, understood ---------- */

    // From 55 of 100 on, a class counts as read for sure. `from` is what that takes here.
    const scale = (v, from) => Math.round(v >= from ? 55 + (v - from) / (1 - from) * 45 : v / from * 49);

    /** The plainest reading, letter by letter, and how clear its letters are, from 0 to 1. `least` is that of its weakest four in a row. */
    function plainly({ T, N, chance, letters }) {
      let text = '';
      const clear = [], mean = (list) => (list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : 0);
      for (let t = 0, last = 0; t < T; t++) {
        let k = 0;
        for (let i = 1; i < N; i++) if (chance[t * N + i] > chance[t * N + k]) k = i;
        if (k && k !== last) { text += letters[k - 1]; if (letters[k - 1] !== ' ') clear.push(chance[t * N + k]); }
        last = k;
      }
      return { text: text.replace(/\s+/g, ' ').trim(), clear: mean(clear), least: Math.min(...clear.map((_, i) => mean(clear.slice(Math.max(0, Math.min(i, clear.length - 4)), i + 4))), 1) };
    }
    /** How clear the letters of a line are. Upside down they are not. */
    tools.clearness = (read) => plainly(read).clear;

    /** { text, others, sure, words: [{ text, from, to }] } for the chances of a line, or null when nothing stands there.
     *  `others` is what it could be as well, `from` and `to` are places in the line, from 0 to 1. */
    tools.understand = function (read) {
      const { text: first, words } = likeliest(read, root), said = colons(first), fit = fitter(read), { text: plain, clear, least } = plainly(read);
      if (!words.length) return null; // nothing, or only signs
      const times = weighTimes(fit, said), days = weighDays(fit, said, words).filter((d) => !times.some((t) => t.begin < d.end && t.end > d.begin)), found = [...times, ...days].sort((a, b) => a.begin - b.begin);
      const size = (list) => list.reduce((sum, w) => sum + w.text.length, 0), real = size(words.filter((w) => w.kind !== 'free')) / Math.max(1, size(words));
      const fits = Math.min(0, Math.log(Math.max(fit.middle(fit.head(''), said, fit.tail('')), 1e-30)) / said.length);
      const names = Math.max(0, clear * (0.85 + 0.15 * real) + fits * 0.25) * least;
      const sure = [];
      if (!found.length || said.trim().length - found.reduce((sum, f) => sum + f.end - f.begin, 0) > 4) sure.push(scale(names, NAMED));
      if (found.length) sure.push(scale(Math.min(...found.map((f) => f.sure)), 0.9));

      const place = (i) => { // where in the line a letter of the text stands
        const w = words.find((o) => i <= o.end) || words[words.length - 1];
        return (i <= w.begin ? w.from : w.from + (w.to - w.from) * Math.min(1, (i - w.begin) / Math.max(1, w.end - w.begin))) / read.T;
      };
      /** The text with its times and days as they were weighed, word by word. */
      const build = (second) => {
        const out = [];
        const put = (text, begin, end) => {
          const parts = text.split(/\s+/).filter(Boolean), a = place(begin), step = (place(end) - a) / parts.length;
          parts.forEach((part, i) => {
            const last = out[out.length - 1];
            if (!i && last && begin && !/\s/.test(said[begin - 1])) { last.text += part; last.to = a + step; } else out.push({ text: part, from: a + step * i, to: a + step * (i + 1) });
          });
        };
        const between = (begin, end) => { for (const m of said.slice(begin, end).matchAll(/\S+/g)) put(m[0], begin + m.index, begin + m.index + m[0].length); };
        let at = 0;
        for (const f of found) { between(at, f.begin); put(second && f.sure < 0.9 && f.second ? f.second : f.text, f.begin, f.end); at = f.end; }
        between(at, said.length);
        return out;
      };
      const whole = (list) => list.map((w) => w.text).join(' '), best = build(false), text = whole(best);
      const other = found.some((f) => f.sure < 0.9 && f.second) ? whole(build(true)) : times.length ? '' : plain;
      return { text, others: other && other !== text ? [other] : [], sure: Math.min(...sure), words: best };
    };

    /** The words in a line of a lesson: [{ text, from, to, sure, known }]. `known` words are in the English list. */
    tools.understandText = function (read) {
      const { T, N, chance, letters } = read, { text, words: list } = likeliest(read, new Place(-1, '')), seen = [];
      for (let t = 0, last = 0; t < T; t++) {
        let k = 0;
        for (let i = 1; i < N; i++) if (chance[t * N + i] > chance[t * N + k]) k = i;
        if (k && k !== last && letters[k - 1] !== ' ') seen.push({ t, p: chance[t * N + k] });
        last = k;
      }
      const out = [];
      let at = 0;
      for (const m of text.matchAll(/\S+/g)) {
        // What stands between two gaps is one word, with its commas and brackets.
        const end = m.index + m[0].length, parts = list.filter((w) => w.begin < end && w.end > m.index), from = parts.length ? parts[0].from : at, to = parts.length ? parts[parts.length - 1].to : at + 1;
        const clear = seen.filter((s) => s.t >= from - 1 && s.t <= to).map((s) => s.p), mean = clear.length ? clear.reduce((sum, v) => sum + v, 0) / clear.length : 0;
        const known = parts.length > 0 && parts.every((w) => w.kind === 'word' || /^\d+$/.test(w.text));
        out.push({ text: m[0], at: from, from: from / T, to: to / T, known, sure: Math.round(known && m[0].length > 3 ? 50 + mean * 48 : mean * 90) });
        at = to;
      }
      // Many letters look like their capitals when they are blurry. Then the place in the sentence tells which one it is.
      out.forEach((v, i) => {
        const m = v.text.match(/^(["'(]?)([A-Za-z])([a-z][a-z'-]*\W*)$/), before = i ? out[i - 1].text : '';
        if (!m) return;
        const seenAs = (c) => { let sum = 1e-4; for (let t = Math.max(0, v.at - 1); t <= Math.min(T - 1, v.at + 2); t++) sum += chance[t * N + 1 + letters.indexOf(c)]; return Math.log(sum); };
        const [big, small] = [m[2].toUpperCase(), m[2].toLowerCase()], usual = /[.?!:]$|^[\W\d]+$/.test(before) ? 1.5 : /^[a-z]/.test(before) ? -3.5 : 0;
        v.text = m[1] + (seenAs(big) - seenAs(small) + usual > 0 ? big : small) + m[3];
      });
      return out;
    };
  };
})(globalThis.Isk = globalThis.Isk || {});
