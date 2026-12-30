/* The summary of a reviewer: its cards and its notes, laid out as a lesson that is read from top to bottom.
 *
 *   Isk.lesson(reviewer) -> { topics: [{ key, title, blocks, cards, names, said }], words, minutes, known, terms }
 *
 * A topic begins with what it is about, and explains its terms in paragraphs. What is better seen than told stands in a
 * form of its own. A block is one of
 *   { kind: 'text', text, cards }                          a paragraph, and the cards that it explains
 *   { kind: 'steps', lead, items: [{ name, said, card }] } what comes one after the other
 *   { kind: 'points', lead, items: [{ text, level }] }     short points, where the lesson has no sentences
 *   { kind: 'rows', items: [{ name, said, card }] }        words, symbols and commands with what they mean
 *   { kind: 'table', head, rows }                          things compared
 *   { kind: 'dates', items: [{ name, said }] }             what happened when
 *   { kind: 'more', blocks }                               the rest of a long text, to be opened
 * and the first one of a small topic that was put under a larger one has its name as `title`.
 *
 * Every fact is one of the lesson: "# Topic", paragraphs, "- " points, "1. " steps, and the meanings of the cards.
 * js/explain.js makes sentences of them. Nothing is told twice, every term stands open, and what is too much for a
 * quick read waits in `more`. `said` has the sentences of a topic, for js/quiz.js. The examples of real life come
 * from js/life.js. No page here.
 */
