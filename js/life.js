/* Real life: where a student meets what the lesson is about.
 *
 *   Isk.inRealLife(lesson, reviewer) -> { examples(topic), ours(card), count }
 *       examples(topic)  [{ text, card, own }]: a few whole sentences for one paragraph under the topic. `own`: by the student
 *       ours(card)       what the collection gives for this card there, '' for nothing; null where nothing can stand:
 *                        dates, tables, lists
 *
 * Iskwirrel works without internet, so the examples are a collection of their own, in js/life/. An entry there is
 *
 *   firewall | network firewall = Like the guard at the gate of a subdivision, who ...
 *   => When the campus Wi-Fi blocks a gaming site during class hours, the firewall is the one saying no.
 *
 * with all names of a thing before the "=", what it can be compared with behind it, and below where it is at work. Either
 * of the two can be missing ("names => ..."). "+firewall" also fits its kinds ("stateful firewall"). One word can mean
 * many things, so words in braces have to be near it: "virus {computer file}" and "virus {disease cell}". "## bio | cell
 * plant" begins a subject, with words that show that a lesson is about it.
 *
 * Nothing is shown where nothing fits, and everything only once in a lesson. A topic gets a few examples, first one for
 * what it is about. What the student wrote on a card (card.life) is always shown; an empty one means "none here".
 * js/quiz.js never uses any of this: a quiz keeps to the words of the lesson.
 */
