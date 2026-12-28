/* Whole sentences and real questions out of a term and its meaning.
 *
 *   Isk.sentenceOf(card)  -> "The nucleus controls the activities of the cell."
 *   Isk.questionOf(card)  -> "Which of the following controls the activities of the cell?"
 *
 * Notes say things in many ways: "Controls the cell", "the movement of water", "wrote
 * Noli Me Tangere", "used to cut wood". What a meaning starts with decides how it goes
 * on from its term (takeApart). Where that is not clear, the meaning is quoted as it
 * is: a plain question is better than a wrong sentence. English and Filipino.
 */
(function (Isk) {
  'use strict';

  const words = (s) => new Set(s.trim().split(/\s+/));
  /** With a capital in front, unless the first word is written in a way of its own: pH, mRNA, x = 5, cd, km. */
  const capital = Isk.capital = (s) => s.replace(/^(["'\u201c\u2018(]*)(?![bcdfghj-np-tv-xz]{2,5}(?![\p{L}\p{N}'\u2019.-]))(\p{Ll})(?=\p{Ll}*(?:[^\p{L}\p{N}]|$))(?!\p{Ll}?\s*=)/u, (_, sign, letter) => sign + letter.toUpperCase());
  const plainly = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /**
   * Where a word or a name stands in a text, but not inside a longer word: [from, to], or null. With `many` its plural
   * counts too. `edge` is what a longer word goes on with. (A search pattern for every term would take far longer.)
   */
  Isk.placeOf = function (text, name, { many = false, edge = /\p{L}/u } = {}) {
    const low = text.toLowerCase(), word = name.toLowerCase(), free = (i) => !edge.test(low[i] || '');
    for (let i = low.indexOf(word); i >= 0; i = low.indexOf(word, i + 1)) {
      const end = i + word.length, tail = free(i - 1) ? (many ? ['es', 's', ''] : ['']).find((t) => low.startsWith(t, end) && free(end + t.length)) : undefined;
      if (tail !== undefined) return [i, end + tail.length];
    }
    return null;
  };

  /* ------------------------------------------------------------------ */
  /* Words                                                               */
  /* ------------------------------------------------------------------ */

  // Verbs that lessons use to say what a thing does.
  const VERBS = words(`append concatenate debug delete download redo rename reset restart undo uninstall unmount unzip upload line divide equal betray serenade amplify beat breathe classify cool cure deposit double dry enlarge fold glue heal inhabit knit label mold multitask nourish package peel pack polish purify rebuild reclaim reinforce rely reproduce rinse ship sketch slide soften sow spray style symbolise tie tighten trim vibrate widen wrap abandon absorb enclose encircle emit erode evaporate condense dissolve excrete exhale inhale infect lack mediate oversee pollinate poll proclaim propel ratify regenerate sense shelter signify store swallow tackle fetch decode encode encrypt decrypt hire oppress plead resume invoke institute supplant override iterate overlap forbid finance mobilize demand abolish accept accompany accomplish accumulate achieve acquire act adapt add address adjust administer admit adopt advance advise affect aid aim align allocate allow alter analyze analyse announce answer appear apply appoint approve argue arise arrange arrive ask assemble assess assign assist associate assume attach attack attain attempt attend attract authorize automate avoid balance ban become begin believe belong bind block boost break bridge bring broadcast build burn buy calculate call capture care carry cause change charge check choose circulate claim clarify classify clean close coat collect combine come command communicate compare compete compile complete compose compress comprise compute concentrate conduct configure connect conquer conserve consider consist construct consume contain continue contract contribute control convert cook coordinate copy correct count cover create cross cultivate cut deal decide declare decompose decrease defeat defend define deliver demonstrate denote depend describe design destroy detect determine develop differ digest direct disappear discover discuss display distinguish distribute divide dominate draw drive drop earn eat edit educate elect eliminate embody emerge emphasize employ enable encourage end enforce engage enhance ensure enter envelop establish estimate evaluate examine exchange execute exist expand expect experience explain explore export express extend extract face facilitate fail fall favor feed feel fight fill filter find finish fit fix flow focus follow force form formulate found free fulfill function gain gather generate get give go govern grant group grow guarantee guide handle happen harden have head hear heat help hide hold host identify ignore illustrate imply import impose improve include increase indicate influence inform inherit inhibit initiate insert inspect inspire install integrate intend interact interpret interrupt introduce invade invent invest investigate invite involve isolate issue join judge justify keep kill know label last launch lay lead learn leave let lie limit link list live load locate lock look lose lower lubricate maintain make manage manipulate manufacture map mark match maximize mean measure meet melt merge minimize mix model modify monitor motivate mount move multiply name need negotiate observe obtain occupy occur offer open operate oppose order organize originate own oxidize pack participate pass pay penetrate perform permit persuade pick place plan plant play point portray possess practice predict prefer prepare prescribe present preserve prevent print process produce program prohibit project promote propose protect prove provide publish pull pump punish purchase pursue push put raise reach react read receive recognize recommend record recover recycle reduce refer reflect refuse regulate reject relate release rely remain remove render repair repeat replace replicate reply report represent reproduce request require research reserve resist resolve respond restore restrict result retain retrieve return reveal revise revolve ride rise rotate route rule run satisfy save say scan schedule search secrete secure see seek seem select sell send separate serve set settle shape share shield shift shorten show shut sign signal simplify simulate sit slow solve sort spark speak specify speed spend split spread stabilize stand start state stay stimulate stop store strengthen stress stretch strike structure study submit substitute succeed suggest supervise supply support surround survive suspend sustain swap switch symbolize synthesize take talk teach tell tend terminate test think threaten throw touch track trade train transfer transform translate transmit transport trap travel treat trigger trust try turn uncover underline understand undergo unify unite update upgrade urge use utilize validate value vary verify view violate visit visualize vote wait walk want warn wash watch weaken wear win wish withdraw work worship write yield`);
  // Many of these are more often the name of a thing: "a set of", "process in execution".
  const NOUNISH = words(`download reset restart upload line lack beat cure deposit double glue label mold package pack ship sketch slide spray style tie trim wrap monitor construct overlap finance demand institute access act address aid aim answer attack attempt balance ban block break bridge burn call care cause change charge check claim close coat command conduct contract control cook copy count cover cross cut deal decrease design display draw drive drop end estimate exchange experience export face fall feed feel fight fill filter find fit fix flow focus force form function gain grant group guide handle head heat help hire hold host import increase influence interrupt issue judge label last launch lead lie limit link list load lock look map mark match measure mix model move name need offer open order own pack pass pay permit pick place plan plant play point practice present print process program project pull pump purchase push raise reach read record release repair reply report request research reserve result return ride rise route rule run save scan schedule search separate set shape share shield shift show sign signal sort speed split spread stand start state stay stop store stress stretch strike structure study supply support swap poll sense shelter switch talk test throw touch track trade train transfer transport trap travel treat trigger trust try turn use value view visit vote wait walk wash watch wear win wish work worship yield`);
  const wordList = (words) => Object.assign(Object.create(null), words); // so that a term like "constructor" is not found in it
  const PAST = wordList({ arose: 'arise', ate: 'eat', became: 'become', began: 'begin', bought: 'buy', broke: 'break', brought: 'bring', built: 'build', came: 'come', chose: 'choose', cut: 'cut', dealt: 'deal', drew: 'draw', drove: 'drive', fell: 'fall', felt: 'feel', forbade: 'forbid', fought: 'fight', gave: 'give', got: 'get', grew: 'grow', had: 'have', heard: 'hear', held: 'hold', hid: 'hide', kept: 'keep', knew: 'know', laid: 'lay', led: 'lead', left: 'leave', let: 'let', lost: 'lose', made: 'make', meant: 'mean', met: 'meet', paid: 'pay', put: 'put', ran: 'run', read: 'read', rose: 'rise', said: 'say', sat: 'sit', saw: 'see', sent: 'send', set: 'set', showed: 'show', sold: 'sell', sought: 'seek', spent: 'spend', split: 'split', spoke: 'speak', spread: 'spread', stood: 'stand', struck: 'strike', taught: 'teach', thought: 'think', threw: 'throw', told: 'tell', took: 'take', understood: 'understand', went: 'go', withdrew: 'withdraw', won: 'win', wore: 'wear', wrote: 'write' });
  const ONLY_PAST = words('arose forbade ate became began broke came chose drew drove fell gave grew had hid knew ran rose saw showed spoke threw took went withdrew wore wrote was were did');
  const PARTICIPLE = wordList({ chosen: 1, written: 1, given: 1, taken: 1, known: 1, shown: 1, drawn: 1, driven: 1, grown: 1, broken: 1, spoken: 1, hidden: 1, worn: 1, thrown: 1, done: 1, seen: 1, born: 1, bound: 1, found: 1 });
  // "Migrated out of the south": they do it themselves, so nobody "was migrated".
  const BY_ITSELF = words('act appear arise arrive belong care come compete die emerge exist fall fight flow go grow happen interact live migrate occur participate reign remain respond result return rise rule serve sit specialize stand stay succeed survive travel wait walk work');
  // As a verb after the name of many things, although each is also the name of a thing: "platelets help the blood clot".
  const DOES = words('help fight support store transport release control cover attack filter move guide record report trigger repair stop carry');
  const PREP = words('about above across after against along among around as at before behind below beneath between beyond by during for from in inside into near of off on onto out outside over per through throughout to toward towards under until upon when where while with within without');
  const DET = words('a an the this that these those its their his her your our my any some all each every both no another one two three four five six seven eight nine ten several many most more other others what how whether which who whatever');
  // The ones that only stand before a thing: after a verb they show what it acts on.
  const THING = words('a an the this these those its their his her your our my any some all each every both no another one two three four five six seven eight nine ten several many most');
  const AUX = words('is are was were has have had can could may might must will would shall should does do did cannot');
  const LINKED = /^(?:results? in|stands? for|acts? (?:as|on|like)|refers? to|consists? of|depends? on|deals? with|focus(?:es)? on|belongs? to|serves? (?:as|to|in)|comes? (?:from|in|with)|leads? to|relies on|rely on|looks? (?:for|at|like)|works? (?:by|as|with|for|in|on)|functions? as|responds? to|reacts? (?:with|to)|contributes? to|participates? in|interacts? with|begins? (?:with|when|in|at|by)|starts? (?:with|when|in|at)|ends? (?:with|when|in|at|up)|occurs? \w+|happens? \w+|lives? (?:in|on|by)|exists? (?:in|as|when)|applies to|apply to|adds? to|go(?:es)? (?:to|through|from|up|down|back|into)|changes? (?:with|into|over|when)|moves? (?:from|to|in|through|by|across|toward|towards|apart)|flows? \w+|accounts? for|specializes? in|engages? in|falls? (?:under|in|into)|takes? (?:place|part|in|on|over|up)|carr(?:y|ies) (?:out|on)|gives? (?:off|up|rise)|breaks? (?:down|up|into)|makes? up|turns? (?:into|on|off)|sends? (?:out|to|from)|swaps? (?:out|in)|brings? (?:about|in|out|together)|sets? up|points? (?:to|out)|holds? (?:on|together)|differs? (?:from|in)|grows? (?:in|on|by)|travels? (?:in|through|from)|varies \w+|var(?:y|ies) (?:in|with|from)|competes? (?:with|for)|connects? (?:to|with)|converts? \w+ (?:to|into))\b/i;
  const NEEDS_BE = words('able available aware capable common composed concerned dependent different due equal essential famous found free good bad helpful easy hard difficult strong weak full ready safe dangerous toxic poisonous prone immune harmful ideal important independent known located made necessary popular present relevant resistant responsible rich similar sensitive suitable unable useful visible vulnerable worth');
  const MASS = words('exercise propaganda badminton basketball volleyball tennis football soccer baseball chess yoga perspective calcium potassium sodium magnesium lithium zinc phosphorus iodine chlorine glucagon adrenaline oxytocin melatonin serotonin dopamine hemoglobin collagen keratin melanin testosterone estrogen progesterone cortisol cholesterol mass imagery irony satire prose bile saliva mucus glucose starch cellulose insulin waste debris garbage dust clay granite marble basalt limestone coal petroleum glass concrete cement harm safety wisdom courage sleep malware spyware ransomware adware firmware freeware spam slang jargon wheat corn sweat access aid assistance behavior behaviour care damage education employment evidence feedback freedom guidance help hygiene justice lava magma motion nature poverty pressure protection speed support training violence chlorophyll cytoplasm oxygen hydrogen nitrogen carbon helium advice air art blood capital cash clothing communication content copper data electricity energy equipment evidence food furniture gas gold government growth hardware health heat homework income information inflation iron knowledge labor light literature luck lymph machinery mail matter media memory mercury metal milk money music news oil oxygen paper pollution power progress radiation rain research respiration rice salt sand snow software soil steel storage sugar sunlight time traffic tissue transport transportation truth vegetation water weather wealth wildlife wind wood work silver aluminum aluminium tin nickel neon argon fluorine bromine platinum uranium radium sulfur silicon boron barium manganese chromium cobalt titanium xenon krypton radon beryllium arsenic cesium strontium');
  // Things that can be counted: "an artery carries", "a router connects". Of other words that is not certain.
  const COUNT = words(`crime offense case court witness judge anthem argument trap microkernel mix address attack conflict error eclipse effect rate search shortage surplus system wound proton photon neuron electron electrode diode cathode anode bug array pigment guess value standard trait word phrase sound letter symbol name place thing object substance material liquid solid rock particle ray wave beam lens mirror magnet coil wire price cost fee tax loan habit custom norm belief ritual ceremony song dance film sport player coach line curve shape number digit factor ratio proof subset scalar triangle square rectangle polygon sphere cylinder cone pyramid prism pattern outline summary draft headline paragraph topic genre myth legend proverb riddle stanza verse rhyme sensor robot printer scanner modem hacker password folder tab cookie domain subnet thread stack queue pointer string loop branch commit bracket operator module package library plugin prototype wireframe mockup stakeholder milestone deliverable budget invoice receipt voucher ledger audit merger startup brand niche slogan logo survey questionnaire respondent interview nutrient vitamin mineral calorie muscle joint tendon ligament nerve gland tumor virus vaccine drug dose symptom wound burn bandage landslide tsunami flood storm cyclone volcano fault trench ridge valley plain plateau peninsula strait gulf bay reef delta mineral crystal account acid adjective adverb agreement algae algorithm allele alphabet amphibian angle animal antagonist antibody antigen antonym app array artery article asset asteroid atom axis axon ballad bank base battery bicycle biome bird body bond bone book boundary brain branch brand browser budget bug business bus calendar camera capacitor capillary carnivore cell chain character chart chloroplast chord chromosome circle circuit citizen clan class clause climax clock cloud code colony comet community component compound computer condition conjunction constant constellation constitution consumer container continent contract corporation country credit crop cube customer cycle database deadline debit decimal decomposer dendrite desert device diagram dictionary disease disk document domain drawing drug earthquake economy ecosystem egg element embryo engine entity entrepreneur enzyme epic epicenter equation equator essay event experiment exponent fable factory family fault feature field file firewall flag flower flowchart folder forest form formula fossil fraction framework frame franchise fruit fungus galaxy game gamete gene genotype glacier gland goal graph group habitat haiku handbook heart herbivore holiday hormone host hub hypothesis icon idea idiom image index insect instrument insulator integer interface interjection interview invertebrate invoice ion island isotope issue item joint journal key keyboard kernel kidney lake language law layer leaf ledger legend lens lever liability library ligament line link list liver loan logo loop lung lysosome machine magnet mammal manager map market matrix meal median membrane metaphor meteor method microscope milestone mineral mirror mixture mode model module molecule monarchy monitor monologue mountain mouse muscle myth narrator nation nerve network neuron neutron niche node norm noun novel nucleus number object ocean omnivore operand operator orbit organ organelle organism outline packet painting paragraph parasite partnership pathogen pattern peninsula percent performance phenotype phrase pie pixel placenta comparison plan plane planet plant plateau plot poem pointer polygon poster prefix preposition printer prism problem process producer program programmer project pronoun protagonist protein protocol proton prototype pulley pulse pyramid quadrant quarter query question questionnaire queue radius ratio ray receipt recipe record rectangle reflex register region relationship relay remainder reptile republic requirement resistor resource respondent result review revolution rhyme ribosome river robot root router rule salary salesman satellite scalar scale schedule schema scheduler screw sculpture seed semaphore sentence sensor server service shape shareholder sheet shell shop signal simile skeleton slogan solute solution solvent song sonnet species spectrum square stakeholder standard stanza star state statement statistic stem stereotype stimulus stock stomach stomata stoma story string subject subset substance suffix summary supplier surface survey switch syllable symbol symptom synapse synonym synthesizer table tariff tax team template temple tendon term theorem theory thesis thread title tool topic tornado tortoise town trait transistor treaty tree triangle tribe tsunami tumor typhoon universe unit uterus vaccine vacuole valley value variable vector vein vertebrate verb village virus vitamin volcano volume vowel wave weapon webpage website wedge wheel window word worker worm zone zygote`);
  const PLURALS = wordList({ alveoli: 'alveolus', antennae: 'antenna', axes: 'axis', bronchi: 'bronchus', cacti: 'cactus', cilia: 'cilium', flagella: 'flagellum', foci: 'focus', indices: 'index', larvae: 'larva', matrices: 'matrix', nebulae: 'nebula', ova: 'ovum', parentheses: 'parenthesis', radii: 'radius', spectra: 'spectrum', stomata: 'stoma', strata: 'stratum', vertebrae: 'vertebra', vertices: 'vertex', villi: 'villus', bacteria: 'bacterium', children: 'child', criteria: 'criterion', data: 'data', feet: 'foot', fungi: 'fungus', geese: 'goose', hypotheses: 'hypothesis', analyses: 'analysis', theses: 'thesis', crises: 'crisis', bases: 'base', men: 'man', mice: 'mouse', mitochondria: 'mitochondrion', nuclei: 'nucleus', people: 'person', phenomena: 'phenomenon', stimuli: 'stimulus', teeth: 'tooth', women: 'woman', alumni: 'alumnus', chromosomes: 'chromosome', organelles: 'organelle' });
  const SINGULAR = words('diabetes rabies measles mumps herpes scabies aids goods-train always alias atlas bias canvas chaos christmas corps cosmos gas ges lens means mathematics physics news pancreas perhaps philippines series species thus united-states whereas yes texas athens dallas arkansas kansas honduras maldives netherlands mars ares hermes hercules achilles hades ethos pathos logos biceps triceps rhinoceros asbestos');
  // Kinds of people, and kinds of things whose name takes "the".
  const FIRST_NAMES = words('abraham ada adam adolf alan albert alexander alfred andres andrew anne antonio apolinario aristotle artemio benigno benjamin bernardo bill blaise bonifacio carl carlos charles christopher claude clara cole corazon cornelius daniel david dennis diego diosdado douglas dwight edsger edward eleanor elizabeth elpidio emilio epifanio erik ernest euclid fidel ferdinand fernando florence francis francisco franklin frederick friedrich gabriela galileo george gloria grace graciano gregor gregorio guglielmo harry helen henry henri herbert isaac ivan jacinto james jane jean john johann johannes jonas jose joseph josefa juan julian julius karl ken konrad lawrence leonardo lev linus louis lucy macario mahatma manuel marcelo marcos maria mariano marie mark martin mary max melchora michael miguel nelson nicolaus nikola noam pablo paul pedro peter philip plato ramon rene richard robert rodrigo ronald rosa rosalind samuel sergio severino sigmund simon socrates stephen steve susan teodora theodore thomas tim tomas trinidad vicente victor victoria vladimir wilhelm william winston wolfgang');
  const TITLES = /^(?:Dr|Mr|Mrs|Ms|Prof|Gen|Col|Capt|Lt|Gov|Pres|Sen|Atty|Engr|Fr|St|Sir|Don|Do\u00f1a|Datu|Raja|Rajah|Sultan|Lakan|King|Queen|Prince|Princess|Emperor|Empress|Pope|Saint|Padre|Father|President|General|Governor|Governor-General|Colonel|Captain|Lieutenant|Commodore|Admiral|Senator|Justice|Professor|Doctor)\.?$/;
  const PEOPLE = words('chieftain character inventor founder explorer navigator traitor co-founder actor activist ambassador architect artist astronomer astronaut author bayani biologist bishop captain chairman chemist chief citizen colonel commander composer conqueror critic dictator director doctor economist educator emperor engineer explorer father filipina filipino founder friar general governor hero heroine historian inventor journalist judge kagawad king lawyer leader lieutenant lover martyr mathematician member minister missionary monarch mother musician navigator novelist nurse officer orator painter patriot person philosopher physician physicist pilot pioneer playwright poet politician pope preacher president priest prince princess professor programmer prophet psychologist queen rebel reformer reformist representative revolutionary ruler saint scholar scientist secretary senator sculptor singer sociologist soldier spy statesman student sultan teacher theorist traveler warrior woman man writer god goddess messenger father ceo mayor chairperson');
  const EVENTS = words('proclamation siege execution election invasion occupation annexation outbreak founding discovery arrival assassination trial exile voyage landing march eruption surrender liberation trade renaissance act age agreement alliance army association bank battle bill board bureau campaign castle church civilization club code college commission committee commonwealth company conference congress constitution convention council court cry culture declaration democracy department dynasty empire era expedition federation festival foundation government group incident institute institution island islands kingdom law league legislature massacre ministry monarchy monument movement museum navy office order organization pact parliament party period plan policy principle program project propaganda protest rebellion reform regime republic revolt revolution river road rule school senate siege society state strike system temple theory treaty tribe uprising union university war');
  const ABSTRACT = /(?:sis|tion|sion|ism|ity|ness|ics|logy|graphy|metry|nomy|ship|hood|ence|ance|cy|ment|ing|ology|age|ure|dom|th|sm|esis|phy|ia)$/i;
  const COUNTED_ABSTRACT = /\b(?:pigment|monument|garment|payment|agreement|investment|sediment|filament|fragment|attachment|amendment|settlement|supplement|assignment|advertisement|requirement|measurement|expression|decision|version|mission|commission|illustration|generation|combination|definition|abbreviation|expedition|translation|presentation|foundation|federation|constellation|election|direction|intersection|invention|emotion|portion|proportion|obligation|occupation|religion|opinion|union|companion|commodity|deity|cavity|minority|majority|authority|personality|opportunity|audience|conference|reference|experience|consequence|preference|ambulance|allowance|alliance|performance|distance|procedure|measure|creature|lecture|fracture|sculpture|gesture|village|advantage|disadvantage|percentage|passage|voyage|beverage|wage|cloth|analysis|crisis|thesis|hypothesis|basis|organism|mechanism|prism|microorganism|relationship|scholarship|emergency|kingdom|analogy|phobia|uprising|painting|drawing|reaction|collection|connection|encyclopedia|revolution|question|section|organization|institution|operation|function|station|equation|solution|section|region|corporation|nation|position|transaction|condition|application|instruction|exception|partition|city|entity|university|quantity|property|identity|community|facility|ability|activity|instrument|element|segment|argument|statement|document|department|environment|experiment|compartment|movement|agency|currency|policy|frequency|sentence|sequence|instance|substance|appliance|ring|string|building|meeting|earthquake|feature|structure|picture|figure|mixture|language|image|message|page|stage|package|month|path|growth|birth|truth|myth|tooth|bath|philosophy)$/i;

  const isAbstract = (w) => ABSTRACT.test(w) && !COUNTED_ABSTRACT.test(w) && !COUNT.has(w.toLowerCase());
  // There is one in each body, country or cell: "The heart pumps blood".
  const UNIQUE = words('heart brain stomach liver pancreas esophagus trachea intestine intestines bladder gallbladder spleen diaphragm cerebellum cerebrum hypothalamus medulla brainstem cortex cornea retina pupil iris cochlea eardrum skin skeleton tongue mouth nose nucleus nucleolus membrane wall cytoskeleton atmosphere hydrosphere biosphere troposphere stratosphere mesosphere thermosphere exosphere lithosphere asthenosphere crust mantle core sun earth moon constitution president senate congress court legislature judiciary government economy environment market system branch layer zone kernel introduction conclusion protagonist antagonist narrator mean median mode climax setting superego ego id numerator denominator hypotenuse radius diameter circumference perimeter');

  const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const inWords = (n) => NUMBERS[n] || String(n);
  const BILANG = ['', 'isa', 'dalawa', 'tatlo', 'apat', 'lima', 'anim', 'pito', 'walo', 'siyam', 'sampu'];
  const PROPER = /^(?:Filipino|Filipina|Filipinos|Philippines?|Pilipino|Pilipinas|Spanish|Spaniards?|Spain|American|Americans?|America|Japanese|Japan|Chinese|China|English|England|Greeks?|Greece|Romans?|Rome|Latin|French|France|German|Germany|British|Britain|Europe|European|Europeans|Asian?|African?|Christian|Christians|Christianity|Muslims?|Islam|Islamic|Catholics?|Buddhist|Buddhism|Hindu|Hinduism|Jewish|Tagalog|Cebuano|Ilocano|Ilokano|Bisaya|Visayan?|Visayas|Luzon|Mindanao|Manila|Arabic?|Dutch|Portuguese|Portugal|Italian|Italy|Indian?|Mexican?|Mexico|Korean?|Russian?|Soviet|Egypt|Egyptians?|Persian?|Babylonian?|Mesopotamia|Israel|Canada|Canadian|Australian?|Singapore|Thailand|Thai|Vietnam|Vietnamese|Malaysian?|Malay|Indonesian?|Pacific|Atlantic|Arctic|Antarctica|Acapulco|Cebu|Davao|Bohol|Leyte|Samar|Palawan|Panay|Negros|Tondo|Cavite|Bulacan|Laguna|Batangas|Mactan|Golgi|Newton|Punnett|Pythagorean|Venn|Boolean|Cartesian|Gantt|Pareto|Fibonacci|Windows|Java|JavaScript|Unix|Solaris|Google|Facebook|Microsoft|Linux|Android|Python|Marxist|Marxism|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Congress|Bible|God|Jesus|Earth|Sun|Moon|Mars|Venus|Internet|World)$/;

  const ICS = words('analgesics antibiotics antiseptics ceramics classics cosmetics diuretics lyrics mosaics plastics relics statistics athletics basics characteristics clinics comics critics fabrics graphics metrics tactics topics');
  const isPlural = (word) => { const own = word.replace(/[^\p{L}-]/gu, ''), w = own.toLowerCase(); return !/^[\p{Lu}-]{2,}$/u.test(own) && (/^\p{Lu}+s$/u.test(own) || ICS.has(w) || (Object.hasOwnProperty.call(PLURALS, w) && w !== 'data') || (w.length > 3 && /s$/.test(w) && !/(?:ss|us|is|ics|ous)$/.test(w) && !/[\u2019']s$/.test(word) && !SINGULAR.has(w))); };
  const singular = (word) => { const w = word.toLowerCase(); return PLURALS[w] ? (/^\p{Lu}/u.test(word) ? capital(PLURALS[w]) : PLURALS[w]) : !isPlural(word) ? word : /^\p{Lu}+s$/u.test(word) ? word.slice(0, -1) : /ies$/.test(w) && w.length > 4 ? `${word.slice(0, -3)}y` : /(?:ss|x|ch|sh|zz)es$/.test(w) ? word.slice(0, -2) : word.slice(0, -1); };
  const baseOf = (w) => { // of "controls"
    if (!/s$/.test(w)) return '';
    for (const b of [w.slice(0, -1), w.replace(/ies$/, 'y'), w.replace(/es$/, '')]) if (b !== w && VERBS.has(b)) return b;
    return w === 'has' ? 'have' : w === 'does' ? 'do' : '';
  };
  const withS = (verb) => ({ have: 'has', do: 'does', are: 'is', were: 'was' })[verb] || (/(?:s|x|z|ch|sh|[^aeiou]o)$/.test(verb) ? `${verb}es` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : `${verb}s`);
  const fromPast = (w) => { // of "founded": the verb itself, or nothing
    if (Object.hasOwnProperty.call(PAST, w)) return PAST[w];
    if (!/ed$/.test(w)) return '';
    return [w.slice(0, -1), w.slice(0, -2), w.replace(/ied$/, 'y'), w.replace(/(.)\1ed$/, '$1')].find((b) => b !== w && (VERBS.has(b) || BY_ITSELF.has(b))) || '';
  };
  const fromIng = (w) => (/ing$/.test(w) && w.length > 5 ? [w.slice(0, -3), `${w.slice(0, -3)}e`, w.slice(0, -3).replace(/(.)\1$/, '$1')].find((b) => VERBS.has(b)) || '' : '');
  const an = (next) => (/^(?:8\d*|11|18)(?=\D)/.test(next) ? true : /^[A-Z]{2,}\d*\b/.test(next) ? /^[AEFHILMNORSX]/.test(next) : /^(?:[aeiou]|hour|honest|honou?r|heir)/i.test(next) && !/^(?:one\b|once\b|eu|uni(?!n|m)|use|usu|uti|ur[ai])/i.test(next)) ? 'an' : 'a';

  /** "A", "A and B", "A, B, and C". Long items are set apart by semicolons. */
  Isk.listing = function (items, last = 'and') {
    const all = items.map((s) => s.replace(/[.;,]\s*$/, '')), sign = all.some((s) => s.includes(',')) ? ';' : ',';
    return all.length < 3 ? all.join(` ${last} `) : `${all.slice(0, -1).join(`${sign} `)}${sign} ${last} ${all[all.length - 1]}`;
  };

  const TAGALOG = /\b(?:ang|ng|mga|ay|sa|ito|isang|nang|kung|dahil|upang|ayon|noong|bilang|hindi|siya|sila|nito|niya|kanilang|kaniyang|kanyang|ibang|gamit|tawag|salita|pagitan)\b/gi;
  Isk.isTagalog = (text) => { const hits = (text.match(TAGALOG) || []).length; return hits > 1 && hits >= text.split(/\s+/).length * 0.12; };

  /* ------------------------------------------------------------------ */
  /* How words are written inside a sentence                              */
  /* ------------------------------------------------------------------ */

  /**
   * What the texts of a lesson show about its words: `small` are written small inside a sentence, `names`
   * always with a capital. "the Katipunan" and "a cell membrane" both tell how to write them. A term of one word that
   * the texts do not use is a name only if its meaning says so: "Ribosome" is none, "a secret society" has one.
   *
   * They also tell what kind of list it is: `words` when it explains words ("Candid - honest and direct"), `signs`
   * for symbols ("Au - gold"), `deeds` when each says what to do ("ls - list files"), `commands` when they are commands, `past` when it is
   * about history.
   */
  Isk.wordsOf = function (texts, cards = []) {
    const small = new Set(), names = new Map(), the = new Set(), ends = (w) => !w || PREP.has(w) || AUX.has(w) || /^(?:that|which|who|and|or|to|as)$/.test(w) || Boolean(baseOf(w) || fromPast(w));
    for (const text of texts) {
      for (const [, before, word] of text.matchAll(/(^|[\s(\u201c"'-]+)([\p{L}][\p{L}\u2019'-]*)/gu)) if (/^\p{Ll}/u.test(word)) small.add(word.toLowerCase());
      for (const sentence of text.split(/[.!?:;]\s+|\n+|\u2022/)) {
        const all = sentence.trim().split(/\s+/);
        // In a title every word has a capital, so it tells nothing.
        const shouted = all.filter((w) => /^\W*\p{Lu}/u.test(w)).length > all.length * 0.55;
        if (!shouted) all.forEach((w, i) => { const word = w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/[\u2019']s$/, ''); if (i && /^\p{Lu}\p{Ll}/u.test(word)) names.set(word, (names.get(word) || 0) + 1); });
      }
      // "The cell membrane controls ..." shows "the cell membrane", and nothing about "the cell".
      for (const [, phrase] of text.matchAll(/\b[Tt]he ((?:[\p{L}\u2019'-]+ ?){1,5})/gu)) { const list = phrase.trim().toLowerCase().split(' '); list.forEach((_, i) => { if (ends(list[i + 1])) the.add(list.slice(0, i + 1).join(' ')); }); }
    }
    const tagalog = Isk.isTagalog(texts.join(' ')), years = texts.join(' ').match(/\b(?:1[0-8]\d\d|19[0-5]\d)\b/g) || [];
    const unsure = [];
    let named = 0;
    if (!tagalog) for (const { term, meaning } of cards) {
      const word = term.trim(), low = word.toLowerCase();
      if (!/^\p{Lu}\p{Ll}+$/u.test(word) || PROPER.test(word) || names.has(word) || small.has(low) || FIRST_NAMES.has(low)) continue;
      if (!COUNT.has(singular(low)) && (person(word, meaning) || HAS_NAME.test(meaning))) { names.set(word, 1); named++; } else unsure.push([word, low]);
    }
    // Where most of a list are names, "Hermes - messenger of the gods" is one too.
    for (const [word, low] of unsure) if (named > 2 && named > unsure.length * 1.5 && !COUNT.has(singular(low)) && !MASS.has(low)) names.set(word, 1); else small.add(low);
    // A list of words, or one of symbols, shows what its short lines mean.
    const sorts = tagalog ? [] : cards.map((c) => wordly(c.term, c.meaning)), yes = sorts.filter((n) => n > 0).length;
    // "list files", "change directory", "remove files": commands. One of them that could be a thing ("search for text") is none here.
    const starts = tagalog ? [] : cards.map((c) => { const [w = '', next = ''] = c.meaning.toLowerCase().split(/\s+/); return !VERBS.has(w) || !next ? 0 : NOUNISH.has(w) && !THING.has(next) ? 1 : 2; }), deeds = starts.filter((n) => n > 1).length > 1 && starts.filter(Boolean).length > Math.max(3, cards.length * 0.6);
    const commands = !tagalog && commandsIn(cards);
    return { small, the, tagalog, deeds, commands, words: yes > 1 && yes >= sorts.filter((n) => n < 0).length && yes * 3 >= sorts.length, signs: !commands && cards.filter((c) => signOf(c.term.trim(), c.meaning.trim())).length > 2, past: years.length > 1, isName: (w) => PROPER.test(w) || (names.has(w) && !small.has(w.toLowerCase())) };
  };
  // What has a name of its own: "largest island of the Philippines", "novel by Jose Rizal".
  const HAS_NAME = /^(?:an? |the |one of the )?(?:(?!of |that |which |who |the )[\p{L}-]+ ){0,4}?(?:society|organization|association|city|province|town|country|island|river|mountain|volcano|lake|sea|newspaper|novel|company|party|festival|god|goddess|planet|tribe|website|treaty)\b/iu;
  const ONE_NAMED = /^(?:an? |the |one of the )?(?:(?!of |that |which |who |the )[\p{L}-]+ ){0,4}?(?:city|province|town|country|island|river|mountain|volcano|lake|sea|newspaper|novel|company|festival|god|goddess|planet|website)\b/iu;
  const NOTHING = { small: new Set(), the: new Set(), tagalog: false, isName: (w) => PROPER.test(w) };
  // Endings of common words. "Nucleus" can be written small, "Kartilya" may be a name.
  const COMMON = /(?:ome|cyte|plast|ype|yme|ene|ele|ive|ore|us|um|on|er|or|ty|ism|ment|ness|sis|gen|ide|ase|ine|ule|ell|el|ing|asm|ics|logy|phy|ssue|ode|are|ram|ory|ure|age|ee|ant|ent|ence|ance|ist|ax|oid|ory|ble|cle|dle|ple|tle|ach|art|ain|one|ney|ood|ver|ck|sh|ght|ld|lt|nk|rk|rm|sk|ue)s?$/;

  /** A phrase as it goes on inside a sentence: "The process by which" -> "the process by which", but "Filipino writer who" stays. */
  function inside(text, known = NOTHING) {
    const m = text.match(/^(["'\u201c\u2018(]*)(\p{Lu}[\p{L}\u2019'-]*)(?=$|[\s,.;:)])(\s+\S+)?/u);
    if (!m || m[2] === 'I' || /^\p{Lu}[\p{Ll}\u2019'-]*\p{Lu}/u.test(m[2]) || (m[2].length > 1 && !/\p{Ll}/u.test(m[2])) || known.isName(m[2].replace(/[\u2019']s$/, ''))) return text;
    if (/[\u2019']s$/.test(m[2]) && !known.small.has(m[2].slice(0, -2).toLowerCase())) return text; // "Alzheimer's disease"
    if (/^\W*(?:Battle|Treaty|Siege|Cry|Republic|Kingdom|University|Gulf|Strait|Cape|Knights|Ring|Bill|Articles) of (?:the )?\p{Lu}/u.test(text)) return text; // "Battle of Mactan"
    const second = (m[3] || '').trim(), common = known.small.has(m[2].toLowerCase()) || DET.has(m[2].toLowerCase()) || PREP.has(m[2].toLowerCase()) || VERBS.has(m[2].toLowerCase()) || Boolean(baseOf(m[2].toLowerCase()) || fromPast(m[2].toLowerCase()));
    if (!common && /^\p{Lu}\p{Ll}/u.test(second) && !known.small.has(second.toLowerCase().replace(/\W+$/, ''))) return text; // "Union Pacific ..."
    if (/^\p{Lu}[\p{Lu}\d]/u.test(second) && !known.small.has(m[2].toLowerCase()) && !DET.has(m[2].toLowerCase()) && !PREP.has(m[2].toLowerCase()) && !VERBS.has(m[2].toLowerCase())) return text; // "Solaris XP"
    return m[1] + m[2][0].toLowerCase() + text.slice(m[1].length + 1);
  }

  /** A term inside a sentence. "Cell membrane" gets small letters; one that is a name, or might be, stays as it is. */
  function termInside(term, known = NOTHING) {
    const all = term.split(' '), rest = all.slice(1);
    if (/^\p{Lu}\p{Ll}+[\u2019']s$/u.test(all[0]) && !known.small.has(all[0].slice(0, -2).toLowerCase())) return term; // "Newton's first law"
    if (/^\p{Lu}[\p{L}]*\p{Lu}|\d/u.test(all[0]) || all.some((w) => known.isName(w.replace(/[^\p{L}]/gu, '')))) return term;
    const small = (w) => known.small.has(w.toLowerCase().replace(/[^\p{L}-]/gu, ''));
    if (rest.some((w) => /^\p{Ll}/u.test(w)) && !rest.some((w) => /^\p{Lu}/u.test(w))) return inside(term, { ...known, isName: () => false });
    return all.every((w) => small(w) || PREP.has(w.toLowerCase()) || DET.has(w.toLowerCase())) || (all.length === 1 && (COMMON.test(term) || isPlural(term)) && !known.tagalog) ? term.toLowerCase() : term;
  }

  /* ------------------------------------------------------------------ */
  /* What kind of thing a term is                                         */
  /* ------------------------------------------------------------------ */

  const headOf = (term) => { const t = term.replace(/\s*\([^)]*\)\s*/g, ' ').trim().replace(/(\p{L}{3}) (?:I{1,3}|IV|VI{0,3})$/u, '$1'), first = t.split(/\s(?:of|in|for|to|on|from|with|by|at|that|which|who|used|\p{Ll}+[^e]ed)\s/iu)[0].split(' '); return first[first.length - 1] || t; };
  const isDate = (term) => /^\W*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\b[\s\d,.\u2013-]*|(?:c\. ?|circa )?\d{3,4}(?:\s?(?:BCE?|AD|CE|s))?(?:\s?[-\u2013]\s?\d{2,4})?)$/i.test(term.trim());

  function person(term, meaning, known = NOTHING) {
    const all = term.split(' '), first = meaning.toLowerCase().split(/\s(?:who|that|which|of|from|and|in)\s|,/)[0].split(/\s+/).map((w) => w.replace(/[^\p{L}-]/gu, ''));
    if (/\d/.test(term) || all.some((w) => EVENTS.has(w.toLowerCase())) || !/^\p{Lu}/u.test(term) || /^(?:The|A|An|La|El|Ang)$/.test(all[0]) || !all.every((w) => /^\p{Lu}|^(?:da|di|du|de|del|dela|la|los|san|van|von|ter|y|ng|the|of|ibn|bin|al)$/u.test(w))) return false;
    if (all.length === 1 && ONE_NAME.has(all[0].toLowerCase()) && !HAS_NAME.test(meaning)) return true;
    if (all.length > 1 && all.length < 7 && (TITLES.test(all[0]) || FIRST_NAMES.has(all[0].toLowerCase()) || /^\p{Lu}[\p{Ll}-]+ (?:\p{Lu}\. )+\p{Lu}/u.test(term))) return true;
    if (isPlural(all[all.length - 1])) return false;
    const did = meaning.match(/\bwho (\p{Ll}+)/u);
    if (all.length === 1 && first.some((w) => PEOPLE.has(w)) && did && fromPast(did[1]) && !/^(?:an? |any |one |the |some)?(?:person|member|man|woman|student|citizen|people|one)\b/i.test(meaning)) return true; // "chieftain who defeated Magellan"
    if (all.length === 1 && !COUNT.has(all[0].toLowerCase()) && /^(?:wrote|led|founded|painted|composed|invented|discovered|proposed|formulated|fought|defeated|sculpted|authored|helped found) (?:the|an?|\p{Lu})/u.test(meaning)) return true;
    if (first.some((w) => PEOPLE.has(w)) || /\bwho\b/.test(meaning.split(/[.,;]/)[0])) return !/^(?:a|an|any|one|someone|the) (?:person|member|man|woman|student|citizen)s?\b/i.test(meaning) && (all.length > 1 || known.isName(term) || /^(?:an?|the) (?:\p{Lu}|first|great)/u.test(meaning));
    return all.length > 1 && all.length < 5 && all.every((w) => /^\p{Lu}[\p{Ll}\u2019'.-]+$|^\p{Lu}\.$|^(?:de|del|dela|la|los|van|von|y)$/u.test(w)) && /^(?:wrote|founded|led|painted|composed|invented|discovered|edited|fought|married|born|died|authored|translated|commanded|designed|established|organized|helped found|cared for|defended|proposed|formulated|sculpted|ruled|succeeded|killed|assassinated)\b/i.test(meaning);
  }

  // "A feeling connected to a word": what ends with -ing and is a thing.
  const ING_NOUN = words('building meeting training painting drawing setting recording reading writing opening ending feeling warning finding hearing saying ceiling clothing housing marking offering ranking rating spelling timing blessing beginning understanding greeting');
  // Known by one name.
  const ONE_NAME = words('plato socrates aristotle confucius euclid archimedes galileo michelangelo raphael donatello homer hippocrates pythagoras buddha muhammad jesus moses cleopatra napoleon voltaire lapulapu humabon sikatuna lakandula rizal mabini aguinaldo quezon marcos aquino magellan');
  const ONE_OF = words('instance example version description representation combination mixture ball lack source sign symbol model map cluster clump band stream string row column table style copy sample pool measure sheet drop pile stack plan draft student segment block chain layer strand bundle type kind form part piece group series collection branch system member method state unit way set list variety class category family pair body field network sequence layer'.replace(' way ', ' '));
  const WITH_THE = /^(?:first|last|only|main|same|most|least|next|total|entire|whole(?! number)|middle|average|central|outer|inner|outermost|innermost|upper|lower|left|right|front|opposite|\w+est|basic unit)\b/i;
  const NTH = /^(?:second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)) (?!centur)/i;
  // "The ability to do work", "the relationship between two things".
  const TO_DO = /^(?:ability|right|tendency|capacity|power|need|desire|willingness|freedom|duty|obligation|authority|opportunity|process|way|time|place)$/;

  /** The words of a bare meaning with the article they need: "movement of water" -> "the movement of water". */
  function withArticle(text) {
    const pair = text.match(/^\p{L}+ (?:and|or) \p{L}+ (\p{Ll}+)\b/u);
    if (pair && !DET.has(text.split(' ')[0].toLowerCase()) && PREP.has(pair[1])) return pair[1] === 'of' ? `the ${text}` : / and /.test(pair[0]) ? text : `${an(text)} ${text}`; // "the time and place of a story"
    const all = text.split(/\s+/), low = all.map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, ''));
    let end = low.findIndex((w, i) => i && (PREP.has(w) || /^(?:that|which|who|whose|whom|used|to|is|are|made|and|or)$/.test(w) || /^(?:using|containing|consisting|showing|involving|including)$/.test(w) || ((NEEDS_BE.has(w) || w === 'ready' || w === 'full') && (PREP.has(low[i + 1]) || low[i + 1] === 'to')) || ((PARTICIPLE[w] || /[^e]ed$/.test(w) || (fromPast(w) && low[i + 1] !== 'of') || (/ing$/.test(w) && fromIng(w) && low[i + 1] !== 'of')) && (PREP.has(low[i + 1]) || DET.has(low[i + 1]))) || /[,;:(]$/.test(all[i - 1]) || /^[(\u2013\u2014-]/.test(all[i])));
    if (end < 0) end = all.length;
    const head = low[end - 1] || '';
    if (/^(?:most|least)$/.test(low[0]) && !isPlural(head) && end > 1) return `the ${text}`;
    if (/^brains of |^(?:philippine )?national (?:anthem|flower|bird|tree|animal|fruit|sport|language|costume|dance|leaf|fish|gem|flag)\b|^reasons? why\b/i.test(text)) return `the ${text}`;
    if (/^(?:any|some|every|no)(?:one|thing|body)\b/i.test(text)) return text;
    if ((NTH.test(text) && !isPlural(head)) || /^only /i.test(text)) return `the ${text}`;
    if (/^\d+(?:st|nd|rd|th)[ -]century \p{L}/iu.test(text) && !isPlural(head)) return `${an(text)} ${text}`;
    if (DET.has(low[0]) || /^\p{N}/u.test(low[0]) || isPlural(all[end - 1] || '') || (MASS.has(head) && low[end] !== 'of' && !(head === 'government' && end > 1))) return text;
    if (WITH_THE.test(text)) return `the ${text}`;
    if (low[end] === 'of') return ONE_OF.has(head) ? `${an(text)} ${text}` : `the ${text}`;
    if ((low[end] === 'to' && TO_DO.test(head)) || (low[end] === 'between' && !/^(?:agreement|bond|conflict|fight|contract|treaty|war|battle)$/.test(head))) return `the ${text}`;
    // "heat transfer by direct contact", "molten rock", "rule by a king".
    if ((end > 1 && MASS.has(low[end - 2]) && /^(?:transfer|loss|flow|production|consumption|storage|management|use|usage|treatment|control)$/.test(head)) || /^molten /i.test(text) || (head === 'rule' && low[end] === 'by')) return text;
    if (isAbstract(head) && !/^(?:process|movement|government)$/.test(head)) return text;
    return `${an(text)} ${text}`;
  }

  /* ------------------------------------------------------------------ */
  /* Taking a meaning apart                                              */
  /* ------------------------------------------------------------------ */

  const SHORTENED = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|Mt|Ft|Dept|Inc|Ltd|Co|Corp|vs|etc|e\.g|i\.e|Fig|No|Vol|al|Gen|Gov|Sen|Rep|Atty|Engr|approx|ca|cf|Ph\.D|U\.S|a\.m|p\.m)|\b\p{Lu})\.$/u;
  /** The first sentence of a text and what comes after it. */
  function firstSentence(text) {
    for (const m of text.matchAll(/[.!?]["\u201d\u2019')\]]*\s+(?=["\u201c\u2018'(]?[\p{Lu}\d])/gu)) { const first = text.slice(0, m.index + m[0].trimEnd().length); if (!SHORTENED.test(first) || (/\b(?:U\.S|etc|a\.m|p\.m|Jr|Sr)\.$/.test(first) && /^\s*(?:It|This|These|The|He|She|They|In|An?|However)\s/.test(text.slice(first.length)))) return [first, text.slice(first.length).trim()]; }
    return [text, ''];
  }

  const LABELLED = /^([^.:;]{2,34}): (.+?)\. ([^.:;]{2,34}): (.+)$/;
  /** "Plant Cell: Present. Animal Cell: Absent" -> [["Plant Cell", "Present"], ["Animal Cell", "Absent"]], from a table. */
  Isk.columnsIn = function (meaning) {
    if (!LABELLED.test(meaning)) return null;
    const parts = meaning.split(/\.\s+(?=[^.:;]{2,34}: )/).map((p) => p.match(/^([^:]{2,34}): ([\s\S]+)$/)), out = parts.filter(Boolean).map((m) => [m[1].trim(), m[2].replace(/\.$/, '').trim()]);
    return out.length > 1 && out.length === parts.length && new Set(out.map(([l]) => l.toLowerCase())).size === out.length ? out : null;
  };

  /** Does the main part of this text have a verb of its own, so that it is a sentence already? */
  function isWhole(text) {
    const all = text.split(/\s+/), low = all.map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, ''));
    // "Molecules move from high to low concentration", "organisms best suited to their environment survive".
    if (isPlural(all[0]) && !/^(?:sports|goods|sales|savings|customs|arms|systems|operations)$/.test(low[0])) {
      if (VERBS.has(low[1]) && (PREP.has(low[2]) || THING.has(low[2]) || /ly$|^(?:apart|together|away|past|up|down|back|closer|faster|slower)$/.test(low[2] || '') || (low.length === 2 && !NOUNISH.has(low[1])))) return true;
      if (low.length > 4 && !/^(?:to|that|which|who)$/.test(low[low.length - 2]) && !PREP.has(low[low.length - 2]) && !DET.has(low[low.length - 2]) && /^(?:form|divide|appear|separate|combine|collide|meet|collapse|shrink|multiply|benefit|survive|die|move|grow|decrease|increase|rise|fall|occur|happen|disappear|change|break|live|reproduce|melt|expand|contract|evolve|evaporate|condense)$/.test(low[low.length - 1])) return true;
    }
    // "Two nuclei form", "both species benefit", "cytoplasm divides".
    const last = low[low.length - 1], before = all[all.length - 2] || '';
    if (low.length > 1 && low.length < 6 && !low.some((w, i) => i && i < low.length - 1 && (PREP.has(w) || /^(?:that|which|who|to|and|or)$/.test(w)))) {
      if ((isPlural(before) || low[0] === 'both') && /^(?:form|divide|appear|separate|combine|collide|meet|collapse|shrink|multiply|benefit|move|grow|die|melt|expand|contract|evaporate|condense|survive|disappear)$/.test(last) && low.length > 2) return true;
      if (baseOf(last) && !NOUNISH.has(baseOf(last)) && !isPlural(before) && !DET.has(low[low.length - 2]) && !PREP.has(low[low.length - 2]) && !/^(?:leaves|lives|means|needs|wants|goods)$/.test(last)) return true;
    }
    // "Private individuals own businesses", "government controls major industries", "liquid turns into gas".
    const deed = low.findIndex((w, i) => i && i < 4 && VERBS.has(w) && NOUNISH.has(w) && isPlural(all[i - 1]) && low.length - i === 2 && isPlural(all[i + 1]) && !DET.has(low[i - 1]));
    if (deed > 0 && !low.slice(0, deed).some((w) => PREP.has(w))) return true;
    for (let i = 0; i < low.length; i++) {
      const w = low[i], next = low[i + 1] || '';
      if (i && i < 5 && baseOf(w) && !isPlural(all[i - 1]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !/[,;:]$/.test(all[i - 1])) {
        if (LINKED.test(low.slice(i).join(' ')) || next === 'but') return true;
        if (NOUNISH.has(baseOf(w)) && sure(low[i - 1]) && low.length - i > 2 && !PREP.has(next) && !PARTICIPLE[next] && !/^(?:that|which|who|and|or|used|made|is|are|to)$|[^e]ed$|ing$/.test(next)) return true;
      }
      if (i && /^(?:that|which|who|whose|whom|where|when|because|if|while|whether|how|why|what|as|but)$/.test(w)) return false;
      if (i && AUX.has(w)) return true;
      if (i && ONLY_PAST.has(w)) return true;
      if (i > 0 && (fromPast(w) || (baseOf(w) && (!NOUNISH.has(baseOf(w)) || /^(?:the|an?|its|their|his|her)$/.test(next))) || (VERBS.has(w) && !NOUNISH.has(w) && isPlural(all[i - 1]))) && (THING.has(next) || LINKED.test(`${w} ${next}`)) && !PREP.has(low[i - 1])) return true;
      // "Germany and Italy form a military alliance".
      if (i > 1 && VERBS.has(w) && /^(?:the|an?|its|their)$/.test(next) && !PREP.has(low[i - 1]) && !DET.has(low[i - 1]) && !/^(?:and|or|not|to)$/.test(low[i - 1]) && !/[,;:]$/.test(all[i - 1])) return true;
      if (i > 0 && baseOf(w) && !NOUNISH.has(baseOf(w)) && !/^(?:leaves|lives|means|does|wants|needs|demands)$/.test(w) && next && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !isPlural(all[i - 1])) return true;
      if (i > 0 && i < 4 && VERBS.has(w) && !NOUNISH.has(w) && isPlural(all[i - 1]) && next && !/[,;:]$/.test(all[i - 1]) && !(PAST[w] === w && /^(?:together|by|in|into|on)$/.test(next))) return true; // "cells come only from"
      // "An object at rest stays at rest unless ...".
      if (i > 1 && /^(?:stays|remains|moves|travels|occurs|happens|flows|rises|falls|turns|changes|returns|increases|decreases|depends|exists|continues)$/.test(w) && DET.has(low[0]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !isPlural(all[i - 1]) && (!next || PREP.has(next) || /ly$|^(?:the|its|their|as|if|unless)$/.test(next))) return true;
      if (/[,;:(]$/.test(all[i]) && i > 2) return false;
    }
    return false;
  }

  /**
   * Is a line of a lesson something that is said, and not the name of a thing? "Allows overlap", "Operating system
   * executes programs", "Storage systems organized in hierarchy" and "Improve reliability" are no terms to remember.
   */
  Isk.isStatement = function (text) {
    const all = text.replace(/\s*\([^)]*\)/g, '').trim().split(/\s+/), low = all.map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, '')), [w = '', next = ''] = low;
    if (low.length < 2 || /\w\(\)/.test(text)) return false;
    if (/^(?:only|not|never|always|usually|sometimes|often|also|just|please|either|neither|even|how|initially)$/.test(w)) return true;
    if (VERBS.has(w) && (!NOUNISH.has(w) || THING.has(next)) && !/^(?:mean|live|lead|leave|lower|clean|close|complete|direct|correct|free|slow|open|own|present|separate|express|extract|found|lay)$/.test(w)) return true;
    if (baseOf(w) && !NOUNISH.has(baseOf(w)) && !/^(?:lives|leaves|means|needs|wants)$/.test(w)) return true;
    if (low.length > 2 && /[^aiou]ly$/.test(low[low.length - 1]) && !/(?:family|supply|assembly|anomaly|monopoly|july|italy|reply|rally|jelly|belly|bully|ally)$/.test(low[low.length - 1]) && VERBS.has(w)) return true;
    return low.some((x, i) => {
      if (!i) return false;
      const before = low[i - 1], after = low[i + 1] || '', does = baseOf(x);
      if (/^(?:is|are|was|were|has|had|can|must|will|cannot)$/.test(x) || (ONLY_PAST.has(x) && x !== 'saw')) return true;
      if (DET.has(before) || PREP.has(before) || /^(?:and|or|vs)$/.test(before)) return false;
      if (does && !isPlural(all[i - 1]) && (!NOUNISH.has(does) ? !/^(?:leaves|lives|means|wants|demands)$/.test(x) : THING.has(after) || (x === 'needs' && after))) return true;
      if (VERBS.has(x) && !NOUNISH.has(x) && isPlural(all[i - 1]) && after) return true;
      return /(?:[^e]ed|ing)$/.test(x) && Boolean(fromPast(x) || fromIng(x)) && /^(?:in|into|by|to|for|with|from|as|on)$/.test(after) && low.length > 4;
    });
  };

  /** Is this a whole sentence that can stand in a paragraph? */
  Isk.isSentence = (text) => { const t = text.trim(), n = t.split(/\s+/).length; return n > 3 && !/[:?]$/.test(t) && !/^(?:\p{Ll}|["\u201c]?\p{Ll})/u.test(t) && (Isk.isTagalog(t) ? isWholeTagalog(t) || (n > 5 && /[.!]$/.test(t)) : (n > 4 && /[.!]["\u201d\u2019')\]]*$/.test(t) && (hasVerb(t) || n > 9)) || isWhole(t) || (n > 7 && hasVerb(t))); };

  /** Is there a verb of the main part anywhere? Asked for a text that names its own term. */
  function hasVerb(text) {
    const all = text.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/), low = all.map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, ''));
    return low.some((w, i) => {
      if (!i || /^(?:that|which|who|whom|whose|to)$/.test(low[i - 1])) return false;
      const next = low[i + 1] || '', does = baseOf(w), after = THING.has(next) || (!NOUNISH.has(does || fromPast(w)) && (PREP.has(next) || /^\p{Lu}/u.test(all[i + 1] || '')));
      return AUX.has(w) || ONLY_PAST.has(w) || (Boolean(fromPast(w) || does) && after && !AUX.has(low[i - 1]));
    });
  }

  /** "... into faster storage, main memory can be viewed as a cache": two sentences with only a comma between them. */
  function untangle(text) {
    const m = !/^(?:when|if|after|before|because|although|while|since|as|in|on|during|once|unlike)\s/i.test(text) && text.match(/^(.{20,}?|an? .{10,}?), ((?:the |an? )?[\p{L}-]+(?: [\p{L}-]+){0,2} (?:is|are|was|were|can|has|have|will|must|does|do) .+)$/u);
    if (m && !/^(?:which|that|who|whom|whose|and|or|but|nor|where|when|while|because|since|if|as|so|although|though|thus|usually|also|then|it)\b/i.test(m[2]) && m[1].split('(').length === m[1].split(')').length) return [m[1], `${capital(m[2])}.`];
    const dash = text.match(/^(.{12,}?) [-\u2013\u2014] (\p{Ll}+) (.+)$/u);
    return dash && baseOf(dash[2]) && !NOUNISH.has(baseOf(dash[2])) ? [dash[1], `It ${dash[2]} ${dash[3]}.`] : [text, ''];
  }

  /** Is an item of a list the name of a thing, or a deed, and not a remark such as "secondary storage is limited"? */
  const isItem = (s) => !isWhole(s) && !/^(?:not|no|never|if|else|while|when|then|again|also|initially|because|but|this|these|it|they)\b|[<>]/i.test(s) && !(baseOf(s.split(' ')[0].toLowerCase()) && THING.has((s.split(' ')[1] || '').toLowerCase())) && !/[?!\u2026=]|: /.test(s) && s.split(' ').length < 13 && !QUALITY.test(s) && !/^(?:advantages|disadvantages|applications?|problems?|issues|examples?|others?|uses|notes?|introduction|overview|summary|definition|history|etc)$/i.test(s);
  const isDeed = (s) => { const [w, next = ''] = s.toLowerCase().split(' '); return VERBS.has(w) && (!NOUNISH.has(w) || THING.has(next)); };
  const DEEDS = /^(?:steps?|stages?|phases?|goals?|aims?|objectives?|functions?|tasks?|duties|roles?|responsibilit(?:y|ies)|ways?|methods?|rules?|principles?|uses?|purposes?|activit(?:y|ies)|procedures?|process(?:es)?|strateg(?:y|ies)|techniques?|skills?|habits|laws?|services|operations?|sequence|cycle)$/i;
  /** Do these add up to "The three ... are A, B and C"? All names of things, or all something to do. */
  const isClass = (items, head) => { const deeds = items.filter(isDeed).length, doing = items.filter((s) => /^\p{L}+ing (?:the|an?|its|their) /iu.test(s)).length; return items.every(isItem) && (!doing || doing === items.length || DEEDS.test(head)) && (!deeds || (DEEDS.test(head) && items.every((s) => VERBS.has(s.split(' ')[0].toLowerCase())))) && (deeds || items.every((s) => s.split(' ').length < 9 || /\b(?:that|which|who|of|for|between)\b/.test(s))); };
  // Words that say how something is. "Layered" is no thing that could be "the lower levels".
  const QUALITY = /^(?:new|ready|simple|modular|running|waiting|terminated|active|passive|fast|slow|hard|soft|open|closed|free|static|dynamic|\w+ly \w+ed|\w+[^e]ed)$/i;
  /** "Temporary memory, loses data when ..." is "temporary memory that loses data when ...": what it is and what it does. */
  function withThat(text, term, plural, known) {
    const m = text.match(/^([^,:;()]{4,80}), (?:and )?((?:also |usually |often |always |mainly )?(\p{Ll}+)(?: (.+))?)$/u);
    if (!m || m[1].split(' ').length > 9 || isWhole(m[1])) return [text, ''];
    const [, what, does, w, on = ''] = m, first = what.split(' ')[0].toLowerCase(), next = on.split(' ')[0].toLowerCase(), base = baseOf(w), acts = (base && (!NOUNISH.has(base) || THING.has(next) || PREP.has(next))) || ONLY_PAST.has(w) || (PAST[w] && THING.has(next)) || (plural && VERBS.has(w) && (!NOUNISH.has(w) || THING.has(next)));
    if (!acts || baseOf(first) || fromPast(first) || VERBS.has(first) && !NOUNISH.has(first) || AUX.has(first) || PREP.has(first)) return [text, ''];
    if (/^[A-Z][A-Z\d/&]{1,6}s?$/.test(term) && lettersOf(what, term)) return [what, `${plural ? 'They' : 'It'} ${does}.`];
    if (/^(?:\p{L}+ly )?\p{L}+[^e]ed$/u.test(what) || NEEDS_BE.has(first)) return [`${plural ? 'are' : 'is'} ${what[0].toLowerCase()}${what.slice(1)} and ${does}`, ''];
    return [`${what} ${person(term, what, known) ? 'who' : 'that'} ${does}`, ''];
  }
  // "The process plants use to make food": a thing, and what is said about it.
  const ABOUT_IT = /^(?:the |an? )?(?:process|way|method|amount|quantity|place|point|time|day|period|step|thing|things|part|area|money|rate|level|distance|degree|extent|price|person) (?:the |an? )?(?:\p{Ll}+s|people|you|we|they|it|\p{Ll}+) (?:\p{Ll}+)\b/u;
  /** Notes leave out "the": "body cannot control blood sugar" -> "the body cannot control blood sugar". */
  function withThe(text, known) {
    const all = text.split(' '), low = all.map((w) => w.toLowerCase().replace(/[^\p{L}'\u2019-]/gu, '')), first = low[0];
    if (/^(?:when|if|as) /i.test(text)) { const [, w, more] = text.match(/^(\S+) (.+)$/); return `${w.toLowerCase()} ${withThe(more, known).replace(/, (.+)$/, (_, x) => `, ${withThe(x, known)}`)}`; }
    if (DET.has(first) || PREP.has(first) || /^(?:only|both|few)$/.test(first) || /^\p{N}/u.test(all[0]) || (/^\p{Lu}/u.test(all[0]) && inside(text, known) === text)) return inside(text, known);
    const verb = low.findIndex((w, i) => i && i < 5 && (AUX.has(w) || (baseOf(w) && !isPlural(all[i - 1])) || ONLY_PAST.has(w) || fromPast(w)));
    if (verb < 1 || low.slice(0, verb).some((w) => PREP.has(w) || w === 'and' || w === 'or') || isPlural(all[verb - 1])) return inside(text, known);
    return canCount(low[verb - 1]) || UNIQUE.has(low[verb - 1]) || /[\u2019']s$/.test(all[0]) || /^(?:government|conflict|side|end|top|bottom|time|answer|result|public|state)$/.test(low[verb - 1]) ? `the ${inside(text, known)}` : inside(text, known);
  }
  // What stands over all kinds of remarks, and says nothing about them itself.
  const HEADING = /^(?:advantages?|disadvantages?|benefits?|problems?|issues?|notes?|reasons?|causes?|effects?|results?|examples?|uses?|features?|characteristics?|motivation|observations?|introduction|overview|summary|conclusion|definition|history|background|importance|purpose|goals?|aims?|objectives?|functions?|solutions?|questions?|answers?|steps?|ideas?|facts?|tips?|reminders?|points?|parts?|types?|kinds?|examples?|chapter|lesson|module|unit|topic|part|remarks?|rules?|properties|assumptions?|limitations?|challenges?|trends?|findings?|recommendations?|implementation|analysis|discussion|comparison)$/i;
  const LAWS = /^(?:law|principle|theory|theorem|rule|hypothesis|doctrine|postulate|axiom)$/i;
  // Something goes on in these: "In diffusion, molecules move ...". Of other words such a sentence is what they mean.
  const IN_IT = /(?:[a-z]{3}(?:[ts]ion|sis|ism)|(?:learn|mak|test|schedul|pag|process|condition|farm|teach|bond|fold|weather|sort|swapp|comput)ing|phase|phase|cycle|race|eclipse|economy|market|period|stage|era)$/i;
  const HAPPENS = /^(?:war|battle|revolt|revolution|rebellion|uprising|siege|massacre|protest|strike|treaty|conference|convention|expedition|voyage|election|invasion|occupation|trial|execution|assassination|proclamation|declaration|annexation|surrender|landing|discovery|arrival|eruption|cry|campaign|incident)$/i;
  const ENGLISH = /\b(?:the|of|and|is|are|that|which|who|to|by|for|with|from|was)\b/i;

  // "Big, strong and fast" says how something is. "Rain, snow, sleet and hail" are things.
  const HOW = /^(?:large|little|quick|smart|wise|clever|angry|wealthy|silent|calm|proud|lazy|busy|tired|hungry|thirsty|sick|ill|ugly|polite|rude|huge|tiny|ancient|modern|intelligent|brilliant|elegant|extreme|big|small|strong|weak|fast|slow|tall|short|long|hot|cold|happy|sad|rich|poor|old|new|young|good|bad|hard|soft|high|low|deep|wide|thin|thick|bright|dark|loud|quiet|heavy|light|clean|dirty|wet|dry|rough|smooth|clear|simple|easy|safe|cheap|true|false|brave|honest|kind|loyal|\p{L}+(?:ous|ful|ive|able|ible|less|ish|ly|ic|ed))$/u;
  /** "Rain, snow, sleet and hail" -> its items, or null: three or more short names with nothing but commas between them. */
  function commaItems(text) {
    if (!/^[^.;:()?!\u2026=]+\.?$/.test(text)) return null;
    const items = text.replace(/\.$/, '').split(/,\s*(?:(?:and|or|at|&)\s+)?/).flatMap((s, i, all) => (i === all.length - 1 && all.length > 1 ? s.split(/\s+(?:and|or|at|&)\s+/) : [s])).map((s) => s.trim());
    if (items.length < 3 || items.length > 12 || !text.includes(', ') || items.some((s) => !s || s.split(/\s+/).length > 3)) return null;
    const first = items.map((s) => s.split(/\s+/)[0].toLowerCase()), deeds = first.filter((w) => VERBS.has(w) && !NOUNISH.has(w)).length;
    if (items.some((s) => s.split(/\s+/).some((w, i) => AUX.has(w.toLowerCase()) || /^(?:that|which|who|when|where|because|if|not|no|etc|ito|ay|ang|ng|sa|mga|siya|sila)$/i.test(w) || (i && (DET.has(w.toLowerCase()) || PREP.has(w.toLowerCase()))))) || first.some((w) => DET.has(w) || PREP.has(w) || (baseOf(w) && !NOUNISH.has(baseOf(w))) || /ly$/.test(w)) || (baseOf(first[0]) && items[0].includes(' '))) return null;
    return items.filter((s) => HOW.test(s.toLowerCase())).length * 2 < items.length && (!deeds || deeds === items.length) && !/^\p{Lu}[^,]* \p{Lu}[^,]*, [^,]+, \d/u.test(text) ? items : null;
  }

  /** What a meaning lists, or null. Reviewers keep lists as "Prophase; Metaphase; Anaphase". */
  Isk.listItems = function (meaning) {
    const items = meaning.split(/\s*[;\n]\s*/).map((s) => s.trim()).filter(Boolean);
    return items.length > 1 ? items : commaItems(meaning.trim());
  };

  // How a dictionary says what an adjective means: "existing in large quantities", "easily broken", "no longer in use".
  const HOW_START = /^(?:very|extremely|highly|not|no|no longer|full|filled|able|unable|likely|lacking|having|showing|existing|causing|lasting|happening|occurring|feeling|being|willing|unwilling|hard|easy|difficult|too|never|always|almost|relating|related|belonging|without|beyond|open|ready|worthy|marked|known for|tending|easily)\b/;
  const HOW_END = /(?:ous|ful|ive|able|ible|less|ish|ic|al|ent|ant|ile|ete|ed|id|ary|ory|ose|ine|ate|en|y)$/;
  // "Break the ice", "give up", "put up with".
  const PHRASE = /^\p{L}+ (?:(?:the|an?|your|one[\u2019']s) .+|it|(?:off|on|up|out|down|in|over|away|into|through|after|back|along|around)(?: (?:with|to|on|for|from|of))?)$/iu;
  /**
   * Is this a word and what it means, as in a dictionary: "Candid - honest and direct", "kumain - to eat", "Give up - to stop
   * trying"? 1: yes. -1: no, its term is the name of a thing. 0: only the other cards can tell.
   */
  function wordly(term, meaning) {
    const low = term.toLowerCase().trim(), all = low.split(/\s+/), said = meaning.trim().toLowerCase().replace(/[.\s]+$/, ''), each = said.split(/[\s,]+/), [first, next = '', third = ''] = each, one = singular(low);
    if (each.length > 14 || all.length > 7 || /[^\p{L}\s'\u2019-]/u.test(term) || /^\p{Lu}{2,}s?$/u.test(term.trim()) || PROPER.test(term.trim()) || HEADING.test(low)) return -1;
    const phrase = PHRASE.test(low) && !DET.has(all[0]) && !PREP.has(all[0]) && (VERBS.has(all[0]) || !(COUNT.has(all[0]) || MASS.has(all[0]) || PEOPLE.has(all[0])));
    if (all.length > 1) return (phrase && first === 'to') || ((phrase || PREP.has(all[0])) && (HOW_START.test(said) || /ing$/.test(first))) ? 1 : first === 'to' ? -1 : 0;
    if (COUNT.has(one) || MASS.has(low) || UNIQUE.has(low) || PEOPLE.has(one)) return -1;
    const named = () => (isAbstract(low) || isPlural(term.trim()) ? -1 : 0);
    if (each.length === 1 && HOW.test(first)) return 1;
    if (first === 'to' && next) return /\b(?:something|someone|somebody|oneself)\b/.test(said) || (VERBS.has(low) && !NOUNISH.has(low)) || (/(?:ize|ise|ify|ate)$/.test(low) && !isAbstract(low)) || each.length < 3 ? 1 : named();
    return HOW_END.test(low) && (HOW_START.test(said) || /^can(?:not)?$/.test(first) || HOW.test(first) || ADJECTIVE.has(first) || NEEDS_BE.has(first) || (/^(?:and|or)$/.test(next) && HOW.test(third))) ? 1 : named();
  }
  // "Largest planet - Jupiter", "Capital of Japan - Tokyo", "National bird - Philippine Eagle", "Father of Genetics - Gregor Mendel".
  const ROLE = /^(?:the )?(?:(?:philippine |our )?national |official |(?:most|least) \p{L}+ |(?:first|second|third|fourth|fifth|last|only|main|current|former|(?!(?:for|inter|harv|requ|gu|cont|prot|conqu|dig|arr|ch|pri|v|w|t|n|b|p|qu|r)est)\p{L}+est|\d+(?:st|nd|rd|th)) (?!aid\b|class\b|century\b)|(?:capital(?: city)?|currency|symbol|father|mother|founder|co-founder|author|writer|inventor|discoverer|president|king|queen|hero|leader|composer|painter|director|developer|creator|designer|owner|birthplace|hometown|pen name|real name|nickname|language|birthday) of )\p{L}/iu;
  // "Boiling point of water - 100 \u00b0C".
  const MEASURE = /^(?:point|speed|velocity|temperature|pressure|number|value|amount|length|width|height|depth|distance|mass|weight|volume|area|density|age|population|percentage|rate|capacity|size|total|sum|average|angle|frequency|wavelength|duration|acceleration|gravity|constant|radius|diameter|elevation|altitude|gdp)$/i;
  const VALUE = /^(?:about |around |approximately |more than |less than |over |almost |nearly |[~\u2248$\u20b1] ?)?[-\u2212]?\d[\d,.]*(?: ?[x\u00d7] ?10\S*)?(?: ?(?:%|\u00b0|\p{L}).{0,24})?$/iu;
  // Commands, functions and shortcuts: "ls - list files", "SELECT - retrieve rows", "print() - show text", "Ctrl + C - copy the text".
  const SQL = words('select insert update delete create alter drop truncate join where union merge commit rollback grant revoke order group');
  const COMMANDS = words('ls cd mkdir rmdir rm cp mv pwd grep chmod chown sudo ping ps ssh scp echo nano vi vim df du wget curl whoami uname ifconfig ipconfig netstat traceroute tracert nslookup apt apt-get yum xcopy robocopy cls chkdsk attrib awk sed tar gzip gunzip unzip passwd useradd userdel usermod systemctl printf scanf cout cin');
  // These are common words too, so they only count as they are typed there: "cat" or "SELECT".
  const COMMANDS_TOO = new Set([...SQL, ...words('cat kill touch man find head tail less more top dir copy del ren move type sort wc diff ln history exit clear date cal who describe input print open append return')]);
  // What a command does, beside the verbs above.
  const DO = words('clear clone commit exit format highlight log mount paste reboot refresh reload stage zip zoom');
  // "Change directory" is something to do, "process status" is a thing.
  const DO_ONE = words('change copy move print search list show display start stop run test cut update mount format switch log exit edit view open close clear filter sort count install download restart link join group merge commit push pull clone undo paste stage zoom');
  /** What to call it, or ''. `any`: a phone wrote "Cat" or "Select" with a capital. */
  const commandOf = (term, any = false) => {
    const t = term.trim(), low = t.toLowerCase(), all = low.split(/\s+/);
    if (/^(?:ctrl|alt|shift|win(?:dows)?|cmd|fn) ?[+-] ?\S/.test(low) || /^F(?:\d|1[0-2])$/.test(t)) return 'shortcut';
    if (/^[\w.]+\([^()]{0,20}\)$/.test(t)) return 'function';
    if (all.length > 4) return '';
    return COMMANDS.has(all[0]) || (/^(?:git|npm|docker|pip|composer|kubectl)$/.test(all[0]) && all.length > 1) || (COMMANDS_TOO.has(all[0]) && (any || t === low || t === t.toUpperCase())) ? 'command' : '';
  };
  /** A command even when nothing else in the lesson is one. "CD", "WHO" and "F1" can be anything. */
  const sureCommand = (term) => { const t = term.trim(), [w] = t.split(/\s+/); return COMMANDS.has(w) || /^(?:git|npm|docker|pip) [a-z]/.test(t) || /^(?:ctrl|alt) ?[+-] ?\S/i.test(t) || /^[a-z_][\w.]*\(\)$/.test(t) || (SQL.has(w.toLowerCase()) && t === t.toUpperCase()); };
  const DATABASE = /\b(?:tables?|rows?|records?|columns?|databases?|data|tuples?|views?)\b/i;
  /** Is this a list of commands: false, true, or 'any' when also "Kill" and "Select" are. */
  function commandsIn(cards) {
    const terms = cards.map((c) => c.term.trim()), low = terms.map((t) => t.toLowerCase().split(/\s+/)[0]), sql = low.filter((w) => SQL.has(w)).length > 2 && cards.filter((c) => DATABASE.test(c.meaning)).length > 1;
    const any = sql || low.filter((w) => COMMANDS.has(w)).length > 2;
    return (any || terms.some(sureCommand)) && terms.filter((t) => commandOf(t, any)).length > Math.max(1, terms.length * 0.4) && (any ? 'any' : true);
  }
  Isk.isCommand = (term, known) => Boolean(known.commands && commandOf(term, known.commands === 'any'));
  const withIng = (v) => (/ie$/.test(v) ? `${v.slice(0, -2)}ying` : /[^eoy]e$/.test(v) ? `${v.slice(0, -1)}ing` : /^[^aeiou]*[aeiou][bdgmnprt]$/.test(v) ? `${v}${v[v.length - 1]}ing` : `${v}ing`);
  /** "change directory" -> "change the directory", "create new file" -> "create a new file": notes leave out the small words. */
  const withSmallWords = (said) => said.replace(/^(\p{L}+) ((?:[\p{L}-]+ ){0,2})([\p{L}-]+)(?=$| (?:from|to|in|into|on|of|with|for|by|as|at)\b)/u, (all, verb, before, last) => {
    const [first] = `${before}${last}`.toLowerCase().split(' ');
    if (DET.has(first) || PREP.has(first) || isPlural(last) || !(canCount(last.toLowerCase()) || /^(?:directory|folder|file|database|table|column|row|record|screen|password|path|line|character|command|cursor|variable|repository|branch|package|connection|process|service|session|window|tab|page|calendar|manual|history)$/i.test(last)) || / (?:and|or) /.test(` ${before}`)) return all;
    return `${verb} ${/^(?:new|another|single|temporary|blank|backup|copy)$/.test(first) || /^(?:create|make|add|open|insert)$/i.test(verb) ? an(first) : 'the'} ${before}${last}`;
  });
  /** What a card of such a list says: "The \u201cls\u201d command lists files." */
  function command(a, card, known) {
    const said = withSmallWords(card.meaning.trim().replace(/[.\s]+$/, '').replace(/^(?:used |it is used )?to (?=\p{L})/iu, '')), [w0, next = ''] = said.toLowerCase().split(/\s+/), w = w0.replace(/\W+$/, ''), kind = commandOf(a.term, known.commands === 'any'), does = (v) => VERBS.has(v) || DO.has(v), out = { ...a, command: kind, plural: false, person: false, old: false };
    if (/^(?:list|columns|date|whole)$/.test(a.kind) || a.rest) return a;
    // "Ctrl + S: save" is not enough for "The shortcut saves."
    if (does(w) && /^\p{L}+(?: (?:all|up|down|out|in|back|on|off))?$/u.test(said)) return { ...out, kind: 'be', said: `is for ${withIng(w)}${said.slice(w.length)}` };
    const act = (v) => next !== 'of' && (w !== w0 || !NOUNISH.has(v) || !next || THING.has(next) || MASS.has(next) || PREP.has(next) || /^(?:and|or)$/.test(next) || isPlural(next) || /(?:ing|ed)$/.test(next) || DO_ONE.has(v)), root = baseOf(w) || (DO.has(w.replace(/s$/, '')) && w.replace(/s$/, ''));
    if (root && root !== w && act(root)) return { ...out, kind: 'verb', verb: w, said: inside(said, known) };
    if (does(w) && act(w)) return { ...out, kind: 'verb', verb: withS(w), said: `${withS(w)}${inside(said, known).slice(w.length)}`.replace(/(,| and| or) (\p{Ll}+)(?= (\p{L}+))/gu, (m, join, v, on) => (does(v) && (!NOUNISH.has(v) || THING.has(on) || isPlural(on) || DO_ONE.has(v)) && !PREP.has(on) ? `${join} ${withS(v)}` : m)) };
    if (a.kind === 'verb' && a.plural) return { ...out, command: '', kind: 'loose', said }; // "Ps: process status"
    if (/^(?:verb|passive|be)$/.test(a.kind)) return out;
    if (a.kind === 'doing' && !a.said.startsWith('to ')) return { ...out, kind: 'be', said: `is for ${withSmallWords(a.said)}` };
    return a;
  }
  /** "Au - Gold" or "Gold - Au": which of the two is the symbol. */
  const signOf = (term, meaning) => { const sign = /^(?:\p{Lu}\p{Ll}?|\p{L})$/u, word = /^\p{L}{3,}(?: \p{L}+)?$/u; return sign.test(term) && word.test(meaning) ? 'term' : sign.test(meaning) && word.test(term) ? 'meaning' : ''; };

  /**
   * What a card says: { kind, term, said, rest, ... }. Kinds: list, columns (from a table), date, noun ("a program that ..."),
   * verb ("controls ..."), past ("wrote ..."), passive ("used to ..."), doing ("setting a price"), goal ("to allocate ..."),
   * when, whole (a sentence of its own), sense (what a word means: "honest and direct"), role (who
   * or what it is: "Jupiter" for "Largest planet", or its `value`) and loose (only words). `said` is
   * written as it goes on inside a sentence. `command`: the term is a command, a function or a shortcut.
   */
  Isk.takeApart = function (card, known = NOTHING) {
    const a = apart(card, known), signs = known.signs && signOf(card.term.trim(), card.meaning.trim());
    if (signs === 'term') return { ...a, kind: 'sense', sign: true, said: inside(card.meaning.trim(), known), plural: false, person: false };
    if (!a.tagalog && (Isk.isCommand(card.term, known) || sureCommand(card.term))) { const own = command(a, card, known); if (own !== a) return own; }
    if (signs === 'meaning') return { ...a, kind: 'verb', verb: 'has', said: `${a.plural ? 'have' : 'has'} the symbol ${card.meaning.trim()}` };
    if (!a.tagalog && !a.rest && /^(?:loose|noun|whole)$/.test(a.kind)) {
      const said = card.meaning.trim().replace(/[.\s]+$/, ''), value = a.kind === 'loose' && VALUE.test(said) && MEASURE.test(headOf(a.term)), name = /^(?:the )?\p{Lu}[\p{L}'\u2019.-]*(?: (?:\p{Lu}[\p{L}'\u2019.-]*|of|the|de|del|dela|la|and|y|ng|at|sa|ang))*$/iu.test(said) && /^(?:the )?\p{Lu}/u.test(said);
      if (value || (ROLE.test(a.term) && said.split(/\s+/).length < 7 && (name || (a.kind === 'loose' && !/[\d;:?!=]|^(?:to|not|no|very|when|where|because|if|see|also|used|made|found|known)\b/i.test(said) && !/^\p{Ll}+(?:ing|ed)\b/u.test(said))))) return { ...a, kind: 'role', value, said, person: false, somebody: !value && /^\p{Lu}/u.test(said) && PEOPLE.has(headOf(a.term).toLowerCase()), plural: a.plural && !value };
      // In a list of commands "search for text in files" is something to do, like all the others.
      if (known.deeds && a.kind === 'noun' && a.bare && VERBS.has(said.split(/\s+/)[0].toLowerCase())) return { ...a, kind: 'loose', said };
    }
    if (a.tagalog || a.person || !(/^(?:goal|loose|doing|be)$/.test(a.kind) || (a.kind === 'verb' && /^can(?:not)?$/.test(a.verb)))) return a;
    const sure = wordly(a.term, card.meaning);
    return sure > 0 || (!sure && known.words) ? { ...a, kind: 'sense', said: a.kind === 'be' ? a.said.replace(/^(?:is|are) /, '') : inside(a.said, known).replace(/^to \p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase()) } : a;
  };
  function apart(card, known) {
    const term = card.term.trim(), meaning = card.meaning.trim(), tagalog = Isk.isTagalog(`${meaning} ${term}`) || (known.tagalog && !ENGLISH.test(`${term} ${meaning}`));
    const items = Isk.listItems(meaning), letters = items && /^[A-Z]{3,8}$/.test(term) && items.length < 9 && items.map((s) => s[0].toUpperCase()).join('') === term, base = { term, tagalog, plural: isPlural(headOf(term)) && !(/^\p{Lu}[\p{L}-]+$/u.test(term) && !COUNT.has(singular(term).toLowerCase()) && ONE_NAMED.test(meaning)), person: false };
    // `points`: what is said about the term, one remark after the other. They do not add up to a sentence.
    if (letters) return { ...base, kind: 'short', said: Isk.listing(items.map((s) => inside(s, known))), rest: '', long: items.length };
    // "Swaps out processes; balances the load": what it does, in one sentence.
    const does0 = (s) => { const [w = '', n = ''] = s.toLowerCase().split(/\s+/), root = base.plural ? (VERBS.has(w) ? w : '') : baseOf(w); return root && (THING.has(n) || (!NOUNISH.has(root) && !/^(?:and|or)$/.test(n))); };
    if (items && !tagalog && items.length < 6 && !DEEDS.test(headOf(term)) && !classOf(term, known).of && items.every(does0) && meaning.split(/\s+/).length < 45 && !/[?!:]/.test(meaning)) return { ...base, kind: 'verb', said: Isk.listing(items.map((s) => inside(s.replace(/[.\s]+$/, ''), known))), verb: items[0].split(/\s+/)[0].toLowerCase(), rest: '', long: meaning.split(/\s+/).length };
    if (items) return { ...base, kind: 'list', items, points: !isClass(items, headOf(term)) || /:|\?$/.test(term) || Isk.isStatement(term), ...classOf(term, known) };
    const columns = Isk.columnsIn(meaning);
    if (columns) return { ...base, kind: 'columns', columns };
    const [first, more1] = firstSentence(meaning), [main, more0] = untangle(first.replace(/[.\s]+$/, '').replace(/^\W*(?:the )?(?:definition|meaning):\s*/i, '').replace(/^an? (?=(?:resulted|led|began|became|\w+ed (?:by|between|in|on|to|with)) )/i, '')), [core, more2] = tagalog ? [main, ''] : withThat(main, term, base.plural, known), text = joinedVerbs(core), rest = [more2, more0, more1].filter(Boolean).join(' '), low = text.toLowerCase().split(/\s+/).map((w) => w.replace(/^\W+|[^\p{L}\p{N}]+$/gu, '')), all0 = text.split(/\s+/), [w = '', next = '', third = ''] = low;
    const people = base.plural && (PEOPLE.has(singular(headOf(term)).toLowerCase()) || (PROPER.test(headOf(term)) && !/^(?:Philippines|Visayas|Windows)$/.test(headOf(term))));
    const own = person(term, text, known), out = { ...base, plural: base.plural && !own, rest, long: low.length, person: own || people }, say = (kind, said, more) => ({ ...out, kind, said, ...more });
    const did = (text.match(/\b(?:who|that|which) (\p{Ll}+)/u) || [])[1] || '';
    const old = (own && ONE_NAME.has(term.toLowerCase())) || /\b(?:years?|centur(?:y|ies)|decades?) ago\b/i.test(text) || (did && (ONLY_PAST.has(did) || (/[^e]ed$/.test(did) && fromPast(did))) && (out.person || known.isName(term) || EVENTS.has(headOf(term).toLowerCase()))) || (out.person && (known.past || /^(?:the )?(?:first|last)\b/i.test(text))) || /\b1[0-8]\d\d\b/.test(text) || /\b(?:who|that|which) (?:was|were|led|fought|sought|wrote|founded|ruled|became|lasted|began|occurred|ended|resulted)\b/.test(text) || (EVENTS.has(headOf(term).toLowerCase()) && /\b(?:19|20)\d\d\b/.test(text));
    // "RAM" and "Random Access Memory".
    if (/^[A-Z][A-Za-z\d/&]{1,6}$/.test(term) && /[A-Z]/.test(term.slice(1)) && lettersOf(text, term)) return say('short', text);
    if (/^[A-Z]{2,6}$/.test(term) && text.includes(', ') && lettersOf(text.split(', ')[0], term)) return { ...say('short', text.split(', ')[0]), rest: [`It is ${withArticle(text.split(', ').slice(1).join(', '))}.`, rest].filter(Boolean).join(' ') };
    if (isDate(term)) return say('date', inside(text, known), { event: isWhole(text) ? 'whole' : 'noun' });
    if (tagalog) return say(isWholeTagalog(text) ? 'whole' : low.length < 3 ? 'loose' : 'noun', inside(text, known).replace(/\u2026$/, ''), { old });
    if (/^\p{Ll}[\p{L} -]* (?:minus|times|plus|divided by|multiplied by) (?!an? |the |per |in |as )\p{Ll}/iu.test(text) && low.length < 13 && !low.some((x) => AUX.has(x))) return say('be', `${base.plural ? 'are' : 'is'} equal to ${inside(text, known)}`);
    if (/^\p{L}[\p{L}\d\u00b2\u00b3()^*/+\u2212 -]{0,14} ?= ?[^\s=<>][^=<>]*$/u.test(text) && low.length < 12 && !/[;:?!]|\( ?=/.test(text)) return say('verb', `${base.plural ? 'have' : 'has'} the formula ${text}`, { verb: 'has' });
    if (/\u2026|[{}<>|\\=\u2190-\u21ff\ue000-\uf8ff]|_{2}|\?$|\?\?|!!/.test(text) || /[[\]{}<>=]/.test(term) || low.length < 2 || /^\W*(?:e\.?g|i\.?e|ex|from|see|vs)\b/i.test(text)) return say('loose', text);
    if (/^(?:what|who|how|why|whether)$/.test(w)) return say('noun', inside(text, known));
    if (/^(?:one|two|three|many) [^,]+, (?:one|two|three|many|no|several) /i.test(text)) return say('loose', text);
    if (AUX.has(w)) return say(/^(?:is|are|was|were)$/.test(w) && !/^(?:is|are|was|were) (?:the|an?) /i.test(text) ? 'be' : 'verb', inside(text, known), { verb: w });
    if (NEEDS_BE.has(w) && !fromPast(w) && !PARTICIPLE[w] && (PREP.has(next) || next === 'to' || next === 'only')) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`);
    if (/ly$/.test(w) && /[^e]ed$/.test(next) && (low.length === 2 || PREP.has(third) || third === 'and')) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`);
    if ((/ly$/.test(w) || /^(?:also|often|always|mainly|only)$/.test(w)) && baseOf(next) && !base.plural && third) return say('verb', inside(text, known), { verb: next });
    if (/^used to (?:be|have|do)\b/.test(low.join(' '))) return say('past', inside(text, known));
    if (w === 'one' && next === 'or') return say('loose', text);
    // "2nd President of the Philippines", "3rd planet from the sun", "only planet with life": there is one of it.
    if (/^\d+(?:st|nd|rd|th)$/.test(w) && low.length > 1 && !isWhole(text)) return say('noun', text, { old: old || out.person, bare: true });
    if (w === 'only' && !out.person && !isPlural(term) && low.length > 2 && isThing(text.slice(5), all0.slice(1), low.slice(1), base.plural)) return say('noun', inside(text, known), { old, bare: true });
    if (out.person && /^(?:\p{N}|(?:one|two|three|four|five|six|seven|eight|nine|ten)\b)/iu.test(text)) return say('loose', text);
    if (w === 'where' && !/, (?:it|they|he|she|the|we|you|an?) /i.test(text)) return say('place', inside(text, known));
    if (LAWS.test(headOf(term)) && !base.plural && low.length < 31) {
      const halves = text.split(', ');
      if (/^(?:when|if|as)$/.test(w) && text.includes(', ')) return say('states', withThe(text, known));
      if (halves.length === 2 && halves.every(isWhole)) return say('states', withThe(`when ${text}`, known));
    }
    if (/^(?:when|where)$/.test(w)) return say(/, (?:it|they|he|she|the|we|you|an?) /i.test(text) ? 'whole' : 'when', /, (?:it|they|he|she|the|we|you|an?) /i.test(text) ? text : inside(text, known));
    if (w === 'to' && VERBS.has(next)) return say('goal', inside(text, known).replace(/^to \p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())); // "to Give each ..."
    if (/^(?:it|he|she|they|we|you|there|this|these|those|if|because|although|since|however|in|on|at|during|after|before|by|with|according|unlike|both|only|not|no)$/.test(w) && !(w === 'only' && DET.has(next)) && !(w === 'both' && isWhole(text))) return say(isWhole(text) || low.length > 7 ? 'whole' : 'loose', text);
    // A sentence that names its own term.
    // "Same number of protons but different number of neutrons" is something that it has.
    const same = text.match(/^(?:the )?(same (?:number|amount|size|shape|mass|kind|type|formula|structure|length|value|colou?r|properties|level|rate) .+)$/i);
    if (same && !out.person && !isWhole(text)) return say('verb', `${base.plural ? 'have' : 'has'} the ${same[1][0].toLowerCase()}${same[1].slice(1)}`.replace(/\bbut different (?=(?:number|amount|size|shape|mass|formula|structure|length|value|colou?r|level|rate)\b)/, 'but a different '), { verb: base.plural ? 'have' : 'has' });
    const named = term.length > 2 && Boolean(Isk.placeOf(text, term)), head = headOf(term);
    const heading = HEADING.test(head) && (!term.includes(' ') || /^(?:main|key|first|second|third|last|final|next|important|another|other|new|basic|general|learning|lesson|sample|short|additional|current|possible|common|specific|overall|central|the|its|their|our|my) /i.test(term));
    // A sentence about something else: what a law says, or what goes on in a process or an event.
    const did1 = low.some((x, i) => i && (ONLY_PAST.has(x) || (/ed$/.test(x) && fromPast(x) && THING.has(low[i + 1]) && !AUX.has(low[i - 1]))));
    // A part after a comma that is no part of the sentence: "could not overlap, slow devices".
    const tidy = (text.match(/, /g) || []).length > 1 || !/, (?!(?:the other|one|and|or|but|nor|which|who|whose|where|while|so|when|because|even|such|especially|usually|then|since|as|if|with|without|including|\p{L}+ing)\b)/u.test(text);
    const name0 = /^[\p{L}\d\s'\u2019-]+$/u.test(term) && term.split(' ').length < 5 && !/(?:ed|ing) (?:for|by|to|in|with|on|from) /.test(term) && !Isk.isStatement(term);
    const told = () => (named || low.length > 30 || out.person || /[:;]/.test(text) ? say('whole', text) : LAWS.test(head) ? say('states', withThe(text, known)) : (base.plural && !/^\p{L}+ and \p{L}+$/u.test(term)) || heading || !name0 || !tidy || /^(?:this|these|it|they|there|here)\b/i.test(text) ? say('whole', text) : HAPPENS.test(head) || (EVENTS.has(head.toLowerCase()) && did1) || (IN_IT.test(head) && !did1) ? say('in', withThe(text, known)) : did1 ? say('whole', text) : say('means', withThe(text, known)));
    if (/^(?:most|least)$/.test(w) && next !== 'of' && low.length > 2 && !isWhole(text)) return say('noun', inside(text, known), { old, bare: true });
    if (ABOUT_IT.test(text) && ((at) => AUX.has(low[at + 2]) || (VERBS.has(low[at + 2]) && isPlural(all0[at + 1])) || (DET.has(low[at + 1]) && low.slice(at + 3, at + 5).some((x) => AUX.has(x) || baseOf(x))))(/^(?:the|an?)$/.test(w) ? 1 : 0)) return say('noun', DET.has(w) ? inside(text, known) : `the ${inside(text, known)}`, { old });
    if (DET.has(w) || /^\p{N}/u.test(w)) return isWhole(text) || (named && hasVerb(text)) ? told() : say(low.length < 3 || QUALITY.test(term) || /^\p{N}+\p{L}|^\p{N}.*\//u.test(text) ? 'loose' : 'noun', inside(text, known), { old });
    // "The breaking down of rocks" is a thing, "serenading a woman" something that is done.
    if (/ing$/.test(w) && /^(?:up|down|out|off|away|back)$/.test(next) && third === 'of') return say('noun', inside(text, known), { old, bare: true });
    if (/^\p{Lu}[\p{L}-]* (?:\p{Lu}[\p{L}-]* |of |and |the )*(?:Act|Law|Party|Movement|Organization|Association|Commission|Department|University|Agency|Administration|Bureau|Court|Constitution|Treaty|Program)$/u.test(text) && !/^\p{L}+ of /u.test(text) && !base.plural && !out.person) return say('noun', `the ${text}`, { old });
    // "Opposing argument": what it is like, and what it is.
    if ((/ing$/.test(w) && low.length === 2 && sure(next) && !isPlural(all0[1])) || (ING_NOUN.has(w) && !THING.has(next) && !base.plural && !(w === 'feeling' && !PREP.has(next) && !/^(?:that|you|we|one|when|connected|associated|caused)$/.test(next)))) return say('noun', inside(text, known), { old, bare: true });
    const doing = (/ing$/.test(w) && w.length > 5 && THING.has(next) && w) || fromIng(w) || (w === 'being' && 'be') || (w === 'using' && 'use');
    if (doing && /^(?:and|or)$/.test(next) && fromIng(third) && low.length > 3) return say('doing', inside(text, known));
    if (doing && !/^(?:that|which|of|and|or|is)$/.test(next) && (DET.has(next) || PREP.has(next) || /^(?:up|out|off|down|new|more)$/.test(next) || !/^(?:that|which|of|used)$/.test(third))) return say('doing', inside(text, known), { state: /^(?:waiting|being|having|lying|lacking|remaining|staying)$/.test(w) });
    const was = fromPast(w) || (/[^e]ed$/.test(w) && THING.has(next) ? w.replace(/e?d$/, '') : '');
    const side = w === 'left' && !THING.has(next) && !PREP.has(next); // "left side of an account"
    // "Broken bone", "stored energy", "stretched or torn ligament".
    const state = ((was || PARTICIPLE[w]) && !out.person && !EVENTS.has(headOf(term).toLowerCase()) && !Object.hasOwnProperty.call(PAST, w) && sure(next) && !isPlural(all0[1]) && (PREP.has(third) || /^(?:that|which)$/.test(third))) || (was || PARTICIPLE[w]) && low.length < 6 && !low.some((x, i) => i && (PREP.has(x) || DET.has(x))) && sure(low[low.length - 1]) && !Object.hasOwnProperty.call(PAST, w);
    if ((was || PARTICIPLE[w]) && !side && !state && !(NOUNISH.has(w) && PREP.has(next))) {
      const called = /^(?:called|known|considered|named|nicknamed|regarded|termed|dubbed|made up|composed|born)\b/i.test(text), passive = called || (PARTICIPLE[w] && !was) || (PREP.has(next) && !BY_ITSELF.has(was) && !ONLY_PAST.has(w) && !/^(?:led|contributed|belonged|focused|depended|referred) (?:to|on)\b/i.test(text));
      if (passive) return say('passive', inside(text, known), { old: old || /\b(?:18|19|20)\d\d\b/.test(text) });
      // "Integrated circuits" are things, "integrated the schools" is something that was done.
      if (Object.hasOwnProperty.call(PAST, w) || out.person || THING.has(next) || (BY_ITSELF.has(was) && PREP.has(next)) || /^(?:that|and|out|up)$/.test(next) || /^\p{Lu}/u.test(text.split(/\s+/)[1] || '')) return say('past', inside(text, known));
    }
    const does = baseOf(w) || (/[^s]s$|sses$/.test(w) && THING.has(next) ? w.replace(/(ss)es$|s$/, '$1') : ''), noun = NOUNISH.has(does);
    // "Processes have dependencies": more than one process, and a verb of their own.
    if (noun && (AUX.has(next) || (VERBS.has(next) && !NOUNISH.has(next)))) return say('whole', text);
    // "Operates on", "packages and ships proteins", "blocks unauthorized access".
    if (does && !base.plural && ((!noun && !/^(?:means|leaves|lives|needs|wants)$/.test(w) && !(/^(?:and|or)$/.test(next) && !baseOf(third))) || (/^(?:and|or)$/.test(next) && baseOf(third) && low[3] && !PREP.has(low[3])) || (/[^e]ed$/.test(next) && third && !PREP.has(third)))) return say('verb', inside(text, known), { verb: w });
    if (does && (LINKED.test(text) || THING.has(next) || !(PREP.has(next) || (noun ? /^(?:that|which|who|whose)$/ : /^(?:whose)$/).test(next) || /^(?:and|or|are|is|used|made|called)$/.test(next) || /(?:ing|ed)$/.test(next)))) return say('verb', inside(text, known), { verb: w });
    // "Goals of Psychology: describe, explain and predict behavior".
    if (VERBS.has(w) && /^(?:goals?|aims?|objectives?|purposes?|functions?|roles?|uses?|dut(?:y|ies)|tasks?|responsibilit(?:y|ies)|steps?|missions?)$/i.test(headOf(term)) && !PREP.has(next) && !/^(?:that|which|who)$/.test(next)) return say('aim', inside(text, known));
    // "Release energy from food", said of mitochondria: one energy cannot be what they are.
    if (NOUNISH.has(w) && base.plural && third !== 'of' && !PREP.has(next) && !/^(?:that|which|who|and|or|is|are|to|used)$/.test(next) && !/(?:ing|ed)$/.test(next)) {
      const end = low.findIndex((x, i) => i && (PREP.has(x) || /^(?:that|which|who|and|or|to)$/.test(x)));
      if (DOES.has(w) || !isPlural(all0[(end < 0 ? low.length : end) - 1])) return say('verb', inside(text, known), { verb: w });
    }
    if (VERBS.has(w) && base.plural && /^(?:and|or)$/.test(next) && VERBS.has(third) && low[3] && !PREP.has(low[3])) return say('verb', inside(text, known), { verb: w });
    if (VERBS.has(w) && !base.plural && isAbstract(headOf(term)) && (THING.has(next) || !NOUNISH.has(w)) && low.length > 2 && !out.person && !(ADJECTIVE.has(w) && !THING.has(next)) && !PREP.has(next) && !heading) return say('doing', `to ${inside(text, known).replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}`);
    if (VERBS.has(w) && base.plural && (LINKED.test(text) || THING.has(next) || (MASS.has(next) && COUNT.has(singular(head).toLowerCase()) && low.length < 9) || (!NOUNISH.has(w) && !PREP.has(next) && !/^(?:that|which|who|and|or)$/.test(next)))) return say('verb', inside(text, known), { verb: w });
    // "Liver: produce bile and store sugar": notes leave out the s.
    if (VERBS.has(w) && !base.plural && !fromIng(term.split(' ')[0].toLowerCase()) && (THING.has(next) || !NOUNISH.has(w) || MASS.has(next) || isPlural(all0[1] || '')) && low.length > 1 && low.length < 16 && !out.person && !PREP.has(next) && !/^\p{Lu}\S* \p{Lu}/u.test(text) && (!ADJECTIVE.has(w) || THING.has(next)) && (canCount(head.toLowerCase()) || UNIQUE.has(head.toLowerCase()) || MASS.has(head.toLowerCase())) && !VERBS.has(term.toLowerCase()) && !HEADING.test(head) && !DEEDS.test(head) && !isWhole(text)) return say('verb', `${withS(w)}${inside(text, known).slice(w.length)}`.replace(/(,| and| or) (\p{Ll}+)(?= (\p{L}+))/gu, (m, join, v, on) => (VERBS.has(v) && (!NOUNISH.has(v) || !(PREP.has(on) || AUX.has(on) || /^(?:and|or|that|which)$/.test(on))) ? `${join} ${withS(v)}` : m)), { verb: withS(w) });
    if (isWhole(text) || (named && hasVerb(text))) return told();
    // "Father of the Philippine Revolution" is said like a name.
    if (out.person && /^(?:the )?\p{Lu}\p{Ll}+ of (?:the )?\p{Lu}/u.test(text)) return say('noun', text, { old, bare: true });
    if (out.person && low.length < 5 && PEOPLE.has(low[low.length - 1]) && !VERBS.has(w)) return say('noun', inside(text, known), { old, bare: true });
    return isThing(text, all0, low, out.plural) && !QUALITY.test(term) ? say('noun', inside(text, known), { old, bare: true }) : say('loose', text);
  }
  /** Is a meaning without an article certainly the name of a thing: "movement of water", "internal abilities that help"? */
  // Words that tell how something is, and are verbs too: "cool wind", "clean water".
  const ADJECTIVE = words('cool warm dry clean clear slow open close direct correct free complete separate present own live lower empty equal double secure smooth perfect humble narrow');
  /** Is this word certainly the name of something: "cell", "software", "particle"? */
  const sure = (w) => (canCount(singular(w)) || MASS.has(w) || PEOPLE.has(singular(w))) && !/^(?:principle|experiment|search|attack|effect|example|use|test|work|time|motion|power|control|help|care|support|mean|other|better|after|under|over|never|ever|however|either|neither|together|rather)$/.test(w);
  function isThing(text, all, low, plural) {
    const end = low.findIndex((w, i) => i && (PREP.has(w) || /^(?:that|which|who|whose|why|how|used|to|made|as|but|being|covered|containing|consisting|using)$/.test(w) || (i === low.length - 1 && i > 1 && /[^e]ed$/.test(w) && fromPast(w) && !VERBS.has(w)) || ((PARTICIPLE[w] || /[^e]ed$/.test(w) || fromPast(w) || fromIng(w)) && (PREP.has(low[i + 1]) || low[i + 1] === 'to')))), start = low.slice(0, end);
    // "Nerve cell", "permanent memory", "educated guess": short, and the last word is the name of something.
    if (end < 0 && low.length > 1 && low.length < 6 && sure(low[low.length - 1]) && !/[,;:/]|\s[\u2013\u2014-]\s|^\W|\d/.test(text) && !low.some((w) => PREP.has(w) || DET.has(w) || AUX.has(w) || /^(?:and|or|not|no)$/.test(w)) && !(VERBS.has(low[0]) && !NOUNISH.has(low[0]) && !ADJECTIVE.has(low[0])) && !baseOf(low[0]) && isPlural(all[all.length - 1]) === plural) return true;
    if (low.length === 2 && !plural && /(?:tion|sion|ment|ness|ity|ance|ence|ism|ship)$/.test(low[1]) && !VERBS.has(low[0]) && !/ed$/.test(low[0]) && (HOW.test(low[0]) || ADJECTIVE.has(low[0]) || /(?:al|ic|ive|ous|ary|ar|ent|ant)$/.test(low[0]))) return true;
    if (low.length === 4 && /^(?:and|or)$/.test(low[1]) && /(?:ed|en|rn)$/.test(low[0]) && /(?:ed|en|rn)$/.test(low[2]) && sure(low[3])) return true;
    if (low.length < 6 && /^(?:in|out|on|off)$/.test(low[low.length - 1])) return false; // "last in, first out"
    // "Time and place of a story", "push or pull on an object".
    if (end === 3 && /^(?:and|or)$/.test(low[1]) && low.length > 4 && !plural && !isPlural(all[0]) && !isPlural(all[2]) && [low[0], low[2]].every((w) => (!VERBS.has(w) || NOUNISH.has(w)) && !/(?:ed|ly|ing)$/.test(w) && !HOW.test(w))) return true;
    if (low.length < 3 || end < 1 || end > 7 || /^[\d\W]/.test(text) || /\s[\u2013\u2014-]\s|\//.test(text) || /[,;:]/.test(all.slice(0, end).join(' ')) || start.some((w) => /^(?:and|or|not|no)$/.test(w))) return false;
    // "Load jobs into memory", "keep track of", "reduce setup time by": something to do.
    if (VERBS.has(low[0]) && !(ADJECTIVE.has(low[0]) && end > 1 && sure(low[end - 1])) && (!NOUNISH.has(low[0]) || THING.has(low[1]) || (end > 1 && (isPlural(all[1]) || PREP.has(low[1]))))) return false;
    if (VERBS.has(low[0]) && /^(?:off|on|up|out|down|over|away|back)$/.test(low[1])) return false; // "turn off interrupts"
    if (/ly$/.test(low[end - 1]) || (PREP.has(low[0]) && !/^(?:outside|inside|near|past|under|over|above)$/.test(low[0]))) return false;
    // One performance overhead cannot be what "detriments" are.
    const many = isPlural(all[end - 1]);
    // "Powerhouse of the cell": there is one, also of many.
    if (plural && !many && low[end] === 'of' && (low[end + 1] === 'the' || WITH_THE.test(text)) && !VERBS.has(low[0])) return true;
    return many === plural || (MASS.has(low[end - 1]) && (!plural || /^(?:equipment|hardware|software|information|data|money|evidence|work|literature|music|property|land|food|fuel)$/.test(low[end - 1]))) || (plural ? /^(?:set|series|group|collection|class|kind|type|form|body|family|part|number|list|pair)$/.test(low[end - 1]) : !/^(?:instances?|examples?)$/.test(low[end - 1]) && !many) || (many && !plural);
  }
  /** "Focuses on the mind, uses introspection" -> "focuses on the mind and uses introspection". */
  function joinedVerbs(text) {
    const at = text.lastIndexOf(', '), next = (text.slice(at + 2).match(/^\p{Ll}+/u) || [''])[0], first = (text.match(/^\p{L}+/u) || [''])[0].toLowerCase();
    return at > 0 && text.indexOf(', ') === at && baseOf(next) && baseOf(first) && !NOUNISH.has(baseOf(next)) || (at > 0 && text.indexOf(', ') === at && next === 'uses' && baseOf(first)) ? `${text.slice(0, at)} and ${text.slice(at + 2)}` : text;
  }
  const isWholeTagalog = (s) => /\say\s/i.test(s) || /^(?:si|sina|noong|nang|dahil|kung|sa)\s/i.test(s);

  const CLASSES = words('movement process system project program research method cell body lesson study society market company product computer language culture community team group plan act law party family school teacher student');
  /** Do the first letters of these words make this short name? */
  function lettersOf(text, term) {
    const all = text.split(/[\s/-]+/).filter(Boolean), letters = term.replace(/[^A-Za-z]/g, '').toUpperCase(), big = all.filter((w) => !PREP.has(w.toLowerCase()) && !/^(?:and|the|a|an|or|to|&)$/i.test(w));
    // "Deoxyribonucleic acid" gives DNA: letters from inside its words too, in their order.
    const from = (w, i) => { if (w === all.length) return i === letters.length; const word = all[w].toUpperCase(); if (word[0] !== letters[i]) return false; for (let k = i + 1, at = 1; ; k++) { if (from(w + 1, k)) return true; at = word.indexOf(letters[k] || '\u0000', at) + 1; if (!at) return false; } };
    return all.length < 9 && ([all, big].some((list) => list.map((w) => w[0].toUpperCase()).join('') === letters) || (all.length > 1 && all.length < letters.length && letters.length < 6 && text.length > 14 && from(0, 0)));
  }

  /** What the items of a list are: "Stages of Mitosis" -> one is a "stage of mitosis". */
  function classOf(term0, known) {
    const about = term0.match(/^(.+?)(?: \([^()]*\d[^()]*\))? \((\p{Ll}+)\)$/u), term = about && isPlural(about[2]) ? `${about[2]} of ${about[1]}` : term0;
    const m = term.replace(/\s*\([^)]*\)\s*$/, '').match(/^(?:the |mga )?(?:(?:\d+|two|three|four|five|six|seven|eight|nine|ten|different) )*(.+)$/i), core = m ? m[1] : term;
    const cut = core.match(/^(.+?)(\s(?:of|in|for|to|on|from|used)\s.+)?$/i), head = cut[1].split(' '), last = head[head.length - 1], many = isPlural(last) && !/^(?:causes and effects)$/i.test(core);
    if (!many || head.some((w, i) => i && PREP.has(w.toLowerCase()))) return { of: null };
    // A word for many things is no name, whatever its capitals say: "Stages of Mitosis" are "stages of mitosis".
    const lower = (w) => (/^\p{Lu}\p{Ll}+$/u.test(w) && !/^\p{Lu}s$/u.test(w) && !known.isName(w) && !PROPER.test(w) ? w.toLowerCase() : w), small = (s) => (s ? s.trim().split(' ').map((w) => (w.includes('-') ? w.split('-').map(lower).join('-') : lower(w))).join(' ') : ''), later = (x) => x.split(' ').map((w) => (isPlural(w) || known.small.has(w.toLowerCase()) || PREP.has(w.toLowerCase()) || DET.has(w.toLowerCase()) || (ABSTRACT.test(w) && w.length > 5) || CLASSES.has(w.toLowerCase()) ? lower(w) : w)).join(' '), common = (w) => (/^\p{Lu}\p{Ll}{2,}$/u.test(w) && !PROPER.test(w) ? w.toLowerCase() : small(w)), one = [...head.slice(0, -1).map((w) => small(w)), singular(common(last))].join(' '), tail = cut[2] ? ` ${cut[2].trim().replace(/^(\S+)\s+(.+)$/, (_, p, x) => `${p.toLowerCase()} ${later(x)}`)}` : '';
    return { of: { one, many: `${[...head.slice(0, -1).map(small), common(last)].join(' ')}`, tail, head: singular(common(last)), ordered: /^(?:steps?|stages?|phases?|procedures?|sequence|levels?|cycles?|generations?|periods?|eras?|hakbang|yugto|antas)$/i.test(last) } };
  }

  /* ------------------------------------------------------------------ */
  /* Sentences                                                            */
  /* ------------------------------------------------------------------ */

  /** The term as the subject of a sentence, with "The" where English wants it. */
  function subject(a, known = NOTHING) {
    const { term } = a, last = headOf(term).toLowerCase(), all = term.split(' ');
    if (a.command) return `The \u201c${term}\u201d ${a.command}`;
    if (a.tagalog) return a.person ? `Si ${term}` : `Ang ${termInside(term.replace(/^ang /i, ''), known)}`;
    const low = plainly(term), inText = known.the.has(low);
    if (/^world war\b/i.test(term) || /\s(?:\p{Lu}|\p{Lu}?\d{1,2})$/u.test(term)) return term; // "Vitamin C"
    if (/^(?:Internet|Renaissance|Enlightenment|Reformation|Philippines|Holocaust|Equator|Bible|Koran|Quran|Middle Ages|Crusades|United (?:States|Nations|Kingdom)|Ring of Fire|World Wide Web|(?:\p{Lu}\p{Ll}+ )+(?:Terraces|Islands|Mountains|Hills|Falls|Games))\b/u.test(term) && !a.person) return `The ${term === 'Internet' ? 'internet' : term}`;
    if (/^(?:martial|common|civil|criminal|natural|public|private) law$/i.test(term)) return termInside(term, known);
    if (all.length > 1 && EVENTS.has(last) && !/^(?:the|la|el|los|ang)\s|\p{L}[\u2019']s?\s/iu.test(term) && !a.person && !a.plural) return `The ${termInside(term, known)}`;
    if (a.person || /^(?:the|a|an|la|el|los|ang|my|our)\s|^\p{Lu}\p{L}*(?:[\u2019']s?) /iu.test(term) || /^\p{Lu}{2,}\d*$/u.test(term) || /[\d(]/.test(term)) return term;
    if (a.kind === 'noun' && a.plural && !a.old && oneOf(a.said)) { const one = termInside(term, known).split(' '); one[one.length - 1] = singular(one[one.length - 1]); return `${capital(an(one.join(' ')))} ${one.join(' ')}`; }
    if (a.plural && !inText) return termInside(term, known);
    // "Golgi body" and "Venn diagram" have a name in them, and are still things.
    const mine = termInside(term, known), small = !/\p{Lu}/u.test(mine) || (all.length > 1 && !/\p{Lu}/u.test(mine.slice(all[0].length))), plain = small && !MASS.has(last) && !isAbstract(last) && !fromIng(last), counted = small && canCount(last), what = a.kind === 'noun' ? (a.bare ? withArticle(a.said) : a.said) : '';
    // "A process is a program in execution", but "The cell is the basic unit of life".
    if (what && plain && !a.old && /^an? /.test(what) && (counted || all.length > 1 || inText)) return `${capital(an(mine))} ${mine}`;
    if (inText) return `The ${mine}`;
    if ((!counted && (MASS.has(last) || isAbstract(last))) || known.isName(all[0]) && all.length < 3 && !(small && /^\p{Lu}/u.test(mine) && all.length > 1)) return mine;
    if ((counted && /^(?:the|what) /.test(what)) || (UNIQUE.has(last) && !(all.length > 1 && /^(?:mode|mean|median|setting|core)$/.test(last)) && small && !/^an? /.test(what))) return `The ${mine}`;
    if (a.kind === 'list' && counted) return `The ${mine}`;
    if (a.kind === 'columns' && counted) return `${capital(an(mine))} ${mine}`;
    if (a.kind === 'means' || a.kind === 'in') return counted && !(all.length === 1 && /phase$/.test(last)) ? `${UNIQUE.has(last) || /^(?:effect|model|method|cycle|theory|principle|system)$/.test(last) ? 'The' : capital(an(mine))} ${mine}` : mine;
    if (['verb', 'passive', 'goal', 'be', 'place'].includes(a.kind)) return counted && !/\b[Tt]he \p{Ll}/u.test(a.said) ? `${capital(an(mine))} ${mine}` : a.kind === 'be' && !counted ? mine : `The ${mine}`;
    return mine;
  }
  const canCount = (w) => COUNT.has(w) || PEOPLE.has(w) || COUNTED_ABSTRACT.test(w) || (/(?:er|or|ist|ant|gram|type|cyte|some|plast|oid|meter|scope|graph|phone|cule|vore|tron|let|ician)$/.test(w) && !MASS.has(w) && !/^(?:water|paper|butter|weather|power|matter|labor|labour|silver|copper|humor|vapor|rubber|fiber|sulfur|leather|timber|lumber|summer|winter|further|other|after|under|over|major|minor|superior|inferior|dirt|elephant|relevant|important|constant|dominant|distant|instant)$/.test(w) || w === 'constant');

  /** Is this meaning about a single one? "A series of battles" can be many. */
  const oneOf = (said) => { const m = said.match(/^an? ((?:[\p{L}-]+ ){1,4}?)(?:that|which|who|of|used|for|in|with|to)\b/iu); return Boolean(m) && !/\b(?:set|series|group|collection|class|kind|type|form|body|family|part|number|list|pair|system|network|result|period|time|sequence|reference|name|term|word|way|lot|variety|range) $/i.test(m[1]); };

  const be = (a) => (a.old ? (a.plural ? 'were' : 'was') : a.plural ? 'are' : 'is');
  const single = (s) => s.replace(/\s+/g, ' ').trim();

  /**
   * The card as one sentence, or null when its words do not make one. `known` comes from Isk.wordsOf(). `saying`: the
   * same card with another meaning or term, for a statement that is false.
   */
  Isk.sentenceOf = function (card, known = NOTHING, a = Isk.takeApart(card, known)) { const clause = Isk.clauseOf(card, known, a); return clause && asSentence(clause); };
  const asSentence = (s) => { const t = capital(single(s)).replace(/[.\s]+$/, ''); return /[.!?]["\u201d\u2019')\]]+$/.test(t) ? t : `${t}.`; };

  /** The same without a capital and without a full stop, to go on behind "while": "osmosis is the movement of water". */
  Isk.clauseOf = function (card, known = NOTHING, a = Isk.takeApart(card, known)) {
    const name = subject(a, known).replace(/^(?:The|An?|Ang|Si) (?=.)/, (x) => x.toLowerCase()), end = single;
    if (a.kind === 'list') {
      if (a.points) return null;
      // "Understand the market; Design a strategy": things to do.
      const deeds = a.items.some(isDeed);
      const inline = a.items.map((s, i) => `${deeds && !i ? 'to ' : ''}${/^\p{Lu}\S* \p{Lu}\p{Ll}/u.test(s) ? termInside(s, known) : inside(s, known)}`);
      if (a.tagalog) return end(`ang ${tagalogClass(a, known)} ay ${Isk.listing(inline, 'at')}`);
      return a.of ? end(`the ${a.items.length > 1 && a.items.length < 11 && !/\d/.test(a.of.many) ? `${inWords(a.items.length)} ` : ''}${a.of.many}${a.of.tail} are ${Isk.listing(inline)}`) : end(`${name} ${a.plural ? 'include' : 'includes'} ${deeds ? 'the following: ' : ''}${Isk.listing(inline.map((s) => s.replace(/^to /, '')))}`);
    }
    if (a.kind === 'columns') return null;
    if (a.tagalog) return a.kind === 'whole' ? end(a.said) : a.kind === 'loose' ? null : a.kind === 'date' ? null : end(`${name} ay ${a.said}`);
    switch (a.kind) {
      case 'date': return a.event === 'whole' ? null : end(`${withArticle(a.said).replace(/^an? /, 'the ')} took place ${/[A-Za-z]+ \d{1,2}\b(?!\d)/.test(a.term) ? 'on' : /^\d+\s?[-\u2013]\s?\d/.test(a.term) ? 'from' : 'in'} ${a.term}`);
      case 'noun': {
        const what = a.bare ? withArticle(a.said) : a.said;
        if (a.plural && !a.old && oneOf(a.said)) return end(`${name} is ${what}`);
        if (a.person || a.plural || a.old) return end(`${name} ${be(a)} ${what}`);
        // "Phishing refers to fake emails": one thing cannot be many.
        const many = /^(?:who|how|why|whether) /.test(what) || (!/^(?:the|an?|what) /.test(what) && Isk.namesMany(what)), title = a.term.includes(' ') && a.term.split(' ').every((w) => /^\p{Lu}|^(?:of|and|the|in|for|to|on)$/u.test(w));
        return end(!many && (title || /^(?:the|an?) /.test(name) || /^(?:La|El|Los|Las|Noli|Ang) /.test(a.term) || MASS.has(headOf(a.term).toLowerCase()) || isAbstract(headOf(a.term)) || known.isName(a.term)) ? `${name} is ${what}` : `${name} refers to ${what}`);
      }
      case 'be': return end(`${name} ${a.said}`);
      case 'short': return end(`${a.term} stands for ${a.said}`);
      case 'aim': return end(`${/^(?:the|our) /i.test(name) ? name : `the ${classOf(a.term, known).of ? `${classOf(a.term, known).of.many}${classOf(a.term, known).of.tail}` : termInside(a.term, known)}`} ${a.plural ? 'are' : 'is'} to ${a.said}`);
      case 'verb': case 'past': return end(`${name} ${a.said}`);
      case 'passive': return end(`${name} ${be(a)} ${a.said}`);
      case 'doing': return end(`${name} ${a.plural ? 'mean' : 'means'} ${a.said}`);
      case 'goal': return end(`${name} ${a.plural ? 'serve' : 'serves'} ${a.said}`);
      case 'role': return end(`${roleOf(a, known)} ${isOf(a)} ${a.said}`);
      case 'sense': return end(`\u201c${a.term}\u201d ${a.sign ? 'stands for' : 'means'} \u201c${a.said}\u201d`);
      case 'when': return end(isAbstract(headOf(a.term)) || EVENTS.has(headOf(a.term).toLowerCase()) ? `${name} happens ${a.said}` : `${name} is ${a.said}`);
      case 'place': return end(`${name} ${be(a)} ${a.said}`);
      case 'in': return end(`${/(?:eclipse|phase|period|stage|era)$/i.test(headOf(a.term)) ? 'during' : /^(?:act|policy|constitution|program|plan|agreement|regime|republic|empire|dynasty|compromise|doctrine|amendment)$/i.test(headOf(a.term)) ? 'under' : 'in'} ${name}, ${a.said}`);
      case 'states': return end(`${name} states that ${a.said}`);
      case 'means': return end(`${name} ${a.plural ? 'mean' : 'means'} that ${a.said}`);
      case 'whole': return new RegExp(`(^|[^\\p{L}])${escaped(a.term)}`, 'iu').test(a.said) ? end(inside(a.said, known)) : null;
      default: return null;
    }
  };
  /** "Largest planet" -> "the largest planet". */
  const roleOf = (a, known) => { const all = a.term.replace(/^the /i, '').split(' '); return `the ${/^\p{Lu}\p{Ll}+$/u.test(all[0]) && !/^\p{Lu}/u.test(all[1] || '') && !known.isName(all[0]) && !/^National (?:Artist|Scientist|Museum|Library)/.test(a.term) ? [all[0].toLowerCase(), ...all.slice(1)].join(' ') : all.join(' ')}`; };
  const isOf = (a) => (a.plural ? 'are' : a.somebody && /^(?:the )?(?:first|second|third|fourth|fifth|last|former|\d+(?:st|nd|rd|th))\b/i.test(a.term) ? 'was' : 'is');
  /** "Mga Elemento ng Maikling Kuwento" as it stands inside a sentence. */
  const tagalogClass = (a, known) => a.term.replace(/^ang /i, '').split(' ').map((w) => (/^\p{Lu}\p{Ll}+$/u.test(w) && !known.isName(w) ? w.toLowerCase() : w)).join(' ');

  /* ------------------------------------------------------------------ */
  /* Questions                                                            */
  /* ------------------------------------------------------------------ */

  const HIDERS = new Map();
  /** The words of the meaning with the term taken out, where it would give the answer away. */
  Isk.hideTerm = function (text0, term) {
    // "Next instruction (PC)": the name in brackets says it all.
    const text = text0.includes(`(${term.trim()})`) ? text0.replace(`(${term.trim()})`, ' ').replace(/\s+(?=[.,;:]|$)/g, '').replace(/\s{2,}/g, ' ').trim() || text0 : text0;
    if (term.trim().length < 3) return text;
    let hider = HIDERS.get(term);
    if (!hider) {
      const short = term.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      hider = { forms: [...new Set([term.trim(), short, singular(short)])].filter((t) => t.length > 2).sort((a, b) => b.length - a.length), pattern: null };
      if (HIDERS.size > 3000) HIDERS.clear();
      HIDERS.set(term, hider);
    }
    if (!hider.forms.some((f) => Isk.placeOf(text, f, { many: true }))) return text;
    hider.pattern = hider.pattern || new RegExp(`(^|[^\\p{L}])(?:${hider.forms.map(escaped).join('|')})(?:e?s)?(?=$|[^\\p{L}])`, 'giu');
    return text.replace(hider.pattern, '$1_____').replace(/["\u201c\u2018]_____["\u201d\u2019]/g, '_____');
  };

  /** A long meaning without its last part, for a question: up to a comma or "which", never inside brackets. */
  Isk.inShort = function (text, most = 26) {
    const all = text.split(' ');
    if (all.length <= most) return text;
    let best = '';
    for (const m of text.matchAll(/(?:,|;| which| in order to| such as| so that| \()/g)) {
      const head = text.slice(0, m.index), n = head.split(' ').length;
      if (n >= 9 && n <= most && head.split('(').length === head.split(')').length && head.split('\u201c').length === head.split('\u201d').length && !/\b(?:and|or|of|the|an?|to|in|with|by|for|from|as|that)$/i.test(head)) best = head;
    }
    return best || text;
  };

  const cut = (s, most) => (s.length <= most ? s : `${s.slice(0, most).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')}\u2026`);

  /**
   * A question whose answer is the term, as { ask, text }. `ask` is only there for a sentence to complete. `among`:
   * options follow, so "Which of the following" fits. `one`: what the answer is ("stage of mitosis"), when it stands
   * in such a list. `turn` picks one of the ways to say it.
   */
  Isk.questionOf = function (card, options = {}) {
    const q = question(card, options);
    return typeof q === 'string' ? { ask: '', text: q } : q;
  };
  function question(card, { known = NOTHING, among = false, one = '', turn = 0, apart = Isk.takeApart(card, known) } = {}) {
    const a = apart, said = Isk.hideTerm(a.said || '', a.term), hidden = said.includes('_____'), pick = (...ways) => ways[turn % ways.length];
    const ask = (s) => `${capital(single(s)).replace(/[.?\s]+$/, '')}?`, quote = (s) => { const t = capital(cut(s, 320)).replace(/\u201c/g, '\u2018').replace(/\u201d/g, '\u2019'); return `\u201c${t}${/[.!?\u2026]\u2019?$/.test(t) ? '' : '.'}\u201d`; };
    const complete = (what) => ({ ask: what, text: asSentence(said) });
    const which = one ? `which ${one}` : a.command ? `which ${a.command}` : among ? 'which of the following' : a.person ? 'who' : 'what';
    if (a.kind === 'list' || a.kind === 'columns') return null;
    if (a.tagalog) {
      if (hidden) return complete('Punan ang patlang');
      if (a.kind === 'loose' || a.kind === 'whole') return `Anong salita ang tinutukoy nito? ${quote(a.said)}`;
      return ask(a.person ? `sino ang ${said.replace(/^(?:ang|si)\s/i, '')}` : among && turn % 2 ? `alin ang tumutukoy sa ${said.replace(/^(?:ang)\s/i, '')}` : `ano ang tawag sa ${said.replace(/^(?:ang)\s/i, '')}`);
    }
    if (a.kind === 'date') return a.event === 'whole' ? (hidden ? complete('Fill in the date') : `When did this happen? ${quote(a.said)}`) : ask(`when did ${withArticle(a.said).replace(/^an? /, 'the ')} take place`);
    if (a.kind === 'whole') {
      const m = a.said.match(new RegExp(`^(?:the |an? )?${escaped(a.term)} (?=(\\p{Ll}+)\\b)(.+)$`, 'iu')), w = m ? m[1].toLowerCase() : '';
      if (m && (fromPast(w) || AUX.has(w) || baseOf(w)) && !NOUNISH.has(w) && !/ and (?:the|\p{Ll}+ of \S+ had)\b/u.test(m[2]) && !Isk.hideTerm(m[2], a.term).includes('_____')) return ask(`${which} ${Isk.inShort(m[2], 30)}`);
    }
    if (a.kind === 'whole') return hidden ? complete('Complete the sentence') : `Which term does this statement describe? ${quote(a.said)}`;
    if (a.kind === 'role') return ask(`which of ${among ? 'these' : 'the terms'} describes \u201c${a.said}\u201d`);
    if (a.kind === 'short') return ask(`which abbreviation stands for ${said}`);
    if (a.kind === 'loose' && !hidden && a.said.split(' ').length < 5) return ask(`${among ? 'which of the following' : 'which term'} goes with \u201c${said}\u201d`);
    if (a.kind === 'loose' || a.kind === 'aim' || hidden) return `Which term fits this description? ${quote(said)}`;
    const long = a.long > 28;
    switch (a.kind) {
      case 'noun': {
        const what = Isk.inShort(a.bare ? withArticle(a.said) : a.said);
        // "A national hero who wrote ...": which one?
        const did = a.person && !a.plural && what.match(/^(?:an?|the) (?!(?:first|last|only|same|one|main|most|\p{L}+est|person|man|woman)\b)([^,]{3,60}?),? who (\p{Ll}+ .+)$/u);
        if (did) return ask(`which ${did[1]} ${did[2]}`);
        if (a.person) return ask(`who ${a.old || !/\b(?:is|are|has|god|gods|goddess)\b/.test(what) ? 'was' : 'is'} ${what}`);
        if (one) return ask(`which ${one} is ${what}`);
        if (/^(?:who|how|why|whether) /.test(what)) return ask(`which term refers to ${what}`);
        return ask(pick(`what do you call ${what}`, among && !long ? `which term refers to ${what}` : `what is the term for ${what}`, `what do you call ${what}`));
      }
      case 'be': return ask(`${a.person && !one ? 'who' : which} ${a.said.replace(/^are\b/, 'is').replace(/^were\b/, 'was')}`);
      case 'verb': {
        // "Describe, explain and predict" all need the same ending, so such a chain is quoted.
        const first = a.said.match(/^[\p{L}'\u2019]+/u)[0], one1 = !a.plural ? first : /^(?:have|do|are|were)$/.test(first) || (!AUX.has(first) && !(baseOf(first) || /[^s]s$|sses$/.test(first))) ? withS(first) : first, after = a.said.slice(first.length).replace(/^ (and|or) (\p{Ll}+)/u, (m, c, v) => (a.plural && VERBS.has(v) ? ` ${c} ${withS(v)}` : m));
        if (one1 !== first && (after[0] === ',' || / and \p{Ll}+ (?:the|a|an|its|their)\b/u.test(after) && VERBS.has((after.match(/ and (\p{Ll}+)/u) || [])[1]))) return `Which term fits this description? ${quote(a.said)}`;
        return ask(`${a.person ? 'who' : among || one || a.command ? which : 'what'} ${one1}${after}`);
      }
      case 'past': return ask(`${a.person ? 'who' : among || one ? which : 'what'} ${Isk.inShort(a.said)}`);
      case 'passive': return ask(`${a.person ? 'who' : among || one || a.command ? which : 'what'} ${a.old ? 'was' : 'is'} ${Isk.inShort(a.said)}`);
      case 'doing': return ask(a.state ? `what do you call the state of ${a.said}` : a.said.startsWith('to ') ? `which term means ${Isk.inShort(a.said)}` : pick(`what is the term for ${Isk.inShort(a.said)}`, `which term means ${Isk.inShort(a.said)}`));
      case 'goal': return ask(`${among || one ? which : 'what'} serves ${a.said}`);
      case 'sense': return ask(`which ${a.sign ? 'symbol stands for' : a.term.includes(' ') ? 'phrase means' : 'word means'} \u201c${a.said}\u201d`);
      case 'place': return ask(one ? `which ${one} is ${a.said}` : `what do you call the place ${a.said}`);
      case 'states': return ask(`which ${headOf(a.term).toLowerCase()} states that ${a.said}`);
      case 'means': return ask(one ? `which ${one} means that ${a.said}` : `which term means that ${a.said}`);
      case 'in': return `Which ${one || (HAPPENS.test(headOf(a.term)) || /^(?:act|policy|treaty)$/i.test(headOf(a.term)) ? headOf(a.term).toLowerCase() : /(?:[ts]ion|sis|ing|cycle)$/i.test(headOf(a.term)) && !/^(?:resolution|exposition|recession|depression|inflation|discrimination|condition|situation|religion|exception|abstraction|tradition)$/i.test(headOf(a.term)) ? 'process' : 'term')} is described here? ${quote(a.said)}`;
      default: return ask(`what do you call it ${a.said}`); // when
    }
  }

  /** "Give the four stages of mitosis." */
  Isk.askForAll = function (card, known = NOTHING, a = Isk.takeApart(card, known)) {
    const n = a.items.length;
    if (a.tagalog) { const what = tagalogClass(a, known); return `Ibigay ang ${/^(?:mga|isa|dalawa|tatlo|apat|lima|anim|pito|walo|siyam|sampu|\d)/i.test(what) || !BILANG[n] ? what : `${BILANG[n]}${/[aeiou]$/.test(BILANG[n]) ? 'ng' : ' na'} bahagi ng ${what}`}.`; }
    if (!a.of) return `What ${inWords(n)} things ${a.plural ? 'do' : 'does'} ${subject(a, known).replace(/^(?:The|An?) (?=.)/, (x) => x.toLowerCase())} include?`;
    return `${['Give', 'List', 'Name'][a.term.length % 3]} the ${inWords(n)} ${a.of.many}${a.of.tail}.`;
  };

  /** A question about the term itself; the answer is its meaning. */
  Isk.askAbout = function (card, known = NOTHING, a = Isk.takeApart(card, known), turn = 0) {
    const name = subject(a, known).replace(/^(?:The|An?) (?=.)/, (x) => x.toLowerCase()), are = a.plural && !(a.kind === 'noun' && oneOf(a.said)) ? 'are' : 'is', does = a.plural ? 'do' : 'does';
    if (a.command) return a.kind === 'verb' ? `What does ${name} do?` : a.said.startsWith('is for ') ? `What is ${name} for?` : `Which of the following is true of ${name}?`;
    if (a.tagalog) return a.person ? `Sino si ${a.term}?` : a.kind === 'date' ? `Ano ang nangyari noong ${a.term}?` : ['Ano ang ', 'Alin ang naglalarawan sa '][turn % 2] + `${name.replace(/^Ang /, '')}?`;
    if (a.kind === 'date') return `What happened ${/[A-Za-z]+ \d{1,2}\b(?!\d)/.test(a.term) ? 'on' : /^\d+\s?[-\u2013]\s?\d/.test(a.term) ? 'from' : 'in'} ${a.term}?`;
    if (a.kind === 'short') return `What does ${a.term} stand for?`;
    if (a.person) return a.kind === 'noun' ? `Who ${a.plural ? (a.old ? 'were' : 'are') : a.old ? 'was' : 'is'} ${a.term}?` : `What ${are} ${a.term} known for?`;
    if (a.kind === 'aim') { const { of } = classOf(a.term, known); return `What ${are} ${/^(?:the|our) /.test(name) ? name : `the ${of ? of.many + of.tail : name}`}?`; }
    if (a.kind === 'when') return isAbstract(headOf(a.term)) || EVENTS.has(headOf(a.term).toLowerCase()) ? `When ${does} ${name} happen?` : `What ${are} ${name}?`;
    if (a.kind === 'in') return `What ${EVENTS.has(headOf(a.term).toLowerCase()) ? 'happened' : 'happens'} in ${name}?`;
    if (a.kind === 'states') return `What does ${name} state?`;
    if (a.kind === 'place') return `What ${are} ${name}?`;
    if (a.kind === 'means') return `What does ${name} mean?`;
    if (a.kind === 'role') return `${a.somebody ? 'Who' : 'What'} ${isOf(a)} ${roleOf(a, known)}?`;
    if (a.kind === 'sense') return `What does \u201c${a.term}\u201d ${a.sign ? 'stand for' : 'mean'}?`;
    if (a.kind === 'noun' || a.kind === 'doing') return turn % 2 ? `Which statement best describes ${name}?` : `What ${a.old ? (a.plural ? 'were' : 'was') : are} ${name}?`;
    const on = a.kind === 'verb' && a.said.match(/^(\p{Ll}+) (on|to|for|with|from|in) (?!\p{Ll}+ (?:to|by)\b)/u);
    if (on && LINKED.test(a.said) && !/^(?:refer|occur|happen|belong|stand|begin|start|end|lead|result|carr|take|come|go|act)/.test(on[1])) return `What ${does} ${name} ${baseOf(on[1]) || on[1]} ${on[2]}?`;
    if (a.kind === 'verb' && !ABSTRACT.test(headOf(a.term)) && !/^(?:has|have|is|are|was|were|can|refers?|occurs?|happens?|consists?|depends?|means?|belongs?|stands?|contains?|includes?)\b/.test(a.said)) return `What ${does} ${name} do?`;
    return turn % 2 ? `Which of the following is true of ${name}?` : `Which statement about ${name} is correct?`;
  };

  /** Is the thing that a meaning names more than one: "the programs that ..."? */
  Isk.namesMany = (said) => { const all = said.split(/\s+/), low = all.map((w) => w.toLowerCase()), end = low.findIndex((w, i) => i && (PREP.has(w) || /^(?:that|which|who|whose|used|to|and|or)$/.test(w) || /[^e]ed$/.test(w))); return isPlural(all[(end < 0 ? all.length : end) - 1] || ''); };

  Object.assign(Isk, { withArticle, inWords, isPluralWord: isPlural, singularOf: singular, insideSentence: inside, termInside, isDateTerm: isDate, firstSentence, isWholeSentence: isWhole, plainWords: plainly, subjectOf: subject, headWord: headOf });
  Isk.VERBS = { all: VERBS, nounish: NOUNISH, baseOf, fromPast, fromIng, withS, linked: LINKED, prepositions: PREP, determiners: DET, helpers: AUX };
})(globalThis.Isk = globalThis.Isk || {});