(function (Isk) {
  'use strict';

  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const { capital, ended } = Isk;

  /* ------------------------------------------------------------------ */
  /* The notes                                                           */
  /* ------------------------------------------------------------------ */

  /** "# Topic" and what stands under it. Text before the first heading has the topic ''. `deep`: "## Part" of a topic is 2. */
  function sectionsOf(notes) {
    const out = [{ title: '', deep: 1, lines: [] }];
    for (const raw of notes.split('\n')) {
      const head = raw.match(/^\s*(#{1,4})\s*(\S.*)$/);
      if (head) out.push({ title: head[2].trim(), deep: head[1].length, lines: [] }); else if (raw.trim()) out[out.length - 1].lines.push(raw.replace(/\s+$/, ''));
    }
    for (const s of out) while (/:$/.test(s.lines[s.lines.length - 1] || '')) s.lines.pop();
    return out.filter((s) => s.lines.length || s.title);
  }

  // "Concurrent processes can be": the rest stood in a drawing or on the next slide.
  const UNFINISHED = /\s(?:be|is|are|was|were|the|an?|of|to|and|or|by|with|for|includes?|ay|ang|ng|sa|at)\.?$/i;
  // "Explored in detail in Chapter 6" is about the course.
  const ELSEWHERE = /\b(?:explored?|covered|discuss(?:ed)?|described|details?|more|continued|see|shown|later|study)\b.{0,40}\b(?:chapter|section|lecture|module|lesson|unit|slide|page|appendix) \d/i;
  const LOST_END = /\s(?:as|that|which|from|into|than|its|their|the|an?|of|and|or)$/i;
  const cut = (line) => ((UNFINISHED.test(line) || ELSEWHERE.test(line)) && count(line) < 14) || (LOST_END.test(line) && Isk.inSentences(line).length < 2);

  /** The lines under a heading as text, points and numbered steps. `loose`: from an earlier version, which wrote whole sentences as points. */
  function blocksOf(lines, loose) {
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i], point = line.match(/^(\s*)(?:[-*\u2022\u25cf\u25aa]|\u2013(?=\s))\s*(.+)$/), step = line.match(/^\s*\d{1,2}[.)]\s+(.+)$/), last = out[out.length - 1], next = lines[i + 1] || '';
      if (cut(line)) continue;
      if (point && loose && !point[1] && Isk.isSentence(point[2])) {
        if (last && last.kind === 'text' && last.loose && count(last.text) < 70) last.text += ` ${ended(point[2])}`; else out.push({ kind: 'text', text: ended(point[2]), loose: true });
      } else if (point) {
        // Points under a line stand further in than those that come after them.
        const deep = point[1].length >> 1, list = last && last.kind === 'points' && !(last.lead && last.items.length && deep < last.deep) ? last : { kind: 'points', lead: '', items: [] };
        if (!list.items.length) list.deep = deep;
        list.items.push({ text: point[2].trim(), level: Math.max(0, Math.min(2, deep - list.deep)) });
        if (list !== last) out.push(list);
      } else if (step) {
        if (last && last.kind === 'steps') last.items.push(step[1]); else out.push({ kind: 'steps', lead: '', items: [step[1]] });
      } else if (/:$/.test(line) && /^\s*(?:[-*\u2022]|\d{1,2}[.)])\s/.test(next)) out.push(/^\s*\d/.test(next) ? { kind: 'steps', lead: line.trim(), items: [] } : { kind: 'points', lead: line.trim(), items: [] });
      else out.push({ kind: 'text', text: line.trim() });
    }
    return out.filter((b) => b.kind === 'text' || b.items.length);
  }

  // Such a sentence goes on from the one before it.
  const LEANS = /^(?:it|its|this|these|those|that|they|their|he|she|his|her|such|however|therefore|thus|hence|but|and|or|so|also|then|for example|e\.g|i\.e|examples?|for instance|as a result|instead|otherwise|both|another|others?|in addition|moreover|furthermore|in contrast|in other words|finally|(?:most|some|all|each|one|neither|none|many|both) of (?:these|those|them)|the (?:former|latter)|similarly|likewise|consequently|as such|for this reason|on the other hand|meanwhile|in this case|ito|nito|ngunit|kaya|halimbawa|gayundin|samakatuwid)\b/i;

  /** A paragraph as sentences. One that goes on from the sentence before it stays with that: [["The skin ...", "It ..."], ...]. */
  function unitsOf(text) {
    const out = [];
    for (const line of Isk.inSentences(text)) if (out.length && LEANS.test(line)) out[out.length - 1].push(line); else out.push([line]);
    return out;
  }

  // "Yes and no.", "We'll learn more about I/O in the third part of the book.", "See the README for details.": talk, and nothing to learn.
  // "Security tricks usually are.", "Others do not.": what they are or do stood in a sentence before.
  const TALK = new RegExp([
    '\\b(?:pictures?|images?|photos?|memes?)\\b.*\\bon (?:google|the (?:internet|web))\\b', '^we (?:will|shall|are going to) (?:use|take) [^.]{3,60} as (?:an?|our|the) (?:\\p{L}+ )?example\\b',
    "^(?!.*\\b(?:what|where|who|how|which|that)\\b)(?:\\S+ ){1,6}(?:are|is|do|does|did|can|will|was|were)(?: not|n['\u2019]t)?\\.$",
    '^(?:yes|no|well|ok(?:ay)?|sure|indeed)\\b[^.!?]{0,14}[.!?]+$', '^(?:see you|good (?:luck|morning|afternoon|evening|day)|thank you|thanks (?:for|everyone|all)|welcome (?:to|back)|any questions)\\b[^.!?]{0,60}[.!?]+$', "^(?:that|this)(?:['\u2019]s| is| was) (?:an? )?(?:rather|quite|very|pretty|somewhat|fairly|really) [^.,;:]{3,30}[.!]$",
    "^(?:(?:but|and|again|later|so|then),? )?(?:we|you|i)(?:['\u2019]ll| will| shall|['\u2019]re going to| are going to) (?:\\p{L}+ )?(?:learn|see|discuss|talk|cover|explore|return|come back|revisit|describe|study|look|get|explain|examine|hear|say|have more)\\b.*\\b(?:later|soon|next|chapters?|sections?|future|below|shortly|briefly|book|course|in a (?:bit|moment|minute|while))\\b[^.]*\\.$",
    "^(?:in|during) (?:this|our|today['\u2019]s) (?:lecture|lesson|chapter|section|course|unit|module|topic|session|video),? (?:we|you|i|students)(?:['\u2019]ll| will| shall|['\u2019]re going to| are going to) (?!.* that )",
    '^(?:\\S+ ){0,3}(?:figure|fig\\.|table|diagram|listing) \\d+(?:[.-]\\d+)* (?:shows?|illustrates?|depicts?|summari[sz]es?|presents?|gives?|lists?)\\b', '^see (?:also )?(?:the |our |this )?(?:readme|code|figure|table|chapter|section|appendix|references?|homework|website)\\b', "^let(?:['\u2019]s| us) (?:now |first |next )?(?:look|see|turn|move on|start|begin|talk|discuss|go|take a)\\b"].join('|'), 'iu');
  /** The sentences of a text without the talk between them. */
  const taught = (text) => Isk.inSentences(text).filter((s) => !TALK.test(s)).join(' ');
  // "As you can see", "you might think", "we said": about the reader more than about the lesson.
  const CHATTY = /\b(?:you|we|i)(?:['\u2019](?:ve|ll|d|re|m))? (?:(?:might|may|can|could|should|will|would|have|had|just|now|also|probably|already) ){0,2}(?:learn(?:ed|t)?|saw|seen|said|say|think|thought|guess|wonder(?:ing)?|ask(?:ing)?|imagine|notice|recall|mention(?:ed)?|discuss(?:ed)?|suspect|hope|believe|find)\b/i;

  // What is said about a picture that does not stand here.
  const PICTURED = /\b(?:figures?|fig\.|diagrams?|tables?|listing) \d|\b(?:from|in|see) (?:the|this) (?:figure|diagram|graph|picture|listing)\b|\b(?:figure|diagram|picture|graph) (?:above|below)\b|^in (?:this|the) (?:next |following |above )?example\b|\bas shown\b/i;

  const contentOf = (text) => Isk.plainWords(text).split(' ').filter((w) => w.length > 3);
  /** How many of these words are in the others, 0 to 1. */
  const share = (own, words) => (own.length ? own.filter((w) => words.has(w)).length / own.length : 1);

  /* ------------------------------------------------------------------ */
  /* Topics                                                              */
  /* ------------------------------------------------------------------ */

  const topicKey = (title) => Isk.plainWords(title || '');
  /** "What is a cell?" and "Cell", "The Philippine Revolution" and "Philippine Revolution" are about the same. */
  const bare = (s) => Isk.plainWords(s).replace(/^what (.+) (?:is|are|means?)$/, '$1').replace(/^(?:what (?:is|are)|ano ang|definition of|introduction to|overview of|the concept of|concept of|meaning of) /, '').replace(/^(?:the|an?|ang|mga) /, '').split(' ').map((w) => Isk.singularOf(w)).join(' ');

  /** Topics in the order of the file, out of the topics of the cards and the headings of the notes. */
  function orderOf(ofCards, ofNotes) {
    const out = [], put = (t) => { if (!out.includes(t)) out.push(t); };
    let at = 0;
    for (const t of ofNotes) {
      const there = ofCards.indexOf(t);
      if (there >= at) { ofCards.slice(at, there).forEach(put); at = there + 1; }
      put(t);
    }
    ofCards.slice(at).forEach(put);
    return out;
  }

  const inset = (line = '') => { const m = line.match(/^(\s*)(?:[-*\u2022\u25cf\u25aa\u2013]|\d{1,2}[.)])\s/); return m ? m[1].length : -1; };
  /** Without "Inbetweening:" where the points under it stood on a slide before and were left out. */
  const led = (lines) => lines.filter((line, i) => !/:$/.test(line) || inset(lines[i + 1]) > inset(line) || (inset(line) < 0 && lines[i + 1] && !/:$/.test(lines[i + 1])));
  /** Torn labels out of a drawing say nothing without it. */
  const torn = (line) => inset(line) >= 0 && !/[.:;]|\s(?:and|or|at|o)\s/i.test(line) && Isk.isTorn(line.trim().replace(/^\S+\s+/, '').split(/,\s+/));
  /** The topics with their cards and their lines. */
  function partsOf(cards, notes) {
    const sections = sectionsOf(notes), topics = new Map(), topic = (title) => { const k = topicKey(title); if (!topics.has(k)) topics.set(k, { key: k, title: (title || '').trim(), deep: 1, cards: [], lines: [] }); return topics.get(k); };
    cards.forEach((c) => topic(c.topic).cards.push(c));
    sections.forEach((s) => { const t = topic(s.title), { lines } = t; if (!lines.length) t.deep = s.deep; lines.push(...led(s.lines.filter((line) => /:$/.test(line) || (!lines.includes(line) && !torn(line))))); });
    const all = orderOf([...new Set(cards.map((c) => topicKey(c.topic)))], [...new Set(sections.map((s) => topicKey(s.title)))]).map((k) => topics.get(k)).filter((t) => t.cards.length || t.lines.some((line) => !cut(line)));
    // Where there is nothing but talk there is nothing to learn, unless the whole lesson is like that.
    const full = all.filter((t) => t.cards.length || t.lines.some((line) => !cut(line) && (inset(line) >= 0 || taught(line))));
    return full.length ? full : all;
  }

  // What says nothing by itself: it belongs to the topic before it.
  const ASIDE = /^(?:(?:an? |the |more |other |some |simple |another )*(?:examples?|samples?|illustrations?|strengths?|weaknesses?|advantages?|disadvantages?|benefits?|drawbacks?|pros and cons|limitations?|characteristics|features|properties|uses|applications?|formulas?|basic ideas?|goals?|notes?|remarks?|halimbawa|mga halimbawa|katangian|kahalagahan)(?: \d+)?|(?:examples?|samples?|illustrations?|halimbawa)(?: of| ng|:| -) .+|.+ examples?|.+ \((?:cont\S*|more|part \d|\d+)\))$/i;
  const COMMON = new Set('what how why when where which with from into that this type kind form part example introduction overview basic concept more using used based your general other between about versus mga ano paano bakit uri halimbawa'.split(' '));
  const wordsOfTitle = (title) => bare(title).split(' ').filter((w) => w.length > 2 && !COMMON.has(w) && !/^(?:the|and|for|are|was)$/.test(w));
  /** "Authentication: another try" -> "Authentication" and "Another try". */
  function halves(title) {
    const m = title.match(/^(.{3,70}?)(?:\s+[\u2013\u2014-]\s+|:\s+|\s+\()(.{2,}?)\)?$/u);
    return m ? { front: m[1].trim(), back: capital(m[2].trim()), stem: bare(m[1]) } : { front: title, back: '', stem: bare(title) };
  }
  const sizeOf = (t) => t.cards.reduce((n, c) => n + count(c.term) + count(c.meaning), 0) + t.lines.reduce((n, line) => n + count(line), 0);

  /**
   * Topics that belong together become one, so that a lesson out of forty slides has no forty headings: "Authentication" and
   * "Authentication: another try", a topic and its example, "Constraints" and "Copy rotation", which is a part of it. The small
   * one keeps its title in front of its first line.
   */
  function grouped(parts) {
    const out = [];
    for (const p of parts) {
      const size = sizeOf(p), g = out[out.length - 1], { front, back, stem } = halves(p.title), room = g && g.size + size < 260, same = g && p.title && stem && stem === g.stem && g.size + size < 520;
      const below = g && p.title && p.deep > g.deep && size <= 120 && g.size + size < 320, mine = wordsOfTitle(p.title), theirs = g ? wordsOfTitle(g.title) : [], inside = (a, b) => a.length > 0 && a.every((w) => b.includes(w));
      if (same && size <= 140 && !(back && ASIDE.test(front))) {
        // "Scheduling - Load balancing" and "Scheduling - Affinity" stand under "Scheduling".
        if (g.back && g.parts.length === 1 && !out.some((x) => x.title === g.front)) { g.parts[0].head = g.back; g.title = g.front; g.back = ''; }
        g.parts.push({ ...p, head: back || p.title });
      } else if (below || (room && ((p.title && ASIDE.test(p.title) && size <= 140) || (!p.title && size <= 40) || (p.title && !p.cards.length && size <= 12) || (p.title && size <= 60 && (inside(mine, theirs) || inside(theirs, mine)))))) g.parts.push({ ...p, head: p.title && g.title && Isk.plainWords(p.title) === Isk.plainWords(g.title) ? '' : p.title });
      else { out.push({ key: p.key, title: p.title, deep: p.deep, front, back, stem, size, parts: [{ ...p, head: '' }] }); continue; }
      g.size += size;
    }
    return out;
  }

  /** The topics of the summary and their cards, without writing it: that is much quicker. */
  Isk.topicsIn = ({ cards, notes = '' }) => grouped(partsOf(Isk.usableCards(cards), notes)).map((g) => ({ title: g.title, cards: g.parts.flatMap((p) => p.cards) }));

  /* ------------------------------------------------------------------ */
  /* What a topic says                                                   */
  /* ------------------------------------------------------------------ */

  const NO_NAME = /[:?!/&,()\d]|\s[\u2013\u2014-]\s|\b(?:examples?|usage|used|using|with|without)\b|^(?:how|why|what|when|where|who|types?|kinds?|forms?|parts?|stages?|steps?|phases?|examples?|paano|bakit|ano|mga)\b/i;
  // "Principles and technologies" says of what kind the points are, and not what they are about.
  const KINDS_ONLY = /^(?:(?:the|and|of|&|basic|main|key|general|common|important|other|more|principles?|technolog(?:y|ies)|standards?|tools?|approach(?:es)?|techniques?|methods?|concepts?|terms?|ideas?|services?|models?|types?|styles?|patterns?|trends?|challenges?|issues?|problems?|questions?|solutions?|goals?|requirements?|components?|elements?|topics?|points?)(?: |$))+$/i;
  /** What the points under a heading are said about: "Provides confidentiality" under "Encryption". Null where a heading names no thing. */
  function subjectOf(title, itself, known) {
    const term = itself ? itself.card.term : title, of = !itself && /^(?:[\p{L}-]+ ){0,2}?([\p{L}-]+) of (?:(?:the|an?) )?(.+)$/iu.exec(title);
    // "Is small" under "Characteristics of microservices" is said about microservices. Under "Problems of ..." it is not clear.
    if (of && Isk.isHeadingWord(of[1])) return /^(?:characteristics?|features?|properties|functions?|overview|introduction|definition)$/i.test(of[1]) ? subjectOf(of[2], null, known) : null;
    if (!term || /\s(?:vs\.?|versus)\s/i.test(term) || (!itself && (KINDS_ONLY.test(term) || NO_NAME.test(term) || count(term) > 4 || Isk.isHeadingWord(term.split(' ').pop()) || Isk.isStatement(term)))) return null;
    const a = itself ? itself.a : Isk.takeApart({ term, meaning: 'the thing that it is' }, known);
    return { term, as: Isk.pronounOf(a) };
  }

  /** Points with the ones that belong under them: [{ text, under: [...] }]. One that ends with a colon has what follows it, or else nothing to say. */
  function nested(items) {
    const top = { under: [], level: -1 }, open = [top];
    for (const { text, level } of items) {
      while (open.length > 1 && open[open.length - 1].level >= level && !(open[open.length - 1].level === level && /:$/.test(open[open.length - 1].text))) open.pop();
      const node = { text, level, under: [] };
      open[open.length - 1].under.push(node);
      open.push(node);
    }
    const full = (list) => list.filter((n) => { n.under = full(n.under); return n.under.length || !/:$/.test(n.text); });
    return full(top.under);
  }
  /** A point with what stands under it, in one line: "Access tokens (one for each user, one for each group)". */
  const inLine = (n, known) => (n.under.length ? `${n.text.replace(/[\s:.]+$/, '')} (${n.under.map((k) => Isk.insideSentence(inLine(k, known).replace(/[.\s]+$/, ''), known)).join('; ')})` : n.text);

  /** What stands under a term, as sentences about it: [["Port scanning is ...", "It is also ..."], ["Nmap scans ..."]]. Null when one of them is none. */
  function remarksOn(term, texts, known) {
    const out = [], as = Isk.pronounOf(Isk.takeApart({ term, meaning: 'the thing that it is' }, known));
    let own = null;
    for (const text of texts) {
      const whole = Isk.isWholeSentence(text) || Isk.isSentence(text), line = Isk.remark(text, term, known, { as: own ? as : '', again: Boolean(own) && own.length % 2 === 1, sure: true }) || (whole ? ended(capital(text)) : null);
      if (!line) return null;
      if (line === ended(capital(text)) || line === ended(text)) { out.push([line]); own = null; } else if (own) own.push(line); else out.push(own = [line]);
    }
    return out;
  }

  /**
   * The notes of a topic in pieces: { lines, at } are sentences that belong together, { lead, items, at } points under a
   * lead, { steps, at } a numbered list, and { scrap, at } a few words that are no sentence.
   */
  function unitsIn(blocks, subject, known, alone) {
    // "Countermeasure: deals with a particular class of attack", where that is a term of the lesson, is told as its card would be.
    // What it is, it says only like "a layer that ..." or "attempt to ...": "4G: device IMSI transmitted in cleartext" does not say what 4G is.
    const terms = known.singles || (known.singles = new Set([...known.terms].map(Isk.singularOf))), asCard = (text) => {
      const m = /^([^:.;,]{2,70}): (\S[\s\S]+)$/.exec(text), t = m && terms.has(Isk.singularOf(Isk.plainWords(m[1]))) && count(m[2]) > 2 && Isk.tell({ term: m[1], meaning: m[2] }, known), what = t && t.a.kind === 'noun' ? /^((?:\S+ ){1,4}?)(?:that|which|who|whose|where|of|to|for|in which|by which) /i.exec(m[2]) : null;
      return t && t.lines.length && !t.quoted && !t.left.length && (t.a.kind !== 'noun' || /^(?:an?|the|one|any) /i.test(m[2]) || (what && !/(?:ed|used|made|kept|sent|built) $/i.test(what[1]))) ? t.lines : null;
    };
    const out = [], idle = alone && blocks.every((b) => b.kind === 'text' && !taught(b.text));
    blocks.forEach((b, at) => {
      if (b.kind === 'text') {
        // Talk stays only where there is nothing else, or where the next line begins with "It".
        const text = taught(b.text), next = blocks[at + 1];
        if (!text && !idle && !(next && next.kind === 'text' && LEANS.test(next.text))) return;
        unitsOf(text || b.text).forEach((lines) => out.push({ lines: lines.flatMap((s) => asCard(s) || [ended(s)]), at }));
        return;
      }
      if (b.kind === 'steps') { out.push({ steps: b, at }); return; }
      if (b.lead) {
        // Under a term stands what is said about it: "Port scanning: frequently launched from zombie systems".
        const name = b.lead.trim().replace(/\s*:$/, ''), about = known.terms.has(Isk.plainWords(name)) && !Isk.isHeadingWord(name) && !/\s(?:vs\.?|versus)\s/i.test(name) && b.items.every((i) => !i.level && !/:$/.test(i.text)) ? remarksOn(name, b.items.map((i) => i.text), known) : null;
        if (about) { about.forEach((lines) => out.push({ lines, at, remarks: true, of: Isk.plainWords(name) })); return; }
        const all = nested(b.items), brief = all.every((n) => !n.under.length && (count(n.text) < 4 || isLabels(n.text)));
        // "Modeling" and "Scripting, Lighting, Rendering" under one lead are four things.
        const items = brief ? all.flatMap((n) => (isLabels(n.text) ? n.text.split(/,\s*/).map((text) => ({ ...n, text })) : [n])) : all, drawn = items.filter((n) => items.length > 1 && !n.under.length && isLabels(n.text));
        if (items.length > drawn.length) out.push({ lead: b.lead, items: items.filter((n) => !drawn.includes(n)), at });
        drawn.forEach((n) => out.push({ scrap: n.text, at }));
        return;
      }
      let open = null; // remarks about the subject, one after the other
      for (const { text, under } of nested(b.items)) {
        if (under.length) { out.push({ lead: text, items: under, at }); open = null; continue; }
        const known0 = asCard(text);
        if (known0) { out.push({ lines: known0, at }); open = null; continue; }
        const whole = Isk.isWholeSentence(text) || Isk.isSentence(text), line = subject ? Isk.remark(text, subject.term, known, { as: open ? subject.as : '', again: Boolean(open) && open.lines.length % 2 === 1, sure: true }) : whole ? ended(text) : null;
        // "Countermeasure: ideally prevent the attack" says enough by itself.
        const [, after = ''] = (!line && text.match(/^[^:.;,]{3,40}: (?!\S+[;,])([\p{L}\d"\u201c(].*)$/u)) || [];
        if (count(after) > 3 && (/^\p{Ll}/u.test(after) || Isk.hasVerb(after) || count(after) > 7)) { out.push({ lines: [ended(capital(text))], at }); open = null; continue; }
        if (!line) { out.push({ scrap: text, at }); continue; }
        if (line === ended(text)) { out.push({ lines: [line], at }); open = null; } else if (open) open.lines.push(line); else out.push(open = { lines: [line], at, remarks: true });
      }
    });
    return out;
  }

  /** Is this text written in paragraphs, so that it is best read as it is? Slides are not. */
  function isProse(blocks) {
    const texts = blocks.filter((b) => b.kind === 'text').map((b) => b.text), words = texts.reduce((n, t) => n + count(t), 0), all = words + blocks.reduce((n, b) => n + (b.items || []).reduce((m, i) => m + count(i.text || i), 0), 0);
    return words > 24 && words > all * 0.6 && words / texts.length > 22;
  }

  /** Lists that one line of the notes tells in full, or a lead with its points, are not told again. A table always counts. */
  function untold(all, lines) {
    // "Continuous Data Protection (CDP)" says what CDP stands for.
    const tellings = all.filter((t) => t.a.kind !== 'short' || t.a.rest || !all.some((q) => q !== t && q.card.term.includes(`(${t.card.term})`)));
    if (!lines.length) return tellings;
    const texts = [];
    lines.forEach((line, i) => { if (i && /^\s*(?:[-*\u2022]|\d{1,2}[.)])\s/.test(line) && /:$/.test(lines[i - 1]) || (i && texts[texts.length - 1].open && /^\s*(?:[-*\u2022]|\d{1,2}[.)])\s/.test(line))) { texts[texts.length - 1].text += ` ${line}`; texts[texts.length - 1].open = true; } else texts.push({ text: line, open: /:$/.test(line) }); });
    const sets = texts.map(({ text }) => new Set(Isk.plainWords(text).split(' ')));
    return tellings.filter((t) => !(/^(?:list|date)$/.test(t.a.kind) && !t.a.points) || !sets.some((words) => share(contentOf(t.card.meaning), words) >= 0.75 && share(contentOf(t.card.term), words) >= 0.5));
  }

  /** "Plaintext, Key, Ciphertext, Message": the words in a drawing. */
  const isLabels = (s) => { const all = s.split(/,\s*/); return /(?:^|\s)(\p{L}{3,}) \1(?:\s|$)/u.test(s) || ((all.length > 3 || (all.length > 2 && all.slice(1).every((x) => /^\p{Lu}/u.test(x)))) && all.every((x) => count(x) < 4) && !/[.!?]$/.test(s)); };

  const statement = (text, more) => ({ text, cards: [], n: count(text), ...more });

  // Words, symbols, commands and names of a few words: they are looked up, not read.
  const isRow = (t) => t.a.command || /^(?:sense|role)$/.test(t.a.kind) || (t.a.kind === 'short' && t.lines.length === 1) || (t.quoted && !t.items && count(t.card.meaning) < 8);
  const rowOf = ({ card, a }) => ({ card, name: card.term, said: capital(a.kind === 'verb' && a.command ? a.said : card.meaning.trim().replace(/([^.])\.$/, '$1')) });

  /** Cards as statements and blocks, in their order. What an item of a list means comes right after the list. */
  function told(list, known, start = null) {
    const out = [], used = new Set(), byName = new Map(list.map((t) => [Isk.plainWords(t.card.term), t])), labels = (t) => t.a.columns.map(([l]) => l.toLowerCase()).join('|');
    let row = [];
    const close = () => {
      for (const s of Isk.woven(row, known, out.length ? null : start)) out.push(statement(s.text, { ...s, must: true, at: out.length }));
      row = [];
    };
    const block = (b) => { close(); out.push({ block: b, must: true }); };
    // A short sentence between them goes along: "PSK: both sides start with a secret".
    const few = list.filter(isRow), rows = few.length > 2 ? list.filter((t) => isRow(t) || (/^(?:means|in)$/.test(t.a.kind) && t.lines.length === 1 && count(t.card.meaning) < 8)) : few;
    if (rows.length > 2 && rows.length >= list.length * 0.5) { rows.forEach((t) => used.add(t)); block({ kind: 'rows', items: rows.map(rowOf) }); }

    for (const t of list) {
      if (used.has(t)) continue;
      used.add(t);
      const { a, card } = t, rest = (test) => list.filter((q) => q === t || (!used.has(q) && test(q)));
      if (a.kind === 'columns') {
        const same = rest((q) => q.a.kind === 'columns' && labels(q) === labels(t));
        same.forEach((q) => used.add(q));
        block({ kind: 'table', head: ['', ...a.columns.map(([l]) => l)], rows: same.map((q) => [q.card.term, ...q.a.columns.map(([, v]) => v)]) });
      } else if (a.kind === 'date') {
        const days = rest((q) => q.a.kind === 'date');
        days.forEach((q) => used.add(q));
        block({ kind: 'dates', items: days.map((q) => ({ name: q.card.term, said: capital(q.card.meaning.replace(/\.$/, '')) })) });
      } else if (a.kind === 'list' && !a.points) {
        // "Prokaryotic" among the types of cells is explained as "Prokaryotic cell".
        const kind = a.of ? Isk.plainWords(a.of.tail).split(' ').pop() : '', mate = (s) => { const name = Isk.plainWords(s); return byName.get(name) || (kind && (byName.get(`${name} ${Isk.singularOf(kind)}`) || byName.get(`${name} ${kind}`))); };
        const mates = a.items.map(mate), own = mates.map((q) => (q && !used.has(q) && !/^(?:list|columns|date)$/.test(q.a.kind) ? q : null)), known0 = own.filter(Boolean);
        known0.forEach((q) => { used.add(q); q.list = t; });
        if (a.of && a.of.ordered && a.items.length > 2 && known0.length * 2 >= a.items.length) block({ kind: 'steps', lead: (Isk.howMany(card, known, a) || `${card.term}:`).replace(/\.$/, ':'), items: a.items.map((s, i) => ({ name: capital(s.replace(/[.;,]$/, '')), said: own[i] ? own[i].lines.map((line, n) => (n ? line : ended(capital(Isk.cutAtEnds(own[i].card.meaning)[0])))).join(' ') : '', card: own[i] ? own[i].card : null })) });
        else {
          const all = known0.length === a.items.length && Isk.howMany(card, known, a);
          row.push(all ? { ...t, lines: [all], main: true } : { ...t, main: true }, ...known0);
        }
      } else row.push(t);
    }
    close();
    return out;
  }

  const EXAMPLE = /^(?:for example|for instance|examples? |an example |halimbawa)/i, MATTERS = /\b(?:because|therefore|means|called|known as|important|main|must|always|never|only|first|cause[sd]?|results? in|depends? on|differen(?:t|ce)|purpose|dahil|mahalaga|tinatawag|kailangan)\b/i;
  /** How much a sentence is worth when there is no room for all of them. */
  const worth = (line, { start, first, terms }) => (start ? 6 : 0) + (first ? 1.5 : 0) + Math.min(3, terms.filter((t) => Isk.placeOf(line, t, { many: true })).length) + (MATTERS.test(line) ? 1 : 0) - (EXAMPLE.test(line) ? 1 : 0) - (CHATTY.test(line) ? 1.5 : 0) - (PICTURED.test(line) ? 3 : 0) - (count(line) > 38 ? 1.5 : 0) - (count(line) < 6 ? 0.5 : 0);

  /** One topic as statements and blocks in the order in which it is told, and all of its sentences. */
  function flowOf(part, known, loose, before) {
    const own = blocksOf(part.lines, loose), tellings = untold(part.cards.map((card) => Isk.tell(card, known)), part.lines), prose = isProse(own);
    for (const t of tellings) { t.meaning = contentOf(t.card.meaning); t.words = new Set([...contentOf(t.card.term), ...t.meaning]); }
    const title = bare(part.title), itself = title && tellings.find((t) => t.lines.length && !/^(?:list|date|columns)$/.test(t.a.kind) && bare(t.card.term) === title) || null, subject = subjectOf(part.title, itself, known);
    const units = unitsIn(own, subject, known, !part.cards.length), terms = part.cards.map((c) => c.term);
    const said = [...units.flatMap((u) => u.lines || []), ...tellings.flatMap((t) => (t.quoted ? [] : t.lines))];
    if (itself) itself.main = true;
    // Right under its own heading the name is not said once more: "Order and kinetics: The overall process of photosynthesis takes ..."
    const again = itself && itself.quoted && itself.a.kind === 'whole' && count(itself.card.meaning) > 7 ? `${Isk.sayName(itself.card.term, known)}: ` : '';
    if (again && itself.lines[0].startsWith(again)) itself.lines = [capital(itself.lines[0].slice(again.length)), ...itself.lines.slice(1)];
    // Whole sentences under "Execution options" do not say what they are about.
    for (const t of tellings) if (t !== itself && t.a.points && !t.quoted && bare(t.card.term) !== title && !Isk.placeOf(t.lines.join(' '), t.card.term, { many: true }) && t.a.items.some((s) => t.lines.includes(ended(s)))) Object.assign(t, { lines: [Isk.inOneLine(Isk.sayName(t.card.term, known), t.a.items, known)], left: [], quoted: true, items: t.a.items });

    // Which sentences say what a card says already? A text that is written well tells it itself. Of a slide the card says it better.
    const plain = tellings.filter((t) => t.lines.length && !/^(?:date|columns)$/.test(t.a.kind));
    let near = null, from = -1;
    for (const u of units) {
      if (!u.lines || u.at !== from) { near = null; from = u.at; }
      if (!u.lines) continue;
      const words = new Set(contentOf(u.lines.join(' '))), whole = u.lines.join(' ');
      const tells = plain.filter((t) => !t.unit && share(t.meaning, words) >= 0.75 && Isk.placeOf(whole, t.card.term.replace(/\s*\([^)]*\)$/, ''), { many: true }));
      const better = prose || tells.every((t) => t.quoted || !u.lines.some((line) => share(contentOf(line), t.words) >= 0.7));
      if (tells.length && better) { tells.forEach((t) => { t.unit = u; }); u.cards = tells.map((t) => t.card); near = tells[0]; continue; }
      // Not told twice: what is left of it goes with the card.
      const twin = tells[0] || plain.find((t) => share(contentOf(u.lines[0]), t.words) >= 0.7);
      if (twin) u.lines = u.lines.filter((line) => share(contentOf(line), twin.words) < 0.7);
      u.about = twin || (u.of && plain.find((t) => Isk.plainWords(t.card.term) === u.of)) || plain.filter((t) => begins(u.lines[0], t.card.term)).sort((x, y) => y.card.term.length - x.card.term.length)[0] || (near && Isk.placeOf(u.lines[0], near.card.term, { many: true }) ? near : null);
      near = u.about || near;
    }

    // What two slides say with the same words is told once.
    const fresh = (s) => { const key = Isk.plainWords(s); if (!key || before.has(key)) return false; before.add(key); return true; };
    const flow = [];
    /** The sentences of a unit that tell its cards. */
    const tellers = (u) => {
      const out = new Map();
      for (const t of u.cards ? plain.filter((t) => t.unit === u) : []) {
        const fit = u.lines.map((line) => share(t.meaning, new Set(contentOf(line))) + (Isk.placeOf(line, t.card.term.replace(/\s*\([^)]*\)$/, ''), { many: true }) ? 0.5 : 0)), line = u.lines[fit.indexOf(Math.max(...fit))];
        out.set(line, [...(out.get(line) || []), t.card]);
      }
      return out;
    };
    const lines = (u, more = {}, tell = tellers(u)) => u.lines.filter(fresh).map((line, n) => statement(line, { at: `t${u.at}`, lean: n > 0, cards: tell.get(line) || [], must: tell.has(line) || (Boolean(u.cards) && !prose), worth: worth(line, { start: u.start, first: u.first && !n, terms }), ...more }));
    const scraps = [];
    const put = (u) => {
      if (u.done) return;
      u.done = true;
      if (u.lines) flow.push(...lines(u));
      else if (u.steps) flow.push({ block: stepsOf(u.steps, known), at: `t${u.at}` });
      else if (u.items) flow.push(...leadOf(u, subject, known).filter((s) => s.block || fresh(s.text)));
      else if (fresh(u.scrap)) scraps.push(u);
    };
    if (units.length && units[0].lines) units[0].start = true;
    units.forEach((u, i) => { u.first = !i || units[i - 1].at !== u.at; });

    /** "The biosphere needs water" right after "The biosphere is ...": "It needs water", as long as the two stand together. */
    const shortly = (s, t, before) => {
      const as = Isk.pronounOf(t.a), at = as && s && before && before.by === t && !t.quoted && before.cards.length === 1 && begins(s.text, t.card.term) && Isk.placeOf(s.text, t.card.term, { many: true });
      if (at && Isk.plainWords(s.text.slice(...at)) === Isk.plainWords(t.card.term)) Object.assign(s, { short: `${capital(as)}${s.text.slice(at[1])}`, behind: before });
    };
    /** Cards with the sentences of the text that are about them. In a text that is written well those `stay` where they are. */
    const cards = (list, stay) => {
      const about = (t) => units.filter((u) => u.about === t && !u.done && u.lines);
      // "Dengue is a viral infection ..." in the text before them: "Its symptoms are ..."
      const end = flow[flow.length - 1], [thing] = (list[0] && Isk.labelOf(list[0].card.term)) || [], start = thing && end && end.text && begins(end.text, thing) ? { card: { term: thing }, a: {} } : null;
      for (const s of told(list, known, start)) {
        if (s.text && !fresh(s.text)) continue;
        flow.push(s);
        const t = s.by;
        if (t && !flow.slice(0, -1).some((x) => x.by === t && x.after)) { s.after = true; if (!s.lean) t.last = s; }
      }
      if (stay) return;
      for (const t of list) for (const u of about(t)) { u.done = true; const at = flow.reduce((n, s, i) => (s.by === t || (s.cards && s.cards.includes(t.card)) || (s.block && s.block.items && s.block.items.some((x) => x.card === t.card)) || s.about === t ? i : n), flow.length - 1); const own = lines(u, { lean: !flow[at] || !flow[at].block, about: t }); shortly(own[0], t, flow[at]); flow.splice(at + 1, 0, ...own); }
    };

    const open = tellings.filter((t) => !t.unit);
    if (itself && !itself.unit) cards([itself]);
    const rest = open.filter((t) => t !== itself);
    if (prose) {
      // In the order of the text. A card that it does not tell comes after the one before it, or in the same paragraph before the
      // sentence that speaks of it. "Product (decisions)" stays right behind "Product".
      let last = null;
      const after = new Map(), ahead = new Map(), add = (map, key, t) => { if (!map.has(key)) map.set(key, []); map.get(key).push(t); };
      tellings.forEach((t, i) => {
        if (t.unit) { last = t.unit; return; }
        if (t === itself) return;
        const label = tellings[i + 1] && Isk.labelOf(tellings[i + 1].card.term), alone = !label || Isk.plainWords(label[0]) !== Isk.plainWords(t.card.term);
        const first = last && alone && units.find((u) => u.about === t && !u.done && u.at === last.at && begins(u.lines[0], t.card.term));
        if (first) add(ahead, first, t); else add(after, last, t);
      });
      if (units.length && units[0].start && !units[0].about) put(units[0]);
      if (after.has(null)) cards(after.get(null));
      // ... and never into the middle of a paragraph.
      const paragraph = (u) => units.filter((x) => x.at === u.at).pop();
      units.forEach((u) => {
        const [t] = ahead.get(u) || [];
        if (t) { cards([t], true); const at = flow.length; put(u); if (flow[at]) { Object.assign(flow[at], { lean: true, about: t }); shortly(flow[at], t, flow[at - 1]); } } else put(u);
        for (const [told, list] of after) if (told && paragraph(told) === u) cards(list);
      });
    } else {
      const [first] = units;
      if (first && first.start && !first.about && !LEANS.test(first.lines[0] || '') && !/^\S+(?: \S+)?, so /.test(first.lines[0]) && (!tellings.length || first.remarks || first.cards || Isk.isWholeSentence(first.lines[0]))) {
        // ... and with it the next one, when that begins with "It is" or "This".
        let from = null;
        for (const u of units) { if (u !== first && !(u.lines && !u.about && !u.cards && (u.at === first.at || (from && LEANS.test(u.lines[0] || ''))))) { if (from) break; continue; } from = u; put(u); }
      }
      if (rest.length) cards(rest);
      units.forEach(put);
    }
    return { flow: flow.filter((s) => s.block || s.text), scraps, said };
  }

  const DOES = /^(?:also|usually|often|always|mostly|mainly|then|cannot|ay)$/;
  /** Does this sentence begin with that name? "The atmosphere supports life" does. "Cell division is ..." is not about "Cell". */
  function begins(line, name) {
    const at = line && Isk.placeOf(line, name, { many: true }), { all, helpers, baseOf, fromPast } = Isk.VERBS;
    if (!at || !/^(?:the |an? |ang |(?:ang )?mga )?$/i.test(line.slice(0, at[0]))) return false;
    const next = (line.slice(at[1]).match(/^ ([\p{L}]+)/u) || [])[1];
    return Boolean(next) && (helpers.has(next) || all.has(next) || DOES.test(next) || Boolean(baseOf(next) || fromPast(next)));
  }

  /** A numbered list. */
  const stepsOf = (b, known) => ({ kind: 'steps', lead: b.lead, items: b.items.map((s) => ({ name: capital(s.replace(/[;,]$/, '')), said: '', card: null })), known: undefined });

  /** A lead with its points: in one line where that is short, else as points. */
  function leadOf(u, subject, known) {
    // "Provides:" under "Encryption" is "Encryption provides the following:".
    const only = u.lead.trim().replace(/[\s:.]+$/, ''), verb = count(only) === 1 && Isk.VERBS.baseOf(only.toLowerCase()), lead = (verb && subject && Isk.remark(`${only} the following`, subject.term, known, { sure: true }) || Isk.sayName(only, known)).replace(/\.$/, '');
    const text = Isk.inOneLine(lead, u.items.map((n) => inLine(n, known)), known);
    if (count(text) <= 46 || (u.items.length === 1 && !u.items[0].under.length)) return [statement(text, { at: `t${u.at}`, worth: 1.5 })];
    // A point with one thing under it says both in one line.
    const items = u.items.flatMap((n) => (n.under.length === 1 && !n.under[0].under.length ? [{ text: capital(`${n.text.replace(/[\s:.]+$/, '')}: ${Isk.insideSentence(n.under[0].text, known)}`), level: 0 }] : [{ text: capital(n.text), level: 0 }, ...n.under.map((k) => ({ text: capital(inLine(k, known)), level: 1 }))]));
    return [{ block: { kind: 'points', lead: `${lead}:`, items }, at: `t${u.at}`, worth: 1 }];
  }

  /* ------------------------------------------------------------------ */
  /* A topic on the page                                                 */
  /* ------------------------------------------------------------------ */

  const POINTS = 6;
  const wordsIn = (block) => [block.text, block.lead, block.head, ...(block.kind === 'table' ? block.head0 || [] : []), ...(block.rows || []).flat(), ...(block.items || []).flatMap((x) => [x.name, x.said, x.text])].reduce((n, s) => n + (typeof s === 'string' ? count(s) : 0), 0);

  /** Statements and blocks as what stands on the page. */
  function laid(list) {
    const out = [];
    let row = [];
    const close = () => { out.push(...Isk.paragraphs(row)); row = []; };
    list.forEach((s, i) => { if (s.block) { close(); out.push(s.block); } else row.push(s.short && list[i - 1] === s.behind ? { ...s, text: s.short } : s); });
    close();
    return out;
  }

  /** The blocks of a topic out of its parts. About `most` words stand open, and always every term. */
  function compose(group, known, loose, most) {
    const before = new Set(), flows = group.parts.map((p) => ({ part: p, ...flowOf(p, known, loose, before) }));
    let used = 0;
    const open = new Set(), size = (s) => (s.block ? wordsIn(s.block) : s.n), take = (s) => { if (open.has(s)) return; open.add(s); used += size(s); };
    // "It occurs in two stages." and both stages stand together, and so do a number and the points under it.
    const near = new Map(), ahead = new Map(), missing = (s, got = new Set()) => { if (got.has(s) || open.has(s)) return got; got.add(s); if (s.lean && ahead.get(s) && !ahead.get(s).block) missing(ahead.get(s), got); (near.get(s) || []).forEach((x) => missing(x, got)); return got; };
    for (const { flow } of flows) {
      let run = [];
      const close = (block) => { Isk.together(run.map((s) => s.text), most).forEach((need, i) => { if (need.length) near.set(run[i], need.map((k) => run[k])); }); const last = run[run.length - 1]; if (block && last && Isk.announces(last.text) && size(block) <= most) near.set(last, [block]); run = []; };
      flow.forEach((s, i) => { ahead.set(s, flow[i - 1]); if (s.block) close(s); else run.push(s); });
      close();
    }
    for (const { flow } of flows) {
      flow.forEach((s, i) => { if (!s.must) return; for (let k = i; flow[k] && flow[k].lean && !open.has(flow[k - 1]) && flow[k - 1] && !flow[k - 1].block; k--) take(flow[k - 1]); take(s); });
      if (flow.length && !flow.some((s) => open.has(s))) take(flow[0]);
      for (const s of [...open]) if (near.has(s)) for (const x of near.get(s)) missing(x).forEach(take);
    }
    // The best of the rest, as long as there is room. A sentence that goes on from another one needs that one.
    const rest = flows.flatMap(({ flow }) => flow.map((s, i) => ({ s, before: flow[i - 1], w: s.block ? 1 : (s.worth || 0) - (s.lean ? 0.5 : 0) + (s.about ? 1 : 0) }))).filter((x) => !open.has(x.s));
    for (let again = true; again;) {
      again = false;
      const best = rest.filter((x) => !open.has(x.s) && (!x.s.lean || open.has(x.before)) && used + [...missing(x.s)].reduce((n, s) => n + size(s), 0) <= most).sort((a, b) => b.w - a.w)[0];
      if (best) { missing(best.s).forEach(take); again = true; }
    }

    // A few more words are no reason to hide them.
    const left = flows.flatMap(({ flow }) => flow.filter((s) => !open.has(s)));
    if (left.reduce((n, s) => n + (s.block ? wordsIn(s.block) : s.n), 0) <= 34) left.forEach(take);

    const out = [], more = [];
    for (const { part, flow, scraps: all } of flows) {
      const shown = laid(flow.filter((s) => open.has(s))), hidden = laid(flow.filter((s) => !open.has(s)));
      // What the sentences say already is not listed again.
      const words = new Set(contentOf([part.title, ...shown.map((b) => [b.text, b.lead, ...(b.items || []).flatMap((i) => [i.name, i.said, i.text])].filter(Boolean).join(' '))].join(' ')).map((w) => Isk.singularOf(w))), scraps = shown.length ? all.filter((u) => contentOf(u.scrap).some((w) => !words.has(Isk.singularOf(w)))) : all;
      // A few words that are no sentence: all there is, or one line at the end.
      const points = scraps.map((u) => ({ text: capital(u.scrap), level: 0 }));
      if (points.length && !shown.length && part.head && points.reduce((n, p) => n + count(p.text), 0) < 30) shown.push({ kind: 'text', text: Isk.inOneLine('', scraps.map((u) => u.scrap), known), cards: [] });
      else if (points.length && !shown.length) {
        shown.push({ kind: 'points', lead: '', items: points.slice(0, points.length > POINTS + 2 ? POINTS : points.length) });
        if (points.length > POINTS + 2) hidden.unshift({ kind: 'points', lead: '', items: points.slice(POINTS) });
      } else if (points.length) {
        // The words of a drawing wait below.
        const line = scraps.map((u) => u.scrap).filter((s) => (count(s) > 2 || scraps.length < 4) && !isLabels(s) && !/[{}<>=]|\S:\S+:\S|^(?:if|while|for|else) ?\(|\w\(\w*\);?$/.test(s)), text = line.length ? Isk.inOneLine(known.tagalog ? 'Binanggit din sa aralin' : 'Also noted', line, known) : '';
        if (text && count(text) < 40 && used + count(text) <= most + 15) { used += count(text); shown.push({ kind: 'text', text, cards: [], small: true }); const rest = points.filter((p, i) => !line.includes(scraps[i].scrap)); if (rest.length) hidden.push({ kind: 'points', lead: '', items: rest }); } else hidden.push({ kind: 'points', lead: '', items: points });
      }
      if (part.head) { const said = shown.length && shown[0].text && new RegExp(`^(?:the |an? |ang )?${part.head.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(shown[0].text); if (shown.length && !said) shown[0] = { ...shown[0], title: part.head }; if (hidden.length) hidden[0] = { ...hidden[0], title: part.head }; }
      out.push(...shown); more.push(...hidden);
    }
    if (more.length) out.push({ kind: 'more', blocks: more });
    return { blocks: out, said: flows.flatMap((f) => f.said) };
  }

  /** Brackets, ranges and halves of words as they are printed: "( 1- 1000 seconds)" -> "(1-1000 seconds)", "non- living" -> "non-living". */
  const neatly = (s) => s && s.replace(/\b(non|pre|post|anti|multi|semi|self|sub|inter|co)- (?!(?:and|or|to)\b)(?=\p{Ll})/giu, '$1-').replace(/([(\[])\s+/g, '$1').replace(/\s+(?=[)\]])/g, '').replace(/(\d)\s?([-\u2013])\s(?=\d)/g, '$1$2').replace(/\s{2,}/g, ' ');
  const neat = (b) => (b.kind === 'more' ? { ...b, blocks: b.blocks.map(neat) } : { ...b, ...(b.text && { text: neatly(b.text) }), ...(b.lead && { lead: neatly(b.lead) }), ...(b.items && { items: b.items.map((i) => ({ ...i, ...(i.name && { name: neatly(i.name) }), ...(i.said && { said: neatly(i.said) }), ...(i.text && { text: neatly(i.text) }) })) }) });

  /** How a term can stand in the text: "Skinning (goal)" as "goal of skinning", and "In-groups" as "an in-group". */
  function namesFor(term, known) {
    if (Isk.labelOf(term)) return [term, Isk.sayName(term, known)];
    return [...new Set([term, one(term)])];
  }
  /** "Social groups" -> "Social group". */
  const one = (term) => term.replace(/\S+$/, (last) => (Isk.isPluralWord(last) ? Isk.singularOf(last) : last));

  const saved = new WeakMap();
  Isk.lesson = function (reviewer) {
    const { cards, notes = '' } = reviewer, stamp = `${notes}\u0000${cards.map((c) => `${c.term}\u0001${c.meaning}\u0001${c.topic || ''}\u0001${c.life ?? '-'}`).join('\u0002')}`, before = saved.get(cards);
    if (before && before.stamp === stamp) return before.lesson;
    const usable = Isk.usableCards(cards), groups = grouped(partsOf(usable, notes)), loose = !usable.some((c) => c.topic);
    // Of a table only what stands in its cells: "Cell wall: Present" does not make a name of "wall".
    const known = Isk.wordsOf([...sectionsOf(notes).flatMap((s) => s.lines.map((line) => line.replace(/^\s*(?:[-*\u2022\u25cf\u25aa\u2013]|\d{1,2}[.)])\s+/, ''))), ...usable.map((c) => { const table = Isk.columnsIn(c.meaning); return table ? table.map(([, v]) => v).join('. ') : c.meaning; })], usable);
    const most = groups.length > 24 ? 85 : groups.length > 12 ? 105 : 130;

    const topics = groups.map((g) => {
      const { blocks, said } = compose(g, known, loose, Math.min(230, most + 40 * g.parts.filter((p) => p.deep > g.deep).length)), own = g.parts.flatMap((p) => p.cards);
      return { key: g.key, title: g.title, cards: own, names: own.flatMap((c) => namesFor(c.term, known)), said, blocks: blocks.map(neat) };
    });
    const words = topics.reduce((n, t) => n + t.blocks.reduce((m, b) => m + (b.kind === 'more' ? 0 : wordsIn(b)), 0), 0);
    const lesson = { topics, words, minutes: Math.max(1, Math.round(words / 180)), known, terms: usable.length };
    saved.set(cards, { stamp, lesson });
    return lesson;
  };

  /**
   * A text in pieces, so that key words can be marked: [{ text }, { text, term: true }, ...]. Each term is marked where
   * it is first told in this topic: `seen` remembers which were.
   */
  const longestFirst = new WeakMap(), SIGN = /[\p{L}\p{N}]/u;
  Isk.markTerms = function (text, terms, seen = new Set()) {
    if (!longestFirst.has(terms)) longestFirst.set(terms, [...new Set(terms)].filter((t) => t.length > 2 && t.length < 60).sort((a, b) => b.length - a.length).map((t) => [t, t.toLowerCase(), one(t.toLowerCase())]));
    const found = [], all = text.toLowerCase();
    // What is marked is taken out, so that "cell" is not looked for inside "cell membrane".
    let left = text;
    for (const [term, low, key] of longestFirst.get(terms)) {
      if (!all.includes(low) || seen.has(key)) continue;
      const place = Isk.placeOf(left, term, { many: true, edge: SIGN });
      if (!place) continue;
      const [from, to] = place;
      found.push({ from, to }); seen.add(key);
      left = `${left.slice(0, from)}${' '.repeat(to - from)}${left.slice(to)}`;
    }
    const out = [];
    let at = 0;
    for (const { from, to } of found.sort((a, b) => a.from - b.from)) { if (from > at) out.push({ text: text.slice(at, from) }); out.push({ text: text.slice(from, to), term: true }); at = to; }
    if (at < text.length) out.push({ text: text.slice(at) });
    return out;
  };

  /** Every sentence of the lesson, with the topic it belongs to: for questions about the text. */
  Isk.sentencesOf = (lesson) => lesson.topics.flatMap((t) => [...new Set(t.said)].map((text) => ({ text, topic: t.key })));
})(globalThis.Isk = globalThis.Isk || {});
