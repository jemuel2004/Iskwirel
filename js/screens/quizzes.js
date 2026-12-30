/* Quizzes: the list, choosing a length, taking one, and the score. Every reviewer is a
   quiz by itself, so nothing has to be written: js/quiz.js makes the questions. */
(function (Isk) {
  'use strict';
  const { html, icon } = Isk;

  const PRAISE = ['Tama!', 'Galing!', 'Correct!', 'Nice one!', 'Yes!'];
  const COMFORT = ['Not quite.', 'Almost.', 'Not this one.'];
  const PASSING = 75;
  const percent = (a) => Math.round(a.got / a.points * 100);
  const lastScore = (fromId) => Isk.state.attempts.find((a) => a.fromId === fromId);
  const dayOf = (a) => Isk.dayLabel(Isk.ymd(new Date(a.at)));

  /* ------------------------------------------------------------------ */
  /* List                                                                */
  /* ------------------------------------------------------------------ */

  /** One quiz: a sheet of paper with the last score in red pen, its name, and Start. */
  function quizLine({ id, title, subjectId }, { href, size, start, more }) {
    const last = lastScore(id), name = html`<strong>${title}</strong><small><span>${size}</span><span>${last ? html`<span class="sr">Last score ${last.got} out of ${last.points}, </span>Taken ${dayOf(last).replace(/^(Today|Yesterday)$/, (w) => w.toLowerCase())}` : 'Not taken yet'}</span></small>`;
    return html`<li data-key="${id}"><div class="line quiz-line">
      <span class="mini-paper" data-c="${Isk.subject(subjectId).color}" aria-hidden="true">${last && html`<b>${last.got}/${last.points}</b>`}</span>
      ${href ? html`<a class="line-main" href="${href}">${name}</a>` : html`<span class="line-main">${name}</span>`}
      <button type="button" class="btn btn-small btn-main" data-do="${start}" data-id="${id}" aria-label="Start: ${title}">${icon('play')}Start</button>${more}</div></li>`;
  }

  Isk.view('quizzes', {
    title: 'Quizzes',
    tab: 'quizzes',
    render() {
      const { attempts } = Isk.state;
      const reviewers = Isk.reviewers().filter((r) => Isk.usableCards(r.cards).length).sort((a, b) => b.updatedAt - a.updatedAt);
      // Earlier versions let people write their own questions. Those quizzes can still be taken.
      const written = Isk.state.quizzes.filter((q) => q.questions.some(Isk.isReady)), any = reviewers.length + written.length > 0;
      // The last score of each quiz is on its sheet of paper already. A list only tells more once one was taken again.
      const again = attempts.some((a) => lastScore(a.fromId) !== a);
      const head = Isk.pageHead({ title: 'Quizzes', pose: 'think', actions: any && Isk.uploadButton('quiz', 'Upload a file') });
      if (!any) {
        return html`${head}${Isk.draftZone('lesson') || Isk.uploadZone({ kind: 'quiz', title: 'Upload a lesson, get a quiz', text: 'Pick a PDF, a PowerPoint, a Word file or photos of the pages. I write the questions and check your answers.', label: 'Upload a file' })}`;
      }
      return html`${head}${Isk.draftNotice('lesson')}
        <div class="columns">
          ${reviewers.length > 0 && html`<section class="card" data-key="ready"><div class="section-head"><h2>Ready to take</h2></div>
            <ul class="lines">${reviewers.map((r) => quizLine({ ...r, title: Isk.nameOf(r) }, { href: `#/reviewers/${r.id}`, size: Isk.plural(Isk.usableCards(r.cards).length, 'term'), start: 'quizMe' }))}</ul></section>`}
          ${written.length > 0 && html`<section class="card" data-key="written"><div class="section-head"><h2>Written by you</h2></div>
            <ul class="lines">${written.map((q) => { const title = q.title || 'Untitled quiz'; return quizLine({ ...q, title }, { size: Isk.plural(q.questions.filter(Isk.isReady).length, 'question'), start: 'takeQuiz', more: Isk.acts({ id: q.id, name: title }, { remove: 'deleteQuiz' }, 'in-row') }); })}</ul></section>`}
          ${again && html`<section class="card" data-key="scores"><div class="section-head"><h2>Recent scores</h2></div>
            <ul class="scores">${attempts.slice(0, 6).map((a) => html`<li data-key="${a.id}"><strong>${a.title || 'Untitled'}</strong><span class="score-num">${a.got}/${a.points}</span>
              <div class="bar" aria-hidden="true"><span class="${percent(a) < PASSING && 'is-low'}" style="width:${percent(a)}%"></span></div><small>${dayOf(a)}</small></li>`)}</ul></section>`}
        </div>`;
    },
  });

  Isk.actions({ deleteQuiz: (el) => Isk.remove('quizzes', el.dataset.id, `Deleted "${Isk.brief(Isk.find('quizzes', el.dataset.id).title || 'Untitled quiz')}".`) });

  /* ------------------------------------------------------------------ */
  /* How long? Pad paper sizes, like in class                            */
  /* ------------------------------------------------------------------ */

  const SIZES = [[5, '¼ sheet', 'quarter'], [10, '½ sheet', 'half'], [20, '1 whole', 'whole']];
  const LEVELS = {
    easy: 'Mostly terms and their meanings. Good for a first look.',
    average: 'Terms, facts and comparisons, as in a usual quiz.',
    difficult: 'Close answers, small details and statements to judge.',
  };
  let plan = null;

  /** How many questions there are for what is chosen now. */
  function most(r) {
    const key = [plan.level, ...plan.types].join();
    return plan.most[key] = plan.most[key] || Isk.quizCapacity(r, plan.types, plan.level);
  }

  function planSheet() {
    const r = Isk.find('reviewers', plan.id), all = most(r);
    return Isk.sheetFrame(`Quiz: ${Isk.nameOf(r)}`, html`
      <form id="plan-form" class="plan" data-submit="startPlan">
        <fieldset class="field"><legend>How long?</legend>
          <div class="sizes">${SIZES.map(([n, name, size], i) => {
            const off = i > 0 && all <= SIZES[i - 1][0];
            const on = plan.count === n && !off || (!off && SIZES.slice(i + 1).some(([m]) => m === plan.count) && all <= n);
            return html`<button type="button" class="size" data-do="planCount" data-value="${n}" aria-pressed="${on ? 'true' : 'false'}" ${off && 'disabled'}>
              <span class="pad pad-${size}" aria-hidden="true"></span><strong>${name}</strong><small>${Isk.plural(Math.min(n, all), 'question')}</small></button>`;
          })}</div></fieldset>
        <fieldset class="field"><legend>How hard?</legend>
          ${Isk.segmented('How hard?', Object.entries(Isk.LEVELS), plan.level, 'planLevel')}
          <p class="hint" aria-live="polite">${LEVELS[plan.level]}</p></fieldset>
        <fieldset class="field"><legend>Kinds of questions</legend>
          <div class="chips">${Object.entries(Isk.TYPES).filter(([t]) => t !== 'list' || plan.lists).map(([t, label]) => html`<button type="button" class="chip chip-check" data-do="planType" data-value="${t}" aria-pressed="${plan.types.includes(t) ? 'true' : 'false'}">${icon('check')}${label}</button>`)}</div></fieldset>
      </form>`, html`<button class="btn btn-main btn-big btn-wide" form="plan-form" data-first>Start quiz</button>`);
  }

  function quizFromReviewer(id, { count, types, level }) {
    const r = Isk.find('reviewers', id);
    prepare({ from: 'reviewer', fromId: id, title: Isk.nameOf(r), back: `#/reviewers/${id}` }, () => Isk.makeQuiz(r, { count, types, level }), `Choosing from ${Isk.plural(Isk.usableCards(r.cards).length, 'term')}`);
  }
  const lastPlan = () => { const { quizCount, quizTypes, quizLevel } = Isk.state.settings; return { count: quizCount, types: [...quizTypes], level: quizLevel }; };

  Isk.actions({
    quizMe(el) {
      const r = Isk.find('reviewers', el.dataset.id), [list] = Isk.makeQuiz(r, { count: 1, types: ['list'] });
      plan = { id: r.id, ...lastPlan(), lists: Boolean(list && list.type === 'list'), most: {} };
      Isk.openSheet(planSheet);
    },
    planCount(el) { plan.count = Number(el.dataset.value); Isk.refreshSheet(); },
    planLevel(el) { plan.level = el.dataset.value; Isk.refreshSheet(); },
    planType(el) {
      const t = el.dataset.value;
      const next = plan.types.includes(t) ? plan.types.filter((x) => x !== t) : [...plan.types, t];
      if (next.some((x) => x !== 'list' || plan.lists)) plan.types = next; // always leave one kind on
      Isk.refreshSheet();
    },
    startPlan() {
      Isk.updateQuietly((s) => Object.assign(s.settings, { quizCount: plan.count, quizTypes: plan.types, quizLevel: plan.level }));
      quizFromReviewer(plan.id, plan);
    },
    takeQuiz(el) {
      const { id, title, questions } = Isk.find('quizzes', el.dataset.id);
      if (questions.some(Isk.isReady)) prepare({ from: 'quiz', fromId: id, title: title || 'Untitled quiz', back: '#/quizzes' }, () => Isk.playable(questions), 'Opening your questions');
    },
  });

  /* ------------------------------------------------------------------ */
  /* While the squirrel makes it                                         */
  /* ------------------------------------------------------------------ */

  const WATCHED = 1100; // so long one sees the questions being written, in milliseconds
  const MAKING = { reviewer: { title: 'Making your quiz', names: ['Choose', 'Write', 'Mix'] }, quiz: { title: 'Getting your quiz ready', names: ['Open', 'Read', 'Mix'] } };
  let goOn = null;

  /** Makes the questions and begins with them. Meanwhile one sees how it is made, in the same picture as when a file is read
   *  (js/making.js). A tap or Enter goes on at once, Escape goes back. With less motion it begins right away.
   *  `first`: what it does before there are questions. */
  function prepare(quiz, make, first) {
    if (Isk.calm()) { begin({ ...quiz, questions: make() }); return; }
    const { title, names } = MAKING[quiz.from], from = Isk.find(quiz.from === 'quiz' ? 'quizzes' : 'reviewers', quiz.fromId), cover = from.subjectId ? Isk.subject(from.subjectId).color : 'leaf', [, start, end] = Isk.STEPS;
    let questions = null, percent = 5, began = 0, timer = 0;
    const scene = () => {
      const n = questions ? questions.length : 0, done = percent === 100, at = Math.max(1, Math.ceil((percent - start) / (end - start) * n));
      return Isk.making({
        kind: 'quiz', from: { cover }, names, percent, done, tap: 'beginNow', title: done ? 'Ready!' : title, name: done ? `${Isk.plural(n, 'question')}. Good luck!` : quiz.title,
        text: done ? '' : !n ? first : percent < end ? `Question ${at} of ${n}` : 'Mixing them up',
      });
    };
    const work = () => {
      if (!questions) { questions = make(); began = Date.now(); }
      percent = Math.min(100, Math.round(start + (Date.now() - began) / WATCHED * (100 - start)));
      Isk.refreshSheet();
      if (percent < 100) timer = setTimeout(work, 60); else { Isk.madeIt(); timer = setTimeout(goOn, 480); }
    };
    const onKey = (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); goOn(); } };
    const stop = () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); goOn = null; };
    Isk.openSheet(scene, { stage: true, touched: true, onClose: stop });
    goOn = () => { stop(); begin({ ...quiz, questions: questions || make() }); };
    document.addEventListener('keydown', onKey);
    timer = setTimeout(work, 280); // the picture comes first: on a slow phone a long lesson takes a moment
  }

  Isk.actions({ beginNow() { if (goOn) goOn(); } });

  /* ------------------------------------------------------------------ */
  /* Taking a quiz                                                       */
  /* ------------------------------------------------------------------ */

  // The quiz in progress survives an accidental refresh. One of an earlier version has other questions.
  const KEEP = 'iskwirrel.quiz', VERSION = 2;
  let run = null;
  try { run = JSON.parse(sessionStorage.getItem(KEEP)); } catch { run = null; }
  if (run && run.version !== VERSION) run = null;
  const keep = () => { try { sessionStorage.setItem(KEEP, JSON.stringify(run)); } catch { /* refresh will start over */ } };

  function begin(quiz) {
    run = { ...quiz, version: VERSION, at: 0, marks: [], responses: [], done: false };
    keep();
    if (location.hash === '#/quiz') Isk.render(true); else Isk.go('#/quiz');
  }

  const truth = (q, v) => (q.tl ? (v ? 'Tama' : 'Mali') : v ? 'True' : 'False');
  const answerText = (q) => (q.type === 'truefalse' ? truth(q, q.answer) : q.type === 'list' ? q.answers.join('; ') : q.answer);
  const responseText = (q, r) => (q.type === 'choice' ? q.options[r] : q.type === 'truefalse' ? truth(q, r) : q.type === 'list' ? r.filter(Boolean).join('; ') : r) || 'No answer';

  // Long answers leave no room for the squirrel on a phone, and once one is chosen only that one and the right one are left.
  const letters = (texts) => (texts || []).join('').length;
  const isLong = (q) => q.prompt.length + letters(q.options) + letters(q.lines) > 300;

  /** The question. A blank is a line to write on; once it is answered, the right words stand there. */
  function wording(q, answered) {
    const parts = q.prompt.split(/_{3,}/), [before, after] = parts, why = q.why || '';
    const words = answered && parts.length === 2 && why.startsWith(before) && why.endsWith(after) && why.slice(before.length, why.length - after.length);
    // A formula stays on one line: "A = πr²".
    const whole = (text) => text.replace(/(^|\s)(\S{1,12}) = (?=\S)/g, '$1$2\u00a0=\u00a0');
    return parts.map((text, i) => html`${i > 0 && (words ? html`<b class="blank">${words}</b>` : html`<span class="blank"><span class="sr">blank</span></span>`)}${whole(text)}`);
  }

  const statements = (q, answered) => q.lines && html`<ol class="statements">${q.lines.map((text, i) => html`
    <li class="${answered && (q.truths[i] ? 'is-right' : 'is-wrong')}">${text}${answered && html` <em>${truth(q, q.truths[i])}</em>`}</li>`)}</ol>`;

  /** The right sentence, with the words in bold that the wrong one had changed. */
  function corrected(right, wrong) {
    const a = right.split(' '), b = wrong.split(' ');
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const changed = a.slice(i, a.length - j);
    return i + j && changed.length && changed.length < 6 ? html`${a.slice(0, i).concat('').join(' ')}<b>${changed.join(' ')}</b>${[''].concat(a.slice(a.length - j)).join(' ')}` : right;
  }

  /** What is right, in sentences: only where the answer alone does not tell, and never a whole long list. */
  function reasons(q) {
    const lines = (q.why || '').split('\n').filter(Boolean);
    if (letters(lines) > 240 && /^(?:remark|except|member|group)$/.test(q.form)) return [];
    if (q.type === 'truefalse') return q.answer ? [] : lines.map((text) => corrected(text, q.prompt));
    if (q.form === 'untrue') return lines.map((text) => corrected(text, q.answer));
    if (q.form === 'judge') return lines.map((text) => { const [, n, said] = text.match(/^(II?)\. (.*)$/); return html`${n}. ${corrected(said, q.lines[n.length - 1])}`; });
    return lines;
  }

  function answerArea(q, mark, response) {
    if (q.type === 'choice') {
      return html`<div class="options ${letters(q.options) > 200 && 'is-long'} ${mark && !mark.right && 'is-missed'}">${q.options.map((text, i) => {
        const state = !mark ? '' : text === q.answer ? 'is-right' : i === response ? 'is-wrong' : 'is-out';
        return html`<button type="button" class="option ${state}" data-do="answer" data-value="${i}" ${mark && Isk.raw('aria-disabled="true"')}><span class="letter" aria-hidden="true">${'ABCDEF'[i]}</span><span>${text}</span>${mark && text === q.answer && html`<span class="sr">(right answer)</span>`}</button>`;
      })}</div>`;
    }
    if (q.type === 'truefalse') {
      // The first letter of the answer is its key as well.
      return html`<div class="options options-two">${[true, false].map((v) => {
        const state = !mark ? '' : v === q.answer ? 'is-right' : v === response ? 'is-wrong' : 'is-out';
        return html`<button type="button" class="option ${state}" data-do="answer" data-value="${String(v)}" ${mark && Isk.raw('aria-disabled="true"')}><span class="letter" aria-hidden="true">${truth(q, v)[0]}</span><span>${truth(q, v)}</span></button>`;
      })}</div>`;
    }
    const count = q.type === 'list' ? q.answers.length : 1;
    return html`<form class="write ${mark && (mark.right ? 'is-right' : 'is-wrong')}" data-submit="answerTyped">
      ${Array.from({ length: count }, (_, i) => html`<label class="write-line ${mark && mark.marks && (mark.marks[i] ? 'is-right' : 'is-wrong')}">${count > 1 ? html`<span class="write-n">${i + 1}.</span>` : html`<span class="sr">Your answer</span>`}
        <input class="typed" value="${mark ? [].concat(response)[i] : ''}" ${mark && 'readonly'} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" enterkeyhint="${i < count - 1 ? 'next' : 'done'}" ${count === 1 && Isk.raw('placeholder="Type your answer"')} aria-label="Answer ${count > 1 ? i + 1 : ''}"></label>`)}
      ${!mark && html`<button class="btn btn-main btn-big">Check</button>`}
    </form>`;
  }

  // The answer is the one that is not so. What is so, nobody has read yet, not even who found it.
  const NOT_SO = /^(?:judge|except|untrue|mismatch)$/;
  // The right answer is a whole sentence that is marked already. It is not repeated below.
  const SAYS_ALL = /^(?:meaning|pairs|correct|differ|reason)$/;
  // The question itself says what the lesson says. Only the name is missing.
  const SAID_ABOVE = (q) => q.type !== 'choice' || q.form === 'term' || /_{3}/.test(q.prompt);

  /** What to say after an answer, and what the wrong answer really is: that is where one learns the most. */
  function explained(q, mark, response) {
    const why = reasons(q), full = html`<b>${q.answer}</b>`;
    if (q.type === 'list') { const missing = mark.right || mark.missing.join(mark.missing.some((s) => s.includes(',')) ? '; ' : ', '); return mark.right ? [] : [q.tl ? `Nakuha mo ang ${mark.got} sa ${mark.points}. Kulang pa: ${missing}.` : `You got ${mark.got} of ${mark.points}. Missing: ${missing}.`]; }
    if (mark.right) return mark.close ? [html`${mark.close === 'full' ? 'In full:' : 'Just watch the spelling:'} ${full}`] : q.type === 'truefalse' || NOT_SO.test(q.form) ? why : [];
    if (q.type === 'truefalse') return why.length ? why : [q.tl ? 'Tama ang pahayag.' : 'The statement is true.'];
    const taken = q.type === 'choice' ? q.means && Object.hasOwnProperty.call(q.means, q.options[response]) && q.means[q.options[response]] : q.cardId && Isk.sayOf(Isk.find('reviewers', run.fromId) || { cards: [] }, response);
    const about = taken && html`<span class="taken">${!/^Your answer/.test(taken) && (q.tl ? 'Tungkol sa sagot mo: ' : 'About your answer: ')}${taken}</span>`;
    if (SAYS_ALL.test(q.form) || (!why.length && !SAID_ABOVE(q))) return [about || (q.tl ? 'Nakamarka sa itaas ang tamang sagot.' : 'The right answer is marked above.')];
    return [...(SAID_ABOVE(q) ? [html`${q.tl ? 'Ang sagot ay' : 'The answer is'} ${full}.`] : why), about].filter(Boolean);
  }

  function feedback(q, mark, response) {
    const words = mark.right ? PRAISE : COMFORT;
    return html`
      <div class="feedback ${mark.right ? 'is-right' : 'is-wrong'}" role="status">
        <div><strong>${words[run.at % words.length]}</strong>${explained(q, mark, response).map((text) => html`<p>${text}</p>`)}</div>
        <button type="button" class="btn btn-main btn-big" data-do="nextQuestion" id="next-question">${run.at === run.questions.length - 1 ? 'See my score' : 'Next'}</button>
      </div>`;
  }

  Isk.view('quiz', {
    title: () => `Quiz: ${run.title}`,
    tab: 'quizzes',
    focus: true,
    exists: () => run && !run.done,
    render() {
      const { questions, at, marks, responses } = run;
      const q = questions[at], mark = marks[at];
      return html`<div class="focus ${isLong(q) && 'is-full'}">
        <header class="focus-top"><button type="button" class="icon-btn" data-do="leaveQuiz" aria-label="Leave the quiz">${icon('close')}</button>
          ${questions.length <= 20 ? html`<ol class="pips" aria-hidden="true">${questions.map((_, i) => html`<li class="${marks[i] ? (marks[i].right ? 'is-right' : 'is-wrong') : i === at && 'is-now'}"></li>`)}</ol>`
            : html`<div class="bar" aria-hidden="true"><span style="width:${at / questions.length * 100}%"></span></div>`}
          <span class="focus-count">${at + 1} of ${questions.length}</span></header>
        <div class="stage">
          <div class="perch" aria-hidden="true">${Isk.mascot('think', 'stage-sq')}</div>
          <article class="paper quiz-paper" data-key="q-${at}">
            <span class="q-num" aria-hidden="true">${at + 1}.</span>
            <h1 tabindex="-1" class="${q.prompt.length > 150 && 'is-long'}"><span class="ask">${q.ask}</span>${wording(q, mark)}</h1>
            ${statements(q, mark)}
            ${answerArea(q, mark, responses[at])}
          </article>
        </div>
        ${mark && feedback(q, mark, responses[at])}
      </div>`;
    },
    keys(e) {
      const q = run.questions[run.at];
      if (run.marks[run.at]) return;
      const key = e.key.toLowerCase();
      if (q.type === 'choice') {
        const i = /^[1-6]$/.test(key) ? Number(key) - 1 : /^[a-f]$/.test(key) ? key.charCodeAt(0) - 97 : -1;
        if (q.options[i] !== undefined) submit(i);
      } else if (q.type === 'truefalse' && /^[tfm]$/.test(key)) submit(key === 't');
    },
    mounted() { if (!run.marks[run.at]) focusAnswer(); },
  });

  function focusAnswer() {
    const box = document.querySelector('.typed');
    if (box && !document.activeElement.classList.contains('typed')) box.focus({ preventScroll: true });
  }

  function submit(response) {
    if (run.marks[run.at]) return;
    const q = run.questions[run.at], mark = Isk.grade(q, response);
    run.marks[run.at] = mark;
    run.responses[run.at] = response;
    keep();
    Isk.updateQuietly(() => (q.cardId ? Isk.markCard(run.fromId, q.cardId, mark.right) : Isk.studied()));
    Isk.render();
    Isk.setPose(document.querySelector('.stage-sq'), mark.right ? 'cheer' : 'oops', mark.right ? 1250 : 0);
    const next = document.getElementById('next-question');
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  Isk.actions({
    answer(el) {
      const q = run.questions[run.at];
      submit(q.type === 'choice' ? Number(el.dataset.value) : el.dataset.value === 'true');
    },
    answerTyped(form) {
      if (run.marks[run.at]) { Isk.run('nextQuestion'); return; }
      const boxes = [...form.querySelectorAll('.typed')], values = boxes.map((b) => b.value.trim());
      // In a list, Enter walks down to the next empty line before checking.
      const empty = boxes.find((b) => !b.value.trim());
      if (empty && (boxes.length === 1 || boxes.indexOf(document.activeElement) < boxes.length - 1 && document.activeElement.classList.contains('typed'))) { empty.focus(); return; }
      submit(boxes.length > 1 ? values : values[0]);
    },
    nextQuestion() {
      if (!run.marks[run.at]) return;
      if (run.at < run.questions.length - 1) {
        run.at++;
        keep();
        Isk.render();
        Isk.setPose(document.querySelector('.stage-sq'), 'think');
        scrollTo({ top: 0 });
        const box = document.querySelector('.typed');
        if (box) box.focus({ preventScroll: true }); else document.querySelector('.quiz-paper h1').focus({ preventScroll: true });
        return;
      }
      run.done = true;
      run.got = run.marks.reduce((n, m) => n + m.got, 0);
      run.points = run.marks.reduce((n, m) => n + m.points, 0);
      keep();
      if (!run.retry) {
        Isk.updateQuietly((s) => {
          s.attempts.unshift({ id: Isk.newId(), from: run.from, fromId: run.fromId, title: run.title, got: run.got, points: run.points, at: Date.now() });
          s.attempts.length = Math.min(s.attempts.length, 300);
        });
      }
      Isk.go('#/quiz/score', true);
    },
    leaveQuiz() {
      if (!run.marks.length) { Isk.run('quitQuiz'); return; }
      Isk.openSheet(() => Isk.sheetFrame('Leave this quiz?', html`<p>You have answered ${run.marks.length} of ${run.questions.length}. Leaving now means no score for this one.</p>`,
        html`<button type="button" class="btn" data-do="quitQuiz">Leave</button><button type="button" class="btn btn-main" data-do="closeSheet" data-first>Keep going</button>`));
    },
    quitQuiz() {
      const { back } = run;
      if (document.getElementById('sheet').open) Isk.closeSheet();
      Isk.go(back, true);
      run = null;
      keep();
    },
    retryMissed() {
      const missed = run.questions.filter((_, i) => !run.marks[i].right);
      // Statements I and II, and years, stay in their order.
      begin({ ...run, retry: true, questions: Isk.shuffle(missed).map((q) => (q.options && !q.lines && !q.options.every((o) => /\d{3,4}$/.test(o)) ? { ...q, options: Isk.shuffle(q.options) } : q)) });
    },
    anotherQuiz() {
      if (run.from === 'quiz') { Isk.run('takeQuiz', { dataset: { id: run.fromId } }); return; }
      quizFromReviewer(run.fromId, lastPlan());
    },
  });

  /* ------------------------------------------------------------------ */
  /* The score: a marked paper, in red pen                               */
  /* ------------------------------------------------------------------ */

  Isk.view('quizScore', {
    title: 'Your score',
    tab: 'quizzes',
    focus: true,
    exists: () => run && run.done,
    render() {
      const { got, points, questions, marks, responses, title } = run;
      const share = percent(run), missed = questions.map((q, i) => ({ q, i })).filter(({ i }) => !marks[i].right);
      const [line, text] = share === 100 ? ['Perfect!', 'Every single one. That is worth an acorn.']
        : share >= PASSING ? ['Pasado!', `You passed. Look over the ${missed.length === 1 ? 'one' : 'ones'} you missed below.`]
          : ['Kaya mo ’yan!', 'You are getting there. Go over these, then try the missed ones again.'];
      const exists = Isk.find(run.from === 'quiz' ? 'quizzes' : 'reviewers', run.fromId);
      return html`<div class="focus">
        <header class="focus-top"><a class="icon-btn" href="${run.back}" aria-label="Close">${icon('close')}</a><span class="spring"></span></header>
        <div class="stage">
          <div class="perch" aria-hidden="true">${Isk.mascot(share >= PASSING ? 'cheer' : 'hold', 'stage-sq')}</div>
          <article class="paper score-paper">
            <dl class="paper-top"><div><dt>Name</dt><dd>${Isk.state.name || 'Me'}</dd></div><div><dt>Date</dt><dd>${Isk.now().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</dd></div></dl>
            <div class="mark"><svg viewBox="0 0 160 100" aria-hidden="true"><path d="M118 12C70 0 14 16 10 52c-3 34 52 42 90 36 34-6 54-24 50-46C146 18 104 6 62 14"/></svg><span aria-label="Score: ${got} out of ${points}">${got}/${points}</span></div>
            <h1 tabindex="-1">${line}</h1><p class="score-text">${text}</p>
            <div class="row row-mid">
              ${missed.length > 0 && html`<button type="button" class="btn btn-main" data-do="retryMissed">Retry the ${missed.length === 1 ? 'one' : missed.length} I missed</button>`}
              ${exists && html`<button type="button" class="btn ${!missed.length && 'btn-main'}" data-do="anotherQuiz">${run.from === 'quiz' ? 'Take it again' : 'New quiz'}</button>`}
              <a class="btn" href="${run.back}">Done</a>
            </div>
            ${missed.length > 0 && html`<section class="misses"><h2>To review from ${title}</h2><ol>${missed.map(({ q, i }) => html`
              <li><p class="miss-q">${wording(q)}</p>${statements(q)}
                <p class="miss-you">${icon('close')}<span><span class="sr">Your answer: </span>${responseText(q, responses[i])}</span></p>
                <p class="miss-right">${icon('check')}<span><span class="sr">Right answer: </span>${answerText(q)}</span></p>
                ${/^(?:claim|fact|judge|except|untrue|mismatch|order|compare|member|group|remark)$/.test(q.form) && reasons(q).map((text) => html`<p class="miss-why">${text}</p>`)}</li>`)}</ol></section>`}
          </article>
        </div></div>`;
    },
    mounted(p, main, entered) { if (entered && run.got === run.points) Isk.celebrate(); },
  });
})(window.Isk = window.Isk || {});
