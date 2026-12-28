/* The summary of a reviewer: its cards and its notes, laid out so that a topic is quick to read.
 *
 *   Isk.lesson(reviewer) -> { topics: [{ key, title, blocks, cards, said }], words, minutes, terms }
 *
 * A topic says what it is about, then explains its terms one by one, then shows its lists. A block is one of
 *   { kind: 'main', text, card }                           what the topic is about, in one or two sentences
 *   { kind: 'ideas', items: [{ card, name, said }] }       terms with their explanation
 *   { kind: 'list', lead, ordered, items: [{ name, said, card }] }  things that belong together, or steps
 *   { kind: 'points', lead, items: [{ text, level, name }] } what the lesson only noted down, and what else its text says
 *   { kind: 'text', text }                                 one more sentence
 *   { kind: 'table', head, rows }                          things compared
 *   { kind: 'dates', items: [{ name, said }] }             what happened when
 *   { kind: 'more', blocks }                               the rest of a long text, to be opened
 *
 * Every word is one of the lesson: "# Topic", paragraphs, "- " points, "1. " steps, and the meanings of the cards.
 * What a text says about a term stands with that term, and nothing is told twice. `said` has all sentences of a
 * topic, for js/quiz.js. The comparisons with real life come from js/life.js. No page here.
 */
