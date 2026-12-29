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
  const capital = Isk.capital = (s) => /^(?:sudo |\p{Ll}[\p{Ll}\d-]*\s+(?:[-\u2013]{1,2}\p{L}|\/\w))/u.test(s) ? s : s.replace(/^(["'\u201c\u2018(]*)(?![bcdfghj-np-tv-xz]{2,5}(?![\p{L}\p{N}'\u2019.-]))(\p{Ll})(?=\p{Ll}*(?:[^\p{L}\p{N}]|$))(?!\p{Ll}?\s*=)/u, (_, sign, letter) => sign + letter.toUpperCase());
  const simple = new Map();
  /** Only the words, small and without accents, to compare texts. The same names are asked for again and again, so they are remembered. */
  const plainly = (s) => {
    let words = simple.get(s);
    if (words === undefined) { words = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); if (simple.size > 20000) simple.clear(); if (s.length < 200) simple.set(s, words); }
    return words;
  };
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
  const VERBS = words(`rent lease accuse adore arrest baptize beg behead blame bribe bully cheat cherish comfort curse dare deport desire disappoint disobey dream elope emigrate envy exile fear flatter graduate greet haunt honor humiliate insult jail kidnap kiss kneel lure massacre mock murder neglect pardon pity pretend protest regret rob sacrifice scold seduce sew strangle suspect thank torture trick volunteer witness worship wound award hunt bend climb corrode crush decorate degrade deserve differentiate diffuse disguise disinfect disturb enjoy entertain equalize excite forget graze hang hate imagine injure lend lessen mutate obey pierce pollute refresh remember remind renew rub ruin scare sharpen smooth soak spoil sprout suck thicken welcome wipe benefit cast catch chase contact damage delay discharge encounter escape flood grip harm highlight hit hurt lift mention overlook poison praise promise question reform rescue respect reverse review reward scratch shake shock smell target taste tear warm waste rest key-frame keyframe fine-tune double-check cross-check pre-process preprocess hard-code copy-paste spot flag cache queue index hash sample rank grade tag hook plot tune branch clone zip mask seal scale crop paint shade tint fade bounce twist roll pitch tilt zoom film shoot frame stage score weld drill hammer grind boil fry chop slice drain weed breed milk bill tax audit fund loan bond stock park steer brake guard police raid arm hire sing access back cost interview log survey implement accelerate accrue acknowledge activate admire agree allege amend amuse annotate annoy annul apologize appease applaud appreciate apprehend arouse articulate ascend ascertain assassinate assimilate assure await awake bake bathe bless boast borrow bother broaden bury cancel capitalize carve celebrate certify characterize cling clothe coexist cohere commit commute complain complicate comprehend conceal concede conceive condemn confess confirm confuse congratulate conjugate consolidate conspire consult contaminate contemplate contend convene convince criticize crumble deceive dedicate deem deepen defer defy denounce deny depart depict depreciate derive descend despise detain deteriorate devastate deviate devise devote dictate dilute disagree disapprove disclose disconnect discriminate dismantle dismiss disperse displace dispose dissect dissipate distort distract diversify divert donate drown dwell eject elapse elevate elicit elude embark embarrass embrace endanger endorse endow energize enlighten enlist enroll enslave enumerate envision equate equip erect erupt evict evolve excel exclude exempt expel expire explode extinguish extrapolate falsify familiarize fascinate fasten fertilize finalize flee fluctuate foresee forgive formalize fortify freeze frighten furnish germinate glorify harass harmonize hasten hesitate immerse impair impart impede implicate impress imprison inaugurate incur indulge industrialize inflate inflict infringe ingest initialize innovate inquire inscribe insist instruct insulate insure intensify interfere internalize intersect intervene intimidate intrude inundate invert irrigate irritate legalize legislate lengthen liberate lighten linger liquidate listen litigate localize loosen magnify marry materialize mechanize meditate misinterpret mislead modernize modulate mourn narrate nationalize navigate negate neutralize nominate nullify oblige offend omit orient oscillate oust outweigh overturn owe pacify perceive perish perpetuate persecute persevere personify pinpoint politicize ponder postpone pour pray preach preclude predominate preside presume pretend privatize procure pronounce prosecute prosper provoke publicize quantify radiate realize rearrange reassure recede recite reclassify recombine reconsider reconstruct recreate recur redefine redeem redirect redistribute refrain regain rehabilitate rejoice rejuvenate relinquish relocate renounce renovate reorganize repay repel replenish repress resemble resent reshape resign resonate restate restructure retaliate retire reunite reuse revere revert revitalize revive rewrite ripen saturate scatter segregate shatter shrink shuffle situate skip smuggle socialize solidify soothe speculate squeeze startle stir subdue submerge subsidize subtract succumb suffice summon suppose surmount swear sympathize tempt terrify testify thrive tolerate topple transcend trivialize typify unblock underlie undervalue unfold unlock unleash unload unpack unveil uproot urbanize vacate vanish verbalize victimize vilify wander weave weep weigh wield wither yearn advertise recall miss erase query browse boot reboot patch click drag scroll paste tap disable reinstall deallocate reallocate customize personalize standardize centralize decentralize categorize summarize memorize mimic emulate rasterize extrude subdivide sculpt retarget choreograph dub sync triangulate transcribe scrutinize mitigate remediate quarantine sniff tamper hijack phish harvest revoke pivot exfiltrate obfuscate sanitize throttle aggregate allot augment calibrate coincide collide compel complement comply confine conform confront constrain contradict converge diminish discourage disrupt endure enrich entitle evoke exceed foster hinder illuminate imitate incorporate induce jeopardize jump nurture obstruct offset outline overcome overwrite pertain precede prevail prolong propagate reconcile rectify refine refute relieve reside restrain safeguard seize showcase strive subside suffer surpass surrender suppress trace undermine uphold withstand intercept grab exploit spoof eavesdrop impersonate authenticate bypass circumvent compromise steal guess crack leak expose evade detach animate interpolate blend deform rig convey exaggerate anticipate rehearse deploy provision troubleshoot diagnose escalate archive synchronize virtualize optimize streamline leverage outsource prioritize brainstorm paraphrase cite tabulate correlate generalize infer deduce conclude collaborate cooperate delegate recruit appraise compensate forecast inject ventilate hydrate ferment crystallize ionize sterilize vaccinate immunize metabolize colonize migrate emancipate empower persist traverse parse tokenize normalize encapsulate instantiate refactor decouple orchestrate notify subscribe broadcast multiplex preempt starve signal cope cater undertake constitute entail encompass embed encapsulate exert afford assert append concatenate debug delete download redo rename reset restart undo uninstall unmount unzip upload line divide equal betray serenade amplify beat breathe classify cool cure deposit double dry enlarge fold glue heal inhabit knit label mold multitask nourish package peel pack polish purify rebuild reclaim reinforce rely reproduce rinse ship sketch slide soften sow spray style symbolise tie tighten trim vibrate widen wrap abandon absorb enclose encircle emit erode evaporate condense dissolve excrete exhale inhale infect lack mediate oversee pollinate poll proclaim propel ratify regenerate sense shelter signify store swallow tackle fetch decode encode encrypt decrypt hire oppress plead resume invoke institute supplant override iterate overlap forbid finance mobilize demand abolish accept accompany accomplish accumulate achieve acquire act adapt add address adjust administer admit adopt advance advise affect aid aim align allocate allow alter analyze analyse announce answer appear apply appoint approve argue arise arrange arrive ask assemble assess assign assist associate assume attach attack attain attempt attend attract authorize automate avoid balance ban become begin believe belong bind block boost break bridge bring broadcast build burn buy calculate call capture care carry cause change charge check choose circulate claim clarify classify clean close coat collect combine come command communicate compare compete compile complete compose compress comprise compute concentrate conduct configure connect conquer conserve consider consist construct consume contain continue contract contribute control convert cook coordinate copy correct count cover create cross cultivate cut deal decide declare decompose decrease defeat defend define deliver demonstrate denote depend describe design destroy detect determine develop differ digest direct disappear discover discuss display distinguish distribute divide dominate draw drive drop earn eat edit educate elect eliminate embody emerge emphasize employ enable encourage end enforce engage enhance ensure enter envelop establish estimate evaluate examine exchange execute exist expand expect experience explain explore export express extend extract face facilitate fail fall favor feed feel fight fill filter find finish fit fix flow focus follow force form formulate found free fulfill function gain gather generate get give go govern grant group grow guarantee guide handle happen harden have head hear heat help hide hold host identify ignore illustrate imply import impose improve include increase indicate influence inform inherit inhibit initiate insert inspect inspire install integrate intend interact interpret interrupt introduce invade invent invest investigate invite involve isolate issue join judge justify keep kill know label last launch lay lead learn leave let lie limit link list live load locate lock look lose lower lubricate maintain make manage manipulate manufacture map mark match maximize mean measure meet melt merge minimize mix model modify monitor motivate mount move multiply name need negotiate observe obtain occupy occur offer open operate oppose order organize originate own oxidize pack participate pass pay penetrate perform permit persuade pick place plan plant play point portray possess practice predict prefer prepare prescribe present preserve prevent print process produce program prohibit project promote propose protect prove provide publish pull pump punish purchase pursue push put raise reach react read receive recognize recommend record recover recycle reduce refer reflect refuse regulate reject relate release rely remain remove render repair repeat replace replicate reply report represent reproduce request require research reserve resist resolve respond restore restrict result retain retrieve return reveal revise revolve ride rise rotate route rule run satisfy save say scan schedule search secrete secure see seek seem select sell send separate serve set settle shape share shield shift shorten show shut sign signal simplify simulate sit slow solve sort spark speak specify speed spend split spread stabilize stand start state stay stimulate stop store strengthen stress stretch strike structure study submit substitute succeed suggest supervise supply support surround survive suspend sustain swap switch symbolize synthesize take talk teach tell tend terminate test think threaten throw touch track trade train transfer transform translate transmit transport trap travel treat trigger trust try turn uncover underline understand undergo unify unite update upgrade urge use utilize validate value vary verify view violate visit visualize vote wait walk want warn wash watch weaken wear win wish withdraw work worship write yield`);
  // Many of these are more often the name of a thing: "a set of", "process in execution".
  const NOUNISH = words(`rent lease arrest blame bribe bully cheat comfort curse desire dream envy exile fear graduate honor insult jail kiss lure massacre murder neglect pardon pity protest regret sacrifice suspect torture trick volunteer witness worship wound award hunt benefit cast catch chase contact damage delay discharge encounter escape flood grip harm highlight hit hurt lift mention overlook poison praise promise question reform rescue respect reverse review reward scratch shake shock smell target taste tear warm waste rest key-frame keyframe spot flag cache queue index hash sample rank grade tag hook plot tune branch clone zip mask seal scale crop paint shade tint fade bounce twist roll pitch tilt zoom film shoot frame stage score weld drill hammer grind boil fry chop slice drain weed breed milk bill tax audit fund loan bond stock park brake guard police raid arm back cost interview log survey recall query boot patch click drag scroll paste tap sync quarantine hijack harvest pivot throttle aggregate complement jump outline surrender trace offset exploit bypass compromise crack leak forecast archive guess rig blend cater signal download reset restart upload line lack beat cure deposit double glue label mold package pack ship sketch slide spray style tie trim wrap monitor construct overlap finance demand institute access act address aid aim answer attack attempt balance ban block break bridge burn call care cause change charge check claim close coat command conduct contract control cook copy count cover cross cut deal decrease design display draw drive drop end estimate exchange experience export face fall feed feel fight fill filter find fit fix flow focus force form function gain grant group guide handle head heat help hire hold host import increase influence interrupt issue judge label last launch lead lie limit link list load lock look map mark match measure mix model move name need offer open order own pack pass pay permit pick place plan plant play point practice present print process program project pull pump purchase push raise reach read record release repair reply report request research reserve result return ride rise route rule run save scan schedule search separate set shape share shield shift show sign signal sort speed split spread stand start state stay stop store stress stretch strike structure study supply support swap poll sense shelter switch talk test throw touch track trade train transfer transport trap travel treat trigger trust try turn use value view visit vote wait walk wash watch wear win wish work worship yield`);
  const wordList = (words) => Object.assign(Object.create(null), words); // so that a term like "constructor" is not found in it
  const PAST = wordList({ lent: 'lend', arose: 'arise', ate: 'eat', became: 'become', began: 'begin', bought: 'buy', broke: 'break', brought: 'bring', built: 'build', came: 'come', chose: 'choose', cut: 'cut', dealt: 'deal', drew: 'draw', drove: 'drive', fell: 'fall', felt: 'feel', forbade: 'forbid', fought: 'fight', gave: 'give', got: 'get', grew: 'grow', had: 'have', heard: 'hear', held: 'hold', hid: 'hide', kept: 'keep', knew: 'know', laid: 'lay', led: 'lead', left: 'leave', let: 'let', lost: 'lose', made: 'make', meant: 'mean', met: 'meet', paid: 'pay', put: 'put', ran: 'run', read: 'read', rose: 'rise', said: 'say', sat: 'sit', saw: 'see', sent: 'send', set: 'set', showed: 'show', sold: 'sell', sought: 'seek', spent: 'spend', split: 'split', spoke: 'speak', spread: 'spread', stood: 'stand', struck: 'strike', taught: 'teach', thought: 'think', threw: 'throw', told: 'tell', took: 'take', understood: 'understand', went: 'go', withdrew: 'withdraw', won: 'win', wore: 'wear', wrote: 'write', overthrew: 'overthrow', overcame: 'overcome', overtook: 'overtake', undertook: 'undertake', underwent: 'undergo', forgave: 'forgive', forgot: 'forget', foresaw: 'foresee', oversaw: 'oversee', overran: 'overrun', froze: 'freeze', stole: 'steal', swore: 'swear', tore: 'tear', woke: 'wake', wove: 'weave', drank: 'drink', sang: 'sing', sank: 'sink', swam: 'swim', sprang: 'spring', shrank: 'shrink', shook: 'shake', mistook: 'mistake', rode: 'ride', strove: 'strive', flew: 'fly', blew: 'blow', fled: 'flee', fed: 'feed', bred: 'breed', slept: 'sleep', wept: 'weep', crept: 'creep', caught: 'catch', rebuilt: 'rebuild', rewrote: 'rewrite', upheld: 'uphold', withheld: 'withhold', withstood: 'withstand', shone: 'shine', outgrew: 'outgrow' });
  const ONLY_PAST = words('arose forbade ate became began broke came chose drew drove fell gave grew had hid knew ran rose saw showed spoke threw took went withdrew wore wrote was were did overthrew overcame overtook undertook underwent forgave forgot foresaw oversaw overran froze stole swore tore woke wove drank sang sank swam sprang shrank shook mistook rode strove flew blew fled slept wept crept rewrote withstood shone outgrew');
  const PARTICIPLE = wordList({ chosen: 1, written: 1, given: 1, taken: 1, known: 1, shown: 1, drawn: 1, driven: 1, grown: 1, broken: 1, spoken: 1, hidden: 1, worn: 1, thrown: 1, done: 1, seen: 1, born: 1, bound: 1, found: 1, based: 1 });
  // "Migrated out of the south": they do it themselves, so nobody "was migrated".
  const BY_ITSELF = words('elope emigrate graduate kneel pretend volunteer campaign collapse crash differ disappear erupt escape evolve explode flourish land last march perish prosper protest react rebel retreat revolt riot sail struggle vanish vary vote act appear arise arrive belong care come compete die emerge exist fall fight flow go grow happen interact live migrate occur participate reign remain respond result return rise rule serve sit specialize stand stay succeed survive travel wait walk work');
  // As a verb after the name of many things, although each is also the name of a thing: "platelets help the blood clot".
  const DOES = words('help fight support store transport release control cover attack filter move guide record report trigger repair stop carry');
  const PREP = words('about above across after against along among around as at before behind below beneath between beyond by during for from in inside into near of off on onto out outside over per through throughout to toward towards under until upon when where while with within without');
  const DET = words('a an the this that these those its their his her your our my any some all each every both no another one two three four five six seven eight nine ten several many most more other others what how whether which who whatever');
  // The ones that only stand before a thing: after a verb they show what it acts on.
  const THING = words('a an the this these those its their his her your our my any some all each every both no another one two three four five six seven eight nine ten several many most');
  const AUX = words(`is are was were has have had can could may might must will would shall should does do did cannot ${'isn aren wasn weren hasn haven hadn can couldn mustn won wouldn shouldn doesn don didn'.split(' ').map((w) => `${w}'t ${w}\u2019t`).join(' ')}`);
  const LINKED = /^(?:declared? (?:war|independence|martial)|gain(?:ed)? independence|results? in|stands? for|acts? (?:as|on|like)|refers? to|consists? of|depends? on|deals? with|focus(?:es)? on|belongs? to|serves? (?:as|to|in)|comes? (?:from|in|with)|leads? to|relies on|rely on|looks? (?:for|at|like)|works? (?:by|as|with|for|in|on)|waits? (?:for|until|on)|functions? as|responds? to|reacts? (?:with|to)|contributes? to|participates? in|interacts? with|begins? (?:with|when|in|at|by)|starts? (?:with|when|in|at)|ends? (?:with|when|in|at|up)|occurs? \w+|happens? \w+|lives? (?:in|on|by)|exists? (?:in|as|when)|applies to|apply to|adds? to|go(?:es)? (?:to|through|from|up|down|back|into)|changes? (?:with|into|over|when)|moves? (?:from|to|in|through|by|across|toward|towards|apart)|flows? \w+|accounts? for|specializes? in|engages? in|falls? (?:under|in|into)|takes? (?:place|part|in|on|over|up)|carr(?:y|ies) (?:out|on)|gives? (?:off|up|rise)|breaks? (?:down|up|into)|makes? up|turns? (?:into|on|off)|sends? (?:out|to|from)|swaps? (?:out|in)|brings? (?:about|in|out|together)|sets? up|points? (?:to|out)|holds? (?:on|together)|differs? (?:from|in)|grows? (?:in|on|by)|travels? (?:in|through|from)|varies \w+|var(?:y|ies) (?:in|with|from)|competes? (?:with|for)|connects? (?:to|with)|converts? \w+ (?:to|into))\b/i;
  const NEEDS_BE = words('sufficient insufficient adequate unable able available aware capable common composed concerned dependent different due equal essential famous found free good bad helpful easy hard difficult strong weak full ready safe dangerous toxic poisonous prone immune harmful ideal important independent known located made necessary popular present relevant resistant responsible rich similar sensitive suitable unable useful visible vulnerable worth');
  const MASS = words('noise antivirus content denial theft bread meat cheese butter honey coffee tea juice soda chalk cotton silk wool nylon brass bronze quartz rubber leather mud ice lightning hair grass moss yeast bamboo sugarcane garlic ginger pepper personnel staff exercise propaganda badminton basketball volleyball tennis football soccer baseball chess yoga perspective calcium potassium sodium magnesium lithium zinc phosphorus iodine chlorine glucagon adrenaline oxytocin melatonin serotonin dopamine hemoglobin collagen keratin melanin testosterone estrogen progesterone cortisol cholesterol mass imagery irony satire prose bile saliva mucus glucose starch cellulose insulin waste debris garbage dust clay granite marble basalt limestone coal petroleum glass concrete cement harm safety wisdom courage sleep malware spyware ransomware adware firmware freeware spam slang jargon wheat corn sweat access aid assistance behavior behaviour care damage education employment evidence feedback freedom guidance help hygiene justice lava magma motion nature poverty pressure protection speed support training violence chlorophyll cytoplasm oxygen hydrogen nitrogen carbon helium advice air art blood capital cash clothing communication content copper data electricity energy equipment evidence food furniture gas gold government growth hardware health heat homework income information inflation iron knowledge labor light literature luck lymph machinery mail matter media memory mercury metal milk money music news oil oxygen paper pollution power progress radiation rain research respiration rice salt sand snow software soil steel storage sugar sunlight time traffic tissue transport transportation truth vegetation water weather wealth wildlife wind wood work silver aluminum aluminium tin nickel neon argon fluorine bromine platinum uranium radium sulfur silicon boron barium manganese chromium cobalt titanium xenon krypton radon beryllium arsenic cesium strontium');
  // Things that can be counted: "an artery carries", "a router connects". Of other words that is not certain.
  const COUNT = words(`press barangay encomienda hacienda pueblo balangay syndrome paradox site exploit ball phase armature triad study democracy republic dictatorship oligarchy aristocracy theocracy source strategy approach technique channel topology tunnel lesson exam quiz course concept assumption conclusion recommendation enterprise product province drive format role alert release screen objective mango banana papaya apple orange guava pineapple coconut watermelon grape lemon calamansi durian jackfruit avocado tomato potato onion carrot cabbage squash pumpkin bean peanut orchid fern mushroom shrub vine cactus
    dog cat cow carabao buffalo horse goat sheep pig chicken duck goose turkey rabbit rat monkey ape gorilla chimpanzee tarsier elephant lion bear wolf fox whale dolphin seal shark frog toad lizard snake turtle crocodile bee beetle cockroach mosquito termite scorpion centipede caterpillar earthworm leech snail clam oyster crab shrimp squid octopus sponge coral eagle hawk owl parrot pigeon penguin ostrich bat camel giraffe zebra kangaroo leopard
    diamond cake pizza noodle car truck jeepney tricycle motorcycle airplane boat ferry rocket wrench drill nail bolt knife needle rope chair lamp laptop radio fan oven stove kettle pen pencil notebook crayon blackboard bag shirt dress shoe hat sock glove jacket belt eye ear nose mouth hand arm leg foot
    son uncle aunt cousin fisherman policeman drought house school church hospital park road street sea hill beach guitar piano violin drum flute trumpet pentagon hexagon speech movie headset bulb fuse
    honeypot honeynet rootkit botnet trojan proxy sandbox checksum hash nonce digest handshake netmask bridge hotspot client mainframe workstation smartwatch motherboard chip chipset heatsink slot pin jack plug cable cord antenna drone mutex deadlock interrupt syscall heap tuple set row column view attribute constraint spreadsheet callback closure keyword comment
    breakpoint homepage hyperlink widget button checkbox dropdown menu toolbar thumbnail avatar emoji hashtag blog forum podcast vlog animatic timeline mask rig mesh viewport clip track scene shot storyreel prop blueprint proposal baseline scenario backlog sprint board card roadmap sample appendix citation footnote bibliography rubric ticket incident outage patch update upgrade rollback
    replica rack blade tape cartridge filesystem inode symlink shortcut hardlink wildcard regex cronjob log logfile console terminal command pod webhook microservice monolith portal pipeline mapping silo genome codon nucleotide ligand vesicle spindle centriole spore petal stamen pistil catalyst reagent orbital pendulum projectile spring crest trough parable flashback share mortgage lease
    cheque check monopoly oligopoly quota subsidy coupon discount
    task job threat risk breach vulnerability intruder hacker certificate signature cipher token session credential permission privilege backup snapshot directory cache buffer pipe socket port datagram header payload gateway endpoint adapter broker workflow dashboard sprite keyframe vertex texture shader storyboard silhouette pose cylinder partition volume mount daemon script shell prompt username filename hostname extension utility installer repository package crime offense case court witness judge anthem argument trap microkernel mix address attack conflict error eclipse effect rate search shortage surplus system wound proton photon neuron electron electrode diode cathode anode bug array pigment guess value standard trait word phrase sound letter symbol name place thing object substance material liquid solid rock particle ray wave beam lens mirror magnet coil wire price cost fee tax loan habit custom norm belief ritual ceremony song dance film sport player coach line curve shape number digit factor ratio proof subset scalar triangle square rectangle polygon sphere cylinder cone pyramid prism pattern outline summary draft headline paragraph topic genre myth legend proverb riddle stanza verse rhyme sensor robot printer scanner modem hacker password folder tab cookie domain subnet thread stack queue pointer string loop branch commit bracket operator module package library plugin prototype wireframe mockup stakeholder milestone deliverable budget invoice receipt voucher ledger audit merger startup brand niche slogan logo survey questionnaire respondent interview nutrient vitamin mineral calorie muscle joint tendon ligament nerve gland tumor virus vaccine drug dose symptom wound burn bandage landslide tsunami flood storm cyclone volcano fault trench ridge valley plain plateau peninsula strait gulf bay reef delta mineral crystal account acid adjective adverb agreement algae algorithm allele alphabet amphibian angle animal antagonist antibody antigen antonym app array artery article asset asteroid atom axis axon ballad bank base battery bicycle biome bird body bond bone book boundary brain branch brand browser budget bug business bus calendar camera capacitor capillary carnivore cell chain character chart chloroplast chord chromosome circle circuit citizen clan class clause climax clock cloud code colony comet community component compound computer condition conjunction constant constellation constitution consumer container continent contract corporation country credit crop cube customer cycle database deadline debit decimal decomposer dendrite desert device diagram dictionary disease disk document domain drawing drug earthquake economy ecosystem egg element embryo engine entity entrepreneur enzyme epic epicenter equation equator essay event experiment exponent fable factory family fault feature field file firewall flag flower flowchart folder forest form formula fossil fraction framework frame franchise fruit fungus galaxy game gamete gene genotype glacier gland goal graph group habitat haiku handbook heart herbivore holiday hormone host hub hypothesis icon idea idiom image index insect instrument insulator integer interface interjection interview invertebrate invoice ion island isotope issue item joint journal key keyboard kernel kidney lake language law layer leaf ledger legend lens lever liability library ligament line link list liver loan logo loop lung lysosome machine magnet mammal manager map market matrix meal median membrane metaphor meteor method microscope milestone mineral mirror mixture mode model module molecule monarchy monitor monologue mountain mouse muscle myth narrator nation nerve network neuron neutron niche node norm noun novel nucleus number object ocean omnivore operand operator orbit organ organelle organism outline packet painting paragraph parasite partnership pathogen pattern peninsula percent performance phenotype phrase pie pixel placenta comparison plan plane planet plant plateau plot poem pointer polygon poster prefix preposition printer prism problem process producer program programmer project pronoun protagonist protein protocol proton prototype pulley pulse pyramid quadrant quarter query question questionnaire queue radius ratio ray receipt recipe record rectangle reflex register region relationship relay remainder reptile republic requirement resistor resource respondent result review revolution rhyme ribosome river robot root router rule salary salesman satellite scalar scale schedule schema scheduler screw sculpture seed semaphore sentence sensor server service shape shareholder sheet shell shop signal simile skeleton slogan solute solution solvent song sonnet species spectrum square stakeholder standard stanza star state statement statistic stem stereotype stimulus stock stomach stomata stoma story string subject subset substance suffix summary supplier surface survey switch syllable symbol symptom synapse synonym synthesizer table tariff tax team template temple tendon term theorem theory thesis thread title tool topic tornado tortoise town trait transistor treaty tree triangle tribe tsunami tumor typhoon universe unit uterus vaccine vacuole valley value variable vector vein vertebrate verb village virus vitamin volcano volume vowel wave weapon webpage website wedge wheel window word worker worm zone zygote`);
  const PLURALS = wordList({ leaves: 'leaf', knives: 'knife', wolves: 'wolf', shelves: 'shelf', halves: 'half', wives: 'wife', thieves: 'thief', loaves: 'loaf', calves: 'calf', hooves: 'hoof', scarves: 'scarf', oxen: 'ox', algae: 'alga', alveoli: 'alveolus', antennae: 'antenna', axes: 'axis', bronchi: 'bronchus', cacti: 'cactus', cilia: 'cilium', flagella: 'flagellum', foci: 'focus', indices: 'index', larvae: 'larva', matrices: 'matrix', nebulae: 'nebula', ova: 'ovum', parentheses: 'parenthesis', radii: 'radius', spectra: 'spectrum', stomata: 'stoma', strata: 'stratum', vertebrae: 'vertebra', vertices: 'vertex', villi: 'villus', bacteria: 'bacterium', children: 'child', criteria: 'criterion', data: 'data', feet: 'foot', fungi: 'fungus', geese: 'goose', hypotheses: 'hypothesis', analyses: 'analysis', theses: 'thesis', crises: 'crisis', bases: 'base', men: 'man', mice: 'mouse', mitochondria: 'mitochondrion', nuclei: 'nucleus', people: 'person', phenomena: 'phenomenon', stimuli: 'stimulus', teeth: 'tooth', women: 'woman', alumni: 'alumnus', chromosomes: 'chromosome', organelles: 'organelle' });
  const SINGULAR = words('diabetes rabies measles mumps herpes scabies aids goods-train always alias atlas bias canvas chaos christmas corps cosmos gas ges lens means mathematics physics news pancreas perhaps philippines series species thus united-states whereas yes texas athens dallas arkansas kansas honduras maldives netherlands mars ares hermes hercules achilles hades ethos pathos logos biceps triceps rhinoceros asbestos');
  // Kinds of people, and kinds of things whose name takes "the".
  const FIRST_NAMES = words('alice bob trudy mallory abraham ada adam adolf alan albert alexander alfred andres andrew anne antonio apolinario aristotle artemio benigno benjamin bernardo bill blaise bonifacio carl carlos charles christopher claude clara cole corazon cornelius daniel david dennis diego diosdado douglas dwight edsger edward eleanor elizabeth elpidio emilio epifanio erik ernest euclid fidel ferdinand fernando florence francis francisco franklin frederick friedrich gabriela galileo george gloria grace graciano gregor gregorio guglielmo harry helen henry henri herbert isaac ivan jacinto james jane jean john johann johannes jonas jose joseph josefa juan julian julius karl ken konrad lawrence leonardo lev linus louis lucy macario mahatma manuel marcelo marcos maria mariano marie mark martin mary max melchora michael miguel nelson nicolaus nikola noam pablo paul pedro peter philip plato ramon rene richard robert rodrigo ronald rosa rosalind samuel sergio severino sigmund simon socrates stephen steve susan teodora theodore thomas tim tomas trinidad vicente victor victoria vladimir wilhelm william winston wolfgang ninoy cory imelda manny lea leni bongbong amelia anna antonia arthur beatrice bernard bruce catherine cecilia cesar charlotte dorothy donald edgar edwin elon emma enrico ernesto eugene felipe felix frank fred gabriel gerald gerardo gilbert guido hans harriet harold hedy heinrich hermann hernando hilario howard hugo ian ignacio isabel isidro jack jacob jaime jeff jennifer jerome jesse jim joan joe jorge josephine joshua judith juana karen katherine larry laura leon leticia linda lorenzo lucia luis marc marcela margaret margarita mariana martha marvin matthew maurice miriam mohandas mohammed nathan neil nelly nick noah norman oliver oscar otto patricia paula percy pierre rachel rafael ralph raymond rebecca ricardo rita roger roland rudolf ruth salvador sandra sara sarah sergey sofia sophia stanley sundar susana sylvia tadeo teresa terry tony ursula valentina vera vincent vivian walt walter warren wernher yuri');
  const TITLES = /^(?:Dr|Mr|Mrs|Ms|Prof|Gen|Col|Capt|Lt|Gov|Pres|Sen|Atty|Engr|Fr|St|Sir|Don|Do\u00f1a|Datu|Raja|Rajah|Sultan|Lakan|King|Queen|Prince|Princess|Emperor|Empress|Pope|Saint|Padre|Fray|Archbishop|Kabesang|Kapitan|Pilosopo|Aling|Mang|Tandang|Donya|Heneral|Gat|Lolo|Lola|Tiya|Tiyo|Hermano|Hermana|Father|President|General|Governor|Governor-General|Colonel|Captain|Lieutenant|Commodore|Admiral|Senator|Justice|Professor|Doctor)\.?$/;
  const PEOPLE = words('datu babaylan maharlika timawa encomendero gobernadorcillo friar chieftain character inventor founder explorer navigator traitor co-founder actor activist ambassador architect artist astronomer astronaut author bayani biologist bishop captain chairman chemist chief citizen colonel commander composer conqueror critic dictator director doctor economist educator emperor engineer explorer father filipina filipino founder friar general governor hero heroine historian inventor journalist judge kagawad king lawyer leader lieutenant lover martyr mathematician member minister missionary monarch mother musician navigator novelist nurse officer orator painter patriot person philosopher physician physicist pilot pioneer playwright poet politician pope preacher president priest prince princess professor programmer prophet psychologist queen rebel reformer reformist representative revolutionary ruler saint scholar scientist secretary senator sculptor singer sociologist soldier spy statesman student sultan teacher theorist traveler warrior woman man writer god goddess messenger father ceo mayor chairperson');
  const EVENTS = words('proclamation siege execution election invasion occupation annexation outbreak founding discovery arrival assassination trial exile voyage landing march eruption surrender liberation trade renaissance act age agreement alliance army association bank battle bill board bureau campaign castle church civilization club code college commission committee commonwealth company conference congress constitution convention council court cry culture declaration democracy department dynasty empire era expedition federation festival foundation government group incident institute institution island islands kingdom law league legislature massacre ministry monarchy monument movement museum navy office order organization pact parliament party period plan policy principle program project propaganda protest rebellion reform regime republic revolt revolution river road rule school senate siege society state strike system temple theory treaty tribe uprising union university war restoration');
  const ABSTRACT = /(?:sis|tion|sion|ism|ity|ness|ics|logy|graphy|metry|nomy|ship|hood|ence|ance|cy|ment|ing|ology|age|ure|dom|th|sm|esis|phy|ia)$/i;
  const COUNTED_ABSTRACT = /\b(?:pigment|monument|garment|payment|agreement|investment|sediment|filament|fragment|attachment|amendment|settlement|supplement|assignment|advertisement|requirement|measurement|violation|variation|limitation|classification|specification|configuration|notification|publication|observation|interruption|vibration|expression|decision|version|mission|commission|illustration|generation|combination|definition|abbreviation|expedition|translation|presentation|foundation|federation|constellation|election|direction|intersection|invention|emotion|portion|proportion|obligation|occupation|religion|opinion|union|companion|commodity|deity|cavity|minority|majority|authority|personality|opportunity|audience|conference|reference|experience|consequence|preference|ambulance|allowance|alliance|performance|distance|procedure|measure|creature|lecture|fracture|sculpture|gesture|village|advantage|disadvantage|percentage|passage|voyage|beverage|wage|cloth|analysis|crisis|thesis|hypothesis|basis|organism|mechanism|prism|microorganism|relationship|scholarship|emergency|kingdom|analogy|phobia|uprising|painting|drawing|reaction|collection|connection|encyclopedia|revolution|question|section|organization|institution|operation|function|station|equation|solution|section|region|corporation|nation|position|transaction|condition|application|instruction|exception|partition|city|entity|university|quantity|property|identity|community|facility|ability|activity|instrument|element|segment|argument|statement|document|department|environment|experiment|compartment|movement|agency|currency|policy|frequency|sentence|sequence|instance|substance|appliance|ring|string|building|meeting|earthquake|feature|structure|picture|figure|mixture|language|image|message|page|stage|package|month|path|growth|birth|truth|myth|tooth|bath|philosophy)$/i;

  const isAbstract = (w) => ABSTRACT.test(w) && !COUNTED_ABSTRACT.test(w) && !COUNT.has(w.toLowerCase());
  // There is one in each body, country or cell: "The heart pumps blood".
  const UNIQUE = words('heart brain stomach liver pancreas esophagus trachea intestine intestines bladder gallbladder spleen diaphragm cerebellum cerebrum hypothalamus medulla brainstem cortex cornea retina pupil iris cochlea eardrum skin skeleton tongue mouth nose nucleus nucleolus membrane wall cytoskeleton atmosphere hydrosphere biosphere troposphere stratosphere mesosphere thermosphere exosphere lithosphere asthenosphere crust mantle core sun earth moon geosphere cryosphere constitution president senate congress court legislature judiciary government economy environment market system branch layer zone kernel introduction conclusion protagonist antagonist narrator mean median mode climax setting superego ego id numerator denominator hypotenuse radius diameter circumference perimeter');

  const ONLY_ONE = /^(?:heart|brain|stomach|liver|pancreas|esophagus|trachea|bladder|gallbladder|spleen|diaphragm|cerebellum|cerebrum|hypothalamus|medulla|brainstem|cornea|retina|pupil|iris|cochlea|eardrum|skin|skeleton|tongue|nose|nucleus|nucleolus|cytoskeleton|superego|ego|sun|(?:atmo|hydro|bio|geo|litho|cryo|tropo|strato|meso|thermo|exo|astheno|iono|magneto)sphere)$/;

  const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const inWords = (n) => NUMBERS[n] || String(n);
  const BILANG = ['', 'isa', 'dalawa', 'tatlo', 'apat', 'lima', 'anim', 'pito', 'walo', 'siyam', 'sampu'];
  /** A list of names. "Mongols?" stands for "Mongol" and "Mongols". */
  const namesOf = (list) => { const all = new Set(list.trim().split(/\s+/).flatMap((w) => (w.endsWith('?') ? [w.slice(0, -1), w.slice(0, -2)] : w))); return { test: (w) => all.has(w) }; };
  const PLACE = namesOf(`
    Filipino Filipina Filipinos Philippines? Pilipino Pilipinas Spanish Spaniards? Spain American Americans? America Japanese Japan Chinese China English England Greeks? Greece Romans? Rome Latin French France
    German Germany British Britain Europe European Europeans Asian? African? Christian Christians Christianity Muslims? Islam Islamic Catholics? Buddhist Buddhism Hindu Hinduism Jewish Tagalog Cebuano Ilocano
    Ilokano Bisaya Visayan? Visayas Luzon Mindanao Manila Arab Arabs Arabic Dutch Portuguese Portugal Italian Italy Indian? Mexican? Mexico Korean? Russian? Soviet Egypt Egyptians? Persian? Babylonian? Mesopotamia
    Israel Canada Canadian Australian? Singapore Thailand Thai Vietnam Vietnamese Malaysian? Malay Indonesian? Pacific Atlantic Arctic Antarctica Acapulco Cebu Davao Bohol Leyte Samar Palawan Panay Negros Tondo
    Cavite Bulacan Laguna Batangas Mactan Boolean Trojan Bluetooth Ethernet Telnet Cron Bash Git GitHub Docker Kubernetes Excel Photoshop Blender Wireshark Nmap Apache Nginx MySQL Oracle Cisco Intel Amazon Azure
    Netflix YouTube TikTok Messenger Instagram Twitter Ubuntu Debian Android iOS Windows Java JavaScript Unix Solaris Google Facebook Microsoft Linux Python Marxist Marxism January February March April May June
    July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday Congress Bible God Jesus Earth Sun Moon Mars Venus Internet World Switzerland Swiss Swedish Sweden
    Norwegian Norway Danish Denmark Finnish Finland Irish Ireland Scottish Scotland Welsh Wales Belgian Belgium Austrian Austria Hungarian Hungary Czech Poland Turkish Ottomans? Byzantine Mongols? Mongolian
    Mongolia Aztecs? Mayans? Maya Incas? Vikings? Norse Celtic Celts Sumerians? Assyrians? Phoenicians? Athenians? Athens Spartans? Sparta Macedonians? Macedonia Carthage Nazis? Cubans? Cuba Brazilians? Brazil
    Argentina Chile Peruvian Peru Nigerian? Kenyan? Ethiopian? Iraqi? Iranian? Syrian? Lebanon Palestinians? Palestine Saudi Arabian Arabia Taiwanese Taiwan Macau Cambodian? Khmer Laos Burmese Burma Myanmar Brunei
    Nepalese Nepal Tibetan Tibet Himalayan Himalayas Alps Andes Sahara Nile Mekong Hispanic Caribbean Moros? Igorots? Ifugao Aetas? Badjao Sulu Zamboanga Iloilo Ilonggo Hiligaynon Waray Kapampangan Pampanga
    Pangasinan Bicolano Bicol Ilocos Quezon Baguio Makati Intramuros Malolos Katipunan Augustinians? Franciscans? Jesuits? Protestants? Victorian Gothic Renaissance Berlin Paris London Tokyo Hiroshima Nagasaki
    Beijing Moscow Washington Vienna Versailles Geneva Hollywood Samsung Sony Dell Lenovo Adobe Autodesk Figma Canva Trello Jira Wikipedia Spotify Viber Skype Gmail Firefox Nintendo Pixar Disney Xerox Netscape
    Ansible Nagios Zabbix Splunk Grafana Prometheus Jenkins Laravel Django Arduino Heroku Firebase Zapier Kafka Hadoop Talend Stuxnet Mirai Metasploit Nessus Jupiter Saturn Uranus Neptune Pluto Sputnik Apollo Mayon Pinatubo Taal Apo Banahaw Kanlaon
    Bulusan Abra Aklan Albay Apayao Basilan Bataan Batanes Benguet Biliran Bukidnon Cagayan Camarines Camiguin Capiz Catanduanes Cotabato Dinagat Guimaras Isabela Kalinga Lanao Marinduque Masbate Misamis Vizcaya
    Ecija Romblon Sarangani Siquijor Sorsogon Kudarat Surigao Tarlac Zambales Tacloban Dumaguete Bacolod Tagaytay Vigan Dapitan Dagupan Olongapo Subic Corregidor Calamba Taguig Pasay Pasig Marikina Caloocan
    Louisiana Texas California Florida Hawaii Alaska Virginia Boston Chicago Titanic Morocco Algeria Tunisia Libya Sudan Somalia Uganda Ghana Zimbabwe Afghanistan Pakistan Bangladesh Kazakhstan Ukraine Ukrainian?
    Romania Bulgaria Serbia Croatia Iceland Jamaica Haiti Colombia Venezuela Bolivia Ecuador Uruguay Paraguay Ilustrados? Propagandists? Gomburza Homo Neanderthals?`);
  // People in the names of things: "the Krebs cycle", "a Punnett square".
  const AFTER_A_PERSON = namesOf(`
    Newton Punnett Pythagorean Venn Cartesian Gantt Pareto Fibonacci Likert Turing Maslow Golgi Newtonian Euclid Euclidean Archimedes Pascal Galileo Galilean Copernicus Copernican Ptolemy Ptolemaic Kepler Hubble
    Halley Kuiper Oort Messier Einstein Planck Bohr Rutherford Thomson Dalton Avogadro Boyle Coulomb Ohm Faraday Lenz Kirchhoff Hooke Bernoulli Maxwell Hertz Geiger Tesla Edison Curie Doppler Kelvin Celsius
    Fahrenheit Mohs Haber Chatelier Hess Raoult Brownian Rydberg Schrodinger Schrödinger Heisenberg Pauli Hund Aufbau Lewis Waals Bunsen Petri Erlenmeyer Bowen Richter Mercalli Beaufort Fujita Coriolis Milankovitch
    Wadati Benioff Hadley Ferrel Krebs Calvin Mendel Mendelian Darwin Darwinian Darwinism Lamarck Lamarckian Lamarckism Watson Crick Okazaki Barr Turner Klinefelter Alzheimer Parkinson Hodgkin Crohn Huntington
    Tourette Asperger Fallopian Eustachian Bowman Henle Broca Wernicke Pasteur Koch Pavlov Pavlovian Skinner Apgar Heimlich Glasgow Nightingale Braden Trendelenburg Kegel Leopold Naegele Homans Hippocratic Gauss
    Gaussian Poisson Bayes Bayesian Pearson Spearman Cronbach Slovin Yamane Cochran Riemann Euler Eulerian Hamilton Hamiltonian Fourier Laplace Taylor Maclaurin Markov Kolmogorov Shapiro Wilcoxon Tukey Levene
    Kruskal Cramer Heron Descartes Fermat Mandelbrot Sierpinski Caesar Vigenere Vigenère Huffman Dijkstra Bellman Diffie Hellman Shamir Merkle Lamport Moore Neumann Hamming Bezier Bézier Phong Gouraud Blinn Lambert
    Lambertian Catmull Perlin Voronoi Delaunay Zachman McCumber Parkerian Kerckhoffs Kerberos LaPadula Biba Nielsen Fitts Hick Kano Ishikawa Shewhart Deming Codd Boyce Liskov Conway Metcalfe Amdahl Flynn Belady
    Nyquist Shannon Boehm Eisenhower Pomodoro Hawthorne Delphi Rubik Piaget Vygotsky Erikson Freud Freudian Jung Jungian Kohlberg Gardner Bandura Bronfenbrenner Thorndike Herzberg McGregor Hofstede Milgram Stroop
    Rorschach Binet Dewey Montessori Zeigarnik Pygmalion Weber Weberian Durkheim Marx Keynes Keynesian Malthus Malthusian Lorenz Gini Laffer Giffen Engel Ricardian Kant Kantian Socratic Aristotelian Confucian
    Confucianism Machiavelli Machiavellian Hobbes Locke Rousseau Montesquieu Lasswell Schramm Berlo Toulmin Freytag Cornell Harvard Stockholm Chomsky Foley`);
  const PROPER = { test: (w) => PLACE.test(w) || AFTER_A_PERSON.test(w) };

  const ICS = words('analgesics antibiotics antiseptics ceramics classics cosmetics diuretics lyrics mosaics plastics relics statistics athletics basics characteristics clinics comics critics fabrics graphics metrics tactics topics');
  const isPlural = (word) => { const own = word.replace(/[^\p{L}-]/gu, ''), w = own.toLowerCase(); return own !== 'Windows' && !/^[\p{Lu}-]{2,}$/u.test(own) && (/^\p{Lu}+s$/u.test(own) || ICS.has(w) || (Object.hasOwnProperty.call(PLURALS, w) && w !== 'data') || (w.length > 3 && /s$/.test(w) && !/(?:ss|us|is|ics|ous)$/.test(w) && !/[\u2019']s$/.test(word) && !SINGULAR.has(w))); };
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
  // Short names that are read as a word: "a MAC key", but "an SMS".
  const SPOKEN = /^(?:FAQ|FAT|FIFO|HEPA|HIPAA|LAMP|LAN|LASIK|LIFO|MAC|MANET|MIDI|MIME|MIPS|MOOC|NAND|NAS|NASA|NAT|NATO|NOR|RADAR|RAID|RAM|REST|RIP|RISC|ROM|SAAS|SAN|SARS|SCADA|SIEM|SIM|SOAP|SOHO|SONAR|STEM|SWOT)s?\b/;
  const an = (next) => (/^(?:8\d*|11|18)(?=\D)/.test(next) ? true : /^[A-Z]{2,}\d*\b/.test(next) ? /^[AEFHILMNORSX]/.test(next) && !SPOKEN.test(next) : /^(?:[aeiou]|hour|honest|honou?r|heir)/i.test(next) && !/^(?:one\b|once\b|eu|uni(?!n|m)|use|usu|uti|ur[ai])/i.test(next)) ? 'an' : 'a';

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
    const small = new Set(), low = new Map(), names = new Map(), the = new Set(), ends = (w) => !w || PREP.has(w) || AUX.has(w) || /^(?:that|which|who|and|or|to|as)$/.test(w) || Boolean(baseOf(w) || fromPast(w));
    for (const text of texts) {
      for (const [, before, word] of text.matchAll(/(^|[\s(\u201c"'-]+)([\p{L}][\p{L}\u2019'-]*)/gu)) if (/^\p{Ll}/u.test(word)) { small.add(word.toLowerCase()); low.set(word.toLowerCase(), (low.get(word.toLowerCase()) || 0) + 1); }
      for (const sentence of text.split(/[.!?:;]\s+|\n+|\u2022/)) {
        const all = sentence.trim().split(/\s+/);
        // In a title every word has a capital, so it tells nothing.
        const shouted = all.filter((w) => /^\W*\p{Lu}/u.test(w)).length > all.length * 0.55;
        const listed = !shouted && /,/.test(sentence) && sentence.split(',').every((s) => /^\s*(?:and |or )?\p{Lu}/u.test(s));
        if (!shouted) all.forEach((w, i) => { const word = w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/[\u2019']s$/, ''); if (i && /^\p{Lu}\p{Ll}/u.test(word) && !(listed && /,$|^(?:and|or)$/.test(all[i - 1]) && (/,$/.test(w) || !/^\p{Lu}/u.test(all[i + 1] || '')) && (Isk.isWord(word) || saysHow(word) || COMMON_END.test(word)))) names.set(word, (names.get(word) || 0) + 1); });
      }
      // "The cell membrane controls ..." shows "the cell membrane", and nothing about "the cell".
      for (const [, phrase] of text.matchAll(/\b[Tt]he ((?:[\p{L}\u2019'-]+ ?){1,5})/gu)) { const list = phrase.trim().toLowerCase().split(' '); list.forEach((_, i) => { if (ends(list[i + 1])) the.add(list.slice(0, i + 1).join(' ')); }); }
    }
    // "Alice" stands thirty times in the lesson, and once "alice": that is still a name.
    for (const [word, n] of names) if (n > 5 && (low.get(word.toLowerCase()) || 0) * 10 <= n) small.delete(word.toLowerCase());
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
    // Does the lesson write "the OS"? "TCP" and "EAI" stand alone.
    const whole = texts.join('\n'), GOES = '(?= (?:is|has|can|will|must|may|might|also|then|to|in|on|and|or|for|with|by|as|from|when|if|uses|does|should|would|needs|first|at|that|which|gives|keeps)\\b|[.,;:)?])', found = (pattern) => [...whole.matchAll(new RegExp(pattern + GOES, 'g'))].map((m) => whole.slice(Math.max(0, m.index - 12), m.index));
    const called = new Set(cards.map((c) => c.term.trim()).filter((t) => /^\p{Lu}{2,6}$/u.test(t) && found(`\\b[Tt]he ${t}`).length > Math.max(1, found(t).filter((before) => !/[\w-]$|\b(?:[Tt]he|[Aa]n?|[Ee]ach|[Ee]very|[Oo]ne|[Tt]his|[Ii]ts|[Tt]heir) $/.test(before)).length * 3)));
    return { small, the, called, ...(tagalog ? { common: new Set(), capitals: false } : inCapitals(cards)), terms: new Set(cards.map((c) => plainly(c.term))), tagalog, deeds, commands, words: yes > 1 && yes >= sorts.filter((n) => n < 0).length && yes * 3 >= sorts.length, signs: !commands && cards.filter((c) => signOf(c.term.trim(), c.meaning.trim())).length > 2, past: years.length > 1, isName: (w) => PROPER.test(w) || (names.has(w) && !small.has(w.toLowerCase())) };
  };
  const COMMON_END = /(?:.{3}(?:[ts]ion|ment|ness|ity|ance|ence|ing|ism)|.{4}al)$/;
  // "World War", "Data Privacy Act", "Labor Day", "Black Sea": of these there is one, and it has a name.
  const NAMED_ONE = /^(?!.*(?:source|legacy|machine|object|byte|error|clean|status|exit|access|zip|area|dress) code$)(?:.*\s)?(?:wars?|revolutions?|movement|age|era|dynasty|empire|republic|kingdom|act|law|code|treaty|convention|declaration|constitution|amendment|bill|day|week|festival|court|bank|congress|senate|assembly|party|union|league|nations|church|museum|university|college|institute|hospital|company|corporation|commission|committee|council|agency|bureau|department|ministry|office|foundation|association|society|federation|alliance|crisis|rebellion|revolt|uprising|battle|march|massacre|sea|ocean|islands?|mountains?|lake|river|gulf|bay|strait|desert|valley|falls|street|avenue|palace|temple|cathedral|park|testament)$/i;
  // "The first film made with computers", "a treaty of 1898": such a thing has a title.
  const HAS_TITLE = /^(?:(?!that |which |who |whose |where |of |for |to |by |with )[\p{L}\d'\u2019-]+ ){0,5}?(?:film|movie|novel|poem|song|epic|cartoon|(?:tv|television|web|animated|anime|book) series|tv show|channel|video game|company|corporation|brand|trademark|studio|website|festival|holiday|treaty|president|agency)s?(?=$|[.,;:]| (?:that|which|who|whose|where|of|by|from|in|for|about|with|on|made|written|released|directed|produced|created|based|is|was|and)\b)|\b(?:microsoft|google|adobe|apple|oracle|cisco|autodesk|amazon)\b|\b(?:1[0-9]|20)\d\d\b/iu;
  // Words of many terms that no list above has.
  const OFTEN_JOINED = words('step part example purpose principle level category reason duty challenge overview life history origin backup standby exposure bang canvas portfolio auxiliary bootstrap routine heavyweight desktop suite hypertext optics markup offsite dispatch multilevel scheme vessel lifestyle cardio intimate subordinate clue literary outcome rote intent chroma talent bitmap heuristics overhead morph fur multiplane genetics molar decay southwest northeast keystroke vestibule cybercrime workplace erasure enclave legitimate doctrine pact concurrency analytics middleware bespoke backend frontend rollout interchange husbandry throughput workflow workload payload endpoint namespace sandbox whitelist blacklist firmware spreadsheet dataset metadata timestamp checksum handshake subnet uptime downtime failover rollback checkpoint milestone deliverable stakeholder backlog storyboard keyframe skeleton armature vertex shader raster render texture blueprint prototype wireframe mockup refactoring regression');
  const joins = (w) => PREP.has(w) || DET.has(w) || /^(?:and|or|vs\.?|than|as|is|are|not|be|it)$/.test(w), inWords0 = (s) => { const all = s.replace(/\s*\([^()]*\)/g, '').trim().split(' '); return all.length > 1 && all.length < 9 && all.every((x) => /^[\p{L}\u2019'-]+$/u.test(x)) ? all : null; };
  const inTitleCase = (all) => all.every((x, i) => /^\p{Lu}/u.test(x) || (i && joins(x)));
  /** Can this in title case be written small: "Load Balancer", and not "Active Directory", "Data Privacy Act" or "Toy Story"? */
  function isNoName(all, meaning = '') {
    const isCommon = (w) => { const x = w.toLowerCase(); return /^\p{Lu}{2,}s?$/u.test(w) || joins(x) || AFTER_A_PERSON.test(w) || OFTEN_JOINED.has(x) || OFTEN_JOINED.has(singular(x)) || Isk.isWord(x) || MASS.has(x) || MORE_HOW.has(x) || NEEDS_BE.has(x) || COMMON_END.test(x) || Boolean(fromIng(x)) || (x.includes('-') && w.split('-').every((y) => y.length < 2 || isCommon(y))) || Boolean(Isk.isSmallWord && (Isk.isSmallWord(x) || Isk.isSmallWord(singular(x)))); }, name = all.join(' ');
    return !PROGRAM.test(name) && !THE_ONE.test(name) && !FIRST_NAMES.has(all[0].toLowerCase()) && !NAMED_ONE.test(name) && !HAS_TITLE.test(meaning) && !all.some((x) => PLACE.test(x)) && all.every(isCommon);
  }
  /** Slides often write every term with capitals: "Digital Signature", "Load Balancer". Where a lesson does that, those made of common words are no names. */
  function inCapitals(cards) {
    const all = cards.map((c) => ({ words: inWords0(c.term), meaning: c.meaning })).filter((c) => c.words), items = cards.flatMap((c) => (c.meaning.includes(';') ? c.meaning.split(/\s*;\s*/).map(inWords0).filter(Boolean) : []));
    const upper = all.filter((c) => inTitleCase(c.words)), points = items.filter(inTitleCase).length, capitals = upper.length + points > 1 && (all.length + items.length - upper.length - points) * 3 <= upper.length + points;
    return { capitals, common: new Set(!capitals && (upper.length < 2 || (all.length - upper.length) * 3 > upper.length) ? [] : upper.filter((c) => isNoName(c.words, c.meaning)).map((c) => c.words.join(' ').toLowerCase())) };
  }
  // "Examples of Animated Films: Toy Story; Snow White".
  const OF_NAMES = /\b(?:examples?|films?|movies?|songs?|novels?|books?|poems?|stories|software|programs|apps|applications|tools|products|brands|companies|games|shows|works|people|persons|names|writers|heroes|holidays|places|events|laws|acts)\b/i;
  /** "Low Cost; Easy to Scale; No Need to Buy Servers" in a lesson that writes so: "Low cost; Easy to scale; No need to buy servers". */
  function quietItems(meaning, term, known) {
    if (!known.capitals || !meaning.includes(';') || OF_NAMES.test(term)) return meaning;
    return meaning.split(/\s*;\s*/).map((s) => { const all = inWords0(s.replace(/[.]$/, '')); return all && inTitleCase(all) && isNoName(all) ? capital(quieter(s)) : s; }).join('; ');
  }
  // What has a name of its own: "largest island of the Philippines", "novel by Jose Rizal".
  const HAS_NAME = /^(?:an? |the |one of the )?(?:(?!of |that |which |who |the )[\p{L}-]+ ){0,4}?(?:society|organization|association|city|province|town|country|island|river|mountain|volcano|lake|sea|newspaper|novel|company|party|festival|god|goddess|planet|tribe|website|treaty)\b/iu;
  const ONE_NAMED = /^(?:an? |the |one of the )?(?:(?!of |that |which |who |the )[\p{L}-]+ ){0,4}?(?:city|province|town|country|island|river|mountain|volcano|lake|sea|newspaper|novel|company|festival|god|goddess|planet|website)\b/iu;
  // Programs and services have a name of their own: "Active Directory stores ...", "After Effects is ...", not "the ..." and not many of them.
  const PROGRAM = /^(?:(?:Microsoft |Windows |Azure )?Active Directory(?: (?:Domain|Federation) Services)?|(?:Adobe )?(?:After Effects|Premiere(?: Pro)?|Character Animator)|Final Cut(?: Pro)?|DaVinci Resolve|(?:Microsoft )?Visual Studio(?: Code)?|VS Code|Android Studio|Kali Linux|Linux Mint|Red Hat(?: Enterprise Linux)?|Toon Boom(?: \p{Lu}\p{Ll}+)?|Cinema 4D|3ds Max|Unreal(?: Engine)?|Moho(?: Pro)?|Grease Pencil|Burp Suite|(?:Cisco )?Packet Tracer|Hyper-V|VMware(?: \p{Lu}\S*){0,2}|Power (?:BI|Automate|Apps)|Amazon Web Services|Google (?:Cloud Platform|Docs|Sheets|Slides|Forms|Maps|Photos|Workspace)|Microsoft (?:Teams|Exchange Server|SQL Server)|SQL Server|Remote Desktop|Group Policy|Spring Boot|Ruby on Rails|FTK Imager|John the Ripper|Aircrack-ng|Dell Boomi|Proxmox|Suricata|Webmin|Clonezilla|Event Viewer|Task (?:Manager|Scheduler)|Device Manager|Server Manager|Control Panel|Disk (?:Management|Cleanup)|(?:Performance|Resource) Monitor|System Restore|(?:File|Windows) Explorer|Credential Manager|Registry Editor|Creative Cloud|Creative Commons|Open Source Initiative|Stack Overflow|Visual Basic|Command Prompt)(?: (?:v?\d[\d.]*|CC|CS\d))?$/u;
  // "VirtualBox", "RabbitMQ", "VMware".
  const TWO_IN_ONE = /^(?:\p{Lu}\p{Ll}{2,}(?:\p{Lu}[\p{L}\d]*)+|\p{Lu}{2,}\p{Ll}{3,})$/u;
  // These are common words as well: "Postman: tests APIs".
  const MAYBE_PRODUCT = words('snort postman puppet chef slack zoom notion tableau unity react express angular bootstrap flutter swagger selenium cucumber hydra volatility autopsy samba maven vagrant');
  const ABOUT_SOFTWARE = /\b(?:APIs?|software|servers?|networks?|packets?|logs?|configurations?|infrastructure|apps?|applications?|web|websites?|programs?|platforms?|framework|library|automat\w+|code|databases?|virtual machines?|passwords?|dashboards?|meetings?|disk|games?|[23]D)\b/i;
  const isProduct = (term, meaning = '') => PROGRAM.test(term) || TWO_IN_ONE.test(term) || (/^\p{Lu}\p{Ll}+$/u.test(term) && MAYBE_PRODUCT.has(term.toLowerCase()) && ABOUT_SOFTWARE.test(meaning));
  const NOTHING = { small: new Set(), the: new Set(), called: new Set(), terms: new Set(), tagalog: false, isName: (w) => PROPER.test(w) };
  // Endings of common words. "Nucleus" can be written small, "Kartilya" may be a name.
  const COMMON = /(?:ome|cyte|plast|ype|yme|ene|ele|ive|ore|us|um|on|er|or|ty|ism|ment|ness|sis|gen|ide|ase|ine|ule|ell|el|ing|asm|ics|logy|phy|ssue|ode|are|ram|ory|ure|age|ee|ant|ent|ence|ance|ist|ax|oid|ory|ble|cle|dle|ple|tle|ach|art|ain|one|ney|ood|ver|ck|sh|ght|ld|lt|nk|rk|rm|sk|ue)s?$/;

  /** A phrase as it goes on inside a sentence: "The process by which" -> "the process by which", but "Filipino writer who" stays. */
  function inside(text, known = NOTHING) {
    if (/^\S+ (?:et al\b|and \p{Lu}\p{Ll}+ \()/u.test(text)) return text;
    const may = text.match(/^(\W*)May (?=(?:also |not |only |even |never )?(\p{Ll}+))/u); // no month: "May comprise elements such as ..."
    if (may && (VERBS.has(may[2]) || /^(?:be|have)$/.test(may[2]))) return `${may[1]}may ${text.slice(may[0].length)}`;
    const m = text.match(/^(["'\u201c\u2018(]*)(\p{Lu}[\p{L}\u2019'-]*)(?=$|[\s,.;:)])(\s+\S+)?/u);
    if (!m || m[2] === 'I' || /^\p{Lu}[\p{Ll}\u2019'-]*\p{Lu}/u.test(m[2]) || (m[2].length > 1 && !/\p{Ll}/u.test(m[2])) || known.isName(m[2].replace(/[\u2019']s$/, ''))) return text;
    if (/[\u2019']s$/.test(m[2]) && !known.small.has(m[2].slice(0, -2).toLowerCase())) return text; // "Alzheimer's disease"
    if (/^\W*(?:Battle|Treaty|Siege|Cry|Republic|Kingdom|University|Gulf|Strait|Cape|Knights|Ring|Bill|Articles) of (?:the )?\p{Lu}/u.test(text)) return text; // "Battle of Mactan"
    const second = (m[3] || '').trim(), common = /^(?:it|he|she|they|we|you|there|who|nobody|everybody|everyone|someone|somebody|anyone|almost|already|quite|rather|very|too|still|just|even|often|always|never|sometimes|once|twice|also|half|newly|not|as|less|least|most|more)$/i.test(m[2]) || known.small.has(m[2].toLowerCase()) || DET.has(m[2].toLowerCase()) || PREP.has(m[2].toLowerCase()) || VERBS.has(m[2].toLowerCase()) || Boolean(baseOf(m[2].toLowerCase()) || fromPast(m[2].toLowerCase()) || fromIng(m[2].toLowerCase()));
    if (!common && /^\p{Lu}\p{Ll}/u.test(second) && (!known.small.has(second.toLowerCase().replace(/\W+$/, '')) || !Isk.isWord(m[2], known))) return text; // "Union Pacific ...", "Disney Animation"
    if (/^\d/.test(second) && text.slice(m[0].length).includes(` ${m[2]} `)) return text; // "Ring 0 / Ring 3"
    if (/^\p{Lu}[\p{Lu}\d]/u.test(second) && !common && (!(Isk.isWord(m[2], known) || QUALITY.test(m[2]) || saysHow(m[2])) || /^(?:Apple|Office|Shell|Meta|Target)$/.test(m[2]))) return text; // "Solaris XP", but "a static IP address"
    if (!common && !Isk.isWord(m[2], known) && !/(?:.{5}ing|tions?|ments?|ness|ity|ies|ed|ly|tial|cial|ous|ful|sive|tive|able|ible|[iu]lar)$/.test(m[2]) && (baseOf(second.toLowerCase()) || fromPast(second.toLowerCase())) && !(isPlural(m[2]) && /^\S+ \p{Ll}+ed$/u.test(text))) return text; // "Magellan arrives in the Philippines", but "Lessons learned"
    // "Geometry & Textures": the second half is no name either.
    return m[1] + m[2][0].toLowerCase() + text.slice(m[1].length + 1).replace(/^(\S* (?:&|and|or) )(\p{Lu}\p{Ll}{2,})(?=$|[\s,;.)])(?! \p{Lu})/u, (all, join, w) => (known.isName(w) || !Isk.isWord(w, known) ? all : join + w.toLowerCase()));
  }

  /** A text cut where a sentence ends and the next begins with a capital: "It grows. It needs light" in two. */
  Isk.cutAtEnds = (text) => text.replace(/([.!?])\s+(?=\p{Lu})/gu, '$1\u0001').split('\u0001');

  /** Is this word one of the dictionary, and not a name that stands for an example: "rice", but not "Melissa"? */
  /** "Philippine", "January", "Newton": always with a capital. */
  Isk.isProper = (word) => PROPER.test(word);
  Isk.isWord = (word, known = NOTHING) => { const w = word.toLowerCase(), one = singular(w); return known.small.has(w) || known.small.has(one) || isThingWord(w) || COUNT.has(one) || PEOPLE.has(one) || VERBS.has(w) || Boolean(baseOf(w) || fromPast(w)) || HOW.test(w) || ADJECTIVE.has(w) || DET.has(w) || PREP.has(w) || AUX.has(w) || (/^(?:\p{L}{3,}er|\p{L}{2,}est|more|less|worse|fewer)$/u.test(w) && (NO_THING.test(w) || ADJECTIVE.has(w.replace(/e(?:r|st)$/, '')) || ADJECTIVE.has(w.replace(/(?:r|st)$/, '')) || ADJECTIVE.has(w.replace(/ie(?:r|st)$/, 'y')) || HOW.test(w.replace(/e(?:r|st)$/, '')) || HOW.test(w.replace(/ie(?:r|st)$/, 'y')))); };

  /** A term inside a sentence. "Cell membrane" gets small letters; one that is a name, or might be, stays as it is. */
  // "Follow-up", "in-between", "real-time", "e-commerce" are common words. "X-ray" and "T-shirt" keep their letter.
  const JOINED = (term) => { const [first, ...more] = term.toLowerCase().split('-'); return more.length > 0 && /^\p{Lu}\p{Ll}*(?:-\p{Ll}+)+$/u.test(term) && (/^(?:e|pre|post|non|semi|multi|anti|co|re|sub|self|ex|inter|intra|mid|real|cross|peer|point|end|man|hand|walk|role|rule|host|high|low|two|three|one|full|half|third|cost|decision|problem|user|data|object|time)$/.test(first) || (first.length > 1 && (PREP.has(first) || VERBS.has(first) || HOW.test(first)))); };
  const inCommon = (term, known) => Boolean(known.common && known.common.size) && known.common.has(term.replace(/\s*\([^()]*\)/g, '').trim().toLowerCase());
  const quieter = (term) => term.replace(/\([^()]*\)|\p{Lu}\p{Ll}[\p{L}\u2019'-]*/gu, (w) => (w[0] === '(' || AFTER_A_PERSON.test(w) ? w : w.toLowerCase()));
  /** "Virtual Machine" as "Virtual machine", in a lesson that writes all of its terms with capitals. A name stays as it is. */
  Isk.quietTerm = (term, known = NOTHING) => (inCommon(term.trim(), known) ? capital(quieter(term.trim())) : term);
  function termInside(term, known = NOTHING) {
    const all = term.split(' '), rest = all.slice(1);
    if (/^\p{Lu}\p{Ll}{0,2}$/u.test(term) && !Isk.isWord(term, NOTHING)) return term; // "Kc" is a key, and "kc" none
    if (/^Down syndrome$/i.test(term)) return 'Down syndrome';
    if (PROGRAM.test(term)) return term;
    if (rest.length && inCommon(term, known)) return quieter(term);
    if (/^\p{Lu}\p{Ll}+[\u2019']s$/u.test(all[0]) && !known.small.has(all[0].slice(0, -2).toLowerCase())) return term; // "Newton's first law"
    if (/^\p{Lu}[\p{L}]*\p{Lu}|\d/u.test(all[0]) || all.some((w) => known.isName(w.replace(/[^\p{L}]/gu, '')))) return term;
    const small = (w) => known.small.has(w.toLowerCase().replace(/[^\p{L}-]/gu, ''));
    if (rest.some((w) => /^\p{Ll}/u.test(w)) && !rest.some((w) => /^\p{Lu}/u.test(w) && !/^\p{Lu}[\p{Lu}\d]+s?$/u.test(w))) return inside(term, { ...known, isName: () => false });
    return all.every((w) => small(w) || PREP.has(w.toLowerCase()) || DET.has(w.toLowerCase())) || (all.length === 1 && (COMMON.test(term) || JOINED(term) || isPlural(term) || canCount(term.toLowerCase()) || MASS.has(term.toLowerCase())) && !known.tagalog) ? term.toLowerCase() : term;
  }

  /* ------------------------------------------------------------------ */
  /* What kind of thing a term is                                         */
  /* ------------------------------------------------------------------ */

  // "Samples taken from ..." are samples, "goods sold" are goods, and "password protected files" are files. "Factors influencing demand"
  // are factors, but "operations planning" is no operations.
  const DONE_SO = '(?:\\p{Ll}+[^e]ed|taken|sold|made|kept|held|sent|given|written|found|built|bought|brought|seen|drawn|grown|spoken|paid|lost|won|shown|chosen|spent|done|taught)';
  const HEAD_PART = new RegExp(`^[\\s\\S]*?(?:${[
    '(?=\\s(?:of|in|for|to|due|on|from|with|by|at|that|which|who|used)\\s)', `(?=\\s${DONE_SO}\\s(?:of|in|for|to|on|from|with|by|at|as|into|through|over|under|between|during|within|without|against|when|after|before|using|\\p{Ll}+ly|abroad|elsewhere|online|offline|together|once|twice|here|there)(?:\\s|$))`,
    '(?:[^\\Wsui]s|people|children|men|women)(?= (?:including|influencing|affecting|causing|determining|involving|containing|surrounding|regarding|concerning|requiring|describing|representing|explaining|governing|shaping|having|facing|showing|entering|leaving|using|needing|(?:living|working|running|residing|waiting|coming|arising|resulting|ranging|depending|consisting|belonging|contributing|leading|relating)(?= (?:in|on|at|for|from|of|to|with|under|within)\\s))\\s)',
    `[^\\Wsui]s(?= (?=\\p{Ll}+$)${DONE_SO}$)`].join('|')})`, 'iu');
  const headOf = (term) => { const t = term.replace(/\s*\([^)]*\)\s*/g, ' ').trim().replace(/(\p{L}s) \d+\s?[-\u2013]\s?\d+$/u, '$1').replace(/(\p{L}{3}) (?:I{1,3}|IV|VI{0,3})$/u, '$1'), first = (t.match(HEAD_PART) || [t])[0].split(' '); return first[first.length - 1] || t; };
  const isDate = (term) => /^\W*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\b[\s\d,.\u2013-]*|(?:c\. ?|circa )?\d{3,4}(?:\s?(?:BCE?|AD|CE|s))?(?:\s?[-\u2013]\s?\d{2,4})?)$/i.test(term.trim());

  // There is only one of it: "the Renaissance", "the Cold War".
  const THE_ONE = /^(?:Internet|Katipunan|Renaissance|Enlightenment|Reformation|Philippines|Holocaust|Black Death|Cold War|Great (?:Depression|Wall|Pyramid|Barrier Reef)|New Deal|First Quarter Storm|Big Bang|Milky Way|Iron Curtain|Space Race|Dark Ages|White House|Red Cross|Titanic|Equator|Bible|Koran|Quran|Middle Ages|Crusades|United (?:States|Nations|Kingdom)|Ring of Fire|World Wide Web|(?:\p{Lu}\p{Ll}+ )+(?:Terraces|Islands|Mountains|Hills|Falls|Games))\b/u;
  const HAS_DONE = /^(?:wrote|founded|led|documented|observed|described|demonstrated|developed|introduced|published|built|created|coined|won|taught|became|began|directed|formed|painted|composed|invented|discovered|edited|fought|married|born|died|authored|translated|commanded|designed|established|organized|helped found|cared for|defended|proposed|formulated|sculpted|ruled|succeeded|killed|assassinated|made (?:\p{L}+ )?(?:discover|contribut|advance))/iu;
  const GROUPS = /\b(?:corporation|company|corp|inc|ltd|university|college|school|institute|laborator(?:y|ies)|labs?|party|movement|agency|department|team|committee|council|union|association|society|army|navy|government|republic|empire|kingdom|church|bank|foundation|organi[sz]ation|commission|congress|senate|court|ministry|office|bureau|club|museum|press|nations?|league|board|group|studios?|pictures|systems?|project|federation|alliance|consortium|network|center|centre)\b/i;
  /** A company, a school, a party: "Network Translation Inc". */
  Isk.isGroup = (name) => /\b(?:corporation|company|corp|inc|ltd|university|college|institute|laborator(?:y|ies)|labs|agency|department|committee|council|association|society|foundation|organi[sz]ation|commission|bureau|federation|consortium)\b/i.test(name);
  // Somebody's relations: "Rizal's elder brother", "the common-law wife of Rizal", "the eldest of the Rizal children".
  const KIN = '(?:(?:half|step|foster|grand|god|great-grand)-?)?(?:brother|sister|wife|husband|son|daughter|child|uncle|aunt|cousin|nephew|niece|father|mother|friend|sweetheart|fianc[e\u00e9]e?|girlfriend|boyfriend|lover|love|beloved|mentor|tutor|classmate|landlady|landlord|rival|disciple|widow|widower|heir|guardian)';
  const RELATED = new RegExp(`^(?:(?!Man[\u2019'])\\p{Lu}(?:[\\p{L}.\\s-]{1,30}?[\u2019']s|[\\p{L}.\\s-]{0,29}?s[\u2019']) (?:[\\p{L}-]+ ){0,3}?${KIN}\\b|(?:(?:an?|the|one of the) )?(?:[\\p{L}-]+ ){0,3}?${KIN}s? (?:of|to|and (?:[\\p{L}-]+ ){0,2}of) (?:Don |Do\u00f1a |Donya |King |Queen |Duke |Padre |Kapitan )?\\p{Lu}|(?:the )?(?:eldest|oldest|youngest|second|third|only) (?:child |son |daughter )?(?:of|among|in) the \\p{Lu}\\p{L}+ (?:children|family|siblings|brothers|sisters)\\b)`, 'u');
  // Those of the novels and the poem that every student here reads: what is told about them is told as it stands in the book.
  const CHARACTER = words('sisa basilio crispin elias simoun isagani ibarra quiroga tarsilo tasyo damaso juli placido florante laura adolfo flerida aladin');
  const SPANISH = /^\p{Lu}\p{Ll}{2,}(?:iano|encio|[bh]erto|berta|ardo|[nlm]ando|fredo|dolfo|ildo|linda|tonio)$/u, PARTICLE = /^(?:da|di|du|de|del|dela|la|los|van|von|ter|y|ibn|bin|al)$/;
  const SURNAMES = words('abad aguilar aguinaldo agoncillo alejandrino alonso aquino bautista binay bonifacio burgos castillo castro cruz cordecruz diaz dizon domingo duterte escoda evangelista fernandez flores gamboa garcia gomez gonzales gonzalez gutierrez hernandez hidalgo jacinto jaena katigbak lopez lukban luna mabini macapagal magbanua magsaysay malvar manalo marcos marquez martinez mendoza mercado morales navarro ocampo osmena osme\u00f1a pascual paterno perez ponce quezon quirino ramirez ramos reyes ricarte rivera rizal robredo rodriguez romero rosario roxas sakay salazar sanchez santiago santos silang soriano tecson tolentino torres valdez ventura villanueva viola zamora');
  const NO_FIRST_NAME = /^(?:San|Santa|Santo|Puerto|Ciudad|Plaza|Fort|Villa|Rio|Isla|Monte|Mount|Mt\.|Nueva|Nuevo|Barrio|Barangay|Calle|Teatro|Colegio|Universidad|Casa|Lake|Cape|Port|New|North|South|East|West|Republic|Kilusang|Bahay|Lungsod)$/;
  const A_PLACE = /^(?:an? |the |one of the )?(?:(?!of |that |which |who |the )[\p{L}-]+ ){0,3}?(?:city|province|town|municipality|barangay|island|river|mountain|volcano|lake|street|park|square|school|hospital|airport|monument|bridge)(?= (?:in|of|on|near|at|with|where|that|which|between|named)\b|[,.;]|$)/iu;
  const DID_AS_WELL = /^(?:lent (?:the|him|her|his|money|\p{Lu})|paid (?:for|the)|financed|pretended|saved (?:the|his|her|\p{Lu})|envied|accompanied|betrayed|courted|adopted|refused|returned to|studied|graduated|enlisted|surrendered|served (?:as|in|with|under)|joined|persuaded|smuggled|sewed|fell in love|loved|was (?:born|executed|killed|exiled|elected|appointed|crowned|shot|arrested|sentenced))\b/iu;
  /** Could it be somebody's name, by its words alone? "Valentin Ventura", but not "Sales Tax". */
  const nameLike = (all) => all.length < 6 && !NO_FIRST_NAME.test(all[0]) && !PROGRAM.test(all.join(' ')) && all.every((w) => PARTICLE.test(w) || /^\p{Lu}[\p{Ll}\u2019'-]+$|^\p{Lu}\.$/u.test(w)) && all.filter((w) => !PARTICLE.test(w) && Isk.isWord(w)).length < all.length / 2 && !all.every((w) => PROPER.test(w));
  /** "Assistant Secretary of the Navy Theodore Roosevelt": an office, and the name behind it. */
  function inOffice(term) {
    const [, office, given, last] = term.match(/^(\p{Lu}.*\p{L}) (\p{Lu}\p{Ll}+) (?:(?:\p{Lu}\.|de|del|dela|de la|van|von) )*(\p{Lu}[\p{Ll}-]+)$/u) || [];
    return Boolean(office) && office.split(' ').some((w) => PEOPLE.has(w.toLowerCase()) || TITLES.test(w)) && !Isk.isWord(last) && !PLACE.test(last) && (FIRST_NAMES.has(given.toLowerCase()) || SPANISH.test(given) || (!Isk.isWord(given) && !PLACE.test(given)));
  }
  function person(term, meaning, known = NOTHING) {
    const all = term.split(' '), first = meaning.toLowerCase().split(/\s(?:who|that|which|of|from|and|in|to|for|by|with|on|at|describing|using)\s|,/)[0].split(/\s+/).map((w) => w.replace(/[^\p{L}-]/gu, ''));
    if (/^Bill (?:Gates|Clinton|Joy)$/.test(term) || inOffice(term)) return true;
    if (all.length > 1 && A_PLACE.test(meaning)) return false; // "General Santos", "Plaza Miranda"
    if (THE_ONE.test(term) || (all.length === 1 && PEOPLE.has(term.toLowerCase()) && !/ who /.test(meaning))) return false;
    if (/^(?:people|personnel|staff|persons?|humans?|men|women|children|users?|customers?|clients?|consumers?|employees?|workers?|students?|teachers?|citizens?|members?|participants?)$/i.test(term) || /\d/.test(term) || all.some((w) => EVENTS.has(w.toLowerCase())) || !/^\p{Lu}/u.test(term) || /^(?:The|A|An|La|El|Ang)$/.test(all[0]) || !all.every((w) => /^\p{Lu}|^(?:da|di|du|de|del|dela|la|los|san|van|von|ter|y|ng|the|of|ibn|bin|al)$/u.test(w))) return false;
    if (all.length === 1 && ONE_NAME.has(all[0].toLowerCase()) && !HAS_NAME.test(meaning)) return true;
    if (all.length > 1 && all.length < 7 && (TITLES.test(all[0]) || FIRST_NAMES.has(all[0].toLowerCase()) || /^\p{Lu}[\p{Ll}-]+ (?:\p{Lu}\. )+\p{Lu}/u.test(term))) return true;
    const did = meaning.match(/\bwho (\p{Ll}+)/u);
    if (all.length === 1 && CHARACTER.has(all[0].toLowerCase())) return true;
    if (nameLike(all) && (RELATED.test(meaning) || (all.length > 1 && (SPANISH.test(all[0]) || SURNAMES.has(all[all.length - 1].toLowerCase()) || DID_AS_WELL.test(meaning))))) return true;
    if (isPlural(all[all.length - 1])) return false;
    // "A poet who loved Paulita Gomez", "the wealthy jeweler who planned a revolution", but "a Filipino who studied in Europe" is one of many.
    if (all.length === 1 && did && !Isk.isWord(term) && (fromPast(did[1]) || /^(?:was|were|had)$/.test(did[1])) && /^(?:an?|the) /i.test(meaning) && (/^the /i.test(meaning) || (meaning.slice(did.index + 4).split(/[.;,]/)[0].match(/\p{Lu}\p{Ll}+/gu) || []).some((w) => !PLACE.test(w)))) return true;
    if (all.length === 1 && first.some((w) => PEOPLE.has(w)) && did && fromPast(did[1]) && !/^(?:an? |any |one |the |some)?(?:person|member|man|woman|student|citizen|people|one)\b/i.test(meaning)) return true; // "chieftain who defeated Magellan"
    if (all.length === 1 && !COUNT.has(all[0].toLowerCase()) && /^(?:wrote|led|founded|painted|composed|invented|discovered|proposed|formulated|fought|defeated|sculpted|authored|helped found) (?:the|an?|\p{Lu})/u.test(meaning)) return true;
    if (first.some((w) => PEOPLE.has(w)) || /\bwho\b/.test(meaning.split(/[.,;]/)[0])) return !/^(?:a|an|any|one|someone|the) (?:person|member|man|woman|student|citizen)s?\b/i.test(meaning) && (all.length > 1 || known.isName(term) || /^(?:an?|the) (?:\p{Lu}|first|great)/u.test(meaning));
    const named = all.length > 1 && all.length < 6 && !GROUPS.test(term) && all.every((w) => /^\p{Lu}[\p{Ll}\u2019'.-]+(?:-\p{Lu}[\p{Ll}]+)*$|^\p{Lu}\.$|^(?:de|del|dela|la|los|van|von|y)$/u.test(w)), at = named ? meaning.indexOf(term) : -1;
    // "In 1867, Moritz Traube invented ...", "coined by the French physician Henri Dutrochet (1776\u20131847)"
    if (at > 0 && (PEOPLE.has(meaning.slice(0, at).trim().split(' ').pop().toLowerCase()) || /^,? \((?:born |c\. ?)?\d{4}/.test(meaning.slice(at + term.length)) || /^(?:wrote|founded|invented|discovered|coined|painted|composed|proposed|formulated|authored|translated|demonstrated|published|sculpted|married|died|was born)\b/i.test(meaning.slice(at + term.length).trim()))) return true;
    return (named && HAS_DONE.test(meaning))
      || (/^\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}.-]*)* (?:de|del|dela|de la|y|von|van|da) \p{Lu}[\p{L}-]+$/u.test(term) && /^\p{L}+ (?!by\b)/iu.test(meaning) && Boolean(fromPast(first[0]))); // "Félix Berenguer de Marquina: urged ..."
  }

  // "A feeling connected to a word": what ends with -ing and is a thing.
  // "Training data", "a warning sound", but "writing code", "setting targets": something that is done.
  const ING_THING = /^(?:training (?:data|sets?|materials?|programs?|sessions?|manuals?|courses?)|building (?:materials?|codes?|blocks?|permits?|plans?)|(?:reading|writing|drawing|painting|recording) (?:materials?|skills?|styles?|systems?|tools?|techniques?|equipment|devices?|surfaces?|studios?|sessions?|habits?|levels?|software|programs?|process|methods?|paper|boards?|exercises?|speeds?)|opening (?:hours|remarks|scenes?|statements?|sentences?)|warning (?:signs?|sounds?|signals?|messages?|lights?|labels?)|hearing (?:aids?|loss|tests?)|housing (?:projects?|loans?|units?)|meeting (?:rooms?|places?|points?|minutes))\b/i;
  const ING_NOUN = words('building meeting training painting drawing setting recording reading writing opening ending feeling warning finding hearing saying ceiling clothing housing marking offering ranking rating spelling blessing beginning understanding greeting');
  // Known by one name.
  const ONE_NAME = words('plato socrates aristotle confucius euclid archimedes galileo michelangelo raphael donatello homer hippocrates pythagoras buddha muhammad jesus moses cleopatra napoleon voltaire lapulapu humabon sikatuna lakandula rizal mabini aguinaldo quezon marcos aquino magellan');
  const ONE_OF = words('instance example version description representation combination mixture ball lack source sign symbol model map cluster clump band stream string row column table style copy sample pool measure sheet drop pile stack plan draft student segment block chain layer strand bundle type kind form part piece group series collection branch system member method state unit way set list variety class category family pair body field network sequence layer'.replace(' way ', ' '));
  const WITH_THE = /^(?:first|last|only|main|same|most|least|next|total|entire|whole(?! number)|middle|average|central|outer|inner|outermost|innermost|upper|lower|left|right|front|opposite|\w+est|basic unit)\b/i;
  const NTH = /^(?:second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)) (?!centur)/i;
  // "Code that runs when a button is clicked", "disk space used when memory is full": never "a code", "a space".
  const NO_ARTICLE = /^(?:(?:source|machine|object|program|malicious|harmful|extra|reusable|legacy|old|unused|dead|clean|executable|compiled|java|python|html|css|sql|javascript|assembly|byte|client-side|server-side|open-source|existing|custom) )+code\b(?! (?:of|for (?:letters|numbers|characters)))|^code (?:(?:that|which) (?:\p{L}+ly )?(?:runs?|executes?|handles?|repeats?|does|takes?|infects?|damages?|harms?|steals?|hides?|spreads?|attacks?|connects?|calls?|checks?|makes?|lets?|allows?|controls?|can|is (?:run|executed|written|called|used|not)|(?:the |an? )?(?:programmers?|developers?|computers?|users?|browsers?|compilers?|servers?|attackers?|you)\b)|around|inside|written|executed|running|run|in (?:the|an?)\b)|^(?:\p{L}+ )?(?:disk|swap|storage|memory|hard drive|white|negative) space\b/iu;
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
    if (/^such an? /i.test(text)) return text;
    if (/^brains of |^(?:philippine )?national (?:anthem|flower|bird|tree|animal|fruit|sport|language|costume|dance|leaf|fish|gem|flag)\b|^reasons? why\b/i.test(text)) return `the ${text}`;
    if (/^(?:any|some|every|no)(?:one|thing|body)\b/i.test(text)) return text;
    if ((NTH.test(text) && !isPlural(head)) || /^only /i.test(text)) return `the ${text}`;
    if (/^\d+(?:st|nd|rd|th)[ -]century \p{L}/iu.test(text) && !isPlural(head)) return `${an(text)} ${text}`;
    if (/^(?:total |average |max(?:imum)? |min(?:imum)? |mean |longest |shortest )?time (?:from|between|needed|required|taken|spent|allowed|given|left|it|during|that|until|since|before|after|the|an?|each|in which|at which)\b|^(?:total|average|max(?:imum)?|min(?:imum)?|mean|longest|shortest) time to\b/i.test(text)) return `the ${text}`;
    if (NO_ARTICLE.test(text) || /^(?:normal|good|poor|high|low|better|best|overall|average|usual|expected) performance\b/i.test(text)) return text;
    if (/^(?:first|last|only|main|same|next|total|entire|whole|average|central) /i.test(text) && end > 1 && !isPlural(all[end - 1] || '') && !/^(?:first aid|average (?:people|students|users))\b/i.test(text)) return `the ${text}`;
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

  const SHORTENED = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr|Mt|Ft|Dept|Inc|Ltd|Co|Corp|Capt|Col|Lt|Sgt|Maj|Brgy|Sta|Sto|Pres|Hon|Rev|Fr|Bros|Univ|Figs|viz|esp|spp?|Jan|Feb|Aug|Sept|Oct|Nov|Dec|vs|etc|e\.g|i\.e|Fig|No|Vol|al|Gen|Gov|Sen|Rep|Atty|Engr|approx|ca|cf|Ph\.D|U\.S|a\.m|p\.m)|\b\p{Lu})\.$/u;
  /** The first sentence of a text and what comes after it. */
  function firstSentence(text) {
    for (const m of text.matchAll(/[.!?]["\u201d\u2019')\]]*\s+(?=["\u201c\u2018'(]?[\p{Lu}\d])/gu)) { const first = text.slice(0, m.index + m[0].trimEnd().length); if (/(?:^|[\s(])[bcdr]\.$/.test(first) && /^\s*\d{3,4}\b/.test(text.slice(first.length))) continue; if (!SHORTENED.test(first) || (/\b(?:U\.S|etc|a\.m|p\.m|Jr|Sr)\.$/.test(first) && /^\s*(?:It|This|These|The|He|She|They|In|An?|However)\s/.test(text.slice(first.length)))) return [first, text.slice(first.length).trim()]; }
    return [text, ''];
  }

  // "It is a device that filters traffic", "This ensures that ...", "They connect networks", said of a term: the pronoun is that term.
  const A_KIND = 'phase|stage|step|process|method|model|principle|concept|technique|tool|device|attack|theory|approach|strategy|function|command|layer|level|law|rule|system|program|software|protocol|algorithm|policy|activity|event|person|disease|component|element|property|feature|practice|test|document|role|period|era|type|kind';
  const THIS_KIND = new RegExp(`^th(?:is|at) (?:(?:type|kind|form|sort) of \\p{L}[\\p{L}-]*|\\p{L}+ (?:${A_KIND})|${A_KIND}) (?=\\p{Ll})`, 'iu'), IN_THIS = new RegExp(`^(?:in|during|at|with|under) (?:this|that) (?:\\p{L}+ )?(?:${A_KIND}), (?=\\S+ \\S)`, 'iu');
  const IT = /^(?:it|this|that|these|those|they|he|she) ((?:(?:also|usually|basically|simply|essentially|just|often|generally|mainly|commonly|typically|mostly|normally) )?)(\p{Ll}+) (\S[\s\S]*)$/iu;
  // "It is important to ...", "It is believed that ...", "This is because ...", "It takes two days to ...": no thing is meant by it.
  const NOTHING_MEANT = /^(?:is|was) (?:(?:very|also|not|more|most|always|often|usually|generally|widely) )?(?:(?:important|necessary|essential|possible|impossible|advisable|recommended|crucial|vital|best|better|true|clear|likely|unlikely|believed|said|thought|estimated|argued|assumed|expected|hoped|time|worth|up)\b[^,.;]* (?:that|to)\b|(?:easy|hard|easier|harder|difficult) (?:for .* )?to (?:\S+ ){3}|because\b|why\b|how\b|so\b|in \d{4}\b|on \p{Lu}\p{Ll}+ \d)|^(?:takes|took) .* to |^(?:seems|appears|follows|turns out|turned out) that\b|^(?:can|could|may|must|should|has|had) (?:also )?(?:be|been) (?:seen|shown|said|argued|noted|proven|proved|found) that\b/iu;
  /** "Firewall: It is a device that ..." says the same as "Firewall: a device that ...". Not where the name only stands over it ("Importance: it keeps data safe"). */
  function aboutItself(meaning, term) {
    const ito = meaning.match(/^(?:ito|siya|sila) ay (?=\S+ \S)|^ito['\u2019]y (?=\S+ \S)/i);
    if (ito) return capital(meaning.slice(ito[0].length));
    if (!/^(?:it|this|that|these|those|they|he|she) /i.test(meaning) || Isk.listItems(meaning)) return meaning;
    const text = meaning.replace(THIS_KIND, 'It '), words0 = term.split(' ').length; // "Analysis: This stage ..." is about the analysis itself
    if ((HEADING.test(headOf(term)) && text === meaning) || Isk.labelOf(term) || isDate(term) || /[?:]$/.test(term) || words0 > 6 || (words0 > 2 && (hasVerb(term.replace(/\s*\([^()]*\)/g, '')) || /\p{L}ly \p{Ll}+s\b/u.test(term))) || Isk.isStatement(term)) return meaning;
    const [, how, verb, on] = text.match(IT) || [], w = (verb || '').toLowerCase();
    if (!verb || NOTHING_MEANT.test(`${w} ${on}`)) return meaning;
    // "This means keep it small" is "It means keeping it small".
    const [first = '', second = ''] = on.toLowerCase().split(' ');
    if (w === 'means') return first === 'of' ? meaning : capital((VERBS.has(first) && (THING.has(second) || !NOUNISH.has(first)) && doingIt(`to ${on}`)) || on.replace(/^that /i, ''));
    if (/^(?:is|are)$/.test(w) && !how && /^(?:an?|the|one of|any|some|another|where|when|what|two|three|four|\p{L}+s (?:that|which|who|used|of)) /iu.test(on)) return capital(on);
    return AUX.has(w) || baseOf(w) || (/^(?:these|those|they) /i.test(text) && VERBS.has(w)) || ONLY_PAST.has(w) || (/ed$/.test(w) && fromPast(w)) ? capital(`${how}${w} ${on}`) : meaning;
  }

  const LABELLED = /^([^.:;]{2,34}): (.+?)\. ([^.:;]{2,34}): (.+)$/;
  /** "Plant Cell: Present. Animal Cell: Absent" -> [["Plant Cell", "Present"], ["Animal Cell", "Absent"]], from a table. */
  Isk.columnsIn = function (meaning) { const row = labelsIn(meaning); return tellsAt(row) < 0 ? row : null; };
  // One column says what the thing is, so this is no comparison.
  const TELLS = /^(?:(?:short |brief |main )?(?:definitions?|meanings?|descriptions?|explanations?)|kahulugan|paliwanag|deskripsyon|what (?:it|this) (?:is|means))$/i;
  const tellsAt = (row) => (row && row.length < 5 ? row.findIndex(([label]) => TELLS.test(label)) : -1);
  /** "Year: 2012. Description: Protects personal data", from a table, is read as "Protects personal data. Year: 2012". */
  Isk.saidOf = function (meaning0, term = '') {
    const meaning = term ? aboutItself(meaning0, term) : meaning0, row = labelsIn(meaning), at = tellsAt(row), end = (s) => (/[.!?]["\u201d\u2019')\]]*$/.test(s) ? s : `${s}.`);
    return at < 0 ? meaning : [end(row[at][1]), ...row.filter((_, i) => i !== at).map(([label, value]) => end(`${label}: ${value}`))].join(' ').replace(/([^.])\.$/, '$1');
  };
  function labelsIn(meaning) {
    if (!LABELLED.test(meaning)) return null;
    const parts = meaning.split(/\.\s+(?=[^.:;]{2,34}: )/).map((p) => p.match(/^([^:]{2,34}): ([\s\S]+)$/)), out = parts.filter(Boolean).map((m) => [m[1].trim(), m[2].replace(/\.$/, '').trim()]);
    return out.length > 1 && out.length === parts.length && new Set(out.map(([l]) => l.toLowerCase())).size === out.length ? out : null;
  };

  /** Has a text a verb of its own behind "that ..."? Behind the verb of that part a second one has to come: "may become", "often belong to". */
  function goesOnAfter(low, all, at) {
    const own = (i) => AUX.has(low[i]) || ONLY_PAST.has(low[i]) || Boolean(baseOf(low[i]) || fromPast(low[i])) || (VERBS.has(low[i]) && !NOUNISH.has(low[i]) && isPlural(all[i - 1])), first = low.findIndex((w, i) => i > at && i < at + (low[at] === 'whose' ? 4 : 2) && own(i));
    if (first < 0 || /^(?:how|what|which|who|whom|whose|where|when|why|whether|if|that)$/.test(low[first + 1] || '')) return false; // "a contract that says how good a service must be"
    for (let i = first + 2; i < low.length - 1; i++) {
      if (/^(?:and|or|but|that|which|who|whose|whom|where|when|because|if|while|whether|how|why|what|as|so|than|to|unless|until|although|since)$/.test(low[i]) || /[,;:]$/.test(all[i - 1])) return false;
      if (AUX.has(low[i - 1]) || PREP.has(low[i - 1]) || DET.has(low[i - 1])) continue;
      if (/^(?:may|might|can|could|will|would|must|should|cannot)$/.test(low[i])) return true;
      if (/[^i]ly$/.test(low[i]) && VERBS.has(low[i + 1]) && !NOUNISH.has(low[i + 1]) && low[i + 2]) return true; // "servers that were the same slowly become different"
      if (/^(?:often|usually|always|never|sometimes|generally|typically)$/.test(low[i]) && VERBS.has(low[i + 1]) && (!NOUNISH.has(low[i + 1]) || THING.has(low[i + 2]))) return true;
    }
    return false;
  }

  /** Does the main part of this text have a verb of its own, so that it is a sentence already? */
  /** The words in small letters. The "A" of "systems A and B" is a name: no article stands before "and" or at the end. "IS" are information systems. */
  const lowOf = (all) => all.map((w, i) => (w === 'IS' && !/^(?:it|this|that|what|who|there|he|she)$/i.test(all[i - 1] || '') && !/^(?:a|an|the|not)$/i.test(all[i + 1] || '') && all.some((x) => /^\p{Ll}{3,}/u.test(x)) ? 'is1' : i && /^A\W*$/.test(w) && (w !== 'A' || !all[i + 1] || /^(?:and|or|to|can|is|has|are|may|will|must|in|on|with|for)$/.test(all[i + 1])) ? 'a1' : w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, '')));
  const ACTS = words('work run move act live play meet talk compete stay sit stand wait start end stop travel flow join split pass fall rise share use need help give take keep make get see know learn choose decide agree speak think depend change turn come go return exist');
  function isWhole(text) {
    const all = text.split(/\s+/), low = lowOf(all);
    const bare = text.replace(/\s+\([^()]*\)/g, ''); // what stands in brackets is no part of the sentence
    if (bare !== text && bare.includes(' ')) return isWhole(bare);
    if (SOMETHING.test(text) || NO_SUBJECT.test(text)) return false;
    if (/^(?:helps|lets|makes)$/.test(low[0]) && VERBS.has(low[1])) return false; // "helps make actions clear"
    // "It needs water", "they carry oxygen", "plants need water".
    if (low.length > 2 && ((/^(?:it|he|she)$/.test(low[0]) && baseOf(low[1])) || (/^(?:they|we|you)$/.test(low[0]) && VERBS.has(low[1])))) return true;
    if (low.length > 2 && isPlural(all[0]) && /^(?:need|want|eat|drink|give|require|contain|absorb|store|carry)$/.test(low[1]) && MASS.has(low[2])) return true;
    // "Patients need rest and a lot of water", but not "customers' need for speed" or "business needs analysis".
    if (low.length > 2 && isPlural(all[0]) && low[1] === 'need' && !/^(?:analys[ie]s|assessments?|statements?|for|of|and|or|is|are|was|were|that|which|has|have)$/.test(low[2])) return true;
    // What stands between commas hides the verb: "the layout of the disk, as well as its tables, is needed to ...".
    const plainer = text.replace(/,? (?:such as|as well as|along with|together with|other than|including) [^;:]*?(?:,|etc\.?) (?=(?:is|are|was|were|has|have|had|can|could|may|might|must|will|would|should|also|needs?|requires?|helps?|allows?)\s)/u, ' ');
    if (plainer !== text && !/^(?:to|for|by|with|in|on|at) /i.test(text) && isWhole(plainer)) return true;
    // "Each file's permissions, owner and group need to be backed up".
    if (/^(?!to )(?:(?!\b(?:that|which|who|when|where|if|as)\b).)+? (?:needs?|has|have) to be \p{L}/iu.test(text)) return true;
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
    // "Two programmers work at one computer", "the old and the new system run at the same time", but not "a set of programs run on a server".
    const acts = low.findIndex((w, i) => i > 1 && i < 9 && ACTS.has(w) && (isPlural(all[i - 1]) || low.slice(0, i - 1).includes('and')) && low[i + 1] !== 'of' && (PREP.has(low[i + 1]) || THING.has(low[i + 1]) || /ly$|^(?:together|alone|apart|again|online|well|hard|back)$/.test(low[i + 1] || '')));
    if (acts > 0 && !low.slice(0, acts).some((w, i) => /^(?:to|that|which|who|whose|whom|where|when|how|what|why|if|of|for|by|with|in|on|at|from)$/.test(w) || (i && AUX.has(w))) && !/^(?:an?)$/.test(low[0]) && !/[;:]/.test(all.slice(0, acts).join(' '))) return true;
    // "Systems work when people need them", "someone looks over your shoulder", "parts of the body continue to move", "the number of frames decides how fast ...".
    if (isPlural(all[0]) && ACTS.has(low[1]) && /^(?:when|if|because|while|until|before|after|as|even)$/.test(low[2] || '')) return true;
    if (/^(?:someone|somebody|everyone|everybody|nobody)$/.test(low[0]) && (baseOf(low[1] || '') || (/ly$/.test(low[1] || '') && baseOf(low[2] || ''))) && low.length > 2) return true;
    // "Harmful script runs in the browser of other users".
    const runs = low.findIndex((w, i) => i && i < 4 && /^(?:runs|goes|comes|gets|enters|waits|stays|travels|moves|falls|rises|appears|arrives|sits|stands)$/.test(w) && canCount(low[i - 1]) && !isPlural(all[i - 1]) && PREP.has(low[i + 1]) && !/^(?:of|per)$/.test(low[i + 1]));
    if (runs > 0 && !low.slice(0, runs).some((w) => PREP.has(w) || VERBS.has(w) && !NOUNISH.has(w) || baseOf(w) || /^(?:and|or|to|test|dry|trial)$/.test(w))) return true;
    // "Every service acts by itself", "a virus spreads to every computer": behind "a" and "every" stands one thing, so a word with -s is a verb.
    if (/^(?:every|each|an?|one)$/.test(low[0])) for (let i = 2; i < Math.min(6, low.length); i++) {
      if (PREP.has(low[i - 1]) || AUX.has(low[i]) || /^(?:that|which|who|whose|where|when|and|or|to)$|[^e]ed$|ing$/.test(low[i - 1]) || /[,;:]$/.test(all[i - 1])) break;
      if (/[^s]s$/.test(low[i]) && baseOf(low[i]) && !/^(?:means|series|species|always|sometimes|its|this|sales|goods|sports|systems|results|needs|savings)$/.test(low[i]) && (i === low.length - 1 || (PREP.has(low[i + 1]) && low[i + 1] !== 'of') || THING.has(low[i + 1]) || DET.has(low[i + 1]) || /ly$|^(?:to|how|what|together|alone|apart|again|online|everything|everyone|nothing|more|less|fewer|only)$/.test(low[i + 1]))) return true;
    }
    if (/^(?:(?:the|its|their|these|all|some|many|most) )?(?:\p{L}+ )?\p{L}+ (?:costs?|takes?|saves?|wastes?|needs?|loses?|uses?) (?:money|time|space|power|energy|effort|electricity|a lot|(?:too )?much|more|less)\b/iu.test(text) && !baseOf(low[0]) && !VERBS.has(low[0]) && !/^(?:of|for|in|to|that|which|who|and|or)$/.test(low[1])) return true;
    const many = isPlural(all[0]), of = /^(?:the|an?)$/.test(low[0]) && low[2] === 'of' ? 2 : many && /^(?:of|in|on|from|with)$/.test(low[1]) ? 1 : 0;
    for (let i = of + 2; of && i < of + 5 && i < low.length - 1; i++) {
      if (AUX.has(low[i]) || /^(?:that|which|who|whose|where|when|and|or|to)$|[^e]ed$|ing$/.test(low[i]) || /[,;:]$/.test(all[i - 1])) break;
      if (DET.has(low[i - 1]) || PREP.has(low[i - 1])) continue;
      const on = THING.has(low[i + 1]) || (PREP.has(low[i + 1]) && low[i + 1] !== 'of') || /^(?:to|how|what|whether|together)$|ly$/.test(low[i + 1]);
      if (on && (many ? VERBS.has(low[i]) && (!NOUNISH.has(low[i]) || ACTS.has(low[i])) : baseOf(low[i]) && !NOUNISH.has(baseOf(low[i])) && !/^(?:leaves|lives|means|needs|wants)$/.test(low[i]))) return true;
    }
    // "Clients request services from a central server".
    if (isPlural(all[0]) && !/^(?:sports|goods|sales|savings|customs|arms|systems|operations|communications|records|requirements|results)$/.test(low[0]) && /^(?:request|send|share|use|need|exchange|store|offer|order|buy|trade|ask|answer|check|follow|help|join|lead|move|pass|show|test|watch|control|support)$/.test(low[1]) && (isPlural(all[2] || '') || MASS.has(low[2])) && low.length > 3 && !/^(?:of|and|or)$/.test(low[3])) return true;
    // "Private individuals own businesses", "government controls major industries", "liquid turns into gas".
    const deed = low.findIndex((w, i) => i && i < 4 && VERBS.has(w) && NOUNISH.has(w) && isPlural(all[i - 1]) && low.length - i === 2 && isPlural(all[i + 1]) && !DET.has(low[i - 1]));
    if (deed > 0 && !low.slice(0, deed).some((w) => PREP.has(w))) return true;
    for (let i = 0; i < low.length; i++) {
      const w = low[i], next = low[i + 1] || '';
      if (i && i < 5 && baseOf(w) && !isPlural(all[i - 1]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !/[,;:]$/.test(all[i - 1])) {
        if (LINKED.test(low.slice(i).join(' ')) || next === 'but') return true;
        if (/^(?:attempts|tries|needs|wants|begins|starts|continues|tends|seeks|fails|aims|chooses|decides|learns|refuses|agrees|expects|hopes|plans|intends)$/.test(w) && next === 'to' && VERBS.has(low[i + 2]) && sure(low[i - 1])) return true;
        if (NOUNISH.has(baseOf(w)) && sure(low[i - 1]) && low.length - i > 2 && !PREP.has(next) && !PARTICIPLE[next] && !/^(?:that|which|who|and|or|used|made|is|are|to)$|[^e]ed$|ing$/.test(next)) return true;
      }
      if (i > 1 && w === 'also' && (baseOf(next) || (VERBS.has(next) && isPlural(all[i - 1])) || (next === 'back' && low[i + 2] === 'up')) && !/^(?:and|or|but|that|which|who|is|are)$/.test(low[i - 1])) return true;
      if (i > 1 && w === 'needs' && next && !isPlural(all[i - 1]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !PREP.has(next) && !/^(?:and|or|are|is|that|which|who|of)$/.test(next)) return true;
      if (i > 1 && baseOf(w) && !isPlural(all[i - 1]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && /^(?:over|about|around|nearly|almost|roughly)$/.test(next) && /^\d/.test(low[i + 2] || '')) return true; // "estimates over 2,000 deaths"
      if (i && next === 'that' && /^(?:agreed|argued|believed|claimed|concluded|decided|demanded|explained|feared|hoped|insisted|noted|observed|promised|realized|reported|said|showed|stated|suggested|thought|warned|wrote)$/.test(w) && !AUX.has(low[i - 1])) return true;
      if (i && /^(?:that|which|who|whose)$/.test(w) && goesOnAfter(low, all, i)) return true;
      if (i && (/^(?:that|which|who|whose|whom|where|when|because|if|while|whether|how|why|what|as|but)$/.test(w) || (w === 'so' && /^(?:that|it|they|he|she|we|you|one)$/.test(next)))) return false;
      if (i && AUX.has(w)) return true;
      // "A function calls itself", "the population doubles again and again".
      if (i && /^(?:itself|himself|herself|themselves|again|together|apart|twice)$/.test(next) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && (baseOf(w) ? !isPlural(all[i - 1]) : VERBS.has(w) && isPlural(all[i - 1])) && !/^(?:and|or|to)$/.test(low[i - 1])) return true;
      if (i && ONLY_PAST.has(w)) return true;
      if (/^(?:and|or)$/.test(low[i - 1]) && baseOf(w) && baseOf(low[0])) continue; // "controls access and restricts the traffic": who does?
      if (i > 0 && (fromPast(w) || (baseOf(w) && (!NOUNISH.has(baseOf(w)) || /^(?:the|an?|no|its|their|his|her|your|all|every|each|any|both|this|these|those|one|another|two|three|several|many|some)$/.test(next))) || (VERBS.has(w) && !NOUNISH.has(w) && isPlural(all[i - 1]))) && (THING.has(next) || LINKED.test(`${w} ${next}`)) && !PREP.has(low[i - 1])) return true;
      // "Rules permit or restrict traffic".
      if (i && i < 5 && /^(?:and|or)$/.test(next) && VERBS.has(w) && VERBS.has(low[i + 2]) && isPlural(all[i - 1]) && !(NOUNISH.has(w) && NOUNISH.has(low[i + 2])) && low[i + 3] && !PREP.has(low[i + 3]) && ((i === 1 && !NOUNISH.has(low[3])) || (!VERBS.has(low[0]) && !baseOf(low[0]))) && !/^(?:and|or|to|not)$/.test(low[i - 1])) return true;
      // "The computer works out the motion", "engineers carry out the plan".
      if (i && i < 6 && DET.has(low[i + 2]) && /^(?:out|up|off|down|back|away|aside)$/.test(next) && (baseOf(w) ? !isPlural(all[i - 1]) : VERBS.has(w) && isPlural(all[i - 1])) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !/[,;:]$/.test(all[i - 1]) && !/^(?:and|or|to|not)$/.test(low[i - 1]) && !(i === 1 && /ly$|^(?:also|then|always|often|never|only)$/.test(low[0])) && !baseOf(low[0]) && !VERBS.has(low[0])) return true;
      if (i > 0 && i < 6 && w === 'use' && isPlural(all[i - 1]) && next && !PREP.has(next) && !/^(?:of|and|or|is|are|case|cases)$/.test(next)) return true; // "solid-state drives use integrated circuits"
      if (i > 1 && /[^e]ed$/.test(w) && fromPast(w) && /^(?:once|twice|again|later|rapidly|gradually|quickly|slowly|independently|immediately|together|apart|away)$/.test(next.replace(/,$/, '')) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !/^(?:and|or|that|which|who)$/.test(low[i - 1])) return true;
      // "Germany and Italy form a military alliance".
      if (i > 1 && VERBS.has(w) && (/^(?:the|an?|its|their)$/.test(next) || (THING.has(next) && isPlural(all[i - 1]))) && !PREP.has(low[i - 1]) && !DET.has(low[i - 1]) && !/^(?:and|or|not|to)$/.test(low[i - 1]) && !/[,;:]$/.test(all[i - 1])) return true;
      if (i > 0 && baseOf(w) && !NOUNISH.has(baseOf(w)) && !/^(?:leaves|lives|means|does|wants|needs|demands)$/.test(w) && next && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !isPlural(all[i - 1])) return true;
      if (i > 0 && i < 9 && VERBS.has(w) && !NOUNISH.has(w) && isPlural(all[i - 1]) && next && !PREP.has(low[0]) && !/[,;:]$/.test(all[i - 1]) && !(PAST[w] === w && /^(?:together|by|in|into|on)$/.test(next))) return true; // "cells come only from"
      // "Old messages stay safe even if ...", "the file remains available".
      if (i && i < 8 && (/^(?:stay|remain|become|seem|feel)$/.test(w) ? isPlural(all[i - 1]) : /^(?:stays|remains|becomes|seems|feels)$/.test(w) && !isPlural(all[i - 1])) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !/[,;:]$/.test(all[i - 1]) && (saysHow(next) || /^(?:safe|the|available|different|visible|active|open|secret|useful|useless|too|very|more|less)$/.test(next))) return true;
      // "The team talks through a pretend attack", but "the peace talks between two countries".
      if (i > 1 && i < 4 && /^(?:talks|waits|sits|stands|works|acts|lives|meets|listens|looks|speaks|clicks|logs|types|walks|runs|jumps|plays|draws)$/.test(w) && DET.has(low[0]) && (PEOPLE.has(low[i - 1]) || /^(?:team|group|class|user|attacker|victim|employee|worker|admin|administrator|client|customer|patient|player|animator|character|animal|programmer|developer|hacker|intruder)$/.test(low[i - 1])) && (PREP.has(next) || next === 'to') && next !== 'of') return true;
      // "An object at rest stays at rest unless ...".
      if (i > 1 && /^(?:stays|remains|moves|travels|occurs|happens|flows|rises|falls|turns|changes|returns|increases|decreases|depends|exists|continues)$/.test(w) && DET.has(low[0]) && !DET.has(low[i - 1]) && !PREP.has(low[i - 1]) && !isPlural(all[i - 1]) && !(fromIng(low[i - 1]) && !ING_NOUN.has(low[i - 1])) && (!next || PREP.has(next) || /ly$|^(?:the|its|their|as|if|unless)$/.test(next))) return true;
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
      if (VERBS.has(x) && (!NOUNISH.has(x) || (THING.has(after) && !/^(?:like|set)$/.test(x))) && isPlural(all[i - 1]) && after) return true; // "zombie systems start many attacks"
      return /(?:[^e]ed|ing)$/.test(x) && Boolean(fromPast(x) || fromIng(x)) && /^(?:in|into|by|to|for|with|from|as|on)$/.test(after) && low.length > 4;
    });
  };

  /** Is this a whole sentence that can stand in a paragraph? */
  // "Are small and do one thing", "can be reused": nobody is named who does it. "May is a month" and "Will has a key" are sentences.
  const NO_SUBJECT = /^(?:is|are|was|were|has|had|can|could|may|might|must|will|would|should|does|cannot|can't|doesn't|won't|isn't|aren't) (?!(?:is|was|has|had)\b)/i;
  Isk.isSentence = (text) => { const t = text.trim(), n = t.split(/\s+/).length; return n > 3 && !/[:?]$/.test(t) && !NO_SUBJECT.test(t) && !/^(?:\p{Ll}|["\u201c]?\p{Ll})/u.test(t) && (Isk.isTagalog(t) ? isWholeTagalog(t) || (n > 5 && /[.!]$/.test(t)) : (n > 4 && /[.!]["\u201d\u2019')\]]*$/.test(t) && (hasVerb(t) || n > 9)) || isWhole(t) || (n > 7 && hasVerb(t))); };

  /** Is there a verb of the main part anywhere? Asked for a text that names its own term. */
  function hasVerb(text) {
    const all = text.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/), low = lowOf(all);
    return low.some((w, i) => {
      if (!i || /^(?:that|which|who|whom|whose|to)$/.test(low[i - 1])) return false;
      const next = low[i + 1] || '', does = baseOf(w), after = THING.has(next) || (!NOUNISH.has(does || fromPast(w)) && (PREP.has(next) || /^\p{Lu}/u.test(all[i + 1] || '')));
      return AUX.has(w) || ONLY_PAST.has(w) || (Boolean(fromPast(w) || does) && after && !AUX.has(low[i - 1]));
    });
  }

  /**
   * Is this said in full, so that it can be judged? Not "Context of a process represented in the PCB" or "Sends m to
   * Alice", no order to the reader, and nothing that the author tells about themselves.
   */
  Isk.isClaim = function (text) {
    if (Isk.isTagalog(text)) return true;
    const bare = text.replace(/\s*\([^()]*\)/g, '').replace(/[.!\s]+["\u201d]?$/, ''), cut = (s) => s.split(/\s+/).map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, '')), [w = '', next = ''] = cut(bare), [left, right] = bare.split(/:\s/);
    if (/\bI (?:\p{Ll}|[\u2019'])|\bmy(?:self)?\b/u.test(bare) || /^\S{1,3} [\u2013\u2014-] |^[^;]{1,30};|^(?:from left|left to right|clockwise|top|bottom|above|below)\b/i.test(bare)) return false;
    if (/^(?:note|notice|suppose|assume|imagine|consider|remember|recall|let|be|see|please|read|try|think|look)$/.test(w) && !AUX.has(next)) return false;
    if (VERBS.has(w) && (THING.has(next) || !(NOUNISH.has(w) || ADJECTIVE.has(w) || AUX.has(next)))) return false; // "Choose d such that ..."
    if (baseOf(w) && (!NOUNISH.has(baseOf(w)) || THING.has(next) || /^(?:for|to|as|well)$/.test(next)) && !/^(?:leaves|lives|means|goods)$/.test(w)) return false; // "Sends m to Alice", "Works for shapes that ..."
    // "New IP, Header, ESP header, Original": what stood in the boxes of a drawing.
    if ((bare.match(/, ["\u201c]?\p{Lu}/gu) || []).length > 2 && !/ (?:and|or) /.test(bare)) return false;
    const mainVerb = (s) => {
      const all = s.split(/\s+/), low = cut(s), end = low.findIndex((x, i) => i && /^(?:that|which|who|whom|whose|where|when|because|if|while|whether|how|why|what|until|unless|although)$/.test(x) && !(x === 'that' && /^(?:year|month|week|day|night|time|same|period|age)$/.test(low[i + 1])));
      // "The proteins that gather light are embedded in ...": the second verb is the one of the sentence.
      if (end > 0 && /^(?:that|which|who|whose|what)$/.test(low[end]) && low.filter((x, i) => i > end && !/^(?:to|and|or)$/.test(low[i - 1]) && !AUX.has(low[i - 1]) && low[i - 1] !== 'not' && (AUX.has(x) || ONLY_PAST.has(x) || (!NOUNISH.has(baseOf(x) || x) && !PREP.has(low[i - 1]) && !DET.has(low[i - 1]) && (baseOf(x) || VERBS.has(x))))).length > 1 && low.some((x, i) => i > end + 2 && /^(?:is|are|was|were|has|have|can|must|will|may)$/.test(x))) return true;
      return low.some((x, i) => {
        if (!i || (end > 0 && i >= end) || low[i - 1] === 'to') return false;
        const does = baseOf(x), was = fromPast(x), after = low[i + 1] || '', free = !DET.has(low[i - 1]) && !PREP.has(low[i - 1]);
        return AUX.has(x) || ONLY_PAST.has(x) || (free && ((Boolean(does) && (!NOUNISH.has(does) || THING.has(after) || /^(?:what|how|that|whether|why)$/.test(after))) || (Boolean(was) && (THING.has(after) || BY_ITSELF.has(was) || (/^(?:operate|refer|correspond|contribute|depart|belong|expand|retreat|surrender)$/.test(was) && after !== 'by') || (/^\p{Lu}/u.test(all[i - 1]) && /^\p{Lu}/u.test(all[i + 1] || '')))) || (VERBS.has(x) && !NOUNISH.has(x) && isPlural(all[i - 1]))));
      });
    };
    if (right !== undefined && !mainVerb(left)) return false;
    // "During the handshake, Bob establishes a connection": what comes before the comma only leads to it.
    const [, rest = ''] = PREP.has(w) || /^(?:if|once|although|though|since|because|unlike|regardless|depending|according|similarly|likewise|then|thus|hence|also|prior)$/.test(w) ? bare.match(/^[^,]*, (.+)$/) || [] : [];
    return isWhole(bare) || mainVerb(rest || bare) || (Boolean(rest) && isWhole(rest));
  };

  /** "... into faster storage, main memory can be viewed as a cache": two sentences with only a comma between them. */
  function untangle(text) {
    const m = !/^(?:when|if|after|before|because|although|while|since|as|in|on|during|once|unlike|other than|aside|apart|besides|rather|instead|along|except|despite|without|with|by|at|from|for|through|due|based|depending)\s/i.test(text) && text.match(/^(.{20,}?|an? .{10,}?), ((?:the |an? )?[\p{L}-]+(?: [\p{L}-]+){0,2} (?:is|are|was|were|can|has|have|will|must|does|do) .+)$/u);
    if (m && !/^(?:which|that|who|whom|whose|and|or|but|nor|where|when|while|because|since|if|as|so|although|though|thus|usually|also|then|it)\b/i.test(m[2]) && !/\b(?:if|when|although|though|while|because|unless|once|until|as)\b[^,;]*$/i.test(m[1]) && m[1].split('(').length === m[1].split(')').length) return [m[1], `${capital(m[2])}.`];
    const dash = text.match(/^(.{12,}?) [-\u2013\u2014] (\p{Ll}+) (.+)$/u);
    return dash && baseOf(dash[2]) && !NOUNISH.has(baseOf(dash[2])) ? [dash[1], `It ${dash[2]} ${dash[3]}.`] : [text, ''];
  }

  /** Is an item of a list the name of a thing, or a deed, and not a remark such as "secondary storage is limited"? */
  const REMARK = /^(?:many|several|various|some|used|based|designed|intended|needed|required|located|found|known|called|built|run|\p{L}+ly (?:used|based|designed|made|known|called|built|found))\s|^\(|\bet al\b/iu;
  const doesIt = (s) => { const [w, next = ''] = s.toLowerCase().split(' '), base = baseOf(w); return Boolean(base) && (THING.has(next) || (Boolean(next) && !NOUNISH.has(base) && !/^(?:leaves|lives|means|needs|wants|updates)$/.test(w) && !PREP.has(next) && !/^(?:and|or|of|to)$/.test(next))); };
  const isItem = (s) => !isWhole(s) && !REMARK.test(s) && !AUX.has(s.split(' ')[0].toLowerCase()) && !/^(?:not|no|never|if|else|while|when|then|again|also|initially|because|but|this|these|it|they|opposed to|compared (?:to|with)|due to|according to|depending on)\b|^(?:quite|very|rather|pretty|too) [\p{L}-]+(?:,| and | but | or |$)|[<>]/iu.test(s) && !doesIt(s) && !/[?!\u2026=]|: /.test(s) && s.split(' ').length < 13 && !/^(?:advantages|disadvantages|applications?|problems?|issues|examples?|others?|uses|notes?|introduction|overview|summary|definition|history|etc)$/i.test(s);
  const isDeed = (s) => { const [w, next = ''] = s.toLowerCase().split(' '); return VERBS.has(w) && (!(NOUNISH.has(w) || ADJECTIVE.has(w)) || THING.has(next)) && !/^follow[ -]through\b/i.test(s); };
  const DEEDS = /^(?:steps?|stages?|phases?|goals?|aims?|objectives?|functions?|tasks?|duties|roles?|responsibilit(?:y|ies)|ways?|methods?|rules?|principles?|uses?|purposes?|activit(?:y|ies)|procedures?|process(?:es)?|strateg(?:y|ies)|techniques?|skills?|habits|laws?|services|operations?|sequence|cycle)$/i;
  /** Do these add up to "The three ... are A, B and C"? All names of things, or all something to do. */
  // "Types of attacks: active, passive" names two types, but under "Lower levels" the word "layered" only says how they are.
  const SORTS = /^(?:types?|kinds?|states?|status(?:es)?|forms?|modes?|class(?:es)?|categor(?:y|ies)|varieties|colou?rs?|sizes?|shapes?|moods?|tenses?|voices?|degrees?|textures?|tastes?|qualities|characteristics?|properties|attributes?|traits?|conditions?|settings?|uri)$/i;
  const SORTS_TOO = /^(?:methods?|strateg(?:y|ies)|techniques?|approach(?:es)?|designs?|models?|controls?|attacks?|errors?|tests?|sentences?|paragraphs?|essays?|variables?|data|signals?|networks?|systems?|diseases?|rocks?|muscles?|plays?|poems?)$/i;
  const isClass = (items, head) => { const deeds = items.filter(isDeed).length, doing = items.filter((s) => /^\p{L}+ing (?:the|an?|its|their) /iu.test(s)).length; return items.every((s) => isItem(s) && (SORTS.test(head) || !QUALITY.test(s) || (SORTS_TOO.test(head) && !JUDGING.has(s.toLowerCase())))) && (!doing || doing === items.length || DEEDS.test(head)) && (!deeds || (DEEDS.test(head) && items.every((s) => VERBS.has(s.split(' ')[0].toLowerCase())))) && (deeds || items.every((s) => s.split(' ').length < 9 || /\b(?:that|which|who|of|for|between)\b/.test(s))); };
  // Words that say how something is. "Layered" is no thing that could be "the lower levels".
  const QUALITY = /^(?:new|ready|simple|modular|running|waiting|terminated|active|passive|fast|slow|hard|soft|open|closed|free|static|dynamic|\w+ly \w+ed|\w+[^e]ed)$/i;
  /** "Temporary memory, loses data when ..." is "temporary memory that loses data when ...": what it is and what it does. */
  function withThat(text, term, plural, known) {
    const m = text.match(/^([^,:;()]{4,80}), (?:and )?((?:also |usually |often |always |mainly )?(\p{Ll}+)(?: (.+))?)$/u);
    if (!m || m[1].split(' ').length > 9 || isWhole(m[1])) return [text, ''];
    const [, what, does, w, on = ''] = m, first = what.split(' ')[0].toLowerCase(), next = on.split(' ')[0].toLowerCase(), base = baseOf(w), acts = (base && next !== 'of' && (!NOUNISH.has(base) || THING.has(next) || PREP.has(next))) || ONLY_PAST.has(w) || (PAST[w] && THING.has(next)) || (plural && VERBS.has(w) && (!NOUNISH.has(w) || THING.has(next)));
    if (!acts || baseOf(first) || fromPast(first) || VERBS.has(first) && !NOUNISH.has(first) || AUX.has(first) || PREP.has(first)) return [text, ''];
    if (/^[A-Z][A-Z\d/&]{1,6}s?$/.test(term) && lettersOf(what, term)) return [what, `${plural ? 'They' : 'It'} ${does}.`];
    if (/^(?:\p{L}+ly )?\p{L}+[^e]ed$/u.test(what) || NEEDS_BE.has(first)) return [`${plural ? 'are' : 'is'} ${what[0].toLowerCase()}${what.slice(1)} and ${does}`, ''];
    return [`${what} ${person(term, what, known) ? 'who' : 'that'} ${does}`, ''];
  }
  // "The process plants use to make food": a thing, and what is said about it.
  const OF_TIME = /^(?:the |an? )?(?:total |average |maximum |minimum )?(?:amount|period|length|percentage|share|fraction) of [\p{Ll}-]+ (?:that )?(?:(?:the|an?|each|every|one) \p{L}+|it|they|we|you|\p{Ll}+s) (?:\p{Ll}+)/iu;
  const ABOUT_IT = /^(?:the |an? )?(?:(?:total |average |max(?:imum)? |min(?:imum)? )(?=time ))?(?:(?:process|way|method|amount|quantity|place|point|time|day|period|step|thing|things|part|area|rate|level|distance|degree|extent|price|person) |money (?!(?:that|which) ))(?:the |an? )?(?:\p{Ll}+s|people|you|we|they|it|\p{Ll}+) (?:\p{Ll}+)\b/iu;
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
  const HEADING = /^(?:strengths?|weaknesses?|pros|cons|drawbacks?|key (?:points?|ideas?|terms?)|others?|advantages?|disadvantages?|benefits?|problems?|issues?|notes?|reasons?|causes?|effects?|results?|examples?|uses?|features?|characteristics?|motivation|observations?|introduction|overview|summary|conclusion|definition|history|background|importance|purpose|goals?|aims?|objectives?|functions?|solutions?|questions?|answers?|steps?|ideas?|facts?|tips?|reminders?|points?|parts?|types?|kinds?|examples?|chapter|lesson|module|unit|topic|part|remarks?|rules?|properties|assumptions?|limitations?|challenges?|trends?|findings?|recommendations?|implementation|analysis|discussion|comparison)$/i;
  // Countable, and still something that goes on or a way to do things.
  const HAPPENING = /(?:attack|handshake|shortage|(?:dead|live)?lock|error|fault|crash|breach|leak|conflict|collision|threat|policy|call|trap|interrupt|failure|limit|limitation|bug|exploit|intrusion|requirement|right|permission|agreement|decision|transaction|exchange|request|response|shift|split|upgrade|update|rollback|restore|backup|recovery|deployment|release|switch|swap|risk|constraint|barrier|gap|privilege|growth|decline|increase|decrease|change|loss|gain|transition|strike|drought|deficit|surplus|monopoly)$/i;
  const LAWS = /^(?:law|principle|theory|theorem|rule|hypothesis|doctrine|postulate|axiom)$/i;
  // Something goes on in these: "In diffusion, molecules move ...". Of other words such a sentence is what they mean.
  const IN_IT = /^(?!(?:application|organi[sz]ation|institution|station|section|nation|question|population|corporation|foundation|association|constitution|collection|publication|solution|option|equation|fraction|location|junction|portion|extension|dimension|caption|notation|expression|permission)$)[\s\S]*(?:[a-z]{3}(?:[ts]ion|sis|ism)|(?:learn|mak|test|schedul|pag|process|condition|farm|teach|bond|fold|weather|sort|swapp|comput)ing|exercise|drill|rehearsal|phase|cycle|race|eclipse|economy|market|period|stage|era)$/i;
  const IN_SUCH = /(?:topology|architecture|network|model|mode|method|approach|technique|system|family|changeover|cutover|conversion|pattern|database|monarchy|democracy|oligarchy|dictatorship|society|relationship|arrangement|structure|layout|setup|environment|framework|strategy|interview|queue|stack|scheme|contract|marriage)$/i;
  const HAPPENS = /^(?:war|battle|revolt|revolution|rebellion|uprising|siege|massacre|protest|strike|treaty|conference|convention|expedition|voyage|election|invasion|occupation|trial|execution|assassination|proclamation|declaration|annexation|surrender|landing|discovery|arrival|eruption|cry|campaign|incident)$/i;
  const ENGLISH = /\b(?:the|of|and|is|are|that|which|who|to|by|for|with|from|was)\b/i;

  // "Big, strong and fast" says how something is. "Rain, snow, sleet and hail" are things.
  const HOW = /^(?:large|little|quick|smart|wise|clever|angry|wealthy|silent|calm|proud|lazy|busy|tired|hungry|thirsty|sick|ill|ugly|polite|rude|huge|tiny|ancient|modern|intelligent|brilliant|elegant|extreme|big|small|strong|weak|fast|slow|tall|short|long|hot|cold|happy|sad|rich|poor|old|new|young|good|bad|hard|soft|high|low|deep|wide|thin|thick|bright|dark|loud|quiet|heavy|light|clean|dirty|wet|dry|rough|smooth|clear|simple|easy|safe|cheap|true|false|brave|honest|kind|loyal|\p{L}+(?:ous|ful|ive|able|ible|less|ish|ly|ic|ed))$/u;
  // "Something you know", "what the user has": a thing, and no sentence.
  const SOMETHING = /^(?:something|anything|everything|someone|what|where) (?:you|we|they|he|she|it|(?:the|an?) (?:user|person|student|customer|client|employee|patient|buyer|seller)) (?:(?:can|will|must|may|should) )?\p{Ll}+$/iu;
  /** "Rain, snow, sleet and hail" -> its items, or null: three or more short names with nothing but commas between them. */
  function commaItems(text) {
    if (!/^[^.;:()?!\u2026=]+\.?$/.test(text) || /(?:^|, )(?:\d{1,2} ?[ap]\.?m\b|(?:Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)[a-z]* \d)/i.test(text)) return null;
    const items = text.replace(/\.$/, '').split(/,\s*(?:(?:and|or|at|&)\s+)?/).flatMap((s, i, all) => (i === all.length - 1 && all.length > 1 ? s.split(/\s+(?:and|or|at|&)\s+/) : [s])).map((s) => s.trim());
    // "Read, Write, Execute": with a capital everywhere these are names, whatever their words are. "Something you know" is a thing too.
    const named = items.every((s) => /^\p{Lu}/u.test(s) && !/ (?:is|are|was|were|has|have|can|will|must) |^To /.test(s) && !isWhole(s)) || items.every((s) => SOMETHING.test(s));
    if (items.length < 3 || items.length > 12 || !text.includes(', ') || items.some((s) => !s || s.split(/\s+/).length > (named ? 5 : 3))) return null;
    if (named && !/^\p{Lu}[^,]* \p{Lu}[^,]*, [^,]+, \d/u.test(text)) return items;
    const end = items[items.length - 1].split(/\s+/);
    if (end.length > 1 && end.some((w, i) => i && ACTS.has(w) && isPlural(end[i - 1]))) return null;
    const first = items.map((s) => s.split(/\s+/)[0].toLowerCase()), deeds = first.filter((w) => VERBS.has(w) && !NOUNISH.has(w)).length;
    if (items.some((s) => s.split(/\s+/).some((w, i) => AUX.has(w.toLowerCase()) || /^(?:that|which|who|when|where|because|if|not|no|etc|ito|ay|ang|ng|sa|mga|siya|sila)$/i.test(w) || (i && (DET.has(w.toLowerCase()) || PREP.has(w.toLowerCase()))))) || first.some((w) => DET.has(w) || PREP.has(w) || (baseOf(w) && !NOUNISH.has(baseOf(w))) || /ly$/.test(w)) || (baseOf(first[0]) && items[0].includes(' '))) return null;
    return items.filter((s) => HOW.test(s.toLowerCase())).length * 2 < items.length && (!deeds || deeds === items.length) && !/^\p{Lu}[^,]* \p{Lu}[^,]*, [^,]+, \d/u.test(text) ? items : null;
  }

  /** What a meaning lists, or null. Reviewers keep lists as "Prophase; Metaphase; Anaphase". */
  Isk.listItems = function (meaning) {
    const all = meaning.split(/\s*[;\n]\s*/).map((s) => s.trim()).filter(Boolean), named = all.filter((s) => !/^(?:(?:and|&) )?(?:(?:many |much )?more|(?:many )?others?|so (?:on|forth)|etc)[.!\u2026]*$/i.test(s)), items = named.length > 1 ? named : named.length < all.length ? [] : all;
    return items.length > 1 ? items : commaItems(meaning.trim());
  };

  // Words that exclude each other. Listed under one thing they are its kinds: "Communication can be verbal or nonverbal."
  const EITHER = `verbal nonverbal non-verbal written visual|oral written nonverbal non-verbal|formal informal nonformal non-formal|internal external|primary secondary tertiary quaternary|physical logical virtual|physical mental emotional social spiritual intellectual|digital analog analogue hybrid|public private hybrid community|static dynamic|active passive|direct indirect
    vertical horizontal diagonal lateral upward downward|qualitative quantitative mixed|descriptive correlational experimental exploratory explanatory causal quasi-experimental causal-comparative historical evaluative developmental|descriptive narrative persuasive argumentative expository|kinetic potential|corrective adaptive perfective preventive preventative predictive
    preventive detective corrective deterrent compensating compensatory directive|administrative technical physical logical operational managerial|local global remote|manual automatic automated semi-automatic semi-automated|symmetric asymmetric|symmetrical asymmetrical|positive negative neutral|full incremental differential|synchronous asynchronous|sequential parallel concurrent serial
    inner outer middle|upper lower middle|male female|masculine feminine neuter common|singular plural|past present future|organic inorganic|renewable nonrenewable non-renewable|biotic abiotic|natural artificial man-made synthetic|living nonliving non-living|solid liquid gas gaseous plasma|wired wireless|online offline blended|open closed|tangible intangible|fixed variable mixed
    explicit implicit tacit|continuous discrete|nominal ordinal interval ratio|structured unstructured semi-structured semistructured|volatile nonvolatile non-volatile|voluntary involuntary|conscious unconscious subconscious preconscious|declarative interrogative imperative exclamatory|concrete abstract|literal figurative|objective subjective|legal illegal|domestic foreign
    local regional national international global|formative summative diagnostic|sexual asexual|unicellular multicellular|prokaryotic eukaryotic|convergent divergent transform|igneous sedimentary metamorphic|acidic basic neutral alkaline|temporary permanent|short-term long-term|strong weak moderate|high low medium moderate average|hot cold warm cool|fast slow medium moderate|small medium large big
    easy average moderate medium difficult hard|light dark medium|light heavy medium|soft hard medium|long short medium|wet dry|thick thin|loud soft quiet|good bad|simple compound complex compound-complex|central peripheral|skeletal cardiac smooth|acute chronic|benign malignant|communicable non-communicable noncommunicable|infectious non-infectious noninfectious|homogeneous heterogeneous
    endothermic exothermic|elastic inelastic|nuclear extended|patriarchal matriarchal egalitarian|democratic autocratic authoritarian laissez-faire|parliamentary presidential|centralized decentralized distributed|stateful stateless|connection-oriented connectionless|lossy lossless|linear nonlinear non-linear|functional non-functional nonfunctional
    new ready running waiting blocked suspended terminated|sunny rainy cloudy windy stormy snowy foggy humid dry|written visual spoken oral`.split(/\||\n/).map(words);
  // Words that judge. Listed under one thing they are all true of it: "Linux is reliable, secure, and portable."
  const JUDGING = words(`reliable unreliable secure insecure portable robust flexible inflexible scalable efficient inefficient effective ineffective powerful popular free user-friendly lightweight durable expensive inexpensive costly cheap cheaper affordable fast faster slow slower quick quicker simple simpler easy easier hard harder difficult complex complicated fragile stable unstable
    consistent inconsistent accurate inaccurate precise transparent maintainable reusable modular extensible interoperable compatible incompatible available convenient inconvenient safe safer unsafe risky dangerous harmful harmless time-consuming tedious error-prone strong stronger weak weaker heavy light lighter thin thick small smaller large larger big bigger huge tiny tall short
    long wide narrow deep shallow soft smooth rough sharp bright dark loud quiet clean dirty honest brave kind loyal fair patient humble responsible respectful creative curious confident friendly polite generous hardworking disciplined adaptable resourceful intelligent smart wise open-minded trustworthy versatile responsive dependable dense flammable toxic poisonous corrosive
    brittle malleable ductile shiny lustrous conductive waterproof sustainable eco-friendly clear concise complete correct relevant timely specific measurable achievable attainable realistic time-bound multi-user multiuser multitasking multi-tasking cross-platform platform-independent object-oriented case-sensitive interactive immersive readable tamper-proof unique systematic logical empirical replicable valid credible original ethical unbiased meaningful useful feasible novel practical`);
  const NOT_HOW = /^(?:metal|animal|mineral|signal|journal|terminal|capital|hospital|festival|material|manual|rental|trial|goal|deal|meal|seal|coal|crystal|mammal|cereal|canal|pedal|medal|proposal|arrival|approval|removal|survival|withdrawal|disposal|appraisal|interval|ritual|tutorial|editorial|credential|individual|professional|criminal|general|admiral|rival|renewal|referral|denial|burial|funeral|carnival|memorial|decimal|numeral|(?:diction|libr|sal|bound|summ|gloss|secret|di)ary|directive|narrative|detective|collective|additive|derivative|representative|preservative|explosive|adhesive|locomotive|plastic|ceramic|comic|epic|lyric|picnic|panic|republic|antibiotic|cosmetic|classic|attic|.*(?:ics|ness|ment|tion))$/;
  /** Does this one word say how something is, and name nothing? */
  const saysHow = (s) => { const w = s.toLowerCase().replace(/[.\s]+$/, ''); return !/\s/.test(w) && !NOT_HOW.test(w) && (JUDGING.has(w) || EITHER.some((set) => set.has(w)) || (!isThingWord(w) && !NO_HOW.test(w) && (HOW.test(w) || QUALITY.test(w) || MORE_HOW.has(w) || /[^aeiou](?:i|u)?al$|(?:[bcdlnt]ary|ory|oid|ular|like|based|driven|oriented)$/.test(w)))); };
  Isk.saysHow = (s) => saysHow(s) || isHow(s);
  /** What the words of a list under one thing do: 'can' (it is one of them), 'is' (it is all of them), 'unsure' where that is not certain, or '' where they name things. */
  function mannerOf(items) {
    if (items.some((s) => / or /i.test(s))) return '';
    const low = items.map((s) => s.toLowerCase().replace(/[.\s]+$/, '')), plain = low.map((s) => s.replace(/^(?:very|highly|extremely|quite|fairly|relatively|more|less|not|also) (?=\S+$)/, ''));
    if (EITHER.some((set) => low.every((s) => set.has(s)))) return 'can';
    const alone = plain.filter((s) => !/\s/.test(s)), sure = plain.filter((s) => JUDGING.has(s) || (/\s/.test(s) && isHow(s))).length;
    if (plain.every((s) => (/\s/.test(s) ? isHow(s) || s === 'open source' : saysHow(s))) && sure * 2 >= plain.length && !EITHER.some((set) => alone.filter((s) => set.has(s)).length > 1) && low.join(' ').split(' ').length < 25) return 'is';
    return alone.some(saysHow) ? 'unsure' : '';
  }

  const DEGREE = /^(?:(?:not|no longer|very|too|quite|rather|fairly|really|so|as|yet|highly|extremely|relatively|almost|nearly|always|never|usually|often|mostly|sometimes|generally|still|also|more|less|slightly|much|equally|completely|fully|totally|partly|easily|widely|commonly|frequently|rarely|seldom|hardly|poorly|well) )+/i;
  const HOW_TOO = words('best worst better worse perfect great alike alive optional mandatory compulsory required linear cyclic circular read-only write-only open-source hot cold wet fake'), TAIL = words('than to for with in at from by when if because on about against without during after before as while under enough since until among');
  /** "Very secure", "slow but realistic", "cheaper than a server of your own", "no longer used": how something is, as it goes on behind "is". '' for anything else. */
  function howItIs(text) {
    const t = text.replace(/^\p{Lu}(?=[\p{Ll}-])/u, (x) => x.toLowerCase()).replace(/^(read|write) only\b/, '$1-only').replace(/^same (?=as )/, 'the same ');
    if (t.split(/\s+/).length > 14 || /[:;?!()/="\u201c]/.test(t)) return '';
    if (/^the same as \S/.test(t)) return t;
    const part = (s) => {
      const by = (s.match(DEGREE) || [''])[0], [w = '', next = ''] = s.slice(by.length).toLowerCase().split(/\s+/);
      if (!by && next && /ed$/.test(w) && fromPast(w)) return false;
      if (!by && !/\s/.test(text.trim()) && /(?:al|ary|ory|oid|ular)$/.test(w) && !JUDGING.has(w) && !MORE_HOW.has(w) && !EITHER.some((set) => set.has(w))) return false;
      return (saysHow(w) || NEEDS_BE.has(w) || HOW_TOO.has(w) || (/er$/.test(w) && next === 'than' && !/^(?:rather|other|fewer)$/.test(w)) || (by && Boolean(PARTICIPLE[w] || (/[^e]ed$/.test(w) && fromPast(w))))) && (!next || TAIL.has(next) || (next === 'of' && /^(?:free|full|short|typical|capable|aware|independent)$/.test(w)));
    };
    return t.split(/,? (?:but|yet) /).every((half) => part(half.replace(/^also /, '')) || half.split(/,\s*(?:(?:and|or) )?|\s+(?:and|or)\s+/).every(part)) ? t : '';
  }
  Isk.onlyHow = (text) => { const t = howItIs(text.replace(/^(?:is|are|was|were) /, '')); return Boolean(t) && t.split(/,\s*|\s+(?:and|or|but|yet)\s+/).every((s) => s.replace(DEGREE, '').split(' ').length === 1); };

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
    if (each.length < 5 && saysHow(low) && howItIs(said)) return 1; // "Volatile - temporary", "Robust - strong and reliable"
    if (first === 'to' && next) return /\b(?:something|someone|somebody|oneself)\b/.test(said) || (VERBS.has(low) && !NOUNISH.has(low)) || (/(?:ize|ise|ify|ate)$/.test(low) && !isAbstract(low)) || each.length < 3 ? 1 : named();
    return HOW_END.test(low) && (HOW_START.test(said) || /^can(?:not)?$/.test(first) || HOW.test(first) || ADJECTIVE.has(first) || NEEDS_BE.has(first) || (/^(?:and|or)$/.test(next) && HOW.test(third))) ? 1 : named();
  }
  // "Largest planet - Jupiter", "Capital of Japan - Tokyo", "National bird - Philippine Eagle", "Father of Genetics - Gregor Mendel".
  const ROLE = /^(?:the )?(?:(?:philippine |our )?national |official |(?:most|least) \p{L}+ |(?:first|second|third|fourth|fifth|last|only|main|current|former|(?!(?:for|inter|harv|requ|gu|cont|prot|conqu|dig|arr|ch|pri|v|w|t|n|b|p|qu|r)est)\p{L}+est|\d+(?:st|nd|rd|th)) (?!aid\b|class\b|century\b)|(?:capital(?: city)?|currency|symbol|father|mother|founder|co-founder|author|writer|inventor|discoverer|president|king|queen|hero|leader|composer|painter|director|developer|creator|designer|owner|birthplace|hometown|pen name|real name|nickname|language|birthday) of )\p{L}/iu;
  // "Boiling point of water - 100 \u00b0C".
  const MEASURE = /^(?:point|speed|velocity|temperature|pressure|number|value|amount|length|width|height|depth|distance|mass|weight|volume|area|density|age|population|percentage|rate|capacity|size|total|sum|average|angle|frequency|wavelength|duration|acceleration|gravity|constant|radius|diameter|elevation|altitude|gdp|resolution|uptime|downtime|latency|bandwidth|throughput|threshold|limit|timeout|score|ratio|price|cost|fee|budget|voltage|current|wattage|lifespan|interval|time)$/i;
  const VALUE = /^(?:about |around |approximately |more than |less than |over |almost |nearly |[~\u2248$\u20b1] ?)?[-\u2212]?\d[\d,.]*(?: ?[x\u00d7] ?10\S*)?(?: ?(?:%|\u00b0|\p{L}).{0,24})?$/iu;
  // Commands, functions and shortcuts: "ls - list files", "SELECT - retrieve rows", "print() - show text", "Ctrl + C - copy the text".
  const SQL = words('select insert update delete create alter drop truncate join where union merge commit rollback grant revoke order group');
  const COMMANDS = words('ls cd mkdir rmdir rm cp mv pwd grep chmod chown sudo ping ps ssh scp echo nano vi vim df du wget curl whoami uname ifconfig ipconfig netstat traceroute tracert nslookup apt apt-get yum xcopy robocopy cls chkdsk attrib awk sed tar gzip gunzip unzip passwd useradd userdel usermod systemctl rpm dpkg shutdown crontab fdisk lsblk umount groupadd groupdel visudo rsync tcpdump nmap iptables journalctl dmesg lsof printf scanf cout cin');
  // These are common words too, so they only count as they are typed there: "cat" or "SELECT".
  const COMMANDS_TOO = new Set([...SQL, ...words('cat kill touch man find head tail less more top dir copy del ren move type sort wc diff ln history exit clear date cal who describe input print open append return')]);
  // What a command does, beside the verbs above.
  const DO = words('clear clone commit exit format highlight log mount paste reboot refresh reload stage zip zoom');
  // "Change directory" is something to do, "process status" is a thing.
  const DO_ONE = words('change copy move print search list show display start stop run test cut update mount format switch log exit edit view open close clear filter sort count install download restart link join group merge commit push pull clone undo paste stage zoom');
  const OPTION = /^(?:--\p{Ll}[\w-]*|-\p{L})$/u; // "--force", "-v"
  /** What to call it, or ''. `any`: a phone wrote "Cat" or "Select" with a capital. */
  const commandOf = (term, any = false) => {
    const t = term.trim(), low = t.toLowerCase(), all = low.split(/\s+/);
    if (/^(?:ctrl|alt|shift|win(?:dows)?|cmd|fn) ?[+-] ?\S/.test(low) || /^F(?:\d|1[0-2])$/.test(t)) return 'shortcut';
    if (/^[\w.]+\([^()]{0,20}\)$/.test(t)) return 'function';
    if (OPTION.test(t)) return 'option';
    if (all.length > 4) return '';
    return COMMANDS.has(all[0]) || (/^(?:git|npm|docker|pip|composer|kubectl)$/.test(all[0]) && all.length > 1) || (COMMANDS_TOO.has(all[0]) && (any || t === low || t === t.toUpperCase())) ? 'command' : '';
  };
  /** A command even when nothing else in the lesson is one. "CD", "WHO" and "F1" can be anything. */
  const sureCommand = (term) => { const t = term.trim(), [w] = t.split(/\s+/); return COMMANDS.has(w) || OPTION.test(t) || /^(?:git|npm|docker|pip) [a-z]/.test(t) || /^(?:ctrl|alt) ?[+-] ?\S/i.test(t) || /^[a-z_][\w.]*\(\)$/.test(t) || (SQL.has(w.toLowerCase()) && t === t.toUpperCase()); };
  const DATABASE = /\b(?:tables?|rows?|records?|columns?|databases?|data|tuples?|views?)\b/i;
  /** Is this a list of commands: false, true, or 'any' when also "Kill" and "Select" are. */
  function commandsIn(cards) {
    const terms = cards.map((c) => c.term.trim()), low = terms.map((t) => t.toLowerCase().split(/\s+/)[0]), sql = low.filter((w) => SQL.has(w)).length > 2 && cards.filter((c) => DATABASE.test(c.meaning)).length > 1;
    const any = sql || low.filter((w) => COMMANDS.has(w)).length > 2;
    return (any || terms.some(sureCommand)) && terms.filter((t) => commandOf(t, any)).length > Math.max(1, terms.length * 0.4) && (any ? 'any' : true);
  }
  Isk.isCommand = (term, known) => Boolean(known.commands && commandOf(term, known.commands === 'any'));
  const withIng = (v) => (/ie$/.test(v) ? `${v.slice(0, -2)}ying` : /[^eoy]e$/.test(v) ? `${v.slice(0, -1)}ing` : /^[^aeiou]*[aeiou][bdgmnprt]$/.test(v) ? `${v}${v[v.length - 1]}ing` : `${v}ing`);
  /** "to avoid infected files and use a scanner" -> "avoiding infected files and using a scanner", or '' when not all of its verbs are certain. */
  function doingIt(said) {
    const [first, ...rest] = said.replace(/^to /, '').split(' ');
    let sure = true;
    const out = `${withIng(first)} ${rest.join(' ')}`.trim().replace(/((?:,| and)? then|,(?: and| or)?| and| or) (\p{Ll}+)(?=(?: (\p{L}+))?)/gu, (all, join, v, on = '', at, whole) => {
      if (/then$/.test(join) && VERBS.has(v)) return `${join} ${withIng(v)}`;
      if ((!VERBS.has(v) && v !== 'note') || whole.slice(0, at).split('(').length > whole.slice(0, at).split(')').length) return all; // "(e.g., check the names)" stays
      if (join === ',' && isPlural(on) && /^(?:note|check|report|record|list|document|log|review|update|test|design|plan|monitor|track|control|limit|name|sort|store|copy|change|measure|manage|process|search|use|support|protect)$/.test(v)) return ` and ${withIng(v)}`; // "track how it is set up, note changes"
      if (PREP.has(on) || (NOUNISH.has(v) && !THING.has(on) && !/^(?:them|it|him|us|you)$/.test(on))) { sure = sure && NOUNISH.has(v) && join !== ','; return all; }
      return `${join} ${withIng(v)}`;
    });
    return sure ? out : '';
  }
  Isk.doingIt = doingIt;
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
    // The month, and not what something may do.
    if (/^\s*May \d/.test(card.meaning)) { const a = Isk.takeApart({ ...card, meaning: card.meaning.replace('May', 'June') }, known); return typeof a.said === 'string' ? { ...a, said: a.said.replace('June', 'May') } : a; }
    const a = apart(card, known), signs = known.signs && signOf(card.term.trim(), card.meaning.trim());
    if (signs === 'term') return { ...a, kind: 'sense', sign: true, said: inside(card.meaning.trim(), known), plural: false, person: false };
    if (!a.tagalog && (Isk.isCommand(card.term, known) || sureCommand(card.term))) { const own = command(a, card, known); if (own !== a) return own; }
    if (signs === 'meaning') return { ...a, kind: 'verb', verb: 'has', said: `${a.plural ? 'have' : 'has'} the symbol ${card.meaning.trim()}` };
    if (!a.tagalog && !a.rest && /^(?:loose|noun|whole)$/.test(a.kind)) {
      const said = card.meaning.trim().replace(/[.\s]+$/, ''), value = (a.kind === 'loose' || (a.kind === 'noun' && /^\d/.test(said))) && VALUE.test(said) && MEASURE.test(headOf(a.term)), name = /^(?:the )?\p{Lu}[\p{L}'\u2019.-]*(?: (?:\p{Lu}[\p{L}'\u2019.-]*|of|the|de|del|dela|la|and|y|ng|at|sa|ang))*$/iu.test(said) && /^(?:the )?\p{Lu}/u.test(said);
      if (value || (ROLE.test(a.term) && said.split(/\s+/).length < 7 && (name || (a.kind === 'loose' && !/[\d;:?!=]|^(?:to|not|no|very|when|where|because|if|see|also|used|made|found|known)\b/i.test(said) && !/^\p{Ll}+(?:ing|ed)\b/u.test(said))))) return { ...a, kind: 'role', value, said, person: false, somebody: !value && /^\p{Lu}/u.test(said) && PEOPLE.has(headOf(a.term).toLowerCase()), plural: a.plural && !value };
      // In a list of commands "search for text in files" is something to do, like all the others.
      if (known.deeds && a.kind === 'noun' && a.bare && VERBS.has(said.split(/\s+/)[0].toLowerCase())) return { ...a, kind: 'loose', said };
    }
    if (a.tagalog || a.person || !(/^(?:goal|loose|doing|be)$/.test(a.kind) || (a.kind === 'verb' && /^can(?:not)?$/.test(a.verb)))) return a;
    const sure = wordly(a.term, card.meaning);
    return sure > 0 || (!sure && known.words) ? { ...a, kind: 'sense', said: a.kind === 'be' ? a.said.replace(/^(?:is|are) /, '') : inside(a.said, known).replace(/^to \p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase()) } : a;
  };
  // Names of people, and of places and times, that go on with "who" and "where", and are verbs too.
  const WITH_WHO = /^(?:guard|guide|host|coach|judge|cook|nurse|lead|pilot|scout|volunteer|witness|partner|suspect|rebel|convict|recruit|contact|minister|author|champion|crew|cast|fan|man|staff|teach|student)$/, WITH_WHERE = /^(?:place|area|point|state|case|time|moment|period|stage|site|spot|store|condition|level|step|reason|way|instance|phase|block|field|set|process|form|structure|network|group|table|file|market|room|house|park|cell|zone|land|age|date)$/;
  /** Is this a name for more than one: "Roots", "White blood cells"? "Kubernetes", "United Nations" and "Performing backups" only look like it. */
  const severalOf = (term) => { const head = headOf(term), one = singular(head).toLowerCase(); return isPlural(head) && !/\bunited (?:states|nations)$|^(?!living|moving|growing|flying|working|operating|programming|learning|writing|connecting|supporting|developing)\p{L}+ing /iu.test(term) && (Object.hasOwnProperty.call(PLURALS, head.toLowerCase()) || canCount(one) || isThingWord(one)); };
  const OF_MANY = { is: 'are', was: 'were', has: 'have', does: 'do' };
  /** "fights infection and makes antibodies", said of many things: "fight infection and make antibodies". */
  function forMany(said) {
    const [first] = said.split(' '), root = OF_MANY[first] || baseOf(first), end = said.search(/ (?:that|which|who|whom|whose|where|when|while|because|if|as|so|until|before|after|how|what|why) /);
    if (!root) return said;
    const own = end < 0 ? said : said.slice(0, end);
    return `${root}${own.slice(first.length)}`.replace(/( (?:and|or|but)|,) (\p{Ll}+) (?=(\p{L}+))/gu, (all, sign, w, next) => { const b = OF_MANY[w] || baseOf(w); return b && (!NOUNISH.has(b) || DET.has(next) || MASS.has(next)) ? `${sign} ${b} ` : all; }).replace(/\bits own\b/g, 'their own').replace(/\bitself\b/g, 'themselves') + said.slice(own.length);
  }
  const QUANTITY = /\b(?:income|profit|revenue|sales|costs?|price|pay|salary|value|worth|sum|total|rate|area|volume|perimeter|force|power|speed|velocity|distance|momentum|density|pressure|weight|mass|energy|number|amount|length|width|height|base|radius|assets?|liabilities|equity|expenses?|capital|interest|principal|tax|protons|neutrons|electrons)\b/i;
  /** Does a text name a year before 1900? "1024 bytes" and "1920 x 1080" are only numbers. */
  const oldYear = (s) => [...s.matchAll(/\b1[0-8]\d\d\b(?![,.]\d)/g)].filter((m) => !/(?:[\d,.$\u20b1\u00d7*]|[x\u00d7*=<>] )$/.test(s.slice(0, m.index))).some((m) => !/^(?: ?(?:[x\u00d7*%\u00b0]|by \d|(?:[kmgt]?i?b|[kmg]?hz|px|pixels?|[mckn]?m|[mk]?g|ms|rpm|fps|dpi|volts?|watts?|people)\b)|-\p{L}| (?!was\b|as\b|is\b|its\b|has\b|this\b)[\p{Ll}-]{3,}s\b)/iu.test(s.slice(m.index + 4).replace(/^ (?=\p{Lu}\p{Ll})/u, ' |')) || /\b(?:in|the|since|until|during) $/i.test(s.slice(0, m.index)) && !/^ ?(?:-|by|x|[\p{Ll}-]+s\b)/u.test(s.slice(m.index + 4)));
  const MADE_BY = /^(?:first |originally |initially )?(?:developed|invented|introduced|discovered|founded|proposed|coined|written|published|released|launched|established|created|designed) (?:by|in|at) (?:the )?(?:\p{Lu}|\d{4})/u;
  /** Is this certainly the name of a thing, and no word that a dictionary explains? */
  const VIRTUE = /^(?:courage|wisdom|bravery|honesty|kindness|patience|strength|beauty|intelligence|confidence|loyalty|humility|respect|pride|anger|love|joy|happiness|sadness|fear|hope|faith|friendship|leadership|integrity|justice|freedom|peace|creativity|generosity|compassion|empathy|discipline)$/; // people are brave, and courage is not
  const surely = (term, known) => {
    const name = term.replace(/\s*\([^()]*\)/g, '').trim(), head = headOf(name).toLowerCase();
    return !saysHow(name) && !QUALITY.test(name) && !VIRTUE.test(name.toLowerCase()) && (name.includes(' ') || canCount(singular(head)) || MASS.has(head) || UNIQUE.has(head) || PROPER.test(name) || /^\p{Lu}{2,}[\p{L}\d-]*$|\d/u.test(name) || isAbstract(head) || Boolean(fromIng(head)) || known.isName(name));
  };
  // "Risk transfer: buy insurance", "Code review: read the code of others": such a thing does nothing, somebody does it.
  const NO_DOER = /^(?:transfer|privilege|trust|approach|strategy|method|technique|practice|policy|response|rule|principle|control|defen[cs]e|care|test|review|run|launch|check|walk-?through|rollout|measure|precaution|solution|tactic|habit|exercise|drill|hygiene|start|etiquette|aid|treatment|cut|changeover|cutover|scaling|duty|service desk|support)$/i;
  // "Turn off unused services", "set up the network": the little word belongs to the verb.
  const WITH_LITTLE = /^(?:turn (?:on|off)|set up|shut down|back up|log (?:in|out|on|off)|sign (?:in|out|up)|start (?:up|over|with|from|at|by)|look (?:up|for|at|after|into)|clean up|write down|take (?:out|down|away|over|off)|give (?:up|back|away)|find out|carry out|put (?:in|on|away|together|out)|pick (?:up|out)|point out|build up|break (?:down|up|into)|bring (?:in|together|back)|get rid|keep (?:up|away|out)|lock (?:down|out|up)|roll (?:back|out)|scale (?:up|down|out)|speed up|slow down|check (?:in|out|for)|follow up|cut (?:off|out|down)|add up|fill (?:in|out|up)|hand (?:in|over|out)|move (?:away|out|in|from|to)|block out|throw away|switch (?:on|off|to|from)|plug in|zoom (?:in|out)|swap (?:in|out)|line up|make (?:up|sure)|go (?:over|through|back)|test (?:for|in|with|on)|work (?:in|with|on|from)|talk (?:to|with|about)|wait (?:for|until)|search (?:for|in)|report to|sleep (?:for|at)|rest (?:for|after)|act (?:as|on|like)|focus on) \S/i;
  // Verbs that are things too and need nothing after them: "runs in the background", "scans for viruses".
  const RUNS = words('escape spread run work move stay start stop return travel rest hide look talk point sleep walk jump fly act wait sit stand lead lie hang drop roll slide swing bounce float sink leak flow stream scan search watch check report turn branch');
  const TIMES = /^(?:again|twice|once|only|first|often|regularly|always|together|\p{L}+ly)$/u;
  // "It's a device", "that's why": no possessive.
  const OWNER = /^(?!(?:it|that|what|there|here|let|who|he|she|how|where|when)[\u2019']s )((?:\p{L}[\p{L}.-]* ){0,3}?)(\p{L}[\p{L}-]*(?=[\u2019']s )|(?:\p{L}[\p{L}-]*)?s(?=[\u2019'] ))[\u2019']s? (?=\p{L})/iu;
  const OF_ALL = /^(?:one|m[ae]n|wom[ae]n|people|children|nature|mankind|humanity|society|life|today|yesterday|tomorrow|(?:every|some|any|no)(?:one|body)|others?)$/, THE_OWNER = words('world body cell brain heart earth universe country nation state city town government public planet computer author artist writer speaker story poem lesson');
  /** "Body's largest organ" is "the body's largest organ", "person's right to ..." is "a person's right to ...". A name stands as it is: "Rizal's first love". */
  function ownerFirst(text, known) {
    const m = text.match(OWNER);
    if (!m) return text;
    const front = m[1].trim().split(' ').filter(Boolean), low = m[2].toLowerCase(), one = singular(low), small = text[0].toLowerCase() + text.slice(1), many = isPlural(m[2]);
    if (/^(?:Philippines|Netherlands|Maldives|Visayas)$/.test(m[2])) return `the ${text}`;
    if (front.some((w, i) => { const x = w.toLowerCase(); return x !== 'operating' && (/^(?:and|or|&)$/.test(x) || DET.has(x) || PREP.has(x) || AUX.has(x) || PARTICIPLE[x] || VERBS.has(x) || baseOf(x) || fromPast(x) || fromIng(x) || /ly$/.test(x) || (i && /^\p{Lu}/u.test(w))); })) return text;
    if (low !== 'world' && (known.isName(m[2]) || PROPER.test(m[2])) || (front.length && /^\p{Lu}/u.test(m[2]))) return text;
    if (OF_ALL.test(low)) return front.length ? `the ${text}` : small;
    if (!(THE_OWNER.has(one) || canCount(one) || UNIQUE.has(one) || MASS.has(low) || EVENTS.has(one) || /^(?:patient|company|family|enemy|child|baby)$/.test(one))) return text;
    const mine = front.length && (known.isName(front[0]) || PROPER.test(front[0])) ? text : small;
    if (many) return isWhole(text) ? `the ${mine}` : mine;
    return `${isWhole(text) || THE_OWNER.has(low) || UNIQUE.has(low) || /^(?:first|second|third|last|only|main|most|least|next|central|own|\p{L}{3,}est)\b/iu.test(text.slice(m[0].length)) ? 'the' : an(mine)} ${mine}`;
  }

  /** "Firewall: have rules": of one thing it is "has". */
  const FOR_ONE = { have: 'Has', are: 'Is', were: 'Was' };
  function forOne(term, text) {
    const m = /^(have|are|were) (?=\p{L})/iu.exec(text), head = headOf(term);
    return m && !isPlural(head) && canCount(head.toLowerCase()) && !/ (?:and|or) |[&/,]/.test(term) ? `${FOR_ONE[m[1].toLowerCase()]} ${text.slice(m[0].length)}` : text;
  }

  function apart(card, known) {
    const term = Isk.quietTerm(card.term.trim(), known), meaning = quietItems(forOne(term, Isk.saidOf(card.meaning.trim(), term)), term, known), tagalog = Isk.isTagalog(`${meaning} ${term}`) || (known.tagalog && !ENGLISH.test(`${term} ${meaning}`));
    const items = Isk.listItems(meaning) || (tagalog ? null : sideItems(term, meaning)), letters = items && /^[A-Z]{3,8}$/.test(term) && items.length < 9 && items.map((s) => s[0].toUpperCase()).join('') === term, product = !tagalog && isProduct(term, meaning), base = { term, tagalog, ...(product && { product }), plural: isPlural(headOf(term)) && !product && !isDoing(term) && !/^\p{Lu}s$/u.test(term) && !(/^\p{Lu}[\p{L}-]+$/u.test(term) && !COUNT.has(singular(term).toLowerCase()) && ONE_NAMED.test(meaning)), person: false };
    // `points`: what is said about the term, one remark after the other. They do not add up to a sentence.
    if (letters) return { ...base, kind: 'short', said: Isk.listing(items), rest: '', long: items.length };
    // "Swaps out processes; balances the load": what it does, in one sentence.
    const does0 = (s) => { const [w = '', n = ''] = s.toLowerCase().split(/\s+/), root = base.plural ? (VERBS.has(w) ? w : severalOf(term) ? baseOf(w) : '') : baseOf(w); return root && (THING.has(n) || (!NOUNISH.has(root) && !/^(?:and|or)$/.test(n))); };
    if (items && !tagalog && items.length < 6 && !DEEDS.test(headOf(term)) && !classOf(term, known).of && items.every(does0) && meaning.split(/\s+/).length < 45 && !/[?!:]/.test(meaning)) return { ...base, kind: 'verb', said: Isk.listing(items.map((s) => { const x = inside(s.replace(/[.\s]+$/, ''), known); return base.plural ? forMany(x) : x; })), verb: items[0].split(/\s+/)[0].toLowerCase(), rest: '', long: meaning.split(/\s+/).length };
    const words0 = !items && !tagalog && /^[\p{L}\s,-]+[.]?$/u.test(meaning) && meaning.split(/\s+/).length < 14 ? meaning.replace(/[.\s]+$/, '').split(/,\s*(?:(?:and|or) )?|\s+(?:and|or)\s+/) : [], says = words0.length > 1 && !known.words && !HEADING.test(term) && !sided(term) && !Isk.isStatement(term) && wordly(term, meaning) < 1 && mannerOf(words0);
    if (says === 'can' || (says === 'is' && !isAbstract(headOf(term)))) return { ...base, kind: 'list', items: words0, points: false, how: says, of: null, person: person(term, meaning, known), old: says === 'is' && ONE_NAME.has(term.toLowerCase()) };
    const sides = items && !tagalog && sided(term), sort = items && classOf(term, known), manner = items && !tagalog && !(sides && sides.how) && !HEADING.test(term) && !/:|\?$/.test(term) && !Isk.isStatement(term) && !SORTS.test(headOf(term)) && !saysHow(term) && mannerOf(items), about = manner === 'is' || !(sides || (items && Isk.isClassName({ ...sort, term }))) ? manner : '';
    // "Linux: reliable, secure, portable", "Communication: verbal, nonverbal"
    if (about === 'can' || about === 'is') return { ...base, kind: 'list', items, points: false, how: about, of: null, person: person(term, meaning, known), old: about === 'is' && (ONE_NAME.has(term.toLowerCase()) || (Boolean(known.past) && person(term, meaning, known))) };
    if (about === 'unsure') return { ...base, kind: 'list', items, points: true, unsure: true, ...sort };
    if (items) return { ...base, kind: 'list', items, points: !(sides && !items.some((s) => (isWhole(s) && !/^(?:it|they) /i.test(s)) || /[?:]/.test(s))) && (!isClass(items, headOf(term)) || /:|\?$/.test(term) || Isk.isStatement(term) || (!tagalog && !classOf(term, known).of && items.some((s) => / /.test(s) && isHow(s)))), ...classOf(term, known) }; // "easy to install" is no part of a firewall
    const columns = Isk.columnsIn(meaning);
    if (columns) return { ...base, kind: 'columns', columns };
    const [first, more1] = firstSentence(meaning), [main, more0] = untangle(first.replace(/[.\s]+$/, '').replace(/^\W*(?:the )?(?:definition|meaning):\s*/i, '').replace(/^refers? to (?=\S+ \S+ \S)/i, '').replace(/^an? (?=(?:resulted|led|began|became|\w+ed (?:by|between|in|on|to|with)) )/i, '')), [core, more2] = tagalog ? [main, ''] : withThat(main, term, base.plural, known), asNoted = joinedVerbs(core), text = tagalog ? asNoted : ownerFirst(asNoted, known), rest = [more2, more0, more1].filter(Boolean).join(' '), all0 = text.split(/\s+/), low = lowOf(all0), [w = '', next = '', third = ''] = low;
    const people = base.plural && (PEOPLE.has(singular(headOf(term)).toLowerCase()) || (PROPER.test(headOf(term)) && !/^(?:Philippines|Visayas|Windows)$/.test(headOf(term))));
    const own = person(term, text, known) || (/^(?:he|she|siya) /i.test(card.meaning.trim()) && /^\p{Lu}/u.test(term) && !base.plural && ![PEOPLE, COUNT].some((all) => all.has(headOf(term).toLowerCase()))), out = { ...base, plural: base.plural && !own, rest, long: low.length, person: own || people };
    const say = (kind, said0, more) => {
      const said = kind === 'loose' && said0 === text ? asNoted : said0; // a quote has only the words of the file
      // "White blood cells: fights infection": the notes meant one of them.
      const does = /^(?:verb|past|passive)$/.test(kind) ? said.replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase()) : said, all = out.plural && /^(?:verb|be)$/.test(kind) && severalOf(term) ? forMany(does) : does;
      return { ...out, kind, said: all, ...(all !== said && { one: said }), ...more };
    };
    const did = (text.match(/\b(?:who|that|which) (\p{Ll}+)/u) || [])[1] || '';
    // "Planning: In this phase, the team lists the goals" is "In planning, the team lists the goals".
    const inThis = !tagalog && !HEADING.test(headOf(term)) && text.match(IN_THIS);
    if (inThis && isWhole(text.slice(inThis[0].length))) return say('in', withThe(text.slice(inThis[0].length), known));
    const when = text.replace(/\s*\([^()]*\b(?:1[89]|20)\d\d[a-z]?(?:, p[^()]*)?\)/g, '');
    // "A religion that began in India" is one still.
    const lives = /^an? (?:\p{L}+ ){0,3}(?:religion|language|sport|game|dance|dish|festival|holiday|martial art|tradition|belief|science) (?:that|which) (?:was (?:first )?(?:born|created|made|invented|founded|developed)|began|became)\b/iu.test(text);
    const old = !lives && ((own && ONE_NAME.has(term.toLowerCase())) || MADE_BY.test(text.slice(0, 1).toLowerCase() + text.slice(1)) || /\b(?:years?|centur(?:y|ies)|decades?) ago\b/i.test(text) || (did && (ONLY_PAST.has(did) || (/[^e]ed$/.test(did) && fromPast(did))) && (out.person || known.isName(term) || EVENTS.has(headOf(term).toLowerCase()))) || (out.person && (known.past || /^(?:the )?(?:first|last)\b/i.test(text))) || oldYear(when) || /\b(?:who|that|which) (?:was|were|led|fought|sought|wrote|founded|ruled|became|lasted|began|occurred|ended|resulted)\b/.test(text) || (EVENTS.has(headOf(term).toLowerCase()) && /\b(?:19|20)\d\d\b/.test(when)));
    // "RAM" and "Random Access Memory".
    if (/^[A-Z][A-Za-z\d/&]{1,6}$/.test(term) && /[A-Z]/.test(term.slice(1)) && (lettersOf(text, term) || lettersOf(text.replace(/\s*\([^()]*\)$/, ''), term))) return say('short', text);
    if (/^[A-Z]{2,6}$/.test(term) && text.includes(', ') && lettersOf(text.split(', ')[0], term)) return { ...say('short', text.split(', ')[0]), rest: [`It is ${withArticle(text.split(', ').slice(1).join(', '))}.`, rest].filter(Boolean).join(' ') };
    if ((own && /^["\u201c\u2018]/.test(text)) || /^["\u201c][^"\u201c\u201d]+["\u201d]$/.test(text)) return say('loose', text); // "Good model: \u201ca thread through everything\u201d"
    if (/\s(?:vs\.?|versus)\s/i.test(term) || (/^\d+ \p{Ll}/u.test(term) && base.plural) || (/\((?:until|since|from|before|after) [^()]*\d{4}\)$/i.test(term) && !DET.has(w))) return say(isWhole(text) ? 'whole' : 'loose', text); // "10 apps: 45 connections"; "Republic (until 1897)" beside a second name
    if (isDate(term) && !(/^[A-Za-z]+$/.test(term) && /^(?:(?:the|an?) )?(?:\p{L}+ )?month\b/iu.test(text))) return say('date', inside(text, known), { event: isWhole(text) ? 'whole' : 'noun' });
    if (tagalog) return say(isWholeTagalog(text) && !/^(?:ito|siya|sila)(?: ay |['\u2019]y )/i.test(card.meaning.trim()) ? 'whole' : low.length < 3 ? 'loose' : 'noun', inside(text, known).replace(/\u2026$/, ''), { old });
    if (/^\p{Ll}[\p{L} -]* (?:minus|times|plus|divided by|multiplied by) (?!an? |the |per |in |as )\p{Ll}/iu.test(text) && (!/ plus /i.test(text) || QUANTITY.test(`${term} ${text}`)) && low.length < 13 && !low.some((x) => AUX.has(x))) return say('be', `${base.plural ? 'are' : 'is'} equal to ${inside(text, known)}`);
    if (/^\p{L}[\p{L}\d\u00b2\u00b3()^*/+\u2212 -]{0,14} ?= ?[^\s=<>][^=<>]*$/u.test(text) && low.length < 12 && !/[;:?!]|\( ?=/.test(text)) return say('verb', `${base.plural ? 'have' : 'has'} the formula ${text}`, { verb: 'has' });
    const how1 = !out.person && !HEADING.test(headOf(term)) && !/[:?]$/.test(term) && !labelOf(term) && !Isk.isStatement(term) && howItIs(text);
    const dictionary = known.words || wordly(term, meaning) > 0;
    if (how1 && !dictionary && surely(term, known)) return say('be', `${base.plural ? 'are' : 'is'} ${how1}`);
    if (how1 && (dictionary || Isk.onlyHow(how1) || !NEEDS_BE.has(w))) return say('loose', text);
    if (/^(?:\S+ )?(\S+) (?:but|yet) /.test(text) && saysHow(low[low.findIndex((x) => /^(?:but|yet)$/.test(x)) - 1])) return say('loose', text); // "fast but no protection"
    if (/\u2026|[{}<>|\\=\u2190-\u21ff\ue000-\uf8ff]|_{2}|\?$|\?\?|!!/.test(text) || /[[\]{}<>=]/.test(term) || low.length < 2 || /^\W*(?:e\.?g|i\.?e|ex|from|see|vs)\b/i.test(text)) return say('loose', text);
    if (/(?:,|\s(?:while|whereas|and|or|the|an?|which|whose|because|than|including)|(?:^|[^s]|(?:^|[^a])s)\ssuch)$/.test(text) || (/\s(?:is|are|was|were|be|been)$/.test(text) && !/\b(?:who|what|which|that|where|how|than|as|something|anything|someone)\s/i.test(text))) return say('loose', `${text.replace(/,$/, '')}\u2026`); // it was cut off there
    if (/^as is\b|^how to\b|^[^,]+(?:, [^,]+)+,? etc$/i.test(text) && low.length < 9 || (/^\p{N}/u.test(w) && low.length < 7 && /^(?:per|\/)$/.test(low[2] || ''))) return say('loose', text);
    if (/^(?:what|who|how|why|whether)$/.test(w)) return say('noun', inside(text, known));
    // "Something the user knows", "someone who guides a group". "Something happens" is a sentence.
    if (/^(?:something|anything|everything|nothing|someone|somebody|anyone|everyone)$/.test(w) && next && !AUX.has(next) && !baseOf(next) && !ONLY_PAST.has(next) && !BY_ITSELF.has(fromPast(next))) return say('noun', inside(text, known), { old, bare: true });
    if (/^(?:one|two|three|many) [^,]+, (?:one|two|three|many|no|several) /i.test(text)) return say('loose', text);
    if (/^(?:\p{L}+ly|perhaps|sometimes|often|also|then|thus|hence|still|however),/iu.test(text) || (/^\p{L}+ly$/u.test(term) && !NOUN_LY.test(term))) return say('loose', text); // "Typically, this includes ..."; "Lazily: only when it is needed"
    if (/^(?:do not|don['\u2019]t|never|always|please) (?!have\b|need\b)\p{Ll}+ (?:[^.]* )?(?:it|them|you|yours?|yourself)\b/iu.test(text)) return say('loose', text); // "Phishing emails: do not open them"
    // "Plan how it is done", "have plans for emergencies": what has to be done, and never "a plan how".
    const toDo = () => `to ${text.replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}`;
    if (w === 'have' && low.length > 2 && !base.plural && !out.person && !PARTICIPLE[next] && !fromPast(next) && !/^(?:been|had|to)$/.test(next)) return say('doing', toDo());
    if (!base.plural && (/^don['\u2019]t$/.test(w) || (w === 'do' && next === 'not'))) return say('loose', text); // "Phishing: do not click unknown links"
    if (w === 'do' && !base.plural && !out.person && next && !HEADING.test(headOf(term)) && !AUX.has(next)) return say('doing', toDo()); // "Risk acceptance: do nothing"
    if (AUX.has(w)) return say(/^(?:is|are|was|were)$/.test(w) && !/^(?:is|are|was|were) (?:the|an?) /i.test(text) ? 'be' : 'verb', inside(text, known), { verb: w });
    if (NEEDS_BE.has(w) && !fromPast(w) && !PARTICIPLE[w] && (PREP.has(next) || next === 'to' || next === 'only')) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`);
    if (/^(?:first|originally|initially|formerly|previously|later)$/.test(w) && (PARTICIPLE[next] || fromPast(next)) && PREP.has(third) && !out.person) return say('passive', inside(text, known), { old: true });
    if (/ly$/.test(w) && /[^e]ed$/.test(next) && (low.length === 2 || PREP.has(third) || /^(?:and|or|according|based|depending)$/.test(third))) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`);
    if ((/ly$/.test(w) || /^(?:also|often|always|mainly|only)$/.test(w)) && baseOf(next) && !base.plural && third) return say('verb', inside(text, known), { verb: next });
    if (/^(?:usually|typically|generally|normally|commonly|often|mostly|mainly|sometimes|always|also)$/.test(w) && base.plural && VERBS.has(next) && third) return say('verb', inside(text, known), { verb: next }); // "Plants usually convert ..."
    if (/^(?:perhaps|probably|possibly|arguably|basically|essentially|simply|actually|still|also|usually|often|frequently|generally|typically|normally|commonly|sometimes|mainly|mostly|currently|originally|traditionally|technically|always)$/.test(w) && DET.has(next) && !isWhole(text)) return say('be', `${base.plural && !fromIng(term.split(' ')[0].toLowerCase()) ? 'are' : 'is'} ${inside(text, known)}`); // "perhaps the most important job"
    if (/ly$/.test(w) && DET.has(next) && third && !VERBS.has(w) && !isWhole(text)) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`); // "fundamentally the same as ..."
    if (/^used to (?:be|have|do)\b/.test(low.join(' '))) return say('past', inside(text, known));
    if (w === 'one' && next === 'or') return say('loose', text);
    if (/^under (?:the )?(?:control|supervision|influence|leadership|rule|protection|jurisdiction|command|care) of\b/i.test(text)) return say('be', `${base.plural ? 'are' : 'is'} ${inside(text, known)}`);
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
    if (w === 'to' && VERBS.has(next) && /, (?:the|an?|it|they|he|she|we|you|\p{L}+s) .*\b(?:is|are|was|were|must|can|should|will|has|have|may)\b/u.test(text)) return say('whole', text);
    if (VERBS.has(w) && !base.plural && !out.person && /^(?:who|what|which|how|where|when|whether|why)$/.test(next) && third && !(next === 'who' && /^(?:witness|suspect|volunteer|graduate|judge|guard|guide|host|cook|coach|pilot|nurse|rebel|bully|cheat)$/.test(w)) && !HEADING.test(headOf(term)) && !Isk.isStatement(term)) return say('doing', toDo());
    if (w === 'to' && VERBS.has(next)) return say('goal', inside(text, known).replace(/^to \p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())); // "to Give each ..."
    if (/^(?:you|we)$/.test(w) && !base.plural && !out.person && isWhole(text) && (IN_IT.test(headOf(term)) || /(?:ics|method|technique|approach|model|modell?ing|animation|process|procedure)$/i.test(headOf(term))) && !/\b(?:it|them|this|that)\b/i.test(text)) return say('in', withThe(text, known));
    if (/^(?:it|he|she|they|we|you|there|this|these|those|if|because|although|since|however|in|on|at|during|after|before|by|with|according|unlike|both|only|not|no)$/.test(w) && !(/^(?:no|only)$/.test(w) && isWhole(text)) && !(w === 'only' && DET.has(next)) && !(w === 'both' && isWhole(text))) return say(isWhole(text) || low.length > 7 ? 'whole' : 'loose', text);
    if (/^(?:aside from|apart from|besides|despite|instead of|rather than|other than|except|along with|based on|due to|thanks to) /i.test(text) && text.split(', ').some((x, i) => i && isWhole(x))) return say('whole', text);
    if (VERBS.has(w) && /^(?:it|them)$/.test(next)) return say('loose', text); // "Password: keep it secret"
    // A sentence that names its own term.
    // "Same number of protons but different number of neutrons" is something that it has.
    const same = text.match(/^(?:the )?(same (?:number|amount|size|shape|mass|kind|type|formula|structure|length|value|colou?r|properties|level|rate) .+)$/i);
    if (same && !out.person && !isWhole(text)) return say('verb', `${base.plural ? 'have' : 'has'} the ${same[1][0].toLowerCase()}${same[1].slice(1)}`.replace(/\bbut different (?=(?:number|amount|size|shape|mass|formula|structure|length|value|colou?r|level|rate)\b)/, 'but a different '), { verb: base.plural ? 'have' : 'has' });
    const named = term.length > 2 && Boolean(Isk.placeOf(text, term, { many: term.includes(' ') })), head = headOf(term);
    const heading = HEADING.test(head) && (!term.includes(' ') || /^(?:main|key|first|second|third|last|final|next|important|another|other|new|basic|general|learning|lesson|sample|short|additional|current|possible|common|specific|overall|central|the|its|their|our|my) /i.test(term));
    // A sentence about something else: what a law says, or what goes on in a process or an event.
    const now = /\b(?:is|are|has|have|can|must|will)\b/.test(text); // "as if it were RAM", "experts read the paper before it is published"
    const did1 = low.some((x, i) => i && !(x === 'were' && low[i - 2] === 'if') && !(now && /^(?:read|put|set|cut|let|hit|cost|spread|shut)$/.test(x)) && (ONLY_PAST.has(x) || (/ed$/.test(x) && fromPast(x) && THING.has(low[i + 1]) && !AUX.has(low[i - 1]))));
    // A part after a comma that is no part of the sentence: "could not overlap, slow devices".
    const tidy = (text.match(/, /g) || []).length > 1 || /^(?:[\p{L}-]+ ){0,2}[\p{L}-]+, (?:[\p{L}-]+ ){1,3}(?:and|or) \p{L}/u.test(text) || !/, (?!(?:the other|one|and|or|but|nor|which|who|whose|where|while|so|when|because|even|such|especially|usually|then|since|as|if|with|without|including|\p{L}+ing)\b)/u.test(text);
    const name0 = /^[\p{L}\d\s'\u2019-]+$/u.test(term) && term.split(' ').length < 5 && !/(?:ed|ing) (?:for|by|to|in|with|on|from) | (?:from|for|to|with|by|at) /.test(term) && !Isk.isStatement(term);
    const inIt = (x) => x.length > 3 && low.slice(0, 8).some((y) => y === x || (isPlural(y) && singular(y) === x && !VERBS.has(x)) || (isPlural(x) && singular(x) === y)), tight = (s) => plainly(s).replace(/ /g, '');
    const itself = term.includes(' ') && ((!/(?:ing|[ts]ion)$/i.test(head) && inIt(head.toLowerCase())) || term.toLowerCase().split(' ').filter(inIt).length > 1 || tight(text).includes(tight(term)));
    const state0 = named && !out.person && /^\p{L}+(?:ing|ed)$/u.test(term) && AUX.has(low[low.indexOf(term.toLowerCase()) - 1]) && low.length < 25;
    // "Waiting means that the process ...", "a playback attack means that ...", but a thermometer or a class means no such thing.
    const canMean = (/\b(?:effect|phenomenon|paradox|fallacy|bias)$/i.test(term) && !/\b(?:side|sound|special|visual|after|main|first|second)[ -](?:effect|phenomenon|paradox|fallacy|bias)$/i.test(term)) || (/ and /.test(term) ? term.toLowerCase().split(' and ').some((x) => low.some((y) => y.startsWith(x.split(' ').pop().slice(0, 5)))) : HAPPENING.test(head) || !(canCount(head.toLowerCase()) || /^(?:paradigm|(?:meta)?data|information|equipment|software|hardware)$/i.test(head)));
    const told = () => ((named && !state0) || low.length > 30 || out.person || /[:;]/.test(text) ? say('whole', text) : LAWS.test(head) ? say('states', withThe(text, known)) : (base.plural && !/^\p{L}+ and \p{L}+$/u.test(term)) || heading || !name0 || !tidy || /^(?:this|these|it|they|there|here)\b/i.test(text) ? say('whole', text) : HAPPENS.test(head) || (EVENTS.has(head.toLowerCase()) && did1 && !IN_SUCH.test(head)) || ((IN_IT.test(head) || (IN_SUCH.test(head) && !itself)) && !did1) ? say('in', withThe(text, known)) : did1 || itself || /\d/.test(text + term) || known.isName(head) || !canMean ? say('whole', text) : say('means', withThe(text, known)));
    // "Heart: the heart pumps blood" speaks of the heart in a sentence of its own, also where its verb could be a thing.
    const itsVerb = named && ((text.match(new RegExp(`^(?:(?:the|an?) )?${escaped(term)} (\\p{L}+) \\p{L}`, 'iu')) || [])[1] || '').toLowerCase();
    if (itsVerb && !PREP.has(itsVerb) && (AUX.has(itsVerb) || (base.plural ? VERBS.has(itsVerb) : baseOf(itsVerb)) || fromPast(itsVerb))) return say('whole', text);
    if (/^(?:most|least)$/.test(w) && next !== 'of' && low.length > 2 && !isWhole(text)) return say('noun', inside(text, known), { old, bare: true });
    if (OF_TIME.test(text) || ABOUT_IT.test(text) && ((at) => AUX.has(low[at + 2]) || (/^(?:it|he|she)$/.test(low[at + 1]) && baseOf(low[at + 2])) || (VERBS.has(low[at + 2]) && isPlural(all0[at + 1])) || (DET.has(low[at + 1]) && low.slice(at + 3, at + 5).some((x) => AUX.has(x) || baseOf(x))))(low.findIndex((x) => !/^(?:the|an?|total|average|max(?:imum)?|min(?:imum)?)$/.test(x)))) return say('noun', DET.has(w) ? inside(text, known) : `the ${inside(text, known)}`, { old });
    const [, front] = /^(?:an?|the)$/.test(w) && !tagalog && text.match(/^([^:,;.]{6,80}): (?=\p{Ll})/u) || [];
    if (front && !named && !isWhole(front) && !hasVerb(front)) return say('noun', inside(text, known), { old });
    if (DET.has(w) || /^\p{N}/u.test(w)) return isWhole(text) || (named && hasVerb(text)) ? told() : say(low.length < 3 || QUALITY.test(term) || /^\p{N}+\p{L}|^\p{N}.*\/|^[\d.]+ ?[(:]/u.test(text) ? 'loose' : 'noun', inside(text, known), { old });
    // "Rizal's first love", "people's opinion about someone": whose it is stands where an article would.
    const mine = text.match(OWNER);
    if (mine && !front && !mine[1].trim().split(' ').filter(Boolean).some((x) => { const y = x.toLowerCase(); return /^(?:and|or|&)$/.test(y) || PREP.has(y) || VERBS.has(y) || baseOf(y) || fromPast(y) || fromIng(y); })) return isWhole(text) || (named && hasVerb(text)) ? told() : say('noun', inside(text, known), { old });
    // "The breaking down of rocks" is a thing, "serenading a woman" something that is done.
    if (/ing$/.test(w) && /^(?:up|down|out|off|away|back)$/.test(next) && third === 'of') return say('noun', inside(text, known), { old, bare: true });
    if (/^\p{Lu}[\p{L}-]* (?:\p{Lu}[\p{L}-]* |of |and |the )*(?:Act|Law|Party|Movement|Organization|Association|Commission|Department|University|Agency|Administration|Bureau|Court|Constitution|Treaty|Program)$/u.test(text) && !/^\p{L}+ of /u.test(text) && !base.plural && !out.person) return say('noun', `the ${text}`, { old });
    // "Opposing argument": what it is like, and what it is.
    if ((/ing$/.test(w) && low.length === 2 && sure(next) && !isPlural(all0[1])) || (ING_NOUN.has(w) && !THING.has(next) && !/^(?:out|up|down|off|away|back|over|what|how|why|whether)$/.test(next) && !((MASS.has(next) || isPlural(all0[1] || '')) && fromIng(w) && !ING_THING.test(text)) && !base.plural && !(/^(?:ending|beginning|opening)$/.test(w) && /^(?:with|in|at|on)$/.test(next)) && !(w === 'feeling' && !PREP.has(next) && !/^(?:that|you|we|one|when|connected|associated|caused)$/.test(next)))) return say('noun', inside(text, known), { old, bare: true });
    if (/^(?:ruling|governing|leading|driving|working|living|moving|turning|opposing|surrounding|underlying|guiding|deciding|existing) (?:class|body|bodies|family|party|power|force|thing|things|organisms?|objects?|points?|principles?|factors?|idea|cause|people|area|system|tissue|cells?)(?: (?:in|of|that|which|who|for|behind|with|among)\b|$)/i.test(text) && !out.person) return say('noun', inside(text, known), { old, bare: true });
    const doing = (/ing$/.test(w) && w.length > 5 && THING.has(next) && w) || fromIng(w) || (w === 'being' && 'be') || (w === 'using' && 'use') || (/^(?:do|go)ing$/.test(w) && w.slice(0, 2));
    if (/^(?:(?:end|start|beginn)ing (?:with|in|at|on)|consisting of|depending on|belonging to|containing (?:the|an?|\p{Ll}+)|lacking (?:the|an?|\p{Ll}+)|resulting (?:from|in)|relating to) /iu.test(text) && !out.person && (canCount(singular(head).toLowerCase()) || MASS.has(head.toLowerCase()) || /^\p{Lu}{2,}$/u.test(head))) { const v = fromIng(w), does = base.plural ? v : withS(v); return say('verb', `${does}${inside(text, known).slice(w.length)}`, { verb: does }); }
    if (doing && !out.person && isWhole(text)) return told();
    if (doing && /^(?:and|or)$/.test(next) && fromIng(third) && low.length > 3) return say('doing', inside(text, known));
    if (/^(?:including|excluding|following|according|regarding|concerning|considering|during)$/.test(w)) return say('loose', text);
    if (doing && !/^(?:that|which|of|and|or|is)$/.test(next) && (DET.has(next) || PREP.has(next) || /^(?:up|out|off|down|new|more)$/.test(next) || !/^(?:that|which|of|used)$/.test(third))) return say('doing', inside(text, known), { state: /^(?:waiting|being|having|lying|lacking|remaining|staying)$/.test(w) });
    // "Separation of duties: split a task between two people", "code review: read the code": to do so, and not that it did.
    if (Object.hasOwnProperty.call(PAST, w) && PAST[w] === w && !base.plural && !out.person && !heading && (isAbstract(head) || NO_DOER.test(head)) && (THING.has(next) || MASS.has(next) || isPlural(all0[1] || ''))) return say('doing', toDo());
    const was = fromPast(w) || (/[^e]ed$/.test(w) && (THING.has(next) || out.person) ? w.replace(/e?d$/, '') : '');
    const side = w === 'left' && !THING.has(next) && !PREP.has(next); // "left side of an account"
    const deed = deedOf(term, text, all0, low, { plural: out.plural, person: out.person, heading, known });
    if (deed === 'noun') return say('noun', inside(text, known), { old, bare: true });
    if (deed === 'loose') return say('loose', text);
    if (deed) return say(deed === 'past' ? 'past' : 'passive', inside(text, known), deed === 'past' ? {} : { old: old || deed === 'passive once' });
    // "Broken bone", "stored energy", "stretched or torn ligament".
    const state = !out.person && ((was || PARTICIPLE[w]) && !EVENTS.has(headOf(term).toLowerCase()) && !Object.hasOwnProperty.call(PAST, w) && sure(next) && !isPlural(all0[1]) && (PREP.has(third) || /^(?:that|which)$/.test(third))) || (was || PARTICIPLE[w]) && low.length < 6 && !low.some((x, i) => i && (PREP.has(x) || DET.has(x))) && sure(low[low.length - 1]) && !Object.hasOwnProperty.call(PAST, w);
    if ((was || PARTICIPLE[w]) && !side && !state && !(NOUNISH.has(w) && PREP.has(next))) {
      const called = !/^called (?:for|on|upon|off) /i.test(text) && /^(?:called|known|considered|named|nicknamed|regarded|termed|dubbed|made up|composed|born)\b/i.test(text), passive = called || (PARTICIPLE[w] && !was) || ((PREP.has(next) || (/^(?:based|according|depending)$|ly$/.test(next) && (PREP.has(third) || third === 'to')) || (/^(?:notified|informed|told|asked|shown)$/.test(w) && /^(?:who|that|how|whether|what|if)$/.test(next))) && !BY_ITSELF.has(was) && !ONLY_PAST.has(w) && !/^(?:led|contributed|belonged|focused|depended|referred) (?:to|on)\b/i.test(text));
      if (passive) return say('passive', inside(text, known), { old: old || /\b(?:18|19|20)\d\d\b/.test(text) });
      // "Integrated circuits" are things, "integrated the schools" is something that was done.
      if (Object.hasOwnProperty.call(PAST, w) || out.person || THING.has(next) || (BY_ITSELF.has(was) && PREP.has(next)) || /^(?:that|and|out|up)$/.test(next) || (/^\p{Lu}/u.test(all0[1] || '') && !(LIKE_PEOPLE.test(w) && isPlural(all0[1])))) return say('past', inside(text, known));
    }
    const does = baseOf(w) || (/[^s]s$|sses$/.test(w) && THING.has(next) ? w.replace(/(ss)es$|s$/, '$1') : ''), noun = NOUNISH.has(does);
    // "Records who enters", "shows where the file is". But "guards who protect the gate", "cases where it fails".
    if (/^(?:who|whom|what|when|where|how|whether|why)$/.test(next) && third && (base.plural ? VERBS.has(w) && !does : does) && !(/^whom?$/.test(next) ? WITH_WHO : WITH_WHERE).test(does || w)) return say('verb', inside(text, known), { verb: w });
    // "Processes have dependencies": more than one process, and a verb of their own.
    if (noun && !/^(?:help|let)$/.test(does) && (AUX.has(next) || (VERBS.has(next) && !NOUNISH.has(next)))) return say('whole', text);
    // "Operates on", "packages and ships proteins", "blocks unauthorized access".
    if (does && /^(?:and|or)$/.test(third) && VERBS.has(next) && VERBS.has(low[3]) && isWhole(text)) return told(); // "rules permit or restrict traffic"
    // "Spreads without user action", "runs in the background", "scans for viruses".
    if ((base.plural ? VERBS.has(w) : does && noun) && /^(?:up|down|out|off|away)$/.test(next) && third && !PREP.has(third) && !/^(?:that|which|and|or|is|are)$/.test(third)) return say('verb', inside(text, known), { verb: w });
    const goes = !out.person && low.length > 2 && RUNS.has(base.plural ? w : does) && ((PREP.has(next) && !/^(?:of|by|against)$/.test(next) && !(/^works?$/.test(w) && (MASS.has(head.toLowerCase()) || isAbstract(head)))) || /^(?:as|alone|together|itself|themselves|back|again|away|automatically|fast|faster|\p{L}+ly)$/u.test(next));
    if (goes && (base.plural ? VERBS.has(w) : noun)) return say('verb', inside(text, known), { verb: w });
    if (does && !base.plural && ((!noun && !/^(?:means|leaves|lives|needs|wants)$/.test(w) && !(/^(?:and|or)$/.test(next) && !baseOf(third))) || (/^(?:and|or)$/.test(next) && baseOf(third) && low[3] && !PREP.has(low[3])) || (/[^e]ed$/.test(next) && third && !PREP.has(third)))) return say('verb', inside(text, known), { verb: w });
    if (does && !(/^works (?:in|on|by) /i.test(text) && (MASS.has(head.toLowerCase()) || isAbstract(head) || /ture$/.test(head))) && (LINKED.test(text) || THING.has(next) || !(PREP.has(next) || (noun ? /^(?:that|which|who|whose)$/ : /^(?:whose)$/).test(next) || /^(?:and|or|are|is|used|made|called)$/.test(next) || /(?:ing|ed)$/.test(next) || (noun && ((PARTICIPLE[next] && (next !== 'known' || PREP.has(third))) || (/^(?:paid|sold|sent|kept|held|lost|won|left|bought|built|brought|taught|told|spent|caught)$/.test(next) && (PREP.has(third) || !third))))))) return say('verb', inside(text, known), { verb: w });
    if (/^(?:stand for|result in|lead to|act as|serve as) /i.test(text) && !out.person && !heading) { const v = base.plural ? w : withS(w); return say('verb', `${v}${inside(text, known).slice(w.length)}`, { verb: v }); }
    // "Goals of Psychology: describe, explain and predict behavior".
    if (VERBS.has(w) && /^(?:goals?|aims?|objectives?|purposes?|functions?|roles?|uses?|dut(?:y|ies)|tasks?|responsibilit(?:y|ies)|steps?|missions?)$/i.test(headOf(term)) && !PREP.has(next) && !/^(?:that|which|who)$/.test(next)) return say('aim', inside(text, known));
    // "Release energy from food", said of mitochondria: one energy cannot be what they are.
    if (low.slice(1, 5).some((x, i) => baseOf(x) && isPlural(all0[i]) && !isPlural(`${baseOf(x)}`) && !PREP.has(low[i]) && low[i + 2] && !PREP.has(low[i + 2]) && !/^(?:and|or|that|which|of|to|are|is|used)$/.test(low[i + 2]) && /^(?:pulls|pushes|takes|gives|makes|gets|keeps|sends|uses|runs|has)$/.test(x)) && !base.plural) return say('loose', text);
    if (NOUNISH.has(w) && base.plural && !/^\p{Lu}\d*$|^\d/u.test(all0[1] || '') && third !== 'of' && !PREP.has(next) && !/^(?:that|which|who|and|or|is|are|to|used)$/.test(next) && !/(?:ing|ed)$/.test(next)) {
      const end = low.findIndex((x, i) => i && (PREP.has(x) || /^(?:that|which|who|and|or|to)$/.test(x)));
      if (DOES.has(w) || !isPlural(all0[(end < 0 ? low.length : end) - 1])) return say('verb', inside(text, known), { verb: w });
    }
    if (VERBS.has(w) && base.plural && /^(?:and|or)$/.test(next) && VERBS.has(third) && low[3] && !PREP.has(low[3])) return say('verb', inside(text, known), { verb: w });
    // "Planning phase: define the goals of the project": what it is for.
    const little = WITH_LITTLE.test(text), aDeed = VERBS.has(w) && !base.plural && !out.person && !heading && low.length > 1 && !isWhole(text) && !(ADJECTIVE.has(w) && !THING.has(next)) && (little || TIMES.test(next) || (!PREP.has(next) && !/^(?:that|which|who|is|are)$/.test(next) && (THING.has(next) || !NOUNISH.has(w) || MASS.has(next) || isPlural(all0[1] || '') || /^\d/.test(next) || /^(?:every|each|when|if|until|regularly|often|twice|daily|weekly|monthly|immediately|first)$/.test(third) || (/^(?:and|or)$/.test(next) && VERBS.has(third) && low[3] && !PREP.has(low[3])))));
    if (aDeed && term.includes(' ') && /^[\p{L}\s'\u2019-]+$/u.test(term) && /^(?:phase|stage|step|task|sprint|meeting)$/i.test(head)) { const doing = doingIt(toDo()), order = /^(?:the )?(?:first|second|third|fourth|fifth|next|last|final|main|key) /i.test(term); if (doing || order) return say('be', order ? `is ${toDo()}` : `is for ${inside(doing, known)}`); }
    if (aDeed && (NO_DOER.test(head) || ((little || TIMES.test(next)) && isAbstract(head)))) return say('doing', toDo());
    // "Open design: assume your enemy knows your design": what the reader has to do. "Look at" is never "a look".
    const goesWith = GOES_WITH.test(text), sureVerb = goesWith && (!NOUNISH.has(w) || /^(?:look|focus)$/.test(w));
    if (VERBS.has(w) && !base.plural && (isAbstract(headOf(term)) || /\byours?\b|\byou\b/i.test(text)) && (THING.has(next) || !NOUNISH.has(w) || sureVerb) && low.length > 2 && !out.person && !(ADJECTIVE.has(w) && !THING.has(next)) && (!PREP.has(next) || sureVerb) && !heading) return say('doing', `to ${inside(text, known).replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}`);
    if (VERBS.has(w) && base.plural && (goesWith || LINKED.test(text) || THING.has(next) || (MASS.has(next) && COUNT.has(singular(head).toLowerCase()) && low.length < 9) || (!NOUNISH.has(w) && !PREP.has(next) && !/^(?:that|which|who|and|or)$/.test(next)))) return say('verb', inside(text, known), { verb: w });
    // "Liver: produce bile and store sugar": notes leave out the s.
    if (VERBS.has(w) && !base.plural && !fromIng(term.split(' ')[0].toLowerCase()) && (THING.has(next) || !NOUNISH.has(w) || MASS.has(next) || isPlural(all0[1] || '')) && low.length > 1 && low.length < 16 && !out.person && !PREP.has(next) && !/^\p{Lu}\S* \p{Lu}/u.test(text) && (!ADJECTIVE.has(w) || THING.has(next)) && (canCount(head.toLowerCase()) || UNIQUE.has(head.toLowerCase()) || MASS.has(head.toLowerCase())) && !VERBS.has(term.toLowerCase()) && !HEADING.test(head) && !DEEDS.test(head) && !isWhole(text)) return say('verb', `${withS(w)}${inside(text, known).slice(w.length)}`.replace(/(,| and| or) (\p{Ll}+)(?= (\p{L}+))/gu, (m, join, v, on) => (VERBS.has(v) && (!NOUNISH.has(v) || !(PREP.has(on) || AUX.has(on) || /^(?:and|or|that|which)$/.test(on))) ? `${join} ${withS(v)}` : m)), { verb: withS(w) });
    if (!VERBS.has(w) && !PREP.has(w) && /^(?:an?|the|its|their|your)$/.test(next) && /^\p{L}{3,}$/u.test(w) && !/^(?:all|both|half|such|many|quite|rather|just|even|ing)$|(?:ly|ing|ed)$/.test(w) && !base.plural && !out.person && !heading && isAbstract(head) && !isWhole(text)) return say('doing', `to ${inside(text, known).replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}`);
    if (low.length > 2 && !out.person && /^\p{Lu}/u.test(text) && FIRST_NAMES.has(w) && baseOf(next)) return told(); // "Trudy poses as Alice"
    if (low.length > 2 && !out.person && (known.isName(all0[0]) || /^[A-Z]{2,5}$/.test(all0[0])) && baseOf(next) && !PREP.has(third) && (!NOUNISH.has(baseOf(next)) || THING.has(third) || /^\p{Lu}/u.test(all0[2]) || third === 'as')) return told();
    if (isWhole(text) || (named && hasVerb(text))) return told();
    // "Father of the Philippine Revolution" is said like a name.
    if (out.person && /^(?:the )?\p{Lu}\p{Ll}+ of (?:the )?\p{Lu}/u.test(text)) return say('noun', text, { old, bare: true });
    if (out.person && low.length < 5 && PEOPLE.has(low[low.length - 1]) && !VERBS.has(w)) return say('noun', inside(text, known), { old, bare: true });
    // What stands in brackets says nothing about the form: "tangible commodities (e.g. furniture) that help the service".
    const flat = /\([^()]*\) \p{Ll}/u.test(text) ? text.replace(/\s*\([^()]*\)/g, '') : text, flat0 = flat.split(/\s+/);
    const order = /^\p{L}+$/u.test(term) && VERBS.has(term.toLowerCase()) && !NOUNISH.has(term.toLowerCase()) && !ADJECTIVE.has(term.toLowerCase()) && !isThingWord(term.toLowerCase()); // "Define: asset(s) at risk"
    return isThing(flat, flat0, flat === text ? low : flat0.map((w) => w.toLowerCase().replace(/^\W+|[^\p{L}\p{N}]+$/gu, '')), out.plural) && !QUALITY.test(term) && !order ? say('noun', inside(text, known), { old, bare: true }) : say('loose', text);
  }
  /** Is a meaning without an article certainly the name of a thing: "movement of water", "internal abilities that help"? */
  // Words that tell how something is, and are verbs too: "cool wind", "clean water".
  const ADJECTIVE = words('cool warm dry clean clear slow open close direct correct free complete separate present own live lower empty equal double secure smooth perfect humble narrow');
  /** Is this word certainly the name of something: "cell", "software", "particle"? */
  const sure = (w) => (canCount(singular(w)) || MASS.has(w) || PEOPLE.has(singular(w))) && !/^(?:principle|experiment|search|attack|effect|example|use|test|work|time|motion|power|control|help|care|support|mean|other|better|after|under|over|never|ever|however|either|neither|together|rather)$/.test(w);
  const NOUN_LY = /^(?:(?:mono|oligo|duo)?poly|monopoly|oligopoly|duopoly|family|assembly|anomaly|supply|reply|italy|sicily|july|butterfly|fly|ally|rally|bully|jelly|belly|lily|gully|homily|folly|tally|melancholy|homopoly)$/i;
  function isThing(text, all, low, plural) {
    const end = low.findIndex((w, i) => i && (PREP.has(w) || /^(?:that|which|who|whose|why|how|used|to|made|as|but|being|covered|containing|consisting|using)$/.test(w) || (i === low.length - 1 && i > 1 && /[^e]ed$/.test(w) && fromPast(w) && !VERBS.has(w)) || ((PARTICIPLE[w] || /[^e]ed$/.test(w) || fromPast(w) || fromIng(w)) && (PREP.has(low[i + 1]) || low[i + 1] === 'to' || (/^(?:only|mainly|mostly|usually|also|directly)$/.test(low[i + 1]) && PREP.has(low[i + 2])))))), start = low.slice(0, end);
    // "CPU used, clock time since the start, time limits": more than one thing, one after the other.
    if (!/ (?:that|which|who|whose|where) /.test(text) && (text.replace(/\([^()]*\)/g, '').match(/, (?!(?:and|or|such|including|especially|usually|like|also)\b)/g) || []).length > 1) return false;
    // "Nerve cell", "permanent memory", "educated guess": short, and the last word is the name of something.
    if (end < 0 && low.length > 1 && low.length < 6 && sure(low[low.length - 1]) && !/[,;:/]|\s[\u2013\u2014-]\s|^\W|\d/.test(text) && !low.some((w) => PREP.has(w) || DET.has(w) || AUX.has(w) || /^(?:and|or|not|no)$/.test(w)) && !(VERBS.has(low[0]) && !NOUNISH.has(low[0]) && !ADJECTIVE.has(low[0])) && !baseOf(low[0]) && isPlural(all[all.length - 1]) === plural) return true;
    if (low.length === 2 && !plural && /(?:tion|sion|ment|ness|ity|ance|ence|ism|ship)$/.test(low[1]) && !VERBS.has(low[0]) && !/ed$/.test(low[0]) && (HOW.test(low[0]) || ADJECTIVE.has(low[0]) || /(?:al|ic|ive|ous|ary|ar|ent|ant)$/.test(low[0]))) return true;
    if (low.length === 4 && /^(?:and|or)$/.test(low[1]) && /(?:ed|en|rn)$/.test(low[0]) && /(?:ed|en|rn)$/.test(low[2]) && sure(low[3])) return true;
    if (low.length < 6 && /^(?:in|out|on|off)$/.test(low[low.length - 1])) return false; // "last in, first out"
    // "Time and place of a story", "push or pull on an object".
    if (end === 3 && /^(?:and|or)$/.test(low[1]) && low.length > 4 && !plural && !isPlural(all[0]) && !isPlural(all[2]) && [low[0], low[2]].every((w) => (!VERBS.has(w) || NOUNISH.has(w)) && !/(?:ed|ly|ing)$/.test(w) && !HOW.test(w))) return true;
    if (end > 2 && end < 8 && /^(?:that|which|used)$/.test(low[end]) && start.filter((w) => /^(?:and|or)$/.test(w)).length === 1 && sure(low[end - 1]) && sure(low[start.findIndex((w) => /^(?:and|or)$/.test(w)) - 1] || '') && !VERBS.has(low[0]) && (!plural || (isPlural(all[end - 1]) && isPlural(all[start.findIndex((w) => /^(?:and|or)$/.test(w)) - 1])))) return true;
    if (low.length < 3 || end < 1 || end > 7 || /^[\d\W]/.test(text) || /\s[\u2013\u2014-]\s|\//.test(text) || /[,;:]/.test(all.slice(0, end).join(' ')) || start.some((w) => /^(?:and|or|not|no)$/.test(w))) return false;
    // "Load jobs into memory", "keep track of", "reduce setup time by": something to do.
    if (VERBS.has(low[0]) && !(ADJECTIVE.has(low[0]) && end > 1 && sure(low[end - 1])) && (!NOUNISH.has(low[0]) || THING.has(low[1]) || (end > 1 && (isPlural(all[1]) || PREP.has(low[1]))))) return false;
    if (VERBS.has(low[0]) && /^(?:off|on|up|out|down|over|away|back)$/.test(low[1])) return false; // "turn off interrupts"
    if (/^(?:track|monitor|check|copy|change|move|filter|report|transfer|request)$/.test(low[0]) && /^(?:status|state|data|information|traffic|access|memory)$/.test(low[1]) && end === 2) return false; // "track status of every connection"
    if (/ly$/.test(low[end - 1]) || (PREP.has(low[0]) && !/^(?:outside|inside|near|past|under|over|above)$/.test(low[0]))) return false;
    // One performance overhead cannot be what "detriments" are.
    const many = isPlural(all[end - 1]);
    // "Powerhouse of the cell": there is one, also of many.
    if (plural && !many && low[end] === 'of' && (low[end + 1] === 'the' || WITH_THE.test(text)) && !VERBS.has(low[0])) return true;
    return many === plural || (MASS.has(low[end - 1]) && (!plural || /^(?:equipment|hardware|software|information|data|money|evidence|work|literature|music|property|land|food|fuel|personnel|staff)$/.test(low[end - 1]))) || (plural ? /^(?:set|series|group|collection|class|kind|type|form|body|family|part|number|list|pair)$/.test(low[end - 1]) : !/^(?:instances?|examples?)$/.test(low[end - 1]) && !many) || (many && !plural);
  }
  /** "Focuses on the mind, uses introspection" -> "focuses on the mind and uses introspection". */
  function joinedVerbs(text) {
    const at = text.lastIndexOf(', '), next = (text.slice(at + 2).match(/^\p{Ll}+/u) || [''])[0], first = (text.match(/^\p{L}+/u) || [''])[0].toLowerCase();
    return at > 0 && text.indexOf(', ') === at && baseOf(next) && baseOf(first) && !NOUNISH.has(baseOf(next)) || (at > 0 && text.indexOf(', ') === at && next === 'uses' && baseOf(first)) ? `${text.slice(0, at)} and ${text.slice(at + 2)}` : text;
  }
  const isWholeTagalog = (s) => /\say\s/i.test(s) || /^(?:si|sina|noong|nang|dahil|kung|sa)\s/i.test(s) || /^(?:na|ma|pa|i|um|mag|nag)\p{L}{3,} ang\s/iu.test(s); // "Naipamamalas ang kakayahan"

  const PRODUCT = /^(?:Windows|Microsoft|Google|Apple|Android|Oracle|Adobe|Amazon|Azure|Visual|Active|Cisco|Ubuntu|Debian|Fedora|Power)$/; // "Windows Server", "Google Drive"
  const CLASSES = words('movement process system project program research method cell body lesson study society market company product computer language culture community team group plan act law party family school teacher student');
  /** Do the first letters of these words make this short name? */
  function lettersOf(text, term) {
    const all = text.split(/[\s/-]+/).filter(Boolean), letters = term.replace(/[^A-Za-z]/g, '').toUpperCase(), big = all.filter((w) => !PREP.has(w.toLowerCase()) && !/^(?:and|the|a|an|or|to|&)$/i.test(w));
    // "Deoxyribonucleic acid" gives DNA: letters from inside its words too, in their order.
    const from = (w, i) => { if (w === all.length) return i === letters.length; const word = all[w].toUpperCase(); if (word[0] !== letters[i]) return false; for (let k = i + 1, at = 1; ; k++) { if (from(w + 1, k)) return true; at = word.indexOf(letters[k] || '\u0000', at) + 1; if (!at) return false; } };
    return all.length < 9 && ([all, big].some((list) => list.map((w) => w.replace(/^\p{Ll}(?=\p{Lu})/u, '')[0].toUpperCase()).join('') === letters) || (all.length > 1 && all.length < letters.length && letters.length < 6 && text.length > 14 && from(0, 0)));
  }

  const NUMBERED = /^(?:the |mga )?(?:\d+|two|three|four|five|six|seven|eight|nine|ten|main|major|basic|principal|only) /i, OPEN = /^(?:examples?|applications?|systems|tools|devices|instruments|materials|resources|languages|databases|algorithms|protocols|services|standards|diseases|novels|works|writers|leaders|heroes)$/i;
  /** What the items of a list are: "Stages of Mitosis" -> one is a "stage of mitosis". `open`: there are more of them than the notes name. */
  function classOf(term0, known) {
    const about = term0.match(/^(.+?)(?: \([^()]*\d[^()]*\))? \(((?:\p{Ll}+ ){0,3}\p{Ll}+)\)$/u), term = about && isPlural(about[2].split(' ').pop()) && (!about[2].includes(' ') || labelOf(term0)) ? `${about[2]} of ${termInside(about[1], known)}` : term0;
    const m = term.replace(/\s*\([^)]*\)\s*$/, '').match(/^(?:the |mga )?(?:(?:\d+|two|three|four|five|six|seven|eight|nine|ten|different|multiple|several|various|many|some) )*(.+)$/i), core = m ? m[1] : term;
    const cut = core.match(/^(.+?)(\s(?:of|in|for|to|on|from|used)\s.+)?$/i), head = cut[1].split(' '), last = head[head.length - 1], many = isPlural(last) && !/^(?:causes and effects)$/i.test(core);
    if (!many || head.some((w, i) => i && PREP.has(w.toLowerCase()))) return { of: null };
    // A word for many things is no name, whatever its capitals say: "Stages of Mitosis" are "stages of mitosis".
    const lower = (w) => (/^\p{Lu}\p{Ll}+$/u.test(w) && !/^\p{Lu}s$/u.test(w) && !known.isName(w) && !PROPER.test(w) ? w.toLowerCase() : w), small = (s) => (s ? s.trim().split(' ').map((w) => (w.includes('-') ? w.split('-').map(lower).join('-') : lower(w))).join(' ') : ''), small1 = (w) => isPlural(w) || known.small.has(w.toLowerCase()) || PREP.has(w.toLowerCase()) || DET.has(w.toLowerCase()) || (ABSTRACT.test(w) && w.length > 5) || CLASSES.has(w.toLowerCase()), later = (x) => x.split(' ').map((w, i, all) => (i && /^\p{Lu}/u.test(w) && PRODUCT.test(all[i - 1]) ? w : small1(w) || (/(?:al|ive|ous|ary|able|ible|ful|less)$/.test(w) && all[i + 1] && small1(all[i + 1]) && !/^\p{Lu}/u.test(lower(all[i + 1]))) ? lower(w) : w)).join(' '), common = (w) => (/^\p{Lu}\p{Ll}{2,}$/u.test(w) && !PROPER.test(w) ? w.toLowerCase() : small(w)), one = [...head.slice(0, -1).map((w) => small(w)), singular(common(last))].join(' '), tail = cut[2] ? ` ${cut[2].trim().replace(/^(\S+)\s+(.+)$/, (_, p, x) => `${p.toLowerCase()} ${later(x)}`)}` : '';
    return { of: { one, many: `${[...head.slice(0, -1).map(small), common(last)].join(' ')}`, tail, head: singular(common(last)), open: !NUMBERED.test(term) && (OPEN.test(last) || !KINDS.has(last.toLowerCase())), ordered: /^(?:steps?|stages?|phases?|procedures?|sequence|levels?|cycles?|generations?|periods?|eras?|hakbang|yugto|antas)$/i.test(last) } };
  }

  /* ------------------------------------------------------------------ */
  /* Sentences                                                            */
  /* ------------------------------------------------------------------ */

  /** An item of a list inside a sentence: "Project Report" is written small as a whole, or not at all. */
  const itemInside = Isk.itemInside = (s, known = NOTHING) => (/^\p{Lu}\S* (?:(?:of|the|and|for|in|to|on|with|an?) )*\p{Lu}\p{Ll}/u.test(s) ? termInside(s, known) : inside(s, known));

  /* "Functions of the skin: protects the body; regulates temperature" */

  // How something is, or what it does ...
  const SIDES = /^(?:advantages?|disadvantages?|strengths?|weakness(?:es)?|benefits?|limitations?|pros|cons|drawbacks?|merits|demerits|characteristics?|features?|properties|qualities|traits|downsides?|problems?|issues?|risks?|dangers?|effects?|importance)$/;
  // ... and what it is there for.
  const ROLES = /^(?:functions?|roles?|uses?|purposes?|tasks?|duties|responsibilit(?:y|ies)|jobs?|goals?|aims?|objectives?)$/;
  /** "Advantages of a LAN", "LAN (advantages)": { head: 'advantages', of: 'a LAN', how: true, many: is it said of more than one? }, or null. */
  function sided(term) {
    const label = labelOf(term), m = label ? ['', label[1], label[0]] : term.match(/^(?:the |its )?(?:[\p{L}\d]+ ){0,3}?(\p{L}+)(?: of (.+))?$/iu);
    if (!m) return null;
    const head = m[1].split(' ').pop().toLowerCase(), of = m[2] || '', how = SIDES.test(head), last = headOf(of);
    return (how && of) || ROLES.test(head) ? { head, of, how, many: / and /.test(of) || isPlural(last) || PEOPLE.has(singular(last).toLowerCase()) } : null;
  }
  Isk.isSided = (term) => Boolean(sided(term) || sideAlone(term));
  /** "Advantages" alone, where a lesson is about one thing. */
  const sideAlone = (term) => { const m = term.match(/^(?:(?:the|its|some|main|key|common|major|possible) )*(\p{L}+)$/iu), head = m && m[1].toLowerCase(); return head && SIDES.test(head) && head !== 'importance' ? { head, of: '', how: true, many: false } : null; };
  // "The Waterfall Model", "the Star Topology": names of one certain thing.
  const ONE_SUCH = /^(?:model|topology|method|approach|technique|framework|architecture|algorithm|theory|law|principle|effect|cycle|system|diagram|chart|strategy|pattern|theorem|rule|test|protocol|standard|style)$/;
  /** What advantages, functions and the like belong to, as it stands behind "of": "a firewall", "knowledge", "LAN". */
  Isk.ofWhat = ([thing, label], known = NOTHING) => {
    const name = termInside(thing, known), last = headOf(name).toLowerCase();
    if (/^\p{Lu}[^'\u2019]* [^'\u2019]+$/u.test(name) && ONE_SUCH.test(last)) return `the ${name}`;
    return /^(?:(?:dis)?advantages?|strengths?|weakness(?:es)?|features?|characteristics?|functions?|purposes?|goals?|aims?|importance|parts?|uses?|benefits?|limitations?|components?|pros|cons|drawbacks?|duties|responsibilities|roles?|tasks?|risks?)$/.test(label) && !/\p{Lu}| (?:of|in|on|for|with|and) /u.test(name) && !isPlural(last) && canCount(last) && !MASS.has(last) ? `${an(name)} ${name}` : name;
  };
  /** Does an item of a list say how something is or what it does ("cheap", "needs more cable"), and is no thing? */
  Isk.isPhrase = (item) => Isk.formOf(item) !== 'thing';
  /** 'how' something is, what it 'does', something to do ('deed') or a 'thing'. */
  Isk.formOf = (item) => formOf(item.trim().replace(/[.\s]+$/, ''));
  /** What a remark looks like next to others, for the choices of a question. Finer than `formOf`: a whole sentence ("Sender must wait") and "to …" or "for …" are apart. */
  Isk.shapeOf = (item) => {
    const s = item.trim().replace(/[.\s]+$/, '').replace(/^(?:also|then|usually|often|only|always|never|mostly|commonly|typically|automatically|quickly|easily) (?=\p{L}+ )/iu, ''), form = formOf(s);
    const two = (s.toLowerCase().match(/^(\p{Ll}{3,}s) (?:and|or) (\p{Ll}{3,}s) /u) || []).slice(1).map(baseOf);
    return form !== 'thing' ? form : two.length && two.every(Boolean) && !two.every((w) => NOUNISH.has(w)) ? 'does' : /^(?:to|for|in|on|by|with|from|at) /i.test(s) ? 'part' : isWhole(item) ? 'whole' : 'thing';
  };

  // After these a quality goes on: "easy to install", "faster than a hub".
  const GOES_ON = /^(?:to|for|of|on|in|with|than|and|or|but|at|as|by|from|when|if|because|against|during|under|even|only|enough|between|through|without|within|across|inside|outside|any(?:where|time)|everywhere|online|offline)$/;
  const MORE_HOW = words('tiring exhausting boring interesting exciting confusing surprising demanding challenging rewarding promising frustrating annoying noisy messy tricky handy crowded empty secret resistant tolerant dependent independent consistent persistent efficient inefficient convenient inconvenient transparent redundant relevant permanent convergent accurate inaccurate robust complex private global local digital natural central minimal optimal formal informal social vital essential special normal legal illegal unusual general universal national physical logical practical critical technical electrical mechanical honest odorless inexpensive cheaper faster slower easier harder safer simpler better worse larger smaller stronger weaker longer shorter secure insecure mature immature obsolete precise concise moderate opaque unique diverse adverse intense sparse severe immense sincere humane obscure pure rare scarce vague vast rigid stiff blunt pale broad steep loose tight tender crisp moist damp arid mild harsh gentle idle weary sleepy unaware afraid eager keen willing reluctant hollow bare fancy neat tidy foul fresh stale rotten ripe bland distinct distant adjacent recent sudden abrupt rapid swift brief steady sturdy dull translucent apparent evident subtle certain uncertain sure wrong exact approximate invalid unfair bold timid shy modest arrogant selfish greedy cruel hostile impatient diligent stupid crazy glad upset lonely ultimate abundant ample vacant genuine fake bogus nimble clumsy awkward intricate elaborate thorough profound healthy unhealthy');
  const NO_HOW = /(?:topic|music|traffic|logic|public|fabric|metric|clinic|arithmetic|graphic|characteristic|statistic|critic|mechanic|speed|need|seed|feed|bed|shed|breed|weed|deed|creed|hundred|(?:^|-|time|vege|cons|turn|work)table|(?:^|-)cable|variable|vegetable|motive|archive|drive|objective|perspective|alternative|executive|native|relative|initiative|incentive|adjective|fish|dish|handful|ly)$/i;
  /** "Easy to install", "not secure", "simple and fast", "owned by one company": how something is. */
  const DONE = /^(?:written|built|worn|held|kept|sold|sent|taught|grown|drawn|driven|chosen|given|taken|seen|shown|spoken|hidden|bought|brought|caught|led|done|lost|paid|bound|laid|born)$/i;
  // "Time consuming for artists", "cost-effective", "error prone": two words that say how something is.
  const TWO_WORDS = /^((?:(?:very|highly|extremely|quite|more|less|too|not|also) )*)(?:time|labou?r|cost|user|error|energy|power|platform|resource|space|memory|fault|water|fire|eco|budget|beginner|capital|hardware|software|vendor|language|device)[- ](?:consuming|intensive|effective|friendly|prone|efficient|independent|dependent|tolerant|resistant|proof|saving|specific)(?=$|[ ,])/iu;
  function isHow(s0) {
    const s = s0.replace(TWO_WORDS, '$1effective'), m = s.match(/^(?:(?:very|highly|extremely|quite|relatively|usually|often|mostly|more|less|too|not|always|generally|fairly|also|so|completely|fully|easily|widely|commonly|well) )*([\p{L}-]+)(?:,? (\S+))?/iu);
    return Boolean(m) && !/[:;?!=]/.test(s) && (HOW.test(m[1].toLowerCase()) || ADJECTIVE.has(m[1].toLowerCase()) || NEEDS_BE.has(m[1].toLowerCase()) || MORE_HOW.has(m[1].toLowerCase()) || (m[2] && DONE.test(m[1]))) && !NO_HOW.test(m[1]) && (!m[2] || GOES_ON.test(m[2].toLowerCase()));
  }
  // "Systems analysis", "sales report": no verbs.
  const S_NOUN = /^(?:systems|sales|goods|arts|sports|savings|operations|communications|news|resources|services|species|series|means|others|results|terms|times|parts|types|points|lines|units|files|users|messages|programs|models|records|documents|images|sounds|colou?rs)$/;
  /** An item of such a list: 'how' something is, what it 'does', something to do ('deed'), or a 'thing'. */
  function formOf(s) {
    const [w = '', next = '', third = ''] = s.toLowerCase().split(/[\s,]+/), root = baseOf(w);
    if (AUX.has(w) || /^(?:looks|feels|sounds|seems|becomes|remains|stays) (?:like |(?:more|less|very|too|quite) )?(?!of\b|and\b|or\b|from\b)\p{L}+$/iu.test(s)) return 'does';
    if (isHow(s) || saysHow(s)) return 'how';
    if (root && !next) return NOUNISH.has(root) ? 'thing' : 'does';
    if (root && !/^(?:and|or|of|that|which|who)$/.test(next) && !AUX.has(next) && (!NOUNISH.has(root) || THING.has(next) || DET.has(next) || /^(?:less|much|little|offline|online|well|easily|quickly|slowly)$/.test(next) || LINKED.test(s) || (/^(?:works|runs|acts|lasts|stays|starts|stops|fits|helps)$/.test(w) && PREP.has(next)) || (!S_NOUN.test(w) && !PREP.has(next) && third && (!/(?:ing|ed)$/.test(next) || (/ed$/.test(next) && !PREP.has(third) && !/ly$/.test(third)))) || (!S_NOUN.test(w) && !third && isPlural(next)))) return 'does';
    if (root && /^(?:saves|needs|requires|uses|costs|takes|makes|gives|wastes|gets|keeps|allows|provides|supports|offers|lacks|handles|works|runs) (?!of\b|and\b|or\b|analys[ie]s|assessments?|statements?|surveys?|cases?|centers?|benefits?)\p{Ll}/iu.test(s)) return 'does';
    if (isDeed(s) || (VERBS.has(w) && ((/^(?:up|down|out|off|away)$/.test(next) && third) || /^(?:it|them|him|her|us|yourself|yourselves)$/.test(next)))) return 'deed';
    // "Brainstorm the ideas": what else would stand before "the"?
    if (/^(?:the|an?|their|its|your|all|each|every)$/.test(next) && third && /^\p{L}{4,}$/u.test(w) && !isPlural(w) && !PREP.has(w) && !DET.has(w) && !/ly$|^(?:some|any|every|no)(?:thing|one|body)$|^(?:such|both|half|only|even|just|because|than|like|unlike|once|twice|quite|rather|many|also|then|what|when|where|while|which|whose|that|since|until|though|although|unless|whether|whenever|wherever|people|here|there)$/.test(w)) return 'deed';
    return 'thing';
  }
  /** Between "store data" and "print reports", "process data" and "test again" are something to do too. "Heat regulation" is not. */
  function maybeDeed(s) {
    const all = s.toLowerCase().split(/[\s,]+/), [w, next = ''] = all, end = all[all.length - 1];
    if (/^(?:that|if|whether|how|what|which|who)$/.test(next) && VERBS.has(w) && !isPlural(w)) return 'deed'; // "check that everything works"
    if (!next || PREP.has(next) || /^(?:and|or|that|which|is|are)$/.test(next) || !(isPlural(next) || isPlural(end) || /ly$|^(?:again|often|well|together|daily|online)$/.test(end) || (MASS.has(end) && !isAbstract(end) && !VERBS.has(end)))) return '';
    return VERBS.has(w) && !isPlural(w) ? 'deed' : baseOf(w) && !S_NOUN.test(w) ? 'does' : '';
  }
  // "No need for a server", "fewer connections", "lack of standards": there is such a thing. "Low cost", "limited range": it has that.
  const THERE_IS = /^(?:no|less|fewer|more|little|few|too (?:much|many|few|little)|only (?:one|two|three|a)|better use of) \p{Ll}/u, THERE_IS_A = /^(?:(?:high|higher|low|lower|big|great|constant) )?(?:lack|loss|risk|danger|chance|possibility|shortage|waste|absence|single point) of /, OFTEN = /^((?:only|also|usually|often|sometimes|always|never|easily|quickly|automatically) )(?=\p{Ll}+s )/u;
  const IT_HAS = /^(?:(?:very|relatively) )?(?:low|high|good|better|poor|slow|limited|unlimited|short|shorter|long|longer|large|larger|small|smaller|wide|wider) (?:\p{Ll}+ ){0,2}(?:(cost|price|speed|range|capacity|resolution|life|lifespan|structure|design|interface|size|weight)|costs|performance|quality|security|bandwidth|latency|accuracy|reliability|availability|maintenance|scalability|flexibility|efficiency|productivity|complexity|mobility|coverage|throughput|consumption|usage|memory|storage|power)$/u;
  const YOU_DO = /^(?:pay|choose|get|earn|buy|decide) (?:only|less|more|for|the|an?|your|what|when|better|who|how)\b/;
  const pointOf = (s) => (THERE_IS.test(s) || THERE_IS_A.test(s) ? 'there' : IT_HAS.test(s) ? 'has' : YOU_DO.test(s) ? 'you' : '');
  /**
   * "The advantages of a LAN are that it is cheap and saves time, and that one printer serves the whole office", "the functions
   * of the skin are to protect the body and regulate temperature". '' where the items do not go together like this, null for a
   * list of things, or any other one.
   */
  function sideClause(a, known) {
    const side = !a.tagalog && (sided(a.term) || sideAlone(a.term));
    if (!side || a.items.some((s) => /[?:=]|[.!] \p{Lu}/u.test(s))) return null;
    const plain = a.items.map((s) => s.trim().replace(/[.\s]+$/, '')), whole = plain.map((s) => isWhole(s) && !/^(?:it|they) /i.test(s));
    if (!side.how && whole.includes(true)) return null;
    const items = plain.map((s) => inside(s, known).replace(/^(?:it|they) (?=\p{Ll})/u, '').replace(/^(?:is|are) (?!(?:the|an?|one)\b)/, '')), forms = items.map((s, i) => (whole[i] ? 'whole' : formOf(s.replace(OFTEN, '')))), n = items.length;
    if (forms.every((f) => f === 'thing')) return null;
    if (forms.some((f) => f === 'deed' || f === 'does')) items.forEach((s, i) => { if (forms[i] === 'thing') forms[i] = maybeDeed(s) || 'thing'; });
    if (side.how) items.forEach((s, i) => { if (forms[i] === 'thing') forms[i] = pointOf(s) || 'thing'; });
    if (forms.includes('thing')) return '';
    const label = labelOf(a.term), name = label ? `${label[1]} of ${Isk.ofWhat(label, known)}` : a.of ? `${a.of.many}${a.of.tail}` : termInside(a.term.replace(/^(?:the|its) /i, ''), known), are = isPlural(side.head) ? 'are' : 'is';
    if (!side.how) {
      const deeds = items.map((s, i) => (forms[i] === 'deed' ? s.replace(/^to /, '') : forms[i] === 'does' && !AUX.has(s.split(' ')[0]) ? Isk.inNumber(s, true) : ''));
      return deeds.every(Boolean) ? `the ${are === 'are' && n > 1 && n < 13 && !/\d/.test(name) ? `${inWords(n)} ` : ''}${name} ${are} to ${Isk.listing(deeds)}` : '';
    }
    // What is said about "it" stays together, as far as nothing else stands between.
    const groups = [];
    for (let i = 0; i < n; i++) {
      const s = items[i], open = groups[groups.length - 1];
      if (forms[i] === 'whole') { groups.push(s); continue; }
      if (forms[i] === 'there') { const many = isPlural(s.split(/ (?:of|for|in|to|on|over|with|from|until|at|by|when|that|between|during|needed|required)(?= |$)/)[0].split(' ').pop()); groups.push(`there ${many ? 'are' : 'is'} ${THERE_IS_A.test(s) ? `${an(s)} ` : ''}${s}`); continue; }
      if (forms[i] === 'you' || (forms[i] === 'deed' && YOU_DO.test(s))) { groups.push(`you ${s}`); continue; }
      const [often = ''] = s.match(OFTEN) || [], verb = forms[i] === 'has' ? `${side.many ? 'have' : 'has'} ${s.match(IT_HAS)[1] ? `${an(s)} ` : ''}${s}` : forms[i] === 'how' ? '' : Isk.inNumber(s.slice(often.length), side.many);
      if (forms[i] !== 'how' && !verb) return '';
      const own = Array.isArray(open) ? open : [], last = own[own.length - 1];
      if (own !== open) groups.push(own);
      if (forms[i] !== 'how') own.push({ said: often + verb }); else if (last && last.how) last.how.push(s); else own.push({ how: [s] });
    }
    const told = groups.map((g) => {
      if (typeof g === 'string') return g;
      const all = g.map((p) => (p.how ? `${side.many ? 'are' : 'is'} ${Isk.listing(p.how)}` : p.said)), same = (all[0].match(/^(?:can(?:not)? be|can(?:not)?|must be|must|may|should|will|do(?:es)? not|has|have) /) || [''])[0];
      if (same && all.every((s) => s.startsWith(same))) all.forEach((s, i) => { if (i) all[i] = s.slice(same.length); }); // "can be guessed and shared"
      return `${side.many ? 'they' : 'it'} ${all.length === 2 && / and |,/.test(all[0]) ? `${all[0]}, and ${all[1]}` : Isk.listing(all)}`;
    });
    if (told.length > 1 && told.join(' ').split(' ').length > 55) return ''; // each of them reads better alone
    const end = told.pop(), long = told.length > 1 || (told[0] && (/ and |,/.test(told[0]) || told[0].split(' ').length > 9));
    return `the ${name} ${are} ${told.length ? `${told.map((s) => `that ${s}`).join(', ')}${long ? ',' : ''} and ` : ''}that ${end}`;
  }
  /** "Easy to install, cheap to build, needs less cable" behind "advantages", or "Can capture much data. Realism can be high": one point after the other. Null for a sentence. */
  function sideItems(term, meaning) {
    const side = sided(term) || sideAlone(term), text = meaning.trim().replace(/[.\s]+$/, '');
    if (!side || !side.how || /[;:?!()"\u201c]/.test(text)) return null;
    const fits = (s) => isWhole(s) || formOf(s) !== 'thing' || Boolean(pointOf(s.toLowerCase())), few = (list, most) => (list.length > 1 && list.length < 7 && list.every((s) => s.split(' ').length <= most && fits(s)) ? list : null);
    const said = text.split(/\.\s+(?=\p{Lu})/u);
    if (said.length > 1) return said.every((s) => isWhole(s)) ? null : few(said, 14);
    const all = text.split(/,\s*(?:(?:and|or) )?/);
    return all.some((s) => /^(?:when|if|because|although|though|while|since|as|after|before|unless|which|who|where|so|but|for|such|including|like|especially|even|with|without|by|in|on|at|to|then|not only)\b/i.test(s)) ? null : few(all, 10);
  }

  // What is done to something: "managing users", but "operating systems" and "scheduling algorithms" are things.
  const DONE_TO = words('managing installing uninstalling creating securing removing adding deleting updating upgrading configuring checking protecting preventing solving finding choosing selecting making using sharing storing sending receiving copying identifying analyzing analysing collecting gathering handling maintaining designing defining describing evaluating reducing improving avoiding converting repairing replacing hiring assigning granting revoking encrypting decrypting comparing formatting mounting conducting providing performing recognizing disabling enabling locking patching restoring recovering resetting downloading uploading killing assessing establishing understanding'), STILL_THINGS = /^(?:managing (?:director|editor|partner)|(?:handling|storing) (?:cost|fee|charge)|reducing (?:agent|sugar)|(?:defining|identifying) (?:moment|characteristic|feature|mark|number)|protecting group|sharing econom|understanding between)/i;
  // "Setting up a firewall", "Running a program": something that is done, not a thing.
  function isDoing(term) {
    const [first, second = '', more] = term.toLowerCase().split(' ');
    if (DONE_TO.has(first) && !STILL_THINGS.test(term) && (isPlural(headOf(term)) || MASS.has(second) || /^(?:risk|software|e-?mail|access|control)$/.test(second))) return true;
    return !!more && /^\p{L}{3,}ing$/u.test(first) && !/^(?:during|spring|string|something|anything|nothing|everything|evening|morning)$/.test(first) && (DET.has(second) || /^(?:up|down|out|off|on|away|back|over)$/.test(second) || (!!fromIng(first) && PREP.has(second) && !(second === 'of' && ING_NOUN.has(first))));
  }
  const GOES_WITH = /^(?:look (?:at|for|into|after|through)|listen (?:to|for)|depend on|rely on|consist of|belong to|focus on|refer to|respond to|react to|connect to|communicate with|interact with|work (?:with|on|as|like|by|through)|search (?:for|through)|compete with|deal with|cope with|comply with|agree (?:on|with)|participate in|(?:occur|live|grow) in|(?:travel|pass|flow|move) (?:through|along|across)|(?:protect|defend|guard) against|(?:scan|check|ask|call|wait|pay|care|prepare|apply|look|fight|campaign) for|apply to|contribute to|attach to|bind to) \S/i;
  // There is one of these: "the left ventricle", "the control unit". Of a "digital signature" there are many.
  const BODY = /\b(?:left|right|central|peripheral|upper|lower|inner|outer|large|small|main|control|arithmetic|instruction|program|nuclear|plasma|cell|spinal|optic(?= (?:nerve|disc|tract|chiasm))|inferior|superior|gastrointestinal|digestive|respiratory|circulatory|nervous|immune|endocrine|skeletal|muscular|urinary|reproductive|excretory|solar|executive|legislative|judicial|supreme|national|federal) \p{L}/iu;
  // "Risk is the likelihood that ...", though there are risks too. "Total cost is equal to ..."
  const AS_A_WHOLE = /^(?:risk|texture|space|form|colou?r|rhythm|movement)$/, AMOUNTS = /^(?:income|costs?|profit|revenue|pay|interest|capital|equity|force|work|power|energy|momentum|density|pressure|speed|velocity|acceleration|distance|weight|mass|area|volume)$/;
  // "An operating system is a program that ...", "a political party is ...", but "the nervous system", "the metric system".
  const ONE_OF_MANY = /^(?:system|program|project|organization|institution|company|policy|plan|group|code|committee|board|party|union|agreement|alliance|campaign|treaty|order|strike|office|school|college|club|association|society|republic|state|kingdom|conference|road|river|island|church|bill|army)$/, THE_SYSTEM = /\b(?:metric|decimal|binary|octal|hexadecimal|caste|feudal|monetary|judicial|legal|limbic|lymphatic|cardiovascular|integumentary|sensory|hormonal|periodic|number|barter|encomienda|galleon) system$/i;
  // "The Berlin Wall", "the Cavite Mutiny": a name before a thing.
  const NAMED_THING = /^(?:Wall|Stone|Jar|Mutiny|Bridge|Tower|Canal|Palace|Storm|Scrolls?|Railway|Railroad|Ocean|Sea|Strait|Peninsula|Desert|Archipelago|Fleet|Armada|Trench|Fault|Plateau|Rift|Reef|Crisis|Famine|Plague|Purge|Genocide|Depression|Deal|Triangle|Pact|Accords?)$/;
  // "The Krebs cycle", "the Turing test", but "a Punnett square", "a Gantt chart".
  const ONE_AFTER = /^(?:effect|cycle|model|theorem|framework|scale|curve|principle|law|rule|method|technique|equation|formula|theory|test|hexad|triad|cube|experiment|hierarchy|taxonomy|pyramid|hypothesis|notation|algorithm|cipher|paradox|sequence|constant|number|phenomenon|nebula|belt|cloud|reflex|maneuver|manoeuvre|classification|matrix|process|architecture|distance|distribution|score|telescope|exchange|transform|index|coefficient|problem|convention|position|system|telescope)$/;
  /** The term as the subject of a sentence, with "The" where English wants it. */
  function subject(a, known = NOTHING) {
    const { term } = a, last = headOf(term).toLowerCase(), all = term.split(' ');
    if (a.command) return `The \u201c${term}\u201d ${a.command}`;
    // "The program counter (PC) tells ...": the letters behind a name change nothing
    const [, long, letters] = (!a.tagalog && !a.person && term.match(/^(.+\p{Ll}) (\([A-Z][A-Za-z&/]{1,7}\))$/u)) || [];
    if (long && !isDoing(long)) return `${subject({ ...a, term: long }, known)} ${letters}`;
    if (a.tagalog) return a.person ? `Si ${term}` : `Ang ${termInside(term.replace(/^ang /i, ''), known)}`;
    if (isDoing(term)) return termInside(term, known); // "Setting up a firewall is ..."
    if (/^(?:least|most) \p{Ll}/iu.test(term) && !['role', 'noun'].includes(a.kind)) return termInside(term, known); // "Least privilege means ..."
    const low = plainly(term), inText = known.the.has(low);
    if (a.product) return term;
    if (/^world war\b/i.test(term) || /\s(?:\p{Lu}|\p{Lu}?\d{1,2})$/u.test(term)) return term; // "Vitamin C"
    if (THE_ONE.test(term) && !a.person && !(/^(?:Renaissance|Enlightenment|Internet|Bible) /.test(term) && (MASS.has(last) || isAbstract(last) || /^(?:art|music|painting|poetry|architecture)$/.test(last)))) return `The ${term === 'Internet' ? 'internet' : term}`;
    if (/^(?:martial|common|civil|criminal|natural|public|private) law$/i.test(term)) return termInside(term, known);
    if (all.length > 1 && !/ \p{Lu}/u.test(termInside(term, known)) && NO_ARTICLE.test(term)) return termInside(term, known); // "Source code is ...", "swap space is ..."
    const kindOf = a.kind === 'noun' && !a.old && ONE_OF_MANY.test(last) && !/ \p{Lu}/u.test(termInside(term, known)) && !THE_SYSTEM.test(term) && !BODY.test(term) && ((what0) => /^an? /.test(what0) || (/^\p{Ll}/u.test(what0) && !/^(?:the|what|its|their|his|her|our|your|how|who|\S+[\u2019']s?) /i.test(what0) && !Isk.namesMany(what0)))(a.bare ? withArticle(a.said) : a.said);
    if (all.length > 1 && EVENTS.has(last) && !kindOf && !(a.kind === 'in' && last === 'system' && !/ \p{Lu}/u.test(term)) && !/^(?:the|la|el|los|ang)\s|\p{L}[\u2019']s?\s/iu.test(term) && !a.person && !a.plural) return `The ${termInside(term, known)}`;
    if (a.kind !== 'short' && known.called && known.called.has(term)) return `The ${term}`;
    if (/^(?:CPU|OS|GPU|ALU|MMU|BIOS|UN|EU|UK|USA?|FBI|CIA|NBI|PNP|AFP|DOH)$/.test(term)) return `The ${term}`;
    if (!a.person && !a.plural && all.length > 1 && NAMED_THING.test(all[all.length - 1]) && all.every((w) => /^\p{Lu}/u.test(w)) && all.slice(0, -1).some((w) => PLACE.test(w) || !Isk.isWord(w, NOTHING))) return `The ${term}`;
    if (/^Down syndrome$/i.test(term) || (all.length > 1 && last === 'syndrome')) return termInside(term, known);
    if (/^\p{Lu}\p{L}+-\p{Lu}\p{L}+$/u.test(term) && !term.split('-').some((w) => Isk.isWord(w, known))) return term; // "Diffie-Hellman"
    if (all.length > 1 && !a.plural && !a.person && ONE_AFTER.test(last) && !/^(?:Likert scale|B[eé]zier curve)$/i.test(term) && !/^(?:the|an?) |[\u2019']s?\s/i.test(term) && all.slice(0, -1).some((w) => AFTER_A_PERSON.test(w) || (/^\p{Lu}\p{L}+-\p{Lu}\p{Ll}/u.test(w) && !w.split('-').some((x) => Isk.isWord(x, known))) || /^(?:phi|beta)$/i.test(w))) return `The ${termInside(term, known)}`;
    if (a.person || /^(?:the|a|an|la|el|los|ang|my|our)\s|^\p{Lu}\p{L}*(?:[\u2019']s?) /iu.test(term) || /^\p{Lu}{2,}\d*$/u.test(term) || /[\d(]/.test(term)) return term;
    if (a.kind === 'noun' && a.plural && !a.old && single1(a)) { const one = termInside(term, known).split(' '); one[one.length - 1] = singular(one[one.length - 1]); return `${capital(an(one.join(' ')))} ${one.join(' ')}`; }
    if (all.length > 2 && !a.plural && ING_NOUN.has(all[0].toLowerCase()) && all[1] === 'of') return `The ${termInside(term, known)}`; // "The setting of the story is ..."
    if (a.plural && !inText) return termInside(term, known);
    // "Golgi body" and "Venn diagram" have a name in them, and are still things. "Weight painting" is something that is done.
    const mine = termInside(term, known), letters0 = mine.slice(all.length > 1 ? all[0].length : 0).replace(/(\s)\p{Lu}[\p{Lu}\d]+s?(?=\s)/gu, '$1'), small = !/\p{Lu}/u.test(mine) || (all.length > 1 && !/\p{Lu}/u.test(letters0)), plain = small && !MASS.has(last) && !isAbstract(last) && !fromIng(last), counted = small && canCount(last) && !(all.length > 1 && !inText && /^(?:painting|drawing|recording|reading|writing|training)$/.test(last)), what = a.kind === 'noun' ? (a.bare ? withArticle(a.said) : a.said) : '';
    if (small && all.length > 1 && last === 'mode') return mine; // "Edit mode shows ..."
    // "A process is a program in execution", but "The cell is the basic unit of life".
    if (what && plain && all.length === 1 && ONLY_ONE.test(last)) return `The ${mine}`;
    if (what && plain && counted && !a.old && NO_ARTICLE.test(what)) return `${capital(an(mine))} ${mine}`; // "An event handler is code that ..."
    // "A legacy system is old software that ...", "a loan is money that is borrowed".
    if (what && plain && counted && !a.old && !(all.length === 1 && UNIQUE.has(last)) && !BODY.test(mine) && !/^(?:the|an?|what|its|their|his|her|our|your|how|who|\S+[\u2019']s?) /i.test(what) && !Isk.namesMany(what)) return `${capital(an(mine))} ${mine}`;
    if (small && all.length > 1 && /^(?:exercise|drill|rehearsal)$/.test(last) && a.kind === 'in') return `${capital(an(mine))} ${mine}`;
    if (small && all.length > 1 && /^(?:phase|stage|step|sprint)$/.test(last) && a.kind !== 'list') return `The ${mine}`;
    if (a.kind === 'doing' && small && all.length > 1 && /^(?:approach|method|technique|rule|model|policy|strategy|test|run|check|drill|launch)$/.test(last)) return /^(?:policy|strategy|test|run|check|drill|launch)$/.test(last) ? `${capital(an(mine))} ${mine}` : `The ${mine}`;
    if (what && plain && !a.old && /^(?:an?|some(?:one|body|thing)|any(?:one|body|thing)?|one \p{Ll}+ of) /u.test(what) && (counted || (all.length > 1 && /^an? /.test(what)) || (inText && /^an? /.test(what)))) return `${capital(an(mine))} ${mine}`;
    if (inText && !(all.length === 1 && !counted && !/\p{Lu}/u.test(mine) && (MASS.has(last) || /(?:osis|esis|ism|ity|ness|ics|ing)$/.test(last)))) return `The ${mine}`;
    if ((!counted && (MASS.has(last) || isAbstract(last) || (all.length > 1 && ING_NOUN.has(last)))) || known.isName(all[0]) && all.length < 3 && !(small && /^\p{Lu}/u.test(mine) && all.length > 1)) return mine;
    if (all.length === 1 && AS_A_WHOLE.test(last) && /^the /.test(what)) return mine;
    if (a.kind === 'in' && !inText && all.length > 1 && small && /^(?:system|economy|market|environment|government|society|mode)$/.test(last)) return last === 'mode' ? mine : `${capital(an(mine))} ${mine}`; // "In a batch system, ...", "In kernel mode, ..."
    if (a.kind === 'be' && /^is equal to /.test(a.said)) return AMOUNTS.test(last) ? mine : `The ${mine}`; // "The mass number is equal to protons plus neutrons"
    if (counted && all.length > 1 && !inText && /^what /.test(what)) return `${capital(an(mine))} ${mine}`; // "A use case is what the user can do"
    if ((counted && /^(?:the|what) /.test(what)) || (UNIQUE.has(last) && a.kind !== 'doing' && !(all.length > 1 && /^(?:mode|mean|median|setting|core)$/.test(last)) && small && !/^an? /.test(what))) return `The ${mine}`;
    if ((a.kind === 'past' || (a.kind === 'passive' && a.old)) && counted) return `The ${mine}`; // "The telegraph carried messages"
    if (a.kind === 'list' && counted) return a.how ? `${capital(an(mine))} ${mine}` : `The ${mine}`;
    if (a.kind === 'columns' && counted) return `${capital(an(mine))} ${mine}`;
    if (a.kind === 'means' || a.kind === 'in') return counted && !(all.length === 1 && /phase$/.test(last)) && !/^(?:growth|decline|loss|gain|change)$/.test(last) ? `${UNIQUE.has(last) || /^(?:effect|model|method|cycle|theory|principle|approach|technique)$/.test(last) ? 'The' : capital(an(mine))} ${mine}` : mine;
    if (/ and /.test(term) && !a.plural && a.kind !== 'list') return mine; // "Squash and stretch gives weight"
    if (all.length > 1 && /^(?:control|access|design)$/.test(last) && a.kind !== 'list') return mine; // "Access control limits ..."
    if (a.kind === 'verb' && /^refers? to /.test(a.said)) return mine; // "Place refers to ..."
    if (['verb', 'passive', 'goal', 'be', 'place'].includes(a.kind)) return counted && (all.length > 1 ? !BODY.test(mine) : !/\b[Tt]he \p{Ll}/u.test(a.said)) ? `${capital(an(mine))} ${mine}` : a.kind === 'be' && !counted ? mine : `The ${mine}`;
    return mine;
  }
  const canCount = (w) => COUNT.has(w) || PEOPLE.has(w) || COUNTED_ABSTRACT.test(w) || (/(?:er|or|ist|ant|gram|type|cyte|some|plast|oid|meter|scope|graph|phone|cule|vore|tron|let|ician|(?:post|fire|police|fisher|sales|business|chair|states|sports|boat|gun|crafts|crew|camera|middle|work|noble|gentle|congress|spokes|fore|snow|super|cave|door|watch|milk|clergy|lay|trades|repair|mail|horse|bonds)(?:wo)?man)$/.test(w) && !MASS.has(w) && !/^(?:water|paper|butter|weather|power|matter|labor|labour|silver|copper|humor|vapor|rubber|fiber|sulfur|leather|timber|lumber|summer|winter|further|other|after|under|over|major|minor|superior|inferior|dirt|elephant|relevant|important|constant|dominant|distant|instant)$/.test(w) || w === 'constant');

  /** Is this meaning about a single one? "A series of battles" can be many. */
  const oneOf = (said) => { const m = said.match(/^an? ((?:[\p{L}-]+ ){1,4}?)(?:that|which|who|of|used|for|in|with|to)\b/iu); return Boolean(m) && !/\b(?:set|series|group|collection|class|kind|type|form|body|family|part|number|list|pair|system|network|result|period|time|sequence|reference|name|term|word|way|lot|variety|range) $/i.test(m[1]); };

  /** "In-groups - a social group to which ..." tells about one in-group too. */
  const single1 = (a) => { if (oneOf(a.said)) return true; const own = singular(headOf(a.term)).toLowerCase().match(/(?:^|-)(group|set|class|system|team|family|network)$/), said = own && withArticle(a.said).match(/^an? (?:[\p{L}-]+ ){0,3}?([\p{L}-]+) (?:that|which|who|of|used|for|in|with|to)\b/iu); return Boolean(said) && said[1].toLowerCase() === own[1]; };
  const be = (a) => (a.old ? (a.plural ? 'were' : 'was') : a.plural ? 'are' : 'is');
  const single = (s) => s.replace(/\s+/g, ' ').trim();

  /**
   * The card as one sentence, or null when its words do not make one. `known` comes from Isk.wordsOf(). `saying`: the
   * same card with another meaning or term, for a statement that is false.
   */
  Isk.sentenceOf = function (card, known = NOTHING, a = Isk.takeApart(card, known)) { const clause = Isk.clauseOf(card, known, a); return clause && asSentence(clause); };
  const asSentence = (s) => { const t = capital(single(s)).replace(/[.\s]+$/, ''); return /[.!?]["\u201d\u2019')\]]+$|[!?]$/.test(t) ? t : `${t}.`; };

  /* "Landed on the Moon", "killed millions of people", "ruled by Spain", "united countries": what the term did, what was done to it, or what it is. */
  // What goes on by itself. Nobody lands the Moon.
  const OF_ITSELF = words('elope emigrate graduate kneel pretend volunteer appear arise arrive belong campaign collapse crash die differ disappear emerge erupt evolve exist explode flourish happen land last live march occur participate perish prosper protest react rebel reign remain retreat revolt riot sail struggle survive travel vanish vary vote');
  // Is done, and goes on by itself: "started in 1929".
  const BOTH_WAYS = words('start end stop settle expand open increase decrease decline improve continue return serve work study fail succeed');
  // "Caused unemployment" never says that something is unemployment.
  const SURELY_DID = words('help cause enable allow end gain resist emphasize rule invade govern promote encourage oppose demand achieve lack contain reach believe hope hate carry revive heal defend abolish');
  // How people and groups are, and how things are: "united countries", "stored energy".
  const LIKE_PEOPLE = /^(?:united|allied|organi[sz]ed|unified|combined|related|connected|limited|registered|armed|occupied|oppressed|enslaved|trained|skilled|elected|appointed|displaced|mixed|educated|wounded|civili[sz]ed|developed|industriali[sz]ed|prolonged|failed|sustained|located|coloni[sz]ed)$/;
  const LIKE_THINGS = /^(?:stored|processed|printed|recorded|shared|canned|dried|cooked|baked|fried|boiled|salted|smoked|colou?red|painted|polished|published|fixed|closed|damaged|burned|purchased|borrowed|rented|imported|exported|manufactured|refined|purified|filtered|compressed|encrypted|encoded|detailed|simplified|standardi[sz]ed|automated|scheduled|repeated|reduced|improved|advanced|speciali[sz]ed|experienced|licensed|certified|qualified|selected|assigned|approved|accepted|signed|accrued|retained|weathered|melted|fermented|dissolved|suspended|charged|heated|discounted|introduced|required|estimated|expected|planned|unwanted|weakened|killed|saved|visited|stressed|stopped|received|included|needed|wanted|repeated|copied|collected|gathered|raised|cleaned|washed|sliced|chopped|crushed|curved|pointed|rounded|joined|linked|nested|sorted|unused)$/;
  const IN_HISTORY = /^(?:renaissance|reformation|enlightenment|crusades?|inquisition|holocaust|suffragettes?|colonists?|pilgrims|conquistadors?|friars|settlers|nomads|black death|cold war|great depression|new deal|first quarter storm|early humans|hunter-gatherers)$/i, AN_EVENT = /^(?:war|battle|revolt|revolution|rebellion|uprising|mutiny|siege|massacre|treaty|convention|expedition|invasion|occupation|proclamation|declaration|annexation|march|crusades?|dynasty|empire|league|movement|congress|republic|kingdom|liga|depression|storm)$/i;
  const A_NUMBER = /^(?:(?:about|around|over|nearly|almost|roughly|some|at least|up to|more than|less than|fewer than) )?(?:\d|(?:millions?|thousands?|hundreds?|dozens?|billions?|tens|half) )/i, A_YEAR = /^(?:in |on |on \p{Lu}\p{Ll}+ \d+, )?(?:1\d|20)\d\d(?=$|[,.;)]| (?:by|in|and|after|when|under|with|at|to|until)\b)/u;
  const LONG_AGO = /\b(?:1\d|20)\d\d\b|\b(?:\d+(?:st|nd|rd|th) centur(?:y|ies)|BCE?|World War|years ago)\b|\bfor (?:about |almost |nearly |over |more than )?(?:\d+|\p{L}+) (?:years|centuries|decades)\b/iu;

  /** 'past', 'passive', 'passive once' (it is over), 'noun', 'loose' (nobody can tell), or '' for a meaning that begins in another way. */
  function deedOf(term, text, all0, low, { plural, person, heading, known }) {
    const [w, next = '', third = ''] = low, was = fromPast(w) || (w === 'shot' && person && PREP.has(next) && 'shoot') || (/[^e]ed$/.test(w) && /^(?:him|her|it)self$|^themselves$/.test(next) ? w : ''), head = headOf(term), rest = all0.slice(1).join(' ');
    if (person && !plural && next && !heading) {
      // "Elected president in 1935", "awarded the Nobel Prize", "given a farm": it was done to them. "Granted amnesty": did they get it, or give it?
      const to = / to (?:the|an?|his|her|their|\p{Lu})/u.test(text), by = / by (?:his|her|their|\p{Lu}|(?:the|an?) (?:\p{L}+ )?(?:government|state|church|court|school|university|king|queen|president|governor|general|friars?|priests?|people|army|party|members?|voters?)\b)/u.test(text);
      if (/^(?:born|given|shown|beaten|hidden|chosen|sworn|forbidden|stolen)$/.test(w) || (w === 'sentenced' && next === 'to')) return 'passive once';
      if (/^(?:elected|appointed|crowned|named|declared|proclaimed|promoted|installed|hailed|voted|ordained)$/.test(w) && (PEOPLE.has(next) || /^(?:as|to|vice|prime|chief|deputy|assistant|secretary|head|saint|national|\p{L}+-general)$/u.test(next) || (PEOPLE.has(third) && !THING.has(next) && !/self$/.test(next)))) return 'passive once';
      if ((by && /^(?:awarded|granted|offered|denied|promised|paid|taught|told|sent|assigned|trained|hired)$/.test(w)) || (w === 'awarded' && !to)) return 'passive once';
      if (/^(?:granted|denied|offered|promised|assigned)$/.test(w) && !to && !by && !/^(?:his|her|their|the|to|help|support|that|all|any)$/.test(next)) return 'loose';
      if (/^(?:lent|shot|beat|hurt|hit)$/.test(w) && (THING.has(next) || MASS.has(next) || /^\p{Lu}/u.test(all0[1]))) return 'past';
      if (w === 'proposed' && next === 'to') return 'past';
    }
    if (!was || !next || heading || /^(?:based|called|known|left|read|put|set|cut|let|split|spread|used|made|found|considered|composed)$/.test(w) && !PLACE.test(term.split(' ')[0])) return '';
    const place = term.split(' ').some((x) => PLACE.test(x)), event = IN_HISTORY.test(term) || (AN_EVENT.test(head) && term.includes(' ')), own = person || place || event;
    const once = LONG_AGO.test(text) || event || (person && !plural) || (place && /^(?:ruled|governed|conquered|coloni[sz]ed|invaded|occupied|discovered|founded|settled|explored|destroyed|burned|rebuilt)$/.test(w)) ? 'passive once' : 'passive';
    if (/^called (?:for|on|upon|off) /i.test(text) && own) return 'past';
    // "Ruled by Spain", "agreed on by both sides", but "increased by 20 percent"
    if (person && !plural && /^\S+ by \p{L}{2,}ing\b/u.test(text)) return 'past'; // "taught by asking questions"
    if (/^(?:dropped|passed|moved|died|settled|joined|stood) (?:out|away|down|in|up)\b/i.test(text) && !/ by /.test(text)) return 'past';
    if (/^\S+ (?:(?:on|upon|to|for|with|in|at) )?by /.test(low.join(' '))) return (OF_ITSELF.has(was) || BOTH_WAYS.has(was) || ONLY_PAST.has(w)) && /^\S+ by (?:about |almost |nearly |over |more than )?(?:\d|half\b)/i.test(text) ? 'past' : once;
    if (/^(?:called|based|known|considered|composed|used|made|found|left)$/.test(w)) return !person && own && w === 'used' && !PREP.has(next) && next !== 'to' && !/ly$/.test(next) ? 'past' : '';
    if (ONLY_PAST.has(w) || OF_ITSELF.has(was) || /^(?:himself|herself|itself|themselves|him|them|us)$/.test(next) || (A_NUMBER.test(rest) && !A_YEAR.test(rest))) return 'past';
    if (next === 'to' && VERBS.has(third) && /^(?:agreed|refused|decided|wanted|tried|failed|managed|continued|started|attempted|promised|threatened|hoped|struggled)$/.test(w)) return 'past';
    if (/^(?:how|what|why|where|whether|much)$/.test(next) && third && !/^(?:notified|informed|told|asked|shown|taught)$/.test(w)) return 'past';
    if (PREP.has(next) || next === 'to') {
      if (w === 'fought' && /^(?:war|battle|duel)s?$/i.test(term.split(' of ')[0].split(' ').pop())) return 'passive once';
      if (person && BY_ITSELF.has(was)) return 'past'; // "fought in Bulacan and served as a nurse"
      if (own && GOES_WITH.test(`${was} ${rest}`)) return 'past';
      if (BOTH_WAYS.has(was) && next !== 'with' && (own || A_YEAR.test(rest) || (LONG_AGO.test(rest) && !/ by /.test(rest)))) return 'past';
      if (/^(?:study|work|live|stay|travel|settle|teach|preach)$/.test(was) && PLACE.test(all0[2] || '')) return 'past';
      if (person && !plural) return /^(?:known|called|considered|regarded|remembered|based|honou?red|buried|credited|recogni[sz]ed|respected|admired|nicknamed)$/.test(w) ? 'passive' : 'passive once';
      return once === 'passive once' ? once : '';
    }
    if (THING.has(next) || /^(?:and|or|that|which|who|as|than)$/.test(next) || /ly$/.test(next)) return '';
    const how = saysHow(next) || /^(?:whole|many|large|great|new|old|small|other|young|high|heavy|long)$/.test(next), end = low.findIndex((x, i) => i > 1 && (PREP.has(x) || /^(?:that|which|who|and|or|to)$/.test(x))), last = end < 0 ? low.length : end, things = last < 6 && isPlural(all0[last - 1]), object = things || MASS.has(next) || ING_NOUN.has(next) || isAbstract(next) || third === 'and' || /^(?:trade|demand|support|interest|access|control|power|money)$/.test(next), and = low.indexOf('and');
    if (LIKE_PEOPLE.test(w)) return own && things && (plural || IN_HISTORY.test(term)) ? 'noun' : '';
    if ((SURELY_DID.has(was) || own) && (object || /^\p{Lu}/u.test(all0[1]) || (how && (MASS.has(third) || isAbstract(third))))) return 'past';
    const people = plural && PEOPLE.has(singular(head).toLowerCase());
    if (people && things && !PEOPLE.has(singular(all0[1]).toLowerCase()) && (!LIKE_THINGS.test(w) || (and > 1 && and < 6 && fromPast(low[and + 1]) && low[and + 2]))) return 'past';
    // One telegraph is no "carried messages".
    return !plural && !person && things && !LIKE_THINGS.test(w) && canCount(head.toLowerCase()) && !GROUPS.test(term) ? 'loose' : '';
  }

  // What somebody does: "preparation", "rigging", "blend shapes creation". "The goals" and "the steps" only stand over such things.
  const isActivity = (head) => (isAbstract(head) || Boolean(fromIng(head)) || /^(?:animation|creation|installation|simulation|presentation|design|analysis|recovery|review|control|delivery|support|discovery|repair|backup|follow-up)$/.test(head)) && !(HEADING.test(head) && !/^(?:implementation|analysis)$/.test(head)) && !DEEDS.test(head);
  /** "Write the plan; training the team" under "Preparation": "writing the plan and training the team", or '' where not all of it is something to do. */
  Isk.doings = function (a, items, known = NOTHING) {
    if (a.tagalog || a.person || !items.length || !isActivity(headOf(a.term).toLowerCase())) return '';
    const steps = items.map((s) => inside(s.trim().replace(/[.\s]+$/, ''), known)), forms = steps.map(formOf), going = steps.map((s) => / /.test(s) && Boolean(fromIng(s.split(' ')[0])));
    if (!forms.includes('deed') || !steps.every((s, i) => going[i] || forms[i] === 'deed' || maybeDeed(s) === 'deed') || steps.some((s) => /[?:=]/.test(s) || isWhole(s))) return '';
    const doing = steps.map((s, i) => (going[i] ? s : doingIt(s)));
    return doing.every(Boolean) ? Isk.listing(doing) : '';
  };

  /**
   * The same without a capital and without a full stop, to go on behind "while": "osmosis is the movement of water". `as`:
   * what to call it when its name was just said, "it" or "they" (Isk.pronounOf).
   */
  Isk.clauseOf = function (card, known = NOTHING, a = Isk.takeApart(card, known), as = '') {
    const name = as || subject(a, known).replace(/^(?:The|An?|Ang|Si) (?=.)/, (x) => x.toLowerCase()), end = single, label = !as && !a.tagalog && labelOf(a.term);
    // "Preparation: write the plan; train the team" is what somebody does: "preparation means writing the plan and training the team".
    if (a.kind === 'list' && !a.of && !label && !as && a.items.length < 7) { const doing = Isk.doings(a, a.items, known); if (doing) return end(`${name} means ${doing}`); }
    if (a.how) {
      const said = a.items.map((s) => itemInside(s, known));
      // "Slow and not secure", as "not secure and slow" could be read in two ways.
      return end(a.how === 'can' ? `${name} can be ${Isk.listing(said, 'or')}` : `${name} ${be(a)} ${Isk.listing([...said.filter((s) => !/^not /i.test(s)), ...said.filter((s) => /^not /i.test(s))])}`);
    }
    const side = a.kind === 'list' && !as ? sideClause(a, known) : null;
    if (side !== null) return side ? end(side) : null;
    if (label) { const about = labelled(label, a, known); return about && end(about); }
    if (a.kind === 'list') {
      if (a.points || (!a.of && !a.tagalog && !a.term.includes(' ') && /(?:[^t]ical|onal|ural|ual|ical|based|ive|ary|ous)$/i.test(a.term) && !/(?:narrative|objective|perspective|motive|adjective|archive|library|dictionary|boundary|summary|salary|glossary|manual|ritual|professional)$/i.test(a.term))) return null;
      // "Understand the market; Design a strategy": things to do.
      const deeds = a.items.some(isDeed);
      const inline = a.items.map((s, i) => `${deeds && !i ? 'to ' : ''}${itemInside(s, known)}`);
      if (a.tagalog) return end(`ang ${tagalogClass(a, known)} ay ${Isk.listing(inline, 'at')}`);
      if (a.of && a.of.open) return end(`${a.of.many}${a.of.tail} include ${Isk.listing(inline.map((s) => s.replace(/^to /, '')))}`);
      return a.of ? end(`the ${a.items.length > 1 && a.items.length < 13 && !/\d/.test(a.of.many) ? `${inWords(a.items.length)} ` : ''}${a.of.many}${a.of.tail} are ${Isk.listing(inline)}`) : end(`${name} ${a.plural ? 'include' : 'includes'} ${deeds ? 'the following: ' : ''}${Isk.listing(inline.map((s) => s.replace(/^to /, '')))}`);
    }
    if (a.kind === 'columns') return null;
    if (a.tagalog) return a.kind === 'whole' ? end(a.said) : a.kind === 'loose' ? null : a.kind === 'date' ? null : end(`${name} ay ${a.said}`);
    switch (a.kind) {
      case 'date': return a.event === 'whole' ? null : end(`${withArticle(a.said).replace(/^an? /, 'the ')} took place ${/[A-Za-z]+ \d{1,2}\b(?!\d)/.test(a.term) ? 'on' : /^\d+\s?[-\u2013]\s?\d/.test(a.term) ? 'from' : 'in'} ${a.term}`);
      case 'noun': {
        const what = a.bare ? withArticle(a.said) : a.said;
        if (as) return end(`${a.plural && !a.old && single1(a) ? 'it is' : `${as} ${be(a)}`} ${what}`);
        if (a.plural && !a.old && single1(a)) return end(`${name} is ${what}`);
        if (a.person || a.plural || a.old) return end(`${name} ${be(a)} ${what}`);
        // "Process: the procedures and the flow of activities": one name for many things.
        if (/^the /.test(what) && !/^the (?:same|\p{L}+est|\S+ (?:it|they|we|you|he|she)) /iu.test(what) && Isk.namesMany(what.slice(4))) return end(`${name.replace(/^an? /, '').replace(/^the (?=\S+$)/, '')} refers to ${what}`);
        // "Phishing refers to fake emails": one thing cannot be many. "Animation and rigging" are.
        if (/^[\p{L}-]+ and [\p{L}-]+$/u.test(a.term) && !/^(?:the|an?|who|how|why|whether) /.test(what) && Isk.namesMany(what)) return end(`${name} are ${what}`);
        const many = /^(?:(?:who|how|why|whether) |["\u201c](?:who|what|how|why|when|where)["\u201d])/.test(what) || (!/^(?:the|an?|what|(?:some|any)(?:thing|one|body)) /.test(what) && Isk.namesMany(what)), plainly0 = a.term.replace(/\s*\([^()]*\)$/, ''), title = a.product || /^\p{Lu}[\p{Lu}\d+#-]+$/u.test(plainly0) || (/^\p{Lu}\p{Ll}{0,2}$/u.test(plainly0) && !Isk.isWord(plainly0, NOTHING)) || (plainly0.includes(' ') && plainly0.split(' ').every((w) => /^\p{Lu}|^(?:of|and|the|in|for|to|on)$/u.test(w)));
        return end(!many && (/^the (?:most|least|best|worst|first|last|only|main|same|average|total|\p{L}+est) \p{L}/u.test(what) || NO_ARTICLE.test(what) || title || isDoing(a.term) || /^(?:the|an?) /.test(name) || /^(?:some|any)(?:thing|one|body) /.test(what) || /^(?:La|El|Los|Las|Noli|Ang) /.test(a.term) || OWNER.test(what) || MASS.has(headOf(a.term).toLowerCase()) || isAbstract(headOf(a.term)) || AS_A_WHOLE.test(a.term.toLowerCase()) || known.isName(a.term) || SUCH_A.test(what)) ? `${name} is ${what}` : `${name} refers to ${what}`);
      }
      case 'be': return end(`${name} ${a.said}`);
      case 'short': return end(`${a.term} stands for ${/\s\p{Lu}/u.test(a.said) ? a.said : inside(a.said, known)}`);
      case 'aim': return end(`${/^(?:the|our) /i.test(name) ? name : `the ${classOf(a.term, known).of ? `${classOf(a.term, known).of.many}${classOf(a.term, known).of.tail}` : termInside(a.term, known)}`} ${a.plural ? 'are' : 'is'} to ${a.said}`);
      case 'verb': case 'past': return end(`${name} ${a.said}`);
      case 'passive': return end(`${name} ${be(a)} ${a.said}`);
      case 'doing': { const doing = a.said.startsWith('to ') ? doingIt(a.said) : a.said; return doing ? end(`${name} ${a.plural ? 'mean' : 'means'} ${doing}`) : null; }
      case 'goal': return end(`${name} ${a.plural ? 'serve' : 'serves'} ${a.said}`);
      case 'role': return end(`${roleOf(a, known)} ${isOf(a)} ${THE_NAME.test(a.said) ? 'the ' : ''}${a.said}`);
      case 'sense': return end(`\u201c${a.term}\u201d ${a.sign ? 'stands for' : 'means'} \u201c${a.said}\u201d`);
      case 'when': return end(isAbstract(headOf(a.term)) || EVENTS.has(headOf(a.term).toLowerCase()) ? `${name} happens ${a.said}` : `${name} is ${a.said}`);
      case 'place': return end(`${name} ${be(a)} ${a.said}`);
      case 'in': return end(`${/(?:eclipse|phase|period|stage|era)$/i.test(headOf(a.term)) ? 'during' : /^(?:act|policy|constitution|program|plan|agreement|regime|republic|empire|dynasty|compromise|doctrine|amendment)$/i.test(headOf(a.term)) ? 'under' : 'in'} ${name}, ${a.said}`);
      case 'states': return end(`${name} states that ${a.said}`);
      case 'means': return end(`${name} ${a.plural ? 'mean' : 'means'} that ${a.said}`);
      case 'whole': { // "Application: functionality is shared so that the applications are not duplicated" says its term only on the side
        const at = a.said.search(new RegExp(`(^|[^\\p{L}])${escaped(a.term)}`, 'iu'));
        return at < 0 || /\b(?:so that|because|although|whereas|while|unless|even if)\b/i.test(a.said.slice(0, at)) ? null : end(inside(a.said, known));
      }
      default: return null;
    }
  };
  // Names of diseases, dishes, dances and beliefs stand without an article: "dengue is an infection that ...".
  const SUCH_A = /^an? (?:[\p{L}-]+ ){0,4}(?:diseases?|infection|illness|disorder|condition|syndrome|deficiency|cancer|dish|dessert|soup|stew|bread|drink|dance|sport|martial art|game|festival|religion|language|dialect|philosophy|belief|poison|mineral|metal|gas|element|fabric|spice|mode)(?= |$|,)/iu;
  /** What to call it once its name was said: "it", "they", "ito". Of a person that is not known, so there it is ''. */
  Isk.pronounOf = (a) => (a.tagalog ? (a.person ? 'siya' : 'ito') : a.person || a.command || a.kind === 'role' || a.kind === 'sense' ? '' : a.plural ? 'they' : 'it');

  /** "Skinning (goal)": what a card tells about a thing, beside what it is. ["skinning", "goal"], or null. */
  const labelOf = Isk.labelOf = (term) => { const m = term.match(/^(.+?)(?:: [^()]+)? \((goals?|purposes?|aims?|objectives?|functions?|roles?|uses?|examples?|advantages?|disadvantages?|benefits?|limitations?|importance|results?|effects?|causes?|problems?|solutions?|strengths?|weakness(?:es)?|pros|cons|drawbacks?|merits|demerits|duties|responsibilities|tasks|tools|requirements|risks|dangers|threats|challenges|symptoms|operations|steps|characteristics?|features?|properties|parts?|types|kinds|location|structure|origin|treatments?|prevention|diagnosis|management|signs?|complications?|applications|components|(?:[\p{Ll}-]{3,} ){1,3}\p{Ll}+(?![sui])\p{Ll}s)\)$/u); return m && [m[1], m[2]]; };
  /** "The goal of skinning is to move the surface along with the bones", or null where that is no sentence. */
  function labelled([thing, label], a, known) {
    const said = a.kind === 'list' ? '' : inside(a.said, known).replace(/^(?:is|are) (?=to )/, ''), [w = ''] = said.split(' '), of = `${a.kind === 'list' && a.items.length > 1 && a.items.length < 13 && !/\d/.test(thing) && /^(?:types|kinds|parts|components|steps|goals|objectives|applications)$/.test(label) ? `${inWords(a.items.length)} ` : ''}${label} of ${Isk.ofWhat([thing, label], known)}`, are = isPlural(label) ? 'are' : 'is';
    // "To prevent dengue, remove standing water and use nets at night."
    const way = { prevention: 'prevent', treatment: 'treat', management: 'manage', diagnosis: 'diagnose' }[label.replace(/s$/, '')] || (label === 'diagnosis' && 'diagnose');
    if (a.kind === 'list' && way && a.items.every((s) => (isDeed(s) || maybeDeed(s) === 'deed') && !/[?:.]/.test(s))) return `to ${way} ${termInside(thing, known)}, ${Isk.listing(a.items.map((s) => inside(s, known)))}`;
    if (a.kind === 'list') return a.points ? null : `the ${of} ${a.items.length > 1 ? 'are' : 'is'} ${Isk.listing(a.items.map((s) => inside(s, known)))}`;
    if (a.rest || !said) return null;
    if (/^(?:goal|purpose|aim|objective|function|role|use)s?$/.test(label) && (w === 'to' || (VERBS.has(w) && !isWhole(said)))) return `the ${of} ${are} ${w === 'to' ? '' : 'to '}${said}`;
    if (/^examples?$/.test(label)) return isWhole(said) || a.kind === 'whole' || !/^(?:noun|loose)$/.test(a.kind) ? null : `${isPlural(said.split(/ (?:of|in|with|for|that) /)[0]) || / and |, /.test(said) ? `examples of ${termInside(thing, known)} are` : `an example of ${termInside(thing, known)} is`} ${a.kind === 'noun' ? withArticle(said) : said}`;
    return a.kind === 'noun' ? `the ${of} ${are} ${withArticle(said)}` : null;
  }

  /** What one thing does, said of many, and the other way round: "holds the DNA and directs the cell" <-> "hold the DNA and direct the cell". '' where a verb is not certain. */
  Isk.inNumber = function (said, many) {
    const [first] = said.match(/^[\p{L}'\u2019]+/u) || [''], root = baseOf(first) || (first === 'is' ? 'are' : first === 'was' ? 'were' : first), one = root !== first;
    if (AUX.has(first) && !/^(?:is|are|was|were|has|have|does|do)$/.test(first)) return said;
    if (one !== many && (one || VERBS.has(first) || AUX.has(first))) return said;
    if (one ? !(VERBS.has(root) || AUX.has(root)) : !VERBS.has(first) && !AUX.has(first)) return '';
    let certain = true;
    const rest = said.slice(first.length).replace(/(,(?: and| or)?| and| or) (\p{Ll}+)(?=(?: (\p{L}+))?)/gu, (all, join, v, on = '', at, text) => {
      // "controls what enters and leaves the cell": the second verb goes with the inner one, and stays as it is.
      const inner = /^ /.test(join) && text.slice(0, at).match(/ (?:what|that|which|who|when|where|how|if|because|while|whether) (?:[^,;]* )?(\p{L}+)$/u);
      if (inner && baseOf(inner[1])) return all;
      const base = one ? baseOf(v) : VERBS.has(v) && !baseOf(v) ? v : '';
      if (!base) return all;
      if (NOUNISH.has(base) && !(THING.has(on) || /^(?:it|them|him|us|you)$/.test(on) || isPlural(on) || MASS.has(on))) { certain = certain && (PREP.has(on) || !on); return all; }
      return `${join} ${one ? base : withS(base)}`;
    });
    return certain ? `${one ? root : withS(first)}${rest}` : '';
  };

  /** "There are four stages of mitosis.", for a list whose items are explained right after it. Else null. */
  Isk.howMany = function (card, known, a) {
    const n = a.items.length;
    if (a.points || n < 2 || n > 10) return null;
    if (a.tagalog) { const what = tagalogClass(a, known).replace(/^mga /, ''); return /^(?:uri|elemento|bahagi|hakbang|katangian|sangkap|antas|yugto|dahilan|epekto|sanhi|anyo|layunin|tungkulin)\b/i.test(what) ? `May ${BILANG[n]}${/[aeiou]$/.test(BILANG[n]) ? 'ng' : ' na'} ${what}.` : null; }
    return a.of && !a.of.open && !/\d/.test(a.of.many) && (a.of.tail || a.of.many.includes(' ')) ? `There are ${inWords(n)} ${a.of.many}${a.of.tail}.` : null;
  };

  /** "Largest planet" -> "the largest planet". */
  // "The longest river is the Nile River", but "... is Vatican City".
  const THE_NAME = /^(?:\p{Lu}[\p{L}'\u2019.-]* )+(?:River|Ocean|Sea|Desert|Islands|Mountains|Canal|Strait|Peninsula|Republic|Empire|Dynasty|Revolution|Constitution|Movement|Eagle)$/u;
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

  /** A long meaning in short, for a question: without examples in brackets, and up to a comma or "which", never inside brackets. */
  Isk.inShort = function (text, most = 26) {
    // "perhaps the most important job of an administrator, and it is also the job that ...": two sentences in one
    const [, one] = text.match(/^(.{20,}?), (?:and|but) (?:it|they|he|she) (?:is|are|was|were|has|have|can|also|does|do)\b/) || [];
    if (one && one.split(' ').length > 4) return Isk.inShort(one, most);
    // "contains only chlorophyll a, PSII contains mostly ...": what comes then is said of another one.
    const [, own, does = ''] = text.match(/^((?!(?:when|whenever|where|if|because|although|though|since|as|after|before|once|unless|until|while|in|on|at|for|with|from|by)\b)[^,;:]{12,}), (?:the )?\p{Lu}{2,}\d* ([\p{Ll}]+)\b/iu) || [];
    if (own && own.split(' ').length > 2 && (AUX.has(does) || (/s$/.test(does) && baseOf(does)))) return own;
    if (text.split(' ').length <= most) return text;
    const bare = text.replace(/ \((?:e\. ?g\.|i\. ?e\.|such as|for (?:example|instance)|like|including)[^()]*(?:\([^()]*\)[^()]*)*\)/gi, '');
    if (bare !== text) return Isk.inShort(bare, most);
    let best = '', later = '', whole = 0, listed = 0;
    for (const m of text.matchAll(/(?:,|;| which| in order to| such as| so that| \(|\.(?= [\p{Lu}"\u201c]))/gu)) {
      if (m[0] === '.' && (!/[\p{Ll}\d)"\u201d]{2}$/u.test(text.slice(0, m.index)) || /\b(?:e\.g|i\.e|etc|vs|al|Dr|Mr|Mrs|St|No)$/.test(text.slice(0, m.index)))) continue;
      const head = text.slice(0, m.index).replace(/[,;]$/, ''), n = head.split(' ').length;
      // Of the next sentence it takes nothing or enough: no "... find it out. For example".
      if (m[0] === '.') { if (n > 4 && n <= most) best = head; else if (n > 4) later = later || head; whole = m.index + 1; continue; }
      // Not in the middle of a list: "fighters from Manila, Laguna" of "Manila, Laguna, and Batangas". With a thing between two commas,
      // "position, rotation, or scale", the last one is a thing too, also when its word can be a verb.
      if (m[0] === ',' && m.index < listed) continue;
      const [run, thing] = (m[0] === ',' && text.slice(m.index).match(/^, ((?:[^\s,;.]+ ){0,2}[^\s,;.]+), (?:and|or) /)) || [], w1 = run && thing.split(' ')[0].toLowerCase();
      if (run && !VERBS.has(w1) && !baseOf(w1) && !fromPast(w1) && !AUX.has(w1) && !PREP.has(w1) && !DET.has(w1) && !/ing$|^(?:which|who|whose|where|when|while|but|so|as|because|although|if|it|they|he|she|this|that|these|those|then|therefore|thus|also|there|we|you|even|not|only|usually|often|respectively|however)$/.test(w1)) { listed = m.index + run.length; continue; }
      const more = m[0] === ',' ? text.slice(m.index).match(/^,(?! \p{Ll}+ing \p{Ll})(?: (?!(?:which|who|where|when|while|but|so|as|because|although|if|with|by|in|on|at|for|from|to|the|an?|it|they|he|she|this|that|not)\b)(?:[^\s,;.]+ ){0,3}[^\s,;.]+,)*(?: (?!(?:which|who|where|when|while|but|so|as|because|although|if|with|by|in|on|at|for|from|to|it|they|he|she|this|that|not)\b)(?:[^\s,;.]+ ){0,3}[^\s,;.]+)? (?:and|or) (([^\s,;.]+)[^,;.]*)/u) : null;
      if (more && !VERBS.has(more[2]) && !baseOf(more[2]) && !fromPast(more[2]) && !AUX.has(more[2]) && !isWhole(capital(more[1])) && !/^(?:it|they|he|she|this|that|these|those|then|therefore|thus|also|so|there|we|you|even|not|only|usually|often)$/i.test(more[2])) continue;
      if (whole && (head.slice(whole).trim().split(' ').length < 6 || /^(?:for (?:example|instance)|examples?|also|so|thus|therefore|however|then|that is|in (?:addition|fact|other words)|moreover|instead|otherwise|likewise|similarly|finally|additionally|furthermore|e\.g|i\.e)\b/i.test(head.slice(whole).trim()))) continue;
      // "..., so that even if one of them fails, the others go on": a condition without what follows says nothing.
      if (/(?:^|\b(?:that|so) )(?:even )?(?:if|when|whenever|although|though|because|since|unless|once|while|after|before)\s[^,;]*$/i.test(head)) continue;
      if (n < 9 || head.split('(').length !== head.split(')').length || head.split('\u201c').length !== head.split('\u201d').length || /\b(?:and|or|of|the|an?|to|in|with|by|for|from|as|that|through|on|at|into|onto|under|over|between|among|during|within|upon|than|across|against|about|toward|towards)$/i.test(head)) continue;
      if (n <= most) best = head; else later = later || head;
    }
    return best || later || text;
  };

  const CUT_OFF = /^\S+(?: \S+)? to$|\s(?:is|are|was|were) (?:more |most |less )?(?!likely|only|early|daily|family|weekly|monthly|yearly|friendly|costly|elderly|lonely|deadly|orderly)\p{L}+ly$|,\s(?:compute|calculate|solve|evaluate|find|let)$|(?:[,:(\u2026\u2013-]|\s(?:and|or|of|the|an?|very|while|whereas|which|by|from|including|into|than|their|its|(?:fought|served|born|died|participated|enrolled|engaged|involved|resulted|succeeded|stationed|held|published|founded) in)|(?:^|[^s]|(?:^|[^a])s)\ssuch)$|\ufffd|[\ue000-\uf8ff]/u;
  Isk.isEven = (s) => s.split('(').length === s.split(')').length && (s.match(/["\u201c\u201d]/g) || []).length % 2 === 0;
  /** Can this stand in a question as it is: a text with an end, and with both halves of its brackets? */
  /**
   * Words out of the boxes of a drawing, one behind the other: "Alice, Channel, Data, control messages, Sender, Data, Receiver". What was
   * torn out gives itself away: a label is there twice, "Alice's" stands alone, "m" is one letter, "Server" behind "Web server" is half a
   * name. A list that somebody wrote has none of that.
   */
  Isk.isTorn = function (parts) {
    if (parts.length < 4 || parts.some((p) => p.split(' ').length > 4 || /=/.test(p))) return false;
    const low = parts.map((p) => p.toLowerCase()), few = (test) => { const n = parts.filter(test).length; return n && n <= parts.length * 0.34 ? n : 0; };
    let signs = few((p) => /^\p{Ll}/u.test(p)) ? 0.5 : 0;
    signs += few((p) => /^\p{L}$/u.test(p)) + few((p) => /^\p{Lu}\p{L}*[\u2019']s$/u.test(p)) + Math.max(0, Math.min(2, few((p) => !p.includes(' ') && (HOW.test(p.toLowerCase()) || /[^e]ed$/.test(p))) - 1)) / 2 + (parts.filter((p) => /^\p{Lu}{2}\p{Ll}{2,}$/u.test(p)).length > 1 ? 1 : 0); // "LHip, RHip"
    parts.forEach((p, i) => {
      if (low.indexOf(low[i]) < i || /^\([^()]*\)$|^[\u2190-\u21ff]/.test(p) || /^[Aa]nd (?!more)|\s(?:de|del|of|the|an?|and|to|by|with|in|on|for|can|is|are)$/.test(p)) signs++;
      else if (!p.includes(' ') && low.slice(0, i).some((q) => q.endsWith(` ${low[i]}`))) signs++;
      else if (!p.includes(' ') && low.slice(i + 1).some((q) => q.startsWith(`${low[i]} `))) signs += 0.5; // "Original, IP hdr, Original IP"
    });
    return signs >= 1;
  };
  Isk.isSound = (s) => !CUT_OFF.test(s.trim()) && !/\p{L} ,/u.test(s) && !/\b(?:such as|including|includes?|are): \S+$/.test(s.trim()) && Isk.isEven(s) && s.split('\u00ab').length === s.split('\u00bb').length;

  /** A text that will stand between quotation marks itself. */
  /** A text to put in quotation marks: without a pair around all of it, and with single ones inside. */
  const noQuotes = Isk.noQuotes = (s) => s.replace(/^["\u201c]([^"\u201c\u201d]+)["\u201d](\.?)$/, '$1$2').replace(/\u201c/g, '\u2018').replace(/\u201d/g, '\u2019');
  const cut = (s, most) => (s.length <= most ? s : `${s.slice(0, most).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')}\u2026`);

  /**
   * A question whose answer is the term, as { ask, text }. `ask` is only there for a sentence to complete. `among`:
   * options follow, so "Which of the following" fits. `one`: what the answer is ("stage of mitosis"), when it stands
   * in such a list. `turn` picks one of the ways to say it.
   */
  Isk.questionOf = function (card, options = {}) {
    const q = question(card, options) || '';
    return typeof q === 'string' ? { ask: '', text: q } : q;
  };
  function question(card, { known = NOTHING, among = false, one = '', turn = 0, apart = Isk.takeApart(card, known) } = {}) {
    const a = apart, label = a.tagalog || a.kind === 'list' ? null : labelOf(a.term), said = Isk.hideTerm(a.said || '', label ? label[0] : a.term), hidden = said.includes('_____'), pick = (...ways) => ways[turn % ways.length];
    const ask = (s) => `${capital(single(s)).replace(/[.?!\s]+$/, '')}?`, quote = (s) => { const t = capital(noQuotes(cut(s, 320))); return `\u201c${t}${/[.!?\u2026]\u2019?$/.test(t) ? '' : '.'}\u201d`; };
    const complete = (what) => ({ ask: what, text: asSentence(said) });
    const which = one ? `which ${one}` : a.command ? `which ${a.command}` : among ? 'which of the following' : a.person ? 'who' : 'what';
    if (a.points) {
      // Two or three remarks that belong together: whose are they?
      const all = a.items.filter((s) => s.split(' ').length > 1 && s.split(' ').length < 17 && !Isk.hideTerm(s, a.term).includes('_____') && Isk.isSound(s)), some = all.slice(turn % 2 && all.length > 3 ? 1 : 0).slice(0, 3);
      return some.length < 2 || some.join(' ').split(' ').length < 5 ? null : a.tagalog ? `Ano ang ipinaliliwanag ng aralin dito? ${quote(some.join('; '))}` : `${among ? 'Which of these' : 'What'} does the lesson explain with these words? ${quote(some.map((s, i) => (i ? inside(s, known) : s)).join('; '))}`;
    }
    if (a.kind === 'list' || a.kind === 'columns') return null;
    if (label && !hidden && said) return /^examples?$/.test(label[1]) ? (among ? `\u201c${capital(noQuotes(said))}\u201d is an example of which of the following?` : `What is \u201c${noQuotes(said)}\u201d an example of?`) : `${among ? 'Which of the following' : 'What'} has this ${singular(label[1])}? ${quote(a.said)}`;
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
    if (a.kind === 'whole') return hidden ? complete('Complete the sentence') : `${among ? 'Which of these' : 'What'} does the lesson explain with this statement? ${quote(a.said)}`;
    if (a.kind === 'role') return ask(`which of ${among ? 'these' : 'the terms'} describes \u201c${a.said}\u201d`);
    if (a.kind === 'short') return ask(`which abbreviation stands for ${said}`);
    if (a.kind === 'loose' && !hidden && a.person) return `Who is described here? ${quote(a.said)}`;
    if (a.kind === 'loose' && !hidden) {
      const n = a.said.split(' ').length;
      if (Isk.isCommandLine(said)) return ask(`what is \u201c${said}\u201d used for`);
      if (n < 4 && !Isk.isRemark(said)) return ask(`${among ? 'which of the following' : 'which term'} goes with \u201c${said}\u201d`);
      if (n < 18 && !/[.!?;:]\s/.test(said)) return ask(`${among ? 'which of these' : 'what'} does the lesson describe as \u201c${noQuotes(inside(said, known))}\u201d`);
    }
    if (a.kind === 'loose' || a.kind === 'aim' || hidden) return `Which term fits this description? ${quote(said)}`;
    const long = a.long > 28;
    switch (a.kind) {
      case 'noun': {
        const what = Isk.inShort(a.bare ? withArticle(a.said) : a.said).replace(/^(\S+ \S+ \S+ [^,]*), so (?:the|it|they|that|this|there|an?|you|we) .*$/, '$1');
        // "A national hero who wrote ...": which one?
        const did = a.person && !a.plural && what.match(/^(?:an?|the) (?!(?:first|last|only|same|one|main|most|\p{L}+est|person|man|woman)\b)([^,]{3,60}?),? who (\p{Ll}+ .+)$/u);
        if (did) return ask(`which ${did[1]} ${did[2]}`);
        if (a.person) return ask(`who ${a.old || !/\b(?:is|are|has|god|gods|goddess)\b/.test(what) ? 'was' : 'is'} ${what}`);
        // "Which device turns signals into data?", not "which device is a device that turns ...".
        const own = one && what.match(new RegExp(`^(?:an?|the) ${escaped(one.replace(/ (?:of|in|for) .*$/, '').split(' ').pop())} (?:that|which|who) (?=(\\p{Ll}+) )(.+)$`, 'u'));
        if (own && (AUX.has(own[1]) || baseOf(own[1]) || fromPast(own[1]))) return ask(`which ${one} ${own[2]}`);
        if (one) return ask(`which ${one} is ${what}`);
        if (/, (?:and|but) [^,]+, (?:it|they) /.test(what)) return `Which term fits this description? ${quote(a.said)}`; // "a program, and like any program, it has ..."
        if (/^(?:who|how|why|whether) /.test(what)) return ask(`which term refers to ${what}`);
        if (/^[^,]*: \p{Ll}/u.test(what)) return ask(`${among ? 'which of these' : 'what'} does the lesson describe as \u201c${noQuotes(what)}\u201d`); // "a lifeless thing: it just sits there on the disk"
        return ask(pick(`what do you call ${what}`, among && !long ? `which term refers to ${what}` : `what is the term for ${what}`, `what do you call ${what}`));
      }
      case 'be': return ask(`${a.person && !one ? 'who' : /^is for /.test(a.said) && !a.command && !one ? `which ${headOf(a.term).toLowerCase()}` : which} ${a.said.replace(/^are\b/, 'is').replace(/^were\b/, 'was')}`);
      case 'verb': {
        if (a.one) return ask(`${a.person ? 'who' : among || one ? which : 'what'} ${Isk.inShort(a.one, 30)}`);
        // "Describe, explain and predict" all need the same ending, so such a chain is quoted.
        const first = a.said.match(/^[\p{L}'\u2019]+/u)[0], one1 = !a.plural ? first : /^(?:have|do|are|were)$/.test(first) || (!AUX.has(first) && !(baseOf(first) || /[^s]s$|sses$/.test(first))) ? withS(first) : first, after = a.said.slice(first.length).replace(/^ (and|or) (\p{Ll}+)/u, (m, c, v) => (a.plural && VERBS.has(v) ? ` ${c} ${withS(v)}` : m));
        if (one1 !== first && (after[0] === ',' || / and \p{Ll}+ (?:the|a|an|its|their)\b/u.test(after) && VERBS.has((after.match(/ and (\p{Ll}+)/u) || [])[1]))) return `Which term fits this description? ${quote(a.said)}`;
        return ask(`${a.person ? 'who' : among || one || a.command ? which : 'what'} ${Isk.inShort(one1 + after, 30)}`);
      }
      case 'past': return ask(`${a.person ? 'who' : among || one ? which : 'what'} ${Isk.inShort(a.said)}`);
      case 'passive': return ask(`${a.person ? 'who' : among || one || a.command ? which : 'what'} ${a.old ? 'was' : 'is'} ${Isk.inShort(a.said)}`);
      case 'doing': return ask(a.state ? `what do you call the state of ${a.said}` : a.said.startsWith('to ') ? `which term means ${Isk.inShort(doingIt(a.said) || a.said)}` : pick(`what is the term for ${Isk.inShort(a.said)}`, `which term means ${Isk.inShort(a.said)}`));
      case 'goal': return ask(`${among || one ? which : 'what'} serves ${a.said}`);
      case 'sense': return ask(`which ${a.sign ? 'symbol stands for' : a.term.includes(' ') ? 'phrase means' : 'word means'} \u201c${a.said}\u201d`);
      case 'place': return ask(one ? `which ${one} is ${a.said}` : `what do you call the place ${a.said}`);
      case 'states': return ask(`which ${headOf(a.term).toLowerCase()} states that ${a.said}`);
      case 'means': return ask(`which ${one || 'term'} means that ${Isk.inShort(a.said, 30)}`);
      case 'in': return `Which ${one || (HAPPENS.test(headOf(a.term)) || /^(?:act|policy|treaty)$/i.test(headOf(a.term)) ? headOf(a.term).toLowerCase() : /(?:[ts]ion|sis|ing|cycle)$/i.test(headOf(a.term)) && !/^(?:version|edition|section|portion|option|region|religion|location|position|notion|resolution|exposition|recession|depression|inflation|discrimination|condition|situation|religion|exception|abstraction|tradition)$/i.test(headOf(a.term)) ? 'process' : 'term')} is described here? ${quote(a.said)}`;
      default: return ask(`what do you call it ${a.said}`); // when
    }
  }

  /** "Give the four stages of mitosis." */
  Isk.askForAll = function (card, known = NOTHING, a = Isk.takeApart(card, known)) {
    const n = a.items.length;
    if (a.tagalog) { const what = tagalogClass(a, known); return `Ibigay ang ${/^(?:mga|isa|dalawa|tatlo|apat|lima|anim|pito|walo|siyam|sampu|\d)/i.test(what) || !BILANG[n] ? what : `${BILANG[n]}${/[aeiou]$/.test(BILANG[n]) ? 'ng' : ' na'} bahagi ng ${what}`}.`; }
    const name = a.how && subject({ ...a, kind: a.how === 'is' ? 'list' : 'noun', said: '', bare: false }, known).replace(/^(?:The|An?) (?=.)/, (x) => (a.how === 'can' ? '' : x.toLowerCase()));
    if (a.how) return a.how === 'can' ? `What ${inWords(n)} ${/^(?:new|ready|running|waiting|terminated)$/i.test(a.items[0]) ? 'states' : 'kinds'} of ${name} does the lesson name?` : `What ${inWords(n)} words does the lesson use to describe ${name}?`;
    if (!Isk.isClassName(a)) return `What ${inWords(n)} things does the lesson list under \u201c${a.term}\u201d?`;
    return `${['Give', 'List', 'Name'][a.term.length % 3]} the ${inWords(n)} ${a.of.many}${a.of.tail}${a.of.open ? ' in the lesson' : ''}.`;
  };

  /** A question about the term itself; the answer is its meaning. */
  Isk.askAbout = function (card, known = NOTHING, a = Isk.takeApart(card, known), turn = 0) {
    const name = Isk.asWord(subject(a, known).replace(/^(?:The|An?) (?=.)/, (x) => x.toLowerCase())), are = a.plural && !(a.kind === 'noun' && oneOf(a.said)) ? 'are' : 'is', does = a.plural ? 'do' : 'does';
    const label = a.tagalog || a.kind === 'list' ? null : labelOf(a.term);
    if (label) return /^examples?$/.test(label[1]) ? `Which of the following is an example of ${termInside(label[0], known)}?` : `What ${isPlural(label[1]) ? 'are' : 'is'} the ${label[1]} of ${Isk.ofWhat(label, known)}?`;
    if (a.kind === 'be' && /^(?:is|are) for /.test(a.said) && !a.command) return `What ${are} ${name} for?`;
    if (a.kind === 'loose' && Isk.isCommandLine(a.said)) return `Which command does the lesson give for \u201c${termInside(a.term, known)}\u201d?`;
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
    if (a.kind === 'means') return `What does the lesson say about ${name}?`;
    if (a.kind === 'role') return `${a.somebody ? 'Who' : 'What'} ${isOf(a)} ${roleOf(a, known)}?`;
    if (a.kind === 'sense') return `What does \u201c${a.term}\u201d ${a.sign ? 'stand for' : 'mean'}?`;
    if (a.kind === 'noun' || a.kind === 'doing') return turn % 2 ? `Which statement best describes ${name}?` : `What ${a.old ? (a.plural ? 'were' : 'was') : are} ${name}?`;
    const on = a.kind === 'verb' && a.said.match(/^(\p{Ll}+) (on|to|for|with|from|in) (?!\p{Ll}+ (?:to|by)\b)/u);
    if (on && LINKED.test(a.said) && !/^(?:refer|occur|happen|belong|stand|begin|start|end|lead|result|carr|take|come|go|act)/.test(on[1])) return `What ${does} ${name} ${baseOf(on[1]) || on[1]} ${on[2]}?`;
    if (a.kind === 'verb' && !ABSTRACT.test(headOf(a.term)) && !/^(?:has|have|is|are|was|were|can|refers?|occurs?|happens?|consists?|depends?|means?|belongs?|stands?|contains?|includes?)\b/.test(a.said)) return `What ${does} ${name} do?`;
    return turn % 2 ? `Which of the following is true of ${name}?` : `Which statement about ${name} is correct?`;
  };

  // What a list is called when its items are the kinds, the parts or the steps of something. "Files" over four remarks is only a heading.
  const KINDS = words('types kinds forms sorts categories classes classifications stages steps phases levels layers tiers parts components elements subsystems systems goals aims objectives purposes functions uses roles duties responsibilities tasks characteristics features properties qualities traits attributes criteria principles laws rules theories models methods techniques strategies approaches ways factors causes effects reasons results advantages disadvantages benefits limitations examples branches areas fields divisions sectors groups generations eras periods dimensions structures ps cs tools devices instruments materials resources sources requirements algorithms protocols operations services standards patterns modes topologies architectures attacks threats risks vulnerabilities violations controls policies processes activities skills rights values states conditions schools movements seasons senses organs nutrients vitamins planets continents regions islands provinces oceans heroes presidents leaders writers novels works colors shapes languages databases options mechanisms issues challenges problems solutions signs symptoms diseases queues ranges');
  /** Can an item be called "one of the four stages of mitosis"? */
  Isk.isClassName = (a) => Boolean(a.of) && (KINDS.has(a.of.many.split(' ').pop().toLowerCase()) || a.of.tail !== '' || /^(?:the )?(?:\d+|two|three|four|five|six|seven|eight|nine|ten|main|major|basic) /i.test(a.term));
  /** "Maybe good enough", "not enough", "very fast": says how something is, and names nothing. */
  Isk.isRemark = (text) => /^(?:maybe|perhaps|probably|possibly|usually|often|sometimes|mostly|mainly|not|no|never|always|very|too|quite|rather|almost|nearly|just|only|also|still|good|bad|better|worse|best|worst|enough|cannot|can|does|has|is|are|(?!family|supply|assembly|italy|july|ally|reply|jelly|belly)\p{L}+ly)\b|\b(?:enough|only|fast|slow|good|bad|better|worse|well|first|last)$/iu.test(text.trim());
  /** "yum -y install python", "/sbin/shutdown -h now". */
  Isk.isCommandLine = (text) => { const t = text.trim(), low = t.charAt(0).toLowerCase() + t.slice(1); return /\s/.test(t) && !/[.;]\s/.test(t) && (/^(?:\$ |# )?\/(?:s?bin|usr|etc|opt|var)\//.test(t) || (COMMANDS.has(low.split(/\s+/)[0]) && !DET.has(low.split(/\s+/)[1]))); };

  /** Is the thing that a meaning names more than one: "the programs that ..."? */
  Isk.namesMany = (said) => { const all = said.split(/\s+/), low = all.map((w) => w.toLowerCase()), end = low.findIndex((w, i) => i && (PREP.has(w) || /^(?:that|which|who|whose|used|to|and|or)$/.test(w) || /[^e]ed$/.test(w))); return isPlural(all[(end < 0 ? all.length : end) - 1] || ''); };

  /** Does this word tell how something is: "slow", "expensive"? */
  Isk.isQuality = (w) => HOW.test(w.toLowerCase()) || ADJECTIVE.has(w.toLowerCase()) || NEEDS_BE.has(w.toLowerCase());
  /** "new", "running" and "terminated" are no things. In a question they are only words, so they get quotation marks. */
  Isk.asWord = (name) => { const low = name.toLowerCase(); return !/\s/.test(name) && !isThingWord(low) && (Isk.isQuality(low) || /(?:ing|ed)$/.test(low)) ? `\u201c${low}\u201d` : name; };
  /** "Advantages", "Notes": a word that only stands over what follows. */
  Isk.isHeadingWord = (term) => HEADING.test(term.trim().toLowerCase());
  /** Is this word certainly the name of something, and not how something is or what it does? */
  const NO_THING = /^(?:some|either|neither|rather|whether|together|another|however|moreover|never|ever|forever|former|latter|later|earlier|sooner|better|higher|lower|larger|smaller|faster|slower|greater|bigger|longer|shorter|stronger|weaker|newer|older|deeper|wider|upper|inner|outer|proper|clever|eager|bitter|tender|sober|different|significant|consistent|persistent|efficient|sufficient|present|recent|frequent|current|ancient|apparent|inherent|urgent|excellent|convenient|permanent|equivalent|dependent|independent|awesome|handsome|troublesome|tiresome)$/;
  const isThingWord = (w) => { const one = singular(w); return !NO_THING.test(w) && !(VERBS.has(w) && !NOUNISH.has(w)) && (canCount(one) || MASS.has(w) || COUNTED_ABSTRACT.test(one) || /(?:tion|sion|ment|ness|ity|ance|ence|ism|logy|sis)$/.test(one)) && !HOW.test(w); };
  Object.assign(Isk, { hasVerb, canCount, isThing: isThingWord, withArticle, inWords, isPluralWord: isPlural, singularOf: singular, insideSentence: inside, termInside, isDateTerm: isDate, firstSentence, isWholeSentence: isWhole, isPersonName: (name) => person(name, ''), plainWords: plainly, subjectOf: subject, headWord: headOf });
  Isk.VERBS = { all: VERBS, nounish: NOUNISH, baseOf, fromPast, fromIng, withS, linked: LINKED, prepositions: PREP, determiners: DET, helpers: AUX };
})(globalThis.Isk = globalThis.Isk || {});
