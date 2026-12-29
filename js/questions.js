/* How a quiz asks: every form of question that js/quiz.js mixes, with its wrong answers.
 *
 *   Isk.questionForms(found, { at, rnd, seen }) -> { term(entry), meaning(entry), claim(entry, wanted), ... }
 *
 * Each of them gives a question, or null where the lesson does not have enough for one. `found`: what js/quiz.js knows
 * about the lesson, `at`: 0 easy, 1 average, 2 difficult, `seen`: what was asked already.
 *
 * A quiz keeps to the words of its lesson. Terms and meanings are asked as they are written there, wrong answers are
 * other terms, meanings, years and numbers of the same lesson, and a false statement mixes two things that the lesson
 * says. No word, name or number is made up; only "four stages" may become "five" (tests/quiz.test.js checks this).
 * There are no stories and no examples from outside either: those belong to the summary (js/life.js).
 *
 * What makes a question worth asking: it is a full sentence, its wrong answers are of the same kind as the right
 * one and come from the same topic, and a false statement is wrong in one detail only. js/language.js writes the
 * sentences.
 */
(function (Isk) {
  'use strict';

  const { capital } = Isk;
  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const plain = (s) => Isk.plainWords(s), holds = (text, term) => Isk.holdsTerm(text, term);
  const lower = (s) => s.replace(/^(?:The|An?|Ang|Si) (?=.)/, (x) => x.toLowerCase());
  const ended = (s) => (/[.!?\u2026]["\u201d\u2019')\]]*$/.test(s) ? s : `${s}.`);
  // "Set key-frames for controllers" says the same as "key-frame the controllers": endings do not count.
  const stem = (w) => Isk.singularOf(w).replace(/^(.{3,}?)(?:ing|ed|e)$/, '$1');
  const content = (s) => new Set(plain(s).split(' ').filter((w) => w.length > 3).map(stem));
  /** How much of what one text says is in the other, 0 to 1. */
  const overlap = (x, y) => { const small = Math.min(x.size, y.size); let both = 0; if (small) for (const w of x) if (y.has(w)) both += 1; return small ? both / small : 0; };
  const shared = (a, b) => overlap(content(a), content(b));
  /** The same for two entries. "1st president of ..." and "2nd president of ..." differ in one word, and that word is the point. */
  const alike = (a, b) => (a.line.length > 2 && a.line.length === b.line.length && a.line.filter((w, i) => w !== b.line[i]).length === 1 ? 0 : overlap(a.words, b.words));

  // Words that turn a sentence into its opposite. Both have to be words of the lesson.
  const OPPOSITES = `high low,higher lower,highest lowest,increase decrease,increases decreases,increased decreased,internal external,inside outside,before after,largest smallest,large small,larger smaller,more less,most least,always never,
    maximum minimum,enters leaves,positive negative,upper lower,above below,north south,east west,northern southern,eastern western,hot cold,warm cool,temporary permanent,public private,direct indirect,fast slow,faster slower,strong weak,stronger weaker,
    living non-living,hardware software,input output,import export,buyers sellers,producers consumers,strengthens weakens,absorbs releases,won lost,victory defeat,authorized unauthorized,encrypt decrypt,encrypted decrypted,encryption decryption,
    symmetric asymmetric,synchronous asynchronous,static dynamic,active passive,manual automatic,manually automatically,primary secondary,local remote,wired wireless,online offline,horizontal vertical,formal informal,simple complex,short long,shorter longer,
    begins ends,start end,allows prevents,permit deny,permits denies,accept reject,sender receiver,parent child,client server,centralized decentralized,qualitative quantitative,independent dependent,
    mataas mababa,malaki maliit,mahaba maikli,una huli,bago matapos`.split(/,\s*/).map((p) => p.split(' '));
  // Of these the lesson may say the same about both: "new hardware has to be tested", and so has new software.
  const SIDES = /^(?:hardware|input|import|buyers|producers|internal|inside|public|direct|local|wired|online|parent|client|sender|living|static|manual|manually|north|east|northern|eastern|formal|qualitative|centralized|horizontal)$/;
  // The same few things are asked about every card of a lesson.
  const remember = (find) => { const all = new Map(); return (x) => { if (!all.has(x)) all.set(x, find(x)); return all.get(x); }; };
  const SMALL_NUMBERS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

  /** "Kinds of networks" -> "kind of network", "Stages of mitosis" -> "stage of mitosis". */
  const oneOf = (of) => of.one + (/^(?:kind|type|sort|form|class)$/.test(of.head) ? of.tail.replace(/( of )([\p{L} -]+)$/u, (m, link, what) => link + Isk.singularOf(what)) : of.tail);

  // Nobody takes a person for one of "the four goals of the Movement".
  const PEOPLE = /^(?:leader|hero|member|president|writer|author|founder|reformist|scientist|philosopher|person|people|character|thinker|theorist|king|queen|general|man|woman|contributor|proponent|teacher|artist|poet|bayani|manunulat|may-akda|tauhan|pangulo)$/i;
  // A topic such as "Parts of the cell" says what its terms are: "Which part of the cell stores water?"
  const CLASS = /^(?:part|type|kind|stage|step|phase|branch|law|element|device|tool|method|technique|organ|organelle|system|subsystem|theory|hero|leader|scientist|writer|philosopher|figure|character|disease|vitamin|mineral|force|rock|muscle|bone|layer|planet|continent|region|instrument|sport|skill|component|unit|structure|vessel|process|principle|strategy|approach|level|category|function|property|state|group|algorithm|protocol|attack|threat|model|standard|topology|criterion|service|operation)$/i;
  // "First Lady _____" and "Mount _____": the name goes on, so another one does not fit there.
  const inName = (sentence) => /(?:^|[\s("\u201c])(?:\S+ \p{Lu}\p{L}*|President|Conde|Don|Do\u00f1a|General|Queen|King|Emperor|Pope|Saint|Sir|Dr\.|Mrs?\.|Father|Mount|Lake|Pangulong|Heneral) _____/u.test(sentence);

  Isk.questionForms = function ({ mine, lists, told, known, title, text: lessonText, words, years, shares, reasons, true: isTrue }, { at, rnd, seen }) {
    const easy = at === 0, hard = at === 2, pick = (list) => list[Math.floor(rnd() * list.length)], isPhrase = remember(Isk.isPhrase), shapeOf = remember(Isk.shapeOf);
    const said = (e) => e.sentence || ended(`${e.side ? Isk.sayName(e.card.term, known) : e.card.term}: ${e.card.meaning}`), meaningOf = (e) => `d:${e.id}`, listOf = (e) => `l:${e.id}`;
    const named = (e) => lower(Isk.subjectOf(e.label ? { ...e.a, term: e.name, kind: 'noun', bare: false, said: '' } : e.a, known));
    const filipino = (e) => e.card.term.toLowerCase().replace(/^ang /, '');
    /** "one of the four stages of mitosis" -> { many: "stages of mitosis", ... } as they stand in a question, or null for a mere heading. */
    // "Parts" alone: of what? `all`: "the three types of firewalls", but only "the operating systems in the lesson", as there are more of them.
    const classOf = (e) => { const { of } = e.a; if (!Isk.isClassName(e.a) || (of.open && of.tail) || count(of.many + of.tail) < 2) return null; const many = of.many + of.tail, n = e.a.items.length; return { one: oneOf(of), many, all: of.open ? `the ${many} in the lesson` : `the ${n < 11 && !/\d/.test(many) ? `${Isk.inWords(n)} ` : ''}${many}` }; };
    const inQuotes = (text) => `\u201c${Isk.noQuotes(text)}\u201d`, item = (s) => (count(s) > 2 || /\d/.test(s) || isPhrase(s) ? inQuotes(s) : Isk.itemInside(s, known));
    const only = (list) => list.filter((f) => !seen.has(f.fact)); // what was not asked yet
    const tellsEnough = (f) => content(f.hidden.replace('_____', '')).size > 3; // not "The _____ will be small at first"
    const fresh = (s) => !seen.shown.has(s.fact); // no statement stands in two questions

    /* Wrong answers ---------------------------------------------------- */

    // In a very long lesson those that could be taken for each other stand near each other.
    const NEAR = 300, places = new Map(mine.map((e, i) => [e, i])), pool = (e) => { const place = places.has(e) ? places.get(e) : mine.findIndex((b) => b.topic === e.topic), from = Math.max(0, Math.min(mine.length - NEAR, place - NEAR / 2)); return mine.length > NEAR ? mine.slice(from, from + NEAR) : mine; };
    const sort = (e) => (e.group === 'points' || e.group === 'columns' ? 'thing' : e.group);
    // A year is no answer to "Who ...?", a person is none to "Which process ...?", and "Filipinos" are not the founder of anything.
    const mixes = (b, e) => (sort(b) === sort(e) ? sort(e) !== 'person' || !b.a.plural === !e.a.plural : !/person|date|list/.test(sort(b) + sort(e)));
    const related = (b, e) => e.term.split(' ').some((w) => w.length > 3 && b.term.split(' ').includes(w)); // "primary group", "secondary group"
    /** Would the question name its own answer, or fit anything? Next to "non-blocking send" the words of "blocking send" are no help. */
    const obvious = (e) => e.vague || e.tells === 2 || (e.tells && !mine.some((b) => b !== e && related(b, e)));

    /** Is one the subject of the lesson, or of the part in which the other stands? What is said of a part can be true of the whole. */
    const covers = (x, y) => x.core.length > 3 && x !== y && !holds(title, y.core) && (holds(y.topic, x.core) || holds(title, x.core));

    /** Terms that could be taken for this one: the same kind of thing, from the same list or topic. `text`: what is asked. `long`: meanings of a like length. `wide`: more general ones too. */
    function rivals(e, n, { text = '', fits = () => true, long = false, wide = false } = {}) {
      const asked = plain(text), had = new Set([e.term]);
      return pool(e).filter((b) => b !== e && mixes(b, e) && b.side === e.side && (b.trouble < 4 || e.trouble >= 4) && !had.has(b.term) && had.add(b.term) && b.meaning !== e.meaning && !holds(b.core, e.core) && !holds(e.core, b.core) && !holds(asked, b.core) && alike(b, e) < 0.7 && (wide || !covers(b, e)) && fits(b))
        .map((b) => {
          const near = (b.parent && b.parent === e.parent ? 1.4 : 0) + (b.topic && b.topic === e.topic ? 0.7 : 0) + (related(b, e) ? 0.5 : 0);
          return [(sort(b) === sort(e) ? 0 : 3) + (b.a.plural === e.a.plural ? 0 : 0.5) + (b.deed === e.deed ? 0 : 0.6) + (b.order === e.order ? 0 : 1.2) + (b.act === e.act ? 0 : 0.5) + (b.proper === e.proper ? 0 : 0.4) + (b.how === e.how ? 0 : 1) + (Isk.isGroup(b.name) === Isk.isGroup(e.name) ? 0 : 0.8) + Math.abs(b.nameSize - e.nameSize) * 0.15 + (long ? Math.min(1.5, Math.abs(b.size - e.size) * 0.06) : 0) + Math.max(0, b.trouble - e.trouble) - near * (easy ? 0.2 : hard ? 1.3 : 1) + rnd() * (easy ? 1.6 : 0.6), b];
        }).sort((x, y) => x[0] - y[0]).map(([, b]) => b)
        // "Eisenhower" and "General Eisenhower" are one and the same.
        .reduce((out, b) => (out.length < n && !out.some((x) => holds(x.core, b.core) || holds(b.core, x.core)) ? [...out, b] : out), []);
    }

    const remarksOf = (e) => (e.group === 'points' ? { ...e.a, items: e.a.items.filter((s) => !heads.has(plain(s))) } : e.a);
    const persons = new Set(mine.filter((b) => b.group === 'person').map((b) => b.term));
    // "Properties of a link" may stand in a list, but it only heads what follows and says nothing itself.
    const heads = new Set(mine.filter((b) => /^(?:list|points)$/.test(b.group)).map((b) => b.term));
    const ofPeople = remember((list) => Boolean(list.a.of && PEOPLE.test(list.a.of.head)) || list.a.items.some((s) => persons.has(plain(s))));

    /** "Testing" of "types of testing", where it stands in nearly each of them: "unit testing", "system testing". Next to these a "worm" would be no choice at all. */
    const echoOf = remember((e) => { const all = e.a.items.map(plain); return e.term.split(' ').filter((w) => w.length > 3).flatMap((w) => [w, Isk.singularOf(w)]).find((w) => all.filter((s) => holds(s, w)).length > all.length * 0.6) || ''; });
    /** "Easy to change" beside "train the team", or one word beside a sentence: a choice like that gives itself away. Sentences and things count as one, because "the cables cost money" can be read as both. */
    const standsOut = (s, like) => like.length > 0 && like.every((t) => shapeOf(s).replace('whole', 'thing') !== shapeOf(t).replace('whole', 'thing') || Math.abs(count(t) - count(s)) > 7 || (count(s) < 3 && count(t) > 2));
    /** What stands in other lists and is no part of this one. Next to remarks, what is said about other things. `like`: what it should look like. */
    function strangers(e, n, { not = '', like = [] } = {}) {
      const unlike = (s) => (standsOut(s, like) ? 3 : like.length && !like.some((t) => shapeOf(t) === shapeOf(s)) ? 0.6 : 0);
      const people = ofPeople(e), own = new Set(e.a.items.map(plain)), had = new Set([e.term]), long = e.a.items.reduce((m, s) => m + count(s), 0) / e.a.items.length, forms = new Set(e.a.items.map(Isk.formOf)), tells = e.group === 'list' && !forms.has('thing'), echo = echoOf(e), remarks = (e.group === 'points' && long > 2.5) || (tells && long > 1.4 && !e.a.how), sameForm = (s) => (e.a.how ? Isk.saysHow(s) : e.group === 'points' ? !not || remarks || Isk.formOf(s) === Isk.formOf(not) : forms.has(Isk.formOf(s))) && (!echo || holds(plain(s), echo)), isCode = (s) => /^\S{1,6}$/.test(s) && /\d|^\p{Lu}+$/u.test(s), codes = e.a.items.every(isCode), isFormula = (s) => /[=<>\u2264\u2265^\u221a\u2211]|\bmod\b/.test(s), formulas = e.a.items.some(isFormula), out = [];
      const near = (b) => (b.topic === e.topic ? 0.4 : 0) + (b.a.of && e.a.of && b.a.of.head === e.a.of.head ? 0.5 : 0), under = (b) => b.topic === e.term || own.has(b.term), others = mine.filter((l) => l !== e && /^(?:list|points)$/.test(l.group) && l.trouble < 4 && ofPeople(l) === people && !under(l));
      const names = [...others.flatMap((l) => l.a.items.map((name) => ({ name, near: near(l) + (l.group === e.group ? 0.6 : 0) }))),
        ...pool(e).filter((b) => b.group === (people ? 'person' : 'thing') && b.parent !== e && b.trouble < 4 && !under(b) && (!remarks || (!b.label && Isk.hideTerm(b.first, b.name) === b.first))).flatMap((b) => (remarks ? b.first.split(/;\s+/).filter((s) => !/^(?:it|they|this|these|which|and|or|but|so|then)\b/i.test(s)).map(capital) : [b.name]).map((name) => ({ name, near: near(b) + 0.2 })))];
      for (const x of names.map((s) => ({ ...s, rank: Math.abs(count(s.name) - long) * 0.25 - s.near + unlike(s.name) + rnd() * 0.8 })).sort((p, q) => p.rank - q.rank)) {
        const key = plain(x.name);
        if (out.length >= n) break;
        if (!key || had.has(key) || (out.length > 1 && standsOut(x.name, like)) || !sameForm(x.name) || isCode(x.name) !== codes || (isFormula(x.name) && !formulas) || !Isk.isSound(x.name) || count(x.name) > 15 || (remarks && heads.has(key)) || [...own].some((o) => o === key || holds(o, key) || holds(key, o) || (remarks && shared(o, key) > 0.5)) || holds(e.term, key) || holds(key, e.term) || holds(plain(not), key)) continue;
        had.add(key); out.push(x.name);
      }
      return out;
    }

    /** What js/language.js asks: the small line above it, if it has one, and the question. */
    const asks = ({ ask, text }) => ({ ...(ask && { ask }), prompt: text });
    // "ls", "cd" and "cat" stay as they are typed.
    const typed = (s) => Isk.isCommand(s, known) || Isk.isCommandLine(s) || /^--?\w/.test(s);
    const shown = (options) => (options.some((s) => /^(?![aeiouy])[b-df-hj-np-tv-xz]{2,5}$/.test(s)) || options.every((s) => typed(s.split(' \u2013 ')[0])) ? (s) => s : capital);
    const mix = (options) => { const list = [...new Set(options.map(shown(options)))]; return list.every((s) => /^\D{0,12}\d{3,4}$/.test(s)) ? list.sort((a, b) => a.match(/\d+$/)[0] - b.match(/\d+$/)[0]) : Isk.shuffle(list, rnd); };
    const base = (type, e, more) => ({ type, cardId: e.card.id, term: e.card.term, meaning: e.card.meaning, why: said(e), tl: e.a.tagalog, fact: meaningOf(e), ...more });
    const choice = (e, answer, wrong, more) => {
      const options = mix([answer, ...wrong]);
      return options.length > 2 || (options.length === 2 && mine.length < 4) ? base('choice', e, { ask: e.a.tagalog ? 'Piliin ang tamang sagot' : 'Choose the best answer', ...more, options, answer: shown([answer, ...wrong])(answer) }) : null;
    };
    const meansOf = (list) => Object.fromEntries(list.map((b) => [capital(b.name), said(b)]));

    /* Statements ------------------------------------------------------- */

    /** What is said about `m` as a sentence about another one, or null where it would be read in another way: a "published key" is a key, but "Rizal: published a book" is a deed. */
    function saidOfOther(term, m, meaning, tell = Isk.sentenceOf, ...more) {
      const a = Isk.takeApart({ term, meaning }, known);
      return a.kind === Isk.takeApart({ term: m.card.term, meaning }, known).kind ? tell({ term, meaning }, known, a, ...more) : null;
    }

    /** "a" and "an" as they have to be before a word that was changed. */
    const agree = (text) => text.replace(/\b([Aa])n? (?=["\u201c\u2018]?(two|three|four|five|six|seven|eight|nine|\p{L}+)\b)/gu, (m, a, next) => (changed.has(next.toLowerCase()) ? `${a}${/^eight$/i.test(next) || /^an /.test(Isk.withArticle(`${next} thing`)) ? 'n' : ''} ` : m));
    const changed = new Set([...OPPOSITES.flat(), ...SMALL_NUMBERS]);
    const swapWord = (text, a, b) => text.replace(new RegExp(`(^|[^\\p{L}-])(${a}|${b})(?=$|[^\\p{L}-])`, 'giu'), (m, before, w) => { const to = w.toLowerCase() === a ? b : a; return before + (/^\p{Lu}/u.test(w) ? capital(to) : to); });

    // "Largest planet" and "Longest river", "National bird" and "National tree": answers that can be taken for each other.
    const sortOf = (e) => (e.a.value ? 'value' : e.a.somebody ? 'somebody' : /^(?:the )?(?:\p{L}+est|most|least) /iu.test(e.card.term) ? 'est' : e.term.split(' ')[0]);
    /** Can what is said about one be said about the other, as far as grammar goes? */
    const sameSort = (x, e) => x.deed === e.deed && x.order === e.order && (e.a.kind !== 'role' || (sortOf(x) === sortOf(e) && !e.a.value)) && !x.label === !e.label && x.a.plural === e.a.plural && x.a.person === e.a.person && x.trouble < 1.5 && !['list', 'columns', 'date', 'short'].includes(x.a.kind) && (x.a.kind !== 'noun' || e.a.kind !== 'noun' || Isk.namesMany(x.a.said) === Isk.namesMany(e.a.said));

    /** Does the other word make this sentence wrong, and is it still one? */
    function turns(text, a, b) {
      if (a === 'most') return /\b(?:the|is|are|was|were|be|its|their|perhaps|path of) (?:most|least) \p{L}|\b(?:most|least) \p{L}+ly\b/iu.test(text); // not "Most data is stored ..."
      if (a === 'start') return /\bthe (?:start|end) of\b/i.test(text); // not "writes to one end of the pipe"
      // "Rules permit or restrict traffic": with "deny" it is still true, as the other half of it stays.
      if (new RegExp(`(?:^|[^\\p{L}-])(?:(?:${a}|${b}) or|or (?:${a}|${b})|soon (?:before|after))(?![\\p{L}-])`, 'iu').test(text)) return false;
      // "It can be large": it can be small as well.
      return /^(?:more|\p{L}+er|before)$/u.test(a) || !new RegExp(`\\b(?:can|may|might|could) (?:[^\\s,;:]+ ){0,3}(?:${a}|${b})(?![\\p{L}-])`, 'iu').test(text);
    }

    /** The same sentence with one detail that is wrong, or null. What is wrong stands somewhere else in the lesson. */
    const TWISTS = {
      opposite(text, e) {
        const free = Isk.hideTerm(text, e.name), at0 = (w) => Isk.placeOf(free, w, { edge: /[\p{L}-]/u });
        // With both of them in it, it only turns around when it goes "from high to low".
        const found = OPPOSITES.filter(([a, b]) => words.has(a) && words.has(b) && !(e.group === 'told' && SIDES.test(a)) && turns(free, a, b) && (at0(a) || at0(b)) && (!(at0(a) && at0(b)) || new RegExp(`\\bfrom (?:\\p{L}+ )*(?:${a}|${b})\\b.* to \\b`, 'iu').test(free)));
        const changed = found.length && swapWord(text, ...pick(found));
        // "more than one" and "at least" say something else.
        const [, few, what] = (changed || '').match(/\b(less|least) (\p{L}+)/iu) || [];
        if (few && Isk.isPluralWord(what.toLowerCase())) return null;
        return changed && changed !== text && !/\b(?:less than one|at most|most of|least of|first|last|no less|not less) /i.test(changed) && !/\b(?:at|no|not|all the) (?:more|less|most|least)\b/i.test(text) ? changed : null;
      },
      number(text, e) {
        if (e.group === 'told' && /:|\b(?:can|may|might|could)\b/.test(text)) return null; // "three operations: send and receive" can be counted
        if (e.a.value) { const [other] = valuesLike(e); return other ? text.replace(e.a.said, other) : null; }
        // Not the years in which somebody lived, "(1776\u20131847)", and no other span of time.
        const free = Isk.hideTerm(text, e.name).replace(/\([^()]*\d{4}\s?[-\u2013]\s?\d{4}\)|\b\d{4}\s?[-\u2013]\s?\d{2,4}\b/g, ''), year = free.match(/\b(?:1[4-9]\d\d|20[0-4]\d)\b/g) || [];
        if (year.length) {
          const old = pick(year), inOrder = (y) => Math.abs(y - old) < (old < 1800 ? 120 : 50) && year.every((other) => other === old || (other - y) * (other - old) > 0), others = years.filter((y) => !text.includes(y) && inOrder(y)).sort((x, y) => Math.abs(x - old) - Math.abs(y - old)).slice(0, 3);
          return others.length ? text.replace(old, pick(others)) : null;
        }
        const [some] = free.match(/\b(?:two|three|four|five|six|seven|eight|nine)\b(?= \p{L})/iu) || [], other = some && pick(SMALL_NUMBERS.filter((w) => w !== some.toLowerCase() && words.has(w)));
        if (other) return text.replace(some, /^\p{Lu}/u.test(some) ? capital(other) : other);
        const [share] = free.match(/\b\d{1,2}(?:\.\d+)?(?= ?%)/) || [], now = share && pick(shares.filter((n) => n !== share && !free.includes(n)));
        return now ? text.replace(share, now) : null;
      },
      /** What another one is, said of this one: "Diffusion is the movement of water ...". */
      swap(text, e, anywhere = easy) {
        if (!e.sentence || e.label || e.a.kind === 'whole') return null; // a sentence that names its own term is about that one
        if (e.a.kind === 'short') { const [other] = misread(e, 1); return other ? `${e.card.term} stands for ${other}.` : null; }
        for (const b of rivals(e, 4, { long: true, wide: true, fits: (x) => !covers(e, x) && sameSort(x, e) && x.a.kind === e.a.kind && (anywhere || x.topic === e.topic) && alike(x, e) < 0.6 })) {
          const s = /^(?:sense|role)$/.test(e.a.kind) ? Isk.sentenceOf(e.card, known, { ...b.a, term: e.card.term, plural: e.a.plural }) : saidOfOther(e.card.term, b, b.first);
          if (s && s !== text && !holds(plain(b.first), e.core) && count(s) < 40) return s;
        }
        return null;
      },
      /** The same with something of another topic, which is easier to notice. */
      far: (text, e) => TWISTS.swap(text, e, true),
      /** The right words about the wrong one: "Myelin sheath carries messages away from the cell body." */
      name(text, e) {
        if (!e.sentence || e.label || ['short', 'whole', 'date'].includes(e.a.kind)) return null;
        for (const b of rivals(e, 3, { fits: (x) => sameSort(x, e) && (easy || x.topic === e.topic) })) {
          const s = /^(?:sense|role)$/.test(e.a.kind) ? Isk.sentenceOf(b.card, known, { ...e.a, term: b.card.term, plural: b.a.plural }) : saidOfOther(b.card.term, e, e.first);
          if (s && !holds(plain(e.first), b.core) && count(s) < 40) return s;
        }
        return null;
      },
    };
    const twist = (text, e, how) => { for (const h of how) { const t0 = TWISTS[h](text, e), t = t0 && /^(?:opposite|number)$/.test(h) ? agree(t0) : t0; if (t && t !== text && !isTrue.has(plain(t))) return t; } return null; };

    /** After "a typical _____" stands something that can be counted, and no "least privilege". */
    const oneAt = (hidden) => (/\ban? (?:\p{L}+ )?_____/iu.test(hidden) ? (b) => !b.a.plural && Isk.canCount(Isk.headWord(b.name).toLowerCase()) : () => true);

    /** Another name where this one stands: "Andres Bonifacio wrote the Kartilya". */
    function otherName(text, e) {
      let m = Isk.hideTerm(text, e.name).replace(/_____\.(?=,| \p{Ll})/u, '_____');
      if (m.split('_____').length !== 2 || inName(m) || /[\p{L}\d-]_____|_____[-\u2013\p{L}\d]/u.test(m)) return null;
      // Another example is no mistake: "networks such as _____ and the internet", "devices (routers, _____)".
      if (/\([^()]*_____|\b(?:such as|like|includ(?:es?|ing)|e\.g\.,?|i\.e\.,?|for example,?|for instance,?|especially|gaya ng|tulad ng|halimbawa)\s[^.;]*_____/i.test(m)) return null;
      const word = atBlank(e, { text, hidden: m }), year = (x) => /^\d{4}$/.test(x.card.term.trim()), [b] = rivals(e, 1, { text, fits: (x) => sort(x) === sort(e) && (x.a.person === e.a.person) && x.proper === e.proper && x.order === e.order && oneAt(m)(x) && Boolean(inForm(x, word, e)) && x.trouble < 1.5 && (e.group !== 'date' || year(x) === year(e)) });
      if (!b) return null;
      // "the writer of the _____", "The _____ decides ...": not "the La Solidaridad" and "the skinning", where the lesson says them without "the".
      const [, next = ''] = m.match(/_____ ([\p{L}'\u2019-]+)/u) || [], { helpers, baseOf, prepositions } = Isk.VERBS;
      if (/\bthe _____/i.test(m) && !b.a.plural && !/^(?:the|an?|ang|si) /i.test(named(b)) && (!next || helpers.has(next) || baseOf(next) || (b.proper && prepositions.has(next)))) m = m.replace(/\bthe _____/i, '_____');
      // "founded _____" takes "the Propaganda Movement", "the first _____" only "Propaganda Movement".
      const start = /^(?:the |an? )?_____/i.test(m), before = (m.match(/([\p{L}'\u2019]+) _____/u) || [])[1], name = !/^(?:called|named|termed|dubbed)$/.test(before || '') && !/\b(?:known|referred to) as _____/.test(m) && (!before || Isk.VERBS.all.has(before.toLowerCase()) || /^(?:of|in|on|at|by|for|from|with|to|into|and|or|than|as|during|under|over|between|\p{L}+ed|founded|led|wrote|began|became)$/u.test(before)) ? (inForm(b, word) === b.name ? named(b) : Isk.termInside(inForm(b, word), known)) : Isk.termInside(inForm(b, word), known);
      const out = m.replace(/(?:\ban? )?_____/i, (x) => { const one = /^an? /i.test(x) ? Isk.withArticle(name) : name; return start && m.startsWith(x) ? capital(one) : one; });
      return isTrue.has(plain(out)) ? null : out;
    }

    /** What the lesson says about a term in another place, true or false: { text, right, why, fact }. */
    function factOf(e, want) {
      const left = only(e.facts || []), fact = pick(left.filter(fresh)) || (seen.strict ? null : pick(left));
      if (!fact) return null;
      if (want) return { text: fact.text, right: true, why: fact.text, fact: fact.fact };
      // Another term of the sentence is less easy to notice than the one it is about.
      const others = easy ? [] : mine.filter((b) => b !== e && b.term.length > 3 && b.trouble < 1 && sort(b) !== 'list' && !b.side && holds(fact.plain, b.term) && !holds(b.term, e.term) && !holds(e.term, b.term));
      const ways = Isk.shuffle([() => (e.group === 'told' ? null : otherName(fact.text, e)), () => (others.length && e.group !== 'told' ? otherName(fact.text, pick(others)) : null), () => twist(fact.text, e, ['number', 'opposite'])], rnd);
      for (const way of ways) { const text = way(); if (text && text !== fact.text) return { text, right: false, why: fact.text, fact: fact.fact }; }
      return null;
    }

    /** A statement about a card, true or false. `quoted`: it can only repeat the words of the lesson. */
    function statement(e, want) {
      if (e.group === 'told') return null; // it has only its sentences
      const { a } = e, fact = meaningOf(e), list = listOf(e);
      if (e.group === 'points') {
        // Names are listed under a heading, and only remarks say something about it.
        const names = a.items.every((s) => count(s) < 5 && !isPhrase(s)), [other] = want ? [pick(a.items.filter((s) => count(s) > 1 && count(s) < 17 && Isk.isSound(s) && (names || !heads.has(plain(s)))))] : strangers(e, 1), say = (what, b = e) => (names || count(what) < 3 ? `The lesson lists \u201c${Isk.noQuotes(what).replace(/\.$/, '')}\u201d under \u201c${Isk.sayName(b.card.term, known)}\u201d.` : Isk.labelOf(b.card.term) || Isk.isSided(b.card.term) ? `The lesson lists this under \u201c${Isk.sayName(b.card.term, known)}\u201d: \u201c${ended(Isk.noQuotes(what))}\u201d` : `The lesson says this about ${named(b)}: \u201c${ended(Isk.noQuotes(what))}\u201d`);
        // What is false belongs to another part of the lesson: say to which one.
        const home = other && !want && mine.find((b) => b !== e && (/^(?:points|list)$/.test(b.group) ? b.a.items.some((s) => plain(s) === plain(other)) : plain(b.first || '') === plain(other)));
        return other && !a.tagalog && !seen.has(`${list}:${plain(other)}`) ? { text: say(other), right: want, why: want ? say(other) : home ? say(other, home) : `${e.card.term}: ${a.items.join('; ')}.`, fact: `${list}:${plain(other)}`, quoted: true } : null;
      }
      if (e.group === 'list') {
        const c = classOf(e), many = c && c.many, say = (text, right) => ({ text: ended(capital(text)), right, why: said(e), fact: list });
        if (seen.has(list)) return null;
        if (c && a.of.ordered && a.items.length > 2 && rnd() < 0.5) {
          const i = Math.floor(rnd() * (a.items.length - 1)), [x, y] = [a.items[i], a.items[i + 1]].map(item);
          return say(`among the ${many}, ${want ? y : x} comes right after ${want ? x : y}`, want);
        }
        if (many && !a.of.open && !/^examples?$/i.test(a.of.head) && !a.tagalog && rnd() < 0.4 && a.items.length < 10 && !/\d/.test(many)) return say(`there are ${Isk.inWords(want ? a.items.length : a.items.length + (a.items.length > 2 ? pick([-1, 1]) : 1))} ${many}`, want);
        const [other] = want ? [pick(a.items.filter((s) => Isk.isSound(s)))] : strangers(e, 1);
        if (!other || count(other) > 7 || (want && echoOf(e))) return null;
        if (a.tagalog) return say(`Ang ${other.toLowerCase()} ay kabilang sa ${filipino(e)}`, want);
        return say(many ? `${count(other) > 2 || isPhrase(other) ? inQuotes(other) : other} ${count(other) < 3 && !isPhrase(other) && Isk.takeApart({ term: other, meaning: 'a thing' }, known).plural ? 'are among' : 'is one of'} ${c.all}` : `the lesson lists ${item(other)} under ${inQuotes(Isk.sayName(e.card.term, known))}`, want);
      }
      if (e.group === 'columns') {
        const [i, j] = Isk.shuffle(a.columns.map((_, k) => k), rnd), [label, value] = a.columns[i], other = mine.filter((b) => b !== e && b.group === 'columns' && b.a.columns[i] && b.a.columns[i][0] === label && plain(b.a.columns[i][1]) !== plain(value)).map((b) => b.a.columns[i][1]), yesNo = /^(?:present|absent|yes|no|high|low)\b/i, wrong = plain(a.columns[j][1]) !== plain(value) && yesNo.test(value) && yesNo.test(a.columns[j][1]) ? a.columns[j][1] : pick(other);
        if ((!want && !wrong) || seen.has(`${fact}:${label}`)) return null;
        const row = (what) => (a.tagalog ? `Sa aralin, ang ${Isk.insideSentence(label, known)} ng ${e.card.term} ay \u201c${Isk.noQuotes(what)}\u201d.` : /^(?:present|absent)$/i.test(what) ? `${capital(Isk.subjectOf(Isk.takeApart({ term: label, meaning: 'is present' }, known), known))} ${Isk.isPluralWord(label) ? 'are' : 'is'} ${what.toLowerCase()} in ${named(e)}.` : `In the lesson, the ${headOf(label)} of ${named(e)} ${Isk.isPluralWord(label) ? 'are' : 'is'} given as ${inQuotes(Isk.insideSentence(what, known))}.`);
        return { text: row(want ? value : wrong), right: want, why: row(value), fact: `${fact}:${label}`, quoted: !/^(?:present|absent)$/i.test(value) };
      }
      if (seen.has(fact)) return null;
      if (e.a.kind === 'noun' && Isk.hideTerm(e.first, e.name).startsWith('_____')) return null; // "Department is the Department of ..."
      if (e.sentence && count(e.sentence) < 42) {
        const how = easy ? ['swap', 'name'] : hard ? ['opposite', 'number', ...Isk.shuffle(['name', 'swap'], rnd)] : Isk.shuffle(['name', 'swap', 'number', 'opposite'], rnd);
        const text = want ? e.sentence : twist(e.sentence, e, [...how, 'number', 'opposite', 'far']);
        return text ? { text, right: want, why: e.sentence, fact, quoted: /^\u201c/.test(e.sentence) } : null;
      }
      // Only words to quote: "The lesson describes linear interpolation as ...".
      const short = count(e.first) < 4 && !Isk.isRemark(e.first), line = Isk.isCommandLine(e.first), whole = a.kind === 'whole', clean = (b) => b.trouble < 4 && !b.label && b.a.kind === a.kind && Isk.isCommandLine(b.first) === line && (short ? count(b.first) < 4 && (b === e || (b.parent ? b.parent === e.parent : b.topic === e.topic)) : count(b.first) > 2 && count(b.first) < 33) && !Isk.hideTerm(b.first, b.name).includes('_____'), other = want ? e : rivals(e, 1, { long: true, fits: clean })[0];
      if (e.label || !other || !clean(other) || (e.a.kind === 'noun' && Isk.hideTerm(e.first, e.name).startsWith('_____'))) return null;
      const quote = Isk.noQuotes(other.first);
      const text = e.group === 'date' && !a.tagalog ? `This happened ${/[A-Za-z]+ \d{1,2}\b(?!\d)/.test(e.card.term) ? 'on' : /^\d+\s?[-\u2013]\s?\d/.test(e.card.term) ? 'from' : 'in'} ${e.card.term}: \u201c${capital(quote)}.\u201d` : a.tagalog ? `Ito ang tumutukoy sa \u201c${e.card.term}\u201d: \u201c${capital(quote)}.\u201d`
        : line ? `The command for ${inQuotes(Isk.termInside(e.name, known))} is \u201c${quote}\u201d.` : short ? capital(`\u201c${e.card.term}\u201d goes with \u201c${quote}\u201d.`) : whole || a.person || /[.;:]\s/.test(quote) ? `The lesson says this about ${named(e)}: \u201c${ended(capital(quote))}\u201d` : `The lesson describes ${named(e)} as \u201c${Isk.insideSentence(quote, known)}\u201d.`;
      return { text, right: want, why: said(e), fact, quoted: true };
    }

    /** A plain sentence about a card, for a question that puts several of them side by side. */
    function tell(e, want, most = 26) {
      for (const way of rnd() < 0.45 ? [factOf, statement] : [statement, factOf]) { const s = way(e, want); if (s && !s.quoted && count(s.text) <= most && !/^The lesson (?:lists|says|describes)\b/.test(s.text)) return s; }
      return null;
    }
    /** Others that belong to the same part of the lesson, the nearest first. */
    const around = (e) => Isk.shuffle([...pool(e), ...told].filter((b) => b !== e && b.group !== 'columns' && b.trouble < 1 && b.a.tagalog === e.a.tagalog), rnd).map((b) => [(b.topic === e.topic ? 0 : 1) + (b.parent && b.parent === e.parent ? -0.5 : 0) + (sort(b) === sort(e) ? 0 : 0.3) + (isShort(b) ? 0.8 : 0) + rnd() * 0.4, b]).sort((x, y) => x[0] - y[0]).map(([, b]) => b);

    /** The terms that a statement begins with: what it is about. */
    function about(text) {
      const start = plain(text).split(' ').slice(0, 7).join(' '), at = mine.map((b) => b.term).filter((t) => t.length > 2 && holds(start, t));
      return new Set(at.filter((t) => !at.some((other) => other !== t && holds(other, t))));
    }

    /** Four statements side by side, and one of them is (not) true. */
    function sideBySide(e, truth) {
      if (e.trouble >= 1) return null;
      const own = tell(e, truth, 22), others = [];
      if (!own || !fresh(own)) return null;
      // Two of them about the same thing would show each other to be wrong.
      const subject = about(own.text), apart = (s) => ![...about(s.text)].some((t) => subject.has(t));
      for (const b of around(e).slice(0, 14)) {
        const s = others.length < 3 && tell(b, !truth, 22);
        if (s && fresh(s) && apart(s) && ![own, ...others].some((x) => x.fact === s.fact || shared(x.text, s.text) > 0.5 || shared(x.why, s.why) > 0.5)) others.push(s);
      }
      const tl = e.a.tagalog, prompt = truth ? (tl ? 'Alin sa mga pahayag ang tama?' : 'Which of these statements is true?') : tl ? 'Alin sa mga pahayag ang HINDI tama?' : 'Which of these statements is NOT true?';
      return others.length < 2 || [own, ...others].reduce((n, s) => n + count(s.text), 0) > 74 ? null : choice(e, own.text, others.map((s) => s.text), { ask: tl ? 'Suriin ang mga pahayag' : 'Compare the statements', prompt, why: truth ? '' : own.why, means: truth ? Object.fromEntries(others.map((s) => [capital(s.text), s.why])) : {}, fact: own.fact, shows: [own, ...others].map((s) => s.fact) });
    }

    /** "Definition/Explanation/Concept" as a table has it -> "definition". */
    const headOf = (label) => { const all = label.split(/\s*\/\s*/); return Isk.itemInside(all.length > 1 && all.every((p) => count(p) === 1) ? all[0] : label, known); };

    /* The forms -------------------------------------------------------- */

    /** The word at the blank, when it is one of many or many of one: "The _____ performs ...", out of a card "Adapters". */
    function atBlank(e, fact) {
      const [before, after] = fact.hidden.split('_____'), word = fact.text.startsWith(before) && fact.text.endsWith(after) ? fact.text.slice(before.length, fact.text.length - after.length) : '';
      return word && plain(word) !== e.term && plain(Isk.singularOf(e.name)) === plain(Isk.singularOf(word)) ? capital(word) : e.name;
    }
    /** The same for another term: "Access patterns" -> "Access pattern" where one stood, and the other way round. '' where its name is no simple one. */
    function inForm(b, word, e) {
      const last = (s) => s.replace(/\s*\([^()]*\)$/, '').split(' ').pop(), many = Isk.isPluralWord(last(word)), { name } = b; // "Marketing mix (4 Ps)" is one
      if (e && (b.a.person || e.a.person) && !b.a.plural !== !e.a.plural) return ''; // "Filipinos drive out ..." is said of no single person
      if (many === Isk.isPluralWord(last(name)) || b.a.person || (!many && !b.a.plural)) return name;
      if (/\s(?:of|in|on|for|to|with|and|by|from|at)\s|\W$/i.test(name)) return '';
      if (!many) return Isk.singularOf(name);
      return !Isk.canCount(last(name).toLowerCase()) || (count(name) > 1 && /ing$/.test(last(name))) ? '' : /(?:s|x|z|ch|sh)$/.test(name) ? `${name}es` : /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;
    }

    // Words of the lesson by their first letter: what is written with a capital there comes first.
    const letters = new Map();
    function startingWith(letter) {
      if (!letters.size) for (const [w] of lessonText.matchAll(/[\p{L}\d'\u2019-]+/gu)) { if (!/^\p{L}{4,}$/u.test(w) || /^\p{Lu}+$/u.test(w)) continue; const key = w[0].toLowerCase(), list = letters.get(key) || letters.set(key, new Map()).get(key), low = w.toLowerCase(); list.set(low, (list.get(low) || 0) + (/^\p{Lu}/u.test(w) ? 2 : 1)); }
      return [...(letters.get(letter) || [])];
    }
    // "Transfer" can stand for "transmission", "security" not for "secured".
    const deed = (w) => { const v = Isk.VERBS.baseOf(w) || Isk.VERBS.fromPast(w); return Boolean(v) && !/ed$/.test(w) && !Isk.VERBS.nounish.has(v); }; // "admits"
    const formOf = (w) => (/ly$/.test(w) ? 'ly' : deed(w) ? '' : /ing$/.test(w) ? 'ing' : /[^e]ed$/.test(w) ? 'ed' : /(?:al|ive|ic|ous|able|ible|ary|ful|less|ent|ant)$/.test(w) && !Isk.isThing(w) ? 'how' : Isk.isPluralWord(w) ? 'things' : Isk.isThing(w) ? 'thing' : '');
    /** Wrong ways to write a short name in full: "File Transmission Protocol". One word is another one of the lesson with the same first letter. */
    function misread(e, n) {
      const all = e.a.said.split(' '), right = plain(e.a.said), tries = [];
      all.forEach((w, i) => {
        const low = w.toLowerCase(), form = /^\p{L}{3,}$/u.test(w) ? formOf(low) || (all.length > 1 ? 'thing' : '') : '';
        if (!form || Isk.VERBS.prepositions.has(low) || /^(?:and|the|for)$/.test(low)) return;
        for (const [other, times] of startingWith(low[0])) if (other !== low && formOf(other) === form && (other.length > 5 || !/^(?:ed|ing)$/.test(form)) && !holds(right, other) && plain(Isk.singularOf(other)) !== plain(Isk.singularOf(low)) && !holds(e.term, other)) tries.push([rnd() * 1.6 - Math.min(times, 6) * 0.2 - (i === 0 ? 0 : 0.2), all.map((x, k) => (k !== i ? x : /^\p{Lu}/u.test(x) ? capital(other) : other)).join(' '), i]);
      });
      const out = [], spots = [];
      for (const [, text, i] of tries.sort((x, y) => x[0] - y[0])) if (out.length < n && !out.includes(text) && (spots.filter((s) => s === i).length < 2 || tries.length < 6)) { out.push(text); spots.push(i); }
      return out;
    }

    const classes = new Map();
    function kindOf(e, wrong) {
      const own = e.parent && classOf(e.parent);
      if (own && (!wrong || (wrong.length === 3 && wrong.every((b) => b.parent === e.parent))) && !/\d/.test(own.one) && !holds(plain(own.one), e.term)) return wrong ? own.one : '';
      const { topic } = e.card;
      if (!topic || e.a.tagalog || e.a.plural || (wrong && !wrong.every((b) => b.topic === e.topic && !b.a.plural))) return '';
      // "Kinds of malware", and "Access control models" with several of them below. "Data structures" over two other words is only a heading.
      const siblings = () => mine.filter((b) => b.topic === e.topic && b.term !== b.topic && b.group !== 'list').length > 2;
      if (!classes.has(topic)) { const { of } = Isk.takeApart({ term: topic, meaning: 'x; y' }, known); classes.set(topic, of && CLASS.test(of.head) && count(topic) < 7 && !/\d| and |,|\s[\u2013\u2014-]\s/.test(topic) && !/^(?:twelve|eleven|ten|(?:designing|building|making|creating|using|writing|setting|managing|understanding|choosing|finding|solving|protecting|securing|developing|testing|installing|configuring|comparing|defining|measuring|improving|working|keeping|getting) (?!(?:of|in|for)\b))/i.test(topic) && (/^(?:\p{L}+ ){0,3}\p{L}+ (?:of|in|for) /u.test(topic) || siblings()) ? oneOf(of) : ''); }
      const one = classes.get(topic);
      return one && !holds(plain(one), e.term) && !holds(e.term, plain(one)) && (e.group === 'person') === /^(?:hero|leader|scientist|writer|philosopher|figure|character)\b/i.test(one.split(' ').find((w) => CLASS.test(w)) || '') ? one : '';
    }

    const nth = new Map(), turn = (e) => { const n = (nth.get(e) || 0) + 1; nth.set(e, n); return n + mine.indexOf(e); };
    /** "RAM" and what its letters stand for. */
    const isShort = (b) => b.a.kind === 'short';
    /** Meanings that go on in the same way: a thing, something that is done, what somebody did. */
    const family = ({ a }) => ({ noun: 1, doing: 1, place: 1, in: 3, states: 4, means: 5, date: 12, short: 13, loose: 14, whole: 15, sense: /^to /.test(a.said || '') ? 6 : 7, role: a.value ? 8 : a.somebody ? 9 : 10 }[a.kind] || (a.person ? 11 : 2));

    /** Wrong numbers for "100 \u00b0C": the others of the lesson in the same unit. */
    const unitOf = (e) => plain(e.a.said.replace(/[\d.,-]+/g, ''));
    const valuesLike = (e) => rivals(e, 3, { fits: (b) => b.a.value && unitOf(b) === unitOf(e) }).map((b) => b.a.said);

    /** A meaning as an answer: "It is the movement of water ...", or without "It is" when all of them name a thing. */
    function answerOf(b, e, bare) {
      const { a } = b, many = e.a.plural, it = a.tagalog ? '' : many ? 'They' : 'It', text = /^(?:means|in|states)$/.test(a.kind) ? a.said : Isk.inShort(a.said || '', 20);
      if (!a.said || !Isk.isSound(text) || Isk.hideTerm(text, b.name).includes('_____')) return null;
      if (a.kind === 'noun') { const what = a.bare && !a.tagalog ? Isk.withArticle(text) : text; return bare || a.tagalog ? what : `${it} ${many ? 'are' : !/^(?:the|an?) /.test(what) && Isk.namesMany(what) ? 'refers to' : 'is'} ${what}`; }
      if (a.kind === 'goal' || a.kind === 'aim') return bare ? (a.kind === 'aim' ? `to ${text}` : text) : `${it} ${many ? 'serve' : 'serves'} ${text}`;
      if (a.kind === 'past') return e.a.person ? text : `${it} ${text}`;
      if (a.kind === 'passive') return `${it} ${a.old ? (many ? 'were' : 'was') : many ? 'are' : 'is'} ${text}`;
      if (a.kind === 'place') return bare ? `the place ${text}` : `${it} ${many ? 'are' : 'is'} ${text}`;
      if (a.kind === 'in' || a.kind === 'states') return bare ? text : null;
      if (a.kind === 'means') return bare ? text : `${it} ${many ? 'mean' : 'means'} that ${text}`;
      if (a.kind === 'sense' || a.kind === 'role' || a.kind === 'loose') return bare ? text : null;
      if (a.kind === 'doing') { const what = text.startsWith('to ') ? Isk.doingIt(text) || text : text; return bare ? what : many || what.startsWith('to ') ? null : `${it} means ${what}`; }
      if (a.kind === 'verb') {
        const what = Boolean(a.plural) === Boolean(many) ? text : Isk.inNumber(text, many);
        return what && `${it} ${what}`;
      }
      return a.kind === 'be' ? `${it} ${text.replace(/^(?:is|are)\b/, many ? 'are' : 'is')}` : a.kind === 'when' && bare ? text : null;
    }

    /** What a card says in a few words, as it can stand next to its term: "the division of one cell into two". */
    const brief = (e, most = 13) => {
      if (e.label || e.trouble >= 4 || /^(?:list|points|columns)$/.test(e.group) || e.a.kind === 'whole') return '';
      const all = (e.a.kind === 'date' ? e.first : e.a.said || e.first).replace(/[.\s]+$/, ''), text = /^(?:means|in|states)$/.test(e.a.kind) ? all : Isk.inShort(all, most);
      return count(text) > most || !Isk.isSound(text) || Isk.hideTerm(text, e.name).includes('_____') ? '' : e.a.kind === 'noun' && e.a.bare && !e.a.tagalog ? Isk.withArticle(text) : e.a.kind === 'loose' || e.a.kind === 'date' ? (count(text) < 4 && !Isk.isWord(text.split(' ')[0].replace(/\P{L}+$/u, ''), known) ? text : Isk.insideSentence(text, known)) : e.a.kind === 'doing' && text.startsWith('to ') ? Isk.doingIt(text) || text : text;
    };
    const inPair = (b) => { const text = brief(b); return text && !/ [\u2013\u2014-] /.test(text) && !(seen.strict && seen.shown.has(meaningOf(b))); }; // the dash stands between the two already
    /** Terms whose meanings could change places without the grammar telling. */
    const matches = (e, n) => { const all = matching(e, n), near = all.filter((b) => b.topic === e.topic || (b.parent && b.parent === e.parent)); return near.length > 1 ? near : all; }; // three that belong together are better than four
    const matching = (e, n) => (!inPair(e) || isShort(e) || seen.has(meaningOf(e)) ? [] : rivals(e, n, { long: true, fits: (b) => inPair(b) && !covers(e, b) && family(b) === family(e) && b.deed === e.deed && b.a.plural === e.a.plural && b.a.tagalog === e.a.tagalog && b.trouble < 1.5 && lookOf(b) === lookOf(e) && (e.a.kind !== 'role' || sortOf(b) === sortOf(e)) }));
    const lookOf = (b) => (b.a.kind !== 'loose' ? '' : Isk.isCommandLine(b.first) ? 'command' : /^\/\S+$|^\S+\.\w{1,4}$/.test(b.first) ? 'path' : /^[\W\d]+$/.test(b.first) ? 'number' : count(b.first) < 4 ? 'words' : 'text');
    const pair = (b, m) => `${b.name} \u2013 ${m.a.kind === 'be' ? brief(m).replace(/^(?:is|are) (?!to )/, '') : brief(m)}`;

    /** Wrong dates are others of the lesson: first those that are written in the same way. A year stands beside years. */
    function otherDates(e, text = '') {
      const isYear = (t) => /^\d{4}$/.test(t.trim()), { term } = e.card, others = Isk.shuffle(mine.filter((b) => b !== e && b.group === 'date' && b.meaning !== e.meaning && !holds(plain(text), b.term)).map((b) => b.card.term), rnd), same = others.filter((t) => isYear(t) === isYear(term));
      const more = isYear(term) ? Isk.shuffle(years.filter((y) => y !== term && !others.includes(y) && !text.includes(y)), rnd) : [];
      return [...same, ...more, ...others.filter((t) => !same.includes(t))].slice(0, 3);
    }
    const dates = (e) => choice(e, e.card.term, otherDates(e), asks(Isk.questionOf(e.card, { known, among: true, apart: e.a })));

    const FORMS = {
      term(e) {
        // The letters would give "File Transfer Protocol" away.
        if (e.group === 'list' || e.group === 'columns' || e.side || isShort(e) || seen.has(meaningOf(e))) return null;
        const how = { known, among: true, turn: turn(e), apart: remarksOf(e) }, first = Isk.questionOf(e.card, how), wrong = rivals(e, 3, { text: first.text });
        if (!first.text || obvious(e) || (first.text.includes('_____') && !Isk.standsAlone(first.text)) || (/\b(?:between|both) _____/i.test(first.text) && !wrong.every((b) => / and /.test(b.name)))) return null;
        if (e.group === 'date') return dates(e);
        const one = e.a.tagalog || e.label ? '' : kindOf(e, wrong);
        return choice(e, e.name, wrong.map((b) => b.name), { ...asks(one ? Isk.questionOf(e.card, { ...how, one }) : first), means: meansOf(wrong) });
      },
      meaning(e) {
        if (/^(?:list|points|columns)$/.test(e.group) || seen.has(meaningOf(e))) return null;
        const n = turn(e), prompt = Isk.askAbout(e.card, known, e.a, n), full = (b) => [capital(b.first), said(b)];
        if (e.group === 'date') { const wrong = rivals(e, 3, { fits: (b) => b.group === 'date' }); return choice(e, e.card.meaning.replace(/\.$/, ''), wrong.map((b) => b.card.meaning.replace(/\.$/, '')), { prompt }); }
        if (isShort(e)) { const near = misread(e, 3), far = near.length < 2 ? rivals(e, 3, { fits: isShort }).map((b) => b.a.said) : []; return choice(e, e.a.said, [...near, ...far].slice(0, 3), { prompt }); }
        if (e.a.value) return choice(e, e.a.said, valuesLike(e), { prompt });
        if (e.label && /^examples?$/.test(e.label[1])) {
          const thing = plain(e.label[0]), same = rivals(e, 3, { fits: (b) => b.label && b.label[1] === e.label[1] && plain(b.label[0]) !== thing }).map((b) => b.first), names = count(e.first) < 5 ? rivals(e, 3, { fits: (b) => b.group === 'thing' && !b.label && b.trouble < 1.5 && count(b.name) < 5 && !holds(b.topic, thing) && !holds(b.term, thing) }).map((b) => b.name) : [];
          return count(e.first) > 14 ? null : choice(e, e.first, [...same, ...names].slice(0, 3), { prompt });
        }
        if (e.a.kind === 'loose' && !e.a.tagalog && !e.label) {
          const line = Isk.isCommandLine(e.first), wrong = rivals(e, 3, { long: true, fits: (b) => b.a.kind === 'loose' && !b.label && b.trouble < 4 && Isk.isCommandLine(b.first) === line && count(b.first) < 20 && (count(b.first) < 4) === (count(e.first) < 4) && Isk.hideTerm(b.first, b.name) === b.first && (count(e.first) > 3 || line || b.topic === e.topic || b.parent === e.parent) });
          return count(e.first) > 19 || Isk.hideTerm(e.first, e.name) !== e.first ? null : choice(e, e.first, wrong.map((b) => b.first), { prompt: line ? prompt : count(e.first) < 4 && !Isk.isRemark(e.first) ? `Which of the following goes with \u201c${e.name}\u201d?` : `Which of these describes ${named(e)} in the lesson?`, means: Object.fromEntries(wrong.map(full)) });
        }
        const near = rivals(e, 9, { long: true, wide: true, fits: (b) => sort(b) === sort(e) && b.deed === e.deed && !isShort(b) && b.trouble < 1.5 && family(b) === family(e) && (!e.a.person || b.a.kind === e.a.kind) }), same = near.filter((b) => b.a.kind === e.a.kind && (e.a.kind !== 'noun' || Isk.namesMany(b.a.said) === Isk.namesMany(e.a.said)));
        if (e.a.kind === 'role') same.sort((x, y) => (sortOf(y) === sortOf(e)) - (sortOf(x) === sortOf(e)));
        // Names of things are given as they are; mixed ones become "It is ...", "It holds ...".
        const bare = same.length > 1 && (e.label ? ['noun', 'doing', 'goal', 'aim', 'loose'] : ['noun', 'doing', 'when', 'place', 'in', 'states', 'means', 'sense', 'role']).includes(e.a.kind), wrong = bare ? same : near.filter((b) => b.a.kind !== 'noun' || b.a.plural === e.a.plural);
        const right = answerOf(e, e, bare), pairs = wrong.map((b) => [answerOf(b, e, bare), b]).filter(([t]) => t && !holds(plain(t), e.term) && /^To /i.test(t) === /^To /i.test(right)).slice(0, 3); // "Needing two factors" is not mixed with "To avoid sites ..."
        if (!right || (e.label && !bare) || count(right) > 32 || pairs.length < 2) return null;
        const ask = e.a.person && e.a.kind === 'past' ? `What did ${e.card.term} do?` : (!bare && !e.a.person && !e.a.command && !e.a.tagalog) ? `Which statement about ${named(e)} is true?` : prompt;
        return choice(e, right, pairs.map(([t]) => t), { prompt: ask, means: Object.fromEntries(pairs.map(([t, b]) => [capital(t), b.a.kind === 'role' ? said(b) : b.a.kind === 'sense' ? `Your answer is what \u201c${b.card.term}\u201d ${b.a.sign ? 'stands for' : 'means'}.` : `Your answer describes ${named(b)}.`])) });
      },
      blank(e) {
        const fact = pick(only(e.facts || []).filter(tellsEnough));
        if (!fact || inName(fact.hidden)) return null;
        if (e.group === 'date') return choice(e, e.card.term, otherDates(e, fact.text), { ask: e.a.tagalog ? 'Punan ang patlang' : 'Complete the sentence', prompt: fact.hidden, why: fact.text, fact: fact.fact });
        const answer = atBlank(e, fact), form = (b) => inForm(b, answer, e), one = oneAt(fact.hidden), some = rivals(e, 3, { text: fact.text, fits: (b) => one(b) && Boolean(form(b)) }), wrong = some.length > 1 ? some : rivals(e, 3, { text: fact.text, fits: (b) => Boolean(form(b)) });
        return choice(e, answer, wrong.map(form), { ask: e.a.tagalog ? 'Punan ang patlang' : 'Complete the sentence', prompt: fact.hidden, why: fact.text, means: Object.fromEntries(wrong.map((b) => [capital(form(b)), said(b)])), fact: fact.fact });
      },
      /** Which of these remarks is about this one? */
      remark(e) {
        if (e.group !== 'points' || e.trouble > 1) return null;
        const own = e.a.items.filter((s) => count(s) < 16 && Isk.isSound(s) && !heads.has(plain(s)) && !seen.has(`${listOf(e)}:${plain(s)}`)), one = pick(own.filter((s) => count(s) > 1)) || pick(own), wrong = one ? strangers(e, 3, { not: one, like: [one] }) : [], telling = !Isk.labelOf(e.card.term) && !Isk.isSided(e.card.term) && e.a.items.filter((s) => count(s) > 3).length >= e.a.items.length / 2;
        return wrong.length < 2 ? null : choice(e, one, wrong, { prompt: e.a.tagalog ? `Alin sa mga sumusunod ang sinasabi ng aralin tungkol sa ${filipino(e)}?` : telling ? `Which of these does the lesson say about ${named(e)}?` : `Which of these does the lesson list under \u201c${Isk.sayName(e.card.term, known)}\u201d?`, why: `${e.card.term}: ${e.a.items.join('; ')}.`, fact: `${listOf(e)}:${plain(one)}` });
      },
      /** What is it that these belong to? "What are prophase, metaphase and anaphase?" */
      group(e) {
        if ((e.group !== 'list' && !e.side) || seen.has(listOf(e)) || e.a.items.some((s) => count(s) > (e.side ? 12 : 6))) return null;
        const c = classOf(e), { how } = e.a, own = new Set(e.a.items.map(plain)), some = Isk.shuffle(e.a.items.filter((s) => Isk.isSound(s)), rnd).slice(0, 3), loose = !how && some.some((s) => (e.side ? count(s) > 2 : count(s) > 4 || isPhrase(s) || Isk.isWholeSentence(s))), items = some.map((s) => (loose ? inQuotes(s) : Isk.itemInside(s, known))), text = items.join(' ');
        const other = Isk.shuffle([...lists, ...mine.filter((b) => b.side)].filter((l) => l !== e && l.trouble < 4 && !l.a.items.some((s) => own.has(plain(s))) && Boolean(classOf(l)) === Boolean(c) && !holds(plain(text), l.term) && !holds(l.term, e.term) && !holds(e.term, l.term) && shared(l.card.term, e.card.term) < 0.6), rnd).map((l) => Isk.sayName(l.card.term, known));
        const more = c ? [] : rivals(e, 3, { text }).concat(mine.filter((b) => b.group === 'thing' && b.trouble < 1.5 && !holds(plain(text), b.term) && b.parent !== e)).map((b) => (b.side ? Isk.sayName(b.card.term, known) : b.name)), wrong = [...new Set([...other, ...more])].slice(0, 3);
        if (items.length < 2 || wrong.length < 2 || holds(plain(text), e.term) || echoOf(e)) return null;
        return choice(e, Isk.sayName(e.card.term, known), wrong, { prompt: e.a.tagalog ? `Alin sa mga sumusunod ang kinabibilangan ng ${Isk.listing(items, 'at')}?` : how ? `Which of the following ${how === 'can' ? 'can be' : e.a.plural ? 'are' : 'is'} ${Isk.listing(items, how === 'can' ? 'or' : 'and')}, according to the lesson?` : c && !loose ? `What are ${Isk.listing(items)}?` : e.sentence && !e.a.of ? `Which of the following includes ${Isk.listing(items)}?` : `Under which of these does the lesson list ${Isk.listing(items)}?`, fact: listOf(e) });
      },
      member(e) {
        if (e.group !== 'list' || seen.has(listOf(e))) return null;
        const one = pick(e.a.items.filter((s) => count(s) < 9 && Isk.isSound(s))), c = classOf(e), wrong = one ? strangers(e, 3, { like: [one] }) : [];
        return wrong.length < 2 ? null : choice(e, one, wrong, { prompt: e.a.tagalog ? `Alin sa mga sumusunod ang kabilang sa ${filipino(e)}?` : c ? `Which of the following is one of ${c.all}?` : `Which of the following does the lesson list under \u201c${Isk.sayName(e.card.term, known)}\u201d?`, fact: listOf(e) });
      },
      except(e) {
        if (!/^(?:list|points)$/.test(e.group) || e.trouble > 1 || seen.has(listOf(e))) return null;
        const items = Isk.shuffle(e.a.items.filter((s) => count(s) < 13 && Isk.isSound(s)), rnd).slice(0, 3), c = e.group === 'list' && classOf(e), [other] = strangers(e, 1, { like: items });
        if (!other || items.length < 3 || standsOut(other, items)) return null;
        const card = mine.find((b) => b.term === plain(other));
        return choice(e, other, items, { ask: e.a.tagalog ? 'Hanapin ang hindi kabilang' : 'Find the one that does not belong', prompt: e.a.tagalog ? `Alin sa mga sumusunod ang HINDI kabilang sa ${filipino(e)}?` : c ? `All of the following are ${c.many}, EXCEPT:` : e.a.how ? `The lesson says that ${named(e)} ${e.a.how === 'can' ? 'can be' : e.a.plural ? 'are' : 'is'} all of the following, EXCEPT:` : e.group === 'list' && e.sentence && !e.a.of ? `${capital(named(e))} ${e.a.plural ? 'include' : 'includes'} all of the following, EXCEPT:` : e.group === 'list' || Isk.labelOf(e.card.term) || Isk.isSided(e.card.term) ? `The lesson lists all of these under \u201c${Isk.sayName(e.card.term, known)}\u201d, EXCEPT:` : `The lesson says all of these about ${named(e)}, EXCEPT:`, why: `${ended(said(e))}${card && card.sentence ? ` ${card.sentence}` : ''}`, fact: listOf(e) });
      },
      order(e) {
        const fact = `o:${e.id}`;
        if (e.group !== 'list' || !e.a.of || !e.a.of.ordered || e.a.items.length < 3 || /^(?:types|kinds)$/.test(e.a.of.head) || seen.has(fact)) return null;
        const { items } = e.a, c = { one: oneOf(e.a.of), many: e.a.of.many + e.a.of.tail }, ask = 'Think about the order';
        if (!e.a.tagalog && (hard ? rnd() < 0.5 : rnd() < 0.2) && items.length < 6 && items.every((s) => count(s) < 5)) {
          const had = new Set([items.join()]), wrong = [];
          for (let i = 0; i < 40 && wrong.length < 3; i++) { const p = [...items], x = Math.floor(rnd() * p.length), y = Math.floor(rnd() * p.length); [p[x], p[y]] = [p[y], p[x]]; if (rnd() < 0.3) p.reverse(); if (!had.has(p.join())) { had.add(p.join()); wrong.push(p); } }
          return choice(e, items.join(' \u2192 '), wrong.map((p) => p.join(' \u2192 ')), { ask, prompt: `Which of the following shows the ${c.many} in the correct order?`, fact });
        }
        const i = Math.floor(rnd() * items.length), way = i === 0 ? 'first' : i === items.length - 1 && rnd() < 0.5 ? 'last' : 'after', before = items[i - 1], wrong = Isk.shuffle(items.filter((s) => s !== items[i] && s !== (way === 'after' && before)), rnd).slice(0, 3);
        if (wrong.length < 2 && way === 'after' && items.length === 3) wrong.push(before);
        const prompt = e.a.tagalog ? (way === 'after' ? `Alin ang kasunod ng ${before} sa ${filipino(e)}?` : `Alin ang ${way === 'first' ? 'una' : 'huli'} sa ${filipino(e)}?`) : way === 'after' ? `Which ${c.one} comes right after ${item(before)}?` : `What is the ${way} ${c.one}?`;
        return choice(e, items[i], wrong, { ask: e.a.tagalog ? 'Isipin ang pagkakasunod-sunod' : ask, prompt, fact });
      },
      compare(e) {
        if (e.group !== 'columns') return null;
        const { columns } = e.a, same = mine.filter((b) => b !== e && b.group === 'columns' && b.a.columns.map(([l]) => l).join() === columns.map(([l]) => l).join()), name = named(e), k = Math.floor(rnd() * columns.length), [label, value] = columns[k], small = headOf(label), fact = `${meaningOf(e)}:${label}`, ask = 'Think of the comparison';
        if (seen.has(fact) || !Isk.isSound(value)) return null;
        const why = `${capital(name)}: ${columns.map(([l, v]) => `${l} \u2013 ${v}`).join('; ')}.`, others = [...new Set(same.map((b) => b.a.columns[k][1]).filter((v) => plain(v) !== plain(value) && Isk.isSound(v)))], once = same.every((b) => plain(b.a.columns[k][1]) !== plain(value)), wordy = [value, ...others].some((v) => count(v) > 4);
        const { of } = e.card.topic ? Isk.takeApart({ term: e.card.topic, meaning: 'x; y' }, known) : {};
        const kind = of && of.tail && CLASS.test(of.head) && count(e.card.topic) < 6 ? oneOf(of) : e.card.topic && /^[\p{L} ]+$/u.test(e.card.topic) && Isk.isPluralWord(e.card.topic) && count(e.card.topic) < 4 && !holds(e.term, plain(Isk.singularOf(e.card.topic))) ? Isk.insideSentence(Isk.singularOf(e.card.topic), known) : 'of the following';
        const yesNo = /^(?:present|absent|yes|no|none|high|low|true|false)\b/i, pairs = columns.length === 2 && [e, ...same].some((b) => yesNo.test(b.a.columns[0][1]));
        if (pairs && plain(columns[0][1]) !== plain(columns[1][1])) {
          const show = ([[a, x], [b, y]]) => `${a}: ${Isk.insideSentence(x)} \u00b7 ${b}: ${Isk.insideSentence(y)}`, swapped = [[columns[0][0], columns[1][1]], [columns[1][0], columns[0][1]]];
          return choice(e, show(columns), [show(swapped), ...same.map((b) => show(b.a.columns)).filter((s) => s !== show(columns) && s !== show(swapped)).slice(0, 2)], { ask, prompt: `Which comparison is correct for \u201c${e.card.term}\u201d?`, why, fact });
        }
        if (once && rnd() < 0.5 && same.length > 1) return choice(e, e.card.term, Isk.shuffle(same, rnd).slice(0, 3).map((b) => b.card.term), { ask, prompt: wordy ? `For which ${kind} does the lesson give this under ${inQuotes(label)}? \u201c${ended(capital(Isk.noQuotes(value)))}\u201d` : `Which ${kind} has ${inQuotes(value)} as its ${small}?`, why, fact });
        return others.length > 1 ? choice(e, value, Isk.shuffle(others, rnd).slice(0, 3), { ask, prompt: wordy ? `What does the lesson give under ${inQuotes(label)} for ${name}?` : count(small) === 1 && !Isk.isPluralWord(small) && !/\//.test(small) ? `What is the ${small} of ${name}?` : `What does the lesson give as the ${small} of ${name}?`, why, fact }) : null;
      },
      pairs(e) {
        const others = matches(e, 3), wrong = others.map((b, i) => pair(b, others[(i + 1) % others.length]));
        return others.length < 2 ? null : choice(e, pair(e, e), wrong, { ask: e.a.tagalog ? 'Suriin ang bawat pares' : 'Check each pair', prompt: e.a.tagalog ? 'Alin sa mga sumusunod ang tamang pares?' : 'Which of these pairs is correctly matched?', means: Object.fromEntries(others.map((b, i) => [capital(wrong[i]), said(b)])), shows: [meaningOf(e)] });
      },
      mismatch(e) {
        const [other, ...right] = matches(e, 4);
        return right.length < 2 ? null : choice(e, pair(e, other), right.map((b) => pair(b, b)), { ask: e.a.tagalog ? 'Suriin ang bawat pares' : 'Check each pair', prompt: e.a.tagalog ? 'Alin sa mga sumusunod ang HINDI tamang pares?' : 'Which of these pairs is NOT correctly matched?', shows: right.map((b) => meaningOf(b)) });
      },
      /** What is one, and what is the other? The wrong answers mix them up. */
      differ(e) {
        const clear = (b) => /^(?:noun|verb|doing|passive|be|means|past)$/.test(b.a.kind) && !b.label && !b.a.tagalog && b.trouble < 1 && !b.a.person && !b.a.rest === !e.a.rest && count(brief(b, 15)) > 3;
        if (!clear(e) || seen.has(meaningOf(e))) return null;
        const near = rivals(e, 5, { long: true, fits: (b) => clear(b) && sameSort(b, e) && b.a.kind === e.a.kind }), b = near.find((x) => (x.parent && x.parent === e.parent) || x.topic === e.topic), c = near.find((x) => x !== b);
        if (!b || !c) return null;
        const asWord = (x) => Isk.asWord(named(x)); // "How does \u201crunning\u201d differ from \u201cready\u201d?"
        const say = (x, m) => saidOfOther(x.card.term, m, Isk.inShort(m.first, 12), Isk.clauseOf, named(x)), both = (x, y) => (x && y ? `${capital(x)}, while ${y}.` : '');
        const all = [both(say(e, e), say(b, b)), both(say(e, b), say(b, e)), both(say(e, c), say(b, b)), both(say(e, e), say(b, c))];
        return all.some((s) => !s || count(s) > 30) || all.reduce((n, s) => n + count(s), 0) > 96 || new Set(all.map(plain)).size < 4 ? null : choice(e, all[0], all.slice(1), { ask: 'Compare the two', prompt: `How ${e.a.plural && !/^an? /.test(named(e)) ? 'do' : 'does'} ${asWord(e)} differ from ${asWord(b)}?`, why: '' });
      },
      reason(e) {
        const one = pick(only(e.reasons || [])), because = (r) => `Because ${Isk.insideSentence(r.parts[1], known)}`;
        if (!one) return null;
        const wrong = Isk.shuffle(reasons.filter((r) => r.plain !== one.plain && shared(r.parts[1], one.parts[1]) < 0.5), rnd).slice(0, 3);
        return wrong.length < 2 ? null : choice(e, because(one), wrong.map(because), { ask: 'Think about the reason', prompt: `Why is this so, according to the lesson? \u201c${ended(capital(Isk.noQuotes(one.parts[0])))}\u201d`, why: '', fact: one.fact });
      },
      correct: (e) => sideBySide(e, true),
      untrue: (e) => sideBySide(e, false),
      judge(e) {
        if (e.trouble >= 1) return null;
        const one = tell(e, rnd() < 0.5, 32), b = one && around(e).slice(0, 6).find((x) => { two = tell(x, rnd() < (e.group === 'told' ? 0.3 : 0.5), 32); return two && fresh(two) && two.fact !== one.fact && shared(two.text, one.text) < 0.6 && count(one.text) + count(two.text) < 60; });
        if (!b || !fresh(one)) return null;
        const tl = e.a.tagalog, options = tl ? ['Ang unang pahayag lamang ang tama', 'Ang ikalawang pahayag lamang ang tama', 'Parehong tama ang mga pahayag', 'Parehong mali ang mga pahayag'] : ['Only statement I is true', 'Only statement II is true', 'Both statements are true', 'Both statements are false'];
        return base('choice', e, { ask: tl ? 'Suriin ang dalawang pahayag' : 'Judge the two statements', prompt: tl ? 'Alin ang tama tungkol sa mga pahayag?' : 'Which of these is correct?', lines: [one.text, two.text], truths: [one.right, two.right], options, answer: options[one.right ? (two.right ? 2 : 0) : two.right ? 1 : 3], why: [one, two].map((s, i) => (s.right ? '' : `${['I', 'II'][i]}. ${s.why}`)).filter(Boolean).join('\n'), fact: one.fact, shows: [one.fact, two.fact] });
      },
      claim: (e, wanted) => trueOrFalse(e, statement(e, wanted) || statement(e, !wanted)),
      // What can only be said as it is would nearly always be true, so it waits until something true is wanted.
      fact: (e, wanted) => trueOrFalse(e, factOf(e, wanted) || (e.group === 'told' ? null : factOf(e, !wanted))),
      name(e) {
        if (e.group === 'list' || e.group === 'columns' || e.side || e.name.length > 44 || seen.has(meaningOf(e))) return null;
        const others = (fits) => mine.filter((b) => b.term !== e.term && b.meaning !== e.meaning && fits(b));
        // "What is the largest planet?" The answer is what the card says, not its term.
        if (e.a.kind === 'role') return base('identify', e, { ask: 'Type the answer', prompt: Isk.askAbout(e.card, known, e.a), answer: e.a.said, person: e.a.somebody, value: Boolean(e.a.value), others: others((b) => b.a.kind === 'role').map((b) => b.a.said) });
        // The other way round: "What does RAM stand for?"
        if (isShort(e)) return base('identify', e, { ask: 'Type it in full', prompt: Isk.askAbout(e.card, known, e.a), answer: e.a.said, others: others(isShort).map((b) => b.a.said) });
        if (obvious(e)) return null;
        const q = Isk.questionOf(e.card, { known, turn: turn(e), apart: remarksOf(e), one: e.label ? '' : kindOf(e) });
        return q.text ? base('identify', e, { ask: e.a.tagalog ? 'Tukuyin ang sagot' : 'Identify what is described', ...asks(q), answer: e.name, person: Boolean(e.a.person), also: mine.filter((b) => b.term !== e.term && b.meaning === e.meaning).map((b) => b.name), others: others(() => true).map((b) => b.name) }) : null;
      },
      fill(e) {
        const fact = pick(only(e.facts || []).filter(tellsEnough));
        return !fact || e.name.length > 44 ? null : base('identify', e, { ask: e.a.tagalog ? 'Punan ang patlang' : 'Fill in the blank', prompt: fact.hidden, why: fact.text, answer: atBlank(e, fact), person: Boolean(e.a.person), others: mine.filter((b) => b.term !== e.term).map((b) => b.name), fact: fact.fact });
      },
      /** One of a list is missing: "The four stages of mitosis are prophase, _____, anaphase and telophase." */
      missing(e) {
        if (e.group !== 'list' || !e.sentence || e.a.items.length < 3 || e.a.items.length > 8 || count(e.sentence) > 42 || seen.has(listOf(e))) return null;
        const one = pick(e.a.items.filter((s) => count(s) < 5 && s.length > 1 && /^[\p{L}\d][\p{L}\d\s'\u2019-]*$/u.test(s))), place = one && Isk.placeOf(e.sentence, one, { edge: /[\p{L}\d-]/u });
        if (!place || holds(plain(e.card.term), plain(one))) return null;
        return base('identify', e, { ask: e.a.tagalog ? 'Punan ang patlang' : 'Fill in the blank', prompt: `${e.sentence.slice(0, place[0])}_____${e.sentence.slice(place[1])}`, answer: capital(one), others: [...e.a.items.filter((s) => s !== one), ...mine.map((b) => b.name)], fact: listOf(e) });
      },
      all(e) {
        if (e.group !== 'list' || e.a.items.length > 12 || e.a.items.some((s) => count(s) > 12 || !Isk.isSound(s)) || e.a.items.reduce((n, s) => n + count(s), 0) > e.a.items.length * 7 || seen.has(listOf(e))) return null;
        const n = e.a.items.length;
        return base('list', e, { ask: e.a.tagalog ? `Ibigay ang ${n}, kahit hindi sunod-sunod` : n === 2 ? 'Give both, in any order' : `Give all ${n}, in any order`, prompt: Isk.askForAll(e.card, known, e.a), answers: e.a.items, why: '', fact: listOf(e) });
      },
    };
    let two = null; // the second statement of a "judge" question
    const trueOrFalse = (e, s) => s && (fresh(s) || !seen.strict) && base('truefalse', e, { ask: e.a.tagalog ? 'Tama o mali?' : 'True or false?', prompt: s.text, answer: s.right, why: s.why, fact: s.fact, shows: [s.fact] });
    return FORMS;
  };
})(globalThis.Isk = globalThis.Isk || {});
