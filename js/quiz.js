/* Quizzes out of a reviewer: { cards, notes } goes in, questions come out.
 *
 *   Isk.makeQuiz(reviewer, { count, types, level, rnd }) -> questions
 *
 * A question has
 *   type     choice | truefalse | identify | list      how it is answered (graded in js/logic.js)
 *   form     what it asks (FORMS below), deep: 1 to know, 2 to understand, 3 to compare and to judge
 *   ask      the small line above it, prompt: the question, lines: two statements to judge, truths: are they true
 *   answer, options (choice), answers (list), person: the answer is somebody's name
 *   others, also (identify): the other terms, and those among them that have the same meaning and so are right too
 *   why      the right sentence, shown afterwards (one line for each statement that is false); means: what a wrong option really is
 *   cardId   the card that it practices (none for a sentence that names no term), tl: in Filipino, fact: what it is about, so that nothing is asked twice
 *
 * This file knows what there is to ask, and mixes a quiz out of it: terms that are read well before broken ones, the
 * weakest first, each fact once before any comes back, and questions to know, to understand and to judge side by side.
 * How a question is worded, and what its wrong answers are, stands in js/questions.js.
 */
(function (Isk) {
  'use strict';

  Isk.TYPES = { choice: 'Multiple choice', truefalse: 'True or false', identify: 'Identification', list: 'Enumeration' };
  Isk.LEVELS = { easy: 'Easy', average: 'Average', difficult: 'Difficult' };

  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const plain = (s) => Isk.plainWords(s);
  const content = (s) => new Set(plain(s).split(' ').filter((w) => w.length > 3));
  const ones = new Map();
  const oneOf = (term) => { if (!ones.has(term)) { if (ones.size > 5000) ones.clear(); const all = term.split(' '); all.push(Isk.singularOf(all.pop())); ones.set(term, all.join(' ')); } return ones.get(term); };
  /** Is this term in the text, one or many of it? Both as Isk.plainWords() gives them. */
  const holds = Isk.holdsTerm = (text, term) => {
    if (term.length < 2 || text.length + 4 < term.length) return false;
    const all = ` ${text} `, one = oneOf(term);
    return all.includes(` ${term} `) || (one.length > 2 && all.includes(` ${one}`) && (all.includes(` ${one} `) || all.includes(` ${one}s `) || all.includes(` ${one}es `)));
  };

  /* ------------------------------------------------------------------ */
  /* What there is to ask about                                          */
  /* ------------------------------------------------------------------ */

  const LEANS = /^(?:\d|e\.? ?g\b|i\.? ?e\b|(?:must|can|should|will|would|could|has|have|is|are|was|were|does|do|did|be) |there (?:is|are|was|were) (?:no|not|now|also|still|therefore|thus) |(?:the |these |in the )?(?:blue|red|green|yellow|black|white|gr[ae]y|orange|purple|pink|dark|light|shaded|dotted|dashed|solid) (?:dots?|lines?|arrows?|areas?|circles?|box(?:es)?|squares?|parts?|regions?|bars?|curves?)\b|the (?:former|latter|same|other)|it|its|this|these|those|that|they|their|he|she|his|her|him|such|however|therefore|thus|but|and|so|also|then|instead|moreover|furthermore|additionally|besides|in addition|finally|for example|(?:an? |one |some |other )?examples?|as a result|both|another|others?|we|you|i|ito|ngunit|kaya|dahil dito|bukod dito|panghuli|halimbawa)\b/i;
  // "The body needs it to grow": nobody knows what "it" is. After a comma it is something of the same sentence.
  // "Departing in September, he reached Barcelona", "for situations 1 and 4": nobody knows whom and which.
  // "A WAN is slow because its data travels far" is clear, "Most of its energy is lost" is not.
  const POINTS_BACK = /^(?:[^\s,]+ ){1,5}(?:it|them|this|these|those|such)\b|^(?:[^\s,]+ ){0,3}(?:of|in|on|by|with|from|for|to) (?:its|their)\b|^(?:(?:by )?\p{L}+ing|(?:in|on|at|from|until|after|before|since|during|upon|when done|as) )[^,]*, (?:he|she|they|this|these|it (?!(?:is|was) (?:believed|known|said|thought|possible|important|necessary)))\b|\b(?:situation|circumstance|case|step|option|figure|table|example|equation|slide|page|question)s? \(?\d/iu;
  // Words that lead from one sentence to the next, and headings that say nothing by themselves.
  const NO_NAME = /^(?:furthermore|additionally|besides|moreover|however|subsequently|consequently|therefore|meanwhile|latter|former|now|then|also|thus|hence|today|results?|item|others?|notes?|steps?|examples?(?: \d+)?)$/i;
  const NO_PART = /^(?:(?:[Oo]f|[Aa]nd|[Oo]r|[Ww]ith|[Bb]y|[Ff]rom) \p{Ll}.*|.*\b(?:[Tt]h(?:is|ese|ose|eir)|[Ii]ts|his|her|our|your)\b.*|.*\p{Ll}{3}\p{Lu}\p{Ll}{3}\S*\s.*)$/u;

  // A sentence that names no term is only asked when it is clear to somebody who does not see what stands around it:
  // not "The agencies stated ..." (which agencies?), "Each has its own advantages", "The next pages show ...", "your response".
  // "Was wounded during the fighting": during which? "The organization declared war": which one?
  const WHICH_ONE = /\b(?:during|in|at|after|before) the (?:fighting|battle|war|siege|attack|uprising|revolt|revolution|ceremony|meeting|event|incident)$/i;
  const OF_THEN = /^the (?:organi[sz]ation|group|movement|party|company|city|town|novel|book|revolt|war|truce) (?:\p{L}+ly )?(?:\p{L}{2,}ed|was|were|began|became|led|had|fought|won|lost|spread|rose|fell)\b/iu;
  const ELSEWHERE = /\b(?:this|these|those|such(?! as\b)|here|below|above|following|previous|former|latter|respectively|likewise|similarly|instead|again|me|my|you|yours?|we|us|our|let|alice|bob|trudy|page|slide|chapter|section|figure|diagram|article|author|module|(?:lines?|arrows?|boxes) shows?|(?:in|for|of) (?:example|instance|both)|in (?:so )?doing(?: so)?|by doing so|each pair(?! of\b)|the (?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|others?|same(?! (?:day|time|way|place|kind|type|thing|person|year|amount|number|size|level|direction)s?\b)|second|third|last|next|rest|exception|important thing|problem|solution|idea|reason|question|answer|book|picture|photo|image|agencies|agency|method|methods|approach|technique|study|studies|research|report|results?|event|situation|(?:fighting|battle|siege|uprising|mutiny|clash(?:es)?)(?! (?:of|at|in|on|against|between|for|with)\b)))s?\b/iu;
  /** Does the pattern (with "g") stand somewhere in the text where the words before it fit? */
  const standsAfter = (text, pattern, fits) => [...text.matchAll(pattern)].some((m) => fits(text.slice(0, m.index)));
  const ANOTHER = /\banother(?= \p{L})/giu, sureAnother = (before) => !/(?:one |to |or )$/i.test(before); // but "one another"
  const NEW_ONE = / \p{Lu}\p{Ll}+ (?:\p{Ll}+ ){0,3}(?:is|are|was|were|has|have|can|may|must|will|should)\b/gu, goesOn = (before) => /\p{Ll}{3}$/u.test(before) && !/\b(?:that|when|if|because|while|where|whether|how|before|after|although|since|and|but|or|so|as|than|until|once)$/u.test(before);
  const DOT = /\. \p{Ll}/gu, ended = (before) => /[)\]\p{Ll}]{2}$/u.test(before) && !/\b(?:etc|vs|al)$/u.test(before);
  // Two lines that ran together ("the knees first A golfer making", "not sympathetic Villains can be ..."), one without its
  // start or its end ("Deposed Queen Isabella II and ...", "captured Sta."), a condition alone, and what stood in a drawing.
  const TWO = '(?:\\p{Ll}{3}|[)\\]\\d%])[.!?]["\u201d]?\\s+[^\\s\\p{Ll}]', IS_TWO = new RegExp(TWO, 'u'); // two sentences in one
  const BROKEN = new RegExp([
    '\\p{Ll}{2,} (?:An?|The|In|It|If|On|When|As|For|To|By|There|Each|One|Some|No) \\p{Ll}', TWO, '^(?:Solution|Goal|Problem|Answer|Result|Idea)s? ', '^An? (?:second|third|fourth|fifth|further|similar|related)\\b', '\\bboth (?:have|has|are|is|can|use)\\b', '\\bconsists? (?!(?:of|in|solely|mainly|mostly|largely|entirely|primarily|only|both|either|essentially)\\b)', '^\\P{Lu}', '^(?!A )\\p{Lu} ', '^(?:Of|And|Or|But|Whereas|While|Further|Additional|Similar|Related|Subsequent|Later|Other|Impossible|Possible|Easy|Hard|Difficult) ', '^\\p{Lu}\\p{Ll}+ed (?:to|and|by|in|on|at|from|with|the|an?|as) ', '^\\p{Lu}\\p{Ll}+ed \\p{Lu}', ', then,', '^\\S+, \\p{Ll}+ing ', '^(?:Since|Because|When|Whenever|If|Although|After|Before|Once|As|Unless|Until) [^,]+$', '^(?:For|With|In|At|On|By) (?:[^\\s,]+ ){1,4}(?:must|should|can|may|will) ', '^(?:For|With|In|At|On|By|To) [^,]+, (?:have|has|must|can|is|are|use|do) ',
    '^\\S+\u2014', '^[^,.;:]{1,45}\\s?[\u2013\u2014-] ', '\\S- ', '\\b(?:the|an?) (?:of|and|or|in|to|is|are|was|were|by|for|with|from|that|which)\\b', '\\b(?:through|with|of|to|for|at|under|over|between|among|upon|the|and|or|that|which|because|if|when|as|whereas|(?:may|can|will|would|should|could|might) (?:have|be))\\.$', '\\b(?:Sta|Sto|Dr|Mrs?|Ms|Gen|Col|Lt|vs|Fig|Eq|No)\\.$', '\\s\\.$', '\\.{3}|\u2026', ': ?\\(', '\\([a-z]\\)\\.$', '\\S{22,}', '!$', '["\u201c][^"\u201d]*\u201c'].join('|'), 'u');
  const hasVerb = (text) => Isk.hasVerb(text) || Isk.isWholeSentence(text);
  function isClear(text, about) {
    if (ELSEWHERE.test(text) || standsAfter(text, ANOTHER, sureAnother) || BROKEN.test(text) || standsAfter(text, NEW_ONE, goesOn) || standsAfter(text, DOT, ended) || !Isk.isSound(text.replace(/[.\s]+$/, '')) || !hasVerb(text.replace(/\bMay(?= \d|,|\.)/g, 'June'))) return false;
    const { baseOf, fromPast, helpers, prepositions } = Isk.VERBS, [, start, noun, next] = text.match(/^(?:(The|Each|Both|Some|Many|Most|All|Several|Few|None|Neither|Either|Any|One|Another|Others?) )?([\p{L}-]+) ([\p{L}\d-]+)/u) || [];
    const verb = (w = '') => helpers.has(w) || prepositions.has(w) || Boolean(baseOf(w) || fromPast(w)) || /^(?:that|which|who|also|then|usually|often|only|always|never)$/.test(w);
    if (!next || (start && start !== 'The' && verb(noun))) return false; // "Each has ..."
    if (!start && fromPast(noun.toLowerCase()) && !holds(about, noun.toLowerCase())) return false; // "Declined to back ..."
    return start !== 'The' || !verb(next) || /^\p{Lu}/u.test(noun) || holds(about, noun.toLowerCase()); // "The module then ...": which one?
  }

  /** "Wait: ... some kind of waiting interface", "Shared memory: memory that is shared": the meaning gives the term away. 2: it names a half of it. */
  function tellsItself(term, first) {
    const halves = term.split(/\s+(?:and|or|vs\.?|versus|&)\s+/i), said = plain(Isk.hideTerm(first, term));
    if (halves.length > 1 && halves.some((h) => plain(h).length > 3 && !Isk.isQuality(h) && holds(said, plain(h)))) return 2;
    const stem = (w) => w.replace(/(?:[ai]bilit(?:y|ies)|[ai]ble|ations?|ions?|ings?|ments?|ers?|ors?|[ae]nce|ity|ness|ed|es|s|e|y)$/, ''), all = plain(term).split(' ').filter((w) => w.length > 3 && !/^(?:principle|process|method|system|model|technique|theory|approach|concept|phase|stage|step|function)s?$/.test(w)), text = plain(Isk.hideTerm(first, term)).split(' ');
    return all.length > 0 && all.length < 3 && all.every((w) => stem(w).length > 3 && text.some((x) => x.startsWith(stem(w))));
  }

  // "A complex and error-prone task", "an important part of teaching": that fits many things, so nobody can say which one is meant.
  const JUDGES = /^(?:an?|the) (?:(?:(?:very|highly|quite|most|more|and|or|but)|(?:important|essential|crucial|vital|critical|key|main|major|complex|complicated|difficult|hard|easy|simple|common|good|bad|great|big|serious|error-prone|time-consuming|tedious|challenging|useful|helpful|necessary|significant|popular|typical|interesting|tricky|demanding|costly|expensive|powerful|valuable),?) )+(?:task|step|job|process|problem|issue|idea|concept|thing|way|part|topic|matter|question|challenge|skill|choice|option|decision|factor|aspect|area|field|concern|component|element|feature|property|quality|point|goal|activity|role|reason)\b/i;

  /** "Purpose of squash and stretch" and "Squash and stretch principle" are both about "squash and stretch". */
  const coreOf = (name) => { const all = plain(name.replace(/\s*\([^()]*\)/g, '')) || plain(name), bare = all.replace(/^(?:the )?(?:purpose|goal|aim|role|function|use|importance|definition|meaning|principle|concept|idea) of (?:the |an? )?/, ''), short = bare.replace(/ (?:principle|process|technique|method|concept|theory|effect)$/, ''); return short.includes(' ') ? short : bare; };

  /** How badly a card was read: 0 not at all, 1 there are only words to quote, 4 it is broken. Those are asked last. */
  function trouble(card, a, first) {
    if (NO_NAME.test(card.term) || NO_PART.test(card.term) || /\p{Ll},\p{L}|#\s?\d/u.test(card.term) || !Isk.isEven(card.term) || !Isk.isSound(first) || (a.items && a.items.some((s) => !Isk.isSound(s)))) return 4;
    // A list under a date, a row of a time line, a table that ran together, the first of several versions.
    if ((a.kind === 'list' && /^\W*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December) \d|\d{4}\b)/.test(card.term)) || (a.kind === 'date' && /^\W*(?:\d{4}\b|(?:January|February|March|April|May|June|July|August|September|October|November|December) \d)/.test(first)) || /\s\|\s/.test(card.meaning) || (/^\d{4}\s?[-\u2013]\s?\d{4} \p{L}/u.test(card.term) && /^\d{4}\b/.test(first)) || /^\d+\.\d+\b(?!\s?%| (?:million|billion|percent))/.test(first)) return 4;
    if (/^(?:following|after|during|upon|by|in|on|at|with|from|before|since|until|when|while) [^,]+, \p{Lu}[\p{L}.]*$/iu.test(first)) return 4;
    // "A members agreed that", "an urged opening Manila": a sentence that was taken for the name of a thing.
    if (a.kind === 'noun' && a.bare && !a.tagalog && /^an? (?:\p{L}+ly (?:the|an?)|\p{L}+ed (?:the|an?|\p{L}+ing|that)|(?!series|species|means|lens|news|gas|bus)\p{L}+[^\Waius]s \p{L}+ed) /u.test(Isk.withArticle(a.said))) return 4;
    // "The medium used", "More examples": who does not see the slide learns nothing from it.
    if (count(first) < 5 && !a.tagalog && (/^\W*(?:why|how|what|when|where|who|more|others?|another|see|same|similar|various|maybe|perhaps|probably|etc|n\/a|none|varies|unknown|optional|required)\b/i.test(first) || /^(?:the |an? |some |any |its |their )?\p{L}+ (?:used|involved|needed|required|given|available|concerned|affected|described|itself|in question)$/iu.test(first))) return 4;
    if (a.kind === 'loose' && count(first) < 5 && /\p{L}: \p{L}/u.test(first)) return 4; // "Space: Experience"
    // "Official report: 260 KIA and 920 WIA", "Tagalog Nation (until March 1897)": a line of a box beside the text.
    if (/^\W*\d[\d,.]* \p{Lu}{2,}(?:\W+(?:and )?\d[\d,.]* \p{Lu}{2,})*$/u.test(first) || /\((?:until|from|since|after|before|as of) [^()]*\d{4}\)$/i.test(card.term)) return 4;
    // "... popularised this approach": which one, nobody knows here. "Principles" is the name of many things.
    if (a.kind === 'loose' && /^\W*\d[\d.,]*\W*$/.test(first)) return 4; // "Reference No: 11"
    if (/^(?:the )?(?:principles|types|kinds|parts|stages|steps|phases|features|characteristics|examples|goals|levels|categories|rules)$/i.test(card.term) || count(card.term) > 8 || Isk.isHeadingWord(card.term) || Isk.hideTerm(first, card.term).startsWith('_____') || (a.kind !== 'in' && /^(?:[^\s,;.]+ ){0,4}(?:this|these|those) \p{L}/iu.test(first))) return 1;
    if (/^(?:list|columns|date|short|sense|role)$/.test(a.kind) || a.command) return 0;
    return a.kind === 'loose' ? (count(first) > 3 ? 1 : Isk.isRemark(first) ? 1.4 : 0.7) : a.kind === 'whole' && !holds(plain(first), plain(card.term)) ? 1 : count(first) < 3 ? 1 : tellsItself(card.term, first) ? 0.4 : 0;
  }

  // "The requirements can be large": who has not read the lesson says yes to that as well.
  const WEAK = /^(?=(?:\S+ ){0,9}\S+$).*\b(?:is|are|was|were|be) (?:(?:very|quite|also|often|usually|typically|really|so|too) )?(?:large|small|big|long|short|important|useful|helpful|difficult|easy|hard|complex|complicated|simple|expensive|cheap|good|bad|great|different|possible|common|necessary|essential|crucial|vital|interesting|clear|popular)$/;
  const FOLLOWS = /^(?:[.,;:)?!]|$|(?:and|or|but|that|which|who|whose|because|while|when|where|if|so|than|as|to|then|not|also|often|usually|only|always|never|cannot|sometimes|\p{L}+ly)\b)/iu;
  /** Does a whole name stand at the blank? "_____ code can get ..." asks for a part of one. */
  const standsAlone = Isk.standsAlone = (text) => {
    const [before, after] = text.split('_____'), rest = after.trim(), [w = '', next = ''] = rest.toLowerCase().split(/\s+/).map((x) => x.replace(/[^\p{L}'\u2019-]+$/u, '')), { all, nounish, baseOf, helpers, prepositions, determiners } = Isk.VERBS, base = baseOf(w) || (all.has(w) ? w : '');
    if (/[\p{L}\d-]$/u.test(before) || /^[-\u2013\p{L}\d]/u.test(after)) return false;
    if (/["\u201c](?:\S+ ){1,3}$/.test(before) || /^(?: \S+){1,3}["\u201d]/.test(after)) return false; // a part of a name in quotes: "Conde _____"
    return FOLLOWS.test(rest) || /^[("\u201c\u2013\u2014]/.test(rest) || helpers.has(w) || prepositions.has(w) || (Boolean(base) && (!nounish.has(base) || determiners.has(next) || prepositions.has(next))) || (Boolean(Isk.VERBS.fromPast(w)) && !(/ed$/.test(w) && next && !determiners.has(next) && !prepositions.has(next)));
  };

  const REASON = [/^(.{12,}?),? because (?!of\b)(.{8,})$/, /^Because (?!of\b)([^,]{8,}(?:, [^,]{1,40})?), (.{12,})$/];
  /** "Plants need sunlight because they make food with it" -> [what is so, why it is so]. */
  function reasonIn(text) {
    const t = text.replace(/[.\s]+$/, ''), late = t.match(REASON[0]), early = !late && t.match(REASON[1]), found = late ? [late[1], late[2]] : early ? [early[2], early[1]] : null;
    return found && found.every((s) => Isk.isSound(s) && count(s) > 2 && count(s) < 24) && !LEANS.test(found[0]) && !/\bbecause\b/i.test(found.join(' ')) ? found : null;
  }

  /** The cards with everything that is known about them, so that big reviewers stay fast. */
  function survey(reviewer) {
    const lesson = Isk.lesson(reviewer), { known } = lesson;
    const entry = (card0, at) => {
      const card = { ...card0, term: Isk.quietTerm(card0.term, known), meaning: Isk.saidOf(card0.meaning, card0.term) }, a = Isk.takeApart(card, known), first = Isk.firstSentence(card.meaning)[0].replace(/(\betc)?[.\s]+$/, (end, etc) => (etc ? end.slice(0, 4) : '')), label = a.tagalog || a.kind === 'list' ? null : Isk.labelOf(card.term), name = label ? label[0] : card.term;
      const group = a.kind === 'list' ? (a.points ? 'points' : 'list') : a.kind === 'columns' ? 'columns' : a.kind === 'date' ? 'date' : a.person ? 'person' : a.kind === 'short' || /^[A-Z][A-Z\d/&-]{1,7}$/.test(name) ? 'short' : 'thing';
      // "Place (typical decisions)" with a list below it is no thing by itself: it only stands over that list.
      const side = group === 'points' && !a.tagalog && Boolean(Isk.labelOf(card.term) || Isk.isSided(card.term));
      const deed = /^\p{L}+ing (?:an?|the|up|down|out|off|on|in|of|to|with) /iu.test(name); // "Setting up a firewall"
      const act = /(?:ing|[ts]ion|ment|[ae]nce|ity|ness|ism|sis)$/i.test(Isk.headWord(name)); // "mailbox sharing", and no "sender"
      const [start] = name.toLowerCase().split(' '), order = Isk.VERBS.all.has(start) && !Isk.VERBS.nounish.has(start) && !Isk.isQuality(start) && !Isk.isThing(start); // "Destroy", "Send message": no name of a thing
      const tells = tellsItself(name, first), vague = JUDGES.test(first) || (a.kind === 'be' && Isk.onlyHow(a.said)) || (a.person && WHICH_ONE.test(first)), how = !name.includes(' ') && Isk.isQuality(name) && !Isk.isThing(name); // "Unstructured": how something is
      return { card, id: card0.id || `n${at}`, a, group, first, label, name, side, deed, order, tells, vague, how, proper: /^\p{Lu}(?!\p{Lu}*$)/u.test(Isk.termInside(name, known)), core: coreOf(name), act, trouble: trouble(card, a, first), line: plain(first).split(' '), words: content(first), size: count(first), nameSize: count(name), term: plain(name), meaning: plain(card.meaning), topic: plain(card.topic || ''), sentence: Isk.sentenceOf(card, known, a) };
    };
    const mine = Isk.usableCards(reviewer.cards).map(entry);
    const byTerm = new Map(mine.map((e) => [e.term, e])), lists = mine.filter((e) => e.group === 'list');
    for (const e of lists) for (const item of e.a.items) { const one = byTerm.get(plain(item)); if (one && !one.parent) one.parent = e; }
    // Sentences of the lesson that name a term: the best source of blanks and of statements. What a list says is asked as a list.
    const listed = new Set(mine.filter((e) => e.group === 'list' && e.sentence).map((e) => plain(e.sentence)));
    const sentences = Isk.sentencesOf(lesson).filter(({ text }) => count(text) > 6 && count(text) < 36 && Isk.isSound(text.replace(/[.\s]+$/, '')) && Isk.isClaim(text) && !IS_TWO.test(text) && !LEANS.test(text) && !OF_THEN.test(text) && !POINTS_BACK.test(text) && !/\bsuch (?!as\b)\p{L}/iu.test(text) && !/[\u2026?=<>|]|_{2}|, (?:while|samantalang) |^.{1,30}: | (?:above|below)[.,]|\bsee\b/.test(text)).map((s) => ({ ...s, plain: plain(s.text) })).filter((s) => !listed.has(s.plain) && !WEAK.test(s.plain));
    const every = [...new Set([...mine.map((b) => b.term), ...lists.flatMap((l) => l.a.items.map(plain))])];
    for (const e of mine) if (!/^(?:list|points|columns)$/.test(e.group) && e.term.length > 2 && e.trouble < 4) {
      // "Cell" is not what is missing in "the cell membrane controls ...", and one blank is enough.
      const longer = every.filter((t) => t !== e.term && holds(t, e.term));
      const verb = !e.term.includes(' ') && (Isk.VERBS.all.has(e.term) || Isk.VERBS.baseOf(e.term) || Isk.VERBS.fromPast(e.term)); // "the response it wants", "if the parent terminated"
      // Of a word that is everywhere ("cell") only what is said about it.
      const at = sentences.filter((s) => holds(s.plain, e.term)), about = new RegExp(`^(?:the |an? )?${e.term}s? `);
      // A sentence that says what the card says is the same fact in other words, and is not asked besides it.
      const same = (s) => { const all = new Set(s.plain.split(' ')); return e.words.size > 2 && [...e.words].filter((w) => all.has(w)).length / e.words.size > 0.7; };
      e.facts = at.filter((s) => (at.length < 5 || about.test(s.plain)) && !(verb && !new RegExp(`^(?:the )?${e.term} `).test(s.plain)) && s.text !== e.sentence && !(e.sentence && s.plain.includes(plain(e.sentence))) && !longer.some((t) => holds(s.plain, t)))
        .map((s) => ({ ...s, fact: same(s) ? `d:${e.id}` : s.plain, hidden: Isk.hideTerm(s.text, e.name).replace(/_____\.(?=,| \p{Ll})/u, '_____') })).filter((s) => s.hidden.split('_____').length === 2 && standsAlone(s.hidden));
      e.reasons = at.map((s) => ({ ...s, fact: s.plain, parts: reasonIn(s.text) })).filter((s) => s.parts);
    }
    // What the lesson explains without one of its terms: "When a user leaves, the account must be disabled." One entry for each part of the lesson.
    const asked = new Set(mine.flatMap((e) => [plain(e.sentence || ''), ...(e.facts || []).map((s) => s.plain)])), names = mine.map((e) => e.term).join(' | ');
    const told = mine.length < 3 ? [] : lesson.topics.map(({ key, title }) => {
      const name = title || reviewer.title || '', about = [name, reviewer.title || ''].map(plain).join(' | ');
      const facts = sentences.filter((s) => s.topic === key && !asked.has(s.plain) && count(s.text) < 30 && !Isk.isTagalog(s.text) && isClear(s.text, `${about} | ${names}`)).map((s) => ({ ...s, fact: s.plain }));
      return { card: { term: name, meaning: '', topic: name }, a: { kind: 'told', tagalog: false }, group: 'told', name, term: plain(name), core: plain(name), topic: plain(name), trouble: 0.5, facts };
    }).filter((e) => e.facts.length);
    // The words and the numbers of the lesson, for false statements that say nothing it does not say somewhere.
    const text = [reviewer.title || '', reviewer.notes || '', ...mine.flatMap(({ card }) => [card.topic || '', card.term, card.meaning])].join('\n'), find = (pattern) => [...new Set(text.match(pattern) || [])];
    return {
      mine, lists, told, known, title: plain(reviewer.title || ''), text, words: new Set(plain(text).split(/\s+/)), years: find(/\b(?:1[4-9]\d\d|20[0-4]\d)\b/g), shares: find(/\b\d{1,2}(?:\.\d+)?(?= ?%)/g),
      reasons: sentences.map((s) => ({ ...s, parts: reasonIn(s.text) })).filter((s) => s.parts),
      true: new Set([...sentences.map((s) => s.plain), ...mine.filter((e) => e.sentence).map((e) => plain(e.sentence))]),
    };
  }

  // Choosing a quiz, making it and explaining it all look at the same lesson.
  let last = { key: '' };
  function look(reviewer) {
    const key = JSON.stringify([reviewer.title, reviewer.cards, reviewer.notes]);
    if (key !== last.key) last = { key, found: survey(reviewer) };
    return last.found;
  }

  /** What the lesson says about this term, or '' if it is not one of its terms. */
  Isk.sayOf = function (reviewer, term) {
    const all = look(reviewer).mine.filter((x) => x.term === plain(term)), e = all.find((x) => !x.label) || all[0];
    return e && !/^(?:list|points|columns)$/.test(e.group) ? e.sentence || `${e.card.term}: ${e.card.meaning}` : '';
  };

  /* ------------------------------------------------------------------ */
  /* The quiz                                                            */
  /* ------------------------------------------------------------------ */

  // Each form: how it is answered, how deep it goes, and how often it is used when a quiz is easy, average and difficult.
  const FORMS = {
    term: ['choice', 1, 3, 2, 1.2], meaning: ['choice', 1, 2.4, 2, 1.4], member: ['choice', 1, 1.6, 1.2, 0.6],
    blank: ['choice', 2, 1, 2, 2], remark: ['choice', 2, 1.6, 2, 1.6], group: ['choice', 2, 0.8, 1.2, 1], pairs: ['choice', 2, 1.2, 1.2, 0.8], except: ['choice', 2, 0.6, 1.6, 1.6], compare: ['choice', 2, 1.4, 2, 2],
    order: ['choice', 3, 0.8, 1.8, 2.2], differ: ['choice', 3, 0.4, 1.6, 2.2], reason: ['choice', 3, 0.6, 2, 2.4], correct: ['choice', 3, 0, 1.4, 2], untrue: ['choice', 3, 0, 1.4, 2], mismatch: ['choice', 3, 0, 0.8, 1.4], judge: ['choice', 3, 0, 0.6, 2],
    claim: ['truefalse', 1, 2, 1.6, 1.2], fact: ['truefalse', 2, 1, 1.8, 2],
    name: ['identify', 1, 2.4, 2, 1.6], fill: ['identify', 2, 1, 1.8, 2], missing: ['identify', 2, 0.8, 1, 1],
    all: ['list', 1, 1, 1, 1],
  };
  // Of ten questions: this many of each type, and this many to know, to understand and to judge.
  const SHARE = { choice: 5, identify: 2.2, truefalse: 1.8, list: 1 };
  const DEEP = [[6, 3, 1], [4, 4, 2.5], [2, 4, 4.5]];

  Isk.makeQuiz = function (from, { count: most = 10, types = Object.keys(Isk.TYPES), level = 'average', rnd = Math.random } = {}) {
    const reviewer = Array.isArray(from) ? { cards: from, notes: '' } : from, at = Math.max(0, Object.keys(Isk.LEVELS).indexOf(level)), found = look(reviewer);
    const told = new Map(), asked = new Set(), tally = {}, used = new Map(), out = [], MANY = /^(?:correct|untrue|judge|pairs|mismatch)$/; // these are always asked in the same words
    const inVain = {}, SLOW = /^(?:correct|untrue|judge)$/; // looks at many cards: where nothing was found six times, there is nothing
    // What was asked already. It may come back once, in another form, when a short lesson has nothing else left.
    const seen = { has: (fact) => (told.get(fact) || 0) > (seen.strict ? 0 : 1), strict: true, shown: new Set() }; // shown: statements that stood in a question already
    const build = Isk.questionForms(found, { at, rnd, seen });
    let truths = 0;

    /** One more question about this card: of the type, the depth and the form that this quiz has least of. */
    function next(e, kinds) {
      const done = used.get(e) || used.set(e, new Set()).get(e), had = (key) => tally[key] || 0;
      const order = Object.entries(FORMS).filter(([form, [type, , ...often]]) => often[at] && kinds.includes(type) && !done.has(form))
        .filter(([form]) => e.group !== 'told' || /^(?:fact|correct|untrue|judge)$/.test(form))
        .map(([form, [type, deep, ...often]]) => [form, type, deep, had(type) / SHARE[type] + had(deep) / DEEP[at][deep - 1] * 0.7 + (had(form) + rnd()) / often[at] * 0.8]).sort((a, b) => a[3] - b[3]);
      for (const [form, type, deep] of order) {
        if (inVain[form] > 5) continue;
        const q = build[form](e, truths > 0 ? false : truths < 0 ? true : rnd() < 0.5);
        if (q || !seen.strict) done.add(form);
        if (SLOW.test(form) && e.group !== 'told') inVain[form] = q ? 0 : (inVain[form] || 0) + 1;
        // What an earlier question showed, right or wrong, would be answered by it.
        if (!q || seen.has(q.fact) || (seen.strict && seen.shown.has(q.fact)) || !Isk.isSound(q.prompt.replace(/:$/, '')) || asked.has(MANY.test(form) ? `${q.prompt}${(q.lines || q.options).join()}` : q.prompt)) continue;
        asked.add(`${q.prompt}${(q.lines || q.options || []).join()}`).add(q.prompt);
        told.set(q.fact, (told.get(q.fact) || 0) + 1);
        for (const fact of q.shows || []) seen.shown.add(fact);
        if (type === 'truefalse') truths += q.answer ? 1 : -1;
        for (const key of [type, deep, form]) tally[key] = had(key) + 1;
        return { ...q, form, deep };
      }
      return null;
    }

    /** How often a card can be asked before it gets tiresome: the more the lesson says about it, the more often. */
    const few = found.mine.length < 8, room = ({ a, group, facts = [] }) => (group === 'told' ? Math.min(few ? 8 : 4, facts.length) : 3 + Math.min(3, facts.length) + (group === 'columns' ? a.columns.length : a.items ? Math.min(3, Math.floor(a.items.length / 2)) : 0));

    /** The weakest terms come first, and what is read well before what is not. A card that was asked waits for the others, and what letters stand for is not the main thing. */
    function fill(kinds) {
      const letters = (e) => e.a.kind === 'short', line = Isk.shuffle([...found.mine, ...found.told], rnd).map((e) => ({ e, turn: e.group === 'told' ? rnd() * 2 : (e.card.streak || 0) + e.trouble * 1.5 + rnd() * 0.6 + (letters(e) ? 1.5 : 0), again: false, left: room(e) }));
      let rounds = 0; // chance decides which words of a card are tried, so what gave nothing gets a second chance at the end
      for (seen.strict = true; out.length < most;) {
        const now = line.reduce((a, b) => (b.turn < a.turn ? b : a), { turn: Infinity });
        if (now.turn === Infinity) {
          if ((rounds += 1) > 2 || !out.length || line.length > 200) break;
          used.clear();
          for (const x of line) if (x.left > 0) Object.assign(x, { turn: rnd(), again: true });
          for (const form of Object.keys(inVain)) inVain[form] = 0;
          if (line.every((x) => x.turn === Infinity)) break;
          continue;
        }
        seen.strict = !now.again;
        const q = next(now.e, kinds);
        if (q) { out.push(q); now.turn = (now.left -= 1) ? now.turn + (letters(now.e) ? 2.7 : 1.8) : Infinity; } else if (now.again) now.turn = Infinity; else { now.again = true; now.turn += few ? 3 : 1.2; }
      }
    }
    fill(types);
    // Only enumeration was chosen, and there is no list: better another question than none.
    if (!out.length) fill(Object.keys(Isk.TYPES));
    // What only has to be known comes rather at the start, what has to be judged rather at the end. Two questions about the same term do not stand side by side, and rather not two of the same form.
    const line = out.map((q) => [q.deep + rnd() * 2.5, q]).sort((a, b) => a[0] - b[0]).map(([, q]) => q), quiz = [];
    const about = (q) => [q.cardId, q.fact, ...(q.shows || [])].filter(Boolean);
    while (line.length) { const near = new Set(quiz.slice(-2).flatMap(about)), last = quiz.length ? quiz[quiz.length - 1].form : '', free = line.filter((q) => !about(q).some((x) => near.has(x))), q = free.find((x) => x.form !== last) || free[0] || line[0]; quiz.push(...line.splice(line.indexOf(q), 1)); }
    return quiz;
  };

  /** How many questions a reviewer can give, for the length picker. */
  Isk.quizCapacity = function (from, types, level = 'average', most = 20) {
    let seed = 7;
    return Isk.makeQuiz(from, { count: most, types, level, rnd: () => (seed = (seed * 16807) % 2147483647) / 2147483647 }).length;
  };
})(globalThis.Isk = globalThis.Isk || {});
