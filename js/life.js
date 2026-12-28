/* Real life: what a term of a lesson is like outside of school.
 *
 *   Isk.inRealLife(lesson, reviewer) -> { of(card), ours(card), main(topic), count }
 *       of(card)      { text } or null: the comparison to show for this term
 *       ours(card)    what the collection has for it, '' for nothing; null where none can be shown: dates, tables, lists
 *       main(topic)   { name, text } or null: one for what the topic itself is about; `name` where that is not its heading
 *
 * Iskwirrel works without internet, so the comparisons are a collection of their own, in js/life/. Each line there is
 *
 *   firewall | network firewall = Like the guard at the gate of a subdivision, who ...
 *
 * with all names of a thing before the "=". "+firewall" also fits its kinds ("stateful firewall"). One word can mean many
 * things, so words in braces have to be near it: "virus {computer file}" and "virus {disease cell}". "## bio | cell plant"
 * begins a subject, with words that show that a lesson is about it.
 *
 * Nothing is shown where nothing fits, and a comparison is shown once in a lesson. What the student wrote on a card
 * (card.life) always counts more; an empty one means "none here". js/quiz.js never uses any of this: a quiz keeps to
 * the words of the lesson.
 */
(function (Isk) {
  'use strict';

  const unread = [], index = new Map(), subjects = new Map();
  /** A page of the collection. It is read when the first reviewer is opened, or before that when there is time. */
  Isk.addLife = (text) => { unread.push(text); };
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
    let subject = '';
    for (const raw of page.split('\n')) {
      const line = raw.trim(), head = line.match(/^## (\w+)(?: \| (.+))?$/), at = line.indexOf(' = ');
      if (head) { subject = head[1]; if (!subjects.has(subject)) subjects.set(subject, new Set()); if (head[2]) head[2].split(' ').forEach((w) => subjects.get(subject).add(w)); continue; }
      if (!line || line.startsWith('//') || at < 0) continue;
      const cues = (line.slice(0, at).match(/\{([^}]*)\}/) || [])[1], entry = { subject, text: line.slice(at + 3).trim(), cues: cues ? cues.split(/\s+/) : null };
      for (const part of line.slice(0, at).replace(/\{[^}]*\}/, '').split('|')) {
        const name = part.trim(), all = words(name), key = keyOf(all);
        if (!key) continue;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push({ ...entry, single: all.length === 1, kinds: name.startsWith('+') });
      }
    }
  }

  // What stands around the name of a thing: "Types of firewalls", "What is an operating system?", "The osmosis process".
  const BEFORE = /^(?:what (?:is|are|does) |how (?:do|does|to) |why |the |an? |mga |ang |ano ang |(?:types?|kinds?|forms?|examples?|parts?|components?|elements?|functions?|roles?|uses?|goals?|purposes?|importance|benefits?|advantages?|disadvantages?|characteristics?|features?|properties|principles?|fundamentals|basics?|concepts?|nature|definition|meaning|history|overview|introduction|stages?|phases?|steps?|levels?|structure|process|causes?|effects?|sources?|laws?|theor(?:y|ies)|methods?|uri|halimbawa|bahagi|kahulugan|kahalagahan|elemento|katangian) (?:of|to|in|on|ng|sa) |introduction |basic |understanding |common |general |simple |modern )+/;
  const AFTER = / (?:systems?|process(?:es)?|methods?|techniques?|concepts?|theory|analysis|approach(?:es)?|model|strateg(?:y|ies)|activity|activities|overview|basics|introduction|definition|structures?|operations?|functions?|types?|principles?|attacks?|mechanisms?|procedures?|works?|explained|diagrams?|charts?|tools?|devices?|software|programs?|service|services|protocol|algorithm|algorithms|testing|management|organization|architecture)$/;

  /** The names under which a term can stand in the collection, the best first. */
  function namesOf(term, heading) {
    const inside = [...term.matchAll(/\(([^()]{2,60})\)/g)].map((m) => m[1]).filter((s) => !/^\W*(?:e\.?g|i\.?e|also|see|cont|part)\b/i.test(s) && /\p{L}{2}/u.test(s)), core = term.replace(/\s*\([^()]*\)\s*/g, ' ').trim();
    const out = [], add = (s) => { const all = words(s), key = keyOf(all); if (key && !out.some((x) => x.key === key)) out.push({ key, all }); };
    const each = [core, ...inside, ...core.split(/\s+(?:or|a\.?k\.?a\.?|vs\.?|also (?:called|known as))\s+|\s*[/:,]\s*|\s+[\u2013\u2014-]\s+/i)].filter((s) => s && s.trim());
    each.forEach(add);
    for (const s of each) {
      let low = words(s).join(' '), before = '';
      low = low.replace(BEFORE, ''); add(low);
      for (let i = 0; i < 2 && low !== before; i++) { before = low; low = low.replace(AFTER, ''); add(low); }
      if (heading) low.split(/ and | of | in | for /).forEach(add);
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
  const spelled = (name, text) => { const at = text.toLowerCase().indexOf(name); return at < 0 ? name : text.slice(at, at + name.length); };

  const saved = new WeakMap();
  Isk.inRealLife = function (lesson, reviewer = {}) {
    const title = reviewer.title || '', before = saved.get(lesson);
    if (!before || before.title !== title) saved.set(lesson, { title, ...compare(lesson, title) });
    return saved.get(lesson);
  };

  function compare(lesson, title) {
    const book = open(), cards = lesson.topics.flatMap((t) => t.cards), tagalog = Boolean(lesson.known && lesson.known.tagalog);
    const about = leaning([title, ...lesson.topics.map((t) => t.title), ...cards.flatMap((c) => [c.term, c.meaning]), ...lesson.topics.flatMap((t) => t.said || [])].join(' ')), most = Math.max(1, ...about.values());
    const used = new Set(), found = new Map(), ours = new Map(), heads = new Map();

    /** The best entry under one of these names, or null. `near`: the words around it. `kinds`: the names are only the kind of thing. `sure`: the subject of the lesson is not enough. */
    function pick(names, near, { kinds, sure } = {}) {
      const has = (cue) => near.some((w) => w.startsWith(cue));
      for (const { key } of names) {
        const fits = (book.get(key) || []).filter((e) => (e.subject === 'tl') === tagalog && (!kinds || e.kinds)).map((e) => {
          const weight = about.get(e.subject) || 0, hits = e.cues ? e.cues.filter(has).length : 0, own = subjects.get(e.subject), here = near.some((w) => own.has(w));
          // One word needs others that go with it, or a lesson that is clearly about this subject. Long words and names of several words speak for themselves.
          const good = tagalog || !e.single || (e.cues ? hits > 0 || (!sure && weight > 5 && weight > most * 0.6) : here || weight > 2 || key.length > 8);
          return { e, good, score: hits * 3 + weight / most + (here ? 0.5 : 0) };
        }).filter((x) => x.good).sort((a, b) => b.score - a.score);
        // Only the best one: the next would be another meaning of the word.
        if (fits.length) return used.has(fits[0].e.text) ? null : fits[0].e;
      }
      return null;
    }

    for (const t of lesson.topics) {
      for (const card of t.cards) {
        const a = Isk.takeApart(card, lesson.known), near = words(`${card.meaning} ${t.title} ${title}`), written = typeof card.life === 'string';
        if (/^(?:date|columns|list)$/.test(a.kind)) continue;
        ours.set(card, '');
        if (written && card.life.trim()) found.set(card, { text: card.life.trim() });
        if (a.person) continue;
        const names = namesOf(card.term), all = words(card.term.replace(/\s*\([^()]*\)\s*/g, ' '));
        // "Stateful firewall" is a firewall, and the "Treaty of Paris" is a treaty.
        const of = all.indexOf('of'), hit = pick(names, near) || (all.length > 1 && pick([all.slice(-2), all.slice(-1), all.slice(0, Math.max(0, of))].map((w) => ({ key: keyOf(w) })), near, { kinds: true }));
        if (!hit) continue;
        ours.set(card, hit.text);
        if (!written) { used.add(hit.text); found.set(card, { text: hit.text }); }
      }
    }
    for (const t of lesson.topics) {
      const main = t.blocks.find((b) => b.kind === 'main');
      if (!t.title || (main && main.card) || t.blocks.some((b) => b.kind === 'dates')) continue;
      const near = words(`${t.title} ${title} ${main ? main.text : ''}`), whole = words(t.title).join(' ');
      let hit = null, name = '';
      for (const n of namesOf(t.title, true)) if (!hit && (hit = pick([n], near, { sure: true }))) name = spelled(n.all.join(' '), t.title);
      // Else what its first sentence explains: "Osmosis is the movement of water ...".
      const told = !hit && main && main.text.match(/^(?:the |an? |ang )?([^,.;:]{3,60}?) (?:is|are|refers? to|means?|ay) /i);
      if (told) for (const n of namesOf(told[1])) if (!hit && (hit = pick([n], near, { sure: true }))) name = spelled(n.all.join(' '), told[1]);
      if (hit) { used.add(hit.text); heads.set(t, { name: words(name).join(' ') === whole ? '' : name, text: hit.text }); }
    }
    return { of: (card) => found.get(card) || null, ours: (card) => ours.get(card) ?? null, main: (topic) => heads.get(topic) || null, count: found.size + heads.size };
  }
})(globalThis.Isk = globalThis.Isk || {});
