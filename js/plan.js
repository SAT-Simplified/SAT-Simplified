/* plan.js — turns a test date, a level and a daily time budget into a day-by-day plan.
   The plan is computed on the fly from a few settings, so it adapts to your data (weakest skills, misses). */
(function(){
'use strict';
const St = window.Store;
const LEVELS = [
  ['basics', 'Under 800, or basic math and reading feel hard', 'Basics first: fractions, negative numbers, percents, simple equations, sentences and main ideas. Then the SAT question types, slowly.'],
  ['new', 'Never taken it, or 800–990', 'Foundations first: learn every question type and the basic math, using easier official questions.'],
  ['base', '1000–1190', 'Fill gaps in the basics, learn the grammar rules, then start hard practice.'],
  ['mid', '1200–1390', 'Review-driven practice on your weakest skills, grammar rules, the math checking routine.'],
  ['high', '1400–1490', 'Hard-module practice, timing, and fixing the few traps that keep costing you.'],
  ['top', '1500+', 'Hard and timed only. Hunt your last few misses and polish test day.']
];
const LEVEL_SCORE = { basics: 700, new: 900, base: 1100, mid: 1300, high: 1450, top: 1520 };
const DAYNAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* How often to take full practice tests. Official Bluebook tests are limited (8), so people can space them out. */
const PACES = [
  ['build', 'Build up: fewer at first, more near test day', 'About one test every 3 weeks at the start, one every 2 weeks once you\'re two months out, then one every week in the last month. Official tests first, in order. Extra tests only if you tick the box below.'],
  ['w1', 'Every week', 'One test every week. You get the most practice, but it uses up the official tests fastest. Extra tests only if you tick the box below.'],
  ['w2', 'Every 2 weeks', 'One test every 2 weeks. A good balance for most people. Extra tests only if you tick the box below.'],
  ['w3', 'Every 3 weeks', 'One test every 3 weeks, with more time to fix your mistakes in between. Extra tests only if you tick the box below.'],
  ['w4', 'Every 4 weeks', 'One test every 4 weeks. Saves official tests for later. Extra tests only if you tick the box below.'],
  ['spread', 'Use exactly my unused official tests, spaced out evenly', 'Takes the official Bluebook tests you haven\'t done yet and spaces them evenly from now until test day, so you use every one, and no more. Never adds extra tests (the box below doesn\'t apply).']
];
function make(opts){
  // opts: {testDate, level, target, minutes, days:[0..6], testDay, pace, bbDone:[n], extras, dressSave}
  const p = { created: St.ymd(), start: St.ymd(), testDate: opts.testDate, level: opts.level, target: +opts.target || null,
    minutes: +opts.minutes || 60, days: (opts.days && opts.days.length ? opts.days : [0,1,2,3,4,6]).map(Number), testDay: +(opts.testDay ?? 6),
    pace: opts.pace || 'build', bbDone: (opts.bbDone || []).map(Number), extras: opts.extras !== false, dressSave: opts.dressSave !== false,
    minutesAlt: +opts.minutesAlt || null, altDays: (opts.altDays || []).map(Number),
    others: (opts.others || []).filter(o => o && o.type && +o.mins > 0).slice(0, 3).map(o => ({ type: o.type, name: String(o.name || '').slice(0, 40), mins: +o.mins, days: (o.days || []).map(Number) })) };
  if (!p.days.includes(p.testDay)) p.days.push(p.testDay);
  return p;
}
/* editing keeps the plan's identity and start date, so day numbers and every ticked task stay where they were.
   Full tests already taken stay on their days; the rest are re-spaced from today. */
function edit(old, opts, done){
  const p = make(opts), today = St.ymd();
  Object.assign(p, { id: old.id, created: old.created, start: old.start, edited: today });
  if (today > old.start){
    const taken = info(old).fullTests.filter(f => f.ymd < today && done && done[f.ymd + ':full']);
    p.pastFull = taken.map(f => ({ ymd: f.ymd, n: f.n, src: f.src, bb: f.bb }));
    p.resched = today;
    for (const f of taken) if (f.src === 'bluebook' && f.bb && !p.bbDone.includes(f.bb)) p.bbDone.push(f.bb);
  }
  return p;
}
function info(p){
  const start = St.parseYmd(p.start), test = St.parseYmd(p.testDate);
  const totalDays = Math.max(1, St.daysBetween(start, test));
  const weeks = Math.max(1, Math.ceil(totalDays / 7));
  const pace = p.pace || 'build', extras = p.extras !== false, dressSave = p.dressSave !== false;
  const ALL = (window.Content && window.Content.BLUEBOOK_TESTS) || [4, 5, 6, 7, 8, 9, 10, 11];
  const done = (p.bbDone || []).map(Number);
  const avail = ALL.filter(n => !done.includes(n));                     // unused official tests, in order
  // dress rehearsal 3–4 days before the test, with the last unused official test if there's one to save
  const dressYmd = totalDays >= 3 ? St.ymd(St.addDays(test, totalDays >= 4 ? -4 : -Math.max(1, totalDays - 1))) : null;
  const dressTest = dressYmd && dressSave && avail.length ? avail[avail.length - 1] : null;
  const pool = dressTest ? avail.slice(0, -1) : avail.slice();
  // every test weekday at least 5 days before the test (closer than that, the dress rehearsal covers it)
  const cands = [];
  // after an edit, future tests are spaced from the edit day; tests already taken stay on their days (pastFull)
  const from = p.resched && p.resched > p.start ? Math.max(0, St.daysBetween(start, St.parseYmd(p.resched))) : 0;
  const pastFull = (p.pastFull || []).filter(f => !p.resched || f.ymd < p.resched);
  for (let d = from; d <= totalDays - 1; d++){
    const date = St.addDays(start, d); if (date.getDay() !== p.testDay) continue;
    const daysLeft = totalDays - d; if (daysLeft < 5) continue;
    if (dressYmd && Math.abs(St.daysBetween(date, St.parseYmd(dressYmd))) < 3) continue;
    cands.push({ d, daysLeft, ymd: St.ymd(date) });
  }
  let slots = [];
  const lastPast = pastFull.length ? St.daysBetween(start, St.parseYmd(pastFull[pastFull.length - 1].ymd)) : -1e9;  // keep the spacing after a test already taken
  if (pace === 'spread'){
    const k = Math.min(pool.length, cands.length);
    if (k === 1) slots = [cands[0]];
    else for (let i = 0; i < k; i++) slots.push(cands[Math.round(i * (cands.length - 1) / (k - 1))]);
  } else if (/^w[1-4]$/.test(pace)){
    const step = +pace[1] * 7; let last = lastPast;
    for (const c of cands) if (c.d - last >= step - 1){ slots.push(c); last = c.d; }
  } else { // build up
    let last = lastPast;
    for (const c of cands){ const gap = c.daysLeft > 56 ? 21 : c.daysLeft > 28 ? 14 : 7; if (c.d - last >= gap - 1){ slots.push(c); last = c.d; } }
  }
  const wanted = slots.length;
  // not enough official tests and no extras: keep the first test as a baseline, then the ones closest to test day
  if (!extras && pace !== 'spread' && slots.length > pool.length){
    slots = pool.length ? [slots[0]].concat(pool.length > 1 ? slots.slice(-(pool.length - 1)) : []) : [];
  }
  const usedPast = pastFull.filter(f => f.src !== 'bluebook').map(f => f.src), np = pastFull.length;
  const EXTRA = ['mockA', 'mockB', 'princeton', 'mockC'].filter(x => !usedPast.includes(x));
  const fullTests = pastFull.map(f => Object.assign({ past: true }, f)).concat(slots.map((f, i) => {
    if (i < pool.length) return { ymd: f.ymd, n: np + i + 1, src: 'bluebook', bb: pool[i] };
    const e = i - pool.length;
    return { ymd: f.ymd, n: np + i + 1, src: e < EXTRA.length ? EXTRA[e] : 'qbdiy' };
  }));
  const usedExtras = fullTests.filter(f => f.src !== 'bluebook').map(f => f.src);
  const dressSrc = dressTest ? 'bluebook' : !dressYmd ? null : extras && ['mockA', 'mockB', 'mockC'].find(x => !usedExtras.includes(x)) || 'modules';
  const leftOver = pool.slice(fullTests.filter(f => f.src === 'bluebook' && !f.past).length);
  return { totalDays, weeks, fullTests, dress: dressYmd, dressTest, dressSrc, avail, done, all: ALL, wanted, dropped: wanted - slots.length, leftOver, pace, extras };
}
function phaseOf(p, dateStr){
  const I = info(p);
  const left = St.daysBetween(St.parseYmd(dateStr), St.parseYmd(p.testDate));
  if (left < 0) return 'after';
  if (left === 0) return 'test';
  if (left <= 4) return 'testweek';
  const frac = St.daysBetween(St.parseYmd(p.start), St.parseYmd(dateStr)) / I.totalDays;
  if (p.level === 'basics' && frac < 0.55) return 'foundation';
  if ((p.level === 'new' || p.level === 'base') && frac < 0.4) return 'foundation';
  if (left <= 24) return 'sharpen';
  return 'build';
}
const PHASE_NAMES = { foundation: 'Foundations', build: 'Build', sharpen: 'Sharpen', testweek: 'Test week', test: 'Test day', after: 'Done' };
const PHASE_GOALS = {
  foundation: 'Learn every question type once and get the basic math solid. Easier official questions are fine here.',
  build: 'Targeted practice on your weakest skills, with every miss reviewed and tagged.',
  sharpen: 'Timed modules, hard questions only, and your full practice tests. Fix the traps that keep coming back.',
  testweek: 'Dress rehearsal, then light review. Sleep matters more than one more set.',
  test: 'Test day. You\'ve done the work.', after: 'Log your score and decide: stop or retake.'
};
function srcText(src, n, bb){
  if (src === 'bluebook') return { text: `Bluebook Practice Test ${bb}: the full test, timed, in one sitting (about 2 hours 15 minutes). Open the Bluebook app → Practice and Prepare → Full-Length Practice.`, ext: window.Content.LINKS.bluebookDownload, mins: 140 };
  if (/^mock/.test(src)) return { text: `Full practice test ${src.slice(-1)} on this site (timed, with a full score report)`, launch: 'mock:' + src.slice(-1), mins: 140 };
  if (src === 'princeton') return { text: 'Princeton Review free full-length test', ext: window.Content.LINKS.princeton, mins: 140 };
  return { text: 'Build a full test from the Question Bank: 2 RW modules of 27 + 2 math modules of 22, Hard, timed', ext: window.Content.LINKS.qb, mins: 140 };
}
const RW_TYPES = ['Words in Context', 'Text Structure and Purpose', 'Central Ideas and Details', 'Command of Evidence', 'Command of Evidence (Quantitative)', 'Inferences', 'Boundaries', 'Form, Structure, and Sense', 'Transitions', 'Rhetorical Synthesis', 'Cross-Text Connections'];
const PB_ID = { 'Words in Context':'wic', 'Text Structure and Purpose':'tsp', 'Cross-Text Connections':'ctc', 'Central Ideas and Details':'cid', 'Command of Evidence':'coe-t', 'Command of Evidence (Quantitative)':'coe-q', 'Inferences':'inf', 'Boundaries':'bnd', 'Form, Structure, and Sense':'fss', 'Transitions':'trn', 'Rhetorical Synthesis':'rs' };
const short = k => St.SHORT[k] || k;
const PLAIN = { 'Boundaries': 'punctuation', 'Form, Structure, and Sense': 'grammar', 'Command of Evidence': 'evidence questions', 'Command of Evidence (Quantitative)': 'graphs and tables', 'Rhetorical Synthesis': 'notes questions', 'Cross-Text Connections': 'cross-text questions', 'Text Structure and Purpose': 'structure and purpose', 'Central Ideas and Details': 'main idea questions' };
const plainName = k => PLAIN[k] || short(k).toLowerCase();
/* one line on why each kind of task is on the list (shown under the task) */
const WHY = {
  test: 'Your brain needs rest more than one more question. Trust the work.',
  dress: 'A full rehearsal at test-day time shows how your focus and pacing hold up for the whole test.',
  dressrev: 'Reviewing while you still remember your thinking is where the points come from.',
  score: 'Logged scores show your trend and tell you when you\'re ready.',
  pack: 'Doing this the night before removes every avoidable test-morning problem.',
  rules: 'Your own rules are the fastest reminder of the traps you personally fall for.',
  cb: 'New questions that test the same thing you missed. Get one right, then another a few days later, and that miss is fixed.',
  start: 'The site has no results from you yet, so this starts with the question types the test asks most. As you practice, it switches to your own weak spots.',
  lesson: 'A short lesson you tap through, on a skill that\'s costing you points. Then the practice after it sticks.',
  kit: 'Small logistics (ID, Bluebook setup, charger) can cost you the test if they go wrong.',
  full: 'Full tests build stamina and give you a real score to track. Official Bluebook tests predict your score best.',
  review: 'Reviewing every miss is what makes the next test better. Taking tests without reviewing keeps scores flat.',
  learn: 'Read the method once, then use it on every question of this type.',
  qb: 'Official questions are the best practice there is. Filter by skill and difficulty in the Question Bank.',
  qbm: 'Official math questions at your level.', qbg: 'Punctuation and grammar are the most learnable points on the test.',
  khan: 'Khan Academy teaches the method step by step if a topic is new to you.', khan2: 'A short lesson on a Reading and Writing skill.',
  gl: 'Each Grammar Lab rule is a small set of patterns. Learn it once and those questions become free points.',
  vocab: 'Vocabulary questions are quick points if you know the word, and impossible if you don\'t.',
  log: 'Writing why you missed a question is the step that changes your score.',
  learn2: 'Each Learn page covers one part of the test in plain English.',
  weakrw: 'Your weakest skills are where the next points are. The site picks them from your history.',
  weakm: 'Your weakest math areas, picked from your history.', chk: 'Checking catches the careless misses that cost the most at high scores.',
  sec: 'Grammar and punctuation follow fixed rules, so practice turns them into fast, sure points.', trn: 'Transitions and notes questions are short and very learnable.',
  wic: 'Words in context is the most common question type in Reading and Writing.',
  modrw: 'A timed module trains pacing: 27 questions in 32 minutes is about 71 seconds each.', modm: 'A timed math module trains pacing: 22 questions in 35 minutes is about 95 seconds each.',
  weak: 'Timed practice on your weak spots, closer to test conditions.', m: 'Hard math under time pressure.',
  light: 'A light day keeps the habit without burning you out.', bonus: 'Only if you have time and energy left.'
};
/* What to do on one date. Returns [] on rest days. live = may use the student's current data. */
function computeDay(p, dateStr, live){
  if (!p) return [];
  const date = St.parseYmd(dateStr);
  const ph = phaseOf(p, dateStr);
  const I = info(p);
  const T = [];
  const add = (key, o) => T.push(Object.assign({ key: dateStr + ':' + key, why: WHY[key] || '' }, o));
  if (ph === 'after') return T;
  if (ph === 'test'){ add('test', { text: 'Test day. Breakfast, leave early, read your rules once, no practice.', launch: 'learn:testday', mins: 0 }); return T; }
  const full = I.fullTests.find(f => f.ymd === dateStr);
  if (dateStr === I.dress){
    const ds = I.dressSrc;
    add('dress', ds === 'bluebook' ? { text: `Dress rehearsal: Bluebook Practice Test ${I.dressTest}, the one you saved, at the same time of day as the real test`, ext: window.Content.LINKS.bluebookDownload, mins: 140 }
      : /^mock/.test(ds || '') ? { text: `Dress rehearsal: full practice test ${ds.slice(-1)} on this site, at the same time of day as the real test`, launch: 'mock:' + ds.slice(-1), mins: 140 }
      : { text: 'Dress rehearsal: a timed Reading and Writing module and a timed math module, back to back, at test-day time', launch: 'module:RW', mins: 90 });
    add('dressrev', ds === 'bluebook' ? { text: 'Review it the same day in My Practice (Score Details)', ext: window.Content.LINKS.mypractice, mins: 30 } : { text: 'Review it the same day: write a reason and a cause tag for every miss', launch: 'mistakes', mins: 30 });
    add('score', ds === 'bluebook' ? { text: 'Log it here: your scores, then tap the numbers of the questions you missed', launch: `log:bb${I.dressTest}`, mins: 3 } : { text: 'Check the score on the Scores page', launch: 'scores', mins: 1 });
    return T;
  }
  if (ph === 'testweek'){
    const left = St.daysBetween(date, St.parseYmd(p.testDate));
    if (left === 1){ add('pack', { text: 'Night-before checklist: pack your bag, finish Bluebook exam setup, early night', launch: 'learn:testday', mins: 15 }); add('rules', { text: 'Read the Reading and Writing rules and your mistake log once. No new questions.', launch: 'learn:rw', mins: 15 }); return T; }
    add('cb', { text: 'Comebacks: 8 twins of your recent misses (check mode)', launch: 'comebacks:all:8', mins: 15 });
    add('rules', { text: 'Reread your rules and the timing checkpoints', launch: 'learn:timing', mins: 10 });
    add('kit', { text: 'Test-day checklist: the week-before items', launch: 'learn:testday', mins: 10 });
    return T;
  }
  if (full){
    const s = srcText(full.src, full.n, full.bb);
    add('full', s);
    if (full.src === 'bluebook'){
      add('review', { text: 'Review it in My Practice (same sign-in as Bluebook): open Score Details and go through every miss', ext: window.Content.LINKS.mypractice, mins: 40 });
      add('score', { text: `Log it here in about 2 minutes: your scores, then tap the numbers of the questions you missed. Each miss becomes practice.`, launch: `log:bb${full.bb}`, mins: 3, why: 'Logged misses turn into twin questions and steer your daily plan toward the skills that cost you points.' });
    } else if (/^mock/.test(full.src)){
      add('review', { text: 'Review it the same day: every miss gets your reason and a cause tag', launch: 'mistakes', mins: 40 });
      add('score', { text: 'Read your score report: the three things it says to do next are your week', launch: 'mock:' + full.src.slice(-1), mins: 5 });
    } else {
      add('review', { text: 'Review the same day or tomorrow: go through every miss', ext: full.src === 'princeton' ? window.Content.LINKS.princeton : window.Content.LINKS.qb, mins: 40 });
      add('score', { text: 'Log it here: your scores, then tap the numbers of the questions you missed', launch: 'log:other', mins: 3, why: 'Logged misses turn into twin questions and steer your daily plan.' });
    }
    return T;
  }
  if (!p.days.includes(date.getDay())) return T;
  // study day: rotate through day types, then fill the student's time
  const idx = to => { let n = 0; for (let d = St.parseYmd(p.start); d < to; d = St.addDays(d, 1)) if (p.days.includes(d.getDay()) && !I.fullTests.some(f => f.ymd === St.ymd(d))) n++; return n; };
  const studyIndex = idx(date), now = St.parseYmd(St.ymd());
  // future days preview the lesson after next, and so on, instead of repeating today's
  const ahead = live && date > now ? Math.ceil((studyIndex - idx(now)) * .6) : 0;
  return buildDay(p, dateStr, ph, studyIndex, live, budgetFor(p, dateStr), ahead);
}

/* ---------- a study day: blocks sized to fill the time the student has ---------- */
const MIN_OPTS = [20, 30, 45, 60, 75, 90, 105, 120, 150, 180];
function budgetFor(p, dateStr){
  const ov = St.state.dayMins && St.state.dayMins[dateStr];
  if (ov) return +ov;
  const wd = St.parseYmd(dateStr).getDay();
  if (p.altDays && p.altDays.includes(wd) && +p.minutesAlt) return +p.minutesAlt;
  return +p.minutes || 60;
}
const DAY_CORE = {
  foundation: [['lesson', 'learn', 'qb', 'skill'], ['khan', 'qbm', 'weakm'], ['lesson', 'gl', 'sec', 'qbg'], ['vocab', 'wic', 'khan2'], ['lesson', 'log', 'cb', 'learn2']],
  build: [['lesson', 'weakrw', 'qb'], ['chk', 'weakm', 'qbm'], ['lesson', 'gl', 'sec', 'trn'], ['wic', 'vocab', 'weakm'], ['cb', 'log', 'mix']],
  sharpen: [['modrw', 'cb'], ['modm', 'cb'], ['cb', 'qb', 'weak'], ['weak', 'm'], ['light', 'vocab']]
};
const DAY_CORE_BASICS = [['bas', 'basicm', 'read'], ['khan', 'basicm'], ['bas', 'basicm', 'read'], ['khan2', 'wic', 'read'], ['cb', 'lesson', 'log', 'vocab']];
const FILLERS_BASICS = ['cb', 'basicm', 'vocab', 'read', 'weakrw', 'wic', 'sec', 'gl', 'khan', 'khan2', 'weakm', 'skill', 'trn', 'mix', 'learn2', 'qb'];
/* the Basics page sections, in order; each has its own practice */
const BASIC_SECS = [['fractions', 'Fractions', 'gen:fracop'], ['negatives', 'Negative numbers', 'gen:negops'], ['order', 'Order of operations', 'gen:orderops'], ['percents', 'Decimals and percents', 'gen:decfrac,pctbasic'],
  ['equations', 'Solving equations', 'gen:onestep,lin1'], ['tables', 'Tables, averages and rates', 'gen:mean1,ratio1,conv1'], ['sentences', 'Sentences and punctuation', 'gym:RW:Standard English Conventions'], ['reading', 'Finding the main idea', 'gym:RW:Central Ideas and Details']];
/* free places to read real writing like SAT passages (science, history, social studies, older fiction) */
const READS = [['Smithsonian Magazine', 'https://www.smithsonianmag.com/', 'Pick any science or history article.'], ['Project Gutenberg', 'https://www.gutenberg.org/', 'Search for a short story by an author like Edith Wharton, O. Henry or Kate Chopin, and read the first 10 minutes of it. The SAT uses older fiction like this.'],
  ['NPR', 'https://www.npr.org/', 'Pick any article from Science, Health or History (not just the headlines).'], ['BBC Future', 'https://www.bbc.com/future', 'Pick any article that looks interesting.']];
const OTHER_TYPES = [['bookm', 'A prep book for math'], ['bookr', 'A prep book for Reading and Writing'], ['bookb', 'A prep book for both'], ['class', 'A class or course'], ['tutor', 'A tutor'], ['app', 'Another app or website'], ['other', 'Something else']];
const MATH_BLOCKS = ['weakm', 'qbm', 'khan', 'chk', 'm', 'basicm'], RW_BLOCKS = ['weakrw', 'qb', 'skill', 'sec', 'trn', 'wic', 'qbg', 'khan2', 'learn', 'weak', 'khanch'];
const FILLERS = { foundation: ['cb', 'vocab', 'weakrw', 'weakm', 'qb', 'mix', 'sec', 'wic', 'qbm'], build: ['cb', 'weakrw', 'weakm', 'vocab', 'qb', 'mix', 'sec', 'wic', 'trn', 'qbm', 'khan2', 'khan'], sharpen: ['cb', 'weak', 'm', 'vocab', 'qb', 'mix', 'sec', 'wic', 'qbm', 'khan2'] };
/* blocks that use up this site's own new Reading and Writing questions */
const SITE_RW = { weakrw: 1, skill: 1, sec: 1, trn: 1, wic: 1, weak: 1, mix: 1 };
/* how many of them to use on one day, so the new ones last until test day; official Question Bank questions fill the rest */
function rwCap(p, ds){
  if (!window.Session || !St.DATA.bank) return 99;
  const left = window.Session.stock('RW', 'all').all, days = Math.max(1, Math.round(Math.max(1, St.daysBetween(new Date(), St.parseYmd(p.testDate)) - 4) * Math.max(1, p.days.length) / 7));
  return Math.max(10, Math.ceil(left / days));
}
function buildDay(p, ds, ph, studyIndex, live, budget, ahead = 0){
  const I = info(p), today = St.ymd(), A = window.Adapt, Ss = window.Session;
  const slot = studyIndex % 5;
  const rotType = RW_TYPES[(studyIndex + Math.floor(studyIndex / 5) % RW_TYPES.length) % RW_TYPES.length];
  const rules = St.DATA.content ? St.DATA.content.rules : [];
  const rule = rules.length ? rules[Math.floor(studyIndex / 5) % rules.length] : null;
  const due = live && Ss ? Ss.comebacksDue() : 0;
  const offOpen = live && A ? A.officialOpen().length : 0;
  const untagged = live ? Object.values(St.state.miss).filter(m => m.status === 'open' && !m.cause).length + St.state.manual.filter(m => m.status !== 'retired' && !m.cause).length : 0;
  const weakRW = live && A ? A.top('RW', 3) : null, weakM = live && A ? A.top('Math', 2) : null;
  const qbSkill = weakRW && weakRW.length ? weakRW[studyIndex % Math.min(3, weakRW.length)].k : rotType;
  const qbDom = weakM && weakM.length ? weakM[0].k : St.MATH_DOMAINS[studyIndex % 4];
  const lvlFor = k => A && live ? A.qbLevel(k) : ph === 'foundation' ? 'Easy and Medium' : ph === 'build' && (p.level === 'base' || p.level === 'mid') ? 'Medium and Hard' : 'Hard';
  const newRW = !(live && A && A.hasData('RW')), newM = !(live && A && A.hasData('Math'));
  const whyKeys = keys => live && A ? A.why(keys) : '';
  const L = window.Content.LINKS;
  const lvl = p.level, F0 = live && A ? A.forecast() : null;
  const wd = St.parseYmd(ds).getDay();
  const othToday = (p.others || []).filter(o => !o.days || !o.days.length || o.days.includes(wd));
  const othMins = othToday.reduce((x, o) => x + (+o.mins || 0), 0);
  const away = othToday.some(o => o.type === 'bookm') ? 'Math' : othToday.some(o => o.type === 'bookr') ? 'RW' : null;
  const basicsDay = Math.floor(studyIndex / 5) * 2 + (slot >= 2 ? 1 : 0), bsec = BASIC_SECS[basicsDay % BASIC_SECS.length];
  const lowM = F0 && F0.nowMath != null ? F0.nowMath < 500 : null, lowR = F0 && F0.nowRw != null ? F0.nowRw < 500 : null;
  const getReady = (ph === 'foundation' && (lvl === 'basics' || (lvl === 'new' && lowM !== false))) || (lowM === true && ph !== 'sharpen');
  const getReadyR = (ph === 'foundation' && lvl === 'basics' && lowR !== false) || (lowR === true && ph !== 'sharpen');
  const khanLvl = { basics: 'Foundations', new: 'Foundations', base: 'Foundations', mid: 'Medium', high: 'Advanced', top: 'Advanced' }[lvl] || 'Medium';
  const rd = READS[studyIndex % READS.length];
  const wantRead = lvl === 'basics' || lvl === 'new' || (lvl === 'base' && slot % 2 === 0) || (F0 && F0.nowRw != null && F0.nowRw < 560);
  const focusM = weakM && weakM.length ? weakM[0].k : qbDom, focusR = weakRW && weakRW.length ? weakRW[0].k : rotType;
  /* each block: fixed minutes, or a number of questions sized to the minutes it gets */
  const Q = (key, per, minN, maxN, base, fn) => ({ key, per, minN, maxN, base, min: Math.round(minN * per), max: Math.round(maxN * per), fn });
  const F = (key, mins, fn) => ({ key, fixed: true, base: mins, min: mins, max: mins, fn: () => fn() });
  const lib = {
    weakrw: Q('weakrw', 1.4, 6, 25, 18, n => ({ hp: { ty: 'weakrw', n }, lab: `${newRW ? 'R&W' : 'Weakest R&W'} · ${n}`, text: `Practice: ${n} ${newRW && weakRW ? 'Reading and Writing questions' : 'questions on your weakest Reading and Writing skills'}${weakRW ? ` (${weakRW.slice(0, 2).map(o => plainName(o.k)).join(' and ')})` : ''}`, launch: `gym:RW:weak:${n}:check`, why: [newRW ? WHY.start : WHY.weakrw, whyKeys(weakRW ? weakRW.slice(0, 2).map(o => o.k) : [])].filter(Boolean).join(' ') })),
    weakm: Q('weakm', 2, 5, 20, 20, n => ({ hp: { ty: 'weakm', n }, lab: `${newM ? 'Math' : 'Weak math'} · ${n}`, text: `Practice: ${n} math questions${newM ? '' : ' on your weakest areas'}${weakM ? ` (${weakM.map(o => plainName(o.k)).join(' and ')})` : ''}`, launch: `gym:Math:weak:${n}:check`, why: [newM ? WHY.start : WHY.weakm, whyKeys(weakM ? weakM.map(o => o.k) : [])].filter(Boolean).join(' ') })),
    cb: live ? (due ? Q('cb', 1.5, Math.min(3, due), Math.min(16, due), Math.min(10, due) * 1.5, n => ({ lab: 'Comebacks', text: `Comebacks: ${n} new twin${n > 1 ? 's' : ''} of your misses${offOpen ? ' (your official misses too)' : ''}`, launch: `comebacks:all:${n}`, why: WHY.cb })) : null)
      : F('cb', 15, () => ({ lab: 'Comebacks', text: 'Comebacks: twins of your open misses', launch: 'comebacks:all:10', why: WHY.cb })),
    qb: Q('qb', 1.5, 5, 30, 15, n => ({ hp: { ty: 'qb', sk: qbSkill, lv: lvlFor(qbSkill), n }, lab: `QB: ${plainName(qbSkill)}`, text: `Question Bank: ${n} ${short(qbSkill)} questions, ${lvlFor(qbSkill)}${ph === 'sharpen' ? ', timed' : ''}`, ext: L.qb, why: [WHY.qb, whyKeys([qbSkill])].filter(Boolean).join(' ') })),
    qbm: Q('qbm', 2, 4, 15, 16, n => ({ hp: { ty: 'qbm', dom: qbDom, lv: lvlFor(qbDom), n }, lab: 'QB: math', text: `Question Bank: ${n} ${short(qbDom).toLowerCase()} questions, ${lvlFor(qbDom)}`, ext: L.qb, why: [WHY.qbm, whyKeys([qbDom])].filter(Boolean).join(' ') })),
    qbg: Q('qbg', 1.2, 6, 20, 15, n => ({ hp: { ty: 'qbg', lv: lvlFor('Boundaries'), n }, lab: 'QB: grammar', text: `Question Bank: ${n} punctuation and grammar questions, ${lvlFor('Boundaries')}`, ext: L.qb, why: WHY.qbg })),
    skill: Q('skill', 1.3, 5, 20, 12, n => ({ hp: { ty: 'skill', n }, lab: `Practice: ${plainName(rotType)}`, text: `Practice: ${n} ${short(rotType).toLowerCase()} questions on this site`, launch: `gym:RW:${rotType}:${n}:check`, why: 'Use the method you just read on fresh questions while it\'s still in your head.' })),
    sec: Q('sec', 1, 6, 25, 12, n => ({ hp: { ty: 'sec', n }, lab: 'Grammar set', text: `Practice: ${n} punctuation and grammar questions`, launch: `gym:RW:Standard English Conventions:${n}:check`, why: WHY.sec })),
    trn: Q('trn', 1.1, 5, 20, 10, n => ({ hp: { ty: 'trn', n }, lab: 'Transitions + notes', text: `Practice: ${n} transitions and notes questions`, launch: `gym:RW:Expression of Ideas:${n}:check`, why: WHY.trn })),
    wic: Q('wic', 1.1, 6, 25, 12, n => ({ hp: { ty: 'wic', n }, lab: 'Words in context', text: `Practice: ${n} words in context questions`, launch: `gym:RW:Words in Context:${n}:check`, why: WHY.wic })),
    vocab: Q('vocab', .67, 10, 30, 10, n => ({ hp: { ty: 'vocab', n }, lab: `Word Match · ${n}`, text: `Words: Word Match, ${n} words`, launch: `words:match:${n}`, why: WHY.vocab })),
    mix: Q('mix', 1.6, 6, 20, 15, n => ({ hp: { ty: 'mix', n }, lab: 'Mixed set', text: `Practice: ${n} mixed ${studyIndex % 2 ? 'math' : 'Reading and Writing'} questions`, launch: `gym:${studyIndex % 2 ? 'Math' : 'RW'}:all:${n}:check`, why: 'A mixed set keeps every skill warm, the way the real test mixes them.' })),
    weak: Q('weak', 1.3, 6, 20, 20, n => ({ lab: 'Timed weak set', text: `Practice: ${n} on your weakest skills, timed`, launch: `gym:RW:weak:${n}:timed`, why: [WHY.weak, whyKeys(weakRW ? weakRW.slice(0, 2).map(o => o.k) : [])].filter(Boolean).join(' ') })),
    m: Q('m', 2, 4, 14, 16, n => ({ lab: 'Timed hard math', text: `Practice: ${n} hard math, timed`, launch: `gym:Math:all:${n}:timed`, why: WHY.m })),
    log: live ? (untagged ? Q('log', 2, Math.min(2, untagged), Math.min(8, untagged), Math.min(5, untagged) * 2, n => ({ lab: 'Mistake log', text: `Mistake log: write why you missed ${n} question${n > 1 ? 's' : ''} and tag a cause`, launch: 'mistakes', why: WHY.log })) : null)
      : F('log', 10, () => ({ lab: 'Mistake log', text: 'Mistake log: write your reason and a cause tag for every open miss', launch: 'mistakes', why: WHY.log })),
    lesson: live && window.Lessons ? (() => { const L2 = window.Lessons.pick(weakRW, weakM, away, ahead); return L2 ? F('lesson', L2.m, () => ({ hp: { ty: 'lesson' }, lab: 'Lesson: ' + L2.t.toLowerCase(), text: `Interactive lesson: ${L2.t}`, launch: 'lesson:' + L2.id, why: [WHY.lesson, whyKeys(L2.sk.filter(k => (weakRW || []).concat(weakM || []).some(o => o.k === k)).slice(0, 1))].filter(Boolean).join(' ') })) : null; })() : null,
    learn: F('learn', 10, () => ({ lab: 'Learn card', text: `Learn: ${short(rotType)} (the playbook card)`, launch: `learn:rw#pb-${PB_ID[rotType]}`, why: WHY.learn })),
    khan: F('khan', 25, () => getReady ? ({ hp: { ty: 'khan', gr: true }, lab: 'Khan: math basics', text: 'Khan Academy, Get Ready for SAT Prep: Math: the next lesson you haven\'t finished (watch the video, then do its practice questions)', ext: L.khanGRMath, why: 'Khan Academy made this course for students who find the basics hard. Each unit ends with a quiz that tells you when you\'re ready to move on.' })
      : ({ hp: { ty: 'khan', dom: focusM, lvl: khanLvl }, lab: 'Khan: math', text: `Khan Academy, SAT Math: the next ${khanLvl} lesson in ${short(focusM).toLowerCase()} (watch the video, then do its practice questions)`, ext: L.khan, why: [WHY.khan, whyKeys([focusM])].filter(Boolean).join(' ') })),
    khan2: F('khan2', 20, () => ({ hp: { ty: 'khan2', gr: getReadyR, sk: focusR }, lab: 'Khan: R&W', text: `Khan Academy, ${getReadyR ? 'Get Ready for SAT Prep: ' : 'SAT '}Reading and Writing: the lesson on ${plainName(focusR)} (read the lesson, then do its practice questions)`, ext: L.khan, why: WHY.khan2 })),
    khanch: Q('khanch', 1, 8, 20, 12, n => ({ hp: { ty: 'khanch', n }, lab: 'Khan: Challenge', text: `Khan Academy: ${n} questions from the SAT Reading and Writing Challenge units (the hardest level), timed`, ext: L.khan, why: 'For 1400+ scores you need lots of the hardest questions. Khan Academy\'s Challenge units are free, official-partner practice at that level.' })),
    bas: F('bas', 10, () => ({ hp: { ty: 'bas' }, lab: 'Basics: ' + bsec[1].toLowerCase(), text: `Basics page: ${bsec[1]} (read the short lesson and try the example)`, launch: `learn:basics#b-${bsec[0]}`, why: 'Every SAT question builds on a few basic skills. A few minutes on one of them each day makes everything after it easier.' })),
    basicm: Q('basicm', 1.3, 6, 20, 12, n => ({ hp: { ty: 'basicm', n }, lab: 'Basics practice', text: slot === 1 ? `Basics practice: ${n} mixed questions (fractions, negatives, percents, simple equations)` : `Basics practice: ${n} questions on ${bsec[1].toLowerCase()}`, launch: slot === 1 ? `gen:fracop,negops,orderops,pctbasic,decfrac,onestep:${n}` : `${bsec[2]}:${n}${bsec[2].startsWith('gym') ? ':check' : ''}`, why: 'Short, easy questions build accuracy and confidence before the SAT-level ones.' })),
    read: Q('read', 1, 10, 20, 10, n => ({ hp: { ty: 'read', site: rd[0], what: rd[2] }, lab: 'Reading habit', text: `Reading habit: read one article on ${rd[0]} for ${n} minutes, then write its main idea in 8 words or fewer`, ext: rd[1], why: 'Reading real articles every day is the slow, sure way to raise Reading and Writing: SAT passages come from the same kinds of writing.' })),
    learn2: F('learn2', 15, () => ({ lab: 'Learn page', text: 'Read one Learn page you haven\'t read yet', launch: 'learn', why: WHY.learn2 })),
    gl: rule ? F('gl', 10, () => ({ lab: 'Grammar Lab', text: `Grammar Lab: ${S_plain(rule.title)} + its drill`, launch: `grammar:${rule.id}`, why: WHY.gl })) : null,
    chk: budget >= 40 ? F('chk', 3, () => ({ lab: 'Math checklist', text: 'Reread the math checking routine before you start', launch: 'learn:math', why: WHY.chk })) : null,
    light: F('light', 10, () => ({ lab: 'Light review', text: 'Light day: reread your rules and the timing checkpoints', launch: 'learn:timing', why: WHY.light })),
    modrw: budget >= 42 ? F('modrw', 45, () => ({ lab: 'Timed R&W module', text: 'Timed Reading and Writing module (27 questions, 32 minutes), then review', launch: 'module:RW', why: WHY.modrw }))
      : Q('modrw', 1.25, 8, 20, 18, n => ({ lab: 'Mini R&W module', text: `Mini timed module: ${n} Reading and Writing questions at test pace (about 71 seconds each), then review`, launch: `gym:RW:all:${n}:timed`, why: WHY.modrw })),
    modm: budget >= 47 ? F('modm', 50, () => ({ lab: 'Timed math module', text: 'Timed math module (22 questions, 35 minutes), then review', launch: 'module:Math', why: WHY.modm }))
      : Q('modm', 2, 5, 14, 20, n => ({ lab: 'Mini math module', text: `Mini timed module: ${n} math questions at test pace (about 95 seconds each), then review`, launch: `gym:Math:all:${n}:timed`, why: WHY.modm }))
  };
  // catch-up: the most important practice task left from the last study day (only one, so nothing piles up)
  let catchT = null;
  if (live && ds === today){
    for (let back = 1; back <= 3 && !catchT; back++){
      const pd = St.ymd(St.addDays(St.parseYmd(ds), -back)), sn = St.state.days && St.state.days[pd];
      if (!sn || !sn.tasks || !sn.tasks.length) continue;
      const miss = sn.tasks.find(t => !t.bonus && (t.launch || t.ext) && !St.state.done[t.key] && !/^(full|dress|review|dressrev|score|pack|rules|kit|test|catch|oth\d)$/.test(t.key.split(':')[1] || ''));
      if (miss) catchT = { key: ds + ':catch', text: `Catch-up from ${DAYNAMES[St.parseYmd(pd).getDay()]}: ${miss.text}`, launch: miss.launch, ext: miss.ext, hp: miss.hp, lab: miss.lab, mins: Math.min(miss.mins || 15, 20), why: `You didn't get to this on ${DAYNAMES[St.parseYmd(pd).getDay()]}. Only the single most useful missed task carries over, so nothing piles up.` };
      break;   // only look at the most recent study day that has a list
    }
  }
  // other materials (a book, a class, a tutor…) take their time first; the site fills the rest
  const othT = othToday.map((o, i) => { const focus = o.type === 'bookm' ? focusM : o.type === 'bookr' ? focusR : o.type === 'bookb' ? (studyIndex % 2 ? focusM : focusR) : focusR;
    const nm = o.name || (OTHER_TYPES.find(x => x[0] === o.type) || [, 'Your other material'])[1].replace(/^A /, 'Your ').replace(/^Another /, 'Your other ');
    const what = /^book/.test(o.type) ? `: the chapter on ${plainName(focus)}` : o.type === 'tutor' ? ': your session or the homework from it' : o.type === 'class' ? ': what it assigns' : '';
    return { key: ds + ':oth' + i, hp: { ty: 'oth', type: o.type, name: o.name, focus }, lab: o.name || 'Other material', text: `${nm}${what}`, mins: +o.mins, why: /^book/.test(o.type) ? `The site picked the chapter from your results here: ${plainName(focus)} is your weakest area right now. The site's own practice today covers ${away === 'Math' ? 'Reading and Writing' : away === 'RW' ? 'math' : 'the rest'}.` : 'You told the plan you use this, so it has its own time and the site fills the rest.', launch: o.type === 'tutor' ? 'share' : undefined }; });
  const room = budget - othMins - (catchT ? catchT.mins : 0);
  const keep = b => !(away === 'Math' && MATH_BLOCKS.includes(b.key)) && !(away === 'RW' && RW_BLOCKS.includes(b.key));
  const coreList = (lvl === 'basics' && ph === 'foundation' ? DAY_CORE_BASICS : (DAY_CORE[ph] || DAY_CORE.build))[slot].slice();
  if (wantRead && !coreList.includes('read') && budget - othMins >= 35 && ph !== 'sharpen') coreList.push('read');
  if (lib.lesson && coreList.includes('lesson') && coreList.includes('learn')) coreList.splice(coreList.indexOf('learn'), 1);   // the lesson teaches the method, so no reading card on top of it
  const order = coreList.map(k => lib[k]).filter(Boolean).filter(keep);
  const coreKeys = new Set(order.map(b => b.key));
  const fillers = (lvl === 'basics' && ph === 'foundation' ? FILLERS_BASICS : (FILLERS[ph] || FILLERS.build)).slice();
  if ((lvl === 'high' || lvl === 'top') && ph !== 'foundation' && slot % 2 === 0) fillers.splice(ph === 'sharpen' ? 1 : 2, 0, 'khanch');   // the hardest free practice, every other study day
  for (const k of fillers){ const b = lib[k]; if (b && keep(b) && !coreKeys.has(b.key) && (live || k !== 'cb')){ order.push(Object.assign({ filler: true }, b)); coreKeys.add(b.key); } }
  const picked = room >= 8 ? fill(order, room, ph === 'sharpen' ? Math.max(20, rwCap(p, ds)) : rwCap(p, ds)) : [];
  const T = picked.map(({ b, m }) => {
    const n = b.fixed ? null : Math.max(b.minN, Math.min(b.maxN, Math.round(m / b.per)));
    const t = b.fn(n); return Object.assign({ key: ds + ':' + b.key, why: '', mins: b.fixed ? b.base : Math.max(1, Math.round(n * b.per)) }, t);
  });
  if (catchT) T.push(catchT);
  return T.concat(othT);
}
/* take blocks in order while they fit, then stretch the stretchable ones to fill what's left */
function fill(blocks, budget, cap = 99){
  const out = []; let used = 0, rw = 0;
  const nOf = (b, m) => SITE_RW[b.key] && !b.fixed ? Math.round(m / b.per) : 0;
  for (let b of blocks){
    if (SITE_RW[b.key] && !b.fixed){ const room = cap - rw; if (room < b.minN){ if (out.length || rw) continue; } else if (room < b.maxN) b = Object.assign({}, b, { maxN: room, max: Math.round(room * b.per), base: Math.min(b.base, Math.round(room * b.per)) }); }
    const left = budget - used; if (left < 4) break;
    if (b.fixed){ if (b.base <= left + 3){ out.push({ b, m: b.base }); used += b.base; } continue; }
    if (left < b.min){ if (!out.length){ out.push({ b, m: b.min }); used += b.min; } continue; }
    const m = Math.min(b.base, left); out.push({ b, m }); used += m; rw += nOf(b, m);
  }
  let left = budget - used;
  for (let round = 0; round < 8 && left >= 3; round++){
    let grew = false;
    for (const o of out){ if (o.b.fixed || left < 3) continue; let add = Math.min(left, o.b.max - o.m, 12); if (SITE_RW[o.b.key]) add = Math.min(add, Math.floor((cap - rw) * o.b.per)); if (add >= 3){ const n0 = nOf(o.b, o.m); o.m += add; left -= add; rw += nOf(o.b, o.m) - n0; grew = true; } }
    if (!grew) break;
  }
  return out;
}
/* the list for one date. Past days and today use the list as it was first shown (saved), so ticks always line up;
   future days are a live preview that adapts as the student practices. */
function tasksFor(p, dateStr){
  if (!p) return [];
  const today = St.ymd(), st = St.state, snap = st.days && st.days[dateStr];
  if (snap && snap.pid === p.id && dateStr < today) return snap.tasks;
  if (dateStr < today) return computeDay(p, dateStr, false);
  if (dateStr > today || !p.id) return computeDay(p, dateStr, true);
  const sig = [p.id, p.edited || '', p.minutes, p.minutesAlt || '', (p.altDays || []).join(''), p.level, p.pace, (p.days || []).join(''), p.testDate, budgetFor(p, dateStr), JSON.stringify(p.others || [])].join('|');
  if (snap && snap.pid === p.id && snap.sig === sig) return snap.tasks;
  const T = computeDay(p, dateStr, true);
  const keep = snap && snap.pid === p.id ? (snap.tasks || []).filter(t => /:more\d+$/.test(t.key)) : [];   // "keep going" extras survive a refresh
  st.days[dateStr] = { sig, pid: p.id, tasks: T.concat(keep) };
  const ks = Object.keys(st.days).sort(); while (ks.length > 200) delete st.days[ks.shift()];
  St.save();
  return st.days[dateStr].tasks;
}
/* one more block for today, after the list is done ("keep going") */
function moreFor(p){
  const today = St.ymd(), snap = St.state.days[today]; if (!snap) return null;
  const have = new Set(snap.tasks.map(t => t.key.split(':')[1]));
  const ph = phaseOf(p, today); if (!FILLERS[ph]) return null;
  const q = Object.assign({}, p, { others: [] });   // extras come from the site, never another copy of a book or class task
  const extra = buildDay(q, today, ph, Math.floor(Math.random() * 50), true, 15).concat(buildDay(q, today, ph, Math.floor(Math.random() * 50) + 1, true, 15));
  const t = extra.find(x => !have.has(x.key.split(':')[1]) && x.key.split(':')[1] !== 'catch') || extra[0]; if (!t) return null;
  const k = snap.tasks.filter(x => /:more\d+$/.test(x.key)).length + 1;
  const add = Object.assign({}, t, { key: today + ':more' + k, bonus: true, why: 'Extra, because you finished. Stop whenever you like: rest counts too.' });
  snap.tasks.push(add); St.save(); return add;
}
function S_plain(s){ return window.SAT.plain(s).replace(/\.$/, ''); }
function weekView(p){
  const out = []; const today = St.parseYmd(St.ymd());
  for (let d = 0; d < 7; d++){ const date = St.addDays(today, d); const ds = St.ymd(date); out.push({ ds, day: DAYNAMES[date.getDay()], tasks: tasksFor(p, ds), phase: phaseOf(p, ds) }); }
  return out;
}
function outline(p){
  const I = info(p);
  const phases = [];
  let curPh = null;
  for (let d = 0; d <= I.totalDays; d++){
    const ds = St.ymd(St.addDays(St.parseYmd(p.start), d)); const ph = phaseOf(p, ds);
    if (!curPh || curPh.ph !== ph){ curPh = { ph, from: ds, to: ds }; phases.push(curPh); } else curPh.to = ds;
  }
  return { I, phases };
}
window.Plan = { PACES, srcText, LEVELS, LEVEL_SCORE, DAYNAMES, MIN_OPTS, OTHER_TYPES, BASIC_SECS, budgetFor, moreFor, make, edit, info, phaseOf, tasksFor, weekView, outline, PHASE_NAMES, PHASE_GOALS };
})();
