/* How a lesson is told: the short notes of a lesson as whole sentences, and sentences as paragraphs.
 *
 *   Isk.tell(card, known)            -> { lines, left, quoted }   what a card says, sentence by sentence
 *   Isk.remark(text, term, known)    -> "Exaggeration helps make actions clear." or null
 *   Isk.inOneLine(lead, items, known)    -> "Advantages: easy to install, cheap, and robust."
 *   Isk.woven(tellings, known)       -> the same as sentences that go on from one another
 *   Isk.paragraphs(statements)       -> [{ kind: 'text', text, cards, head }]
 *
 * Slides say "Helps make actions clear" and leave out who does. A teacher says the whole sentence, so that is what
 * stands here, made with the rules of js/language.js. Where they are not sure, the words are quoted as they are:
 * "Handshake: SYN, SYN-ACK, ACK." Nothing is said that the lesson does not say. No page here.
 */
(function (Isk) {
  'use strict';

  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const { capital } = Isk;
  /** With a full stop, unless it has an end already. */
  const ended = Isk.ended = (s0) => { const s = s0.trim().replace(/\b(such as|including): (?=\S)/g, '$1 '); return /[.!?\u2026]["\u201d\u2019')\]]*$/.test(s) ? s : `${s.replace(/[\s,;:]+$/, '')}.`; };
  const sentence = (clause) => ended(capital(clause));

  /* ------------------------------------------------------------------ */
  /* Remarks                                                             */
  /* ------------------------------------------------------------------ */

  /** "It helps ..." -> "It also helps ...", "They are used ..." -> "They are also used ...": one more about the same thing. */
  function also(s) {
    if (/\b(?:not|cannot|never|also|no|only|din|rin)\b/i.test(s) || !/^(?:It|They) /.test(s)) return s;
    return /^\S+ (?:is|are|was|were|can|must|should|may|will)\b/.test(s) ? s.replace(/^(\S+ \S+) /, '$1 also ') : s.replace(/^(\S+) /, '$1 also ');
  }

  // "Expensive", "very slow", "simple and fast": how something is.
  const HOW_IT_IS = /^(?:(?:very|highly|extremely|quite|relatively|usually|often|mostly|more|less|too|not) )*([\p{L}-]+)(?:(?:,| and| but)+ (?:(?:very|highly|also|not) )*([\p{L}-]+))?$/iu;
  const NO_QUALITY = /(?:topic|music|traffic|logic|public|fabric|metric|clinic|arithmetic|graphic|ly|need|speed|seed|feed|bed|shed)$/i;

  /**
   * A remark about a thing as a whole sentence, or null where its words do not make one. `as`: what to call the thing
   * when its name was just said. `again`: it is not the first. `sure`: the thing is only the heading above the remark, so
   * the remark has to begin with a verb that wants somebody who does it.
   */
  Isk.remark = function (text, term, known, { as = '', again = false, sure = false, past = false } = {}) {
    const said = text.trim().replace(/[\s.;,:]+$/, ''), first = said.toLowerCase().split(/\s+/)[0] || '', { baseOf, nounish, helpers, fromPast } = Isk.VERBS;
    if (!said || /\?$/.test(text.trim()) || /[{}<>|\\=]|\u2026/.test(said)) return null;
    // "Also contributes to weight" is said without its "also", which comes back at its place.
    const plain = said.replace(/^also (?=\p{L}+ )/iu, ''), more = again || plain !== said, does = baseOf(plain === said ? first : plain.split(' ')[0].toLowerCase()), start = plain.split(' ')[0].toLowerCase();
    const card = { term, meaning: plain }, a = Isk.takeApart(card, known);
    // "Users want fast answers" is a sentence. "Helps users to work" begins like one, and is none.
    const verb = Boolean(does && (!nounish.has(does) || (a.kind === 'verb' && !Isk.isWholeSentence(plain)))) || helpers.has(start) || (fromPast(start) && /^(?:past|passive)$/.test(a.kind));
    if (!verb && !(past && as && fromPast(start)) && !/^\p{Ll}/u.test(said) && (Isk.isWholeSentence(said) || Isk.isSentence(text.trim()))) return ended(said);
    let clause = null;
    // What a thing of the past did goes on: "It exploited ...".
    if (past && as && fromPast(start) && !/^(?:past|passive)$/.test(a.kind)) return ended(`${capital(as)} ${plain[0].toLowerCase()}${plain.slice(1)}`);
    // "Create a mailbox" is an order, and no sentence about the thing: only what already has the form of its verb counts.
    // So is "Read chapter 3", although "read" could be past.
    const own = helpers.has(start) || does || (fromPast(start) && (fromPast(start) !== start || past || a.person || a.old)) || !/^(?:verb|past)$/.test(a.kind) || (a.plural && Isk.VERBS.all.has(start) && (!nounish.has(start) || Isk.VERBS.determiners.has(plain.split(' ')[1]) || Isk.VERBS.linked.test(plain)));
    // "Networks" and "provides" do not go together.
    if (a.plural && does && a.kind === 'verb' && !Isk.namesMany(term)) return null;
    // "Video-based" alone under "Animation" is one kind of it, and says nothing about all of it.
    const oneWord = a.kind === 'be' && count(plain) < 2 && Isk.onlyHow(plain);
    if (/^(?:verb|past|passive|be)$/.test(a.kind) && own && !oneWord) clause = Isk.clauseOf(card, known, a, as);
    else if (sure) return null;
    else if (a.kind === 'goal' && first === 'to') clause = Isk.clauseOf(card, known, a, as);
    // "A set of keys; a set of messages" are parts of many things. "Motion that results from ..." as the first remark says what one thing is.
    else if (a.kind === 'noun' && !a.person && (!a.plural || (!as && Isk.namesMany(said))) && (/^(?:an?|one of the|isang|ang)\s/i.test(said) || (!as && !again && / (?:that|which|who|where|used|by which|in which|to \p{Ll}+) /u.test(said)))) clause = Isk.clauseOf(card, known, a, as);
    else if (!a.tagalog && !a.person) {
      const how = said.match(HOW_IT_IS);
      if (how && Isk.isQuality(how[1]) && !NO_QUALITY.test(how[1]) && (!how[2] || Isk.isQuality(how[2]))) clause = `${as || Isk.subjectOf(a, known).replace(/^(?:The|An?) (?=.)/, (x) => x.toLowerCase())} ${a.plural ? 'are' : 'is'} ${Isk.insideSentence(said, known)}`;
    }
    if (!clause) return null;
    const line = sentence(clause);
    return `${more ? also(line) : line}${a.rest ? ` ${sentence(a.rest)}` : ''}`;
  };

  /** An item as it goes on inside a sentence. Names of terms keep their way of writing: "Trap Door". */
  const itemOf = (s, known) => { const bare = s.replace(/^\(([^()]+)\)$/, '$1'); return known.terms.has(Isk.plainWords(bare)) || /^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+)+$/u.test(bare) ? Isk.termInside(bare, known) : Isk.insideSentence(bare, known); };

  /**
   * What stands under a lead in the same line: "Advantages: easy to install, cheap, and robust." Whole sentences stay whole,
   * and long items are set apart by semicolons.
   */
  Isk.inOneLine = function (lead, items, known) {
    const head = lead.trim().replace(/[\s:.,;\u2013\u2014-]+$/, ''), all = items.map((s) => s.trim().replace(/[\s.;,:]+$/, '')).filter(Boolean), tagalog = known.tagalog;
    if (all.length > 1 && all.filter((s) => Isk.isSentence(ended(capital(s)))).length * 2 > all.length) return `${head}: ${all.map(sentence).join(' ')}`;
    const parts = all.map((s) => itemOf(s, known)), sign = parts.some((s) => /[,;:]/.test(s) || count(s) > 5) ? ';' : ',', last = tagalog ? 'at' : / (?:either|any of the following|one of the following|when|if|or)$/i.test(head) ? 'or' : 'and';
    // "The key must be shared" and "hard to manage" do not go together with "and".
    const whole = all.filter((s) => Isk.isWholeSentence(s)).length, pair = parts.length === 2 && !parts.some((s) => /[,;:]/.test(s));
    const list = whole && whole < all.length ? parts.join('; ') : pair ? parts.join(count(parts[0]) > 4 && / (?:and|or) /.test(parts.join(' ')) ? `, ${last} ` : ` ${last} `) : parts.length < 2 ? parts[0] || '' : `${parts.slice(0, -1).join(`${sign} `)}${sign} ${/^(?:and|or|at|but|so|thus|then|also|e\.? ?g|i\.? ?e|for example|such as|including|etc)\b/i.test(parts[parts.length - 1]) ? '' : `${last} `}${parts[parts.length - 1]}`;
    return head ? ended(`${head}: ${list}`) : ended(capital(list));
  };

  /* ------------------------------------------------------------------ */
  /* Cards                                                               */
  /* ------------------------------------------------------------------ */

  /** "Examples: rice, corn" as a sentence, wherever it stands in a text. */
  function withExamples(text, tagalog, known) {
    // "Melissa" and "Morris worm" are names, "rice" and "a free game" are none. Where one is a common word, so are the others.
    const named = (list) => { const bare = list.map((s) => (/^\p{Lu}\p{Ll}+(?=$|[\s,])/u.test(s) ? s.split(/[\s,]/)[0] : '')), common = bare.some((w) => w && Isk.isWord(w, known)); return list.map((s, i) => (bare[i] && !common && !Isk.isWord(bare[i], known) ? s : Isk.insideSentence(s, known))); };
    return text.replace(/(^|[.!?]\s+)(Examples?|e\.g\.|Halimbawa)(?::|,)\s*([^.]+(?:\.(?=\S)[^.]*)*)\.?/g, (_, before, label, what) => {
      // "Example: Melissa, a macro virus that ..." is one.
      if (label === 'Example' && !tagalog && /^[^,]+, (?:an?|the|which|who) /.test(what)) return `${before}An example is ${named([what.trim()])[0]}.`;
      const items = what.split(/,\s*(?:and\s+)?|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
      if (tagalog || label === 'Halimbawa') return `${before}Halimbawa nito ang ${what.trim()}.`;
      return `${before}${items.length > 5 || count(what) > 16 || Isk.VERBS.all.has(what.trim().split(' ')[0].toLowerCase()) || Isk.isWholeSentence(what) ? `For example, ${Isk.insideSentence(what.trim())}` : `${items.length > 1 ? 'Examples are' : 'An example is'} ${Isk.listing(named(items))}`}.`;
    }).trim();
  }

  /** A text in its sentences. */
  const sentencesOf = Isk.inSentences = (text) => { const out = []; for (let rest = text.trim(); rest;) { const [first, more] = Isk.firstSentence(rest); out.push(first); rest = more; } return out; };

  const THINGS = 'stages|steps|phases|types|kinds|parts|ways|forms|methods|levels|categories|classes|groups|reasons|purposes|goals|processes|reactions|models|approaches|states|layers|principles|elements|components|factors|functions|options|strategies|techniques|requirements|properties|problems|rules|laws|conditions|branches|sources|tasks|objectives|characteristics|features|benefits|advantages|disadvantages|differences', ONE_OF = `(?:(?:main|major|basic|important) )?(?:${THINGS.split('|').map((w) => Isk.singularOf(w)).join('|')}|uri|hakbang|yugto|bahagi|paraan)`;
  // "There are three types of rocks." "It occurs in two stages:" But "Coal and oil are two kinds of fuel." has named them.
  // (A pattern that looks back would stop an iPhone before iOS 16.4 from reading the whole file. So this takes two steps, here and everywhere.)
  const COUNTED = new RegExp(`^(?:two|three|four|five|six|seven|eight|nine|ten|several|[2-9]) (?!or (?:more|less|fewer)\\b)(?:[\\p{L}-]+ ){0,3}(?:${THINGS})(?: (?:of|in|for|to|that|which|influencing|affecting|involved in|used (?:in|by|for|to)|needed (?:for|to|in)|found in) [^,:;.]{2,60})?[.:]$`, 'iu');
  const NUMBERS = /\b(?:two|three|four|five|six|seven|eight|nine|ten|several|[2-9]) /giu, HAS_NAMED = /\b(?:are|were|is|was|as|these|those|one of|all) (?:the )?$/iu, THERE_ARE = /^(?:there|here) (?:are|were) $/iu, MAY_URI = /\b(?:dalawang|tatlong|apat na|limang) (?:[\p{L}-]+ ){0,2}(?:uri|hakbang|yugto|bahagi|paraan)\b[^,:;.]{0,60}[.:]$/iu;
  const FIRST = new RegExp(`^(?:(?:first|firstly|una),|(?:(?:in|during|at|for|with|on) )?(?:the |a |ang |sa )?(?:first|unang) ${ONE_OF}\\b|the first (?:is|are|was|were|one|of these)\\b|(?:in )?(?:step|stage|phase|type|level|layer) (?:1|one|i)\\b)`, 'i');
  const NEXT = new RegExp(`^(?:(?:second|secondly|third|thirdly|fourth|fifth|sixth|next|then|finally|lastly|ikalawa|pangalawa|ikatlo|pangatlo|panghuli),|(?:(?:in|during|at|for|with|on) )?(?:the |a |ang |sa )?(?:second|third|fourth|fifth|sixth|seventh|next|last|final|ikalawang|ikatlong|huling) (?:and (?:last|final) )?${ONE_OF}\\b|the (?:second|third|fourth|fifth|next|last) (?:is|are|was|were|one|of these)\\b|(?:in )?(?:step|stage|phase|type|level|layer) (?:[2-9]|two|three|four|five|six|ii|iii|iv|v)\\b)`, 'i');
  Isk.announces = (s) => MAY_URI.test(s) || [...s.matchAll(NUMBERS)].some((m) => COUNTED.test(s.slice(m.index)) && ((before) => !HAS_NAMED.test(before) || THERE_ARE.test(before))(s.slice(0, m.index)));

  /**
   * Which sentences need each other: "It occurs in two stages.", "In the first stage, ...", "During the second stage, ...".
   * For every sentence the places of those that it needs, because one alone tells only half of it. When all of them have
   * more than `most` words, each needs only the one before it, so that they at least stand in their order.
   */
  Isk.together = function (list, most = 120) {
    const need = list.map(() => new Set());
    let row = [];
    const close = () => {
      const words = row.reduce((n, i) => n + count(list[i]), 0);
      row.forEach((i, n) => { if (words <= most) row.forEach((k) => { if (k !== i) need[i].add(k); }); else if (n) need[i].add(row[n - 1]); });
      row = [];
    };
    list.forEach((s, i) => {
      const last = row.length ? row[row.length - 1] : -1;
      if (Isk.announces(s)) { close(); row = [i]; } else if (FIRST.test(s)) { if (row.length !== 1 || i - last > 2 || !Isk.announces(list[last])) close(); row.push(i); } else if (NEXT.test(s)) { if (row.length && i - last < 5) row.push(i); else { close(); if (i) need[i].add(i - 1); } }
    });
    close();
    // What a number announces comes right after it.
    list.forEach((s, i) => { if (Isk.announces(s) && !need[i].size && i < list.length - 1) need[i].add(i + 1); });
    return need.map((set) => [...set]);
  };

  /** What follows the first sentence of a card. "Found in all plants" gets its subject back: "It is found in all plants." */
  function more(a, known) {
    const as = Isk.pronounOf(a), they = as || (a.plural && !a.tagalog && a.kind === 'noun' ? 'they' : ''), out = [], things = [];
    // "The space where they meet. Artifacts that remind them of it.": more of what it is. "It is also the space where ..., and artifacts that ..."
    const close = () => { for (let i = 0; i < things.length; i += 3) { const some = things.slice(i, i + 3); out.push(sentence(`${they} ${a.plural ? 'are also' : some.some(Isk.namesMany) ? 'also refers to' : 'is also'} ${Isk.listing(some)}`)); } things.length = 0; };
    const thing = (s) => { if (!they || a.tagalog || a.old || !/^(?:noun|be)$/.test(a.kind) || /[:;]/.test(s) || Isk.isWholeSentence(s)) return ''; const b = Isk.takeApart({ term: a.term, meaning: s }, known); return b.kind === 'noun' && !b.rest ? (b.bare ? Isk.withArticle(b.said) : b.said) : ''; };
    for (const s of sentencesOf(withExamples(a.rest || '', a.tagalog, known))) {
      const known0 = /^(?:For example|Examples are|An example is|Halimbawa)\b/.test(s), line = !known0 && Isk.remark(s, a.term, known, { as, past: a.kind === 'past' }), what = !known0 && !line && thing(s);
      if (what) { things.push(what); continue; }
      close();
      out.push(line || ended(known0 ? s : capital(s)));
    }
    close();
    return out;
  }

  /** "Skinning (goal)" as it is said in front of a quoted text: "Goal of skinning". */
  const nameOf = (term, known) => { const label = Isk.labelOf(term); return label ? capital(`${label[1]} of ${Isk.ofWhat(label, known)}`) : term; };
  Isk.sayName = nameOf;

  /**
   * What a card says as sentences: { lines, left, quoted }. `left` are remarks that did not become one. `quoted`: its
   * words only could be put behind the term, "Handshake: SYN, SYN-ACK, ACK."
   */
  Isk.tell = function (card, known, a = Isk.takeApart(card, known)) {
    const name = nameOf(card.term, known);
    if (a.kind === 'columns') return { a, card, lines: [], left: [], quoted: false };
    if (a.kind === 'list' && a.points) {
      const whole = Isk.sentenceOf(card, known, a);
      if (whole) return { a, card, lines: [whole], left: [], quoted: false };
      if (a.unsure) return { a, card, lines: [Isk.inOneLine(name, a.items, known)], left: [], quoted: true, items: a.items };
      const lines = [], left = [], as = Isk.pronounOf(a), headed = Isk.labelOf(card.term) || Isk.isHeadingWord(card.term) || (!a.tagalog && Isk.isSided(card.term));
      // "Create facial expressions; used to ..." under "Blend shapes creation": first what is done, then what else is said about it.
      const rest = headed ? [] : a.items.filter((s) => !Isk.remark(s, card.term, known, {})), doing = rest.length && rest.length < a.items.length ? Isk.doings(a, rest, known) : '';
      if (doing) lines.push(sentence(`${Isk.subjectOf(a, known)} means ${doing}`));
      for (const item of a.items) {
        if (doing && rest.includes(item)) continue;
        const line = headed ? null : Isk.remark(item, card.term, known, { as: lines.length ? as : '', again: lines.length % 2 === 1 });
        // A lone verb, "Enables", stood over something else, and a term has a card of its own.
        if (line) lines.push(line); else if (!known.terms.has(Isk.plainWords(item)) && !(count(item) < 2 && Isk.VERBS.baseOf(item.toLowerCase()))) left.push(item);
      }
      // A few sentences and many scraps read worse than all of them behind their name.
      if (lines.length < Math.max(1, left.length) || /:\s/.test(a.items.join(' '))) { const own = a.items.filter((s) => !known.terms.has(Isk.plainWords(s))); return { a, card, lines: [Isk.inOneLine(name, own.length ? own : a.items, known)], left: [], quoted: true, items: a.items }; }
      return { a, card, lines, left, quoted: false };
    }
    const said = Isk.sentenceOf(card, known, a);
    if (said) return { a, card, lines: [said, ...more(a, known)], left: [], quoted: false };
    let [first, rest] = Isk.firstSentence(Isk.saidOf(card.meaning.trim(), card.term.trim())), when = '';
    // "Republic Act 10173 (2012): The Data Privacy Act ..."
    if (rest && !/\b(?:1[0-9]|20)\d\d\b/.test(name)) rest = rest.replace(/(^|[.!?] )(?:Year|Date|Taon|Petsa): ([^.]{0,20}\d{4})(?:\.|$)\s*/, (_, before, day) => { when = ` (${day})`; return before; }).trim();
    // "Dengue (treatment)" with whole sentences: "As for the treatment of dengue, patients need rest. ..."
    const label = !a.tagalog && a.kind !== 'list' && !when && Isk.isWholeSentence(first) && Isk.labelOf(card.term);
    if (label) {
      const thing = Isk.ofWhat(label, known), inner = Isk.insideSentence(first, known), itself = /^(?:It|They) /.test(first) && Isk.plainWords(first).includes(Isk.plainWords(label[1]).replace(/(?:es|e|s)$/, '')), of = Isk.plainWords(first).includes(Isk.plainWords(label[0])) ? '' : ` of ${thing}`;
      const line = (as) => ended(itself ? (as ? first : `${capital(thing)}${first.replace(/^\S+/, '')}`) : /^examples?$/.test(label[1]) ? `For example, ${inner}` : `As for ${as || 'the'} ${label[1]}${as ? '' : of}, ${inner}`);
      return { a, card, lines: [line(''), ...(rest ? more({ ...a, rest }, known) : [])], left: [], quoted: true, after: line };
    }
    return { a, card, lines: [a.kind === 'list' ? Isk.inOneLine(name, a.items, known) : `${name}${when}: ${ended(Isk.isWholeSentence(first) ? capital(first) : itemOf(first, known))}`, ...(rest && a.kind !== 'list' ? more({ ...a, rest }, known) : [])], left: [], quoted: true };
  };

  /* ------------------------------------------------------------------ */
  /* One sentence after the other                                        */
  /* ------------------------------------------------------------------ */

  const plainKind = (t) => !t.quoted && t.lines.length === 1 && !t.left.length && /^(?:noun|verb|passive|be|place|goal)$/.test(t.a.kind) && count(t.lines[0]) < 17 && !/[,;:"\u201c(]/.test(t.lines[0]);
  const lastWord = (s) => Isk.plainWords(s.replace(/\s*\([^)]*\)/g, '')).split(' ').pop();
  /** Do these two stand side by side: "symmetric encryption" and "asymmetric encryption", or two items of one list? */
  const alike = (x, y) => plainKind(x) && plainKind(y) && x.a.kind === y.a.kind && !x.a.old === !y.a.old && !x.a.person && !y.a.person && !x.a.tagalog;
  const related = (x, y) => (x.list && x.list === y.list) || (/ /.test(x.card.term) && lastWord(x.card.term) === lastWord(y.card.term));
  const short = (t, most) => count(t.lines[0]) <= most;

  /** "The movement of water through a membrane is called osmosis", or null: said the other way round, for a change. */
  function turned(t, known) {
    const { a, card } = t;
    if (t.quoted || a.kind !== 'noun' || a.person || a.old || a.plural || a.tagalog || t.main || Isk.labelOf(card.term) || /[(\d"\u201c]/.test(card.term)) return null;
    const what = a.bare ? Isk.withArticle(a.said) : a.said, n = count(what), name = Isk.subjectOf(a, known);
    if (!/^(?:the|an?) /i.test(what) || n < 7 || n > 22 || /[;:()]/.test(what) || !/ (?:that|which|who|whose|where|by which|in which|used to|used for) /.test(what) || Isk.namesMany(what) || /^the /i.test(name) || /^(?:an?|the) (?:term|word|name|type|kind|form|part|unit|set|number|result|state|condition|study|science|branch)\b/i.test(what) || Isk.placeOf(what, card.term)) return null;
    return [sentence(`${what} is called ${name.replace(/^An? (?=.)/, (x) => x.toLowerCase())}`), ...t.lines.slice(1)];
  }

  /** "The strengths of knowledge are ..." right after "Knowledge is ...": "Its strengths are ...". Null where it is about something else. */
  function follows(t, before, known) {
    const label = Isk.labelOf(t.card.term), thing = (x) => Isk.plainWords((Isk.labelOf(x.card.term) || [x.card.term])[0]);
    if (!label || !before || t.a.tagalog || before.a.person || !t.lines.length || thing(before) !== Isk.plainWords(label[0])) return null;
    const own = Isk.singularOf(Isk.headWord(label[0])) !== Isk.headWord(label[0]) ? 'Their' : 'Its';
    if (t.after) return { ...t, follows: true, lines: [t.after(own.toLowerCase()), ...t.lines.slice(1)] };
    const full = [`The ${label[1]} of ${Isk.ofWhat(label, known)}`, nameOf(t.card.term, known)].find((s) => t.lines[0].startsWith(`${s} `) || t.lines[0].startsWith(`${s}:`));
    return { ...t, follows: true, lines: full ? [`${own} ${label[1]}${t.lines[0].slice(full.length)}`, ...t.lines.slice(1)] : t.lines };
  }

  /**
   * Tellings in the order in which they are read, as statements { text, cards, lean, quoted }. Two that belong side by side
   * become one sentence with "while", and of many definitions in a row one is turned around. `start` is the card or the thing
   * that the text before them was about.
   */
  Isk.woven = function (tellings, known, start = null) {
    const out = [];
    let row = 0, paired = false; // definitions in a row; two were just put into one sentence
    for (let i = 0; i < tellings.length; i++) {
      const t = follows(tellings[i], tellings[i - 1] || start, known) || tellings[i], next = tellings[i + 1], after = tellings[i + 2];
      if (next && !t.main && !next.main && alike(t, next)) {
        const clause = (x) => Isk.clauseOf(x.card, known, x.a), three = after && !after.main && alike(next, after) && related(t, next) && related(next, after) && [t, next, after].every((x) => short(x, 12)) && !(tellings[i + 3] && related(after, tellings[i + 3]) && !(tellings[i + 5] && related(after, tellings[i + 5])));
        // "X is ..., y is ..., and z is ...", or two with "while". Of things that only stand in the same topic not two pairs in a row.
        const text = three ? `${t.lines[0].replace(/\.$/, '')}, ${clause(next)}, and ${clause(after)}.` : related(t, next) || (!paired && short(t, 9) && short(next, 9)) ? `${t.lines[0].replace(/\.$/, '')}, while ${clause(next)}.` : '';
        if (text) {
          out.push({ text, cards: [t, next, ...(three ? [after] : [])].map((x) => x.card), by: t });
          i += three ? 2 : 1; row = 0; paired = true;
          continue;
        }
      }
      paired = false;
      row = t.a.kind === 'noun' && !t.quoted ? row + 1 : 0;
      const lines = (row > 2 && turned(t, known)) || t.lines;
      if (lines !== t.lines) row = 0;
      lines.forEach((text, n) => out.push({ text, cards: n ? [] : [t.card], lean: n > 0 || t.follows, quoted: t.quoted, by: t }));
      if (t.left.length) out.push({ text: Isk.inOneLine(t.a.tagalog ? 'Tandaan din' : 'Also to remember', t.left, known), cards: [], lean: true, by: t });
    }
    return out;
  };

  const LOW = 42, HIGH = 88; // words of a paragraph

  /** Statements as paragraphs. One ends where the lesson goes on to something else, when it is long enough by then. */
  Isk.paragraphs = function (statements) {
    const out = [];
    let open = null;
    for (const s of statements) {
      const n = count(s.text), last = open && open.last;
      const full = open && !s.lean && (open.n + n > HIGH ? open.n > 24 : open.n >= LOW && (s.at !== last.at || s.cards.length > 0 || open.n > 60));
      if (!open || full || s.fresh) { open = { kind: 'text', parts: [], cards: [], n: 0 }; out.push(open); }
      open.parts.push(s.text); open.cards.push(...s.cards); open.n += n; open.last = s;
    }
    // A last line of a few words goes with the paragraph before it.
    const [before, end] = out.slice(-2);
    if (end && end.n < 14 && before.n + end.n < HIGH + 14) { before.parts.push(...end.parts); before.cards.push(...end.cards); out.pop(); }
    return out.map(({ parts, cards }) => ({ kind: 'text', text: parts.join(' '), cards }));
  };
})(globalThis.Isk = globalThis.Isk || {});
