/* Words found in subject and room names in Philippine schools, in English and
 * Filipino. They put right letters that small print runs together ("Leaming",
 * "Ubrary") and help to tell a subject from a teacher's name.
 */
(function (Isk) {
  'use strict';

  Isk.SUBJECT_WORDS = new Set(`
    math mathematics algebra geometry trigonometry calculus precalculus differential integral equations analytic
    linear discrete numerical statistics statistical probability quantitative biostatistics methods analysis
    science sciences biology biological chemistry chemical organic inorganic analytical biochemistry physics physical
    earth environmental environment ecology geology astronomy botany zoology genetics microbiology parasitology
    anatomy physiology pathology pharmacology hematology histology immunology epidemiology laboratory lecture
    english filipino language languages linguistics grammar reading writing literature literary speech oral
    communication purposive communications composition creative nonfiction fiction poetry drama theater theatre
    komunikasyon kontekstwalisadong pananaliksik pagbasa pagsusuri pagsulat panitikan panitikang wika kultura kulturang
    pilipino larangan piling teksto disiplina iba't ibang sosyedad literatura retorika masining pagpapahayag
    araling panlipunan edukasyon edukasyong pagpapakatao pantahanan pangkabuhayan kasaysayan ekonomiks
    history histories philippine philippines rizal works life world contemporary global globalization asian western
    civilization government governance politics political constitution citizenship society societies social culture
    cultural sociology anthropology psychology psychological philosophy philosophical ethics ethical logic human
    humanities person personal personality development developmental understanding self gender art arts appreciation
    aesthetics music musical dance design drawing drafting painting graphics visual multimedia animation photography
    media information literacy journalism broadcasting public relations advertising
    computer computing programming program introduction fundamentals fundamental advanced intermediate basic general
    applied modern principles theories theory theoretical foundations foundation concepts practice practices
    practicum internship immersion training trainings seminar seminars research researches thesis capstone project
    projects inquiries investigations trends issues special topics topic elective electives
    data structures structure algorithms algorithm database databases networks networking network operating operations
    system systems software hardware engineering engineer engineers architecture architectural integration integrative
    technologies technology technical web mobile application applications interaction interface security assurance
    management managerial administration organization organizational strategic planning leadership entrepreneurship
    entrepreneurial mind business marketing accounting accountancy auditing audit taxation income finance financial
    economics microeconomics macroeconomics economy banking investment cost costing reporting statement law laws
    obligations contracts commercial labor corporation partnership insurance international trade retail sales
    tourism hospitality hotel restaurant culinary kitchen food beverage service services housekeeping travel events
    nursing nutrition dietetics health healthcare community maternal child adolescent geriatric psychiatric clinical
    medical medicine midwifery pharmacy therapeutics assessment intervention skills disaster readiness risk reduction
    education educational teaching teacher teachers learning learner learners curriculum instruction instructional
    pedagogy facilitating inclusive guidance counseling values profession professional field study studies
    criminology criminal criminalistics justice enforcement forensic investigation correctional penology
    police national service civic welfare military reserve
    mechanics statics dynamics thermodynamics fluid fluids hydraulics materials deformable bodies surveying
    construction electrical electronics electronic circuits signals control automation robotics machine machines
    manufacturing industrial quality safety occupational civil mechanical structural transportation geotechnical
    agriculture agricultural agronomy crop crops soil soils animal husbandry fisheries forestry horticulture
    homeroom flag ceremony assembly computer livelihood christian religion religious theology living moral
    mother tongue penmanship spelling phonics arithmetic remedial enhancement movement competency exercise
    fitness wellness sports individual dual team rhythmic activities activity swimming physical culture
    academic purposes professional empowerment disciplines ideas engagement solidarity community organizing
    country learning regions region literature century first second third fourth cookery dressmaking bookkeeping
    carpentry plumbing welding automotive tailoring baking barbering cosmetology beauty care caregiving
    library laboratory gymnasium gym auditorium building covered court quadrangle grounds annex lobby canteen
    room hall online virtual center office studio workshop drafting avr lab comlab
    nstp cwts rotc mapeh pathfit humss stem
    bioethics therapy diet pediatrics obstetrics gynecology surgery surgical radiology radiologic dentistry dental
    optometry veterinary rehabilitation physiotherapy emergency hygiene sanitation demography research toxicology
    badminton volleyball basketball chess arnis athletics gymnastics aerobics outdoor recreation folk ballroom
    feasibility valuation actuarial econometrics logistics procurement customs brokerage merchandising banking
    compilers automata cloud cybersecurity forensics embedded microprocessors microcontroller telecommunications
    kinematics metallurgy geodetic photogrammetry hydrology estimates specifications utilities plane solid spherical
    calligraphy sculpture ceramics cinema film journalistic campus phonology syntax semantics morphology translation
    dalumat filipinolohiya kritikal matematika agham musika sining kalusugan teknolohiya sikolohiya sikolohiyang
    kabuhayan pantahanan pampanitikan ortograpiya retorika mabisang talumpati balagtasan
    maintenance behavior behaviour behavioral consumer complexity concrete constitutional consultation digital
    discourse drill experimental family folklore geography highway informatics juvenile delinquency kurikulum legal
    listening speaking marine maritime martial meditation mythology navigation seamanship nurse nurses portfolio
    preparation production report reports resource resources rural urban simulator simulation stylistics survey
    surveys synchronous asynchronous terminology university vocabulary club children monitoring evaluation
    measurement measurements instrumentation analytics intelligence artificial deep vision processing image natural
    parallel distributed platform platforms technopreneurship usability mining warehousing visualization modeling
    modelling optimization functions topology complex abstract vector matrix partial ordinary series waves optics
    heat electricity magnetism electromagnetics quantum nuclear mechatronics hydraulic pneumatic pneumatics
    cadastral cartography remote sensing geographic timber steel masonry reinforced prestressed bridge bridges
    estimating interior landscape housing acoustics lighting tropical pharmaceutical pharmacognosy dispensing
    compounding clinic hospital obstetric neonatal critical perioperative gerontology mental orthopedic kinesiology
    neuroanatomy neurology cardiology urinalysis phlebotomy mycology virology bacteriology serology blood
    histopathology cytology molecular biotechnology bioinformatics biophysics branding promotion promotions
    salesmanship franchising supply chain retailing negotiation investments credit collection treasury budgeting
    consolidated compensation recruitment performance negotiable instruments excise estate transfer tour tours
    guiding airline ticketing reservation reservations front cruise ecotourism destination destinations heritage
    bartending barista pastry gastronomy catering banquet menu differentiated exceptional literacies numeracy
    primary elementary secondary kindergarten early childhood play storytelling puppetry demonstration observation
    multigrade multicultural action narcotics arson ballistics fingerprint fingerprinting dactyloscopy polygraph
    polygraphy questioned documents victimology homeland terrorism cybercrime interrogation interview marksmanship
    custody probation parole evidence procedure procedures jurisprudence testimony patrol traffic cargo stability
    ship ships vessel deck watchkeeping meteorology oceanography engine marpol colregs steering auxiliary boilers
    refrigeration radar photojournalism videography cinematography editing audio sound typography illustration
    storyboarding character color printmaking fashion textile textiles choir band guitar piano voice orchestra
    choreography acting directing scriptwriting playwriting recollection eucharistic devotion bible biblical
    catechism scripture scriptures gospel sacraments christology morality mandarin chinese japanese nihongo korean
    spanish french german arabic foreign phonetics semiotics criticism correspondence debate argumentation
    persuasion interpretation feature editorial news wikang wikain pambansa rehiyon rehiyonal panulaan dulaan
    dulaang maikling kwento kuwento nobela nobelang panunuring panunuri kritisismo pagsasalin pagtuturo pagtataya
    ebalwasyon paghahanda kagamitan kagamitang panturo estruktura istruktura barayti baryasyon popular pilosopiya
    sanaysay batayang introduksyon introduksiyon interdisiplinaryong pangkalusugan pisikal pamamahala bokasyonal
    heograpiya daigdig pilipinas kontemporaryong isyu akademik sayaw awit malikhaing mapanuring wastong aaral aralin
    pagpakatao mabuting asal gawaing kagandahang pangkatawan freshman orientation convocation colloquium
    comprehensive review refresher bridging integrated correlation appraisal licensure recitation tutorial major
    minor object oriented event driven functional scripting server client infrastructure enterprise testing
    requirements agile game games rendering internet things free open source blockchain cryptography hacking
    penetration switching routing wireless cabling troubleshooting servicing installation wiring motor motors
    controls power plant plants generation transmission distribution renewable energy diesel gasoline chassis
    drivetrain vulcanizing machining foundry fabrication sheet metal blueprint smaw gtaw tile setting hairdressing
    nail massage spa handicraft weaving crafts craft bread contact domestic airconditioning irrigation drainage
    postharvest plantation orchard nursery propagation ornamental aquaculture capture fishing swine poultry
    ruminants livestock feeds breeding entomology weeds pest pests meat dairy preservation packaging sensory product
    products extension agribusiness cooperative cooperatives agrarian reform sustainable sustainability climate
    change conservation biodiversity wildlife watershed pollution waste sanitary water sewerage transport pavement
    railway airport harbor earthquake seismic wind loads limit states reliability finite element elements scheduling
    stochastic processes queuing inventory forecasting ergonomics factors workplace facilities layout decision
    support lean sigma time task meeting output bonding story counselling conduct manners good
  `.trim().split(/\s+/));

  /** Names that many schools have on their schedules. A blurry one is put right by the name that it is close to. */
  Isk.SUBJECT_NAMES = `
    Araling Panlipunan|Edukasyon sa Pagpapakatao|Edukasyong Pantahanan at Pangkabuhayan|Technology and Livelihood Education|Mother Tongue|Physical Education|Physical Education and Health|Homeroom Guidance|Christian Living Education|Values Education|Computer Education|Creative Writing|Creative Nonfiction|Speech and Theater Arts
    Oral Communication|Oral Communication in Context|Reading and Writing|Reading and Writing Skills|Komunikasyon at Pananaliksik|Komunikasyon at Pananaliksik sa Wika at Kulturang Pilipino|Pagbasa at Pagsusuri|Pagbasa at Pagsusuri ng Iba't Ibang Teksto|Filipino sa Piling Larangan|21st Century Literature|Contemporary Philippine Arts|Media and Information Literacy|English for Academic and Professional Purposes
    General Mathematics|Statistics and Probability|Earth Science|Earth and Life Science|Physical Science|Introduction to Philosophy|Introduction to the Philosophy of the Human Person|Personal Development|Understanding Culture, Society and Politics|Practical Research|Empowerment Technologies|Entrepreneurship|Inquiries, Investigations and Immersion|Research Project|Work Immersion|Disaster Readiness and Risk Reduction
    Pre-Calculus|Basic Calculus|General Chemistry|General Biology|General Physics|Capstone Project|Business Mathematics|Business Finance|Business Ethics|Applied Economics|Organization and Management|Principles of Marketing|Fundamentals of Accountancy|Philippine Politics and Governance|World Religions|Trends, Networks and Critical Thinking|Community Engagement|Disciplines and Ideas in the Social Sciences
    Understanding the Self|Readings in Philippine History|The Contemporary World|Mathematics in the Modern World|Purposive Communication|Art Appreciation|Science, Technology and Society|Life and Works of Rizal|Rizal's Life and Works|Gender and Society|Environmental Science|Philippine Popular Culture|National Service Training Program|Civic Welfare Training Service|Foreign Language|Great Books|The Entrepreneurial Mind
    Introduction to Computing|Computer Programming|Computer Fundamentals|Data Structures and Algorithms|Data Structures|Object-Oriented Programming|Event-Driven Programming|Integrative Programming and Technologies|Human Computer Interaction|Information Management|Information Assurance and Security|Database Management Systems|Advanced Database Systems|Operating Systems|Computer Networks|Networking|Web Development|Web Systems and Technologies|Mobile Application Development|Software Engineering|Systems Analysis and Design|System Analysis and Design|Systems Integration and Architecture|System Integration and Architecture|Systems Administration and Maintenance|System Administration and Maintenance|Social and Professional Issues|Application Development and Emerging Technologies|Capstone Project and Research|Discrete Mathematics|Quantitative Methods|Multimedia Systems|Computer Organization|Computer Architecture|Computer Architecture and Organization|Automata Theory and Formal Languages|Programming Languages|Design and Analysis of Algorithms|Algorithms and Complexity|Artificial Intelligence|Machine Learning|Data Analytics|Digital Logic Design|Technical Writing|Technical Support|Programming Logic and Design|Platform Technologies|Animation|Game Development|Cloud Computing
    College Algebra|Plane Trigonometry|Analytic Geometry|Differential Calculus|Integral Calculus|Differential Equations|Engineering Drawing|Engineering Mechanics|Engineering Economics|Engineering Economy|Engineering Management|Engineering Data Analysis|Computer-Aided Drafting|Statics of Rigid Bodies|Dynamics of Rigid Bodies|Mechanics of Deformable Bodies|Strength of Materials|Fluid Mechanics|Hydraulics|Hydrology|Thermodynamics|Structural Theory|Structural Analysis|Reinforced Concrete Design|Steel Design|Geotechnical Engineering|Highway Engineering|Transportation Engineering|Construction Methods|Construction Management|Quantity Surveying|Electronic Circuits|Electrical Circuits|Electronic Devices and Circuits|Logic Circuits and Design|Signals and Systems|Control Systems|Microprocessors|Embedded Systems|Chemistry for Engineers|Physics for Engineers
    Organic Chemistry|Inorganic Chemistry|Analytical Chemistry|Physical Chemistry|Biochemistry|Cell and Molecular Biology|Microbiology|Microbiology and Parasitology|Genetics|Ecology|Botany|Zoology|Anatomy and Physiology|Human Anatomy and Physiology|Theoretical Foundations of Nursing|Fundamentals of Nursing|Health Assessment|Health Education|Community Health Nursing|Maternal and Child Nursing|Medical Surgical Nursing|Nursing Informatics|Nursing Research|Nursing Care Management|Nutrition and Diet Therapy|Pharmacology|Medical Terminology|Biostatistics|Public Health
    Financial Accounting|Financial Accounting and Reporting|Fundamentals of Accounting|Cost Accounting|Cost Accounting and Control|Managerial Accounting|Management Accounting|Intermediate Accounting|Accounting Information Systems|Auditing and Assurance|Income Taxation|Business Taxation|Obligations and Contracts|Business Law|Law on Obligations and Contracts|Basic Microeconomics|Microeconomics|Macroeconomics|Financial Management|Human Resource Management|Operations Management|Marketing Management|Strategic Management|Project Management|Principles of Management|Total Quality Management|International Business and Trade|Good Governance and Social Responsibility|Business Research|Business Communication|Consumer Behavior|Feasibility Study
    The Teaching Profession|Child and Adolescent Learners and Learning Principles|Foundation of Special and Inclusive Education|Facilitating Learner-Centered Teaching|Assessment in Learning|Assessment of Learning|Technology for Teaching and Learning|Building and Enhancing New Literacies Across the Curriculum|The Teacher and the School Curriculum|Principles of Teaching|Educational Technology|Field Study|Practice Teaching|Curriculum Development|Developmental Reading|Children's Literature|Introduction to Linguistics|Language, Culture and Society|Structure of English|Teaching Science in the Elementary Grades|Teaching Mathematics in the Primary Grades
    General Psychology|Introduction to Psychology|Developmental Psychology|Social Psychology|Abnormal Psychology|Psychological Assessment|Theories of Personality|Experimental Psychology|Industrial Psychology|Introduction to Criminology|Criminal Law|Criminal Procedure|Law Enforcement Administration|Forensic Photography|Forensic Chemistry|Crime Detection and Investigation|Correctional Administration|Police Report Writing|Introduction to Sociology|Rural Sociology|Philippine History|World History|World Literature|Philippine Literature|Politics and Governance|Philippine Politics|Political Science
    Food and Beverage Service|Food Service|Kitchen Essentials and Basic Food Preparation|Bread and Pastry Production|Housekeeping|Front Office Operations|Events Management|Tourism and Hospitality|Philippine Tourism, Geography and Culture|Risk Management|Supply Chain Management|Crop Science|Crop Production|Soil Science|Animal Science|Animal Nutrition|Agricultural Economics|Agricultural Extension|Farm Management|Rural Development|Pest Management|Architectural Design|History of Architecture|Building Technology|Building Utilities|Theory of Architecture
  `.trim().split(/\s*[|\n]\s*/);
})(globalThis.Isk = globalThis.Isk || {});
