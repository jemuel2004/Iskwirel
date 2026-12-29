/* Makes a reviewer out of the headings, bullets, paragraphs and tables of a file.
 *
 *   Isk.makeReviewer({ title, blocks }, fileName) -> { title, cards: [{ term, meaning, topic }], notes, about }
 *   Isk.matchSubject(about, subjects) -> the id of the subject it belongs to, or null
 *
 * It looks for what teachers write in the same few ways: "Term - meaning",
 * "X is a ...", bold words, lists under a heading, tables, people and what they
 * did. Objectives, activities, quizzes and references are left out. The notes keep
 * what the lesson says in its own words: "# Topic", paragraphs, and "- " for what is
 * no sentence. js/lesson.js puts both together. No page and no network here.
 */
(function (Isk) {
  'use strict';

  const tidy = (s) => s.replace(/[\s\u00a0\u200b]+/g, ' ').trim();
  const count = (s) => s.split(/\s+/).filter(Boolean).length;
  const DASH = '\\-\u2013\u2014';
  const capital = (s) => (/^[\p{Ll}]+(?=[\s,.;:)-]|$)/u.test(s) && !/^(?:sudo|\p{Ll}[\p{Ll}\d-]*\s+(?:[-\u2013]{1,2}\p{L}|\/\w))/u.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

  /* ------------------------------------------------------------------ */
  /* Words that tell what a line is for                                  */
  /* ------------------------------------------------------------------ */

  // Whole headings that hold nothing to memorize ...
  const SKIP_WHOLE = new RegExp(`^(?:the |our |mga |ang )?(?:${[
    'assessment', 'answers?(?: key)?', 'key to correction', 'references?(?: list)?', 'bibliography', 'works cited', 'sources?', 'credits', '(?:table of )?contents', '(?:course |lesson |lecture |topic |chapter )?outline', 'agenda', 'topics?(?: covered| for today)?', '(?:topic|lesson|course) overview',
    'thank ?you(?: very much| for listening| so much)?', 'thanks', '(?:any )?questions?', 'q ?& ?a', '(?:short |pop |long )?quiz(?: time)?', 'test yourself', 'check your understanding', 'seat ?work', 'assignments?', 'home ?work', 'exercises?', 'discussion', 'reflection', 'practice', 'end', 'the end', 'introductory message', 'acknowledge?ments?', 'readings?', '(?:further|suggested|recommended) readings?', 'instructions?', '(?:contents )?(?:in|of) this (?:presentation|lecture|session|talk|class|meeting|slide ?deck)', '(?:preparations? )?(?:for )?(?:the )?next (?:lecture|class|week|session|meeting|time)', '(?:coffee |short |lunch )?break(?: time)?', 'discussion (?:and|&) break', 'goals? (?:of|for) (?:this|the) (?:week|lecture|class|session|course|lesson|module)', 'administrivia', 'today.?s (?:agenda|plan|lecture|class|topics?|lesson)', 'plan for today', 'directions?', 'rubrics?', 'grading(?: system)?', 'syllabus', 'announcements?', 'prayer', 'energizer', 'ice ?breaker', 'activit(?:y|ies)', 'credits page', 'legend', 'schedule', 'see also', 'external links?', 'footnotes?', 'citations?', 'gallery', 'related (?:topics|articles|links|pages)', '(?:image|photo|picture) (?:credits?|sources?)', 'revision history', '.*office hours', '.* staff', '.*\\bgrading (?:policy|system|criteria|scheme)', '(?:lecture|class|course|weekly) (?:schedule|plan)', '(?:other |course |class )?logistics', 'tests?', '(?:midterm|final|major) exams?',
    'layunin(?: sa pagkatuto| ng aralin)?', '(?:oryentasyon|gabay) sa .*', 'rubrik.*', 'sanggunian', 'gawain', 'pagsasanay', 'pagsusulit', 'takdang[- ]aralin', 'tanong', 'kasagutan', 'nilalaman', 'salamat', 'maraming salamat(?: po)?', 'panuto', 'pagtataya', 'pagninilay', 'panalangin', 'wakas'].join('|')})$`, 'i');
  // ... or that start like this.
  const SKIP_START = new RegExp(`^(?:${[
    '(?:[\\w-]+ ){0,3}(?:learning |course |lesson |module |intended )(?:objectives?|outcomes?|competenc(?:y|ies)|targets?|goals?)\\b', 'objectives?(?::| of (?:the|this) |$)', 'what (?:you.ll|you will|we.ll|will you|i need to) (?:learn|know|do)', '(?:after|by the end of|at the end of) (?:this|the|today.?s) (?:week|lecture|class|session|lesson|module|chapter|unit|course|topic),? (?:you|students?|learners?)\\b', 'what i (?:know|can do)', 'what.?s (?:in|new|more)$', 'activity\\b\\s*(?:\\d|#|:|no)', '(?:quiz|exercise|assignment|worksheet|drill|seat ?work|problem set)\\s*(?:\\d|#|:|no)', '(?:pre|post)-? ?(?:test|assessment)', 'home ?works?\\b', '(?:practice|review|guide|discussion|essay|sample|study) (?:questions?|problems?|exercises?|test)', 'additional activit', '(?:class|individual|pair|home|enrichment|learning|group) (?:work|activit|task|discussion)', 'let.?s (?:try|practi[cs]e|play|do|check|review)', 'for inquiries', 'development team', 'about (?:the|this) (?:author|module|course|instructor)', 'printed in the', '(?:first|second|third|revised) edition', 'copyright', 'course (?:requirements|syllabus|description|polic|logistics|schedule|info|grading|staff|materials|guide)', 'grading (?:polic|system|criteria)', 'class (?:rules|polic|schedule)', 'house rules', 'how to use', 'a note on the use of', 'list of (?:figures|tables)',
    '(?:alamin|subukin|balikan|tuklasin|pagyamanin|isagawa|tayahin)$', 'karagdagang gawain', 'susi sa pagwawasto', 'talaan ng nilalaman', 'paunang (?:salita|pagtataya)', 'panimulang (?:mensahe|pagtataya)', 'gabay sa', 'bumubuo sa', 'para sa (?:tagapag|mag-aaral)', 'mga (?:layunin|gawain|sanggunian|tanong)'].join('|')})`, 'i');
  // The parts of a DepEd module. The lesson itself is in "What is It" and "What I Have Learned".
  const MODULE = /^(?:what i need to know|what i know|what.?s in|what.?s new|what is it|what.?s more|what i have learned|what i can do|assessment|additional activities|answer key|alamin|subukin|balikan|tuklasin|suriin|pagyamanin|isaisip|isagawa|tayahin|karagdagang gawain|susi sa pagwawasto)$/i;
  const LESSON_PART = /^(?:what is it|what i have learned|suriin|isaisip)$/i, TAUGHT = /^(?:what is it|suriin)$/i, TESTED = /^(?:assessment|additional activities|answer key|tayahin|karagdagang gawain|susi sa pagwawasto)$/i;

  // Words that never name a thing to remember.
  const NOT_TERM = /^(?:notes?|asides?|n\.?b|tips?|reminders?|remember|recall|e\.?g|i\.?e|ex|sources?|references?|page|date|name|section|teacher|instructor|professor|prof|reporters?|members|group|leader|(?:prepared|presented|submitted|reported|adapted|written|edited|compiled) (?:by|to|from)|subject|course(?: code| title)?|topic|title|lessons?|chapter|unit|module|slide|figure|fig|table|image|photos?|pictures?|video|link|url|https?|e-?mail|website|time|duration|materials?|directions?|instructions?|procedures?|questions?|answers?|[qa]|ans|objectives?|true|false|yes|no|panuto|paalala|tandaan|pinagkunan|inihanda ni|guro|pangalan|petsa|tanong|sagot|introduction|background|overview|summary|conclusion|recap|results?|introduksiyon|panimula|pangwakas|buod|konklusyon|\d+ ?(?:pts?|points?|puntos|%)|activity|others?|etc|writers?|editors?|reviewers?|illustrators?|home ?works?|programming assignments?|(?:this|our|the|project-based) course|midterms?|final(?: exam)?s?|prelims?|office hours|.* office hours|attendance|slides|week \d.*|layout artist|management team|e-?mail address|(?:office|mailing|home|web|school) address|telephone|telefax|fax|tel|mobile|captions?|(?:contact|telephone|mobile|phone|tel) ?(?:no|numbers?|information|details)?|elective|(?:pre|co)-?requisites?|time (?:allotment|frame)|grade(?: level)?|semester|quarter|(?:school|academic) year|learning area|delivery mode|mode of delivery|publisher|isbn|deadlines?|due(?: date)?)$/i;
  const NUMBERED = /^(?:task|lecture|figure|fig\.?|table|slide|page|activity|exercise|question|item|chapter|lesson|module|unit|week|part|quarter|semester|grading|session|day|markahan|aralin|modyul|kabanata|gawain|pahina)\s*(?:no\.?\s*)?(?:\d+(?:[.-]\d+)*|[ivx]+)$/i;
  const LABEL = /^(?:definitions?|meaning|description|functions?|purposes?|uses?|roles?|locations?|structure|composition|characteristics?|features?|properties|examples?|types?|kinds?|causes?|effects?|(?:signs? and )?symptoms?|signs?|treatments?|management|diagnosis|prevention|advantages?|disadvantages?|benefits?|limitations?|formulas?|units?|symbols?|importance|significance|parts?|steps?|goals?|aims?|results?|origin|history|problems?|(?:possible )?solutions?|issues?|operations?|ideas?|remarks?|methods?|dis ?adv|adv|suliranin|solusyon|kahulugan|katangian|gamit|tungkulin|sanhi|bunga|epekto|(?:mga )?(?:uri|halimbawa|bahagi)|kahalagahan|simbolo)$/i;
  const MEANS_ITSELF = /^(?:definitions?|meaning|description|kahulugan)$/i;
  // Sides of a thing that can also be terms of their own, such as the "Strengths" of a SWOT analysis: only where they come back in the file they belong to something.
  const SIDES_TOO = /^(?:strengths?|weakness(?:es)?|pros|cons|drawbacks?|challenges|complications?|risk factors|side effects|applications|components|requirements|duties|responsibilities)$/i;
  const isSide = (t) => { const s = t.replace(/^(?:(?:the|its) )?(?:(?:main|key|common|possible|basic|major|typical|general) )?(?=\S)/i, ''); return LABEL.test(s) || SIDES_TOO.test(s); };
  const EXAMPLES = /^(?:examples?|ex|e\.?g|(?:mga )?halimbawa)$/i;
  const PRONOUN = /^(?:there|it|its|this|that|these|those|he|she|they|we|you|your|our|their|his|her|i(?![/-])|my|here|below|above|what|which|who|whom|when|where|why|how|such|some|many|most|much|all|both|each|every|one|none|another|other|others|if|because|although|while|since|and|but|or|so|then|thus|also|however|therefore|in|on|at|by|for|from|with|to|as|after|before|during|between|among|throughout|within|beneath|let|see|not|no|ito|ito'y|siya|sila|iyon|iyan|dito|doon|kung|dahil|kapag|sapagkat|ngunit|at|sa|bilang|ayon|mula|kaya|gayundin|samantala\w*|habang|subalit|datapwat|gayunman|upang|nang|noong|ilan|iba|isa|lahat|bawat|una|ikalawa|huli|ako|ikaw|tayo|kami)\b(?!-\p{L})/iu;
  const VERBISH = /\b(?:is|are|was|were|be|been|has|have|had|can|could|will|would|should|must|might|do|does|did|cannot|don't|ay)\b|(?:^|[^\w\s]|(?:^|\D)\s)may\b(?!\s\d)/i; // "may", but not "5 May" or "May 5"
  const ORDER = /^(?:describe|explain|identify|define|discuss|analy[sz]e|compare|enumerate|list|state|give|differentiate|determine|demonstrate|appreciate|recognize|understand|know|apply|evaluate|create|write|read|draw|answer|choose|fill|match|complete|solve|show|use|make|name|label|observe|watch|click|visit|submit|bring|think|imagine|consider|remember|nauunawaan|naipaliliwanag|natutukoy|nakikilala|naiisa-isa|nasusuri|natatalakay|makapag\w*|basahin|isulat|sagutin|piliin|gumawa|ilarawan)\b/i;

  // "invoked very often", "used for", "divided into": the start of a sentence, not a name.
  const HALF = /^\p{L}+(?:ed|es|ing)\s+(?:very|by|in|into|to|for|with|from|as|on|at|when|the|an?|under|over|between|through|among)\b|\b(?:that|which|there|whose|because|while|when)\b/iu;
  // Lines of a program are no terms either: "flag[i]", "var choosing", "until false", "turn = 0".
  // "Very useful", "Furthermore", "Six classes available", "Triple-DES considered more secure": something that is said, with its verb left out.
  const SAID = new RegExp([
    '^(?:strongly|highly|widely|commonly|often|generally) (?:recommended|suggested|advised|used|known|accepted)\\b', '^(?:very|quite|too|(?:more|less)\\b(?! developed)|much|fewer|furthermore|moreover|besides|practically|basically|typically|usually|generally(?! accepted)|normally|similarly|likewise|meanwhile|otherwise|whenever|whereas|unless|until|unlike|given(?! name)|suppose|assume|instead|perhaps|maybe|please|wow|ok|okay|hence|despite|due to|finally|initially|originally|eventually|currently|nowadays|sometimes|later|earlier)\\b',
    '\\s(?:also|still|not|always|often|usually|already|again|thus|hence|therefore|however|considered|called|adopted|introduced|supposed|more|less|very|too|harder|easier|better)(?:\\s|$)', '(?:^|\\s)(?!value[- ])\\S+\\sadded\\s',
    '\\s(?:available|accurate|possible|important|difficult|useful|growing|weaker|stronger|worse|faster|slower|cheaper|larger|smaller|required|needed|allowed|necessary)$',
    '\\s(?:these|this|those|its|their|his|her|such)\\s', ',\\s(?:to|and|or|which|that|who|so|but|as|with|for|in|if|then|when|prevent)\\b', ',.*,', ',\\s?\\S{1,2}$',
    ',\\s\\p{Ll}+ed by\\s', '^(?:illustration|pictures?|photo(?:graph)?|image|diagram|screenshot|book cover|portrait) (?:of|showing) '].join('|'), 'iu');
  // "Vk(m)", "x mod n", "(broad)", "k \u2208 K": signs, and no names.
  const SIGNS = /^[([*#]|^\/\*|[\u2190-\u21ff\u2208\u221e\u2260\u2261\u2264\u2265\u00d7\u00f7\u00b1]|\b\p{L}{1,2} mod \p{L}\b|^\p{L}{1,3}\d? ?\(\p{Ll}(?:, ?\p{Ll})*\)/u;
  /** Quotation marks that open and never close belong to a broken line. */
  const halfQuoted = (s) => (s.match(/["\u201c\u201d]/g) || []).length % 2 === 1;
  let symbols = false; // this lesson explains symbols: "Au - gold", so names of two letters are fine
  const CODE = /\[[\w.+-]*\]|\w=\w|\s[=!<>]+\??\s|^(?:var|repeat|until|begin|end|else|while|region|void|int|return|if|for|do) \S+$|^(?:repeat|until|begin|end|else|void|var)$|^var\b|\d ?%/i;
  // "For loop" and "if statement" begin like a sentence, and are names in programming.
  const LOOP = /^(?:for(?:[- ]?each)?|while|do(?:[- ]?while)?|if(?:[- ](?:then|else))*|else(?:[- ]if)?|switch|return|break|continue|goto|try(?:[- ]catch)?|void|int|null) (?:loops?|statements?|blocks?|clauses?|conditions?|types?|values?|methods?|functions?|keywords?|pointers?)$/i;
  /** A name for something: short, not a sentence, not an order. */
  const isTerm = (s) => LOOP.test(s) || s.length > 1 && s.length <= 70 && count(s) <= 7 && /\p{L}|\d{4}/u.test(s) && !SAID.test(s) && !SIGNS.test(s) && !halfQuoted(s) && (symbols || !/^\p{L}\p{Ll}?$|^\p{L}{1,2} (?:or|and|\/) \p{L}{1,2}$/u.test(s)) && !/[?!]$/.test(s) && (s.split('(').length === s.split(')').length)
    && !NOT_TERM.test(s) && !NUMBERED.test(s) && !PRONOUN.test(s) && !VERBISH.test(s) && !HALF.test(s) && !CODE.test(s) && !Isk.isStatement(s) && !/[_{}<>\\|]|:\/\/|www\.|@|#\s?\d/.test(s) && !/\b(?:include|includes|following|namely|the|of|and|or|a|an|to|as|by|via|with|for|from|using|into|between|than|ang|ng|mga|sa|na)$/i.test(s);

  /* ------------------------------------------------------------------ */
  /* Cleaning                                                            */
  /* ------------------------------------------------------------------ */

  const MARK = /^(?:[\u2022\u2023\u25e6\u2043\u2219\u25aa\u25ab\u25cf\u25cb\u25a0\u25a1\u25ba\u25b6\u25b8\u25c6\u25c7\u2756\u27a2\u27a4\u2714\u2713\u2192\u00b7\u00a7\u203a\ue000-\uf8ff*]+\s*|[-\u2013\u2014]\s+)/;
  const COUNTED = /^\(?(?:\d{1,2}|[a-zA-Z]|[ivxIVX]{2,4})[.)]\s+/;
  const BEFORE = /^(?:chapter|lesson|module|unit|topic|week|part|section|lecture(?: set)?|aralin|modyul|kabanata|paksa|yunit)\s+(?:\d+(?:\.\d+)*|[ivx]+)\s*[-\u2013\u2014:.|]*\s*/i;

  // Signs that slides keep in a font of their own: "Problem \uf0ba Starvation", "for each k \uf0ce K".
  const SIGN_FONT = Object.fromEntries('e0\u2192 e8\u2192 ae\u2192 de\u2192 df\u2190 ac\u2190 ba\u2261 a3\u2264 b3\u2265 b4\u00d7 b8\u00f7 b1\u00b1 b9\u2260 ce\u2208 a5\u221e b0\u00b0 61\u03b1 62\u03b2 67\u03b3 64\u03b4 71\u03b8 6c\u03bb 6d\u03bc 70\u03c0 73\u03c3 74\u03c4 53\u03a3 44\u0394 57\u03a9'.split(' ').map((s) => [String.fromCharCode(0xf000 + parseInt(s.slice(0, 2), 16)), s.slice(2)]));
  // "[L+75]", "[V+65, BH70]": sources named by letters and a year.
  const NAMED_MARK = /\s?\[[A-Z][A-Za-z]{0,4}\+?\d{2}[a-z]?(?:[,;] ?[A-Z][A-Za-z]{0,4}\+?\d{2}[a-z]?)*\]/g;
  /** The words as they are meant. `cited`: the text is full of marks such as [12], which only point to its sources (`names`: only such as [L+75]). */
  const cleaned = (s, cited) => tidy((cited === 'names' ? s.replace(NAMED_MARK, '') : cited ? s.replace(NAMED_MARK, '').replace(/\s?\[(?:\d{1,3}(?:[.,:\u2013-] ?\d{1,3})*|[a-z]|citation needed|(?:n|nb|note) \d+)\](?!\s*(?:=|\+\+|--))/g, '') : s).replace(/(?!^)[\uf000-\uf0ff]/g, (c) => { const sign = SIGN_FONT[c]; return !sign ? c : /[\u03a0-\u03ff\u00b0]/.test(sign) ? sign : ` ${sign} `; })
    .replace(/(^|[\s(])#\s?of (?=\p{Ll})/gu, (_, before) => `${before}${before ? 'n' : 'N'}umber of `)
    .replace(/\be\. (?=g\.)/g, 'e.').replace(/\bi\. (?=e\.(?! ?g))/g, 'i.') // "e. g." is "e.g."
    // "**Balangay** Dimasalang": the marks of a text that was written for another program.
    .replace(/(^|[\s("\u201c])(\*{1,2}|__)(?=\p{L})([^*_\n]{1,120}?[\p{L}\p{N}.)!?])\2(?=[\s.,;:!?)"\u201d]|$)/gu, '$1$3')
    // "doesn \u2019 t", "\u201c root \u201d": spaces that stand between the letters of a PDF.
    .replace(/(\p{L}) ([\u2019']) ?(s|t|re|ve|ll|d|m)(?=[\s.,;:!?)]|$)/gu, '$1$2$3').replace(/\u201c\s+/g, '\u201c').replace(/\s+\u201d/g, '\u201d'));

  /** "Chapter 3: Cell Division (cont.)" -> "Cell Division". */
  function plainTitle(s) {
    let t = tidy(s).replace(/\s*[([]?\s*\b(?:cont(?:inued|inuation|'?d)?|ctd|karugtong)\b\.*\s*[)\]]?\s*$/i, '').replace(/\s*[-\u2013\u2014]?\s*\(?\d{1,2}\s*(?:\/|of)\s*\d{1,2}\)?$/, '').replace(/\s*\(\d{1,2}\)$/, '');
    for (let was = ''; was !== t;) { was = t; t = t.replace(COUNTED, '').replace(BEFORE, '').replace(/^\d{1,2}(?:\.\d{1,2})+\.?\s+/, ''); }
    t = tidy(t.replace(/[\s:;,.\-\u2013\u2014]+$/, '').replace(/^(?:aside|sidebar)\s?[:\u2013\u2014-]\s+(?=\S)/i, ''));
    // Shouted headings are written down quietly.
    if (/\p{Lu}{3}/u.test(t) && !/\p{Ll}/u.test(t) && (count(t) > 1 || t.length > 6)) t = quiet(t);
    return t || tidy(s);
  }
  const SMALL = /^(?:of|the|and|or|in|on|at|to|for|from|by|with|a|an|as|vs\.?|ng|sa|ang|mga|na|at|ay|ni|de|del|la|y)$/i;
  let asWritten = new Map(); // "CPUS" in a shouted heading is "CPUs" in the text
  /** Short names in the form that the running text gives them: "CPUs", "DepEd". "IT" is not one where the text has "it". */
  function namesIn(blocks) {
    const forms = new Map(), times = new Map(), small = new Map(), more = (map, w) => map.set(w, (map.get(w) || 0) + 1);
    for (const { text = '' } of blocks) {
      if (!/\p{Ll}{3}/u.test(text)) continue;
      for (const w of text.replace(/\S*[./@+_]\p{Ll}\S*/gu, ' ').match(/[\p{L}\p{N}]+/gu) || []) if (/\p{Lu}.*\p{Lu}/u.test(w)) { forms.set(w.toUpperCase(), forms.get(w.toUpperCase()) || w); more(times, w.toUpperCase()); } else if (/\p{L}/u.test(w)) more(small, w.toUpperCase());
    }
    return new Map([...forms].filter(([w]) => !small.has(w) || (times.get(w) > small.get(w) && !Isk.isWord(w))));
  }
  const quiet = (s) => s.split(' ').map((w, i) => (asWritten.has(w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')) ? w.replace(/[\p{L}\p{N}]+/u, (x) => asWritten.get(x) || x) : i && SMALL.test(w) ? w.toLowerCase() : /^[(]?[IVX]+[).:]?$/.test(w) || (/^\W*[A-Z]{2,5}\W*$/.test(w) && !/[AEIOU]/.test(w.slice(1))) ? w : w.replace(/\p{L}+/gu, (x, at) => (asWritten.has(x) && /-/.test(w) ? asWritten.get(x) : at && w[at - 1] !== '-' && w[at - 1] !== '(' && w[at - 1] !== '/' ? x.toLowerCase() : x[0] + x.slice(1).toLowerCase())))).join(' ');

  /** The name on the front of a card: no article, no bullet, no quotes around it. */
  function plainTerm(s) {
    if (/^(?:--\p{Ll}[\w-]*|-\p{Ll})$/u.test(tidy(s))) return tidy(s); // an option of a command: "--force"
    let t = tidy(s).replace(MARK, '').replace(COUNTED, '').replace(new RegExp(`^[\\s"'\u201c\u201d\u2018\u2019*${DASH}:]+|[\\s"'\u201c\u201d\u2018\u2019*${DASH}:;,=\u2026]+$`, 'g'), '').replace(/\u2026\.+$|\.{2,}$/, '');
    if (!/\.\w/.test(t)) t = t.replace(/\.$/, '');
    t = t.replace(/^(?:e\.g|i\.e|hal)\.,?\s*/i, '');
    if ((t.match(/["\u201c]/g) || []).length !== (t.match(/["\u201d]/g) || []).length || /^[^\u201c"]*\u201d/.test(t)) t = t.replace(/["\u201c\u201d]/g, '');
    t = t.replace(/^(?:the|an?|ang|si)\s+(?=\S)/i, '').replace(/(\S\S) (?:itself|themselves|typically|usually|often|generally|commonly|normally|mostly|mainly|always|sometimes|basically|simply|essentially|actually|originally)$/i, '$1');
    if (/^[\p{Lu}\s-]{7,}$/u.test(t) && count(t) > 1) t = quiet(t);
    return capital(t);
  }

  const SHORT = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|vs|etc|e\.g|i\.e|Fig|No|Vol|al|Gen|Gov|Sen|Rep|Atty|Engr|Bldg|Ave|Mt|Ft|Dept|Inc|Ltd|Corp|Capt|Col|Lt|Sgt|Maj|Brgy|Sta|Sto|Pres|Hon|Rev|Fr|Bros|Univ|Figs|viz|esp|spp?|Jan|Feb|Aug|Sept|Oct|Nov|Dec|approx|cf|ca|pp|Ph\.D|U\.S|a\.m|p\.m)|\b\p{Lu})\.$/u, BEFORE_A_YEAR = /(?:^|[\s(])[bcdr]\.$/; // "c. 1890"

  /** A paragraph in sentences. "Dr. Rizal" and "U.S. law" stay whole. */
  function sentences(text) {
    const out = [];
    for (const part of text.match(/[^.!?]+(?:[.!?]+["\u201d\u2019')\]]*(?=\s|$)|[.!?]+|$)/g) || [text]) {
      const last = out[out.length - 1];
      if (last !== undefined && (!/[.!?]["\u201d\u2019')\]]*$/.test(last) || SHORT.test(last) || (BEFORE_A_YEAR.test(last) && /^\s*\d{3,4}\b/.test(part)) || !/^\s+["\u201c\u2018'(]?[\p{Lu}\d]/u.test(part))) out[out.length - 1] += part; else out.push(part);
    }
    return out.map(tidy).filter(Boolean);
  }

  /** "basic unit of CPU use; it consists of:" without its open end. */
  const closed = (s) => s.replace(/(?:[;,.]\s*|\s+(?=(?:it|they|which) ))[^;,.:]{0,60}:$/, '').replace(/\s*[;:]\s*$/, '');

  /** The back of a card: the first sentence, and more while it stays short. */
  function plainMeaning(s, most = 280) {
    let t = tidy(s).replace(new RegExp(`^[${DASH}:=\\s]+`), '').replace(/^\(([^()]{12,})\)$/, '$1').replace(/^\(([^()]{4,90})\)\s*:\s*([^.]{3,})/, '$2 ($1)'); // "(Latin: canal): marketing channels"
    const list = sentences(t);
    t = list[0] || '';
    for (const next of list.slice(1)) { if (t.length + next.length > most || /\?$|_{3}/.test(next)) break; t += ` ${next}`; }
    if (t.length > 600) t = `${t.slice(0, 600).replace(/\s+\S*$/, '')}\u2026`;
    // A semicolon would make the quiz think this is a list to enumerate. "The green pigment of plants; Takes in light" are two remarks.
    t = closed(t).replace(/(\S+ \S+ \S+)\s*;\s+(?=\p{Lu}\p{Ll}+ \S+ \S)/gu, '$1. ').replace(/\s*;\s*/g, ', ').replace(/,?\s[^\s,]+\p{L}-$/u, ''); // "..., Manila-" goes on somewhere else
    if (halfQuoted(t)) t = t.replace(/^["\u201c]|["\u201d]$/, '');
    return capital(sentences(t).length === 1 ? t.replace(/([^.])\.$/, '$1').replace(/,$/, '') : t);
  }

  // "Could be implemented as", "Download :", "register1 + 1": the rest stood in a drawing, or it is a line of a program.
  const OPEN_END = /(?:\s(?:as|the|an?|and|or|via|using|called|including|while|whereas|which|whose|because|than|its|their|ang|ng|sa|ay)|(?:^|[^s]|(?:^|[^a])s)\ssuch|[:=])\.?$/, NO_REST = /\s(?:is|are|was|were|be|been)\.?$/, HANGS = /\s(?:of|to|by|with|for|from|(?:fought|worked|died|born|used|found|located|based) (?:in|on|at))\.?$/;
  const hollow = (s) => OPEN_END.test(s) || (NO_REST.test(s) && !/\b(?:who|what|which|that|where|how|than|as)\s/i.test(s)) || (HANGS.test(s) && !/\b(?:that|which|what|who|to|it|you|we)\s.*\s/i.test(s)) || (!symbols && !/\p{L}{3}|\d/u.test(s) && !/^[A-Z]{2}$/.test(s)) || /^\w*[\d_]\w* ?[-+*/] ?\w+$/.test(s) || /\$\d\$|:{3,}|\S-\d[\w.-]*\.(?:rpm|deb|exe|zip|tar|gz)\b/.test(s);

  /* ------------------------------------------------------------------ */
  /* One line at a time                                                  */
  /* ------------------------------------------------------------------ */

  const DAY = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan\\.?|Feb\\.?|Mar\\.?|Apr\\.?|Aug\\.?|Sept?\\.?|Oct\\.?|Nov\\.?|Dec\\.?) \\d{1,2}(?:, \\d{4})?';
  /** "Term - meaning", "Term: meaning", or a bold start with its meaning after it. */
  function pairOf(b) {
    const t = b.text;
    if (b.lead) {
      const at = t.indexOf(b.lead), rest = at >= 0 ? t.slice(at + b.lead.length).trim() : '', sign = new RegExp(`^[${DASH}:=]\\s*(.+)`).exec(rest), term = plainTerm(b.lead);
      if (at === 0 && rest && isTerm(term) && (sign || new RegExp(`[${DASH}:=]$`).test(b.lead))) return { term, meaning: sign ? sign[1] : rest, sure: true };
    }
    const signs = new RegExp(`\\s+[${DASH}=]{1,2}\\s+|\\s*:\\s+|\\s*(?:->|=>|\u2192)\\s*|[\u2013\u2014]\\s+(?!(?:including|such|like|which|who|that|and|or|but|as)\\b)|(?=[^\\d\\s(])[\u2013\u2014](?=\\p{L})`, 'gu');
    for (let m; (m = signs.exec(t));) {
      if (m.index > 80) break;
      if (!m[0].length) { signs.lastIndex++; continue; }
      if (/^[\u2013\u2014]\s/.test(m[0]) && !/\p{L}$/u.test(t.slice(0, m.index))) { signs.lastIndex = m.index + 1; continue; } // it has to stand right behind a word
      if (/^[\u2013\u2014]$/.test(m[0]) && (/\s$/.test(t.slice(0, m.index)) || (/^The \p{Lu}\p{L}+$/u.test(t.slice(0, m.index)) && /^\p{Lu}\p{L}+ \p{Ll}/u.test(t.slice(m.index + 1))))) continue; // "dpkg \u2013L perl", "The Manila\u2013Acapulco trade"
      if (/^[\u2013\u2014]$/.test(m[0]) && /\p{Lu}\p{L}+(?:ish|an|ese|ine|ic|ch|o|ey|k)$/u.test(t.slice(0, m.index)) && /^\p{Lu}\p{L}+(?:ish|an|ese|ine|ic|ch|ey|k)(?:$|[.,;)]|\s+\p{Lu})/u.test(t.slice(m.index + 1))) continue; // "Philippine\u2013American War"
      if (m[0] === '\u2013' && /^\S+ .*\p{Ll}\S* \p{Lu}\p{Ll}+$/u.test(t.slice(0, m.index)) && /^(?!(?:An?|The) )\p{Lu}\p{Ll}/u.test(t.slice(m.index + 1))) continue; // "part of the Manila\u2013Acapulco trade"
      if (/^[\u2013\u2014]$/.test(m[0]) && /^(?!(?:The|An?)\s)[\p{Lu}\d][^.:;]{0,50}\s[\u2013\u2014-]\s+\S/u.test(t.slice(m.index + 1))) continue; // "CPU\u2013I/O Burst Cycle \u2013 Process execution consists of ..."
      if (/\u2192/.test(m[0]) && /\s\+\s/.test(t)) continue; // what reacts, and what comes out of it
      // "Nobel Prize–winning scientist", "developments in osmosis—and osmosis research—hold promise": no pair either.
      if (/^[\u2013\u2014]$/.test(m[0]) && /^(?:\p{Ll}+(?:ing|ed)|like|based|free|type|era|style|and|or|but|which|that|who|where|when|including|such|as|for|in|from|with|especially|particularly|notably)\b/u.test(t.slice(m.index + 1))) continue;
      if (/^\u2014$/.test(m[0]) && /^\p{Ll}/u.test(t.slice(m.index + 1)) && Isk.isSentence(capital(t.slice(m.index + 1)))) continue; // "Apacible\u2014members agreed that ..."
      if (new RegExp(`^${DAY}$`, 'i').test(t.slice(0, m.index).trim()) && new RegExp(`^${DAY}`, 'i').test(t.slice(m.index + m[0].length))) return null; // "August 26, 1896 \u2013 December 14, 1897"
      const raw = t.slice(0, m.index).replace(/^(?:problems?|solutions?|results?)\s*[\u2261\u2192:]\s*/i, ''), term = plainTerm(raw), meaning = t.slice(m.index + m[0].length).trim();
      if (raw.split('(').length !== raw.split(')').length || (/^(?:an?|the)\s/i.test(raw) && count(raw) > 5)) continue;
      // "Computer Networking: A Top-Down Approach" is the title of a book.
      if (!meaning || /^An? (?:\p{Lu}[\p{L}-]*(?: |$)){1,6}$/u.test(meaning) || !(isTerm(term) || LABEL.test(term) || EXAMPLES.test(term))) return null;
      return { term, meaning, sure: true };
    }
    return null;
  }

  const DETERMINED = '(?:an?|the|any|one|some|another|those|when|where|how)\\b';
  const KNOWN = '(?:used|made|composed|located|found|caused|considered|characteri[sz]ed|responsible|defined|known|formed|divided|based|concerned|part|part of|capable)\\b';
  const VERB = '(?:refers? to|means?|consists? of|occurs?|happens?|takes? place|describes?|involves?|deals? with|focus(?:es)? on|stud(?:y|ies)|stands? for|represents?|contains?|includes?|comprises?|allows?|enables?|provides?|produces?|controls?|measures?|states? that|says? that|holds? that|suggests? that|proposes? that|aims? to|helps?|serves? as|acts? as|causes?|results? (?:in|from)|begins? when|requires?|carr(?:y|ies)|protects?|stores?|transports?|converts?)';
  const IS = new RegExp(`^((?:The |An? )?[\\p{L}\\p{N}"\u201c][^.,;:?!]{0,68}?)\\s+(is|are|was|were)\\s+(?:also |basically |simply |actually )?((?:usually |generally |typically |often |mostly |mainly )?(?:${DETERMINED}|${KNOWN}|(?!(?:just|only|very|still|now|then|always|never|able|likely|due|more|less|so|too)\\b)(?:[\\p{Ll}-]+ ){1,5}(?:that|which|who|of|used|where|in which)\\b)[\\s\\S]{8,})$`, 'u');
  const DOES = new RegExp(`^((?:The |An? )?[\\p{L}\\p{N}"\u201c][^.,;:?!]{0,68}?)\\s+(${VERB})\\s+([\\s\\S]{8,})$`, 'u');
  const CALLED = /^([\s\S]{12,220}?)\s+(?:is|are|was|were)\s+(?:also |commonly |often |sometimes )?(?:called|known as|termed|named|referred to as)\s+(?:the |an? |as )?([^.,;:]{2,60}?)[.,]?$/;
  const NAMED = /\b((?:an?|the)\s+(?:(?!\b(?:an?|the)\b)[^,.;:]){6,140}?)\s+(?:called|known as|termed|named)\s+(?:the |an? )?["\u201c]?([^.,;:"\u201d]{2,50}?)["\u201d]?[.,]/i;
  const AIM = /^The (purpose|function|role|goal|aim|job|main (?:purpose|function|role|goal)) of (?:the |an? )?([^.,;:]{2,50}?) (?:is|are|was) (?:to )?([\s\S]{8,})$/i;
  const NAME = '\\p{Lu}[\\p{L}\u2019\'.-]*(?:\\s+(?:(?:de|del|dela|la|los|van|von|y|ng|the|of)\\s+)*\\p{Lu}[\\p{L}\u2019\'.-]*){1,4}';
  const PERSON = new RegExp(`^((?:Dr\\. |Sir |Gen\\. |President )?${NAME})(?:,[^,]{2,60},)?\\s+((?:first |also |later |then )?(?:wrote|led|became|won|built|began|gave|made|held|taught|fought|founded|was|is|\\p{Ll}{3,}ed)\\b[\\s\\S]{8,})$`, 'u');
  const WHO_IS = new RegExp(`(?:^|[\\s(])(?:the\\s+)?(${NAME}|\\p{Lu}[\\p{L}-]{4,}), ((?:an?|the|also (?:called|known as)|known as|considered) [^,.;:()]{12,150})(?=([,.;]|$)([\\s\\S]{0,12}))`, 'gu');
  const TAG = '\\p{L}[^.,;:?!]{0,60}?';
  const AY = new RegExp(`^(?:Ang |Si )?(${TAG}) ay ((?:ang|isang|isa sa|mga|tumutukoy|nangangahulug\\S*|binubuo|proseso|paraan|uri|bahagi|pag\\S+) [\\s\\S]{8,})$`, 'u');
  const TAWAG = [[/^(?:Ang )?([\s\S]{10,200}?) ay (?:tinatawag|kilala) (?:na |ding |ring |bilang |sa tawag na |din na )+([^.,;:]{2,50})\.?$/i, 2, 1], [/^Tinatawag na ([^.,;:]{2,50}?) ang ([\s\S]{10,220})$/i, 1, 2], [/^Ang tawag sa ([\s\S]{8,200}?) ay ([^.,;:]{2,50})\.?$/i, 2, 1], [/^([^.,;:]{2,50}?) ang tawag sa ([\s\S]{8,220})$/i, 1, 2]];

  // "The present atmosphere", "the scope of this module": not names of things.
  const VAGUE = /^(?:latter|former|future|later|earlier|further|additional|possible|certain|recent|typical|present|current|main|major|most|first|second|third|last|next|other|same|following|previous|different|important|common|scope|idea|result|reason|problem|answer|number|amount|members?|people|person|students?|teachers?|author|difference|word|term|name|letter|sentence|statement|picture|diagram|process|language|lesson|module|chapter|activity|example|way|thing|part|parts|rest|time|day|year|work|use|user|only|good|bad|new|old|right|best)\b(?!\s+(?:of|and)\s+\p{L}{4,}\s+\p{L})/iu;
  // "Additionally, the ...", "On Saturday, the 29th": words before a comma that name nothing.
  const LINK = /^(?:for (?:example|instance)|as follows|such as|(?!italy$|july$|family$|assembly$|sicily$)\p{L}+ly|first|second|third|next|last|then|thus|hence|also|still|instead|meanwhile|otherwise|besides|moreover|furthermore|likewise|perhaps|indeed|nonetheless|nevertheless|sometimes|often|later|earlier|soon|once|now|here|there|however|therefore|overall|again|today|tomorrow|yesterday|recently|together|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:janu|febru)ary|march|april|june|july|august|(?:septem|octo|novem|decem)ber)$/iu;
  const PRAISE = /^(?:an?|the|one of the) (?:(?:very|most|more|really|quite|extremely) )*(?:vital|important|key|critical|crucial|essential|interesting|difficult|hard|complex|big|major|serious|common|popular|useful|good|great|fundamental|hot|broad|large|wide) (?:topics?|issues?|subjects?|matters?|questions?|problems?|areas?|fields?|concerns?|points?|things?|challenges?)\b(?!.*\b(?:that|which|who|where|used)\b)/i;
  const goodName = (t) => isTerm(t) && count(t) <= 6 && !VAGUE.test(t) && !LABEL.test(t);

  /** What a sentence says a thing is: { term, meaning }. */
  function meaningIn(s) {
    if (/[?_]{2}|\?$/.test(s) || s.length < 20) return null;
    let m = s.match(AIM);
    if (m && !/^(?:this|that|these|those|its|their|his|her|our|your|my|such|it|them)\b/i.test(m[2])) return { term: capital(`${m[1].toLowerCase()} of ${m[2]}`), meaning: m[3], sure: true };
    for (const [re, a, b] of TAWAG) { m = s.match(re); if (m && goodName(plainTerm(m[a]))) return { term: plainTerm(m[a]), meaning: m[b], sure: true }; }
    m = s.match(AY);
    if (m && goodName(plainTerm(m[1]))) return { term: plainTerm(m[1]), meaning: m[2].replace(/^tumutukoy (?:ito )?sa\s+/i, ''), sure: true };
    m = s.match(CALLED);
    if (m && !PRONOUN.test(m[1]) && goodName(plainTerm(m[2])) && !VERBISH.test(m[1])) return { term: plainTerm(m[2]), meaning: m[1], sure: true };
    m = s.match(IS);
    if (m && goodName(plainTerm(m[1])) && !PRAISE.test(m[3]) && !(/^(?:are|were)$/.test(m[2]) && /^\p{Ll}+ing\s/u.test(m[3])) && !/^(?:one (?:of|way|reason)|some of|the (?:same|reason|result|most|best|first|only|main)\b)/i.test(m[3])) return { term: plainTerm(m[1]), meaning: m[3].replace(/^(?:defined|known) as\s+/i, ''), sure: /^(?:(?:usually|generally|typically|often|mostly|mainly) )?(?:an?|the|any|when|defined)\b/i.test(m[3]) };
    m = s.match(DOES);
    // "Osmotic transport occurs ...": the verb is another one.
    const thing = m && ((Isk.VERBS.nounish.has(m[2].toLowerCase()) && !Isk.isPluralWord(m[1].split(' ').pop())) || /^(?:\p{L}+ed|given|made|taken|shown|known|driven|written|built|held|kept|set) (?:by|with|in|on|to|from|for|as|at) .*\s(?:is|are|was|were|has|have|can|will|must) /u.test(m[3]));
    const [, mostly = ''] = (m && m[1].match(/\s(typically|usually|often|generally|commonly|normally|mostly|mainly|sometimes|always)$/i)) || [], means = m && /^(?:refers? to|means?)$/.test(m[2]);
    if (m && !thing && !(means && mostly) && goodName(plainTerm(m[1])) && !/^\p{Ll}/u.test(m[1]) && !VERBISH.test(m[1])) return { term: plainTerm(m[1]), meaning: means ? m[3].replace(/^that (?!(?:which|of|is|are|was|were|has|can|will)\b)/i, '') : `${mostly}${mostly && ' '}${m[2]} ${m[3]}`, sure: /^(?:refers? to|means?|occurs?|happens?|states? that|stands? for)$/.test(m[2]) };
    // "Young Gregorio del Pilar": how old they were is not part of the name.
    m = s.replace(/^(?:The )?(?:[Yy]oung|[Oo]ld|[Aa]ging|[Ll]ate|[Ff]ormer|[Ff]uture|[Tt]hen|[Ll]ater|[Ee]ven|[Oo]nly) (?=\p{Lu}[\p{Ll}.]+ (?:(?:de|del|dela|la|los|van|von|y) )*\p{Lu}\p{Ll})/u, '').match(PERSON);
    if (m && count(m[1]) > 1 && isTerm(tidy(m[1])) && !/[\u2019']s$/.test(m[1]) && !VAGUE.test(m[1].replace(/^The /, '')) && !/^(?:The|In|On|At|By)\b/.test(m[1])) return { term: tidy(m[1]), meaning: m[2].replace(/^(?:also|first|later|then) /, '').replace(/^(?:is|was) (?=(?:an?|the)\b)/, ''), sure: true, person: true };
    return null;
  }

  /** A bold word that starts a sentence is what the sentence is about. */
  function boldIn(s, bolds) {
    const t = s.replace(/^(?:the|an?|ang)\s+/i, ''), word = bolds.find((w) => t.toLowerCase().startsWith(w.toLowerCase()) && isTerm(plainTerm(w))), rest = word && !/^\p{L}/u.test(t.slice(word.length)) ? t.slice(word.length).trim() : '';
    // "Osmotic transport occurs ...": only half of the name is bold.
    const [next] = rest.split(' '), half = word && count(word) === 1 && /(?:ic|al|ous|ive|ful|ary)$/i.test(word) && !(Isk.VERBS.helpers.has(next) || Isk.VERBS.baseOf(next));
    const [, more = '', then = ''] = rest.match(/^(\p{Ll}+) (\p{Ll}+) /u) || [], says = (w) => Isk.VERBS.helpers.has(w) || (/[^s]s$/.test(w) && Boolean(Isk.VERBS.baseOf(w))) || Boolean(Isk.VERBS.fromPast(w));
    const longer = word && more && !says(more) && Isk.isThing(more) && !Isk.isPluralWord(more) && says(then) && isTerm(plainTerm(`${word} ${more}`));
    if (longer && Isk.VERBS.fromPast(then)) return null; // "Grappling hook program uploaded main worm program" can be read in two ways
    if (longer) return { term: plainTerm(`${word} ${more}`), meaning: rest.slice(more.length + 1).replace(/^(?:is|are|was|were)\s+(?!not\b)/, ''), sure: true };
    return !half && /^\p{Ll}/u.test(rest) && count(rest) > 3 && !/^(?:and|or|of|in|at|ng|sa|na)\b/i.test(rest) ? { term: plainTerm(word), meaning: rest.replace(/^(?:is|are|was|were|ay)\s+(?!not\b|hindi\b)/iu, ''), sure: true } : null;
  }

  // A bold word is one that the book wants to be known. What stands beside it says what it is.
  const NOT_BOLD = /^(?:latter|former|further|additional|possible|certain|main|major|most|least|first|second|third|last|next|other|same|following|previous|important|all|any|each|every|not|only|new|old|best|true|false|anyone|active|passive|yes|no|note|and|or|if)$/i;
  const START = '(?:(?:for example|for instance|in particular|in fact|in general|in addition|thus|hence|therefore|also|finally|similarly|here|specifically|however|likewise|then|next),? )?', WE = '(?:we|you|people|they|programmers|engineers|scientists|one)';
  /** "a context switch, which gives the OS ...", "the memory it can use (called its address space)", "lazily, i.e., only when needed". */
  function aboutBold(s, bolds) {
    const out = [], verb = (w, next) => Isk.VERBS.helpers.has(w) || Boolean(Isk.VERBS.baseOf(w)) || (/[^s]s$/.test(w) && Isk.VERBS.determiners.has(next)), does = (t) => verb(...t.toLowerCase().split(' ')) && !/^(?:is|are|was|were) (?:called|known|named)\b|^(?:\S+ ){1,3}(?:this|these|that|such|it|them)\b/i.test(t);
    for (const w of new Set(bolds)) {
      const name = plainTerm(w), found = s.match(new RegExp(`(^|[^\\p{L}\\p{N}-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}-])`, 'u')), at = found ? found.index + found[1].length : -1;
      if (at < 0 || w.length < 3 || !isTerm(name) || NOT_BOLD.test(name) || LABEL.test(name)) continue;
      const before = s.slice(0, at), all = s.slice(at + w.length).replace(/[.\s]+$/, ''), inside = all.match(/^ ?\(((?!e\.?g|i\.?e|see |also |sometimes |often |or\b|called |if |not )\p{Ll}[^()]{14,160})\)/u);
      const short = (all.match(/^ ?\(([A-Z][A-Za-z]{1,7})\)/) || [])[1] || '', after = all.replace(/^(?: ?\([^()]{1,60}\)){1,2}(?=[\s,;:]|$)/, ''), fits = short && name.split(/[\s-]+/).map((x) => x[0].toUpperCase()).join('') === short.replace(/s$/, '');
      const own = new RegExp(`^${START}(?:the |an? )?$`, 'i').test(before.replace(/^.*[;:] /, ''));
      let m, what = '';
      if ((m = after.match(/^, which (.{12,220}?)(?=[;.]|, (?:and|but|so) (?:(?:the|it|they|we|you)\b|[^,]{2,40}, (?:which|where)\b)|$)/)) && (does(m[1]) || /^(?:is|are) /.test(m[1]))) what = m[1].replace(/^(?:is|are) (?:(?:really|just|simply|basically|also|usually|then|actually) )*/, '');
      else if ((m = after.match(/^, where (.{14,220}?)(?=[;.]|$)/)) && !/^(?:we|you|i)\b/i.test(m[1])) what = `where ${m[1]}`;
      else if ((m = after.match(/^,? \(?(?:i\.e\.,?|that is,|meaning|in other words,) ?([^;.()]{10,200})/))) what = m[1];
      else if (/^\)/.test(after) && (m = before.match(/(?:^|[,;:] |\b(?:Thus|Hence|So|Then|Therefore|Also|Here|Similarly|Finally|that) )((?:the|an?) [^,;:()]{10,140}?),? \((?:also |sometimes |often |usually )?(?:called|known as|termed)(?: the| its| an?)? $/i))) what = m[1];
      else if (!after && (m = before.match(/^([^,;:()]{6,90}), (?:also |sometimes |often )?(?:called|known as)(?: the| an?)? $/i)) && !PRONOUN.test(m[1])) what = m[1];
      else if (/\bdefinition of (?:an? |the )?$/i.test(before) && (m = after.match(/^[^:;]{0,60}: (?:it is |it['\u2019]s |this is |they are )?(.{8,200})$/))) what = m[1];
      else if ((m = before.match(/\brefer(?:s|red)? to ((?:the |an? )?[^,;:()]{10,160}) as (?:an? |the )?$/i)) && !/^(?:this|these|that|it|them)\b/i.test(m[1])) what = m[1];
      else if ((m = before.match(new RegExp(`^(.{10,160}?) (?:is|are) (?:something |what )(?:that )?${WE} (?:(?:will|would|often|usually|sometimes|also|generally|can|may) )*call (?:an? |the )?$`, 'i'))) && !PRONOUN.test(m[1])) what = m[1];
      else if ((m = after.match(/^, or (?:the |an? )?([^,]{3,50}), (\p{Ll}+ .{10,200})$/u)) && own && does(m[2])) what = m[1].split(/[\s-]+/).map((x) => x[0].toUpperCase()).join('') === name ? `${m[1]}. It ${m[2]}` : m[2];
      else if (inside && count(inside[1]) > 3) what = inside[1];
      else if (own && (m = after.match(/^ (\p{Ll}+ .{8,220}?)(?=;|$)/u)) && does(m[1])) what = m[1].replace(/^(?:is|are) /, '');
      else if ((m = after.match(/^: ((?:what|the|an?|any|how|all) [^?]{12,220})$/))) what = m[1];
      else if (before && (m = after.match(/^ ?[\u2013\u2014-] (\p{L}[^?]{14,220})$/u)) && count(m[1]) > 3) what = m[1];
      else if (/(?:^|\s)(?:an?|some|has|have|uses?) $/i.test(before) && (m = after.match(/^ (?:that|which) (\p{Ll}+ .{12,200}?)(?=[,;.]|$)/u)) && does(m[1])) what = m[1].replace(/^(?:is|are) /, '');
      if (what && /called|known as/.test(before.slice(-20)) && bolds.some((x) => x !== w && plainTerm(x).toLowerCase() === plainTerm(what).toLowerCase())) continue; // "the process list (also called the task list)"
      if (what && count(what) > 2 && !/^(?:we|you|i|this|these)\b/i.test(what)) out.push({ term: fits ? `${name} (${short})` : name, meaning: what, sure: true });
    }
    return out;
  }

  /** Names explained in passing: "the Katipunan, a secret society that ...", "a code of conduct called the Kartilya". */
  function asides(s) {
    const out = [];
    for (const { 1: name, 2: what, 4: after, index } of s.matchAll(WHO_IS)) if (!(count(name) < 2 && (/\b(?:in|at|near|from|to|of)\s*(?:the\s*)?$/i.test(s.slice(0, index + 1)) || SAID.test(name) || LINK.test(name))) && !/^,?\s*(?:and|or|at)\b/i.test(after.replace(/^[,.;]\s*/, '')) && !PRONOUN.test(name) && count(what) > 3 && !/^the (?:\p{Lu}\S* ?)+$/u.test(what) && !Isk.isWholeSentence(capital(what))) out.push({ term: plainTerm(name), meaning: what });
    const m = s.match(NAMED);
    if (m && goodName(plainTerm(m[2])) && count(m[2]) < 6 && count(m[1]) > 3 && !/\b(?:is|are|was|were|be|been|also)$/i.test(m[1])) out.push({ term: plainTerm(m[2]), meaning: m[1] });
    return out;
  }

  /** "World Health Organization (WHO)": the letters have to be those of the words. */
  function shortNames(text) {
    const out = [], fits = (long, short) => { const first = long.split(/[\s-]+/).filter((w) => !SMALL.test(w)).map((w) => w[0].toUpperCase()).join(''), every = long.split(/[\s-]+/).map((w) => w[0].toUpperCase()).join(''); return first === short || every === short; };
    for (const m of text.matchAll(/((?:\p{Lu}[\p{L}-]+\s+(?:(?:of|the|and|for|in|on|ng|sa|at)\s+)*){1,7}\p{Lu}[\p{L}-]+|\p{Lu}[\p{L}-]+)\s*\(([A-Z]{2,7})\)/gu)) {
      const words = m[1].split(/\s+/);
      for (let i = 0; i < words.length; i++) { const long = words.slice(i).join(' '); if (/^\p{Lu}/u.test(words[i]) && !(/^(?:the|ang)$/i.test(words[i]) && fits(words.slice(i + 1).join(' ') || '-', m[2])) && fits(long, m[2])) { out.push({ term: m[2], meaning: long }); break; } }
    }
    for (const m of text.matchAll(/^([A-Z]{2,7})\s*[:\u2013\u2014-]\s+(\p{Lu}[\p{L}-]+(?:\s+(?:of|the|and|for|in|on|\p{Lu}[\p{L}-]+)){1,7})$/gmu)) if (fits(m[2], m[1])) out.push({ term: m[1], meaning: m[2] });
    for (const m of text.matchAll(/\b([A-Z]{2,7})\s*\(((?:\p{Lu}[\p{L}-]+)(?:\s+(?:of|the|and|for|in|on|ng|sa|at|\p{Lu}[\p{L}-]+)){1,7})\)/gu)) if (fits(m[2], m[1])) out.push({ term: m[1], meaning: m[2] });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* The whole file                                                      */
  /* ------------------------------------------------------------------ */

  /** Who made it, where a picture is from, how to reach the teacher: not part of the lesson. */
  const CREDIT = /^(?:(?:prepared|presented|submitted|reported|adapted|retrieved|compiled|(?:image|photo|picture|figure)s?|sources?|credits?|copyright)(?:\s*:|\s+(?:by|to|for|from|on|courtesy|credits?|sources?|\d{4})\b|\s*$)|(?:inihanda|iniulat|ipinasa)\s+(?:ni|nina|kay|para)\b|(?:pinagkunan|instructor|professor|telephone|telefax|tel|(?:e-?mail|office|mailing) address|contact (?:no|numbers?|us|details)|consultation hours)\s*(?:[:.]|$)|prof\.|\u00a9).{0,110}$/i;
  const isQuestion = (t) => /\?\s*$|^(?:\([^()]*\?\)|["\u201c][^"\u201c\u201d]*\?["\u201d])\s*$/.test(t) || /_{3,}|\.{6,}/.test(t);
  /** Sentences without the questions between them, and without an answer that says nothing alone: "The operating system.", "Security tricks usually are." */
  const unasked = (list) => list.map((s, i) => {
    if (isQuestion(s)) return '';
    if (!i || !isQuestion(list[i - 1])) return s;
    if (/\s(?:is|are|was|were|do|does|did|can|will|has|have|not)[.!]$/i.test(s) || (count(s) < 6 && !Isk.hasVerb(s))) return '';
    return capital(s.replace(/^(?:yes|no|well|of course|in fact|actually|indeed), (?=\p{L}+ \p{L}+ \p{L})/iu, ''));
  }).filter(Boolean);
  // "Watt Figure 13.5", "Lasseter `87", "Rose et al. 1996", "Mihai Parparita, COS 426, Princeton University, 2003": where a picture is from.
  const CITED = /^\(?(?:[\p{Lu}&][\p{L}&.\u2019'-]* ?){1,4}(?:Plates?|Figures?|Figs?\.?|Chapters?|Ch\.|Sections?|Sec\.) ?\d[\d.,& -]*\)?$|^\(?\p{Lu}[\p{L}-]+(?:(?: et al\.?|,? (?:&|and) \p{Lu}[\p{L}-]+),? ?(?:19|20)\d\d[a-z]?|(?: et al\.?|,? (?:&|and) \p{Lu}[\p{L}-]+)? ?,?[`'\u2018\u2019]\d\d)\)?$|^\(?(?:\p{Lu}[\p{L}.-]+ ?){2,4},.*\b(?:University|College|Institute)\b.*(?:19|20)\d\d\W*$|^\((?:\p{Lu}[\p{L}.-]+ \p{Lu}[\p{L}.-]+, ?){2,}|^\((?:\p{Lu}[\p{Ll}'\u2019-]+ ){1,2}\p{Lu}[\p{Ll}'\u2019-]+\)$/u;
  // "He and Xu, 'Integration of ...', IEEE Transactions on ... 10(1): 35-42, 2014", "LG.2.2. Explain why ..."
  const LISTED = /\b\d+ ?\(\d+\) ?[:,] ?(?:pp?\. ?)?\d+|\b(?:Journal of|Transactions on|Proceedings of|Lecture Notes in|International Conference on)\b.*\b(?:19|20)\d\d\b|\b(?:19|20)\d\d\b.*\b(?:Journal of|Transactions on|Proceedings of|Lecture Notes in)\b|\bpp?\. ?\d+ ?[-\u2013] ?\d+\W*$/, OUTCOME = /^(?:LG|LO|ILO|CLO|SLO|CILO|PILO)[ .-]?\d+(?:\.\d+)*\W*\s/;
  // "Directions: Fill in the blanks ...": what follows is an exercise.
  const TASK = /^(?:[A-Z\d]{1,2}[.)] ?)?(?:general )?(?:directions?|instructions?|panuto)\s*:/i;
  const PROGRAM = /^\w+ ?\(\)\W*$|^(?:[Ii]f|[Ww]hile|[Ff]or) ?\([^)]*[<>=!&|]|^(\w+) ?= ?\1\b|^(?=.*\w[\d_])[a-z]\w* ?= ?[a-z]\w*$|^(?:int|void|char|float|double|static|unsigned|struct|typedef) \*?\w+(?:[[(;,]| ?=)|^(?:[Ee]lse|[Ee]nd ?if|[Bb]egin)$|\w\((?:["']|\u2019\u2019|\u201c)\S|^#(?:define|include)\b|\*\/\s*$|\$\d\$|:{3,}|:=|==|!=|[{};]\s*$|^(?:int|void|var|char|float|double|while|for|repeat|until|begin|end|else|if|do|wait|signal)\b.{0,60}[;({=\]]\s*$|^(?:var|repeat|until|begin|end)\b/;
  const FOREWORD = /^(?:what you.?ll learn|(?:in this|by the end of this|at the end of (?:this|the)|after (?:this|studying this)) (?:lesson|module|chapter|unit|section|topic|lecture)|you (?:will|should) (?:learn|be able)|students? (?:will|should) (?:be able|learn)|for more information|see (?:also|page|figure|table)\b)/i;
  const PLACE = /^(?:the )?(?:(?:department|college|school|institute|faculty|division|university|office) of (?:[\p{L}&,]+ ?){1,8}|(?:\p{Lu}[\p{L}&]+ ){1,5}(?:University|College|Institute|Division|Department|Campus))$/u, ONLY = /^\W*(?:continued|cont|con[\u2019']?t|continuation|more|next|previous|end|slide \d+|page \d+)\W*$/i;
  const SHOUT = /^(?:["\u201c]?\p{L}[\p{L}'\u2019-]*!+["\u201d]?\s*){1,4}$/u, JSON_LINE = /^\W*["\u201c]\w+["\u201d]\s*:\s*(?:[["\u201c{]|\d)|(?:["\u201c][\w-]+["\u201d]\s*:.*){2}/;
  // "This is the reason why", "It is a good idea", "This is a picture of": nothing that a word means.
  const NO_MEANING = /^(?:one (?:of|way|reason)|some of|the (?:same|reason|result|most|best|first|only|main|case|end)\b)|^(?:an?|the) (?:good|bad|great|nice|common|big) (?:idea|thing|way|start|sign|mistake|question)\b|^(?:an?|the) (?:pictures?|photos?|images?|diagrams?|slides?|examples?|screenshots?|figures?|drawings?|maps?|lists?|summary|must)\b/i;
  const ABOUT_FIGURE = /^(?:\S+ ){0,3}(?:figures?|fig\.|tables?|diagrams?|pictures?|slides?) ?\d|^(?:the|this|these) (?:(?:next|following|above|other) )?(?:figures?|pictures?|photos?|diagrams?|images?|slides?) /i;
  const DUE = /^(?:home ?work|for next (?:week|time|meeting|class|session)|deadline|due(?: date| on)?|submission(?: date)?|date of submission|submit (?:by|before|until|on))\s*(?:[:\u2013-]|(?=\p{Lu}\p{Ll}+day|\d))/iu; // when to hand something in
  const junk = (t) => !/\p{L}{3}/u.test(t) || DUE.test(t) || OUTCOME.test(t) || (LISTED.test(t) && !Isk.isWholeSentence((t.match(/^[\s\S]*?[.!?](?= )/) || [t])[0])) || SHOUT.test(t) || JSON_LINE.test(t) || t.split('\u00ab').length !== t.split('\u00bb').length || PLACE.test(t[0].toLowerCase() === 't' ? t : t.replace(/^(?:Department|College|School|Institute|Faculty|Division|University|Office)(?= of )/, (w) => w.toLowerCase())) || ONLY.test(t) || CITED.test(t) || PROGRAM.test(t) || FOREWORD.test(t) || /^(?:https?:|www\.)\S+$|^\S+@\S+$/.test(t) || CREDIT.test(t) || GIVEN_AT.test(t) || /\bISBN\b|\bpaperback\b|,.*\b\d{1,2}(?:st|nd|rd|th) ed(?:ition|\.)|https?:\/\/|\u00a9|all rights reserved|\S@\w+\.\w|adapted from|slides? (?:courtesy|from|by)\b|\bthese (?:power ?point |ppt )?slides\b|\bslide note\b/i.test(t) || /^(?:[Ff]rom|[Cc]ourtesy|[Cc]redits?:?) \p{Lu}.{0,46}$/u.test(t) || /^from \p{Lu}.{0,120}\b(?:edition|slides|course|et al|press)\b/iu.test(t)
    || /^[^.=]{0,60}, ?= ?\d/.test(t) // "point-to-point, = 45 connections are needed": the rest of it stands in a formula
    || (t.replace(/(\w)\[[\w+-]*\]/g, '$1').match(/[{}=;<>[\]|\\/*#]/g) || []).length > Math.max(2, t.length * 0.08); // "scores[1]" can stand in any sentence

  // "Schematic of photosynthesis in plants.", "Map of the Philippines at the end of the 19th century.": the words under a picture, which is
  // not in a reviewer. What they tell in whole sentences stays, but not "Dark red and blue-green indicate ...".
  const OF_PICTURE = /^(?:an? |the )?(?:[\p{L}-]+ ){0,2}?(?:schematic|diagram|illustration|photo(?:graph)?|picture|image|map|portrait|drawing|sketch|screenshot|flowchart|micrograph|painting|cartoon|overview|cross[- ]section)s? (?:of|showing) /iu;
  const IN_PICTURE = /\b(?:red|blue|green|yellow|black|white|gr[ae]y|orange|purple|pink|dark|shaded|dotted|dashed|arrows?|left|right|top|bottom)\b/i;
  // "Ilustrados in Madrid, c. 1890; standing clockwise from left: ...": who is who in a photograph.
  const WHO_IS_WHO = /\b(?:standing|seated|sitting|kneeling|pictured|(?:top|front|back|middle|bottom) row)\b[^.]{0,20}\b(?:from|left|right|clockwise)\b|\((?:from )?(?:left to right|left|clockwise)\b|\bclockwise from (?:the )?(?:top|left|upper)/i;
  function uncaptioned(text) {
    const [first, rest] = Isk.firstSentence(text);
    if (WHO_IS_WHO.test(first) && !Isk.isWholeSentence(first)) return rest;
    if (!OF_PICTURE.test(first) || Isk.isWholeSentence(first) || (count(first) < 7 && !(count(first) > 4 && /\.$/.test(first)))) return text;
    return rest && Isk.isWholeSentence(Isk.firstSentence(rest)[0]) && !IN_PICTURE.test(rest) ? rest : '';
  }

  // The boxes at the top of a lesson log: "School | San Isidro High School | Grade Level | 11".
  const FORM_BOX = /^(?:schools?|grade(?: level)?(?: ?[/&] ?section)?|(?:student )?teachers?|learning areas?|subjects?|quarter|sections?|semester|weeks?|days?|dates?|time|teaching (?:dates?|time)(?: (?:and|&) (?:dates?|time))?|(?:checked|noted|prepared|reviewed) by|observers?|school year|track|strand)$/i;
  // "Institution: Taif University", "Program: Bachelor of Science in ...": where a course is given, and nothing it teaches.
  const GIVEN_AT = /^(?:[Pp]rogram(?:me)?|[Dd]egree|[Dd]epartment|[Cc]ollege|[Ii]nstitut(?:e|ion)|[Uu]niversity|[Ss]chool|[Cc]ampus|[Ff]aculty)(?: [Nn]ame)?\W{1,4}(?:[Tt]he )?(?:(?:Bachelor|Master|Doctor|Diploma|BS|AB|MS)\b|(?:Department|College|School|Faculty|Institute|University|Division) of|(?:\p{Lu}[\p{L}.'\u2019-]* ){0,6}(?:University|College|School|Institute|Academy|Campus)\b).{0,70}$/u;
  const LEFT_OPEN = /(?:,|\s(?:the|an?|of|to|and|or|by|with|for|from|in|on|at|as|that|which|who|is|are|was|were|be|been|has|have|can|could|will|would|may|must|should|its|their|this|these|than|into))$/;
  // "Find the package a file belongs to" can stand like that, but nothing ends with "the".
  const NO_END = /\s(?:the|an?|and|or|their|its|which|than|into|from|as|such that)$/;
  /** Is the second of these two lines the rest of the first? */
  function goesOn(a, b, small) {
    if (!a || !b || !a.text || !b.text || b.type !== 'text' || !/^(?:text|item)$/.test(a.type) || a.page !== b.page) return false;
    // "... sovereignty and parliamentary representation. In the" / "Philippines, criollo writers such as ...": no sentence ends like this.
    if (a.type === 'text' && !a.bold && !b.bold && /^\p{Lu}/u.test(b.text) && count(a.text) > (b.mark ? 3 : 9) && count(b.text) > (b.mark ? 1 : 5) && /\s(?:the|an?|of|and|or|by|with|from|in|on|at|their|its|this|these|into|than)$/.test(a.text)) return true;
    if (LEFT_OPEN.test(a.text) && count(a.text) > 9 && (/^["\u201c]\p{Ll}/u.test(b.text) || (a.type === 'text' && !a.bold && !b.bold && count(b.text) < 6 && (/^\p{Lu}[^:]*\.$/u.test(b.text) || /^\d{4}[.,;]/.test(b.text))))) return true;
    if (!/^\p{Ll}[\p{L}\u2019'-]*[\s,.;)]/u.test(b.text) || /^(?:\S+\s){0,3}?\S*(?:[:=]|\s[-\u2013\u2014]\s)/.test(b.text)) return false;
    return LEFT_OPEN.test(a.text) ? count(a.text) > 3 : !small && !/[;*{}]/.test(a.text) && count(a.text) > 6 && count(b.text) > 2 && !/[.!?:;]["\u201d\u2019')\]]*$/.test(a.text);
  }

  /**
   * "... are not affected by" / "The leaf is the primary site of photosynthesis in plants." / "temperature.": the words under
   * one or two pictures stand between the halves of a sentence. How many blocks these are, 0 when there are none.
   */
  function between(list, i) {
    const a = list[i], text = (x) => Boolean(x && x.type === 'text' && x.text && x.page === a.page);
    if (!text(a) || !(LEFT_OPEN.test(a.text) || /\p{L}{3}(?:ical|ional|ous|ible|ful|ative|itive)$/u.test(a.text)) || count(a.text) < 10) return 0; // "... challenged monarchical"
    const caption = (x) => text(x) && /^[^\p{Ll}"\u201c(]/u.test(x.text) && (/[.!?]["\u201d\u2019')\]]*$/.test(x.text) || OF_PICTURE.test(x.text) || (count(x.text) < 9 && !LEFT_OPEN.test(x.text)));
    for (let n = 1; n < 3 && caption(list[i + n]); n++) { const rest = list[i + n + 1]; if (text(rest) && /^\p{Ll}/u.test(rest.text) && count(rest.text) > 2) return n; }
    return 0;
  }

  /** ... or was it cut in two by the number of a source? */
  const afterMark = (a, b) => Boolean(a && b && b.mark && a.type === 'text' && b.type === 'text' && a.page === b.page && count(a.text) > 3 && !/[.!?:;]["\u201d\u2019')\]]*$/.test(a.text) && /^[\p{Ll}("\u201c]/u.test(b.text));

  /**
   * Text beside a picture or a box looks like a table: "time the actions exactly, to produce a convincing" stands next to
   * "Follow through and overlapping action: the". Its lines belong together. What is in the box does not explain the line
   * next to it, so only its whole sentences are kept.
   */
  function besides(list) {
    const out = [], open = (s) => !/[.!?:;]["\u201d\u2019')\]]*$/.test(s), small = (s) => /^["\u201c(]?\p{Ll}/u.test(s), text = (page, s) => ({ type: 'text', level: 0, text: s, lead: '', bold: false, marks: [], page });
    for (let i = 0; i < list.length;) {
      let k = i;
      while (k < list.length && list[k].type === 'row' && !list[k].drawn && list[k].page === list[i].page) k++;
      if (k === i) { out.push(list[i++]); continue; }
      const rows = list.slice(i, k), { page } = rows[0], before = out[out.length - 1], after = list[k], wide = Math.max(...rows.map((r) => r.cells.length));
      // How many lines of a column go on in the next one. Where a small letter follows a full stop, small letters tell nothing.
      const flows = (c) => {
        const lines = rows.map((r) => r.cells[c] || '').filter(Boolean), next = lines.slice(1).map((s, n) => small(s) && (open(lines[n]) ? 1 : -1));
        return lines.length > 1 && !next.includes(-1) && lines.reduce((n, s) => n + count(s), 0) / lines.length >= 4 ? next.filter((n) => n === 1).length / next.length : 0;
      };
      const share = Array.from({ length: wide }, (_, c) => flows(c)), main = share[0] >= 0.4 ? 0 : share.findIndex((n) => n >= 0.6);
      const joins = (a, b) => Boolean(a && b && a.type === 'text' && b.type === 'text') && open(a.text) && small(b.text), at = (r) => { const early = (main > 0 && r.cells.slice(0, main).find(Boolean)) || ''; return count(early) > count(r.cells[main] || '') ? early : r.cells[main] || ''; };
      const inside = rows.filter((r, n) => n && small(at(r)) && open(at(rows[n - 1])) && r.cells.some((c, x) => c && x !== main)).length;
      const lone = main < 1 || rows.filter((r) => r.cells.slice(0, main).some(Boolean)).length < 2;
      const from = joins(before, text(page, at(rows[0])));
      // A word that is cut at the end of a line and goes on in the next one: running text beside the name of a picture.
      const cutWord = main >= 0 && rows.some((r, n) => n && /\p{L}{3}-$/u.test(at(rows[n - 1])) && /^\p{L}/u.test(at(r))) && rows.every((r) => at(r).length > 40);
      if (!cutWord && (main < 0 || !lone || !(from || (rows.length > 2 && (inside > 1 || joins(text(page, at(rows[rows.length - 1])), after)))))) { out.push(...rows); i = k; continue; }
      const lines = rows.map(at).filter(Boolean), box = [];
      let now = '';
      lines.forEach((s, n) => {
        // "Mechanism", between the end of one paragraph and the start of the next.
        const head = n && n < lines.length - 1 && count(s) < 5 && /^\p{Lu}[\p{L}\s'\u2019-]+$/u.test(s) && !open(lines[n - 1]) && /^\p{Lu}/u.test(lines[n + 1]);
        if (!head) { now = !now ? s : /\p{L}-$/u.test(now) ? `${/(?:^|\s)\p{Ll}[\p{L}]*-$/u.test(now) && small(s) ? now.slice(0, -1) : now}${s}` : `${now} ${s}`; return; }
        if (now) out.push(text(page, now));
        now = ''; out.push({ ...text(page, s), type: 'head', level: ((list.slice(0, i).reverse().find((b) => b.type === 'head' && !b.title) || {}).level || 2), bold: true });
      });
      if (now) out.push(text(page, now));
      for (let c = 0; c < wide; c++) if (c !== main) rows.forEach((r, n) => { const s = c < main && !r.cells[main] ? '' : r.cells[c] || ''; if (s && box.length && n && rows[n - 1].cells[c]) box[box.length - 1] += ` ${s}`; else if (s) box.push(s); });
      out.push(...box.filter((s) => Isk.isSentence(s) && /[.!]$/.test(s) && !small(s)).map((s) => text(page, s)));
      i = k;
    }
    return out;
  }

  /** Is this text full of marks such as [12], which only point to its sources? They stand behind a full stop or a comma. "numbers[0] = 10" is a line of a program. */
  function isCited(blocks) {
    let marks = 0, code = 0;
    const named = blocks.reduce((n, { text = '' }) => n + (text.match(NAMED_MARK) || []).length + (/\s\[[A-Z][A-Za-z]{0,4}\+\d{2}[a-z]?[\],;]/.test(text) ? 2 : 0), 0) > 2;
    for (const { text = '' } of blocks) { marks += (text.match(/[.,;:!?)"\u201d]\s?\[\d{1,3}\]/g) || []).length; code += (text.match(/\w\[\d{1,3}\]\s*(?:[=+*/<>;)[-]|\.\w)|\w\[0\]/g) || []).length; }
    return marks > 2 && marks > code * 2 ? true : named && 'names';
  }

  /** Without pictures that are drawn with letters: "+-----+", "|  web  |". */
  function withoutDrawings(blocks) {
    const of = (b) => b.text || (b.cells || []).join(' | '), frame = blocks.map((b) => /\+-{2,}|-{3,}\+/.test(of(b)));
    if (!frame.includes(true)) return blocks;
    const near = (i) => frame.slice(Math.max(0, i - 9), i + 10).includes(true), part = blocks.map((b, i) => frame[i] || (near(i) && /(?:^|\s)[|:+](?=\s|$)/.test(of(b))));
    return blocks.filter((b, i) => !(part[i] || (part[i - 1] && part[i + 1] && of(b).split(' ').length < 5)));
  }

  /** Bullets typed by hand become real ones; quiz items, links and texts that are on every slide go. */
  function prepare(given) {
    const blocks = withoutDrawings(given);
    const pages = new Set(blocks.map((b) => b.page)).size, times = new Map(), cited = isCited(blocks);
    for (const b of blocks) if (b.text && !b.title) times.set(b.text, (times.get(b.text) || new Set()).add(b.page));
    // "Pixar" under the third picture is no part of the lesson. A list or a label that comes back is.
    const slides = new Map();
    let slide = 0;
    const own = (b) => (b.text || '').replace(/[()]/g, ''), low = new Set(); // at the end of a slide
    blocks.forEach((b, i) => {
      if (b.type === 'head') slide++;
      if (b.type !== 'text' || !/^\(?(?:[\p{Lu}&][\p{L}&.-]* ?){1,3}\)?$/u.test(b.text || '') || LABEL.test(b.text) || (i + 4 < blocks.length && blocks.slice(i + 1, i + 4).findIndex((x) => x.type === 'head') < 0)) return;
      low.add(b); slides.set(own(b), (slides.get(own(b)) || new Set()).add(slide));
    });
    const credit = (b) => low.has(b) && slides.get(own(b)).size > 2;
    let list = [];
    let mark = false; // "[12]" stood on a line of its own, in the middle of a sentence
    for (const b of blocks) {
      if (b.type === 'row') { list.push({ ...b, cells: b.cells.map((c) => cleaned(c, cited)) }); mark = false; continue; }
      if (cited) b.marks = (b.marks || []).map((m) => cleaned(m, cited)).filter(Boolean);
      let text = cleaned(b.text, cited), type = b.type, marker = b.marker || '';
      const [, kind] = (type === 'head' && !b.title && text.match(/^(\p{Lu}\p{L}+) (?:n|\d{1,2})$/u)) || [];
      if (kind && blocks.some((x) => x.type === 'text' && x.page === b.page && new RegExp(`^${kind} (?:n|\\d{1,2})$`).test(x.text))) type = 'text';
      if (!text && cited) mark = true;
      if (!text || credit(b) || (pages > 4 && !b.title && times.get(b.text).size > Math.max(3, pages * 0.3))) continue;
      if (type !== 'head') for (const re of [MARK, COUNTED]) { const m = text.match(re); if (m && (re === MARK || /^\(?(?:\d|[a-dA-DiI][.)])/.test(m[0])) && text.length > m[0].length) { type = 'item'; marker = marker || tidy(m[0]); text = text.slice(m[0].length); } }
      list.push({ ...b, text: tidy(text), type, marker, mark }); mark = false;
    }
    // The head of a table that goes on over the page can stand alone: "Model", "Description".
    const COLUMN = /^(?:(?:key )?terms?|definitions?|meanings?|descriptions?|explanations?|examples?|functions?|uses?|purposes?|types?|features?|characteristics?|advantages?|disadvantages?|strengths?|weakness(?:es)?|kahulugan|salita|halimbawa|uri|gamit|paliwanag|year|event|date|petsa|pangyayari)$/i;
    for (let i = 2; i < list.length; i++) {
      const n = list[i].type === 'row' && list[i - 1].type !== 'row' ? list[i].cells.length : 0, heads = n > 1 && n <= i ? list.slice(i - n, i) : [];
      if (heads.length && heads.every((b) => b.type === 'head' && !b.title && b.level === heads[0].level && count(b.text) < 5) && heads.some((b) => COLUMN.test(b.text))) { list.splice(i - n, n, { type: 'row', level: 0, text: '', cells: heads.map((b) => b.text), bold: true, drawn: list[i].drawn, page: heads[0].page }); i -= n - 1; }
    }
    list = besides(list);
    for (let i = 0; i < list.length - 1; i++) {
      const b = list[i], next = list[i + 1], name = b.type !== 'head' && b.type !== 'row' && /^[^:.;?!]{2,60}:$/.test(b.text) ? plainTerm(b.text) : '';
      if (name && next.type === 'text' && next.page === b.page && isTerm(name) && !LABEL.test(name) && !EXAMPLES.test(name) && /^(?:The|An?|Any) /.test(next.text) && count(next.text) > 5 && !Isk.isWholeSentence(Isk.firstSentence(next.text)[0])) { b.text += ` ${next.text}`; list.splice(i + 1, 1); }
    }
    // A picture in the middle of a text cuts its lines: "The water from inside the potato moves" / "out to the solution, ...".
    const texts = list.filter((b) => b.type === 'text'), small = texts.filter((b) => /^\p{Ll}/u.test(b.text)).length > texts.length * 0.12; // where every line begins small, that tells nothing
    for (let i = 0; i < list.length - 1; i++) {
      for (;;) {
        const far = between(list, i);
        if (!far && !goesOn(list[i], list[i + 1], small) && !afterMark(list[i], list[i + 1])) break;
        const [next] = list.splice(i + 1 + far, 1);
        list[i] = { ...list[i], text: `${list[i].text} ${next.text}`, marks: [...(list[i].marks || []), ...(next.marks || [])] };
      }
    }
    list = list.map((b) => (b.type === 'text' ? { ...b, text: uncaptioned(b.text) } : b)).filter((b) => b.type !== 'text' || b.text);
    // "RAM: holds the data; ROM: holds the program" are two things in one line.
    list = list.flatMap((b) => ((b.type === 'text' || b.type === 'item') && /^\p{Lu}[^:;.]{1,40}: [^;:]{6,}(?:; \p{Lu}[^:;.]{1,40}: [^;:]{6,})+$/u.test(b.text) ? b.text.split(/;\s+/).map((text, i) => ({ ...b, text, ...(i && { lead: undefined, marks: [] }) })) : [b]));
    // "PSI contains only chlorophyll a; PSII contains both" are two sentences.
    const whole = (s) => Isk.isWholeSentence(s.replace(/[.;]$/, '')) || /^(?:\p{Lu}[\p{L}.'\u2019-]+ ){2,4}(?:\p{Ll}+ed|fought|led|wrote|became|took|gave|made|won|held|built|began) \S/u.test(s);
    for (const b of list) if (b.type === 'text' && /; \p{Lu}/u.test(b.text)) b.text = b.text.split(/;\s+(?=\p{Lu})/u).reduce((all, p) => { const last = Isk.cutAtEnds(all).pop(); return `${all}${count(last) > 3 && whole(last) && whole(Isk.firstSentence(p)[0]) ? '.' : ';'} ${p}`; });
    // The last words of a cell on a line of their own: "... to which a person psychologically" / "identifies as being a member."
    for (let i = 0; i < list.length - 1; i++) {
      const row = list[i], next = list[i + 1], ajar = row.type === 'row' ? row.cells.map((c, n) => (LEFT_OPEN.test(c) || /\s\p{L}+ly$/u.test(c) ? n : -1)).filter((n) => n >= 0) : [];
      if (ajar.length === 1 && next.type === 'text' && next.page === row.page && /^\p{Ll}/u.test(next.text) && count(next.text) > 2 && count(next.text) < 14) { row.cells[ajar[0]] += ` ${next.text}`; list.splice(i + 1, 1); }
    }
    // The name in a box of a drawing often stands on two or three lines: "Process", "Control", "Block".
    const all = ` ${list.map((b) => (b.text || '').replace(/[^\p{L}\p{N}'\u2019 -]+/gu, ' | ')).join(' | ')} `.toLowerCase(), oneWord = (b) => b && b.text && b.type !== 'head' && /^\p{L}[\p{L}'\u2019-]+$/u.test(b.text);
    for (let i = 0; i < list.length - 1; i++) {
      for (let n = 4; n > 1; n--) {
        const run = list.slice(i, i + n), name = run.map((b) => b.text).join(' ');
        if (run.length === n && run.every(oneWord) && [' ', 's '].some((end) => all.includes(` ${name.toLowerCase()}${end}`))) { list.splice(i, n, { ...run[0], text: name }); break; }
      }
    }
    // A question followed by choices is a quiz, not a lesson.
    const choice = (b, q) => b && b.type !== 'head' && b.type !== 'row' && b.text.length < 110 && (/^\(?[a-fA-F][.)]$/.test(b.marker) || (b.level || 0) > (q.level || 0) || (q.type === 'text' && b.type === 'item'));
    const out = [];
    let task = false;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.type === 'head') task = false; else if (b.type !== 'row' && TASK.test(b.text) && !/^(?:take|apply|mix|shake|dissolve)\b/i.test(b.text.replace(TASK, '').trim())) task = true;
      if (task) continue;
      if (b.type === 'head' || b.type === 'row') { out.push(b); continue; }
      if (isQuestion(b.text) && b.type === 'text' && !/\b(?:which|what) of the following\b/i.test(b.text)) {
        // A paragraph that ends with a question for everyone, not for the student, still tells something before it.
        const said = sentences(b.text), told = unasked(said).filter((s) => /[.!]["\u201d\u2019')\]]*$/.test(s) && Isk.isSentence(s));
        // "A backup is a second copy of all files. What would you do without one?": what says what a thing is stays in any case.
        const own = /\byou(?:rs?)?\b/i.test(said.filter(isQuestion).join(' ')) || count(told.join(' ')) < 12 ? told.filter((s) => MEANS_THIS.test(s)) : told;
        if (own.length) { if (!junk(b.text)) out.push({ ...b, text: own.join(' ') }); continue; }
      }
      if (isQuestion(b.text) || /\b(?:which|what) of the following\b/i.test(b.text)) {
        let n = i + 1;
        while (choice(list[n], b) && n - i < 7) n++;
        const next = list[i + 1];
        if (n - i > 2) { i = n - 1; continue; }
        // "What is osmosis?" with the answer under it works like a heading.
        if (/^(?:what (?:is|are)|who (?:is|was)|ano ang|sino si)\b/i.test(b.text) && next && next.type !== 'head' && !isQuestion(next.text || '') && (next.text || '').length > 24) out.push({ ...b, type: 'head', level: 9 });
        continue;
      }
      if (/^\(?[A-Fa-f][.)]$/.test(b.marker) && b.text.length < 3) continue;
      // "In this chapter, we discuss the process. A process is a running program ...": only the first sentence is a foreword.
      const said = b.type === 'text' && FOREWORD.test(b.text) ? sentences(b.text) : [], from = said.findIndex((s) => !FOREWORD.test(s)), rest = from > 0 ? said.slice(from) : [];
      if ((rest.length > 1 || MEANS_THIS.test(rest[0])) && !/\b(?:modules?|lessons?|chapters?|you|your|students?|learners?|teachers?|activit(?:y|ies))\b/i.test(rest.join(' ')) && rest.every(Isk.isSentence)) b.text = rest.join(' ');
      if (!junk(b.text)) out.push(b);
    }
    return out;
  }

  const MEANS_THIS = /^(?:An?|The) \p{Ll}[^,.;:]{1,40}? (?:is|are|means|refers to) (?:an?|the) \S+(?: \S+){2,}/u;
  const TELLS = /^\p{Lu}[^.:;]{2,40}?(?:\s[-\u2013\u2014]\s|:\s)(?:the|an?|ang|isang|\p{Ll}{3,})(?:\s\S+){3,}/u;
  // What stands on a cover: who made it and for whom, the school, the code of the course, the date, "Lecture 4".
  const ON_COVER = /^(?:prepared|submitted|presented|compiled|reported|created|written|edited|adapted|based|taken|made|designed|checked|noted|approved)(?: and \p{L}+)? (?:by|to|for|on|from|in)\b|^(?:by|instructors?|professors?|teachers?|lecturers?|reporters?|leaders?|members?|groups?|authors?|subjects?|courses?|sections?|grade|quarter|names?|dates?|rooms?|time|version|topics?|lessons?|chapters?|modules?|units?|weeks?|lectures?|parts?|aralin|modyul|kabanata|paksa|yunit|markahan|guro|pangkat|petsa|pangalan)\s*(?:[:#.]|no\b|\d|[ivx]+$)|\b(?:semester|trimester|school year|academic year|[as]\.?y\.? ?\d{4}|all rights reserved)\b|^(?:(?:spring|summer|fall|autumn|winter|jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)\p{L}*\.?[\s,]+(?:\d{1,2}[\s,]+)?)?(?:19|20)\d\d(?:\s*[-\u2013/]\s*\d{2,4})?$|@|www\.|https?:/iu;
  const ON_COVER_TOO = /^(?:(?:By|Ni|Nina|Prof|Professor|Dr|Mr|Mrs|Ms|Engr|Atty|Sir|Ma'am)\.? \p{Lu})|\b(?:[Cc]hapter|[Ss]lides|[Ll]ectures?|[Nn]otes|[Tt]ext|[Rr]eport) by \p{Lu}|^[A-Z]{2,6}[\s-]?\d{2,4}[A-Z]?\b|\b(?:BS|AB)[A-Z]{0,4}\b|^(?:\p{Lu}\S* |(?:of|and|the|for|in|at|&) )*(?:University|College|School|Institute|Academy|Department|Faculty|Bachelor|Republic|Unibersidad|Kolehiyo|Paaralan|Kagawaran|Republika)(?:,?(?: \p{Lu}\S*| (?:of|and|the|for|in|at|&|ng|sa|mga)))*$/u;
  const isNameLine = (t) => { const names = t.replace(/\s*\([^()]*\)$/, '').split(/\s*(?:,|&|\band\b|\bat\b)\s*/).filter(Boolean); return names.length > 0 && names.every((n) => { const all = n.split(/\s+/).filter((w) => !/^(?:de|del|dela|la|los|van|von|y|Jr\.?|Sr\.?|\p{Lu}\.)$/u.test(w)); return all.length > 1 && all.length < 6 && all.every((w) => /^\p{Lu}[\p{Ll}\u2019'-]+(?:-\p{Lu}\p{Ll}+)?$/u.test(w)) && (Isk.isPersonName(n) || all.every((w) => !Isk.isWord(w) && !(Isk.isSmallWord && Isk.isSmallWord(w)))); }); };
  const onCover = (t) => ON_COVER.test(t) || ON_COVER_TOO.test(t) || isNameLine(t);
  /** "Virus: A program that copies itself ...", but not "Operating Systems: A short introduction to processes". */
  const tellsBig = (t) => { const [, says] = t.match(/^\p{Lu}[^.:;]{1,40}?(?:\s[-\u2013\u2014]\s|:\s)(\p{Lu}.+)$/u) || [], small = says ? says.split(/\s+/).slice(1).map((w) => (w.match(/^\p{Ll}[\p{L}'-]*/u) || [''])[0]).filter(Boolean) : []; return small.length > 2 && small.filter((w) => w.length > 3).length > 1 && !/^(?:an? |the )?(?:[\p{L}-]+ ){0,2}(?:introduction|overview|guide|review|summary|study|history|approach|handbook|primer|course|lecture|module|look|tour)\b/iu.test(says); };
  /** Does this line teach something: a whole sentence, or a term with its meaning? */
  const teaches = (t) => !onCover(t) && ((/[.!]$/.test(t) && count(t) > 6 && Isk.isSentence(t)) || /\p{Ll}{2}[.!]$/u.test(t) && count(t) > 2 || Isk.isWholeSentence(t) || TELLS.test(t) || tellsBig(t));
  const SOURCES = /^(?:references?|bibliography|works cited|sources|external links?|further reading|see also|sanggunian)$/i;
  /** "Notes" beside the references are only footnotes. Anywhere else they can be the lesson itself. */
  function isFootnotes(b, blocks) {
    if (!/^notes$/i.test(plainTitle(b.text))) return false;
    const heads = blocks.filter((x) => x.type === 'head' && (x.level || 1) <= (b.level || 1)), i = heads.indexOf(b);
    return [heads[i - 1], heads[i + 1]].some((x) => x && SOURCES.test(plainTitle(x.text)));
  }
  /** The file in parts, each under its heading. Parts that hold no lesson are marked. */
  function partsOf(blocks) {
    const module = MODULE_FILE(blocks), parts = [];
    let part = { title: '', raw: '', level: 0, blocks: [], skip: module }, shut = null, path = [], taught = false;
    parts.push(part);
    for (const b of blocks) {
      if (b.type !== 'head') { part.blocks.push(b); continue; }
      const title = plainTitle(b.text), level = b.level || 1;
      if (/^(?:lesson|aralin|chapter|module|modyul|kabanata|unit|\W*)$/i.test(title)) continue;
      if (b.title && part.slide && part.title.toLowerCase() === title.toLowerCase()) continue; // "(cont.)"
      if (shut !== null && (module ? MODULE.test(title) || BEFORE.test(b.text) : b.title || level <= shut)) shut = null;
      if (module && TAUGHT.test(title)) taught = true; else if (module && TESTED.test(title)) taught = false;
      const skip = shut !== null || SKIP_WHOLE.test(title) || SKIP_START.test(title) || isFootnotes(b, blocks) || (module && !taught && blocks.some((x) => x.type === 'head' && TAUGHT.test(plainTitle(x.text))) && LESSON_PART.test(title));
      if (skip && shut === null) shut = b.title ? null : level;
      if (module && MODULE.test(title)) parts.forEach((p) => { if (!p.seen && p.before === undefined) p.before = true; });
      path = path.filter((p) => p.level < level);
      part = { title: LESSON_PART.test(title) ? '' : title, raw: b.text, page: b.page, level, slide: Boolean(b.title), blocks: [], skip, parent: (path[path.length - 1] || {}).part || null, up: (path.filter((p) => p.title && !MODULE.test(p.title) && !SKIP_START.test(p.title) && !SKIP_WHOLE.test(p.title)).pop() || { title: '' }).title, first: parts.length === 1 };
      path.push({ level, title: part.title, part });
      parts.push(part);
    }
    // A title with a few short lines under it is the cover, unless one of them teaches something: a whole sentence, or "Diffusion - the movement of ...".
    // Notes often begin at once: a list, or lines of which none belongs on a cover, stay.
    const cover = parts.find((p) => p.raw), points = (p) => p.blocks.filter((b) => b.type === 'item');
    const bare = (p) => p.blocks.length < 7 && p.blocks.every((b) => b.type !== 'row' && b.text.length < 90 && !/\s(?:is|are|refers? to|ay)\s/.test(b.text) && !teaches(b.text)) && !(cover.slide ? points(p).length && p.blocks.length > 1 && !p.blocks.every((b) => onCover(b.text)) : points(p).some((b, i, all) => all.length > 1 && !onCover(b.text)));
    const isCover = (p) => bare(p) && (p.slide || (p.blocks.length < 2 && !points(p).length) || p.blocks.some((b) => onCover(b.text)) || (parts[parts.indexOf(p) + 1].page > p.page && p.blocks.every((b) => /^(?:\p{Lu}\S*|of|and|the|for|in|to|a|an|&|on|with)(?: (?:\p{Lu}\S*|\d+|of|and|the|for|in|to|a|an|&|on|with))*$/u.test(b.text))));
    if (cover && parts.length > 2 && isCover(cover)) { cover.skip = true; if (cover.slide) for (const p of parts) if (p.raw && !p.slide && p.page === cover.page && bare(p)) p.skip = true; }
    // In a module everything before its first part is the cover and the credits.
    if (module) { const at = parts.findIndex((p) => MODULE.test(plainTitle(p.raw))); parts.slice(0, Math.max(0, at)).forEach((p) => { p.skip = true; }); }
    return parts;
  }

  /** The thing that a part is about: "Kinematics" of "Kinematics Pros and Cons", "LAN" of "What is a LAN?". */
  const thingOf = (title) => plainTerm(askedFor(title).replace(/^(?:introduction to|overview of|(?:pros (?:and|&) cons|advantages (?:and|&) disadvantages|strengths (?:and|&) weaknesses) of) +/i, '').replace(new RegExp(`[\\s:(${DASH}]+(?:pros (?:and|&) cons|advantages (?:and|&) disadvantages|strengths (?:and|&) weaknesses|overview|introduction)\\)?$`, 'i'), '').replace(/(\p{L}{4}) \(\p{Ll}[\p{L} ]*\)$/u, '$1'));
  /**
   * "Advantages" as a heading says nothing without the one it belongs to. Where such headings come back, a short one is told
   * with its thing, as if it stood there as "Advantages:", and a long one gets its whole name: "History of Firewalls".
   */
  function withSides(parts) {
    const sideOf = (p) => (!p.skip && p.title && isSide(p.title) ? p.title.toLowerCase() : ''), all = parts.filter(sideOf), twins = all.filter((p, i) => all.some((q, k) => k !== i && sideOf(q) === sideOf(p)));
    if (!all.length) return parts;
    // Several things stand under this heading, each with the same sides: then they belong to the heading before them.
    const crowded = new Set(twins.filter((p) => twins.some((q) => q !== p && q.parent === p.parent && sideOf(q) === sideOf(p))).map((p) => p.parent)), fits = (p) => !p.skip && !PRONOUN.test(p.title) && goodName(thingOf(p.title));
    const ownerOf = (p) => {
      if (p.parent && !crowded.has(p.parent)) return fits(p.parent) ? p.parent : null;
      let i = parts.indexOf(p) - 1;
      while (i > 0 && (parts[i].level > p.level || sideOf(parts[i]))) i--;
      return i >= 0 && parts[i].level === p.level && fits(parts[i]) ? parts[i] : null;
    };
    // One that comes only once belongs to the heading over it, or to a thing that has such sides already. "Basic Idea" can only speak of the slide before it.
    const owners = new Set(twins.map(ownerOf)), text = parts.map((p) => `${p.title} ${p.blocks.map((b) => b.text || '').join(' ')}`).join(' ').toLowerCase(), of = (p, owner) => /^(?:(?:the|its|basic|main|key|general) )*(?:ideas?|definitions?|meaning|description)$/i.test(p.title) && text.split(thingOf(owner.title).toLowerCase()).length > 3;
    const ownedBy = (p) => { const owner = ownerOf(p); return owner && (twins.includes(p) || owners.has(owner) || (owner === p.parent && LABEL.test(p.title)) || of(p, owner)) ? owner : null; };
    const out = [];
    for (const p of parts) {
      const owner = sideOf(p) && ownedBy(p), size = p.blocks.reduce((n, b) => n + count(b.text || ''), 0), [first] = p.blocks;
      if (!owner) { out.push(p); continue; }
      const alone = first && out[out.length - 1] === owner && !parts.some((q) => q.parent === p), points = alone && p.blocks.length < 15 && size < 140 && p.blocks.every((b) => b.type === 'item');
      if (points || (alone && first.type === 'text' && p.blocks.length < 3 && size < 70 && p.blocks.every((b) => b.type !== 'row'))) {
        owner.thing = thingOf(owner.title);
        owner.blocks.push(...(points ? [{ type: 'text', level: 0, text: `${p.title}:`, page: p.page, side: true }, ...p.blocks] : [{ ...first, text: `${p.title}: ${first.text}`, side: true }, ...p.blocks.slice(1)]));
      } else if (!twins.includes(p) && owner !== p.parent) out.push(p); else { p.title = `${p.title} ${/^(?:suliranin|solusyon|kahulugan|katangian|gamit|tungkulin|sanhi|bunga|epekto|mga|uri|halimbawa|bahagi|kahalagahan|simbolo)\b/i.test(p.title) ? 'ng' : 'of'} ${thingOf(owner.title)}`; out.push(p); }
    }
    return out;
  }

  /** Bullets under the bullet they belong to. */
  function treeOf(blocks) {
    const top = [], open = [];
    for (const b of blocks) {
      const node = { ...b, kids: [] };
      if (b.type === 'row') { top.push(node); open.length = 0; continue; }
      const level = b.type === 'item' ? (b.level || 0) + 1 : 0;
      while (open.length && open[open.length - 1].at >= level) open.pop();
      const up = open[open.length - 1], under = up && (up.node.type === 'item' || /:$/.test(up.node.text) || (level > 1 && up.node.text.length < 70));
      (under ? up.node.kids : top).push(node);
      open.push({ at: level, node });
    }
    return top;
  }

  const shortItem = (t) => t.length <= 64 && count(t) <= 9 && !(VERBISH.test(t) && count(t) > 6) && !/[;:]/.test(t) && !isQuestion(t);
  const ACTS = /\s(?:is|are|was|were|has|have|had|can|could|will|would|may|must|should|made|led|became|gave|took|brought|caused|created|resulted|began|started|allowed|helped|increased|decreased|changed|justified|provided|preserves?|controls?|allows?|makes?|gives?|shows?)\s/i;
  const NO_LIST = /^(?:(?:.*\s)?(?:definitions?|terms?|concepts?|terminolog(?:y|ies)|vocabulary|basics|fundamentals|glossary|examples?)|key (?:points?|people|ideas)|important (?:dates?|people|events?)|introduction\b.*|(?:summary|review|recap)\b.*|talasalitaan|mga (?:termino|konsepto))$/i;
  const DATE = /^\W*(?:\d{3,4}\b|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d)/i;
  const MANY = /^(?:(?:the|main|basic|major|\w+) )?(?:principles|types|kinds|parts|steps|stages|phases|elements|examples|goals|rules|laws|methods|techniques|functions|characteristics|features|components|advantages|disadvantages|uses|causes|effects|challenges)(?: (?:of|in|for|to) .+)?$/i;
  const dates = (items) => items.filter((t) => DATE.test(t)).length > items.length / 2;
  const LIST_HEAD = /(?:s|\d|mga .*|uri.*|elemento.*|bahagi.*|hakbang.*|katangian.*)$/i;

  // "We will use character animation as a working example", "There are like 900 pictures of it": talk, and no meaning.
  const CHAT = /^(?:(?:here|now|today|later|next|in this \p{L}+),? )?(?:we|i)(?:['\u2019]ll| will| shall| are going to| saw| have seen| talk(?:ed)?| look(?:ed)?| discuss(?:ed)?| cover(?:ed)?) |^there (?:is|are) (?:like|lots|tons|plenty|so many|about a) /iu;
  Isk.makeReviewer = function ({ title = '', blocks = [] }, fileName = '') {
    asWritten = namesIn(blocks);
    symbols = blocks.filter((b) => /^\p{Lu}\p{Ll}?\s*(?:[-\u2013\u2014=:]|\u2192)\s*\p{L}{3}/u.test(b.text || '') || (b.cells && b.cells.length === 2 && b.cells.some((c) => /^\p{Lu}\p{Ll}?$/u.test(tidy(c))))).length > 3;
    const done = new Set(); // sentences that already gave a card
    let here = '', made = 0; // the topic that is being read, and how many cards there were
    let reading = null, deep = 0; // the part of the file that is being read, and how deep in its bullets
    const spare = [], spot = () => ({ part: reading, at: reading ? reading.notes.length : 0, level: deep }); // what found its term taken by a better meaning, and where it stood
    const parts = withSides(partsOf(prepare(blocks))), cards = [], byTerm = new Map(), whole = parts.filter((p) => !p.skip).flatMap((p) => [p.title, ...p.blocks.map((b) => b.text || (b.cells || []).join(' '))]).join('\n');
    // "Strengths" under two of its bullets.
    const again = new Set(); { const once = new Set(); for (const b of blocks) { const t = b.type === 'row' ? '' : plainTitle(b.text).toLowerCase(); if (t && isSide(t)) (once.has(t) ? again : once).add(t); } }
    const same = (t) => plainTitle(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), names = new Set(parts.map((p) => same(p.title)));

    /** Adds a card. The same term twice keeps the better meaning. */
    const add = (term, meaning, weight = 2, given = null) => {
      // "Artifacts: (e.g. souvenirs, mementos, etc.)"
      const some = !given && !/\)$/.test(tidy(term)) && /^\(?(?:e\.g\.?|for example),?\s+([^()]+?)\)?$/i.exec(tidy(meaning));
      if (some) { term = `${plainTerm(term)} (examples)`; meaning = some[1]; }
      const front = quietly(plainTerm(term)).slice(0, 200), key = front.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), others = given && given.map((t) => t.replace(/^\(([^()]+)\)$/, '$1')).filter((t) => same(t) !== key && !/^(?:(?:and|&) )?(?:(?:many |much )?more|so (?:on|forth)|etc)[.!\u2026]*$/i.test(t)), list = others && others.length > 1 ? others : null, back = list ? list.join('; ') : plainMeaning(given ? others[0] || '' : meaning);
      if (!list && ((given && given.length > 1) || CHAT.test(back) || (count(back) < 6 && ` ${key} `.includes(` ${same(back.replace(/\([^()]*\)/g, ''))} `)))) return null;
      if (!key || back.length < 2 || back.toLowerCase() === front.toLowerCase() || (!list && hollow(back)) || (/\([^()]*$/.test(back) && count(back) < 8)) return null; // "Government (March"
      const twin = byTerm.get(key) || byTerm.get(key.replace(/s$/, '')) || byTerm.get(`${key}s`);
      if (twin) {
        const better = weight > twin.weight || (weight === twin.weight && twin.meaning.length < 24 && back.length > twin.meaning.length && !list);
        spare.push(better ? { ...twin.spot, term: twin.term, said: twin.meaning, list: twin.list } : { ...spot(), term: front, said: back, list: Boolean(list) });
        if (better) Object.assign(twin, { meaning: back, weight, list: Boolean(list), topic: here, n: made++, spot: spot() });
        return twin;
      }
      const card = { term: front, meaning: back.slice(0, 1000), topic: here, weight, list: Boolean(list), n: made++, spot: spot() };
      cards.push(card); byTerm.set(key, card);
      return card;
    };

    /** A list as a card. Is its name taken by something else, it gives back what that does not say, once: it is read point by point. */
    const handed = new Set(), addList = (name, weight, items) => {
      const before = made, n = spare.length, card = add(name, '', weight, items);
      if (made !== before) return null;
      spare.length = n;
      const on = ` ${same(card ? card.meaning : name)} `, left = items.filter((t) => !on.includes(` ${same(t)} `)), key = (t) => `${same(name)}: ${same(t)}`, once = left.filter((t) => !handed.has(key(t)));
      once.forEach((t) => handed.add(key(t)));
      return left.length > (card ? 0 : 1) ? once : null;
    };

    /** What got no card goes to the notes, there where it stood, unless the reviewer says it somewhere already. */
    const keepSpare = () => {
      const words = (t) => [...new Set(same(t).split(' '))], long = (t) => words(t).filter((w) => w.length > 3 || /\d/.test(w)), lines = [...parts.flatMap((p) => (p.notes || []).map((x) => x.text)), ...cards.map((c) => `${c.term} ${c.meaning}`)].map((t) => new Set(words(t)));
      const isSaid = (term, t) => { const all = long(t), own = long(term).length ? long(term) : words(term); return !all.length || lines.some((set) => all.filter((w) => set.has(w)).length >= all.length * 0.8 && own.some((w) => set.has(w))); };
      const left = spare.filter((s) => {
        const points = s.list ? s.said.split('; ') : [s.said];
        if (!s.part || (!s.list && count(s.said) < 2) || points.every((t) => isSaid(s.term, t))) return false;
        lines.push(new Set(words(`${s.term} ${s.said}`)));
        s.lines = s.list ? [{ level: s.level, text: s.term, lead: true }, ...points.map((t) => ({ level: s.level + 1, text: t }))] : [{ level: s.level, text: `${s.term}: ${s.said}` }];
        return true;
      });
      left.map((s, i) => [s, i]).sort(([a, i], [b, k]) => b.at - a.at || k - i).forEach(([s]) => s.part.notes.splice(s.at, 0, ...s.lines));
    };

    /** "NORMATIVE" -> "Normative", but "UNICEF" stays: a long word, or one that the lesson also writes small. */
    function quietly(t) { if (/^[A-Z]{2,}-[A-Z]{3,}$/.test(t)) return t.split('-').some((w) => asWritten.get(w) === w) ? t : t[0] + t.slice(1).toLowerCase(); const word = /^[A-Z]{6,}$/.test(t) && t; return word && (word.length > 8 || new RegExp(`(?:^|[^\\p{L}])${word[0]}?${word.slice(0, 1).toLowerCase()}?${word.slice(1).toLowerCase()}(?=$|[^\\p{L}])`, 'u').test(whole)) ? quiet(t) : t; }
    const outlineOnly = (items) => items.length > 2 && items.filter((t) => names.has(same(t))).length > items.length * 0.4;
    const itemName = (node) => { const p = pairOf(node); return tidy((p ? p.term : node.text).replace(new RegExp(`[\\s;,.:${DASH}]+$`), '')); };
    /** A whole sentence about something else, so not what the heading above it means. */
    const tells = (s) => { const start = s.split(/\s(?:that|which|who|how|where|when|whose|used|in which|by which)\s/i)[0], early = s.split(/\s(?:of|for|in|by|from|to|that|which|who|ng|sa|na)\s/i)[0].toLowerCase(); return ACTS.test(start) || cards.some((c) => c.term.length > 6 && early.includes(c.term.toLowerCase())); };

    for (const part of parts) {
      part.notes = []; reading = part; deep = 0;
      if (part.skip) continue;
      here = topicOf(part);
      const topic = part.thing || askedFor(part.title), top = treeOf(part.blocks);
      readTables(part, topic);
      const nodes = top.filter((n) => n.type !== 'row');
      let previous = null;

      // "Prepare the model", "Create an armature", "Test deformations": what is done one after the other, and no terms.
      const order = (n) => /^\p{L}+$/u.test(n.text.split(' ')[0]) && Isk.VERBS.all.has(n.text.split(' ')[0].toLowerCase()) && count(n.text) < 8 && !/[.:?]/.test(n.text), steps = nodes.filter((n) => order(n) && Isk.VERBS.determiners.has((n.text.split(' ')[1] || '').toLowerCase())).length > 1;
      const read = (node, parent, first, depth = 0) => {
        if (steps && !depth && node.kids.length && order(node)) { part.notes.push({ level: 0, text: node.text, lead: true }); node.kids.forEach((k) => read(k, topic, false, 1)); return; }
        const text = node.text, pair = pairOf(node);
        let used = false, told = false;
        deep = depth;
        if (pair && EXAMPLES.test(pair.term)) {
          if (previous && !previous.list && !/examples?:/i.test(previous.meaning) && previous.meaning.length < 200) { previous.meaning = `${previous.meaning.replace(/\.?$/, '.')} Examples: ${plainMeaning(pair.meaning)}`; used = true; } else if (parent && isTerm(plainTerm(parent))) used = Boolean(add(`${plainTerm(parent)} (examples)`, pair.meaning, 1));
        } else if (pair && (node.side || (LABEL.test(pair.term) && !/^(?:causes?|effects?|results?|signs?|units?)$/i.test(pair.term))) && parent && isTerm(plainTerm(parent))) {
          previous = add(MEANS_ITSELF.test(pair.term) ? parent : `${plainTerm(parent)} (${pair.term.toLowerCase()})`, pair.meaning, 3); used = Boolean(previous);
        } else if (pair && !NOT_TERM.test(pair.term) && !/^results?$/i.test(pair.term)) {
          const step = /^(?:step|phase|stage|level|rule|principle|law|hakbang|antas|yugto)\s*(?:\d+|[ivx]+)$/i.test(pair.term);
          previous = add(step && topic ? `${topic}, ${pair.term.toLowerCase()}` : pair.term, pair.meaning, 3); used = Boolean(previous);
          const more = sentences(pair.meaning).join(' ').slice(plainMeaning(pair.meaning).length).trim();
          if (used && more.length > 60) part.notes.push({ level: 0, text: capital(more.replace(/^[^\p{L}\p{N}"\u201c(]+/u, '')), prose: true });
        } else if (!node.kids.length) {
          const all = sentences(text).flatMap((s) => { const two = s.split(/;\s+/); return two.length > 1 && two.every((c) => (VERBISH.test(c) || Isk.isWholeSentence(capital(c))) && count(c) > 4) ? two.map((c, i) => capital(i < two.length - 1 ? `${c}.` : c)) : [s]; }), bolds = [node.lead, ...(node.marks || [])].filter(Boolean), loose = [];
          let last = null, taken = 0;
          all.forEach((s, i) => {
            const found = boldIn(s, bolds) || meaningIn(s), theirs = s.match(/^(?:its|their|his|her) (\p{Ll}[\p{L} ]{3,40}?) (?:is|are|was|were) (?:called|known as) (?:the )?([^.,;:]{2,50})\.?$/iu), before = taken;
            if (theirs && previous && goodName(plainTerm(theirs[2]))) { add(theirs[2], `${theirs[1]} of ${previous.the ? 'the ' : ''}${previous.term}`, 3); taken++; } else if (found && (found.sure || (topic && found.term.toLowerCase() === topic.toLowerCase()) || (node.marks || []).some((w) => plainTerm(w).toLowerCase() === found.term.toLowerCase()) || often(found.term))) { last = add(found.term, found.meaning, found.sure ? 3 : 2); if (last && /^the /i.test(s)) last.the = true; previous = last || previous; taken++; } else if (last && !last.list && /^(?:it|he|she|this|these|they|ito|siya)\b/i.test(s) && !isQuestion(s) && last.meaning.length + s.length < 230 && last.weight < 4) { last.meaning = `${last.meaning.replace(/\.?$/, '.')} ${s}`; taken++; } else if (/^(?:(?:this|these|such)(?: \p{L}+){0,2}|it|they) (?:is|are) (?:also |often |sometimes |usually |commonly )?(?:called|known as)\s/iu.test(s) && i) { const m = s.match(/(?:called|known as)\s+(?:the |an? )?([^.,;:]{2,50})/i); if (m && goodName(plainTerm(m[1]))) { add(m[1], all[i - 1].replace(/^(?:(?:more )?recently|then|also|finally|in addition|moreover|for example|today|nowadays|later|however|similarly|thus|hence), /i, ''), 2); taken++; } last = null; } else last = null;
            for (const a of [...asides(s), ...aboutBold(s, bolds)]) add(a.term, a.meaning, 2);
            if (taken === before && shortNames(s).some((n) => `${n.meaning} (${n.term})`.length > s.length - 3)) taken++; else if (taken === before) loose.push(s); else done.add(s);
          });
          // A paragraph stays whole, also the sentences that gave a card: only together they read well.
          if (node.type === 'item' ? taken && all.every(Isk.isSentence) : all.some((s) => /[.!]["\u201d\u2019')\]]*$/.test(s) && Isk.isSentence(s))) { part.notes.push({ level: 0, text: unasked(all).join(' '), prose: node.type !== 'item' }); told = true; }
          if (!told && taken && loose.length) { part.notes.push({ level: 0, text: loose.join(' ') }); return; }
          if (!taken && first && topic && goodName(topic) && !ABOUT_FIGURE.test(all[0]) && (count(topic) > 1 || all[0].replace(/^(?:the|an?|ang) /i, '').toLowerCase().startsWith(topic.toLowerCase())) && !byTerm.has(topic.toLowerCase()) && all[0].length < 330 && all[0].toLowerCase().includes(topic.toLowerCase()) && /\.$/.test(all[0])) { previous = add(topic, all[0], 1); loose.shift(); taken++; }
          used = taken === all.length;
          // A lone phrase under a heading says what the heading means, and so does "It is the step in which ...".
          const asks = /^(?:what|ano)\b/i.test(part.title), itself = all[0].replace(/^(?:refers? to|it refers to|(?:it|this) is|is|these are|they are|ito ay|ito(?=\s+ang)|tumutukoy (?:ito )?sa)\s+/i, ''), pointed = /^(?:it|this|these|they)\s/i.test(all[0]);
          if (!taken && first && topic && isTerm(topic) && !(MANY.test(topic) && !Isk.namesMany(text)) && (!LABEL.test(topic) || /^(?:what|ano)\b/i.test(part.title)) && !names.has(same(text)) && (/^(?:the|an?|any)\s+(?:\S+\s+){1,4}?(?:of|that|which|who|by|used|for|where|whose|in which|to)\b|^(?:any|refers? to|is an?|is the|it is|it refers to|this is|these are|they are|process|act of|study of|science of|state of|ability|means|isang|ang|ito (?:ang|ay)|tumutukoy|paraan|proseso)\b/i.test(text) && !(/^(?:introduction|overview)\b/i.test(topic) && Isk.isWholeSentence(all[0])) || (nodes.length === 1 && all.length === 1 && !/\.$/.test(text) && !VERBISH.test(text) && count(text) < 26) || (asks && /^(?:an?|the|any|one|some)\s/i.test(all[0]) && !Isk.isWholeSentence(all[0]))) && count(text) > 3 && !tells(itself) && !(pointed && (!/^(?:an?|the|any|one)\s/i.test(itself) || NO_MEANING.test(itself) || PRAISE.test(itself) || /\b(?:I|my|we|our|us)\b/.test(itself))) && !ABOUT_FIGURE.test(all[0]) && !(ORDER.test(text) && !/^(?:show|state|use)\b/i.test(text) && !/^(?:what|ano)\b/i.test(part.title))) {
            previous = add(topic, itself, 3); used = Boolean(previous) && all.length === 1;
          }
        }
        if (node.kids.length && !used) {
          const about = factOver(node, topic);
          if (about) {
            const { kids } = node, card = add(about.term, about.meaning, 3);
            if (card) {
              previous = card;
              // What is left stands under the name: "Code-injection attack: the goal is a buffer overflow".
              if (about.kids.length && !about.kids.every((k) => pairOf(k))) part.notes.push({ level: depth, text: about.term, lead: true });
              about.kids.forEach((k) => read(k, about.term, false, depth + (about.kids.length === kids.length || !pairOf(k) ? 1 : 0)));
              return;
            }
          }
        }
        if (node.kids.length) used = readList(node, used, parent, depth) || used;
        if (!used && !told) part.notes.push({ level: depth, text });
      };

      /**
       * "Personal firewall is a software layer on a given host" with "Can monitor traffic" under it: what the thing is, and short
       * remarks about it. The other points stay `kids`.
       */
      const factOver = (node, topic) => {
        const s = tidy(node.text).replace(/:$/, ''), bolds = [node.lead, ...(node.marks || [])].filter(Boolean);
        if (sentences(s).length > 1 || pairOf(node) || isQuestion(node.text)) return null;
        const [found] = [boldIn(s, bolds), ...aboutBold(s, bolds)].filter(Boolean);
        if (!found || /\b(?:following|consist(?:s|ing)? of|includ(?:es?|ing)|contain(?:s|ing)?|as follows)$/i.test(found.meaning) || (/:$/.test(node.text) && /\b(?:two|three|four|five|six|seven|eight|nine|ten|several|\d+) (?:\p{L}+ )?\p{L}+s$/iu.test(found.meaning) && !node.kids.every((k) => pairOf(k)))) return null;
        const { helpers, baseOf } = Isk.VERBS, kids = [];
        let { meaning } = found, open = true;
        for (const k of node.kids) {
          const [w = '', next = ''] = k.text.toLowerCase().split(' ');
          if (open && !k.kids.length && !pairOf(k) && count(k.text) > 2 && meaning.length + k.text.length < 230 && (/^(?:can|may|must|will|cannot|is|are|was|has|have|also)$/.test(w) || (/[^s]s$/.test(w) && baseOf(w) && (!Isk.VERBS.nounish.has(baseOf(w)) || Isk.VERBS.determiners.has(next) || /^(?:from|in)$/.test(next))) || (helpers.has(w) && next) || Isk.isWholeSentence(k.text))) meaning = `${meaning.replace(/[.;,]?$/, '.')} ${capital(k.text)}`; else { open = false; kids.push(k); }
        }
        return { term: found.term, meaning, kids };
      };

      /** A bullet with bullets under it: a list to know, or a name with its explanation. */
      const readList = (node, used, parentName, depth) => {
        // "The marketing mix is ... The four Ps are:" says one thing and then names a list.
        const said = sentences(node.text);
        if (!used && said.length > 1 && /:$/.test(node.text)) { read({ ...node, text: said.slice(0, -1).join(' '), kids: [] }, null, false); node.text = said[said.length - 1]; }
        const head = tidy(node.text.replace(new RegExp(`\\s*[${DASH}:]+$`), '')), kids = node.kids, items = kids.map(itemName), about = topic && new RegExp(`^(?:${VERB}|has|have|needs?)\\b`, 'iu').test(head) && (count(head) === 1 || /^\p{L}+s\b|^(?:include|contain|consist|comprise|involve|have|need)\b/iu.test(head)) && isTerm(plainTerm(topic)) ? topic : '', lead = about || fuller(leadIn(head, topic), part), kind = plainTerm(head).replace(/^(?:(?:its|some|two|three|four|five|six|main|major|common|basic|\d+) )+(?=\S)/i, ''), label = parentName && (node.side || LABEL.test(kind) || (again.has(kind.toLowerCase()) && goodName(plainTerm(parentName)))) ? `${plainTerm(parentName)} (${kind.toLowerCase()})` : '', name = label || plainTerm(lead || head);
        const short = kids.length > 1 && kids.length < 11 && items.every(shortItem) && new Set(items).size === items.length;
        const fits = short && !used && (lead || isTerm(name)) && !outlineOnly(items) && !dates(items), left = fits && addList(name, kids.some((k) => pairOf(k)) ? 2 : 3, items.map(capital));
        if (fits && !left) {
          kids.forEach((k) => { if (pairOf(k) || k.kids.length || count(k.text) > 9) read(k, name); });
          return true;
        }
        if (!used && !left && !lead && isTerm(name) && count(name) < 7 && !/^(?:two|three|four|five|six|seven|eight|nine|ten|multiple|several|\d+)\s/i.test(name) && kids.length && !kids.some((k) => pairOf(k)) && kids[0].text.length > 12 && !ORDER.test(kids[0].text)) {
          const said = kids.slice(0, 2).map((k) => closed(k.text).replace(/[;,.]$/, '')), back = said.length > 1 && said.join('. ').length < 200 ? said.map(capital).join('. ') : said[0];
          previous = add(name, back, 2);
          const n = back === said[0] ? 1 : 2, left = [...kids.slice(0, n).flatMap((k) => k.kids), ...kids.slice(n)];
          if (previous && left.length) part.notes.push({ level: depth, text: previous.term, lead: true, name: true });
          left.forEach((k) => read(k, name, false, depth + (previous ? 1 : 0)));
          return Boolean(previous);
        }
        const card = used && previous, own = card && kids.some((k) => !pairOf(k));
        if (!used || own) part.notes.push({ level: depth, text: own ? card.term : node.text, lead: true, name: Boolean(own) });
        kids.forEach((k) => { if (!left || left.includes(capital(itemName(k))) || pairOf(k) || k.kids.length) read(k, isTerm(name) ? name : topic, false, used && !own ? depth : depth + 1); });
        return true;
      };

      // A heading over short bullets is a list to memorize, also when a text follows them.
      const side = nodes.findIndex((n) => n.side), main = side < 0 ? nodes : nodes.slice(0, side), rest = main.findIndex((n) => n.type !== 'item'), under = rest > 2 ? main.slice(0, rest) : main, items = under.map(itemName), flat = under.length > 1 && under.length < 13 && items.every(shortItem) && new Set(items).size === items.length && !NO_LIST.test(topic);
      const mixed = under.some((n) => n.type === 'item') && under.filter((n) => n.type === 'text' && !n.level).length > 1;
      const listed = flat && !mixed && topic && isTerm(plainTerm(topic)) && !part.first && !outlineOnly(items) && !items.some((t) => ORDER.test(t) && !LIST_HEAD.test(topic));
      if (outlineOnly(items)) continue; // the plan of the lesson
      const left = listed && !dates(items) && (under.every((n) => !pairOf(n)) || LIST_HEAD.test(topic)) ? addList(topic, under.some((n) => pairOf(n)) ? 1 : 3, items.map(capital)) : items.map(capital);
      nodes.forEach((n, i) => { if (!listed || i >= under.length || pairOf(n) || n.kids.length || (left && left.includes(capital(itemName(n))) && !/:$/.test(n.text))) read(n, topic, i === 0 && !listed); });
    }

    reading = null;
    const unseen = parts.filter((p) => p.skip).flatMap((p) => p.blocks.map((b) => b.text || '')).join('\n'), used = (s) => new RegExp(`(?:^|[^\\p{L}\\d])${s.term}(?![\\p{L}\\d])`, 'u').test(whole);
    for (const s of [...shortNames(whole), ...shortNames(unseen).filter(used)]) { const at = parts.find((p) => !p.skip && p.blocks.some((b) => (b.text || '').includes(s.term) && (b.text || '').includes(s.meaning.split(' ')[0]))) || parts.find((p) => !p.skip && p.blocks.some((b) => (b.text || '').includes(s.term))); here = at ? topicOf(at) : ''; add(s.term, s.meaning, 2); }
    if (cards.length < 12) addFacts(12 - cards.length);
    keepSpare();

    /** Does the file use this name again? Then it is worth knowing. */
    function often(term) { return whole.toLowerCase().split(term.toLowerCase()).length > 3 || names.has(same(term)); }

    function readTables(part, topic) {
      let table = [];
      let examples = false; // "Examples:" stood over it
      const DEFINES = /^(?:is|are|refers? to|means?)\s\S+\s\S+/i, SAYS_WHAT = /\b(?:definitions?|meaning|description|explanation|kahulugan|paliwanag|deskripsyon)\b/i, STEP = /^(?:stage|step|phase|level|layer|class|type|group|period|generation|yugto|hakbang|antas|uri)$/i;
      const points = (c = '') => (/^\u2022/.test(c) ? c.split(/\s*\u2022\s*/).map((p) => tidy(p.replace(/[;,.\s]+(?:(?:and|at) *)?$/i, ''))).filter(Boolean) : []), plain = (c) => points(c).map((p, n) => (n ? capital(p) : p)).join('. ') || c || '';
      const quietLabel = (h) => tidy(h.replace(/[:.]+$/, '')).split(' ').map((w) => (/^\p{Lu}\p{Ll}/u.test(w) ? w.toLowerCase() : w)).join(' ');
      /** A card out of a table. What does not fit on it goes to the notes, so nothing is lost. */
      const whole = (term, said) => {
        const card = add(term, said, 3), on = same(card ? card.meaning : ''), left = sentences(said).filter((s) => !on.includes(same(s)));
        if (left.length && count(left.join(' ')) > 3) part.notes.push({ level: 0, text: same(left[0]).includes(same(term)) ? left.join(' ') : `${term}: ${left.join(' ')}` });
      };
      /** Another column of the row: entries become a list, "Product (typical marketing decisions)", and the rest a line in the notes. */
      const beside = (term, label, c) => {
        const all = points(c), name = `${term} (${quietLabel(label)})`;
        if (all.length > 1 && all.length < 16) add(name, '', 2, all.map(capital)); else if (Isk.labelOf(name)) whole(name, plain(c)); else part.notes.push({ level: 0, text: `${capital(quietLabel(label))} of ${Isk.insideSentence(term)}: ${plain(c)}` });
      };
      /** Rows as they were meant: without those of a form ("School: ... Grade: ..."), and with what goes on in a cell, below or on the next page, where the head can stand again. */
      const mended = () => {
        const out = [];
        for (const r of table) {
          const above = out[out.length - 1];
          if (r.cells.filter((c, i) => /:$/.test(c) || (FORM_BOX.test(c) && r.cells[i + 1] && r.cells.length > 3)).length > 1 || GIVEN_AT.test(r.cells.filter(Boolean).join(': ')) || (out.length > 1 && r.cells.join('|') === out[0].cells.join('|'))) continue;
          if (above && !r.cells[0] && r.cells.some(Boolean) && (r.drawn ? r.page > above.page : r.drawn === false && r.cells.every((c, i) => !c || (/^\p{Ll}/u.test(c) && above.cells[i])))) above.cells = above.cells.map((c, i) => tidy(`${c} ${r.cells[i] || ''}`)); else out.push({ ...r, cells: [...r.cells] });
        }
        return out;
      };
      const done = () => {
        table = mended();
        const boxes = table.findIndex((r, n) => n && r.cells.filter((c) => DEFINES.test(c)).length > 1 && r.cells.every((c, i) => !DEFINES.test(c) || isTerm(plainTerm(table[n - 1].cells[i] || ''))));
        if (boxes > 0) {
          table[boxes].cells.forEach((c, i) => { if (DEFINES.test(c)) add(table[boxes - 1].cells[i], c.replace(/^(?:is|are|refers? to|means?)\s+/i, ''), 3); });
          table.splice(boxes - 1, 2);
        }
        if (table.length > 1) {
          const wide = Math.max(...table.map((r) => r.cells.length)), rows = table.filter((r) => r.cells.length > 1), sizes = [0, 1].map((c) => rows.reduce((n, r) => n + (r.cells[c] || '').length, 0) / Math.max(1, rows.length));
          const headed = rows.length > 1 && ((rows[0].bold && !rows[1].bold) || HEADER.test(rows[0].cells.join(' ')) || (wide > 2 && rows.length > 2 && rows[0].cells.every((c) => c.length < 30)) || (wide > 3 && rows.length === 2 && rows[0].cells.every((c) => c && c.length < 30 && !/\d/.test(c)) && /\d/.test(rows[1].cells.join(' '))));
          let head = headed ? rows[0].cells.map((c) => points(c).join(' ') || c) : null;
          const back = wide === 2 && ((head && /^(?:meaning|definition|description|kahulugan|function)/i.test(head[0])) || (sizes[0] > sizes[1] * 2 && sizes[1] < 40));
          let body = rows.slice(headed ? 1 : 0).map((r) => Object.assign(back ? [r.cells[1], r.cells[0]] : [...r.cells], { whole: r.whole }));
          // Cells that were joined: "Hardware" stands once beside "CPU", "RAM" and "Disk". A table that was only guessed from its spaces has gaps for other reasons.
          if (rows.every((r) => r.drawn !== false)) {
            body.forEach((c, n) => { if (n && !c[0] && c[1]) c[0] = body[n - 1][0]; });
            const groups = new Map();
            for (const c of body) if (c[0]) groups.set(c[0], [...(groups.get(c[0]) || []), c]);
            if ([...groups.values()].reduce((n, g) => n + (g.length > 1 ? g.length : 0), 0) > body.length * 0.5) {
              const inner = body.map((c) => plainTerm(c[1] || ''));
              if (wide === 2) body = [...groups].map(([name, g]) => [name, g.length > 1 ? g.map((c) => `\u2022 ${plain(c[1])}`).join(' ') : g[0][1]]);
              else if (inner.every((t) => isTerm(t)) && new Set(inner).size > inner.length * 0.7) {
                for (const [name, g] of groups) if (g.length > 1 && isTerm(plainTerm(name))) add(name, '', 3, g.map((c) => plainTerm(c[1])));
                body = body.map((c) => Object.assign(c.slice(1), { whole: c.whole })); head = head && head.slice(1);
              }
            }
          }
          const cols = head ? head.length : Math.max(0, ...body.map((c) => c.length)), tells = cols > 2 && head ? head.findIndex((h, i) => i && SAYS_WHAT.test(h)) : -1, low = (h) => h.toLowerCase(), left = tells > 1 ? tidy(low(head[tells]).replace(SAYS_WHAT, '')) : '';
          // "4 Ps | 4 Cs | Definition" in the part about the 4 Cs says what each C is.
          const owner = tells > 1 && ((left && low(head[tells - 1]).includes(left) && !low(head[0]).includes(left)) || (head[tells - 1].length > 2 && low(topic || '').includes(low(head[tells - 1])) && !low(topic || '').includes(low(head[0])))) ? tells - 1 : 0, pairs = [];
          for (const cells of body) {
            const number = head && STEP.test(head[0]) && /^(?:\d{1,2}|[ivx]{1,4})$/i.test(cells[0] || ''), term = plainTerm(number ? `${head[0]} ${cells[0]}` : (cells[owner] || '').replace(/^\(\p{Lu}{1,2}\d{1,2}\)\s*(?=\p{L})/u, ''));
            if (/^\p{Ll}[^.]*\.$/u.test(cells[0] || '')) { part.notes.push({ level: 0, text: cells.filter(Boolean).map(plain).join(' \u2013 ') }); continue; }
            const rest = cells.map((c, i) => ({ c: c || '', i, label: (head && !cells.whole && head[i]) || '', points: points(c) })).filter((x) => x.i && x.i !== owner && x.c && !new RegExp(`^[${DASH}\\s]+$`).test(x.c)), told = rest.find((x) => x.i === tells);
            // What it is comes first and without its label, and then the rest: "A program that ... Example: Melissa".
            const first = told && rest.length > 1 && told, said = (first ? [first, ...rest.filter((x) => x !== first)] : rest).map((x) => `${cols > 2 && x.label && x !== first ? `${capital(x.label)}: ` : ''}${x.points.length || cols < 3 ? plain(x.c) : x.c.replace(/[;,.]+$/, '')}`).join('. ');
            if (owner && cells[0] && isTerm(term)) pairs.push(`${plainTerm(cells[0])} \u2013 ${term}`);
            if (isTerm(term) && head && cols > 2 && rest.length && (owner || (told && rest.length < 2) || said.length > 260 || rest.some((x) => x.points.length > 1)) && rest.every((x) => x.label)) {
              if (told) whole(term, plain(told.c));
              rest.forEach((x) => { if (x !== told) beside(term, x.label, x.c); });
            } else if (isTerm(term) && !head && rest.length > 1 && rest.every((x) => shortItem(plain(x.c)) && count(plain(x.c)) < 5)) add(examples ? `${longer(term)} (examples)` : term, '', 3, rest.map((x) => capital(plain(x.c))));
            else if (isTerm(term) && cols === 2 && rest.length && rest[0].points.length > 1 && rest[0].points.every(shortItem)) add(term, '', 3, rest[0].points.map(capital));
            else if (isTerm(term) && said) whole(term, said);
            else if (cells.some(Boolean)) part.notes.push({ level: 0, text: cells.filter(Boolean).map(plain).join(` ${'\u2013'} `) });
          }
          if (pairs.length > 1) part.notes.push({ level: 0, text: `${head[0]} and ${head[owner]}: ${pairs.join('; ')}` });
        } else for (const r of table) part.notes.push({ level: 0, text: r.cells.filter(Boolean).map(plain).join(' \u2013 ') });
        table = []; examples = false;
      };
      // "Normative" over the examples of the "Normative reference group".
      const longer = (term) => { const known = cards.filter((c) => c.term.toLowerCase().startsWith(`${term.toLowerCase().replace(/(\p{L})\1$/u, '$1')} `)); return known.length === 1 ? known[0].term : quietly(term); };
      for (const b of part.blocks) if (b.type !== 'row' && /^(?:examples?|(?:mga )?halimbawa)\W*$/i.test(b.text)) { done(); examples = true; } else if (b.type === 'row' && (!table.length || table[0].cells.length === b.cells.length)) table.push(b); else if (table.length) { done(); if (b.type === 'row') table.push(b); }
      done();
    }

    /** With few terms found, whole sentences with a name or a date in them are worth knowing. */
    function addFacts(most) {
      const found = [];
      for (const part of parts) {
        if (part.skip) continue;
        for (const b of part.blocks) {
          if (b.type === 'row') continue;
          for (const s of sentences(b.text)) {
            if (s.length < 45 || s.length > 260 || PRONOUN.test(s) && !/^(?:in|on|after|during|by|at)\b/i.test(s) || isQuestion(s) || ORDER.test(s) || !/[.!]$/.test(s)) continue;
            // Not "Sciences Ann\u00e9e" out of "Histoire de l'Acad\u00e9mie Royale des Sciences Ann\u00e9e 1748".
            const alone = (m) => { const at = m.index + 1, before = s.slice(0, at).trim().split(/\s+/); return !/^ \d/.test(s.slice(at + m[0].length)) && !(before.length > 1 && /\p{Lu}\p{Ll}[\p{L}-]*$/u.test(before.pop())); };
            const inside = [...s.slice(1).matchAll(new RegExp(`([\\s"\u201c(])(${NAME})`, 'gu'))].map((m) => ({ index: m.index + m[1].length, 0: m[2], 1: m[2] })).find(alone), dates = s.match(/\b((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, (?:1\d|20)\d\d)\b|\b(?:in|on|by|of|since|until|from|during|around|about|before|after|early|late|noong|taong|mula|hanggang) (1\d\d\d|20[0-3]\d)\b/i), day = dates && (dates[1] || dates[2]), one = s.slice(2).match(/\s(?:the|ang|si|ni|kay|by|called) (\p{Lu}[\p{Ll}]{4,})(?=[.,;)]|\s(?:is|are|was|were|and|in|on|at|of|to|from|by|with|for|that|who|which|ay|na|sa)\b)/u);
            const key = (b.marks || []).map(plainTerm).find((w) => goodName(w) && s.toLowerCase().includes(w.toLowerCase())) || (inside && count(inside[1]) < 6 && inside[1]) || (one && one[1]) || day;
            if (key && !done.has(s) && !cards.some((c) => c.term.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(c.term.toLowerCase()))) found.push({ key, s, part });
          }
        }
      }
      const step = Math.max(1, found.length / most);
      for (let i = 0; i < found.length && cards.length < 12 + most; i += step) { const f = found[Math.floor(i)]; if (f) { here = topicOf(f.part); add(f.key, f.s.replace(/^\((?=[^)]*$)/, ''), 1); } }
    }

    // Too many cards help nobody: the surest stay, in the order of the file.
    // At most 160 cards: the surest ones of every topic, so that a long lesson does not lose the terms of its last chapters.
    const nth = new Map(), place = (c) => { const n = nth.get(c.topic) || 0; nth.set(c.topic, n + 1); return n + (3 - c.weight) * 3; };
    const kept = [...cards].sort((a, b) => b.weight - a.weight || a.n - b.n).map((c) => [c, place(c)]).sort((a, b) => a[1] - b[1] || a[0].n - b[0].n).slice(0, 160).map(([c]) => c).sort((a, b) => a.n - b.n);
    const name = nameOf(title, blocks, fileName);
    return { title: name.title, about: name.about, cards: kept.map(({ term, meaning, topic }) => ({ term, meaning, topic })), notes: notesOf(parts, kept) };
  };

  const HEADER = /\b(?:terms?|definitions?|meaning|description|examples?|functions?|names?|types?|features?|characteristics?|kahulugan|salita|halimbawa|uri|gamit|year|event|date|petsa|pangyayari|strategy|theory|author|contribution|content standards?|competenc(?:y|ies))\b/i;

  /** "What is a Cell?" asks for "Cell". */
  const askedFor = (t) => { const m = t.match(/^(?:what (?:is|are|was|were)|who (?:is|was)|ano(?: ba)? ang|sino si|defin(?:ing|e|ition of)|meaning of|kahulugan ng)\s+(?:the |an? |mga )?(.+?)\s*\??$/i); return m && count(m[1]) < 7 ? plainTerm(m[1]) : t; };

  /** "The four Ps are:" and "Types of cells include" name the list under them. */
  /** "The four main are:" speaks of the "four main factors influencing photosynthesis" in the sentence before. '' when that cannot be found. */
  function fuller(name, part) {
    if (!/\b(?:main|major|basic|key|common|important|different|general|primary)$/i.test(name)) return name;
    const m = part.blocks.map((b) => b.text || '').join(' ').match(new RegExp(`\\b${name.replace(/^the /i, '').replace(/[^\p{L}\p{N} -]/gu, '.')} ((?:\\p{Ll}+ )?\\p{Ll}{3,}s)\\b(?: ((?:of|in|for|influencing|affecting) [^.,;:()]{3,40}?)(?=\\s(?:and|or|which|that)\\s|[.,;:()]))?`, 'iu'));
    return m ? `${name} ${m[1]}${m[2] ? ` ${m[2]}` : ''}` : '';
  }
  function leadIn(text, topic) {
    let m = text.match(/^(.{4,80}?)\s+(?:are(?: the following| as follows)?|include|includes|is|ay(?: ang mga sumusunod)?|the following)\s*:?$/i);
    if (m && count(m[1]) < 10 && !PRONOUN.test(m[1].replace(/^(?:the|ang)\s+/i, ''))) return m[1];
    m = text.match(/^(?:the following are|there are|these are|here are|narito ang)\s+(?:the\s+)?(.{4,70}?)$/i);
    if (m && count(m[1]) < 9) return m[1];
    return '';
  }

  /** Does it have the parts of a DepEd module? */
  const MODULE_FILE = (blocks) => blocks.filter((b) => b.type === 'head' && MODULE.test(plainTitle(b.text))).length > 2;

  /** What to call it: the lesson if one is named, or else the largest title, or else the file. */
  function nameOf(title, blocks, fileName) {
    const file = tidy(fileName.replace(/\.[^.]+$/, '').replace(/[_+]+|%20/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').replace(/\s*\(\d+\)$/, '')), first = blocks.length ? blocks[0].page : 1, SCHOOL = /\b(?:university|college|school|institute|academy|department|faculty of|republic|unibersidad|kolehiyo|paaralan|kagawaran|republika)\b/i;
    const cover = blocks.filter((b) => b.page === first && b.text).slice(0, 6), early = blocks.filter((b) => b.page < first + 3 && b.text).slice(0, 60), kinds = new Set(blocks.filter((b) => b.type === 'head' && BEFORE.test(b.text)).map((b) => b.text.match(BEFORE)[0].toLowerCase().replace(/[^a-z\d]+/g, '')));
    // "Module 2:" goes on in the next line. "Lesson 4 | Biology" only says where it belongs.
    const PART = /^(?:(?:quarter|markahan)\s+\d\W{0,4})?(?:chapter|lesson|module|unit|lecture|week|topic|aralin|modyul|kabanata)\s*(?:set\s*)?(?:(?:[:#(\s]|no\.)*\d+|[ivx]+\b)/i, bare = (t) => PART.test(t) && /^[\s:.)\u2013\u2014-]*$/.test(t.replace(PART, ''));
    // "Lecture: (3)" is "Lecture 3".
    const joined = (part, rest) => `${part.replace(/[\s:.\u2013\u2014-]+$/, '').replace(/\s*(?:[:#(]|no\.)[:#(\s]*(\d+)\)?$/i, ' $1')}: ${rest}`;
    const whole = (b, i) => { const next = early[i + 1]; return bare(b.text) && next && next.page === b.page && next.type === 'head' && next.text.length > 5 && !PART.test(next.text) && !SCHOOL.test(next.text) ? { text: joined(b.text, next.text) } : b; };
    const lesson = (kinds.size < 2 ? (list) => list : (list) => list.filter((b) => /module|modyul/i.test(b.text) && MODULE_FILE(blocks)))(early.map(whole)).find((b) => PART.test(b.text) && !/^\s*[|/]/.test(b.text.replace(PART, '')) && b.text.length > 14 && b.text.length < 130);
    const heads = blocks.filter((b) => b.type === 'head' && !/^(?:lesson|module|\W*)$/i.test(b.text) && !(SCHOOL.test(b.text) && b.page === first)), main = title || (heads.find((b) => b.title) || heads.find((b) => b.level === Math.min(...heads.map((h) => h.level || 9))) || {}).text || '';
    let best = lesson ? tidy(lesson.text.replace(/^(?:quarter|markahan)\s+\d\s*[-\u2013\u2014:]*\s*/i, '')) : main;
    // A cover can say it without a heading: the name below "Chapter 8" or below the code "ECE560", or "Course title: | Marketing" in a table.
    const below = (fits) => { const i = cover.findIndex((b) => fits(b.text)), next = cover[i + 1]; return i >= 0 && next && next.text.length > 3 && next.text.length < 70 && /^\p{Lu}/u.test(next.text) && !/[.!?:]$|\b(?:19|20)\d\d\b/.test(next.text) && !SCHOOL.test(next.text) && !PART.test(next.text) ? joined(cover[i].text, next.text) : ''; };
    const inTable = () => (blocks.find((b) => b.page === first && b.type === 'row' && b.cells.length === 2 && /^(?:course|subject|module|lesson|unit|topic)\s+(?:title|name)\s*:?$/i.test(b.cells[0]) && b.cells[1].length > 3 && b.cells[1].length < 100) || { cells: [] }).cells[1];
    if (/^\p{Lu}{2,6}[\s-]?\d{2,4}\p{Lu}?$/u.test(best)) best = below((t) => t === best) || best;
    if (!best || SKIP_WHOLE.test(plainTitle(best)) || best.length < 3) best = below(bare) || inTable() || file;
    best = best.replace(/^((?:\S+\s+){3,}?)(?:subject|lecturer|instructor|teacher|professor|(?:prepared|presented|submitted) by)\s*:.*$/i, '$1').trim();
    if (/\p{Lu}{4}/u.test(best) && !/\p{Ll}/u.test(best)) best = quiet(best);
    return { title: best.slice(0, 120), about: [main, lesson && lesson.text, ...cover.map((b) => b.text), file].filter(Boolean) };
  }

  // Many subjects share these words, so they do not tell which one it is.
  const COMMON = /^(?:introduction|general|basic|advanced|fundamentals?|principles?|concepts?|theor(?:y|ies)|applied|stud(?:y|ies)|course|lecture|laboratory|modern|contemporary|with|from|into|mga)$/;
  const plainWords = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]+|\d+/g) || [];

  /** The subject a file belongs to, found by its name in the titles. Null when that is not clear. */
  Isk.matchSubject = function (about, subjects) {
    const lines = about.map(plainWords), scores = subjects.map((s) => {
      const all = plainWords(s.name), own = all.filter((w) => w.length > 3 && !COMMON.test(w) && !/^\d/.test(w));
      if (s.code && about.some((line) => Isk.codeIn(s.code, line.replace(/_/g, ' ')))) return 2;
      if (!all.length) return 0;
      const whole = all.join('').length < 4 ? about.some((line) => new RegExp(`(?:^|[^A-Za-z])${all.join('').toUpperCase()}(?![A-Za-z])`).test(line)) : lines.some((line) => ` ${line.join(' ')} `.includes(` ${all.join(' ')} `));
      if (whole) return 1 + all.join('').length / 100;
      const hits = own.filter((w) => lines.some((line) => line.some((x) => x.startsWith(w.slice(0, Math.max(4, w.length - 3)))))).length;
      return own.length && hits / own.length >= 0.6 ? hits / own.length * 0.9 : 0;
    });
    const top = Math.max(0, ...scores), first = scores.indexOf(top);
    return top && scores.lastIndexOf(top) === first ? subjects[first].id : null;
  };

  /** The heading of a part; one without a name of its own belongs to the heading above it. */
  const topicOf = (part) => (part.title || (LESSON_PART.test(plainTitle(part.raw || '')) ? part.up : '') || '').slice(0, 120);

  const CUE = /\b(?:because|therefore|important|must|main|major|causes?|caused|means|called|known|first|results?|resulted|led|necessary|essential|dahil|kaya|mahalaga|pangunahin|tinatawag)\b/i;
  // These lean on the sentence before them.
  const LEANS = /^(?:it|its|this|these|those|that|they|their|he|she|his|her|him|such|however|therefore|thus|hence|but|and|so|also|then|instead|moreover|furthermore|in addition|for example|for instance|as a result|on the other hand|both|another|others?|ito|ngunit|subalit|gayunman|kaya|dahil dito)\b/i;

  /** The sentences that say most, in their order, up to a share of the words. */
  function best(list, share, names, least = 24) {
    if (share >= 1 || list.length < (least < 24 ? 2 : 3)) return list;
    const most = Math.max(least, list.reduce((n, s) => n + count(s), 0) * share), low = list.map((s) => s.toLowerCase());
    const worth = list.map((s, i) => (i ? 0 : 2.5) + Math.min(2, names.filter((t) => low[i].includes(t)).length) + (CUE.test(s) ? 1 : 0) + (/\d{4}|\d ?%/.test(s) ? 0.8 : 0) - (LEANS.test(s) ? 0.8 : 0) - (count(s) > 42 ? 1.2 : 0) - (count(s) < 7 ? 0.6 : 0) - i * 0.02);
    // "It ..." needs the sentence before it, and "In the second stage, ..." the first one.
    const near = Isk.together(list, most), kept = new Set(), missing = (i, got = new Set()) => { if (got.has(i) || kept.has(i)) return got; got.add(i); if (i && LEANS.test(list[i])) missing(i - 1, got); near[i].forEach((k) => missing(k, got)); return got; };
    let words = 0;
    for (const i of list.map((_, i) => i).sort((a, b) => worth[b] - worth[a])) {
      const need = [...missing(i)], more = need.reduce((n, k) => n + count(list[k]), 0);
      if (words && words + more > most) continue;
      need.forEach((k) => kept.add(k)); words += more;
    }
    return list.filter((_, i) => kept.has(i));
  }

  /**
   * What the lesson says in its own words: "# Topic", "## Part of that topic", paragraphs, and bullets for what is no
   * sentence. Long lessons are cut to the sentences that say most.
   */
  const indent = (level) => '  '.repeat(Math.min(2, level));
  const MOST = 24000; // letters
  function notesOf(parts, cards) {
    const names = cards.map((c) => c.term.toLowerCase()).filter((t) => t.length > 3), tight = parts.reduce((n, p) => n + (p.notes || []).reduce((m, x) => m + count(x.text), 0), 0), size = (p) => p.lines.reduce((n, l) => n + l.length + 1, p.head.length + 4), sizeOf = (list) => list.reduce((n, p) => n + size(p), 0);
    const has = new Set(cards.map((c) => c.topic)), share = tight < 1200 ? 1 : tight < 2600 ? 0.65 : tight < 6000 ? 0.42 : 0.25;
    let all = linesOf(parts, names, share, 24);
    // A long lesson gets shorter everywhere, and never loses its last topics: as much of every paragraph as there is room for.
    if (sizeOf(all) > MOST) {
      let low = 0, high = 1, fits = null;
      for (let n = 0; n < 5; n++) { const x = (low + high) / 2, some = linesOf(parts, names, share * x, 6 + 18 * x); if (sizeOf(some) <= MOST) { fits = some; low = x; } else { high = x; if (!fits) all = some; } }
      all = fits || all;
    }
    let over = sizeOf(all) - MOST;
    if (over > 0) {
      // Still too long: the labels of drawings go first, then points under points, points, and the last sentences, everywhere in turn.
      const share = MOST / sizeOf(all), left = new Map(all.map((p) => [p, Math.max(60, size(p) * share)])), worth = (l) => (/^- (?:[^,]{2,40}, ){2,}[^,]{2,40}$/.test(l) ? 0 : /^ {4}/.test(l) ? 1 : /^ {2}/.test(l) ? 2 : /^- /.test(l) ? 3 : 4);
      while (over > 0 && left.size) {
        const [p] = [...left].reduce((a, b) => (size(b[0]) / b[1] > size(a[0]) / a[1] ? b : a)), before = size(p), low = Math.min(...p.lines.map(worth)), at = p.lines.map((l) => worth(l) === low).lastIndexOf(true), said = low > 3 ? sentences(p.lines[at]) : [];
        if (said.length > 1) p.lines[at] = said.slice(0, -1).join(' '); else if (p.lines.length > 1) { p.lines.splice(at, 1); if (/:$/.test(p.lines[at - 1] || '') && !/^\s*- /.test(p.lines[at] || '')) p.lines.splice(at - 1, 1); } else left.delete(p);
        over -= before - size(p);
      }
    }
    // How deep a heading stands: "Copy rotation" under "Constraints". The title of the whole file is above everything, and counts for nothing.
    const lined = new Map(all.map((p) => [p.part, p])), told = parts.filter((p) => !p.skip && topicOf(p) && (lined.has(p) || has.has(topicOf(p)))), highest = Math.min(...told.map((p) => p.level)), of = told.filter((p) => p.level === highest), title = of.length === 1 && of[0] === told[0] && told.length > 2 ? of[0] : null;
    const deep = (p) => { let up = p.parent; while (up && !told.includes(up)) up = up.parent; return up && up !== title && topicOf(up) !== topicOf(p) ? Math.min(3, deep(up) + 1) : 1; };
    // A part with nothing but terms has its heading there too, when it belongs to another one or stands before one without terms.
    const out = parts.filter((p) => { const next = told[told.indexOf(p) + 1]; return lined.has(p) || (told.find((q) => topicOf(q) === topicOf(p)) === p && (deep(p) > 1 || (next && !has.has(topicOf(next))))); }).map((p) => lined.get(p) || { part: p, head: topicOf(p), lines: [] });
    const text = out.map((p) => [...(p.head ? [`${'#'.repeat(deep(p.part))} ${p.head}`] : []), ...p.lines].join('\n')).join('\n\n');
    return text.length > MOST * 1.02 ? `${text.slice(0, MOST).replace(/\n[^\n]*$/, '')}\n- \u2026` : text;
  }

  /** The lines of every part. Of a paragraph only this `share` of its words, and at least `least` words. */
  function linesOf(parts, names, share, least) {
    const out = [], told = new Set();
    for (const part of parts) {
      const seen = new Set(), lines = [], fresh = (t) => { const key = t.toLowerCase(); if (t.length < 4 || isQuestion(t) || (/\([^()]*$/.test(t) && count(t) < 5) || LINK.test(t.replace(/[.,]+$/, '')) || seen.has(key) || told.has(key)) return false; seen.add(key); if (t.length > 60) told.add(key); return true; }, all = part.notes || [];
      let open = []; // sentences for the next paragraph
      const close = () => {
        const list = best(open, share, names, least);
        open = [];
        for (let i = 0; i < list.length;) { let n = 0, words = 0; while (i + n < list.length && n < 5 && (!n || words + count(list[i + n]) < 100)) words += count(list[i + n++]); if (list.length - i - n === 1 && words < 90) n++; lines.push(list.slice(i, i + n).join(' ')); i += n; }
      };
      for (let i = 0; i < all.length; i++) {
        const { level, text, prose, lead } = all[i], list = sentences(text);
        if (lead) {
          let n = i + 1;
          while (n < all.length && all[n].level > level) n++;
          if (all[i].name && n === i + 1) continue; // all that stood under it became cards
          const kids = all.slice(i + 1, n), head = capital(text.replace(new RegExp(`\\s*[${DASH}:.]+$`), ''));
          // "The system runs many programs: batch systems and time-shared systems."
          if (kids.length > 1 && kids.length < 6 && kids.every((k) => !k.lead && k.level === level + 1 && count(k.text) < 6 && !/[,;:]/.test(k.text)) && fresh(head)) { open.push(`${head}: ${Isk.listing(kids.map((k) => Isk.insideSentence(k.text.replace(/[.\s]+$/, ''))))}.`); i = n - 1; continue; }
          // One point under a line belongs behind it: "Must construct a new PCB: inexpensive".
          if (kids.length === 1 && !kids[0].lead && count(kids[0].text) < 30 && !/^[^:]{2,40}: /.test(kids[0].text) && fresh(head)) { close(); fresh(kids[0].text); lines.push(`${indent(level)}- ${head}: ${Isk.insideSentence(kids[0].text.replace(/[.\s]+$/, ''))}`); i = n - 1; continue; }
          if (kids.length && fresh(head)) { close(); lines.push(level ? `${indent(level)}- ${head}:` : `${head}:`); continue; }
        }
        if ((prose || (!level && list.every(Isk.isSentence)))) {
          // "The equation for this reaction is:" and the picture of an equation: the end is lost, so the beginning says nothing.
          const good = unasked(list).filter((s, n, all) => n < all.length - 1 || /[.!?]["\u201d\u2019')\]]*$/.test(s) || !(n ? LEFT_OPEN : NO_END).test(s.replace(/[\s:;]+$/, ''))).filter(fresh).map((s) => capital(/[.!?]["\u201d\u2019')\]]*$/.test(s) ? s : `${s.replace(/[;,:]$/, '')}.`));
          // Every paragraph of the lesson stays one; bullets that are sentences grow together.
          if (prose) close();
          open.push(...good);
          if (prose) close();
          continue;
        }
        close();
        const short = list.length < 3 ? tidy(text) : tidy(best(list, Math.min(share, 0.7), names).join(' '));
        if (fresh(short)) lines.push(`${indent(level)}- ${capital(short)}`);
      }
      close();
      // Single words out of a drawing fill a line, not a page.
      const word = (l) => /^- /.test(l || '') && count(l) < 5 && !/[.:!]$/.test(l);
      for (let i = 0; i < lines.length; i++) { let n = i; while (word(lines[n])) n++; if (n > i && /:$/.test(lines[i - 1] || '')) i = n; else if (n - i > 2) { const words = lines.slice(i, n).map((l) => l.slice(2)); lines.splice(i, n - i, ...(Isk.isTorn(words) ? [] : [`- ${words.join(', ')}`])); } }
      while (/:$/.test(lines[lines.length - 1] || '')) lines.pop(); // what followed it became a card, or was a picture
      const [only] = part.blocks;
      if (part.blocks.length === 1 && only.type === 'text' && count(only.text) < 4 && !/[.!:]$/.test(only.text)) continue;
      if (lines.length) out.push({ part, head: topicOf(part), lines });
    }
    return out;
  }
})(globalThis.Isk = globalThis.Isk || {});
