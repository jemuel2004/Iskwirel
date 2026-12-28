/* Quizzes out of a reviewer: { cards, notes } goes in, questions come out.
 *
 *   Isk.makeQuiz(reviewer, { count, types, level, rnd }) -> questions
 *
 * A question has
 *   type     choice | truefalse | identify | list      how it is answered (graded in js/logic.js)
 *   ask      the small line above it, prompt: the question, lines: two statements to judge, truths: are they true
 *   answer, options (choice), answers (list), person: the answer is somebody's name
 *   others, also (identify): the other terms, and those among them that have the same meaning and so are right too
 *   why      the right sentence, shown afterwards (one line for each statement that is false); means: what a wrong option really is
 *   cardId   the card that it practices, tl: in Filipino
 *
 * A quiz keeps to the words of its lesson. Terms and meanings are asked as they are written there, wrong answers are
 * other terms, meanings, years and numbers of the same lesson, and a false statement mixes two things that the lesson
 * says. No word, name or number is made up; only "four stages" may become "five" (tests/quiz.test.js checks this).
 *
 * What makes a question worth asking: it is a full sentence, its wrong answers are of the same kind as the right
 * one and come from the same topic, and a false statement is wrong in one detail only. js/language.js writes the
 * sentences.
 */
(function (Isk) {
  'use strict';

  Isk.TYPES = { choice: 'Multiple choice', truefalse: 'True or false', identify: 'Identification', list: 'Enumeration' };
  Isk.LEVELS = { easy: 'Easy', average: 'Average', difficult: 'Difficult' };

  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const { capital } = Isk;
  const plain = (s) => Isk.plainWords(s);
  const lower = (s) => s.replace(/^(?:The|An?|Ang|Si) (?=.)/, (x) => x.toLowerCase());
  const ended = (s) => (/[.!?\u2026]["\u201d\u2019')\]]*$/.test(s) ? s : `${s}.`);
  const content = (s) => new Set(plain(s).split(' ').filter((w) => w.length > 3));
  /** How much of what one text says is in the other, 0 to 1. */
  const overlap = (x, y) => { const small = Math.min(x.size, y.size); return small ? [...x].filter((w) => y.has(w)).length / small : 0; };
  const shared = (a, b) => overlap(content(a), content(b));
  /** The same for two entries. "1st president of ..." and "2nd president of ..." differ in one word, and that word is the point. */
  const alike = (a, b) => (a.line.length > 2 && a.line.length === b.line.length && a.line.filter((w, i) => w !== b.line[i]).length === 1 ? 0 : overlap(a.words, b.words));
  const ones = new Map();
  const oneOf = (term) => { if (!ones.has(term)) { if (ones.size > 5000) ones.clear(); const all = term.split(' '); all.push(Isk.singularOf(all.pop())); ones.set(term, all.join(' ')); } return ones.get(term); };
  /** Is this term in the text, one or many of it? Both as Isk.plainWords() gives them. */
  const holds = (text, term) => { if (term.length < 2) return false; const all = ` ${text} `, one = oneOf(term); return all.includes(` ${term} `) || (one.length > 2 && (all.includes(` ${one} `) || all.includes(` ${one}s `) || all.includes(` ${one}es `))); };

  /* ------------------------------------------------------------------ */
  /* What there is to ask about                                          */
  /* ------------------------------------------------------------------ */

  const LEANS = /^(?:it|its|this|these|those|that|they|their|he|she|his|her|him|such|however|therefore|thus|but|and|so|also|then|instead|moreover|in addition|finally|for example|examples?|as a result|both|another|others?|we|you|i|ito|ngunit|kaya|dahil dito|bukod dito|panghuli|halimbawa)\b/i;

  // "The body needs it to grow": nobody knows what "it" is. After a comma it is something of the same sentence.
  const POINTS_BACK = /^(?:[^\s,]+ ){1,5}(?:it|its|them|their|this|these|those|such)\b/i;

  /** The cards with everything that is known about them, so that big reviewers stay fast. */
  function survey(reviewer) {
    const lesson = Isk.lesson(reviewer), { known } = lesson;
    const entry = (card) => {
      const a = Isk.takeApart(card, known), first = Isk.firstSentence(card.meaning)[0];
      const group = a.kind === 'list' ? 'list' : a.kind === 'columns' ? 'columns' : a.kind === 'date' ? 'date' : a.person ? 'person' : a.kind === 'short' || /^[A-Z][A-Z\d/&-]{1,7}$/.test(card.term) ? 'short' : 'thing';
      // "Medium expense" tells little: such cards wait until the others are known.
      const weak = !['list', 'columns', 'date', 'short'].includes(group) && a.kind !== 'sense' && !a.command && (count(first) < 3 || (a.kind === 'loose' && count(first) < 5));
      return { card, a, group, first, weak, line: plain(first).split(' '), words: content(first), term: plain(card.term), meaning: plain(card.meaning), topic: plain(card.topic || ''), sentence: Isk.sentenceOf(card, known, a) };
    };
    const mine = Isk.usableCards(reviewer.cards).map(entry);
    const byTerm = new Map(mine.map((e) => [e.term, e])), lists = mine.filter((e) => e.group === 'list' && !e.a.points);
    for (const e of lists) for (const item of e.a.items) { const one = byTerm.get(plain(item)); if (one && !one.parent) one.parent = e; }
    // Sentences of the lesson that name a term: the best source of blanks and of statements.
    const sentences = Isk.sentencesOf(lesson).filter(({ text }) => count(text) > 6 && count(text) < 36 && !LEANS.test(text) && !POINTS_BACK.test(text) && !/[\u2026?]|_{2}|, (?:while|samantalang) /.test(text)).map((s) => ({ ...s, plain: plain(s.text) }));
    for (const e of mine) if (e.group !== 'list' && e.group !== 'columns' && e.term.length > 2) {
      // "Cell" is not what is missing in "the cell membrane controls ...", and one blank is enough.
      const longer = [...new Set([...mine.map((b) => b.term), ...lists.flatMap((l) => l.a.items.map(plain))])].filter((t) => t !== e.term && holds(t, e.term));
      const verb = !e.term.includes(' ') && (Isk.VERBS.all.has(e.term) || Isk.VERBS.baseOf(e.term)); // "the response it wants"
      // Of a word that is everywhere ("cell") only what is said about it.
      const common = sentences.filter((s) => holds(s.plain, e.term)).length > 4, about = new RegExp(`^(?:the |an? )?${e.term}s? `);
      e.facts = sentences.filter((s) => holds(s.plain, e.term) && (!common || about.test(s.plain)) && !(verb && !new RegExp(`^(?:the )?${e.term} `).test(s.plain)) && s.text !== e.sentence && !(e.sentence && s.plain.includes(plain(e.sentence))) && !longer.some((t) => holds(s.plain, t)) && Isk.hideTerm(s.text, e.card.term).split('_____').length === 2);
    }
    // The words and the numbers of the lesson, for false statements that say nothing it does not say somewhere.
    const text = [reviewer.title || '', reviewer.notes || '', ...mine.flatMap(({ card }) => [card.topic || '', card.term, card.meaning])].join('\n'), find = (pattern) => [...new Set(text.match(pattern) || [])];
    return { mine, lists, known, words: new Set(plain(text).split(/\s+/)), years: find(/\b(?:1[4-9]\d\d|20[0-4]\d)\b/g), shares: find(/\b\d{1,2}(?:\.\d+)?(?= ?%)/g) };
  }

  // Choosing a quiz, making it and explaining it all look at the same lesson.
  let last = { key: '' };
  function look(reviewer) {
    const key = JSON.stringify([reviewer.title, reviewer.cards, reviewer.notes]);
    if (key !== last.key) last = { key, found: survey(reviewer) };
    return last.found;
  }
  const said = (e) => e.sentence || `${e.card.term}: ${e.card.meaning}`;

  /** What the lesson says about this term, or '' if it is not one of its terms. */
  Isk.sayOf = function (reviewer, term) {
    const e = look(reviewer).mine.find((x) => x.term === plain(term));
    return e && e.group !== 'list' && e.group !== 'columns' ? said(e) : '';
  };

  /* ------------------------------------------------------------------ */
  /* The quiz                                                            */
  /* ------------------------------------------------------------------ */

  // How often each form is used at a level. The first number of a form is for "easy".
  const FORMS = {
    choice: { term: [3, 2, 1.2], meaning: [1.5, 2, 1.8], blank: [0.6, 2, 2], group: [0.8, 1, 0.8], member: [1.4, 0.8, 0.3], except: [0.3, 1.6, 2], order: [0.8, 1.8, 2.2], compare: [1.4, 2, 2], judge: [0, 0.5, 2.4] },
    truefalse: { claim: [2, 2, 2], fact: [0.6, 1.4, 1.8] },
    identify: { name: [2, 2, 2], fill: [0.8, 1.6, 1.8] },
    list: { all: [1, 1, 1] },
  };

  Isk.makeQuiz = function (from, { count: most = 10, types = Object.keys(Isk.TYPES), level = 'average', rnd = Math.random } = {}) {
    const reviewer = Array.isArray(from) ? { cards: from, notes: '' } : from, at = Math.max(0, Object.keys(Isk.LEVELS).indexOf(level));
    const { mine, lists, known, words, years, shares } = look(reviewer), pick = (list) => list[Math.floor(rnd() * list.length)], hard = at === 2, easy = at === 0;

    /* Wrong answers ---------------------------------------------------- */

    // A year is no answer to "Who ...?", and a person is none to "Which process ...?".
    const mixes = (b, e) => b.group === e.group || !/person|date/.test(b.group + e.group);

    /** Terms that could be taken for this one: the same kind of thing, from the same list or topic. `text`: what is asked. */
    function rivals(e, n, text = '', fits = () => true) {
      const asked = plain(text), seen = new Set([e.term]);
      return mine.filter((b) => b !== e && !seen.has(b.term) && seen.add(b.term) && b.meaning !== e.meaning && !holds(b.term, e.term) && !holds(e.term, b.term) && !holds(asked, b.term) && alike(b, e) < 0.7 && b.group !== 'list' === (e.group !== 'list') && mixes(b, e) && fits(b))
        .map((b) => {
          const near = (b.parent && b.parent === e.parent ? 1.4 : 0) + (b.topic && b.topic === e.topic ? 0.7 : 0);
          return [(b.group === e.group ? 0 : 3) + (b.a.plural === e.a.plural ? 0 : 0.5) + Math.abs(count(b.card.term) - count(e.card.term)) * 0.15 - near * (easy ? 0.2 : hard ? 1.3 : 1) + rnd() * (easy ? 1.6 : 0.6), b];
        }).sort((x, y) => x[0] - y[0]).map(([, b]) => b)
        // "Eisenhower" and "General Eisenhower" are one and the same.
        .reduce((out, b) => (out.length < n && !out.some((x) => holds(x.term, b.term) || holds(b.term, x.term)) ? [...out, b] : out), []);
    }
    // "First Lady _____" and "Mount _____": the name goes on, so another one does not fit there.
    const inName = (sentence) => /(?:^|\s)(?:\S+ \p{Lu}\p{L}*|President|General|Queen|King|Emperor|Pope|Saint|Sir|Dr\.|Mrs?\.|Father|Mount|Lake|Pangulong|Heneral) _____/u.test(sentence);

    // Nobody takes a person for one of "the four goals of the Movement".
    const PEOPLE = /^(?:leader|hero|member|president|writer|author|founder|reformist|scientist|philosopher|person|people|character|thinker|theorist|king|queen|general|man|woman|contributor|proponent|teacher|artist|poet|bayani|manunulat|may-akda|tauhan|pangulo)$/i;
    const ofPeople = (list) => Boolean(list.a.of && PEOPLE.test(list.a.of.head)) || list.a.items.some((s) => mine.some((b) => b.group === 'person' && b.term === plain(s)));

    /** Names that stand in lists and are no part of this one. */
    function strangers(e, n, not = '') {
      const people = ofPeople(e);
      const own = new Set(e.a.items.map(plain)), seen = new Set([e.term]), long = e.a.items.reduce((m, s) => m + count(s), 0) / e.a.items.length, out = [];
      const names = [...lists.filter((l) => l !== e && ofPeople(l) === people).flatMap((l) => l.a.items.map((s) => ({ name: s, near: l.topic === e.topic ? 0.4 : 0 }))), ...mine.filter((b) => b.group === (people ? 'person' : 'thing') && b.parent !== e).map((b) => ({ name: b.card.term, near: (b.topic === e.topic ? 0.4 : 0) + 0.2 }))];
      for (const x of names.map((s) => ({ ...s, rank: Math.abs(count(s.name) - long) * 0.25 - s.near + rnd() * 0.8 })).sort((p, q) => p.rank - q.rank)) {
        const key = plain(x.name);
        if (out.length >= n) break;
        if (!key || seen.has(key) || [...own].some((o) => o === key || holds(o, key) || holds(key, o)) || holds(e.term, key) || holds(key, e.term) || holds(plain(not), key)) continue;
        seen.add(key); out.push(x.name);
      }
      return out;
    }

    /** What js/language.js asks: the small line above it, if it has one, and the question. */
    const asks = ({ ask, text }) => ({ ...(ask && { ask }), prompt: text });
    // "ls", "cd" and "cat" stay as they are typed.
    const shown = (options) => (options.some((s) => /^(?![aeiouy])[b-df-hj-np-tv-xz]{2,5}$/.test(s)) || options.every((s) => Isk.isCommand(s, known)) ? (s) => s : capital);
    const mix = (options) => { const list = [...new Set(options.map(shown(options)))]; return list.every((s) => /^\D{0,12}\d{3,4}$/.test(s)) ? list.sort((a, b) => a.match(/\d+$/)[0] - b.match(/\d+$/)[0]) : Isk.shuffle(list, rnd); };
    const base = (type, e, more) => ({ type, cardId: e.card.id, term: e.card.term, meaning: e.card.meaning, why: said(e), tl: e.a.tagalog, ...more });
    const choice = (e, answer, wrong, more) => {
      const options = mix([answer, ...wrong]);
      return options.length > 2 || (options.length === 2 && mine.length < 4) ? base('choice', e, { ask: e.a.tagalog ? 'Piliin ang tamang sagot' : 'Choose the best answer', ...more, options, answer: shown([answer, ...wrong])(answer) }) : null;
    };
    const meansOf = (list) => Object.fromEntries(list.map((b) => [capital(b.card.term), said(b)]));

    /** "one of the four stages of mitosis" -> { many: "stages of mitosis", ... } as they stand in a question. */
    const classOf = (e) => (e.a.of ? { one: e.a.of.one + e.a.of.tail, many: e.a.of.many + e.a.of.tail } : null);
    const named = (e) => lower(Isk.subjectOf(e.a, known));
    const filipino = (e) => e.card.term.toLowerCase().replace(/^ang /, '');

    /* Statements ------------------------------------------------------- */

    const OPPOSITES = [['high', 'low'], ['higher', 'lower'], ['highest', 'lowest'], ['increase', 'decrease'], ['increases', 'decreases'], ['increased', 'decreased'], ['internal', 'external'], ['inside', 'outside'], ['before', 'after'], ['largest', 'smallest'], ['large', 'small'], ['larger', 'smaller'], ['more', 'less'], ['most', 'least'], ['first', 'last'], ['always', 'never'], ['maximum', 'minimum'], ['enters', 'leaves'], ['positive', 'negative'], ['upper', 'lower'], ['above', 'below'], ['north', 'south'], ['east', 'west'], ['northern', 'southern'], ['eastern', 'western'], ['hot', 'cold'], ['warm', 'cool'], ['temporary', 'permanent'], ['public', 'private'], ['direct', 'indirect'], ['fast', 'slow'], ['faster', 'slower'], ['strong', 'weak'], ['with', 'without'], ['living', 'non-living'], ['hardware', 'software'], ['input', 'output'], ['import', 'export'], ['buyers', 'sellers'], ['producers', 'consumers'], ['strengthens', 'weakens'], ['absorbs', 'releases'], ['won', 'lost'], ['victory', 'defeat'], ['north', 'south'], ['mataas', 'mababa'], ['malaki', 'maliit'], ['mahaba', 'maikli'], ['una', 'huli'], ['bago', 'matapos']];
    const swapWord = (text, a, b) => text.replace(new RegExp(`(^|[^\\p{L}-])(${a}|${b})(?=$|[^\\p{L}-])`, 'giu'), (m, before, w) => { const to = w.toLowerCase() === a ? b : a; return before + (/^\p{Lu}/u.test(w) ? capital(to) : to); });

    /** Can what is said about one be said about the other, as far as grammar goes? */
    // "Largest planet" and "Longest river", "National bird" and "National tree": answers that can be taken for each other.
    const sortOf = (e) => (e.a.value ? 'value' : e.a.somebody ? 'somebody' : /^(?:the )?(?:\p{L}+est|most|least) /iu.test(e.card.term) ? 'est' : e.term.split(' ')[0]);
    const sameSort = (x, e) => (e.a.kind !== 'role' || (sortOf(x) === sortOf(e) && !e.a.value)) && x.a.plural === e.a.plural && x.a.person === e.a.person && !['list', 'columns', 'date', 'short'].includes(x.a.kind) && (x.a.kind !== 'noun' || e.a.kind !== 'noun' || Isk.namesMany(x.a.said) === Isk.namesMany(e.a.said));

    /** The same sentence with one detail that is wrong, or null. What is wrong stands somewhere else in the lesson. */
    const TWISTS = {
      opposite(text, e) {
        const free = Isk.hideTerm(text, e.card.term), found = OPPOSITES.filter(([a, b]) => words.has(a) && words.has(b) && [a, b].some((w) => Isk.placeOf(free, w, { edge: /[\p{L}-]/u })) && !new RegExp(`\\b(?:${a} (?:and|or) ${b}|${b} (?:and|or) ${a})\\b`, 'i').test(free));
        const changed = found.length && swapWord(text, ...pick(found));
        // "more than one" and "at least" say something else.
        return changed && changed !== text && !/\b(?:less than one|at most|most of|least of|first|last) /i.test(changed) ? changed : null;
      },
      number(text, e) {
        if (e.a.value) { const [other] = valuesLike(e); return other ? text.replace(e.a.said, other) : null; }
        const free = Isk.hideTerm(text, e.card.term), year = free.match(/\b(?:1[4-9]\d\d|20[0-4]\d)\b/g) || [];
        if (year.length) {
          const old = pick(year), others = years.filter((y) => !free.includes(y)).sort((x, y) => Math.abs(x - old) - Math.abs(y - old)).slice(0, 3);
          return others.length ? text.replace(old, pick(others)) : null;
        }
        const [some] = free.match(/\b(?:two|three|four|five|six|seven|eight|nine)\b(?= \p{L})/iu) || [], other = some && pick(['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].filter((w) => w !== some.toLowerCase() && words.has(w)));
        if (other) return text.replace(some, /^\p{Lu}/u.test(some) ? capital(other) : other);
        const [share] = free.match(/\b\d{1,2}(?:\.\d+)?(?= ?%)/) || [], now = share && pick(shares.filter((n) => n !== share && !free.includes(n)));
        return now ? text.replace(share, now) : null;
      },
      /** What another one is, said of this one: "Diffusion is the movement of water ...". */
      swap(text, e, anywhere = easy) {
        if (!e.sentence) return null;
        if (e.a.kind === 'short') { const [b] = rivals(e, 1, '', isShort); return b ? `${e.card.term} stands for ${b.a.said}.` : null; }
        for (const b of rivals(e, 4, '', (x) => sameSort(x, e) && x.a.kind === e.a.kind && (anywhere || x.topic === e.topic) && alike(x, e) < 0.6)) {
          const s = /^(?:sense|role)$/.test(e.a.kind) ? Isk.sentenceOf(e.card, known, { ...b.a, term: e.card.term, plural: e.a.plural }) : Isk.sentenceOf({ term: e.card.term, meaning: b.first }, known);
          if (s && s !== text && !holds(plain(b.first), e.term) && count(s) < 40) return s;
        }
        return null;
      },
      /** The same with something of another topic, which is easier to notice. */
      far: (text, e) => TWISTS.swap(text, e, true),
      /** The right words about the wrong one: "Myelin sheath carries messages away from the cell body." */
      name(text, e) {
        if (!e.sentence || ['short', 'whole', 'date'].includes(e.a.kind)) return null;
        for (const b of rivals(e, 3, '', (x) => sameSort(x, e) && (easy || x.topic === e.topic))) {
          const s = /^(?:sense|role)$/.test(e.a.kind) ? Isk.sentenceOf(b.card, known, { ...e.a, term: b.card.term, plural: b.a.plural }) : Isk.sentenceOf({ term: b.card.term, meaning: e.first }, known);
          if (s && !holds(plain(e.first), b.term) && count(s) < 40) return s;
        }
        return null;
      },
    };
    const twist = (text, e, how) => { for (const h of how) { const t = TWISTS[h](text, e); if (t && t !== text) return t; } return null; };

    // Lists that are complete, so that their number is worth knowing. "Input devices" are only examples.
    const COUNTED = /\b(?:types|kinds|stages|steps|phases|levels|parts|goals|aims|characteristics|branches|elements|layers|principles|laws|rules|functions|components|categories|classes|forms|states|subsystems|systems|methods|strategies|factors|properties|features|roles|theories|schools|generations|dimensions|structures|Ps)$/;

    /** Another name in a sentence of the lesson: "Andres Bonifacio wrote the Kartilya". */
    function wrongName(fact, e) {
      const [b] = rivals(e, 1, fact.text, (x) => x.group === e.group && x.a.plural === e.a.plural && (e.group !== 'date' || /^\d{4}$/.test(x.card.term.trim()) === /^\d{4}$/.test(e.card.term.trim())));
      if (!b) return null;
      // "founded _____" takes "the Propaganda Movement", "the first _____" only "Propaganda Movement".
      const m = Isk.hideTerm(fact.text, e.card.term), start = /^(?:the |an? )?_____/i.test(m), before = (m.match(/([\p{L}'\u2019]+) _____/u) || [])[1], name = !before || Isk.VERBS.all.has(before.toLowerCase()) || /^(?:of|in|on|at|by|for|from|with|to|into|and|or|than|as|during|under|over|between|\p{L}+ed|founded|led|wrote|began|became)$/u.test(before) ? named(b) : Isk.termInside(b.card.term, known);
      return m.split('_____').length === 2 && !inName(m) ? m.replace(/(?:\ban? )?_____/i, (x) => { const one = /^an? /i.test(x) ? Isk.withArticle(name) : name; return start && m.startsWith(x) ? capital(one) : one; }) : null;
    }

    /** A statement about a card, true or false: { text, right }. */
    function statement(e, want, fromFact) {
      const { a } = e;
      if (fromFact) {
        const fact = pick(e.facts || []);
        if (!fact) return null;
        if (want) return { text: fact.text, right: true, why: fact.text };
        const text = (rnd() < 0.55 && wrongName(fact, e)) || twist(fact.text, e, ['number', 'opposite']) || wrongName(fact, e);
        return text ? { text, right: false, why: fact.text } : null;
      }
      if (e.group === 'list') {
        if (a.points) return null;
        const c = classOf(e), many = c && c.many, say = (text, right) => ({ text: ended(capital(text)), right, why: said(e) });
        if (a.of && a.of.ordered && a.items.length > 2 && rnd() < 0.5) {
          const i = Math.floor(rnd() * (a.items.length - 1)), [x, y] = [a.items[i], a.items[i + 1]].map((s) => (count(s) > 2 ? `\u201c${s}\u201d` : Isk.insideSentence(s)));
          return say(`among the ${many}, ${want ? y : x} comes right after ${want ? x : y}`, want);
        }
        if (many && !a.tagalog && rnd() < 0.4 && a.items.length < 10 && !/\d/.test(many) && COUNTED.test(a.of.many)) return say(`there are ${Isk.inWords(want ? a.items.length : a.items.length + (a.items.length > 2 ? pick([-1, 1]) : 1))} ${many}`, want);
        const [other] = want ? [pick(a.items)] : strangers(e, 1);
        if (!other || count(other) > 7) return null;
        if (a.tagalog) return say(`Ang ${other.toLowerCase()} ay kabilang sa ${filipino(e)}`, want);
        return say(many ? `${count(other) > 2 ? `\u201c${other}\u201d` : other} is one of the ${/\d/.test(many) || a.items.length > 10 ? '' : `${Isk.inWords(a.items.length)} `}${many}` : `${named(e)} includes ${Isk.insideSentence(other)}`, want);
      }
      if (e.group === 'columns') {
        const [i, j] = Isk.shuffle(a.columns.map((_, k) => k), rnd), [label, value] = a.columns[i], other = mine.filter((b) => b !== e && b.group === 'columns' && b.a.columns[i] && b.a.columns[i][0] === label && plain(b.a.columns[i][1]) !== plain(value)).map((b) => b.a.columns[i][1]), yesNo = /^(?:present|absent|yes|no|high|low)\b/i, wrong = plain(a.columns[j][1]) !== plain(value) && yesNo.test(value) && yesNo.test(a.columns[j][1]) ? a.columns[j][1] : pick(other);
        if (!want && !wrong) return null;
        const are = Isk.isPluralWord(label) ? 'are' : 'is';
        const row = (what) => (/^(?:present|absent)$/i.test(what) ? `${capital(Isk.subjectOf(Isk.takeApart({ term: label, meaning: 'is present' }, known), known))} ${are} ${what.toLowerCase()} in ${named(e)}.` : count(label) < 3 ? `In the comparison, the ${Isk.insideSentence(label, known)} of ${named(e)} ${are} \u201c${Isk.insideSentence(what, known)}\u201d.` : `In the comparison, \u201c${what}\u201d is listed under \u201c${label}\u201d for ${named(e)}.`);
        return { text: row(want ? value : wrong), right: want, why: row(value) };
      }
      if (e.sentence && count(e.sentence) < 42) {
        const how = easy ? ['swap', 'name'] : hard ? ['opposite', 'number', ...Isk.shuffle(['name', 'swap'], rnd)] : Isk.shuffle(['name', 'swap', 'number', 'opposite'], rnd);
        const text = want ? e.sentence : twist(e.sentence, e, [...how, 'number', 'opposite', 'far']);
        return text ? { text, right: want, why: e.sentence } : null;
      }
      const brief = count(e.first) < 4, clean = (b) => b.a.kind !== 'list' && b.a.kind !== 'columns' && b.a.kind !== 'short' && (brief ? count(b.first) < 4 && (b === e || (b.parent ? b.parent === e.parent : b.topic === e.topic)) : count(b.first) > 2 && count(b.first) < 35) && !Isk.hideTerm(b.first, b.card.term).includes('_____'), other = want ? e : rivals(e, 1, '', clean)[0];
      if (!other || !clean(other)) return null;
      const own = other.first.replace(/\u201c/g, '\u2018').replace(/\u201d/g, '\u2019').replace(/[.\s]+$/, ''), quote = capital(own);
      return { text: e.group === 'date' && !a.tagalog ? `This happened ${/[A-Za-z]+ \d{1,2}\b(?!\d)/.test(e.card.term) ? 'on' : /^\d+\s?[-\u2013]\s?\d/.test(e.card.term) ? 'from' : 'in'} ${e.card.term}: \u201c${quote}.\u201d` : a.tagalog ? `Ito ang tumutukoy sa \u201c${e.card.term}\u201d: \u201c${quote}.\u201d` : brief ? capital(`\u201c${e.card.term}\u201d goes with \u201c${own}\u201d.`) : `This describes \u201c${e.card.term}\u201d: \u201c${quote}.\u201d`, right: want, why: said(e) };
    }

    /* The forms -------------------------------------------------------- */

    // A topic such as "Parts of the cell" says what its terms are: "Which part of the cell stores water?"
    const CLASS = /^(?:part|type|kind|stage|step|phase|branch|law|element|device|tool|method|technique|organ|organelle|system|theory|hero|leader|scientist|writer|philosopher|figure|character|disease|vitamin|mineral|force|rock|muscle|bone|layer|planet|continent|region|instrument|sport|skill|component|unit|structure|vessel|process|principle|strategy|approach|level|category|function|property|state|group)$/i, classes = new Map();
    function kindOf(e, wrong) {
      const own = e.parent && classOf(e.parent);
      if (own && (!wrong || (wrong.length === 3 && wrong.every((b) => b.parent === e.parent))) && !/\d/.test(own.one) && !holds(plain(own.one), e.term)) return wrong ? own.one : '';
      const { topic } = e.card;
      if (!topic || e.a.tagalog || e.a.plural || (wrong && !wrong.every((b) => b.topic === e.topic && !b.a.plural))) return '';
      if (!classes.has(topic)) { const { of } = Isk.takeApart({ term: topic, meaning: 'x; y' }, known); classes.set(topic, of && CLASS.test(of.head) && count(topic) < 7 && !/\d| and |,/.test(topic) ? of.one + of.tail : ''); }
      const one = classes.get(topic);
      return one && !holds(plain(one), e.term) && !holds(e.term, plain(one)) && (e.group === 'person') === /^(?:hero|leader|scientist|writer|philosopher|figure|character)\b/i.test(one.split(' ').find((w) => CLASS.test(w)) || '') ? one : '';
    }

    const nth = new Map(), turn = (e) => { const n = (nth.get(e) || 0) + 1; nth.set(e, n); return n + mine.indexOf(e); };
    /** "RAM" and what its letters stand for. */
    const isShort = (b) => b.a.kind === 'short';

    /** A meaning as an answer: "It is the movement of water ...", or without "It is" when all of them name a thing. */
    function answerOf(b, e, bare) {
      const { a } = b, many = e.a.plural, it = a.tagalog ? '' : many ? 'They' : 'It', text = Isk.inShort(a.said || '', 24);
      if (!a.said || a.said.includes('\u2026') || Isk.hideTerm(text, b.card.term).includes('_____')) return null;
      if (a.kind === 'noun') { const what = a.bare && !a.tagalog ? Isk.withArticle(text) : text; return bare || a.tagalog ? what : `${it} ${many ? 'are' : !/^(?:the|an?) /.test(what) && Isk.namesMany(what) ? 'refers to' : 'is'} ${what}`; }
      if (a.kind === 'past') return e.a.person ? text : `${it} ${text}`;
      if (a.kind === 'passive') return `${it} ${a.old ? (many ? 'were' : 'was') : many ? 'are' : 'is'} ${text}`;
      if (a.kind === 'place') return bare ? `the place ${text}` : `${it} ${many ? 'are' : 'is'} ${text}`;
      if (a.kind === 'in' || a.kind === 'states') return bare ? text : null;
      if (a.kind === 'means') return bare ? `that ${text}` : `${it} means that ${text}`;
      if (a.kind === 'sense' || a.kind === 'role') return bare ? text : null;
      if (a.kind === 'doing') return bare ? text : `${it} ${many ? 'mean' : 'means'} ${text}`;
      if (a.kind === 'verb') {
        const [w] = text.split(' '), { all, baseOf, withS, helpers } = Isk.VERBS, root = baseOf(w) || (w === 'has' ? 'have' : w);
        if (a.command || (root === w && /[^s]s$/.test(w) && !all.has(w))) return `${it} ${many ? w.replace(/s$/, '') : w}${text.slice(w.length)}`; // a verb that is not on the list
        return `${it} ${helpers.has(w) && w !== 'has' && w !== 'have' ? w : many ? root : withS(root)}${text.slice(w.length)}`;
      }
      return a.kind === 'be' ? `${it} ${text.replace(/^(?:is|are)\b/, many ? 'are' : 'is')}` : a.kind === 'when' && bare ? text : null;
    }

    const BUILD = {
      term(e) {
        if (e.group === 'list' || e.group === 'columns') return null;
        const all0 = { known, among: true, turn: turn(e), apart: e.a }, first = Isk.questionOf(e.card, all0), wrong = rivals(e, 3, first.text);
        if (e.group === 'date') return dates(e);
        const one = e.a.tagalog ? '' : kindOf(e, wrong);
        return choice(e, e.card.term, wrong.map((b) => b.card.term), { ...asks(one ? Isk.questionOf(e.card, { ...all0, one }) : first), means: meansOf(wrong) });
      },
      meaning(e) {
        if (e.group === 'list' || e.group === 'columns') return null;
        const n = turn(e), prompt = Isk.askAbout(e.card, known, e.a, n);
        if (e.group === 'date') { const wrong = rivals(e, 3, '', (b) => b.group === 'date'); return choice(e, e.card.meaning.replace(/\.$/, ''), wrong.map((b) => b.card.meaning.replace(/\.$/, '')), { prompt }); }
        if (e.a.kind === 'short') { const wrong = rivals(e, 3, '', isShort); return choice(e, e.a.said, wrong.map((b) => b.a.said), { prompt, means: Object.fromEntries(wrong.map((b) => [capital(b.a.said), said(b)])) }); }
        if (e.a.value) return choice(e, e.a.said, valuesLike(e), { prompt });
        if (isPair(e)) { const wrong = rivals(e, 3, '', (b) => isPair(b) && (b.topic === e.topic || b.parent === e.parent)); return choice(e, e.first, wrong.map((b) => b.first), { prompt: `Which of the following goes with \u201c${e.card.term}\u201d?`, means: Object.fromEntries(wrong.map((b) => [capital(b.first), said(b)])) }); }
        const family = (b) => ({ noun: 1, doing: 1, place: 1, in: 3, states: 4, means: 5, sense: /^to /.test(b.a.said) ? 6 : 7, role: b.a.value ? 8 : b.a.somebody ? 9 : 10 }[b.a.kind] || 2), near = rivals(e, 9, '', (b) => b.group === e.group && b.a.kind !== 'short' && family(b) === family(e) && (!e.a.person || b.a.kind === e.a.kind)), same = near.filter((b) => b.a.kind === e.a.kind && (e.a.kind !== 'noun' || Isk.namesMany(b.a.said) === Isk.namesMany(e.a.said)));
        if (e.a.kind === 'role') same.sort((x, y) => (sortOf(y) === sortOf(e)) - (sortOf(x) === sortOf(e)));
        // Names of things are given as they are; mixed ones become "It is ...", "It holds ...".
        const bare = same.length > 1 && ['noun', 'doing', 'when', 'place', 'in', 'states', 'means', 'sense', 'role'].includes(e.a.kind), wrong = bare ? same : near.filter((b) => b.a.kind !== 'noun' || b.a.plural === e.a.plural);
        const right = answerOf(e, e, bare), pairs = wrong.map((b) => [answerOf(b, e, bare), b]).filter(([t]) => t && !holds(plain(t), e.term)).slice(0, 3);
        if (!right || count(right) > 32 || pairs.length < 2) return null;
        const ask = e.a.person && e.a.kind === 'past' ? `What did ${e.card.term} do?` : /^What do(?:es)? .+ (?:do|on|to|for|with|from|in)\?$/.test(prompt) && !e.a.person && !e.a.command && e.a.kind !== 'sense' ? `Which statement about ${named(e)} is correct?` : prompt;
        return choice(e, right, pairs.map(([t]) => t), { prompt: ask, means: Object.fromEntries(pairs.map(([t, b]) => [capital(t), b.a.kind === 'role' ? said(b) : b.a.kind === 'sense' ? `Your answer is what \u201c${b.card.term}\u201d ${b.a.sign ? 'stands for' : 'means'}.` : `Your answer describes ${named(b)}.`])) });
      },
      blank(e) {
        const fact = pick(e.facts || []);
        if (!fact) return null;
        const prompt = Isk.hideTerm(fact.text, e.card.term), wrong = rivals(e, 3, fact.text);
        return prompt.split('_____').length > 3 || inName(prompt) ? null : choice(e, e.card.term, wrong.map((b) => b.card.term), { ask: e.a.tagalog ? 'Punan ang patlang' : 'Complete the sentence', prompt, why: fact.text, means: meansOf(wrong) });
      },
      group(e) {
        // "Which of the following includes diffusion and osmosis?"
        const list = e.group === 'list' ? e : null, c = list && classOf(list);
        if (!list || list.a.points || c || list.a.items.some((s) => count(s) > 5)) return null;
        const items = Isk.shuffle(list.a.items, rnd).slice(0, 3).map((s) => Isk.insideSentence(s, known)), text = items.join(' '), wrong = rivals(e, 3, text).concat(mine.filter((b) => b.group === 'thing' && !holds(plain(text), b.term) && b.parent !== e)).slice(0, 3);
        return choice(e, e.card.term, wrong.map((b) => b.card.term), { prompt: e.a.tagalog ? `Alin sa mga sumusunod ang kinabibilangan ng ${Isk.listing(items, 'at')}?` : `Which of the following includes ${Isk.listing(items)}?`, means: meansOf(wrong) });
      },
      member(e) {
        if (e.group !== 'list' || e.a.points) return null;
        const item = pick(e.a.items.filter((s) => count(s) < 9)), c = classOf(e), n = e.a.items.length, wrong = item ? strangers(e, 3) : [];
        return wrong.length < 2 ? null : choice(e, item, wrong, { prompt: e.a.tagalog ? `Alin sa mga sumusunod ang kabilang sa ${filipino(e)}?` : c ? `Which of the following is one of the ${n < 11 && !/\d/.test(c.many) ? `${Isk.inWords(n)} ` : ''}${c.many}?` : `Which of the following belongs to ${named(e)}?` });
      },
      except(e) {
        if (e.group !== 'list' || e.a.points || e.a.items.length < 3) return null;
        const items = Isk.shuffle(e.a.items.filter((s) => count(s) < 11), rnd).slice(0, 3), c = classOf(e), [other] = strangers(e, 1);
        if (!other || items.length < 3) return null;
        const card = mine.find((b) => b.term === plain(other));
        return choice(e, other, items, { ask: e.a.tagalog ? 'Hanapin ang hindi kabilang' : 'Find the one that does not belong', prompt: e.a.tagalog ? `Alin sa mga sumusunod ang HINDI kabilang sa ${filipino(e)}?` : c ? `All of the following are ${c.many}, EXCEPT:` : `${capital(named(e))} includes all of the following, EXCEPT:`, why: `${said(e)}${card && card.sentence ? ` ${card.sentence}` : ''}` });
      },
      order(e) {
        if (e.group !== 'list' || e.a.points || !e.a.of || !e.a.of.ordered || e.a.items.length < 3 || /^(?:types|kinds)$/.test(e.a.of.head)) return null;
        const { items } = e.a, c = classOf(e), inner = (s) => (count(s) > 2 || /\d/.test(s) ? `\u201c${s}\u201d` : Isk.insideSentence(s, known)), ask = 'Think about the order';
        if (!e.a.tagalog && (hard ? rnd() < 0.5 : rnd() < 0.2) && items.length < 6 && items.every((s) => count(s) < 5)) {
          const seen = new Set([items.join()]), wrong = [];
          for (let i = 0; i < 40 && wrong.length < 3; i++) { const p = [...items], x = Math.floor(rnd() * p.length), y = Math.floor(rnd() * p.length); [p[x], p[y]] = [p[y], p[x]]; if (rnd() < 0.3) p.reverse(); if (!seen.has(p.join())) { seen.add(p.join()); wrong.push(p); } }
          return choice(e, items.join(' \u2192 '), wrong.map((p) => p.join(' \u2192 ')), { ask, prompt: `Which of the following shows the ${c.many} in the correct order?` });
        }
        const i = Math.floor(rnd() * items.length), way = i === 0 ? 'first' : i === items.length - 1 && rnd() < 0.5 ? 'last' : 'after', before = items[i - 1], wrong = Isk.shuffle(items.filter((s) => s !== items[i] && s !== (way === 'after' && before)), rnd).slice(0, 3);
        if (wrong.length < 2 && way === 'after' && items.length === 3) wrong.push(before);
        const prompt = e.a.tagalog ? (way === 'after' ? `Alin ang kasunod ng ${before} sa ${filipino(e)}?` : `Alin ang ${way === 'first' ? 'una' : 'huli'} sa ${filipino(e)}?`) : way === 'after' ? `Which ${c.one} comes right after ${inner(before)}?` : `What is the ${way} ${c.one}?`;
        return choice(e, items[i], wrong, { ask: e.a.tagalog ? 'Isipin ang pagkakasunod-sunod' : ask, prompt });
      },
      compare(e) {
        if (e.group !== 'columns') return null;
        const { columns } = e.a, same = mine.filter((b) => b !== e && b.group === 'columns' && b.a.columns.map(([l]) => l).join() === columns.map(([l]) => l).join()), name = named(e), k = Math.floor(rnd() * columns.length), [label, value] = columns[k], small = label.toLowerCase();
        const why = `${capital(name)}: ${columns.map(([l, v]) => `${l} \u2013 ${v}`).join('; ')}.`, others = [...new Set(same.map((b) => b.a.columns[k][1]).filter((v) => plain(v) !== plain(value)))], once = same.every((b) => plain(b.a.columns[k][1]) !== plain(value));
        const kind = e.card.topic && Isk.isPluralWord(e.card.topic) && count(e.card.topic) < 4 && !holds(e.term, plain(Isk.singularOf(e.card.topic))) ? Isk.singularOf(e.card.topic).toLowerCase() : 'of the following';
        const yesNo = /^(?:present|absent|yes|no|none|high|low|true|false)\b/i, pairs = columns.length === 2 && [e, ...same].some((b) => yesNo.test(b.a.columns[0][1]));
        if (pairs && plain(columns[0][1]) !== plain(columns[1][1])) {
          const show = ([[a, x], [b, y]]) => `${a}: ${Isk.insideSentence(x)} \u00b7 ${b}: ${Isk.insideSentence(y)}`, swapped = [[columns[0][0], columns[1][1]], [columns[1][0], columns[0][1]]];
          return choice(e, show(columns), [show(swapped), ...same.map((b) => show(b.a.columns)).filter((s) => s !== show(columns) && s !== show(swapped)).slice(0, 2)], { ask: 'Think of the comparison', prompt: `Which comparison is correct for \u201c${e.card.term}\u201d?`, why });
        }
        if (once && rnd() < 0.5 && same.length > 1) return choice(e, e.card.term, Isk.shuffle(same, rnd).slice(0, 3).map((b) => b.card.term), { ask: 'Think of the comparison', prompt: `Which ${kind} has \u201c${value}\u201d as its ${small}?`, why });
        return others.length > 1 ? choice(e, value, Isk.shuffle(others, rnd).slice(0, 3), { ask: 'Think of the comparison', prompt: count(small) === 1 && !Isk.isPluralWord(small) ? `What is the ${small} of ${name}?` : `What is listed under \u201c${label}\u201d for \u201c${e.card.term}\u201d?`, why }) : null;
      },
      judge(e) {
        const near = mine.filter((b) => b !== e && b.group !== 'columns' && (b.topic === e.topic || b.parent === e.parent)), b = pick(near.length ? near : mine.filter((x) => x !== e));
        if (!b) return null;
        const one = statement(e, rnd() < 0.5, false), two = statement(b, rnd() < 0.5, false);
        if (!one || !two || one.text === two.text || count(one.text) + count(two.text) > 64) return null;
        const tl = e.a.tagalog, options = tl ? ['Ang unang pahayag lamang ang tama', 'Ang ikalawang pahayag lamang ang tama', 'Parehong tama ang mga pahayag', 'Parehong mali ang mga pahayag'] : ['Only statement I is true', 'Only statement II is true', 'Both statements are true', 'Both statements are false'];
        return base('choice', e, { ask: tl ? 'Suriin ang dalawang pahayag' : 'Judge the two statements', prompt: tl ? 'Alin ang tama tungkol sa mga pahayag?' : 'Which of these is correct?', lines: [one.text, two.text], truths: [one.right, two.right], options, answer: options[one.right ? (two.right ? 2 : 0) : two.right ? 1 : 3], why: [one, two].map((s, i) => (s.right ? '' : `${['I', 'II'][i]}. ${s.why}`)).filter(Boolean).join('\n') });
      },
      claim(e, wanted) {
        const s = statement(e, wanted, false) || statement(e, !wanted, false);
        return s && base('truefalse', e, { ask: e.a.tagalog ? 'Tama o mali?' : 'True or false?', prompt: s.text, answer: s.right, why: s.why });
      },
      fact(e, wanted) {
        const s = e.facts && e.facts.length && (statement(e, wanted, true) || statement(e, !wanted, true));
        return s ? base('truefalse', e, { ask: e.a.tagalog ? 'Tama o mali?' : 'True or false?', prompt: s.text, answer: s.right, why: s.why }) : null;
      },
      name(e) {
        if (e.group === 'list' || e.group === 'columns' || e.card.term.length > 44) return null;
        // "What is the largest planet?" The answer is what the card says, not its term.
        if (e.a.kind === 'role') return base('identify', e, { ask: 'Type the answer', prompt: Isk.askAbout(e.card, known, e.a), answer: e.a.said, person: e.a.somebody, value: Boolean(e.a.value), others: mine.filter((b) => b.a.kind === 'role' && b.meaning !== e.meaning).map((b) => b.a.said) });
        // The other way round: "What does RAM stand for?"
        if (isShort(e) && turn(e) % 2) return base('identify', e, { ask: 'Type it in full', prompt: Isk.askAbout(e.card, known, e.a), answer: e.a.said, others: mine.filter((b) => isShort(b) && b.meaning !== e.meaning).map((b) => b.a.said) });
        return base('identify', e, { ask: e.a.tagalog ? 'Tukuyin ang sagot' : 'Identify what is described', ...asks(Isk.questionOf(e.card, { known, turn: turn(e), apart: e.a, one: kindOf(e) })), answer: e.card.term, person: Boolean(e.a.person), also: mine.filter((b) => b.term !== e.term && b.meaning === e.meaning).map((b) => b.card.term), others: mine.filter((b) => b.term !== e.term && b.meaning !== e.meaning).map((b) => b.card.term) });
      },
      fill(e) {
        const fact = pick(e.facts || []);
        if (!fact || e.card.term.length > 44) return null;
        const prompt = Isk.hideTerm(fact.text, e.card.term);
        return prompt.split('_____').length > 3 ? null : base('identify', e, { ask: e.a.tagalog ? 'Punan ang patlang' : 'Fill in the blank', prompt, why: fact.text, answer: e.card.term, person: Boolean(e.a.person), others: mine.filter((b) => b.term !== e.term).map((b) => b.card.term) });
      },
      all(e) {
        if (e.group !== 'list' || e.a.points || e.a.items.length > 12 || e.a.items.some((s) => count(s) > 12)) return null;
        const n = e.a.items.length;
        return base('list', e, { ask: e.a.tagalog ? `Ibigay ang ${n}, kahit hindi sunod-sunod` : n === 2 ? 'Give both, in any order' : `Give all ${n}, in any order`, prompt: Isk.askForAll(e.card, known, e.a), answers: e.a.items, why: '' });
      },
    };

    /** Two short things that belong together, such as a country and its capital. */
    const isPair = (e) => e.group === 'thing' && e.a.kind === 'loose' && !e.a.tagalog && count(e.first) < 4;

    /** Wrong numbers for "100 \u00b0C": the others of the lesson in the same unit. */
    const unitOf = (e) => plain(e.a.said.replace(/[\d.,-]+/g, ''));
    const valuesLike = (e) => rivals(e, 3, '', (b) => b.a.value && unitOf(b) === unitOf(e)).map((b) => b.a.said);

    /** When did it happen? The wrong dates are others of the lesson: first those that are written in the same way. */
    function dates(e) {
      const isYear = (t) => /^\d{4}$/.test(t.trim()), { term } = e.card, others = Isk.shuffle(mine.filter((b) => b !== e && b.group === 'date' && b.meaning !== e.meaning).map((b) => b.card.term), rnd), same = others.filter((t) => isYear(t) === isYear(term));
      const more = isYear(term) ? Isk.shuffle(years.filter((y) => y !== term && !others.includes(y)), rnd) : [];
      return choice(e, term, [...same, ...more, ...others.filter((t) => !same.includes(t))].slice(0, 3), asks(Isk.questionOf(e.card, { known, among: true, apart: e.a })));
    }

    /* Putting it together ---------------------------------------------- */

    const tally = {}, used = new Map(), asked = new Set(), out = [];
    let truths = 0;
    /** One more question about this card, of a kind that was used least. */
    function next(e, kinds) {
      const done = used.get(e) || used.set(e, new Set()).get(e);
      const order = Isk.shuffle(kinds, rnd).sort((a, b) => (tally[a] || 0) - (tally[b] || 0));
      for (const type of order) {
        const forms = Object.entries(FORMS[type]).filter(([f, w]) => w[at] && !done.has(f)).map(([f, w]) => [f, ((tally[f] || 0) + rnd()) / w[at]]).sort((a, b) => a[1] - b[1]);
        for (const [form] of forms) {
          const q = BUILD[form](e, truths > 0 ? false : truths < 0 ? true : rnd() < 0.5);
          done.add(form);
          if (!q || asked.has(`${q.prompt}${(q.lines || []).join()}`)) continue;
          asked.add(`${q.prompt}${(q.lines || []).join()}`);
          if (type === 'truefalse') truths += q.answer ? 1 : -1;
          tally[type] = (tally[type] || 0) + 1; tally[form] = (tally[form] || 0) + 1;
          return { ...q, form };
        }
      }
      return null;
    }

    // The weakest terms come first, and each is asked once before any comes back in another form.
    const rank = (e) => (e.card.streak || 0) + (e.weak ? 1.5 : 0), queue = Isk.shuffle(mine, rnd).sort((a, b) => rank(a) - rank(b));
    const fill = (kinds) => {
      for (let added = true, rounds = 0; added && out.length < most && rounds < 5; rounds++) {
        added = false;
        const round = [];
        for (const e of queue) {
          if (out.length + round.length >= most) break;
          const q = next(e, kinds);
          if (q) { round.push(q); added = true; }
        }
        out.push(...Isk.shuffle(round, rnd));
      }
    };
    fill(types);
    // Only enumeration was chosen, and there is no list: better another question than none.
    if (!out.length) fill(Object.keys(Isk.TYPES));
    return out;
  };

  /** How many questions a reviewer can give, for the length picker. */
  Isk.quizCapacity = function (from, types, level = 'average', most = 20) {
    let seed = 7;
    return Isk.makeQuiz(from, { count: most, types, level, rnd: () => (seed = (seed * 16807) % 2147483647) / 2147483647 }).length;
  };
})(globalThis.Isk = globalThis.Isk || {});