(function (Isk) {
  'use strict';

  const unread = [], index = new Map(), subjects = new Map(), pages = [], looked = new Map();
  let written = '';
  /** A page of the collection. It is read when the first reviewer is opened, or before that when there is time. */
  Isk.addLife = (text) => { unread.push(text); pages.push(text); written = ''; looked.clear(); };
  /** Do these examples write a word small? Then it is a common word, and "Digital Signature" on a slide is no name. */
  Isk.isSmallWord = function (word) {
    if (looked.has(word)) return looked.get(word);
    if (!written) written = pages.join('\n').replace(/^(?:##|\/\/).*$|^[^=\n]*=>? /gm, ' ');
    const inWord = (c) => /[\p{L}\d]/u.test(c || '');
    let found = false;
    for (let at = written.indexOf(word); at >= 0 && !found; at = written.indexOf(word, at + 1)) found = !inWord(written[at - 1]) && !inWord(written[at + word.length]);
    looked.set(word, found);
    return found;
  };
  /** Reads the collection page by page while nothing else goes on, so that the first reviewer opens at once. */
  Isk.readLife = function () {
    const later = globalThis.requestIdleCallback || ((go) => setTimeout(go, 300)), next = () => { if (unread.length) { read(unread.shift()); later(next); } };
    later(next);
  };

  /* ------------------------------------------------------------------ */
  /* Names                                                               */
  /* ------------------------------------------------------------------ */

  const words = (s) => (/^[a-z]+(?: [a-z]+)*$/.test(s) ? s.split(' ') : allWords(s));
  const allWords = (s) => Isk.plainWords(s.replace(/\bC\+\+/gi, 'cpp').replace(/\bC#/gi, 'csharp').replace(/&/g, ' and ').replace(/(\p{L})['\u2019]s\b/gu, '$1s')).split(' ').filter(Boolean);
  const one = (w) => (/uses$/.test(w) && w.length > 5 ? w.slice(0, -2) : Isk.singularOf(w)).replace(/ie$/, 'y');
  /** "Key frames", "key-frame" and "Keyframe" are the same name. */
  const keyOf = (all) => (all.length ? [...all.slice(0, -1), one(all[all.length - 1])].join('') : '');

  const open = () => { while (unread.length) read(unread.shift()); return index; };
  function read(page) {
    let subject = '', entry = null;
    for (const raw of page.split('\n')) {
      const line = raw.trim(), head = line.match(/^## (\w+)(?: \| (.+))?$/);
      if (head) { subject = head[1]; if (!subjects.has(subject)) subjects.set(subject, new Set()); if (head[2]) head[2].split(' ').forEach((w) => subjects.get(subject).add(w)); entry = null; continue; }
      if (!line || line.startsWith('//')) continue;
      if (line.startsWith('=> ')) { if (entry) entry.use = line.slice(3).trim(); continue; }
      const [, before, sign, text] = line.match(/^(.+?) (=>?) (.+)$/) || [];
      if (!text) continue;
      const cues = (before.match(/\{([^}]*)\}/) || [])[1];
      entry = { subject, like: sign === '=' ? text.trim() : '', use: sign === '=>' ? text.trim() : '', cues: cues ? cues.split(/\s+/) : null };
      for (const part of before.replace(/\{[^}]*\}/, '').split('|')) {
        const name = part.trim(), all = words(name), key = keyOf(all);
        if (!key) continue;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push({ entry, single: all.length === 1, kinds: name.startsWith('+') });
      }
    }
  }

  // What stands around the name of a thing: "Types of firewalls", "What is an operating system?", "The osmosis process".
  const BEFORE = /^(?:what (?:is|are|does) |how (?:do|does|to) |why |the |an? |mga |ang |ano ang |(?:types?|kinds?|forms?|examples?|parts?|components?|elements?|functions?|roles?|uses?|goals?|purposes?|importance|benefits?|advantages?|disadvantages?|characteristics?|features?|properties|principles?|fundamentals|basics?|concepts?|nature|language|definition|meaning|history|overview|introduction|implementations?|applications?|support|need|reasons?|stages?|phases?|steps?|levels?|structure|process|causes?|effects?|sources?|laws?|theor(?:y|ies)|methods?|uri|halimbawa|bahagi|kahulugan|kahalagahan|elemento|katangian) (?:of|to|in|on|for|ng|sa) |introduction |basic |understanding |common |general |simple |modern |(?:\d+|two|three|four|five|six|seven|eight|nine|ten|twelve) )+/;
  const AFTER = / (?:systems?|process(?:es)?|methods?|techniques?|concepts?|theory|analysis|approach(?:es)?|model|strateg(?:y|ies)|activity|activities|overview|basics|introduction|definition|structures?|operations?|functions?|types?|principles?|attacks?|mechanisms?|procedures?|works?|explained|diagrams?|charts?|tools?|devices?|software|programs?|service|services|protocol|algorithm|algorithms|testing|management|organization|architecture)$/;

  // What is done with a thing, as a thing itself. The ones below only say that something is done with it: "performing backups" is about backups.
  const NOUN_OF = { managing: 'management', administering: 'administration', installing: 'installation', upgrading: 'upgrade', removing: 'removal', configuring: 'configuration', maintaining: 'maintenance', protecting: 'protection', developing: 'development', designing: 'design', analyzing: 'analysis', integrating: 'integration', recovering: 'recovery', detecting: 'detection', preventing: 'prevention', assessing: 'assessment', reducing: 'reduction', mitigating: 'mitigation', avoiding: 'avoidance', transferring: 'transfer', encrypting: 'encryption', distributing: 'distribution', evaluating: 'evaluation', implementing: 'implementation', collecting: 'collection', gathering: 'gathering', validating: 'validation', classifying: 'classification', controlling: 'control', transforming: 'transformation', provisioning: 'provisioning' };
  const ONLY_DONE = /^(?:performing|doing|making|using|conducting|creating|writing|taking|applying|understanding|exploring|introducing|maintaining|keeping|handling|learning|studying|having|getting|choosing|selecting|preparing|running|setting up|working with|dealing with|checking|reviewing)$/;
  /** "Monitoring the system" -> "system monitoring"; "installing and upgrading software" -> "software installation", "software upgrade"; "management of users" -> "user management". */
  function turned(low) {
    const out = [], [, first, second, thing] = low.match(/^(?:[a-z]+ly )?((?:setting up|working with|dealing with|[a-z]+ing))(?: and ([a-z]+ing))? (?:the |your |an? |its |new )?([a-z].*)$/) || [], single = (s) => { const all = s.split(' '); return [...all.slice(0, -1), one(all[all.length - 1])].join(' '); };
    if (thing && !/^(?:of|in|on|for|to|with|from|by|as|and|is|are|the)\b/.test(thing)) for (const verb of [first, second].filter(Boolean)) { out.push(`${verb} ${thing}`, `${single(thing)} ${NOUN_OF[verb] || verb}`); if (ONLY_DONE.test(verb)) out.push(thing); }
    const [, noun, of] = low.match(/^([a-z]+(?:ment|[ts]ion|sis|ance|ing|al|ery|ty|control|design|transfer)) of (?:the |your |an? )?([a-z]+(?: [a-z]+)?)$/) || [];
    if (of) out.push(`${single(of)} ${noun}`);
    return out;
  }

  /** The names under which a term can stand in the collection, the best first. In a heading only short names in brackets count: "(DNS)". */
  function namesOf(term, heading) {
    const inside = [...term.matchAll(/\(([^()]{2,60})\)/g)].map((m) => m[1]).filter((s) => !/^\W*(?:e\.?g|i\.?e|also|see|cont|part)\b/i.test(s) && (heading ? /^\p{Lu}[\p{L}\d]*\p{Lu}s?$/u : /\p{L}{2}/u).test(s)), core = term.replace(/\s*\([^()]*\)\s*/g, ' ').trim();
    const out = [], add = (s) => { const all = words(s), key = keyOf(all); if (key && !out.some((x) => x.key === key)) out.push({ key, all }); };
    const each = [core, ...inside, ...core.split(/\s+(?:or|a\.?k\.?a\.?|vs\.?|also (?:called|known as))\s+|\s*[/:,]\s*|\s+[\u2013\u2014-]\s+/i)].filter((s) => s && s.trim());
    each.forEach(add);
    for (const s of each) {
      let low = words(s).join(' '), before = '';
      low = low.replace(BEFORE, ''); add(low);
      turned(low).forEach(add);
      for (let i = 0; i < 2 && low !== before; i++) { before = low; low = low.replace(AFTER, ''); add(low); }
    }
    if (heading) inHeading(core).forEach(add);
    return out;
  }

  /** The things in a heading of several: "Backup and restore", "Multitasking in mobile systems". A single word in a long list, or after "in", is only touched on there: "Process representation in Linux". */
  function inHeading(text) {
    const bare = (s) => s.trim().replace(/^(?:the|an?) /i, ''), list = text.split(/,\s*(?:and\s+|or\s+)?|\s+(?:and|or|&)\s+/i).map(bare).filter(Boolean), out = [], many = (s) => / /.test(s);
    for (const part of list) {
      const all = part.split(/\s+(?:of|in|for|on)\s+/i).map(bare);
      if (all.length === 1) { if (list.length === 2 || many(part)) out.push(part); } else out.push(...all.filter((s, i) => many(s) || (!i && s.length > 10)));
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* What fits                                                           */
  /* ------------------------------------------------------------------ */

  /** How much a lesson is about each subject: how many of the words of that subject it uses. */
  function leaning(text) {
    const own = new Set(words(text)), out = new Map();
    for (const w of [...own]) own.add(one(w));
    open();
    for (const [subject, all] of subjects) out.set(subject, [...all].filter((w) => own.has(w)).length);
    return out;
  }

  /** A name as the lesson writes it: "swot analysis" -> "SWOT Analysis". */
  const spelled = (name, text) => { const at = text.toLowerCase().indexOf(name), all = text.replace(/\s*\([^()]*\)/g, '').replace(/["\u201c\u201d:;,.?!]+/g, ' ').trim().split(/\s+/), n = name.split(' ').length; if (at >= 0) return text.slice(at, at + name.length); for (let i = 0; i < all.length; i++) for (let j = i + 1; j <= Math.min(all.length, i + n); j++) if (words(all.slice(i, j).join(' ')).join(' ') === name) return all.slice(i, j).join(' '); return name; };
  /** "Temporal Aliasing", as headings write it, is "Temporal aliasing" in a sentence, and "Linux Scheduling" is "Linux scheduling". "Tejeros Convention" and "Windows Server" stay. */
  const HEADING_END = /(?:al|ic|ive|ous|ing|ed|tion|sion|ment|ity|ness|sis|ism|ance|ence|ary|ory|ble)s?$/;
  function inText(heading, known) {
    const all = heading.replace(/\p{Lu}{6,}/gu, (w) => (Isk.isWord(w, known) ? Isk.capital(w.toLowerCase()) : w)).split(' '), named = all.some((w) => Isk.isProper(w));
    const small = (w) => /^\p{Lu}\p{Ll}+$/u.test(w) && !known.isName(w) && !Isk.isProper(w) && (HEADING_END.test(w) || (!named && Isk.isWord(w, known)));
    return (all.every((w) => small(w) || Isk.isProper(w) || !/^\p{Lu}\p{Ll}/u.test(w)) ? all.map((w, i) => (i && small(w) ? w.toLowerCase() : w)) : all).join(' ');
  }

  /* ------------------------------------------------------------------ */
  /* Whole sentences                                                     */
  /* ------------------------------------------------------------------ */

  const LIKE = /^(?:Like|Parang)\s+(?!when\b|kapag\b)/;
  /** "Like the guard at the gate." -> "A firewall is like the guard at the gate." Everything else says already what it is about. */
  function told(text, term, meaning, known) {
    const said = Isk.ended(Isk.capital(text));
    if (!LIKE.test(said)) return said;
    const label = Isk.labelOf(term), name = (label ? label[0] : term).replace(/\s*\([^()]*\)/g, '').trim() || term, a = Isk.takeApart({ term: name, meaning: label ? '' : meaning }, known), like = said[0].toLowerCase() + said.slice(1);
    // "Scalable" and "to encrypt" are no things that are like something.
    if (/^(?:to|with|by|in|on|of|for) /i.test(name) || (!name.includes(' ') && Isk.isQuality(name)) || name.length > 60) return `${Isk.sayName(term, known)}: ${like}`;
    const past = a.old || a.kind === 'past', named = Isk.subjectOf(a, known);
    if (a.tagalog) return Isk.capital(`${named} ay ${like}`);
    // "Hash function" alone does not say whether it wants an article, and "photosynthesis" never has one.
    const bare = Isk.termInside(name, known), small = !a.plural && !/\p{Lu}/u.test(bare), who = small && ((a.kind === 'loose' && named === bare) || (named === `The ${bare}` && Isk.withArticle(bare) === bare)) && !/ (?:and|or) /.test(bare) ? Isk.withArticle(bare) : named, counted = /^(?:\d+|two|three|four|five|six|seven|eight|nine|ten|twelve) .*s$/i.test(name) && !a.person, many = counted || (a.plural && !/^An? /i.test(who));
    return Isk.capital(`${counted ? `the ${name[0].toLowerCase()}${name.slice(1)}` : who} ${past ? (many ? 'were' : 'was') : many ? 'are' : 'is'} ${like}`);
  }

  /* ------------------------------------------------------------------ */
  /* The examples of a lesson                                            */
  /* ------------------------------------------------------------------ */

  const count = (s) => s.split(/\s+/).length;
  const saved = new WeakMap();
  Isk.inRealLife = function (lesson, reviewer = {}) {
    const title = reviewer.title || '', before = saved.get(lesson);
    if (!before || before.title !== title) saved.set(lesson, { title, ...compare(lesson, title) });
    return saved.get(lesson);
  };

  function compare(lesson, title) {
    const book = open(), { known, topics } = lesson, cards = topics.flatMap((t) => t.cards), tagalog = Boolean(known && known.tagalog);
    const about = leaning([title, ...topics.map((t) => t.title), ...cards.flatMap((c) => [c.term, c.meaning]), ...topics.flatMap((t) => t.said || [])].join(' ')), most = Math.max(1, ...about.values());
    const used = new Set(), ours = new Map(), found = new Map(topics.map((t) => [t, []]));

    /** The best entry under one of these names, as { entry, name }, or null. `near`: the words around it. `kinds`: the names are only the kind of thing. `sure`: the subject of the lesson is not enough. `vague`: a word like "motivation", which can also be a heading of anything. */
    function pick(names, near, { kinds, sure, vague, again } = {}) {
      const has = (cue) => near.some((w) => w.startsWith(cue));
      for (const { key, all } of names) {
        const fits = (book.get(key) || []).filter((e) => (e.entry.subject === 'tl') === tagalog && (!kinds || e.kinds)).map((e) => {
          const { subject, cues } = e.entry, weight = about.get(subject) || 0, hits = cues ? cues.filter(has).length : 0, own = subjects.get(subject), here = near.some((w) => own.has(w));
          // One word needs others that go with it, or a lesson that is clearly about this subject. Long words and names of several words speak for themselves.
          // One of them is not enough in a lesson about something else: a "year" does not make a revolution one of the Earth.
          const goes = hits > 1 || (hits > 0 && weight > most * 0.5), good = tagalog || (vague ? goes || (here && !cues) : !e.single || (cues ? goes || (!sure && weight > 5 && weight > most * 0.9) : here || weight > Math.max(2, most * 0.4) || (key.length > 8 && weight > most * 0.2)));
          return { entry: e.entry, good, score: hits * 3 + weight / most + (here ? 0.5 : 0) };
        }).filter((x) => x.good).sort((a, b) => b.score - a.score);
        // Only the best one: the next would be another meaning of the word.
        if (fits.length) return used.has(fits[0].entry) && !again ? null : { entry: fits[0].entry, name: all.join(' ') };
      }
      return null;
    }

    /* Every card first, so that an example stands where its term is explained, and not under an earlier heading. */
    for (const t of topics) {
      const heads = namesOf(t.title, true).map((n) => n.key);
      for (const card of t.cards) {
        const a = Isk.takeApart(card, known), near = words(`${card.meaning} ${t.title} ${title}`), written = typeof card.life === 'string' ? card.life.trim() : null;
        // "send(A, message)" is a line of a program.
        if (/^(?:date|columns|list)$/.test(a.kind) || /\w\(/.test(card.term)) continue;
        ours.set(card, '');
        const names = namesOf(card.term), all = words(card.term.replace(/\s*\([^()]*\)\s*/g, ' ')), main = heads.includes(keyOf(all));
        if (written) found.get(t).push({ card, own: true, main, texts: [told(written, card.term, card.meaning, known)] });
        if (a.person) continue;
        // "Stateful firewall" is a firewall, and the "Treaty of Paris" is a treaty.
        const of = all.indexOf('of'), hit = pick(names, near, { vague: Isk.isHeadingWord(card.term) }) || (all.length > 1 && pick([all.slice(-2), all.slice(-1), all.slice(0, Math.max(0, of))].map((w) => ({ key: keyOf(w), all: w })), near, { kinds: true }));
        if (!hit) continue;
        // Of "Database/list of repositories" it is the database, and of "Purpose of staging" the staging.
        const { like, use } = hit.entry, own = /[/:,\u2013\u2014]/.test(card.term) || BEFORE.test(card.term.toLowerCase()) ? Isk.capital(spelled(hit.name, card.term)) : card.term, texts = [like && told(like, own, card.meaning, known), use].filter(Boolean);
        if (written !== null) { ours.set(card, texts[texts.length - 1]); continue; }
        used.add(hit.entry);
        found.get(t).push({ card, main, works: Boolean(use), texts, halves: [like, use].filter(Boolean) });
      }
    }
    /** What a topic itself is about: { entry, name, first }, or null. `again`: also where its example stands further up. */
    function mainOf(t, again) {
      if (!t.title || t.blocks.some((b) => b.kind === 'dates')) return null;
      const first = ((t.blocks.find((b) => b.kind === 'text' && !b.small) || {}).text || '').slice(0, 400), near = words(`${t.title} ${title} ${first}`);
      // Else what its first sentence explains: "Osmosis is the movement of water ...".
      const opens = first.match(/^(?:the |an? |ang )?([^,.;:]{3,60}?) (?:is|are|refers? to|means?|ay) /i), of = (s, heading) => { const hit = pick(namesOf(s, heading), near, { sure: true, vague: Isk.isHeadingWord(s), again }); return hit && !Isk.isQuality(hit.name) ? { ...hit, name: inText(Isk.capital(spelled(hit.name, s)), known) } : null; };
      /** "Local documentation" is a kind of documentation. */
      const kindOf = (s) => { const all = words(s.replace(/\s*\([^()]*\)/g, ' ')); return all.length > 1 && all.length < 5 ? pick([all.slice(-2), all.slice(-1)].map((w) => ({ key: keyOf(w), all: w })), near, { kinds: true, sure: true, again }) : null; };
      /** "Differential" is short for the "differential backup" of its first sentence, or of the title "Backup". */
      const whole = () => { const all = words(t.title), next = words(first.split(/[.;:]/)[0].replace(/^(?:the |an? )/i, '')); if (all.length > 2 || !all.length) return null; const more = all.every((w, i) => w === next[i]) ? [next.slice(0, all.length + 2), next.slice(0, all.length + 1)].filter((x) => x.length > all.length) : [], last = words(title).slice(-1); if (last.length && !all.includes(last[0])) more.push([...all, last[0]]); return more.length ? pick(more.map((w) => ({ key: keyOf(w), all: w })).filter((x) => (book.get(x.key) || []).some((e) => !e.single)), near, { sure: true, again }) : null; };
      const named = (hit) => hit && { ...hit, name: Isk.capital(hit.name) }, hit = of(t.title, true) || (!again && opens && of(opens[1])) || named(whole()) || kindOf(t.title);
      return hit && { ...hit, first };
    }
    const textsOf = ({ entry: { like, use }, name, first }) => [like && told(like, name, first, known), use].filter(Boolean);
    /* Then what the topic itself is about, where that is none of its terms. */
    for (const t of topics) {
      const hit = found.get(t).some((x) => x.main) ? null : mainOf(t);
      if (!hit) continue;
      used.add(hit.entry);
      found.get(t).push({ card: null, main: true, works: Boolean(hit.entry.use), texts: textsOf(hit), halves: [hit.entry.like, hit.entry.use].filter(Boolean) });
    }

    const shown = new Map(topics.map((t) => [t, few(found.get(t), topics.length, t.cards.length)]));
    for (const list of shown.values()) for (const x of list) if (x.card && !x.own) ours.set(x.card, x.text);
    /* A thing whose example stands further up has the other half of it under its own heading: where it is at work, or what it is like. */
    const read = new Set();
    for (const t of topics) for (const x of found.get(t)) if (x.halves) x.texts.forEach((text, i) => { if (shown.get(t).some((s) => s.text.includes(text))) read.add(x.halves[i]); });
    for (const t of topics) {
      const hit = shown.get(t).length ? null : mainOf(t, true), halves = hit ? [hit.entry.like, hit.entry.use].filter(Boolean) : [], at = halves.map((s) => !read.has(s)).lastIndexOf(true);
      if (at >= 0) { shown.set(t, [{ text: textsOf(hit)[at], card: null, own: false }]); read.add(halves[at]); }
    }
    return { examples: (topic) => shown.get(topic) || [], ours: (card) => ours.get(card) ?? null, count: [...shown.values()].reduce((n, list) => n + list.length, 0) };
  }

  /** A few of them make a paragraph: first what the topic is about, then the terms in their order. The more topics, the shorter. */
  function few(all, topics, terms) {
    const most = Math.max(1, (terms > 8 ? 4 : terms > 3 ? 3 : 2) - (topics > 24 ? 1 : 0)), room = 12 + most * 22, out = all.filter((x) => x.own).map((x) => ({ ...x, text: x.texts[0] }));
    let words = out.reduce((n, x) => n + count(x.text), 0);
    // Where a thing is at work tells more than what it is like.
    for (const x of all.filter((y) => !y.own).sort((a, b) => b.main - a.main || b.works - a.works)) {
      const text = x.texts[x.texts.length - 1], n = count(text);
      if (out.length && (out.length >= most || words + n > room)) continue;
      out.push({ ...x, text }); words += n;
    }
    // Alone in a short lesson, it has room for both.
    if (topics < 13 && out.length === 1 && out[0].texts.length > 1 && words + count(out[0].texts[0]) <= room) out[0].text = out[0].texts.join(' ');
    return out.sort((a, b) => b.main - a.main || all.findIndex((x) => x.card === a.card) - all.findIndex((x) => x.card === b.card)).map(({ card, own, text }) => ({ text, card, own: Boolean(own) }));
  }
})(globalThis.Isk = globalThis.Isk || {});