(function (Isk) {
  'use strict';

  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const { capital } = Isk;
  const ended = (s) => (/[.!?\u2026]["\u201d\u2019')\]]*$/.test(s) ? s : `${s.replace(/[\s,;:]+$/, '')}.`);

  /* ------------------------------------------------------------------ */
  /* The notes                                                           */
  /* ------------------------------------------------------------------ */

  /** "# Topic" and what stands under it. Text before the first heading has the topic ''. */
  function sectionsOf(notes) {
    const out = [{ title: '', lines: [] }];
    for (const raw of notes.split('\n')) {
      const head = raw.match(/^\s*#{1,4}\s*(\S.*)$/);
      if (head) out.push({ title: head[1].trim(), lines: [] }); else if (raw.trim()) out[out.length - 1].lines.push(raw.replace(/\s+$/, ''));
    }
    return out.filter((s) => s.lines.length || s.title);
  }

  // "Concurrent processes can be": the rest stood in a drawing or on the next slide.
  const UNFINISHED = /\s(?:be|is|are|was|were|the|an?|of|to|and|or|by|with|for|includes?|ay|ang|ng|sa|at)\.?$/i;
  const cut = (line) => UNFINISHED.test(line) && count(line) < 12;

  /** The lines under a heading as blocks. `loose`: from an earlier version, which wrote whole sentences as points. */
  function blocksOf(lines, loose) {
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i], point = line.match(/^(\s*)(?:[-*\u2022\u25cf\u25aa]|\u2013(?=\s))\s*(.+)$/), step = line.match(/^\s*\d{1,2}[.)]\s+(.+)$/), last = out[out.length - 1], next = lines[i + 1] || '';
      if (cut(line)) continue;
      if (point && loose && !point[1] && Isk.isSentence(point[2])) {
        if (last && last.kind === 'text' && last.loose && count(last.text) < 70) last.text += ` ${ended(point[2])}`; else out.push({ kind: 'text', text: ended(point[2]), loose: true });
      } else if (point) {
        const item = { text: point[2].trim(), level: point[1].length > 1 && last && last.kind === 'points' && last.items.length ? 1 : 0 };
        if (last && last.kind === 'points') last.items.push(item); else out.push({ kind: 'points', lead: '', items: [item] });
      } else if (step) {
        if (last && last.kind === 'list' && last.ordered && last.typed) last.items.push({ name: step[1], said: '' }); else out.push({ kind: 'list', lead: '', ordered: true, typed: true, items: [{ name: step[1], said: '' }] });
      } else if (/:$/.test(line) && /^\s*(?:[-*\u2022]|\d{1,2}[.)])\s/.test(next)) out.push(/^\s*\d/.test(next) ? { kind: 'list', lead: line.trim(), ordered: true, typed: true, items: [] } : { kind: 'points', lead: line.trim(), items: [] });
      else out.push({ kind: 'text', text: line.trim() });
    }
    return out;
  }

  // Such a sentence goes on from the one before it.
  const LEANS = /^(?:it|its|this|these|those|that|they|their|he|she|his|her|such|however|therefore|thus|but|and|so|also|then|for example|examples?|as a result|both|another|others?|in addition|finally|ito|ngunit|kaya|halimbawa)\b/i;

  /** What a card says after its first sentence. "Examples: rice, corn" becomes a sentence too. */
  function restOf(text, tagalog) {
    return text.replace(/(^|[.!?]\s+)(?:Examples?|e\.g\.|Halimbawa)(?::|,)\s*([^.]+(?:\.(?=\S)[^.]*)*)\.?/g, (_, before, what) => {
      const items = what.split(/,\s*(?:and\s+)?|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
      if (tagalog) return `${before}Halimbawa nito ang ${what.trim()}.`;
      return `${before}${items.length > 5 || count(what) > 16 || Isk.isWholeSentence(what) ? `For example, ${Isk.insideSentence(what.trim())}` : `${items.length > 1 ? 'Examples are' : 'An example is'} ${Isk.listing(items.map((s) => Isk.insideSentence(s)))}`}.`;
    }).trim();
  }

  /* ------------------------------------------------------------------ */
  /* The cards                                                           */
  /* ------------------------------------------------------------------ */

  /** A term with its explanation, as it is read: "Holds the DNA. Examples are ...". A few words that only name something go without a full stop. */
  function ideaOf(card, a) {
    const [first, more] = Isk.firstSentence(card.meaning.trim()), said = count(first) < 4 && !more && !/^(?:verb|past|passive|be|goal|whole)$/.test(a.kind) ? first : ended(first);
    return { card, name: card.term, said: `${capital(said)}${more ? ` ${ended(capital(restOf(more, a.tagalog)))}` : ''}` };
  }

  /** The blocks for the cards of one topic, in their order. */
  function told(cards, known, title) {
    const parts = cards.map((card) => ({ card, a: Isk.takeApart(card, known) })), byName = new Map(parts.map((p) => [Isk.plainWords(p.card.term), p])), used = new Set();
    const out = [], labels = (p) => p.a.columns.map(([l]) => l.toLowerCase()).join('|');
    let open = [];
    const close = () => { if (open.length) out.push({ kind: 'ideas', items: open }); open = []; };

    parts.forEach((p, i) => {
      if (used.has(p)) return;
      const { card, a } = p;
      used.add(p);
      if (a.kind === 'columns') {
        const same = parts.slice(i).filter((q) => q === p || (!used.has(q) && q.a.kind === 'columns' && labels(q) === labels(p)));
        same.forEach((q) => used.add(q));
        close();
        out.push({ kind: 'table', head: ['', ...a.columns.map(([l]) => l)], rows: same.map((q) => [q.card.term, ...q.a.columns.map(([, v]) => v)]) });
      } else if (a.kind === 'date') {
        const days = parts.slice(i).filter((q) => q === p || (!used.has(q) && q.a.kind === 'date'));
        days.forEach((q) => used.add(q));
        close();
        out.push({ kind: 'dates', items: days.map((q) => ({ name: q.card.term, said: capital(q.card.meaning.replace(/\.$/, '')) })) });
      } else if (a.kind === 'list') {
        // What an item means goes with it, wherever its own card stands.
        const mates = a.items.map((s) => byName.get(Isk.plainWords(s))), own = mates.filter((q) => q && !used.has(q) && !/^(?:list|columns|date)$/.test(q.a.kind)), whole = Isk.clauseOf(card, known, a);
        close();
        own.forEach((q) => used.add(q));
        // "The five steps in the marketing process are:"
        // Right under a heading that says the same, "SWOT analysis includes:" is only "It includes:".
        const verb = whole && whole.match(a.tagalog ? / ay / : a.of ? / are / : / includes? /), again = Isk.plainWords(card.term) === title;
        const lead = !whole ? (again ? '' : `${card.term}:`) : again && !a.of && !a.tagalog ? `${a.plural ? 'They include' : 'It includes'}:` : `${capital(whole.slice(0, verb.index))}${verb[0].trimEnd()}:`;
        const items = a.items.map((s, n) => { const q = own.includes(mates[n]) && mates[n]; return { name: capital(s.replace(/[.;,]$/, '')), said: q ? ideaOf(q.card, q.a).said : '', ...(q && { card: q.card }) }; });
        out.push(whole || own.length ? { kind: 'list', lead, ordered: Boolean(a.of && a.of.ordered), items } : { kind: 'points', lead, items: items.map((x) => ({ text: x.name, level: 0 })) });
      } else open.push(ideaOf(card, a));
    });
    close();
    return out;
  }

  const contentOf = (text) => Isk.plainWords(text).split(' ').filter((w) => w.length > 3);
  /** How much of what one text says is in these words, 0 to 1. */
  const share = (text, words) => { const own = contentOf(text); return own.length ? own.filter((w) => words.has(w)).length / own.length : 1; };

  /** Lists that the notes of the topic tell in full are not told again. A table always counts. */
  function untold(cards, lines, known) {
    if (!lines.length) return cards;
    const words = new Set(Isk.plainWords(lines.join(' ')).split(' '));
    return cards.filter((c) => !/^(?:list|date)$/.test(Isk.takeApart(c, known).kind) || share(c.meaning, words) < 0.75);
  }

  /** "What is a cell?" and "Cell", "The Philippine Revolution" and "Philippine Revolution": is this term what the topic is about? */
  const bare = (s) => Isk.plainWords(s).replace(/^what (.+) (?:is|are|means?)$/, '$1').replace(/^(?:what (?:is|are)|ano ang|definition of|introduction to|overview of|the concept of|meaning of) /, '').replace(/^(?:the|an?|ang|mga) /, '').split(' ').map((w) => Isk.singularOf(w)).join(' ');

  /* ------------------------------------------------------------------ */
  /* The text of the lesson                                              */
  /* ------------------------------------------------------------------ */

  const MAIN = 40, IDEA = 36, REST = 45, POINTS = 6; // words of the main idea and of one term, words and points that stand open below the terms

  /** A paragraph as sentences. One that goes on from the sentence before it stays with that: [["The skin ...", "It ..."], ...]. */
  function unitsOf(text) {
    const out = [];
    for (let rest = text; rest;) { const [first, more] = Isk.firstSentence(rest); if (out.length && LEANS.test(first)) out[out.length - 1].push(first); else out.push([first]); rest = more; }
    return out;
  }

  /** "There are three: (1) the crust; (2) the mantle; and (3) the core." as a list with its lead, or null. */
  function counted(line) {
    const [lead, ...rest] = line.split(/[\s,;]*(?:\b(?:and|or|at)\s+)?\((\d{1,2})\)?\s*/i);
    if (!lead || rest.length < 4 || rest.some((s, i) => i % 2 === 0 && Number(s) !== i / 2 + 1)) return null;
    const items = rest.filter((_, i) => i % 2).map((s) => s.replace(/[\s.;,]+$/, ''));
    return items.every(Boolean) ? { kind: 'points', lead: `${lead.replace(/[\s:,]+$/, '')}:`, items: items.map((text) => ({ text: capital(text), level: 0 })) } : null;
  }
  /** A unit in pieces, so that such a list inside a sentence stands as a list. */
  function laidOut(u) {
    const out = [], put = (x) => { if (x.block ? x.block.items.length : x.lines.length) out.push({ ...x, at: u.at, about: u.about, start: Boolean(u.start && !out.length) }); };
    if (u.block && u.block.kind !== 'points') return [u];
    let open = [];
    const close = () => {
      const lead = u.block && !out.length ? u.block.lead : '';
      put(!u.block ? { lines: open } : open.length || !lead ? { block: { ...u.block, lead, items: open } } : { lines: [lead.replace(/\s*:$/, '.')] });
      open = [];
    };
    for (const x of u.block ? u.block.items : u.lines) { const list = counted(u.block ? x.text : x); if (list) { close(); put({ block: list }); } else open.push(x); }
    close();
    return out;
  }

  const DOES = /^(?:also|usually|often|always|mostly|mainly|then|cannot|ay)$/;
  /** Does this sentence begin with that name? "The atmosphere supports life" does. "Cell division is ..." is not about "Cell". */
  function opens(line, name) {
    const at = Isk.placeOf(line, name, { many: true }), { all, helpers, baseOf, fromPast } = Isk.VERBS;
    if (!at || !/^(?:the |an? |ang |(?:ang )?mga )?$/i.test(line.slice(0, at[0]))) return false;
    const next = (line.slice(at[1]).match(/^ ([\p{L}]+)/u) || [])[1];
    return Boolean(next) && (helpers.has(next) || all.has(next) || DOES.test(next) || Boolean(baseOf(next) || fromPast(next)));
  }

  /** The blocks of one topic: what it is about, its terms, its lists, and what else the text says. */
  function arrange(t, known, loose) {
    const own = blocksOf(t.lines, loose), blocks = told(untold(t.cards, t.lines, known), known, t.key);
    const ideas = blocks.filter((b) => b.kind === 'ideas' || b.kind === 'list').flatMap((b) => b.items).filter((i) => i.card), words = new Map(ideas.map((i) => [i, new Set(contentOf(`${i.name} ${i.card.meaning}`))]));
    const itself = t.key && blocks.flatMap((b) => (b.kind === 'ideas' ? b.items : [])).find((i) => bare(i.name) === bare(t.title));

    // Which sentences say what a term says already? What follows them, or is about the same term, stands with that term.
    const units = own.flatMap((b, at) => (b.kind === 'text' ? unitsOf(b.text).map((lines) => ({ lines, at })) : [{ block: b, at }]));
    if (units.length) units[0].start = true;
    const full = new Set();
    let near = null, from = -1;
    for (const u of units) {
      if (u.block) { near = null; continue; }
      if (u.at !== from) { near = null; from = u.at; }
      const [first, ...more] = u.lines, teller = ideas.find((i) => share(first, words.get(i)) >= 0.7);
      const about = !teller && (ideas.filter((i) => opens(first, i.name)).sort((a, b) => b.name.length - a.name.length)[0] || (near && Isk.placeOf(first, near.name, { many: true }) ? near : null));
      const home = teller || about, extra = (teller ? more : u.lines).filter((line) => !home || share(line, words.get(home)) < 0.7);
      if (!home) continue;
      near = home;
      if (!extra.length) { u.done = true; continue; }
      // What does not fit goes below, and so does what the text says about it after that.
      if (full.has(home) || count(home.said) + count(extra.join(' ')) > IDEA) { if (teller) u.lines = extra; u.about = home; full.add(home); continue; }
      home.said = `${home.said}${/[.!?]$/.test(home.said) ? '' : '.'} ${extra.map(ended).join(' ')}`;
      u.done = true;
    }

    // What two slides say with the same words is told once.
    const before = new Set(), again = (u) => { const key = Isk.plainWords(u.block ? [u.block.lead, ...u.block.items.map((i) => i.text || i.name)].join(' ') : u.lines.join(' ')), had = before.has(key); before.add(key); return had; };
    const left = units.filter((u) => !u.done).flatMap(laidOut).filter((u) => !again(u)), out = [];
    // The main idea: what the term of the heading means, or how the text begins.
    if (itself) {
      const a = Isk.takeApart(itself.card, known), sentence = Isk.sentenceOf(itself.card, known, a), [first] = Isk.firstSentence(itself.said);
      // "Memory protection must provide memory protection": below the heading its meaning is enough.
      out.push({ kind: 'main', text: sentence && !Isk.placeOf(itself.card.meaning, itself.name) ? `${sentence}${itself.said.slice(first.length)}` : itself.said, card: itself.card });
      for (const b of blocks) if (b.kind === 'ideas') b.items = b.items.filter((i) => i !== itself);
    } else if (left.length && left[0].start && !left[0].block && !left[0].about && !LEANS.test(left[0].lines[0])) {
      const text = [], fits = (more) => count(`${text.join(' ')} ${more}`) <= MAIN;
      while (left.length && !left[0].block && (!text.length || fits(left[0].lines.join(' ')))) {
        const { lines } = left[0];
        do text.push(ended(lines.shift())); while (lines.length && fits(lines[0]));
        if (lines.length) break; // the rest of it goes below
        left.shift();
      }
      out.push({ kind: 'main', text: text.join(' ') });
    }
    out.push(...blocks.filter((b) => b.kind !== 'ideas' || b.items.length));

    // The rest: short, it stands below as points. Long, it waits to be opened.
    let open = REST, points = POINTS;
    const more = [], put = (list, b) => { const last = list[list.length - 1]; if (last && last.loose && !b.lead && b.kind === 'points') last.items.push(...b.items); else list.push(b.kind === 'points' && !b.lead ? { ...b, loose: true, items: [...b.items] } : b); };
    for (const u of left) {
      const b = u.block || { kind: 'points', lead: '', items: [{ text: u.lines.map(ended).join(' '), level: 0, whole: true }] }, n = u.block ? 0 : count(b.items[0].text), many = u.block ? b.items.length : 1;
      const fits = !more.length && n <= open && many <= points;
      if (fits) { open -= n; points -= many; }
      put(fits ? out : more, b);
    }
    // Something always stands open. One short line is no reason to hide it, and one sentence alone is no list.
    if (!out.length && more.length) {
      const [b] = more, rest = b.items && b.items.length > POINTS + 2 ? b.items.slice(POINTS) : [];
      out.push(rest.length ? { ...b, items: b.items.slice(0, POINTS) } : b);
      if (rest.length) more[0] = { ...b, lead: '', loose: true, items: rest }; else more.shift();
    }
    if (more.length === 1 && more[0].items.length === 1 && wordsIn(more[0]) < 30) put(out, more.pop());
    const single = (b) => (b.loose && b.items.length === 1 && b.items[0].whole ? { kind: 'text', text: b.items[0].text } : b);
    out.splice(0, out.length, ...out.map(single));
    if (more.length) out.push({ kind: 'more', blocks: more.map(single) });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* The lesson                                                          */
  /* ------------------------------------------------------------------ */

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

  /** Brackets, ranges and halves of words as they are printed: "( 1- 1000 seconds)" -> "(1-1000 seconds)", "non- living" -> "non-living". */
  const neatly = (s) => s && s.replace(/\b(non|pre|post|anti|multi|semi|self|sub|inter|co)- (?!(?:and|or|to)\b)(?=\p{Ll})/giu, '$1-').replace(/([(\[])\s+/g, '$1').replace(/\s+(?=[)\]])/g, '').replace(/(\d)\s?([-\u2013])\s(?=\d)/g, '$1$2').replace(/\s{2,}/g, ' ');
  const neat = (b) => (b.kind === 'more' ? { ...b, blocks: b.blocks.map(neat) } : { ...b, ...(b.text && { text: neatly(b.text) }), ...(b.lead && { lead: neatly(b.lead) }), ...(b.items && { items: b.items.map((i) => ({ ...i, ...(i.name && { name: neatly(i.name) }), ...(i.said && { said: neatly(i.said) }), ...(i.text && { text: neatly(i.text) }) })) }) });

  const wordsIn = (block) => [block.text, block.lead, ...(block.head || []), ...(block.rows || []).flat(), ...(block.items || []).flatMap((x) => [x.name, x.said, x.text])].reduce((n, s) => n + (s ? count(s) : 0), 0);

  const topicKey = (title) => Isk.plainWords(title || '');
  /** How many topics it has, without writing them. */
  Isk.topicsIn = ({ cards, notes = '' }) => new Set([...Isk.usableCards(cards).map((c) => c.topic), ...sectionsOf(notes).filter((s) => s.lines.some((line) => !cut(line))).map((s) => s.title)].map(topicKey)).size;

  const saved = new WeakMap();
  Isk.lesson = function (reviewer) {
    const { cards, notes = '' } = reviewer, stamp = `${notes}\u0000${cards.map((c) => `${c.term}\u0001${c.meaning}\u0001${c.topic || ''}\u0001${c.life ?? '-'}`).join('\u0002')}`, before = saved.get(cards);
    if (before && before.stamp === stamp) return before.lesson;
    const usable = Isk.usableCards(cards), sections = sectionsOf(notes), loose = !usable.some((c) => c.topic), key = topicKey;
    // Of a table only what stands in its cells: "Cell wall: Present" does not make a name of "wall".
    const known = Isk.wordsOf([...sections.flatMap((s) => s.lines), ...usable.map((c) => { const table = Isk.columnsIn(c.meaning); return table ? table.map(([, v]) => v).join('. ') : c.meaning; })], usable), topics = new Map();
    const topic = (title) => { const k = key(title); if (!topics.has(k)) topics.set(k, { key: k, title: (title || '').trim(), cards: [], lines: [] }); return topics.get(k); };
    usable.forEach((c) => topic(c.topic).cards.push(c));
    sections.forEach((s) => topic(s.title).lines.push(...s.lines));
    const order = orderOf([...new Set(usable.map((c) => key(c.topic)))], [...new Set(sections.map((s) => key(s.title)))]);

    const out = order.map((k) => topics.get(k)).map((t) => {
      const text = blocksOf(t.lines, loose).filter((b) => b.kind === 'text').flatMap((b) => unitsOf(b.text).flat());
      return { key: t.key, title: t.title, cards: t.cards, said: [...text, ...t.cards.flatMap((c) => { const a = Isk.takeApart(c, known), line = Isk.sentenceOf(c, known, a); return line ? [line, ...unitsOf(a.rest ? restOf(a.rest, a.tagalog) : '').flat()] : []; })], blocks: arrange(t, known, loose).map(neat) };
    }).filter((t) => t.blocks.length);
    const words = out.reduce((n, t) => n + t.blocks.reduce((m, b) => m + (b.kind === 'more' ? 0 : wordsIn(b)), 0), 0);
    const lesson = { topics: out, words, minutes: Math.max(1, Math.round(words / 180)), known, terms: usable.length };
    saved.set(cards, { stamp, lesson });
    return lesson;
  };

  /**
   * A text in pieces, so that key words can be marked: [{ text }, { text, term: true }, ...]. Each term is marked where
   * it is first told in this topic: `seen` remembers which were.
   */
  const longestFirst = new WeakMap(), SIGN = /[\p{L}\p{N}]/u;
  Isk.markTerms = function (text, terms, seen = new Set()) {
    if (!longestFirst.has(terms)) longestFirst.set(terms, [...new Set(terms)].filter((t) => t.length > 2 && t.length < 60).sort((a, b) => b.length - a.length).map((t) => [t, t.toLowerCase()]));
    const found = [], all = text.toLowerCase();
    // What is marked is taken out, so that "cell" is not looked for inside "cell membrane".
    let left = text;
    for (const [term, low] of longestFirst.get(terms)) {
      if (!all.includes(low) || seen.has(low)) continue;
      const place = Isk.placeOf(left, term, { many: true, edge: SIGN });
      if (!place) continue;
      const [from, to] = place;
      found.push({ from, to }); seen.add(low);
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
