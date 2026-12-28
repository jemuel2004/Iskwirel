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
  const capital = (s) => (/^[\p{Ll}]+(?=[\s,.;:)-]|$)/u.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

  /* ------------------------------------------------------------------ */
  /* Words that tell what a line is for                                  */
  /* ------------------------------------------------------------------ */

  // Whole headings that hold nothing to memorize ...
  const SKIP_WHOLE = new RegExp(`^(?:the |our |mga |ang )?(?:${[
    'assessment', 'answers?(?: key)?', 'key to correction', 'references?(?: list)?', 'bibliography', 'works cited', 'sources?', 'credits', '(?:table of )?contents', '(?:course |lesson |lecture |topic |chapter )?outline', 'agenda', 'topics?(?: covered| for today)?', '(?:topic|lesson|course) overview',
    'thank ?you(?: very much| for listening| so much)?', 'thanks', '(?:any )?questions?', 'q ?& ?a', '(?:short |pop |long )?quiz(?: time)?', 'test yourself', 'check your understanding', 'seat ?work', 'assignments?', 'home ?work', 'exercises?', 'discussion', 'reflection', 'practice', 'end', 'the end', 'introductory message', 'acknowledge?ments?', 'readings?', '(?:further|suggested|recommended) readings?', 'instructions?', 'directions?', 'rubrics?', 'grading(?: system)?', 'syllabus', 'announcements?', 'prayer', 'energizer', 'ice ?breaker', 'activit(?:y|ies)', 'credits page', 'legend', 'schedule', '.*office hours', '.* staff', '.*\\bgrading (?:policy|system|criteria|scheme)', '(?:lecture|class|course|weekly) (?:schedule|plan)', '(?:other |course |class )?logistics', 'tests?', '(?:midterm|final|major) exams?',
    'layunin(?: sa pagkatuto| ng aralin)?', '(?:oryentasyon|gabay) sa .*', 'rubrik.*', 'sanggunian', 'gawain', 'pagsasanay', 'pagsusulit', 'takdang[- ]aralin', 'tanong', 'kasagutan', 'nilalaman', 'salamat', 'maraming salamat(?: po)?', 'panuto', 'pagtataya', 'pagninilay', 'panalangin', 'wakas'].join('|')})$`, 'i');
  // ... or that start like this.
  const SKIP_START = new RegExp(`^(?:${[
    '(?:[\\w-]+ ){0,3}(?:learning |course |lesson |module |intended )(?:objectives?|outcomes?|competenc(?:y|ies)|targets?|goals?)\\b', 'objectives?(?::| of (?:the|this) |$)', 'what (?:you.ll|you will|we.ll|will you|i need to) (?:learn|know|do)', 'what i (?:know|can do)', 'what.?s (?:in|new|more)$', 'activity\\b\\s*(?:\\d|#|:|no)', '(?:quiz|exercise|assignment|worksheet|drill|seat ?work|problem set)\\s*(?:\\d|#|:|no)', '(?:pre|post)-? ?(?:test|assessment)', '(?:practice|review|guide|discussion|essay|sample|study) (?:questions?|problems?|exercises?|test)', 'additional activit', '(?:class|individual|pair|home|enrichment|learning|group) (?:work|activit|task|discussion)', 'let.?s (?:try|practi[cs]e|play|do|check|review)', 'for inquiries', 'development team', 'about (?:the|this) (?:author|module|course|instructor)', 'printed in the', '(?:first|second|third|revised) edition', 'copyright', 'course (?:requirements|syllabus|description|polic|logistics|schedule|info|grading|staff|materials|guide)', 'grading (?:polic|system|criteria)', 'class (?:rules|polic|schedule)', 'house rules', 'how to use', 'list of (?:figures|tables)',
    '(?:alamin|subukin|balikan|tuklasin|pagyamanin|isagawa|tayahin)$', 'karagdagang gawain', 'susi sa pagwawasto', 'talaan ng nilalaman', 'paunang (?:salita|pagtataya)', 'panimulang (?:mensahe|pagtataya)', 'gabay sa', 'bumubuo sa', 'para sa (?:tagapag|mag-aaral)', 'mga (?:layunin|gawain|sanggunian|tanong)'].join('|')})`, 'i');
  // The parts of a DepEd module. The lesson itself is in "What is It" and "What I Have Learned".
  const MODULE = /^(?:what i need to know|what i know|what.?s in|what.?s new|what is it|what.?s more|what i have learned|what i can do|assessment|additional activities|answer key|alamin|subukin|balikan|tuklasin|suriin|pagyamanin|isaisip|isagawa|tayahin|karagdagang gawain|susi sa pagwawasto)$/i;
  const LESSON_PART = /^(?:what is it|what i have learned|suriin|isaisip)$/i;

  // Words that never name a thing to remember.
  const NOT_TERM = /^(?:notes?|n\.?b|tips?|reminders?|remember|recall|e\.?g|i\.?e|ex|sources?|references?|page|date|name|section|teacher|instructor|professor|prof|reporters?|members|group|leader|(?:prepared|presented|submitted|reported|adapted|written|edited|compiled) (?:by|to|from)|subject|course(?: code| title)?|topic|title|lessons?|chapter|unit|module|slide|figure|fig|table|image|photos?|pictures?|video|link|url|https?|e-?mail|website|time|duration|materials?|directions?|instructions?|procedures?|questions?|answers?|[qa]|ans|objectives?|true|false|yes|no|panuto|paalala|tandaan|pinagkunan|inihanda ni|guro|pangalan|petsa|tanong|sagot|introduction|background|overview|summary|conclusion|recap|introduksiyon|panimula|pangwakas|buod|konklusyon|\d+ ?(?:pts?|points?|puntos|%)|activity|others?|etc|writers?|editors?|reviewers?|illustrators?|home ?works?|programming assignments?|midterms?|final(?: exam)?s?|prelims?|office hours|.* office hours|attendance|slides|week \d.*|layout artist|management team|e-?mail address|(?:office|mailing|home|web|school) address|telephone|telefax|fax|tel|mobile|(?:contact|telephone|mobile|phone|tel) ?(?:no|numbers?|information|details)?|elective|(?:pre|co)-?requisites?|time (?:allotment|frame)|grade(?: level)?|semester|quarter|(?:school|academic) year|learning area|delivery mode|mode of delivery|publisher|isbn)$/i;
  const NUMBERED = /^(?:lecture|figure|fig\.?|table|slide|page|activity|exercise|question|item|chapter|lesson|module|unit|week|part|quarter|semester|grading|session|day|markahan|aralin|modyul|kabanata|gawain|pahina)\s*(?:no\.?\s*)?(?:\d+(?:[.-]\d+)*|[ivx]+)$/i;
  const LABEL = /^(?:definitions?|meaning|description|functions?|purposes?|uses?|roles?|locations?|structure|composition|characteristics?|features?|properties|examples?|types?|kinds?|causes?|effects?|(?:signs? and )?symptoms?|signs?|treatments?|management|diagnosis|prevention|advantages?|disadvantages?|benefits?|limitations?|formulas?|units?|symbols?|importance|significance|parts?|steps?|goals?|aims?|results?|origin|history|problems?|(?:possible )?solutions?|issues?|operations?|ideas?|remarks?|methods?|dis ?adv|adv|suliranin|solusyon|kahulugan|katangian|gamit|tungkulin|sanhi|bunga|epekto|(?:mga )?(?:uri|halimbawa|bahagi)|kahalagahan|simbolo)$/i;
  const MEANS_ITSELF = /^(?:definitions?|meaning|description|kahulugan)$/i;
  const EXAMPLES = /^(?:examples?|ex|e\.?g|(?:mga )?halimbawa)$/i;
  const PRONOUN = /^(?:there|it|its|this|that|these|those|he|she|they|we|you|your|our|their|his|her|i(?![/-])|my|here|what|which|who|whom|when|where|why|how|some|many|most|much|all|both|each|every|one|none|another|other|others|if|because|although|while|since|and|but|or|so|then|thus|also|however|therefore|in|on|at|by|for|from|with|to|as|after|before|during|let|see|not|no|ito|ito'y|siya|sila|iyon|iyan|dito|doon|kung|dahil|kapag|sapagkat|ngunit|at|sa|bilang|ayon|mula|kaya|gayundin|samantala\w*|habang|subalit|datapwat|gayunman|upang|nang|noong|ilan|iba|isa|lahat|bawat|una|ikalawa|huli|ako|ikaw|tayo|kami)\b/i;
  const VERBISH = /\b(?:is|are|was|were|be|been|has|have|had|can|could|will|would|should|must|may|might|do|does|did|cannot|don't|ay)\b/i;
  const ORDER = /^(?:describe|explain|identify|define|discuss|analy[sz]e|compare|enumerate|list|state|give|differentiate|determine|demonstrate|appreciate|recognize|understand|know|apply|evaluate|create|write|read|draw|answer|choose|fill|match|complete|solve|show|use|make|name|label|observe|watch|click|visit|submit|bring|think|imagine|consider|remember|nauunawaan|naipaliliwanag|natutukoy|nakikilala|naiisa-isa|nasusuri|natatalakay|makapag\w*|basahin|isulat|sagutin|piliin|gumawa|ilarawan)\b/i;

  // "invoked very often", "used for": the start of a sentence, not a name.
  const HALF = /^\p{L}+(?:ed|es|ing)\s+(?:very|by|in|to|for|with|from|as|on|at|when|the|an?)\b|\b(?:that|which|there|whose|because|while|when)\b/iu;
  // Lines of a program are no terms either: "flag[i]", "var choosing", "until false", "turn = 0".
  const CODE = /\[[\w.+-]*\]|\w=\w|\s[=!<>]+\??\s|^(?:var|repeat|until|begin|end|else|while|region|void|int|return|if|for|do) \S+$|^(?:repeat|until|begin|end|else|void|var)$|^var\b|\d ?%/i;
  /** A name for something: short, not a sentence, not an order. */
  const isTerm = (s) => s.length > 1 && s.length <= 70 && count(s) <= 8 && /\p{L}|\d{4}/u.test(s) && !/[?!]$/.test(s) && (s.split('(').length === s.split(')').length)
    && !NOT_TERM.test(s) && !NUMBERED.test(s) && !PRONOUN.test(s) && !VERBISH.test(s) && !HALF.test(s) && !CODE.test(s) && !Isk.isStatement(s) && !/[_{}<>\\|]|:\/\/|www\.|@/.test(s) && !/\b(?:include|includes|following|namely|the|of|and|or|a|an|to|ang|ng|mga|sa|na)$/i.test(s);

  /* ------------------------------------------------------------------ */
  /* Cleaning                                                            */
  /* ------------------------------------------------------------------ */

  const MARK = /^(?:[\u2022\u2023\u25e6\u2043\u2219\u25aa\u25ab\u25cf\u25cb\u25a0\u25a1\u25ba\u25b6\u25b8\u25c6\u25c7\u2756\u27a2\u27a4\u2714\u2713\u2192\u00b7\u00a7\u203a\ue000-\uf8ff*]+\s*|[-\u2013\u2014]\s+)/;
  const COUNTED = /^\(?(?:\d{1,2}|[a-zA-Z]|[ivxIVX]{2,4})[.)]\s+/;
  const BEFORE = /^(?:chapter|lesson|module|unit|topic|week|part|section|lecture(?: set)?|aralin|modyul|kabanata|paksa|yunit)\s+(?:\d+(?:\.\d+)*|[ivx]+)\s*[-\u2013\u2014:.|]*\s*/i;

  /** "Chapter 3: Cell Division (cont.)" -> "Cell Division". */
  function plainTitle(s) {
    let t = tidy(s).replace(/\s*[([]?\s*\b(?:cont(?:inued|inuation|'?d)?|ctd|karugtong)\b\.*\s*[)\]]?\s*$/i, '').replace(/\s*[-\u2013\u2014]?\s*\(?\d{1,2}\s*(?:\/|of)\s*\d{1,2}\)?$/, '').replace(/\s*\(\d{1,2}\)$/, '');
    for (let was = ''; was !== t;) { was = t; t = t.replace(COUNTED, '').replace(BEFORE, '').replace(/^\d{1,2}(?:\.\d{1,2})+\.?\s+/, ''); }
    t = tidy(t.replace(/[\s:;,.\-\u2013\u2014]+$/, ''));
    // Shouted headings are written down quietly.
    if (/\p{Lu}{3}/u.test(t) && !/\p{Ll}/u.test(t) && (count(t) > 1 || t.length > 6)) t = quiet(t);
    return t || tidy(s);
  }
  const SMALL = /^(?:of|the|and|or|in|on|at|to|for|from|by|with|a|an|as|vs|ng|sa|ang|mga|na|at|ay|ni|de|del|la|y)$/i;
  const quiet = (s) => s.split(' ').map((w, i) => (i && SMALL.test(w) ? w.toLowerCase() : /^[(]?[IVX]+[).:]?$/.test(w) || (/^\W*[A-Z]{2,5}\W*$/.test(w) && !/[AEIOU]/.test(w.slice(1))) ? w : w.replace(/\p{L}+/gu, (x, at) => (at && w[at - 1] !== '-' && w[at - 1] !== '(' && w[at - 1] !== '/' ? x.toLowerCase() : x[0] + x.slice(1).toLowerCase())))).join(' ');

  /** The name on the front of a card: no article, no bullet, no quotes around it. */
  function plainTerm(s) {
    let t = tidy(s).replace(MARK, '').replace(COUNTED, '').replace(new RegExp(`^[\\s"'\u201c\u201d\u2018\u2019*${DASH}:]+|[\\s"'\u201c\u201d\u2018\u2019*${DASH}:;,=]+$`, 'g'), '');
    if (!/\.\w/.test(t)) t = t.replace(/\.$/, '');
    t = t.replace(/^(?:e\.g|i\.e|hal)\.,?\s*/i, '');
    if ((t.match(/["\u201c]/g) || []).length !== (t.match(/["\u201d]/g) || []).length || /^[^\u201c"]*\u201d/.test(t)) t = t.replace(/["\u201c\u201d]/g, '');
    t = t.replace(/^(?:the|an?|ang|si)\s+(?=\S)/i, '');
    if (/^[\p{Lu}\s-]{7,}$/u.test(t) && count(t) > 1) t = quiet(t);
    return capital(t);
  }

  const SHORT = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|vs|etc|e\.g|i\.e|Fig|No|Vol|al|Gen|Gov|Sen|Rep|Atty|Engr|Bldg|Ave|Mt|Ft|Dept|Inc|Ltd|Corp|approx|cf|ca|pp|Ph\.D|U\.S|a\.m|p\.m)|\b\p{Lu})\.$/u;

  /** A paragraph in sentences. "Dr. Rizal" and "U.S. law" stay whole. */
  function sentences(text) {
    const out = [];
    for (const part of text.match(/[^.!?]+(?:[.!?]+["\u201d\u2019')\]]*(?=\s|$)|[.!?]+|$)/g) || [text]) {
      const last = out[out.length - 1];
      if (last !== undefined && (!/[.!?]["\u201d\u2019')\]]*$/.test(last) || SHORT.test(last) || !/^\s+["\u201c\u2018'(]?[\p{Lu}\d]/u.test(part))) out[out.length - 1] += part; else out.push(part);
    }
    return out.map(tidy).filter(Boolean);
  }

  /** "basic unit of CPU use; it consists of:" without its open end. */
  const closed = (s) => s.replace(/(?:[;,.]\s*|\s+(?=(?:it|they|which) ))[^;,.:]{0,60}:$/, '').replace(/\s*[;:]\s*$/, '');

  /** The back of a card: the first sentence, and more while it stays short. */
  function plainMeaning(s, most = 280) {
    let t = tidy(s).replace(new RegExp(`^[${DASH}:=\\s]+`), '');
    const list = sentences(t);
    t = list[0] || '';
    for (const next of list.slice(1)) { if (t.length + next.length > most || /\?$|_{3}/.test(next)) break; t += ` ${next}`; }
    if (t.length > 600) t = `${t.slice(0, 600).replace(/\s+\S*$/, '')}\u2026`;
    // A semicolon would make the quiz think this is a list to enumerate.
    t = closed(t).replace(/\s*;\s*/g, ', ');
    return capital(sentences(t).length === 1 ? t.replace(/([^.])\.$/, '$1').replace(/,$/, '') : t);
  }

  /* ------------------------------------------------------------------ */
  /* One line at a time                                                  */
  /* ------------------------------------------------------------------ */

  /** "Term - meaning", "Term: meaning", or a bold start with its meaning after it. */
  function pairOf(b) {
    const t = b.text;
    if (b.lead) {
      const at = t.indexOf(b.lead), rest = at >= 0 ? t.slice(at + b.lead.length).trim() : '', sign = new RegExp(`^[${DASH}:=]\\s*(.+)`).exec(rest), term = plainTerm(b.lead);
      if (at === 0 && rest && isTerm(term) && (sign || new RegExp(`[${DASH}:=]$`).test(b.lead))) return { term, meaning: sign ? sign[1] : rest, sure: true };
    }
    const signs = new RegExp(`\\s+[${DASH}=]{1,2}\\s+|\\s*:\\s+|\\s*(?:->|=>|\u2192)\\s*|(?=[^\\d\\s(])[\u2013\u2014](?=\\p{L})`, 'gu');
    for (let m; (m = signs.exec(t));) {
      if (m.index > 80) break;
      if (!m[0].length) { signs.lastIndex++; continue; }
      const raw = t.slice(0, m.index), term = plainTerm(raw), meaning = t.slice(m.index + m[0].length).trim();
      if (raw.split('(').length !== raw.split(')').length || (/^(?:an?|the)\s/i.test(raw) && count(raw) > 5)) continue;
      if (!meaning || !(isTerm(term) || LABEL.test(term) || EXAMPLES.test(term))) return null;
      return { term, meaning, sure: true };
    }
    return null;
  }

  const DETERMINED = '(?:an?|the|any|one|some|another|those|when|where|how)\\b';
  const KNOWN = '(?:used|made|composed|located|found|caused|considered|characteri[sz]ed|responsible|defined|known|formed|divided|based|concerned|part|part of|capable)\\b';
  const VERB = '(?:refers? to|means?|consists? of|occurs?|happens?|takes? place|describes?|involves?|deals? with|focus(?:es)? on|stud(?:y|ies)|stands? for|represents?|contains?|includes?|comprises?|allows?|enables?|provides?|produces?|controls?|measures?|states? that|says? that|holds? that|suggests? that|proposes? that|aims? to|helps?|serves? as|acts? as|causes?|results? (?:in|from)|begins? when|requires?|carr(?:y|ies)|protects?|stores?|transports?|converts?)';
  const IS = new RegExp(`^((?:The |An? )?[\\p{L}\\p{N}"\u201c][^.,;:?!]{0,68}?)\\s+(is|are|was|were)\\s+(?:also |usually |generally |basically |simply |actually )?((?:${DETERMINED}|${KNOWN}|(?!(?:just|only|very|still|now|then|always|never|able|likely|due|more|less|so|too)\\b)(?:[\\p{Ll}-]+ ){1,5}(?:that|which|who|of|used|where|in which)\\b)[\\s\\S]{8,})$`, 'u');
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
  const VAGUE = /^(?:present|current|main|major|most|first|second|third|last|next|other|same|following|previous|different|important|common|scope|idea|result|reason|problem|answer|number|amount|members?|people|person|students?|teachers?|author|difference|word|term|name|letter|sentence|statement|picture|diagram|process|language|lesson|module|chapter|activity|example|way|thing|part|parts|rest|time|day|year|work|use|user|only|good|bad|new|old|right|best)\b(?!\s+(?:of|and)\s+\p{L}{4,}\s+\p{L})/iu;
  const goodName = (t) => isTerm(t) && count(t) <= 6 && !VAGUE.test(t);

  /** What a sentence says a thing is: { term, meaning }. */
  function meaningIn(s) {
    if (/[?_]{2}|\?$/.test(s) || s.length < 20) return null;
    let m = s.match(AIM);
    if (m) return { term: capital(`${m[1].toLowerCase()} of ${m[2]}`), meaning: m[3], sure: true };
    for (const [re, a, b] of TAWAG) { m = s.match(re); if (m && goodName(plainTerm(m[a]))) return { term: plainTerm(m[a]), meaning: m[b], sure: true }; }
    m = s.match(AY);
    if (m && goodName(plainTerm(m[1]))) return { term: plainTerm(m[1]), meaning: m[2].replace(/^tumutukoy (?:ito )?sa\s+/i, ''), sure: true };
    m = s.match(CALLED);
    if (m && !PRONOUN.test(m[1]) && goodName(plainTerm(m[2])) && !VERBISH.test(m[1])) return { term: plainTerm(m[2]), meaning: m[1], sure: true };
    m = s.match(IS);
    if (m && goodName(plainTerm(m[1])) && !/^(?:one (?:of|way|reason)|some of|the (?:same|reason|result|most|best|first|only|main)\b)/i.test(m[3])) return { term: plainTerm(m[1]), meaning: m[3].replace(/^(?:defined|known) as\s+/i, ''), sure: new RegExp(`^(?:an?|the|any|when|defined)\\b`, 'i').test(m[3]) };
    m = s.match(DOES);
    if (m && goodName(plainTerm(m[1])) && !/^\p{Ll}/u.test(m[1]) && !VERBISH.test(m[1])) return { term: plainTerm(m[1]), meaning: /^(?:refers? to|means?)$/.test(m[2]) ? m[3] : `${m[2]} ${m[3]}`, sure: /^(?:refers? to|means?|occurs?|happens?|states? that|stands? for)$/.test(m[2]) };
    m = s.match(PERSON);
    if (m && count(m[1]) > 1 && isTerm(tidy(m[1])) && !/[\u2019']s$/.test(m[1]) && !VAGUE.test(m[1].replace(/^The /, '')) && !/^(?:The|In|On|At|By)\b/.test(m[1])) return { term: tidy(m[1]), meaning: m[2].replace(/^(?:also|first|later|then) /, '').replace(/^(?:is|was) (?=(?:an?|the)\b)/, ''), sure: true, person: true };
    return null;
  }

  /** A bold word that starts a sentence is what the sentence is about. */
  function boldIn(s, bolds) {
    const t = s.replace(/^(?:the|an?|ang)\s+/i, ''), word = bolds.find((w) => t.toLowerCase().startsWith(w.toLowerCase()) && isTerm(plainTerm(w))), rest = word && !/^\p{L}/u.test(t.slice(word.length)) ? t.slice(word.length).trim() : '';
    return /^\p{Ll}/u.test(rest) && count(rest) > 3 && !/^(?:and|or|of|in|at|ng|sa|na)\b/i.test(rest) ? { term: plainTerm(word), meaning: rest.replace(/^(?:is|are|was|were|ay)\s+(?!not\b|hindi\b)/iu, ''), sure: true } : null;
  }

  /** Names explained in passing: "the Katipunan, a secret society that ...", "a code of conduct called the Kartilya". */
  function asides(s) {
    const out = [];
    for (const { 1: name, 2: what, 4: after, index } of s.matchAll(WHO_IS)) if (!(count(name) < 2 && /\b(?:in|at|near|from|to|of)\s*(?:the\s*)?$/i.test(s.slice(0, index + 1))) && !/^,?\s*(?:and|or|at)\b/i.test(after.replace(/^[,.;]\s*/, '')) && !PRONOUN.test(name) && count(what) > 3 && !/^the (?:\p{Lu}\S* ?)+$/u.test(what)) out.push({ term: plainTerm(name), meaning: what });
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
    for (const m of text.matchAll(/\b([A-Z]{2,7})\s*\(((?:\p{Lu}[\p{L}-]+)(?:\s+(?:of|the|and|for|in|on|ng|sa|at|\p{Lu}[\p{L}-]+)){1,7})\)/gu)) if (fits(m[2], m[1])) out.push({ term: m[1], meaning: m[2] });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* The whole file                                                      */
  /* ------------------------------------------------------------------ */

  /** Who made it, where a picture is from, how to reach the teacher: not part of the lesson. */
  const CREDIT = /^(?:(?:prepared|presented|submitted|reported|adapted|retrieved|compiled|(?:image|photo|picture|figure)s?|sources?|credits?|copyright)(?:\s*:|\s+(?:by|to|for|from|on|courtesy|credits?|sources?|\d{4})\b|\s*$)|(?:inihanda|iniulat|ipinasa)\s+(?:ni|nina|kay|para)\b|(?:pinagkunan|instructor|professor|telephone|telefax|tel|(?:e-?mail|office|mailing) address|contact (?:no|numbers?|us|details)|consultation hours)\s*(?:[:.]|$)|prof\.|\u00a9).{0,110}$/i;
  const isQuestion = (t) => /\?\s*$/.test(t) || /_{3,}|\.{6,}/.test(t);
  const PROGRAM = /^\w+ ?\(\)\W*$|:=|==|!=|[{};]\s*$|^(?:int|void|var|char|float|double|while|for|repeat|until|begin|end|else|if|do|wait|signal)\b.{0,60}[;({=\]]\s*$|^(?:var|repeat|until|begin|end)\b/;
  const FOREWORD = /^(?:what you.?ll learn|(?:in this|by the end of this|at the end of (?:this|the)|after (?:this|studying this)) (?:lesson|module|chapter|unit|section|topic|lecture)|you (?:will|should) (?:learn|be able)|students? (?:will|should) (?:be able|learn)|for more information|see (?:also|page|figure|table)\b)/i;
  const junk = (t) => !/\p{L}{3}/u.test(t) || PROGRAM.test(t) || FOREWORD.test(t) || /^(?:https?:|www\.)\S+$|^\S+@\S+$/.test(t) || CREDIT.test(t) || /https?:\/\/|\u00a9|all rights reserved|\S@\w+\.\w|adapted from|slides? (?:courtesy|from|by)\b/i.test(t) || /^(?:[Ff]rom|[Cc]ourtesy|[Cc]redits?:?) \p{Lu}.{0,46}$/u.test(t) || /^from \p{Lu}.{0,120}\b(?:edition|slides|course|et al|press)\b/iu.test(t)
    || (t.match(/[{}=;<>[\]|\\/*#]/g) || []).length > Math.max(2, t.length * 0.08);

  /** Bullets typed by hand become real ones; quiz items, links and texts that are on every slide go. */
  function prepare(blocks) {
    const pages = new Set(blocks.map((b) => b.page)).size, times = new Map();
    for (const b of blocks) if (b.text && !b.title) times.set(b.text, (times.get(b.text) || new Set()).add(b.page));
    const list = [];
    for (const b of blocks) {
      if (b.type === 'row') { list.push({ ...b, cells: b.cells.map(tidy) }); continue; }
      let text = tidy(b.text), type = b.type, marker = b.marker || '';
      if (!text || (pages > 4 && !b.title && times.get(b.text).size > Math.max(3, pages * 0.3))) continue;
      if (type !== 'head') for (const re of [MARK, COUNTED]) { const m = text.match(re); if (m && (re === MARK || /^\(?(?:\d|[a-dA-DiI][.)])/.test(m[0])) && text.length > m[0].length) { type = 'item'; marker = marker || tidy(m[0]); text = text.slice(m[0].length); } }
      list.push({ ...b, text: tidy(text), type, marker });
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
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.type === 'head' || b.type === 'row') { out.push(b); continue; }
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
      if (!junk(b.text)) out.push(b);
    }
    return out;
  }

  const TELLS = /^\p{Lu}[^.:;]{2,40}?(?:\s[-\u2013\u2014]\s|:\s)(?:the|an?|ang|isang|\p{Ll}{3,})(?:\s\S+){3,}/u;
  /** The file in parts, each under its heading. Parts that hold no lesson are marked. */
  function partsOf(blocks) {
    const module = MODULE_FILE(blocks), parts = [];
    let part = { title: '', raw: '', level: 0, blocks: [], skip: module }, shut = null, path = [];
    parts.push(part);
    for (const b of blocks) {
      if (b.type !== 'head') { part.blocks.push(b); continue; }
      const title = plainTitle(b.text), level = b.level || 1;
      if (/^(?:lesson|aralin|chapter|module|modyul|kabanata|unit|\W*)$/i.test(title)) continue;
      if (b.title && part.slide && part.title.toLowerCase() === title.toLowerCase()) continue; // "(cont.)"
      if (shut !== null && (module ? MODULE.test(title) || BEFORE.test(b.text) : b.title || level <= shut)) shut = null;
      const skip = shut !== null || SKIP_WHOLE.test(title) || SKIP_START.test(title);
      if (skip && shut === null) shut = b.title ? null : level;
      if (module && MODULE.test(title)) parts.forEach((p) => { if (!p.seen && p.before === undefined) p.before = true; });
      path = path.filter((p) => p.level < level);
      part = { title: LESSON_PART.test(title) ? '' : title, raw: b.text, level, slide: Boolean(b.title), blocks: [], skip, up: path.length ? path[path.length - 1].title : '', first: parts.length === 1 };
      path.push({ level, title: part.title });
      parts.push(part);
    }
    // A title with a few short lines under it is the cover, unless one of them teaches something: a whole sentence, or "Diffusion - the movement of ...".
    const cover = parts.find((p) => p.raw), lines = cover ? cover.blocks.filter((b) => b.type !== 'row') : [], teaches = (t) => (/[.!]$/.test(t) && count(t) > 6 && Isk.isSentence(t)) || TELLS.test(t);
    if (cover && parts.length > 2 && lines.length < 7 && lines.length === cover.blocks.length && lines.every((b) => b.text.length < 90 && !(b.type === 'item' && lines.length > 1 && cover.slide) && !/\s(?:is|are|refers? to|ay)\s/.test(b.text) && !teaches(b.text))) cover.skip = true;
    // In a module everything before its first part is the cover and the credits.
    if (module) { const at = parts.findIndex((p) => MODULE.test(plainTitle(p.raw))); parts.slice(0, Math.max(0, at)).forEach((p) => { p.skip = true; }); }
    return parts;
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
  const dates = (items) => items.filter((t) => DATE.test(t)).length > items.length / 2;
  const LIST_HEAD = /(?:s|\d|mga .*|uri.*|elemento.*|bahagi.*|hakbang.*|katangian.*)$/i;

  Isk.makeReviewer = function ({ title = '', blocks = [] }, fileName = '') {
    const done = new Set(); // sentences that already gave a card
    let here = ''; // the topic that is being read
    const parts = partsOf(prepare(blocks)), cards = [], byTerm = new Map(), whole = parts.filter((p) => !p.skip).flatMap((p) => [p.title, ...p.blocks.map((b) => b.text || (b.cells || []).join(' '))]).join('\n');
    const same = (t) => plainTitle(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), names = new Set(parts.map((p) => same(p.title)));

    /** Adds a card. The same term twice keeps the better meaning. */
    const add = (term, meaning, weight = 2, given = null) => {
      const front = plainTerm(term).slice(0, 200), key = front.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), others = given && given.filter((t) => same(t) !== key), list = others && others.length > 1 ? others : null, back = list ? list.join('; ') : plainMeaning(given ? others[0] || '' : meaning);
      if (!key || back.length < 2 || back.toLowerCase() === front.toLowerCase()) return null;
      const twin = byTerm.get(key) || byTerm.get(key.replace(/s$/, '')) || byTerm.get(`${key}s`);
      if (twin) { if (weight > twin.weight || (weight === twin.weight && twin.meaning.length < 24 && back.length > twin.meaning.length && !list)) Object.assign(twin, { meaning: back, weight, list: Boolean(list) }); return twin; }
      const card = { term: front, meaning: back.slice(0, 1000), topic: here, weight, list: Boolean(list), n: cards.length };
      cards.push(card); byTerm.set(key, card);
      return card;
    };

    const outlineOnly = (items) => items.length > 2 && items.filter((t) => names.has(same(t))).length > items.length * 0.4;
    const itemName = (node) => { const p = pairOf(node); return tidy((p ? p.term : node.text).replace(new RegExp(`[\\s;,.:${DASH}]+$`), '')); };
    /** A whole sentence about something else, so not what the heading above it means. */
    const tells = (s) => { const start = s.split(/\s(?:that|which|who|how|where|when|whose|used|in which|by which)\s/i)[0], early = s.split(/\s(?:of|for|in|by|from|to|that|which|who|ng|sa|na)\s/i)[0].toLowerCase(); return ACTS.test(start) || cards.some((c) => c.term.length > 6 && early.includes(c.term.toLowerCase())); };

    for (const part of parts) {
      part.notes = [];
      if (part.skip) continue;
      here = topicOf(part);
      const topic = askedFor(part.title), top = treeOf(part.blocks);
      readTables(part, topic);
      const nodes = top.filter((n) => n.type !== 'row');
      let previous = null;

      const read = (node, parent, first, depth = 0) => {
        const text = node.text, pair = pairOf(node);
        let used = false, told = false;
        if (pair && EXAMPLES.test(pair.term)) {
          if (previous && !previous.list && !/examples?:/i.test(previous.meaning) && previous.meaning.length < 200) { previous.meaning = `${previous.meaning.replace(/\.?$/, '.')} Examples: ${plainMeaning(pair.meaning)}`; used = true; } else if (parent && isTerm(plainTerm(parent))) used = Boolean(add(`${plainTerm(parent)} (examples)`, pair.meaning, 1));
        } else if (pair && LABEL.test(pair.term) && !/^(?:causes?|effects?|results?|signs?|units?)$/i.test(pair.term) && parent && isTerm(plainTerm(parent))) {
          previous = add(MEANS_ITSELF.test(pair.term) ? parent : `${plainTerm(parent)} (${pair.term.toLowerCase()})`, pair.meaning, 3); used = Boolean(previous);
        } else if (pair && !NOT_TERM.test(pair.term)) {
          const step = /^(?:step|phase|stage|level|rule|principle|law|hakbang|antas|yugto)\s*(?:\d+|[ivx]+)$/i.test(pair.term);
          previous = add(step && topic ? `${topic}, ${pair.term.toLowerCase()}` : pair.term, pair.meaning, 3); used = Boolean(previous);
          const more = sentences(pair.meaning).join(' ').slice(plainMeaning(pair.meaning).length).trim();
          if (used && more.length > 60) part.notes.push({ level: 0, text: capital(more.replace(/^[^\p{L}\p{N}"\u201c(]+/u, '')), prose: true });
        } else if (!node.kids.length) {
          const all = sentences(text).flatMap((s) => { const two = s.split(/;\s+/); return two.length > 1 && two.every((c) => VERBISH.test(c) && count(c) > 4) ? two.map(capital) : [s]; }), bolds = [node.lead, ...(node.marks || [])].filter(Boolean), loose = [];
          let last = null, taken = 0;
          all.forEach((s, i) => {
            const found = boldIn(s, bolds) || meaningIn(s), theirs = s.match(/^(?:its|their|his|her) (\p{Ll}[\p{L} ]{3,40}?) (?:is|are|was|were) (?:called|known as) (?:the )?([^.,;:]{2,50})\.?$/iu), before = taken;
            if (theirs && previous && goodName(plainTerm(theirs[2]))) { add(theirs[2], `${theirs[1]} of ${previous.the ? 'the ' : ''}${previous.term}`, 3); taken++; } else if (found && (found.sure || (topic && found.term.toLowerCase() === topic.toLowerCase()) || (node.marks || []).some((w) => plainTerm(w).toLowerCase() === found.term.toLowerCase()) || often(found.term))) { last = add(found.term, found.meaning, found.sure ? 3 : 2); if (last && /^the /i.test(s)) last.the = true; previous = last || previous; taken++; } else if (last && !last.list && /^(?:it|he|she|this|these|they|ito|siya)\b/i.test(s) && !isQuestion(s) && last.meaning.length + s.length < 230 && last.weight < 4) { last.meaning = `${last.meaning.replace(/\.?$/, '.')} ${s}`; taken++; } else if (/^(?:this|it|they|these) (?:is|are) (?:called|known as)\s/i.test(s) && i) { const m = s.match(/(?:called|known as)\s+(?:the |an? )?([^.,;:]{2,50})/i); if (m && goodName(plainTerm(m[1]))) { add(m[1], all[i - 1], 2); taken++; } last = null; } else last = null;
            for (const a of asides(s)) add(a.term, a.meaning, 2);
            if (taken === before && shortNames(s).some((n) => `${n.meaning} (${n.term})`.length > s.length - 3)) taken++; else if (taken === before) loose.push(s); else done.add(s);
          });
          // A paragraph stays whole, also the sentences that gave a card: only together they read well.
          if (node.type === 'item' ? taken && all.every(Isk.isSentence) : all.some((s) => /[.!]["\u201d\u2019')\]]*$/.test(s) && Isk.isSentence(s))) { part.notes.push({ level: 0, text: all.filter((s) => !isQuestion(s)).join(' '), prose: node.type !== 'item' }); told = true; }
          if (!told && taken && loose.length) { part.notes.push({ level: 0, text: loose.join(' ') }); return; }
          if (!taken && first && topic && isTerm(topic) && count(topic) < 6 && !byTerm.has(topic.toLowerCase()) && all[0].length < 330 && all[0].toLowerCase().includes(topic.toLowerCase()) && /\.$/.test(all[0])) { previous = add(topic, all[0], 1); loose.shift(); taken++; }
          used = taken === all.length;
          // A lone phrase under a heading says what the heading means.
          if (!taken && first && topic && isTerm(topic) && !names.has(same(text)) && (/^(?:the|an?|any)\s+(?:\S+\s+){1,4}?(?:of|that|which|who|by|used|for|where|whose|in which|to)\b|^(?:any|refers? to|is an?|is the|it is|it refers to|this is|these are|they are|process|act of|study of|science of|state of|ability|means|isang|ang|ito (?:ang|ay)|tumutukoy|paraan|proseso)\b/i.test(text) || (nodes.length === 1 && all.length === 1 && !/\.$/.test(text) && !VERBISH.test(text) && count(text) < 26)) && count(text) > 3 && !tells(all[0]) && !(ORDER.test(text) && !/^(?:show|state|use)\b/i.test(text))) {
            previous = add(topic, all[0].replace(/^(?:refers? to|it refers to|(?:it|this) is|is|these are|they are|ito ay|ito(?=\s+ang)|tumutukoy (?:ito )?sa)\s+/i, ''), 3); used = Boolean(previous) && all.length === 1;
          }
        }
        if (node.kids.length) used = readList(node, used, parent, depth) || used;
        if (!used && !told) part.notes.push({ level: depth, text });
      };

      /** A bullet with bullets under it: a list to know, or a name with its explanation. */
      const readList = (node, used, parentName, depth) => {
        // "The marketing mix is ... The four Ps are:" says one thing and then names a list.
        const said = sentences(node.text);
        if (!used && said.length > 1 && /:$/.test(node.text)) { read({ ...node, text: said.slice(0, -1).join(' '), kids: [] }, null, false); node.text = said[said.length - 1]; }
        const head = tidy(node.text.replace(new RegExp(`\\s*[${DASH}:]+$`), '')), kids = node.kids, items = kids.map(itemName), about = topic && new RegExp(`^(?:${VERB}|has|have|needs?)\\b`, 'iu').test(head) && (count(head) === 1 || /^\p{L}+s\b|^(?:include|contain|consist|comprise|involve|have|need)\b/iu.test(head)) && isTerm(plainTerm(topic)) ? topic : '', lead = about || leadIn(head, topic), kind = plainTerm(head).replace(/^(?:(?:its|some|two|three|four|five|six|main|major|common|basic|\d+) )+(?=\S)/i, ''), label = parentName && LABEL.test(kind) ? `${plainTerm(parentName)} (${kind.toLowerCase()})` : '', name = label || plainTerm(lead || head);
        const short = kids.length > 1 && kids.length < 11 && items.every(shortItem) && new Set(items).size === items.length;
        if (short && !used && (lead || isTerm(name)) && !outlineOnly(items) && !dates(items)) {
          add(name, '', kids.some((k) => pairOf(k)) ? 2 : 3, items.map(capital));
          kids.forEach((k) => { if (pairOf(k) || k.kids.length || count(k.text) > 9) read(k, name); });
          return true;
        }
        if (!used && !lead && isTerm(name) && count(name) < 7 && kids.length && !kids.some((k) => pairOf(k)) && kids[0].text.length > 12 && !ORDER.test(kids[0].text)) {
          const said = kids.slice(0, 2).map((k) => closed(k.text).replace(/[;,.]$/, '')), back = said.length > 1 && said.join('. ').length < 200 ? said.map(capital).join('. ') : said[0];
          previous = add(name, back, 2);
          kids.slice(back === said[0] ? 1 : 2).forEach((k) => read(k, name));
          kids.slice(0, back === said[0] ? 1 : 2).forEach((k) => k.kids.forEach((g) => read(g, name)));
          return Boolean(previous);
        }
        if (!used) part.notes.push({ level: depth, text: node.text, lead: true });
        kids.forEach((k) => read(k, isTerm(name) ? name : topic, false, used ? depth : depth + 1));
        return true;
      };

      // A heading over short bullets is a list to memorize, also when a text follows them.
      const rest = nodes.findIndex((n) => n.type !== 'item'), under = rest > 2 ? nodes.slice(0, rest) : nodes, items = under.map(itemName), flat = under.length > 1 && under.length < 11 && items.every(shortItem) && new Set(items).size === items.length && !NO_LIST.test(topic);
      const listed = flat && topic && isTerm(plainTerm(topic)) && !part.first && !outlineOnly(items) && !items.some((t) => ORDER.test(t) && !LIST_HEAD.test(topic));
      if (outlineOnly(items)) continue; // the plan of the lesson
      if (listed && !dates(items) && (under.every((n) => !pairOf(n)) || LIST_HEAD.test(topic))) add(topic, '', under.some((n) => pairOf(n)) ? 1 : 3, items.map(capital));
      nodes.forEach((n, i) => { if (!listed || i >= under.length || pairOf(n) || n.kids.length) read(n, topic, i === 0); });
    }

    for (const s of shortNames(whole)) { const at = parts.find((p) => !p.skip && p.blocks.some((b) => (b.text || '').includes(s.term) && (b.text || '').includes(s.meaning.split(' ')[0]))); here = at ? topicOf(at) : ''; add(s.term, s.meaning, 2); }
    if (cards.length < 12) addFacts(12 - cards.length);

    /** Does the file use this name again? Then it is worth knowing. */
    function often(term) { return whole.toLowerCase().split(term.toLowerCase()).length > 3 || names.has(same(term)); }

    function readTables(part, topic) {
      let table = [];
      const done = () => {
        if (table.length > 1) {
          const wide = Math.max(...table.map((r) => r.cells.length)), rows = table.filter((r) => r.cells.length > 1), sizes = [0, 1].map((c) => rows.reduce((n, r) => n + (r.cells[c] || '').length, 0) / Math.max(1, rows.length));
          const headed = rows.length > 1 && ((rows[0].bold && !rows[1].bold) || HEADER.test(rows[0].cells.join(' ')) || (wide > 2 && rows[0].cells.every((c) => c.length < 30))), head = headed ? rows[0].cells : null;
          const back = wide === 2 && ((head && /^(?:meaning|definition|description|kahulugan|function)/i.test(head[0])) || (sizes[0] > sizes[1] * 2 && sizes[1] < 40));
          for (const r of rows.slice(headed ? 1 : 0)) {
            const cells = back ? [r.cells[1], r.cells[0]] : r.cells, rest = cells.slice(1), term = plainTerm(cells[0] || '');
            const points = rest.map((c) => (/^\u2022/.test(c || '') ? c.split(/\s*\u2022\s*/).map((p) => tidy(p.replace(/[;,.\s]+(?:(?:and|at) *)?$/i, ''))).filter(Boolean) : []));
            const said = rest.map((c, i) => (c && c !== '-' ? `${wide > 2 && head && head[i + 1] ? `${capital(head[i + 1])}: ` : ''}${points[i].length ? points[i].map((p, n) => (n ? capital(p) : p)).join('. ') : wide > 2 ? c.replace(/[;,.]+$/, '') : c}` : '')).filter(Boolean).join('. ');
            if (isTerm(term) && wide === 2 && points[0].length > 1 && points[0].every(shortItem)) add(term, '', 3, points[0].map(capital)); else if (isTerm(term) && said) add(term, said, 3); else if (r.cells.some(Boolean)) part.notes.push({ level: 0, text: r.cells.filter(Boolean).join(` ${'\u2013'} `) });
          }
          if (headed && wide > 2 && topic && !isTerm(plainTerm(topic))) part.notes.push({ level: 0, text: head.join(', ') });
        } else for (const r of table) part.notes.push({ level: 0, text: r.cells.filter(Boolean).join(' \u2013 ') });
        table = [];
      };
      for (const b of part.blocks) if (b.type === 'row' && (!table.length || table[0].cells.length === b.cells.length)) table.push(b); else if (table.length) { done(); if (b.type === 'row') table.push(b); }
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
            const inside = s.slice(1).match(new RegExp(`(?:[\\s"\u201c(])(${NAME})`, 'u')), day = s.match(/\b(?:(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, )?1[0-9]\d\d\b|\b20[0-3]\d\b/), one = s.slice(2).match(/\s(?:the|ang|si|ni|kay|by|called) (\p{Lu}[\p{Ll}]{4,})(?=[.,;)]|\s(?:is|are|was|were|and|in|on|at|of|to|from|by|with|for|that|who|which|ay|na|sa)\b)/u);
            const key = (b.marks || []).map(plainTerm).find((w) => goodName(w) && s.toLowerCase().includes(w.toLowerCase())) || (inside && count(inside[1]) < 6 && inside[1]) || (one && one[1]) || (day && day[0]);
            if (key && !done.has(s) && !cards.some((c) => c.term.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(c.term.toLowerCase()))) found.push({ key, s, part });
          }
        }
      }
      const step = Math.max(1, found.length / most);
      for (let i = 0; i < found.length && cards.length < 12 + most; i += step) { const f = found[Math.floor(i)]; if (f) { here = topicOf(f.part); add(f.key, f.s, 1); } }
    }

    // Too many cards help nobody: the surest stay, in the order of the file.
    const kept = [...cards].sort((a, b) => b.weight - a.weight || a.n - b.n).slice(0, 160).sort((a, b) => a.n - b.n);
    const name = nameOf(title, blocks, fileName);
    return { title: name.title, about: name.about, cards: kept.map(({ term, meaning, topic }) => ({ term, meaning, topic })), notes: notesOf(parts, kept) };
  };

  const HEADER = /\b(?:terms?|definitions?|meaning|description|examples?|functions?|names?|types?|features?|characteristics?|kahulugan|salita|halimbawa|uri|gamit|year|event|date|petsa|pangyayari|strategy|theory|author|contribution|content standards?|competenc(?:y|ies))\b/i;

  /** "What is a Cell?" asks for "Cell". */
  const askedFor = (t) => { const m = t.match(/^(?:what (?:is|are|was|were)|who (?:is|was)|ano(?: ba)? ang|sino si|defin(?:ing|e|ition of)|meaning of|kahulugan ng)\s+(?:the |an? |mga )?(.+?)\s*\??$/i); return m && count(m[1]) < 7 ? plainTerm(m[1]) : t; };

  /** "The four Ps are:" and "Types of cells include" name the list under them. */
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
    const PART = /^(?:(?:quarter|markahan)\s+\d\W{0,4})?(?:chapter|lesson|module|unit|lecture|week|topic|aralin|modyul|kabanata)\s*(?:set\s*)?(?:\d+|[ivx]+\b)/i, whole = (b, i) => { const next = early[i + 1], rest = b.text.replace(PART, ''); return /^[\s:.\u2013\u2014-]*$/.test(rest) && next && next.page === b.page && next.type === 'head' && next.text.length > 5 && !PART.test(next.text) && !SCHOOL.test(next.text) ? { text: `${b.text.replace(/[\s:.\u2013\u2014-]+$/, '')}: ${next.text}` } : b; };
    const lesson = (kinds.size < 2 ? (list) => list : (list) => list.filter((b) => /module|modyul/i.test(b.text) && MODULE_FILE(blocks)))(early.map(whole)).find((b) => PART.test(b.text) && !/^\s*[|/]/.test(b.text.replace(PART, '')) && b.text.length > 14 && b.text.length < 130);
    const heads = blocks.filter((b) => b.type === 'head' && !/^(?:lesson|module|\W*)$/i.test(b.text) && !(SCHOOL.test(b.text) && b.page === first)), main = title || (heads.find((b) => b.title) || heads.find((b) => b.level === Math.min(...heads.map((h) => h.level || 9))) || {}).text || '';
    let best = lesson ? tidy(lesson.text.replace(/^(?:quarter|markahan)\s+\d\s*[-\u2013\u2014:]*\s*/i, '')) : main;
    if (!best || SKIP_WHOLE.test(plainTitle(best)) || best.length < 3) best = file;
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
  function best(list, share, names) {
    if (share >= 1 || list.length < 3) return list;
    const most = Math.max(24, list.reduce((n, s) => n + count(s), 0) * share), low = list.map((s) => s.toLowerCase());
    const worth = list.map((s, i) => (i ? 0 : 2.5) + Math.min(2, names.filter((t) => low[i].includes(t)).length) + (CUE.test(s) ? 1 : 0) + (/\d{4}|\d ?%/.test(s) ? 0.8 : 0) - (LEANS.test(s) ? 0.8 : 0) - (count(s) > 42 ? 1.2 : 0) - (count(s) < 7 ? 0.6 : 0) - i * 0.02);
    const kept = new Set();
    let words = 0;
    for (const i of list.map((_, i) => i).sort((a, b) => worth[b] - worth[a])) {
      const need = LEANS.test(list[i]) && i && !kept.has(i - 1) ? [i - 1, i] : [i], more = need.reduce((n, k) => n + count(list[k]), 0);
      if (words && words + more > most) continue;
      need.forEach((k) => kept.add(k)); words += more;
    }
    return list.filter((_, i) => kept.has(i) && !(i && LEANS.test(list[i]) && !kept.has(i - 1)));
  }

  /**
   * What the lesson says in its own words: "# Topic", paragraphs, and bullets for what is no sentence. Long
   * lessons are cut to the sentences that say most.
   */
  function notesOf(parts, cards) {
    const out = [], told = new Set(), names = cards.map((c) => c.term.toLowerCase()).filter((t) => t.length > 3), tight = parts.reduce((n, p) => n + (p.notes || []).reduce((m, x) => m + count(x.text), 0), 0), share = tight < 1200 ? 1 : tight < 2600 ? 0.65 : tight < 6000 ? 0.42 : 0.25;
    for (const part of parts) {
      const seen = new Set(), lines = [], fresh = (t) => { const key = t.toLowerCase(); if (t.length < 4 || isQuestion(t) || seen.has(key) || told.has(key)) return false; seen.add(key); if (t.length > 60) told.add(key); return true; }, all = part.notes || [];
      let open = []; // sentences for the next paragraph
      const close = () => {
        const list = best(open, share, names);
        open = [];
        for (let i = 0; i < list.length;) { let n = 0, words = 0; while (i + n < list.length && n < 5 && (!n || words + count(list[i + n]) < 100)) words += count(list[i + n++]); if (list.length - i - n === 1 && words < 90) n++; lines.push(list.slice(i, i + n).join(' ')); i += n; }
      };
      for (let i = 0; i < all.length; i++) {
        const { level, text, prose, lead } = all[i], list = sentences(text);
        if (lead) {
          let n = i + 1;
          while (n < all.length && all[n].level > level) n++;
          const kids = all.slice(i + 1, n), head = capital(text.replace(new RegExp(`\\s*[${DASH}:.]+$`), ''));
          // "The system runs many programs: batch systems and time-shared systems."
          if (kids.length > 1 && kids.length < 6 && kids.every((k) => !k.lead && k.level === level + 1 && count(k.text) < 6 && !/[,;:]/.test(k.text)) && fresh(head)) { open.push(`${head}: ${Isk.listing(kids.map((k) => Isk.insideSentence(k.text.replace(/[.\s]+$/, ''))))}.`); i = n - 1; continue; }
          // One point under a line belongs behind it: "Must construct a new PCB: inexpensive".
          if (kids.length === 1 && !kids[0].lead && count(kids[0].text) < 30 && fresh(head)) { close(); fresh(kids[0].text); lines.push(`${level ? '  ' : ''}- ${head}: ${Isk.insideSentence(kids[0].text.replace(/[.\s]+$/, ''))}`); i = n - 1; continue; }
          if (kids.length && fresh(head)) { close(); lines.push(level ? `${'  '.repeat(Math.min(1, level))}- ${head}:` : `${head}:`); continue; }
        }
        if ((prose || (!level && list.every(Isk.isSentence)))) {
          const good = list.filter(fresh).map((s) => capital(/[.!?]["\u201d\u2019')\]]*$/.test(s) ? s : `${s.replace(/[;,:]$/, '')}.`));
          // Every paragraph of the lesson stays one; bullets that are sentences grow together.
          if (prose) close();
          open.push(...good);
          if (prose) close();
          continue;
        }
        close();
        const short = list.length < 3 ? tidy(text) : tidy(best(list, Math.min(share, 0.7), names).join(' '));
        if (fresh(short)) lines.push(`${'  '.repeat(Math.min(1, Math.max(0, level - 1)))}- ${capital(short)}`);
      }
      close();
      // Single words out of a drawing fill a line, not a page.
      const word = (l) => /^- /.test(l || '') && count(l) < 5 && !/[.:!]$/.test(l);
      for (let i = 0; i < lines.length; i++) { let n = i; while (word(lines[n])) n++; if (n - i > 2 && !/:$/.test(lines[i - 1] || '')) lines.splice(i, n - i, `- ${lines.slice(i, n).map((l) => l.slice(2)).join(', ')}`); }
      const head = topicOf(part);
      if (lines.length) out.push(...(out.length ? [''] : []), ...(head ? [`# ${head}`] : []), ...lines);
    }
    let text = out.join('\n');
    if (text.length > 24000) text = `${text.slice(0, 24000).replace(/\n[^\n]*$/, '')}\n- \u2026`;
    return text;
  }
})(globalThis.Isk = globalThis.Isk || {});
