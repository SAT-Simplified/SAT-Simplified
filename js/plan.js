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
  if (p.level !== old.level) p.levelAt = today; else if (old.levelAt) p.levelAt = old.levelAt;   // a level you just chose counts as fresh information
  if (today > old.start){
    const taken = info(old).fullTests.filter(f => f.ymd < today && done && done[f.ymd + ':full']);
    p.pastFull = taken.map(f => ({ ymd: f.ymd, n: f.n, src: f.src, bb: f.bb }));
    p.resched = today;
    for (const f of taken) if (f.src === 'bluebook' && f.bb && !p.bbDone.includes(f.bb)) p.bbDone.push(f.bb);
  }
  if (old.testMoves){ const J = info(p), days = J.fullTests.filter(f => !f.past).map(f => f.ymd).concat(J.dress || []), keep = Object.entries(old.testMoves).filter(([d, m]) => days.includes(d) && m.to >= today);
    if (keep.length) p.testMoves = Object.fromEntries(keep); }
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
  // tests the student moved to another day: plan.testMoves = {scheduled day: {to, at}}. The rest of the schedule stays where it was.
  const mv = p.testMoves || {}; let dress = dressYmd;
  for (const f of fullTests) if (!f.past && mv[f.ymd]){ f.was = f.ymd; f.ymd = mv[f.ymd].to; }
  fullTests.sort((a, b) => a.ymd < b.ymd ? -1 : a.ymd > b.ymd ? 1 : 0);
  if (dress && mv[dress]) dress = mv[dress].to;
  return { totalDays, weeks, fullTests, dress, dressWas: dressYmd, dressTest, dressSrc, avail, done, all: ALL, wanted, dropped: wanted - slots.length, leftOver, pace, extras };
}
/* the level to plan for on a date: the one picked at the start, moved by results (and by the forecast for future days) */
function levelOn(p, dateStr){
  const A = window.Adapt, today = St.ymd(), mine = St.state.plan && p.id && St.state.plan.id === p.id;
  if (!A || !mine || dateStr < today) return p.level;
  return A.levelNow(dateStr > today ? St.daysBetween(new Date(), St.parseYmd(dateStr)) / 7 : 0);
}
function phaseOf(p, dateStr){
  const I = info(p);
  const left = St.daysBetween(St.parseYmd(dateStr), St.parseYmd(p.testDate));
  if (left < 0) return 'after';
  if (left === 0) return 'test';
  if (left <= 4) return 'testweek';
  const frac = St.daysBetween(St.parseYmd(p.start), St.parseYmd(dateStr)) / I.totalDays, lvl = levelOn(p, dateStr);
  if (lvl === 'basics' && frac < 0.55) return 'foundation';
  if ((lvl === 'new' || lvl === 'base') && frac < 0.4) return 'foundation';
  if (left <= 24) return 'sharpen';
  return 'build';
}
const PHASE_NAMES = { foundation: 'Foundations', build: 'Build', sharpen: 'Sharpen', testweek: 'Test week', test: 'Test day', after: 'Done' };
const PHASE_GOALS = {
  foundation: 'Learn every question type once and get the basic math solid, with questions that fit your level.',
  build: 'Targeted practice on your weakest skills, a step harder each time you\'re ready, with every miss reviewed.',
  sharpen: 'Timed modules, the hardest questions you\'re ready for, and your full practice tests. Fix the traps that keep coming back.',
  testweek: 'Dress rehearsal, then light review. Sleep matters more than one more set.',
  test: 'Test day. You\'ve done the work.', after: 'Log your score and decide: stop or retake.'
};
function srcText(src, n, bb){
  if (src === 'bluebook') return { text: `Bluebook Practice Test ${bb}: the full test, timed, in one sitting (${St.testLen()}). Open the Bluebook app → Practice and Prepare → Full-Length Practice.`, ext: window.Content.LINKS.bluebookDownload, mins: St.testTask() };
  if (/^mock/.test(src)) return { text: `Full practice test ${src.slice(-1)} on this site (timed, with a full score report)`, launch: 'mock:' + src.slice(-1), mins: St.testTask() };
  if (src === 'princeton') return { text: 'Princeton Review free full-length test', ext: window.Content.LINKS.princeton, mins: St.testTask() };
  return { text: 'Build a full test from the Question Bank: 2 Reading and Writing modules of 27 questions + 2 math modules of 22, Hard, timed', ext: window.Content.LINKS.qb, mins: St.testTask() };
}
const RW_TYPES = ['Words in Context', 'Text Structure and Purpose', 'Central Ideas and Details', 'Command of Evidence', 'Command of Evidence (Quantitative)', 'Inferences', 'Boundaries', 'Form, Structure, and Sense', 'Transitions', 'Rhetorical Synthesis', 'Cross-Text Connections'];
const PB_ID = { 'Words in Context':'wic', 'Text Structure and Purpose':'tsp', 'Cross-Text Connections':'ctc', 'Central Ideas and Details':'cid', 'Command of Evidence':'coe-t', 'Command of Evidence (Quantitative)':'coe-q', 'Inferences':'inf', 'Boundaries':'bnd', 'Form, Structure, and Sense':'fss', 'Transitions':'trn', 'Rhetorical Synthesis':'rs' };
const plainName = k => St.SHORT[k] || k;      // official names everywhere, so a task matches what Bluebook and the Question Bank call it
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
  weakm: 'Your weakest math areas, picked from your history.', chk: 'Checking catches the careless misses that cost the most at high scores.', dsm: 'Desmos is on every math question of the real test, and it\'s the fastest way through most of them. Two tricks a week is enough to know them all by test day.',
  sec: 'Grammar and punctuation follow fixed rules, so practice turns them into fast, sure points.', trn: 'Transitions and notes questions are short and very learnable.',
  wic: 'Words in context is the most common question type in Reading and Writing.',
  modrw: 'A timed module trains pacing: 27 questions in 32 minutes is about 71 seconds each.', modm: 'A timed math module trains pacing: 22 questions in 35 minutes is about 95 seconds each.',
  weak: 'Timed practice on your weak spots, closer to test conditions.', m: 'Math against the clock, at your level, so test-day pace feels normal.',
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
    add('dress', ds === 'bluebook' ? { text: `Dress rehearsal: Bluebook Practice Test ${I.dressTest}, the one you saved, at the same time of day as the real test`, ext: window.Content.LINKS.bluebookDownload, mins: St.testTask() }
      : /^mock/.test(ds || '') ? { text: `Dress rehearsal: full practice test ${ds.slice(-1)} on this site, at the same time of day as the real test`, launch: 'mock:' + ds.slice(-1), mins: St.testTask() }
      : { text: 'Dress rehearsal, part 1: a timed Reading and Writing module at test-day time', launch: 'module:RW', mins: 8 + St.modMin('RW') });
    if (ds !== 'bluebook' && !/^mock/.test(ds || '')) add('dressm', { text: `Dress rehearsal, part 2: straight after a ${St.breaks().mid}-minute break, a timed math module`, launch: 'module:Math', mins: 10 + St.modMin('Math'), why: WHY.dress });
    add('dressrev', ds === 'bluebook' ? { text: 'Review it the same day in My Practice (Score Details)', ext: window.Content.LINKS.mypractice, mins: 30 } : { text: 'Review it the same day: write a reason and a cause tag for every miss', launch: 'mistakes', mins: 30 });
    add('score', ds === 'bluebook' ? { text: 'Log it here: your scores, then tap the numbers of the questions you missed', launch: `log:bb${I.dressTest}`, mins: 3 } : { text: 'Check the score on the Scores page', launch: 'scores', mins: 1 });
    return T;
  }
  if (ph === 'testweek' && !full){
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
  const studyIndex = idx(date), nowIx = live && date > St.parseYmd(St.ymd()) ? idx(St.parseYmd(St.ymd())) : studyIndex;
  // future days preview the lessons and skills after today's, instead of repeating them
  const lessonDay = i => { const d = (DAYS[ph] || DAYS.build)[i % 6]; return d[d.lead].includes('lesson') ? d.lead : ''; }, mine = lessonDay(studyIndex);
  let lessonNo = 0; if (mine) for (let i = nowIx; i < studyIndex; i++) if (lessonDay(i) === mine) lessonNo++;
  return buildDay(p, dateStr, ph, studyIndex, live, budgetFor(p, dateStr), studyIndex - nowIx, lessonNo);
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
/* What a study day is made of. Both sections show up every day: one leads, the other gets a shorter turn, and they swap the next
   day. R = Reading and Writing blocks in order of importance, M = math blocks. Six day types, so each lead repeats every six days. */
const DAYS = {
  foundation: [
    { lead: 'R', R: ['lesson', 'skill', 'qb', 'wic', 'read'], M: ['weakm', 'qbm'] },
    { lead: 'M', M: ['khan', 'weakm', 'qbm'], R: ['wic', 'sec', 'read'] },
    { lead: 'R', R: ['gl', 'sec', 'qbg', 'read', 'trn'], M: ['qbm', 'weakm'] },
    { lead: 'M', M: ['lesson', 'weakm', 'qbm', 'khan'], R: ['weakrw', 'vocab', 'read'] },
    { lead: 'R', R: ['khan2', 'weakrw', 'read', 'qb'], M: ['weakm', 'qbm'] },
    { lead: 'M', M: ['chk', 'qbm', 'weakm', 'khan'], R: ['trn', 'vocab', 'read'] }],
  build: [
    { lead: 'R', R: ['lesson', 'weakrw', 'qb', 'read'], M: ['weakm', 'qbm'] },
    { lead: 'M', M: ['chk', 'weakm', 'qbm', 'khan'], R: ['wic', 'vocab', 'qb'] },
    { lead: 'R', R: ['gl', 'sec', 'qb', 'read', 'trn'], M: ['qbm', 'weakm'] },
    { lead: 'M', M: ['lesson', 'weakm', 'qbm', 'm'], R: ['weakrw', 'vocab', 'qb'] },
    { lead: 'R', R: ['weak', 'qb', 'read', 'khan2'], M: ['m', 'qbm', 'weakm'] },
    { lead: 'M', M: ['qbm', 'm', 'weakm', 'khan'], R: ['trn', 'vocab', 'weakrw'] }],
  sharpen: [
    { lead: 'R', R: ['modrw', 'qb', 'vocab'], M: ['m', 'qbm'] },
    { lead: 'M', M: ['modm', 'qbm'], R: ['weak', 'vocab'] },
    { lead: 'R', R: ['qb', 'weak', 'gl'], M: ['weakm', 'm'] },
    { lead: 'M', M: ['qbm', 'm', 'weakm'], R: ['wic', 'sec', 'weak'] },
    { lead: 'R', R: ['weak', 'qb', 'vocab'], M: ['m', 'qbm'] },
    { lead: 'M', M: ['weakm', 'qbm', 'm'], R: ['trn', 'weak'] }],
  basics: [
    { lead: 'R', R: ['basr', 'basicr', 'read', 'wic'], M: ['basicm', 'weakm'] },
    { lead: 'M', M: ['khan', 'bas', 'basicm'], R: ['read', 'wic', 'vocab'] },
    { lead: 'R', R: ['khan2', 'read', 'wic', 'vocab'], M: ['bas', 'basicm'] },
    { lead: 'M', M: ['bas', 'basicm', 'khan'], R: ['read', 'sec', 'vocab'] },
    { lead: 'R', R: ['basr', 'basicr', 'lesson', 'read'], M: ['basicm', 'weakm'] },
    { lead: 'M', M: ['khan', 'basicm', 'weakm'], R: ['read', 'wic', 'vocab'] }]
};
/* what fills the rest of a long day, per section */
const MORE = { R: ['weakrw', 'qb', 'vocab', 'sec', 'wic', 'trn', 'qbg', 'khan2', 'read'], M: ['weakm', 'qbm', 'khan', 'm'] };
/* the Basics page sections, in order; each has its own practice */
const BASIC_M = [['fractions', 'Fractions', 'gen:fracop'], ['negatives', 'Negative numbers', 'gen:negops'], ['order', 'Order of operations', 'gen:orderops'], ['percents', 'Decimals and percents', 'gen:decfrac,pctbasic'],
  ['equations', 'Solving equations', 'gen:onestep,lin1'], ['tables', 'Tables, averages and rates', 'gen:mean1,ratio1,conv1']];
const BASIC_R = [['sentences', 'Sentences and punctuation', 'gym:RW:Standard English Conventions'], ['reading', 'Finding the main idea', 'gym:RW:Central Ideas and Details']];
const BASIC_SECS = BASIC_M.concat(BASIC_R);
/* free places to read real writing like SAT passages (no account, no subscription; checked Dec 2026).
   Left out on purpose: Reuters, The New York Times and The Economist (paid), and the BBC (asks visitors in the US to pay). */
const READS = [
  ['The Conversation', 'https://theconversation.com/us/technology', 'Professors explain their own research in plain English, which is what most SAT science and social-science passages sound like. Pick any article.', 'science and social science'],
  ['Project Gutenberg', 'https://www.gutenberg.org/ebooks/bookshelf/634', 'Classic short stories. Open one, choose "Read online", and read the first 10 minutes. The SAT uses older fiction like this, and it\'s the hardest kind to read cold.', 'classic fiction'],
  ['Smithsonian Magazine', 'https://www.smithsonianmag.com/history/', 'Pick any history or science article.', 'history and science'],
  ['NPR', 'https://www.npr.org/sections/science/', 'Pick any science or health story. Short and clear, good for a first try.', 'science news'],
  ['JSTOR Daily', 'https://daily.jstor.org/', 'Short essays built on academic research. Close to SAT humanities and history passages.', 'humanities and history'],
  ['Knowable Magazine', 'https://knowablemagazine.org/', 'Pick any article. It explains new research step by step.', 'science'],
  ['AP News', 'https://apnews.com/science', 'Pick any science story. News writing puts the main idea first, so check whether you can find it in the first two sentences.', 'news'],
  ['Al Jazeera', 'https://www.aljazeera.com/features/', 'Pick any feature story (not a headline update). Longer pieces about people and places.', 'world features'],
  ['Quanta Magazine', 'https://www.quantamagazine.org/', 'Hard science and math explained well. Dense, like the toughest SAT passages.', 'hard science']];
const OTHER_TYPES = [['bookm', 'A prep book for math'], ['bookr', 'A prep book for Reading and Writing'], ['bookb', 'A prep book for both'], ['class', 'A class or course'], ['tutor', 'A tutor'], ['app', 'Another app or website'], ['other', 'Something else']];
/* blocks that use up this site's own new Reading and Writing questions */
const SITE_RW = { weakrw: 1, skill: 1, sec: 1, trn: 1, wic: 1, weak: 1, basicr: 1 };
/* teaching blocks: a prep book or class for that section replaces these, practice stays */
const TEACH = { khan: 1, khan2: 1, chk: 1, bas: 1, basr: 1 };
/* how many of them to use on one day, so the new ones last until test day; official Question Bank questions fill the rest */
function rwCap(p, ds){
  if (!window.Session || !St.DATA.bank) return 99;
  const left = window.Session.stock('RW', 'all').all, days = Math.max(1, Math.round(Math.max(1, St.daysBetween(new Date(), St.parseYmd(p.testDate)) - 4) * Math.max(1, p.days.length) / 7));
  return Math.max(10, Math.ceil(left / days));
}
function buildDay(p, ds, ph, studyIndex, live, budget, turnNo = 0, lessonNo = null){
  const today = St.ymd(), A = window.Adapt, Ss = window.Session;
  const weeks = live && ds > today ? St.daysBetween(new Date(), St.parseYmd(ds)) / 7 : 0;      // future days use forecast difficulty
  const lvl = levelOn(p, ds), basics = lvl === 'basics' && ph === 'foundation';
  const plan6 = basics ? DAYS.basics : DAYS[ph] || DAYS.build, slot = studyIndex % 6, day = plan6[slot], round = Math.floor(studyIndex / 6);
  const rotType = RW_TYPES[(studyIndex * 3 + round) % RW_TYPES.length];
  const rules = St.DATA.content ? St.DATA.content.rules : [];
  const rule = rules.length ? rules[round % rules.length] : null;
  const due = live && Ss ? Ss.comebacksDue() : 0;
  const offOpen = live && A ? A.officialOpen().length : 0;
  const untagged = live ? Object.values(St.state.miss).filter(m => m.status === 'open' && !m.cause).length + St.state.manual.filter(m => m.status !== 'retired' && !m.cause).length : 0;
  // whose turn it is: two skills per section, weak ones most often, everything in rotation
  const R2 = live && A ? A.turn('RW', turnNo).map(o => o.k) : [rotType], M2 = live && A ? A.turn('Math', turnNo).map(o => o.k) : [St.MATH_DOMAINS[studyIndex % 4]];
  const qbSkill = R2[R2.length - 1], qbDom = M2[M2.length - 1], focusM = M2[0], focusR = R2[0];
  const lvlFor = k => A && live ? A.qbLevel(k, weeks) : 'Medium';
  const bandFor = ks => { if (!A || !live) return ''; const b = [...new Set(ks.map(k => A.bandName(k, weeks)))]; return b.length === 1 ? `, ${b[0]}` : ', at your level'; };
  const newRW = !(live && A && A.hasData('RW')), newM = !(live && A && A.hasData('Math'));
  const whyKeys = keys => live && A && !weeks ? A.why(keys) : '';
  const names = ks => ks.map(plainName).join(' + ');
  const L = window.Content.LINKS;
  const F0 = live && A ? A.forecast() : null, N0 = live && A ? A.now() : null;
  const wd = St.parseYmd(ds).getDay();
  const othToday = (p.others || []).filter(o => !o.days || !o.days.length || o.days.includes(wd));
  const othMins = othToday.reduce((x, o) => x + (+o.mins || 0), 0);
  const thR = N0 ? N0.RW : 600, thM = N0 ? N0.Math : 600;
  const getReady = (ph === 'foundation' && (basics || (lvl === 'new' && thM < 500))) || (F0 && F0.nowMath != null && F0.nowMath < 500 && ph !== 'sharpen');
  const getReadyR = (basics && thR < 500) || (F0 && F0.nowRw != null && F0.nowRw < 500 && ph !== 'sharpen');
  const khanLvl = !(A && live) ? 'Medium' : ['Foundations', 'Foundations', 'Medium', 'Advanced'][Math.max(0, Math.min(3, A.band(focusM, weeks)))];
  const rd = READS[studyIndex % READS.length];
  const wantRead = lvl === 'basics' || lvl === 'new' || thR < 560 || (lvl === 'base' && slot % 2 === 0);
  const mdone = [0, 0, 1, 2, 3, 3][slot], bm = BASIC_M[(round * 3 + mdone) % BASIC_M.length], br = BASIC_R[(round * 2 + (slot >= 4 ? 1 : 0)) % BASIC_R.length];
  const les = live && window.Lessons && day[day.lead].includes('lesson') ? window.Lessons.pick(day.lead === 'R' ? A.top('RW', 3) : [], day.lead === 'M' ? A.top('Math', 2) : [], day.lead === 'R' ? 'Math' : 'RW', lessonNo || 0) : null;
  const skillK = les && day.lead === 'R' ? les.sk.find(k => RW_TYPES.includes(k)) || rotType : rotType;      // practice right after a lesson is on that lesson's skill
  /* each block: fixed minutes, or a number of questions sized to the minutes it gets */
  const Q = (key, per, minN, maxN, base, fn) => ({ key, per, minN, maxN, base, min: Math.round(minN * per), max: Math.round(maxN * per), fn });
  const F = (key, mins, fn) => ({ key, fixed: true, base: mins, min: mins, max: mins, fn: () => fn() });
  const lib = {
    weakrw: Q('weakrw', 1.4, 5, 25, 18, n => ({ hp: { ty: 'weakrw', n }, lab: `Reading and Writing · ${n}`, text: `Practice: ${n} Reading and Writing questions on ${names(R2)}${bandFor(R2)}`, launch: `gym:RW:${live ? R2.join('+') : 'weak'}:${n}:check`, why: [newRW ? WHY.start : WHY.weakrw, whyKeys(R2)].filter(Boolean).join(' ') })),
    weakm: Q('weakm', 2, 4, 20, 20, n => ({ hp: { ty: 'weakm', n }, lab: `Math · ${n}`, text: `Practice: ${n} math questions on ${names(M2)}${bandFor(M2)}`, launch: `gym:Math:${live ? M2.join('+') : 'weak'}:${n}:check`, why: [newM ? WHY.start : WHY.weakm, whyKeys(M2)].filter(Boolean).join(' ') })),
    cb: live ? (due ? Q('cb', 1.5, Math.min(3, due), Math.min(16, due), Math.min(10, due) * 1.5, n => ({ lab: 'Comebacks', text: `Comebacks: ${n} new twin${n > 1 ? 's' : ''} of your misses${offOpen ? ' (your official misses too)' : ''}`, launch: `comebacks:all:${n}`, why: WHY.cb })) : null) : null,
    qb: Q('qb', 1.5, 5, 30, 15, n => ({ hp: { ty: 'qb', sk: qbSkill, lv: lvlFor(qbSkill), n }, lab: `Question Bank: ${plainName(qbSkill)}`, text: `Question Bank: ${n} ${plainName(qbSkill)} questions, ${lvlFor(qbSkill)}${ph === 'sharpen' ? ', timed' : ''}`, ext: L.qb, why: [WHY.qb, whyKeys([qbSkill])].filter(Boolean).join(' ') })),
    qbm: Q('qbm', 2, 4, 20, 16, n => ({ hp: { ty: 'qbm', dom: qbDom, lv: lvlFor(qbDom), n }, lab: 'Question Bank: ' + plainName(qbDom), text: `Question Bank: ${n} ${plainName(qbDom)} questions, ${lvlFor(qbDom)}`, ext: L.qb, why: [WHY.qbm, whyKeys([qbDom])].filter(Boolean).join(' ') })),
    qbg: Q('qbg', 1.2, 6, 20, 15, n => ({ hp: { ty: 'qbg', lv: lvlFor('Boundaries'), n }, lab: 'Question Bank: grammar', text: `Question Bank: ${n} punctuation and grammar questions, ${lvlFor('Boundaries')}`, ext: L.qb, why: WHY.qbg })),
    skill: Q('skill', 1.3, 5, 20, 12, n => ({ hp: { ty: 'skill', n, les: !!les }, lab: `Practice: ${plainName(skillK)}`, text: `Practice: ${n} ${plainName(skillK)} questions on this site${bandFor([skillK]).replace(', ', ' (').replace(/$/, live && A ? ')' : '')}`, launch: `gym:RW:${skillK}:${n}:check`, why: les ? 'Use the method from the lesson on fresh questions while it\'s still in your head.' : 'One question type at a time, so its method sticks. Every type gets a turn.' })),
    sec: Q('sec', 1, 6, 25, 12, n => ({ hp: { ty: 'sec', n }, lab: 'Grammar set', text: `Practice: ${n} punctuation and grammar questions${bandFor(['Boundaries', 'Form, Structure, and Sense']).replace(', ', ' (').replace(/$/, live && A ? ')' : '')}`, launch: `gym:RW:Standard English Conventions:${n}:check`, why: WHY.sec })),
    trn: Q('trn', 1.1, 5, 20, 10, n => ({ hp: { ty: 'trn', n }, lab: 'Transitions + notes', text: `Practice: ${n} Transitions and Rhetorical Synthesis (notes) questions${bandFor(['Transitions', 'Rhetorical Synthesis']).replace(', ', ' (').replace(/$/, live && A ? ')' : '')}`, launch: `gym:RW:Expression of Ideas:${n}:check`, why: WHY.trn })),
    wic: Q('wic', 1.1, 6, 25, 12, n => ({ hp: { ty: 'wic', n }, lab: 'Words in Context', text: `Practice: ${n} Words in Context questions${bandFor(['Words in Context']).replace(', ', ' (').replace(/$/, live && A ? ')' : '')}`, launch: `gym:RW:Words in Context:${n}:check`, why: WHY.wic })),
    vocab: Q('vocab', .67, 10, 30, 10, n => ({ hp: { ty: 'vocab', n }, lab: `Word Match · ${n}`, text: `Words: Word Match, ${n} words`, launch: `words:match:${n}`, why: WHY.vocab })),
    weak: Q('weak', 1.3, 6, 25, 20, n => ({ hp: { ty: 'weak', n }, lab: 'Timed Reading and Writing set', text: `Timed practice: ${n} Reading and Writing questions on ${names(R2)}${bandFor(R2)}`, launch: `gym:RW:${live ? R2.join('+') : 'weak'}:${n}:timed`, why: [WHY.weak, whyKeys(R2)].filter(Boolean).join(' ') })),
    m: Q('m', 2, 4, 14, 16, n => ({ hp: { ty: 'm', n }, lab: 'Timed math', text: `Timed practice: ${n} mixed math questions${bandFor(St.MATH_DOMAINS).replace(', ', ' (').replace(/$/, live && A ? ')' : '')}`, launch: `gym:Math:all:${n}:timed`, why: WHY.m })),
    log: live && untagged ? Q('log', 2, Math.min(2, untagged), Math.min(8, untagged), Math.min(5, untagged) * 2, n => ({ lab: 'Mistake log', text: `Mistake log: write why you missed ${n} question${n > 1 ? 's' : ''} and tag a cause`, launch: 'mistakes', why: WHY.log })) : null,
    lesson: les ? F('lesson', les.m, () => ({ hp: { ty: 'lesson' }, lab: 'Lesson: ' + les.t.toLowerCase(), text: `Interactive lesson: ${les.t}`, launch: 'lesson:' + les.id, why: [WHY.lesson, whyKeys(les.sk.slice(0, 1))].filter(Boolean).join(' ') })) : null,
    khan: F('khan', 25, () => getReady ? ({ hp: { ty: 'khan', gr: true }, lab: 'Khan Academy: math basics', text: 'Khan Academy, Get Ready for SAT Prep: Math: the next lesson you haven\'t finished (watch the video, then do its practice questions)', ext: L.khanGRMath, why: 'Khan Academy made this course for students who find the basics hard. Each unit ends with a quiz that tells you when you\'re ready to move on.' })
      : ({ hp: { ty: 'khan', dom: focusM, lvl: khanLvl }, lab: 'Khan Academy: math', text: `Khan Academy, SAT Math: the next ${khanLvl} lesson in ${plainName(focusM)} (watch the video, then do its practice questions)`, ext: L.khan, why: [WHY.khan, whyKeys([focusM])].filter(Boolean).join(' ') })),
    khan2: F('khan2', 20, () => ({ hp: { ty: 'khan2', gr: getReadyR, sk: focusR }, lab: 'Khan Academy: Reading and Writing', text: `Khan Academy, ${getReadyR ? 'Get Ready for SAT Prep: ' : 'SAT '}Reading and Writing: the lesson on ${plainName(focusR)} (read the lesson, then do its practice questions)`, ext: L.khan, why: WHY.khan2 })),
    khanch: Q('khanch', 1, 8, 20, 12, n => ({ hp: { ty: 'khanch', n }, lab: 'Khan Academy: Challenge', text: `Khan Academy: ${n} questions from the SAT Reading and Writing Challenge units (the hardest level), timed`, ext: L.khan, why: 'For 1400+ scores you need lots of the hardest questions. Khan Academy\'s Challenge units are free, official-partner practice at that level.' })),
    bas: F('bas', 10, () => ({ hp: { ty: 'bas' }, lab: 'Basics: ' + bm[1].toLowerCase(), text: `Basics page: ${bm[1]} (read the short lesson and try the example)`, launch: `learn:basics#b-${bm[0]}`, why: 'Every SAT question builds on a few basic skills. A few minutes on one of them each day makes everything after it easier.' })),
    basr: F('basr', 10, () => ({ hp: { ty: 'bas' }, lab: 'Basics: ' + br[1].toLowerCase(), text: `Basics page: ${br[1]} (read the short lesson and try the example)`, launch: `learn:basics#b-${br[0]}`, why: 'Clear sentences and main ideas are what the whole Reading and Writing section is built on.' })),
    basicm: Q('basicm', 1.3, 6, 20, 12, n => ({ hp: { ty: 'basicm', n }, lab: 'Math basics', text: day.lead === 'R' && !day.M.includes('bas') || slot === 5 ? `Basics practice: ${n} mixed math questions (fractions, negatives, percents, simple equations)` : `Basics practice: ${n} questions on ${bm[1].toLowerCase()}`, launch: day.lead === 'R' && !day.M.includes('bas') || slot === 5 ? `gen:fracop,negops,orderops,pctbasic,decfrac,onestep:${n}` : `${bm[2]}:${n}`, why: 'Short, easy questions build accuracy and confidence before the SAT-level ones.' })),
    basicr: Q('basicr', 1.3, 6, 20, 12, n => ({ hp: { ty: 'basicm', n }, lab: 'Reading basics', text: `Basics practice: ${n} questions on ${br[1].toLowerCase()}`, launch: `${br[2]}:${n}:check`, why: 'Short, easy questions build accuracy and confidence before the SAT-level ones.' })),
    read: Q('read', 1, 10, 20, 10, n => ({ hp: { ty: 'read', site: rd[0], what: rd[2], n }, lab: 'Reading habit', text: `Reading habit: read one ${rd[0] === 'Project Gutenberg' ? 'short story' : 'article'} on ${rd[0]} for ${n} minutes, then write its main idea in 8 words or fewer`, ext: rd[1], why: 'Reading real articles every day is the slow, sure way to raise Reading and Writing: SAT passages come from the same kinds of writing.' })),
    gl: rule ? F('gl', 10, () => ({ lab: 'Grammar Lab', text: `Grammar Lab: ${S_plain(rule.title)} + its drill`, launch: `grammar:${rule.id}`, why: WHY.gl })) : null,
    // two Desmos tricks a week until they've all come up once (there are 18), then the checking routine
    chk: budget < 40 ? null : round < 9 ? F('chk', 5, () => ({ hp: { ty: 'chk', n: 2 * round + 1 }, lab: 'Desmos tricks', text: `Desmos: learn tricks ${2 * round + 1} and ${2 * round + 2}, and try both in the calculator`, launch: `learn:desmos#ds-${2 * round + 1}`, why: WHY.dsm }))
      : F('chk', 3, () => ({ lab: 'Math checklist', text: 'Reread the math checking routine before you start', launch: 'learn:math', why: WHY.chk })),
    modrw: budget >= 10 + St.modMin('RW') ? F('modrw', 13 + St.modMin('RW'), () => ({ lab: 'Timed Reading and Writing module', text: `Timed Reading and Writing module (27 questions, ${St.modMin('RW')} minutes), then review`, launch: 'module:RW', why: WHY.modrw }))
      : Q('modrw', 1.25, 8, 20, 18, n => ({ lab: 'Mini Reading and Writing module', text: `Mini timed module: ${n} Reading and Writing questions at test pace (about ${St.withTime('RW', 71)} seconds each), then review`, launch: `gym:RW:all:${n}:timed`, why: WHY.modrw })),
    modm: budget >= 12 + St.modMin('Math') ? F('modm', 15 + St.modMin('Math'), () => ({ lab: 'Timed math module', text: `Timed math module (22 questions, ${St.modMin('Math')} minutes), then review`, launch: 'module:Math', why: WHY.modm }))
      : Q('modm', 2, 5, 14, 20, n => ({ lab: 'Mini math module', text: `Mini timed module: ${n} math questions at test pace (about ${St.withTime('Math', 95)} seconds each), then review`, launch: `gym:Math:all:${n}:timed`, why: WHY.modm }))
  };
  // catch-up: the most important practice task left from the last study day (only one, so nothing piles up)
  let catchT = null;
  if (live && ds === today && budget >= 40){
    for (let back = 1; back <= 3 && !catchT; back++){
      const pd = St.ymd(St.addDays(St.parseYmd(ds), -back)), sn = St.state.days && St.state.days[pd];
      if (!sn || !sn.tasks || !sn.tasks.length || St.state.skip[pd + ':*']) continue;      // a day taken off on purpose isn't "missed"
      const open = tasksFor(p, pd).filter(t => !t.bonus && (t.launch || t.ext) && !St.state.done[t.key] && !isSkipped(t.key) && !/^(full|dress|dressm|review|dressrev|score|pack|rules|kit|test|catch|cb|oth\d)$/.test(t.key.split(':')[1] || ''));
      const miss = open.find(t => window.Saved && window.Saved.forTask(t)) || open[0];      // one that was started and saved comes first
      if (miss) catchT = { key: ds + ':catch', orig: miss.key, text: `Catch-up from ${DAYNAMES[St.parseYmd(pd).getDay()]}: ${miss.text}`, launch: miss.launch, ext: miss.ext, hp: miss.hp, lab: miss.lab, sec: miss.sec, mins: Math.min(miss.mins || 15, 20), why: `You didn't get to this on ${DAYNAMES[St.parseYmd(pd).getDay()]}. Only the single most useful missed task carries over, so nothing piles up. Don't want it back? Press "Skip or move".` };
      break;   // only look at the most recent study day that has a list
    }
  }
  // other materials (a book, a class, a tutor…) take their time first; the site fills the rest
  const othSec = o => o.type === 'bookm' ? 'M' : o.type === 'bookr' ? 'R' : o.type === 'bookb' ? (studyIndex % 2 ? 'M' : 'R') : null;
  const othT = othToday.map((o, i) => { const focus = othSec(o) === 'M' ? focusM : focusR;
    const nm = o.name || (OTHER_TYPES.find(x => x[0] === o.type) || [, 'Your other material'])[1].replace(/^A /, 'Your ').replace(/^Another /, 'Your other ');
    const what = /^book/.test(o.type) ? `: the chapter on ${plainName(focus)}` : o.type === 'tutor' ? ': your session or the homework from it' : o.type === 'class' ? ': what it assigns' : '';
    return { key: ds + ':oth' + i, hp: { ty: 'oth', type: o.type, name: o.name, focus }, sec: othSec(o) || undefined, lab: o.name || 'Other material', text: `${nm}${what}`, mins: +o.mins, why: /^book/.test(o.type) ? `The site picked the chapter from your results here: ${plainName(focus)} is one of your weakest areas right now. The book's minutes count as ${othSec(o) === 'M' ? 'math' : 'Reading and Writing'} time, and the site fills in the rest of the day.` : 'You told the plan you use this, so it has its own time and the site fills the rest.', launch: o.type === 'tutor' ? 'share' : undefined }; });
  const taught = new Set(othToday.map(othSec).filter(Boolean));
  const out = [];
  let room = budget - othMins - (catchT ? catchT.mins : 0);
  // 1. misses first: comebacks that are due, and a few reasons to write when several are waiting
  const take = (b, m) => { if (!b || room < b.min) return; const x = Math.max(b.min, Math.min(b.max, m, room)); out.push({ b, m: x }); room -= x; };
  if (room >= 15) take(lib.cb, Math.min(lib.cb ? lib.cb.base : 0, room * .3));
  if (untagged >= 3 && slot % 2 === 1 && room >= 25) take(lib.log, 6);
  // 2. split what's left between the two sections: about half each, up to 65/35 toward the weaker one
  const sM = live && A ? A.mathShare() : .5, tilt = room < 35 ? .05 : .1, share = Math.max(.25, Math.min(.75, sM + (day.lead === 'M' ? tilt : -tilt)));
  const bookM = othToday.filter(o => othSec(o) === 'M').reduce((a, o) => a + +o.mins, 0), bookR = othToday.filter(o => othSec(o) === 'R').reduce((a, o) => a + +o.mins, 0);
  let mM = Math.max(0, Math.min(room, (room + bookM + bookR) * share - bookM)), mR = Math.max(0, room - mM);
  const bigKey = day.lead === 'R' ? 'modrw' : 'modm', big = day[day.lead][0] === bigKey && lib[bigKey] && lib[bigKey].fixed && room >= lib[bigKey].base - 3 && !taught.has(day.lead) ? lib[bigKey].base : 0;
  if (big){ if (day.lead === 'R'){ mR = Math.max(mR, big); mM = room - mR; } else { mM = Math.max(mM, big); mR = room - mM; } }      // a timed module is one piece, so its section takes most of that day
  if (mM < 8){ mR += mM; mM = 0; } else if (mR < 7){ mM += mR; mR = 0; }
  const cap = live ? Math.max(ph === 'sharpen' ? 20 : 0, rwCap(p, ds)) : 99;
  const listOf = s => { const own = day[s].slice(); const ks = own.concat(MORE[s].filter(k => !own.includes(k)));
    if ((lvl === 'high' || lvl === 'top') && s === 'R' && ph !== 'foundation' && slot % 2 === 0 && !own.includes('modrw')) ks.splice(2, 0, 'khanch');   // the hardest free practice, every other study day
    return ks.filter(k => lib[k] && !(k === 'read' && !(wantRead && (budget - othMins >= 45 || basics))) && !(taught.has(s) && TEACH[k]) && !(k === 'm' && ph === 'foundation') && !((k === 'm' || k === 'weakm') && big && s === 'M' && mM - big < 15)).map(k => lib[k]); };
  const order = day.lead === 'R' ? [['R', mR], ['M', mM]] : [['M', mM], ['R', mR]];
  let spare = 0; const secs = {};
  for (const [s, m] of order){ const f = m >= 7 ? fill(listOf(s), m, s === 'R' ? cap : 99) : { out: [], left: m }; secs[s] = f; spare += Math.max(0, f.left); }
  // 3. minutes one section couldn't use go to the other
  if (spare >= 4) for (const [s] of order){ const f = secs[s]; if (f.out.length) spare = stretch(f.out, spare, s === 'R' ? cap : 99); if (spare < 4) break; }
  for (const [s] of order) for (const x of secs[s].out) out.push(Object.assign(x, { s }));
  const T = out.map(({ b, m, s }) => {
    const n = b.fixed ? null : Math.max(b.minN, Math.min(b.maxN, Math.round(m / b.per)));
    const t = b.fn(n); return Object.assign({ key: ds + ':' + b.key, why: '', sec: s, mins: b.fixed ? b.base : Math.max(1, Math.round(n * b.per)) }, t);
  });
  if (catchT) T.push(catchT);
  return T.concat(othT);
}
/* take blocks in order while they fit, then stretch the stretchable ones to fill what's left */
const siteN = (b, m) => SITE_RW[b.key] && !b.fixed ? Math.round(m / b.per) : 0;
function fill(blocks, budget, cap = 99){
  const out = []; let used = 0, rw = 0;
  blocks.forEach((b, i) => {
    const left = budget - used; if (left < 4) return;
    if (SITE_RW[b.key] && !b.fixed){ const room = cap - rw; if (room < b.minN){ if (out.length || rw) return; } else if (room < b.maxN) b = Object.assign({}, b, { maxN: room, max: Math.round(room * b.per), base: Math.min(b.base, Math.round(room * b.per)) }); }
    if (b.fixed){ if (b.base <= left + 2){ out.push({ b, m: b.base }); used += b.base; } return; }
    if (left < b.min - 1){ if (!out.length && i === blocks.length - 1){ out.push({ b, m: b.min }); used += b.min; } return; }
    const m = Math.max(b.min, Math.min(b.base, left)); out.push({ b, m }); used += m; rw += siteN(b, m);
  });
  if (!out.length){ const b = blocks.filter(x => !x.fixed).sort((x, y) => x.min - y.min)[0]; if (b){ out.push({ b, m: b.min }); used += b.min; } }
  return { out, left: stretch(out, budget - used, cap) };
}
function stretch(out, left, cap = 99){
  let rw = out.reduce((a, o) => a + siteN(o.b, o.m), 0);
  for (let round = 0; round < 8 && left >= 3; round++){
    let grew = false;
    for (const o of out){ if (o.b.fixed || left < 3) continue; let add = Math.min(left, o.b.max - o.m, 12); if (SITE_RW[o.b.key]) add = Math.min(add, Math.floor((cap - rw) * o.b.per)); if (add >= 2){ const n0 = siteN(o.b, o.m); o.m += add; left -= add; rw += siteN(o.b, o.m) - n0; grew = true; } }
    if (!grew) break;
  }
  return left;
}
/* ---------- skipping and moving ----------
   state.skip[key]          one task skipped on purpose;  state.skip['YYYY-MM-DD:*'] = the whole day off
   state.moves[key]         one task moved to another day, with a copy of the task (future days are rebuilt, so the copy is what shows)
   plan.testMoves[day]      a full test (or the dress rehearsal) moved: its review and logging go with it
   Keys never change when a task moves, so a tick always stays with its task. */
const keyDay = k => String(k).slice(0, 10), keyType = k => String(k).split(':')[1] || '';
const TEST_KEYS = /^(full|dress|dressm|dressrev|review|score)$/;
const isSkipped = k => !!(St.state.skip[k] || (/^\d{4}-/.test(k) && !/:more\d+$/.test(k) && !St.state.moves[k] && St.state.skip[keyDay(k) + ':*']));
const isDayOff = ds => !!St.state.skip[ds + ':*'];
/* one day's list after moves: tasks moved away are gone, tasks moved here are added */
function arrange(T, ds, pid){
  const mv = Object.entries(St.state.moves).filter(([, m]) => m.pid === pid);
  if (!mv.length) return T;
  const away = new Set(mv.filter(([, m]) => m.to !== ds).map(([k]) => k)), have = new Set(T.map(t => t.key));
  return T.filter(t => !away.has(t.key)).concat(mv.filter(([k, m]) => m.to === ds && !have.has(k)).map(([k, m]) => Object.assign({}, m.t, { key: k, from: m.from })));
}
function tasksFor(p, ds){
  if (!p) return [];
  let T = baseFor(p, ds);
  const tm = p.testMoves && p.testMoves[ds];
  if (tm && ds < St.ymd()){ const snap = St.state.days[ds];      // a missed test that was moved later: that day no longer owes it
    T = snap && snap.pid === p.id ? T.filter(t => !TEST_KEYS.test(keyType(t.key))) : tm.at > ds ? [] : T; }
  T = T.filter(t => !t.orig || St.state.done[t.key] || !(St.state.done[t.orig] || isSkipped(t.orig) || St.state.moves[t.orig]));      // a catch-up whose original has been dealt with
  return arrange(T, ds, p.id);
}
/* tasks that left this day, to show where they went */
const movedFrom = (pid, ds) => Object.entries(St.state.moves).filter(([, m]) => m.pid === pid && m.from === ds && m.to !== ds).map(([k, m]) => ({ key: k, to: m.to, t: m.t }));
function moveTask(t, pid, from, to){
  const old = St.state.moves[t.key], home = old ? old.from : from;
  delete St.state.skip[t.key];
  if (to === home) delete St.state.moves[t.key];
  else { const c = {}; for (const k of ['text', 'launch', 'ext', 'hp', 'lab', 'sec', 'mins', 'why', 'bonus', 'orig', 'how']) if (t[k] !== undefined) c[k] = t[k];
    St.state.moves[t.key] = { from: home, to, pid, at: new Date().toISOString(), t: c }; }
  const ks = Object.entries(St.state.moves); if (ks.length > 400) ks.sort((a, b) => a[1].to < b[1].to ? -1 : 1).slice(0, ks.length - 400).forEach(([k]) => { if (St.state.moves[k].to < St.ymd()) delete St.state.moves[k]; });
  St.save();
}
/* the test on a day: {day it was scheduled for, what it is} */
function testOn(p, ds){ const I = info(p), f = I.fullTests.find(x => !x.past && x.ymd === ds); return f ? { was: f.was || f.ymd, f } : I.dress === ds ? { was: I.dressWas, dress: true } : null; }
function moveTest(p, ds, to){
  const t = testOn(p, ds); if (!t) return false;
  const m = Object.assign({}, p.testMoves);
  if (to === t.was) delete m[t.was]; else m[t.was] = { to, at: St.ymd() };
  p.testMoves = m; if (!Object.keys(m).length) delete p.testMoves;
  for (const k of ['full', 'dress', 'dressm', 'dressrev', 'review', 'score']){ delete St.state.skip[ds + ':' + k]; delete St.state.skip[to + ':' + k]; }
  delete St.state.skip[to + ':*'];
  St.save(); return true;
}
/* can a test go on this day? */
function testSlot(p, ds){ if (ds < St.ymd() || St.daysBetween(St.parseYmd(ds), St.parseYmd(p.testDate)) < 2) return false; const I = info(p); return I.dress !== ds && !I.fullTests.some(f => f.ymd === ds); }
/* a full test whose day has passed without being ticked, skipped, moved or logged (looks back two weeks) */
function missedTest(p){
  const st = St.state, today = St.ymd(), I = info(p), logged = bb => st.tests.some(t => t.bb === bb) || st.manual.some(m => m.test === 'bb' + bb);
  const cand = I.fullTests.filter(f => !f.past).map(f => ({ ymd: f.ymd, src: f.src, bb: f.bb, key: f.ymd + ':full' })).concat(I.dress ? [{ ymd: I.dress, src: I.dressSrc, bb: I.dressTest, key: I.dress + ':dress', dress: true }] : []);
  return cand.filter(f => f.ymd < today && today < p.testDate && St.daysBetween(St.parseYmd(f.ymd), new Date()) <= 14 && !st.done[f.key] && !isSkipped(f.key)
    && !(f.bb && logged(f.bb)) && !(/^mock/.test(f.src || '') && st.mocks[f.src.slice(-1)] && st.mocks[f.src.slice(-1)].stage === 'done')).sort((a, b) => a.ymd < b.ymd ? 1 : -1)[0] || null;
}
/* a Bluebook test was logged: tick it on the plan, wherever it was scheduled. Taken on another day? Then that's the day it counts for. */
function tookTest(p, bb, date){
  const st = St.state, today = St.ymd(), I = info(p), f = I.fullTests.find(x => !x.past && x.bb === bb), now = new Date().toISOString();
  const tick = (k, t, m) => { if (!st.done[k]) st.done[k] = { at: now, t, m, auto: true }; delete st.skip[k]; };
  const name = `Bluebook Practice Test ${bb}`, log = `Logged ${name}`;
  if (f){
    if (f.ymd !== date){
      if (date < p.start || date > today || !(!I.fullTests.some(x => x.ymd === date) && I.dress !== date)){ if (f.ymd >= today && !p.bbDone.includes(bb)){ p.bbDone.push(bb); if (f.ymd === today) delete st.days[today]; return 'swapped'; } return null; }
      const was = f.was || f.ymd; p.testMoves = Object.assign({}, p.testMoves, { [was]: { to: date, at: today } });
    }
    tick(date + ':full', name + ': the full test', 140); tick(date + ':score', log, 3);
    return f.ymd !== date ? 'moved' : 'ticked';
  }
  if (I.dressTest === bb && I.dress){
    if (I.dress === date){ tick(date + ':dress', 'Dress rehearsal: ' + name, 140); tick(date + ':score', log, 3); return 'ticked'; }
    if (I.dress >= today && !p.bbDone.includes(bb)){ p.bbDone.push(bb); if (I.dress === today) delete st.days[today]; return 'swapped'; }
  }
  return null;
}
const minsOn = (p, ds) => tasksFor(p, ds).filter(t => !t.bonus && !isSkipped(t.key)).reduce((a, t) => a + (t.mins || 0), 0);
/* the list for one date before any moves. Past days and today use the list as it was first shown (saved), so ticks always line up;
   future days are a live preview that adapts as the student practices. */
function baseFor(p, dateStr){
  if (!p) return [];
  const today = St.ymd(), st = St.state, snap = st.days && st.days[dateStr];
  if (snap && snap.pid === p.id && dateStr < today) return snap.tasks;
  if (dateStr < today) return computeDay(p, dateStr, false);
  if (dateStr > today || !p.id) return computeDay(p, dateStr, true);
  const sig = [p.id, p.edited || '', p.minutes, p.minutesAlt || '', (p.altDays || []).join(''), p.level, p.pace, (p.days || []).join(''), p.testDate, budgetFor(p, dateStr), JSON.stringify(p.others || [])].join('|');
  const isTest = t => /^(full|dress)$/.test(keyType(t.key));
  if (snap && snap.pid === p.id && snap.sig === sig && snap.tasks.some(isTest) === !!testOn(p, dateStr)) return snap.tasks;      // (a test moved to or away from today rebuilds the list)
  const T = computeDay(p, dateStr, true), got = new Set(T.map(t => t.key));
  const keep = snap && snap.pid === p.id ? (snap.tasks || []).filter(t => !got.has(t.key) && (/:more\d+$/.test(t.key) || st.done[t.key])) : [];   // "keep going" extras and anything already ticked survive a rebuild
  st.days[dateStr] = { sig, pid: p.id, tasks: T.concat(keep) };
  const ks = Object.keys(st.days).sort(); while (ks.length > 200) delete st.days[ks.shift()];
  St.save();
  return st.days[dateStr].tasks;
}
/* one more block for today, after the list is done ("keep going") */
function moreFor(p){
  const today = St.ymd(), snap = St.state.days[today]; if (!snap) return null;
  const have = new Set(snap.tasks.map(t => t.key.split(':')[1]));
  const ph = phaseOf(p, today); if (!DAYS[ph]) return null;
  const q = Object.assign({}, p, { others: [] });   // extras come from the site, never another copy of a book or class task
  const i0 = Math.floor(Math.random() * 60), extra = buildDay(q, today, ph, i0, true, 15, 1).concat(buildDay(q, today, ph, i0 + 1, true, 15, 2));
  const t = extra.find(x => !have.has(x.key.split(':')[1]) && x.key.split(':')[1] !== 'catch') || extra[0]; if (!t) return null;
  const k = snap.tasks.filter(x => /:more\d+$/.test(x.key)).length + 1;
  const add = Object.assign({}, t, { key: today + ':more' + k, bonus: true, why: 'Extra, because you finished. Stop whenever you like: rest counts too.' });
  snap.tasks.push(add); St.save(); return add;
}
function S_plain(s){ return window.SAT.plain(s).replace(/\.$/, ''); }
function weekView(p){
  const out = []; const today = St.parseYmd(St.ymd());
  for (let d = 0; d < 7; d++){ const date = St.addDays(today, d); const ds = St.ymd(date); out.push({ ds, day: DAYNAMES[date.getDay()], tasks: tasksFor(p, ds), phase: phaseOf(p, ds), off: isDayOff(ds) }); }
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
/* how today's minutes split between the sections: {R, M, both} */
function split(tasks){ const o = { R: 0, M: 0, both: 0 }; for (const t of tasks) if (!t.bonus && !isSkipped(t.key)) o[t.sec === 'R' || t.sec === 'M' ? t.sec : 'both'] += t.mins || 0; return o; }
window.Plan = { READS, split, levelOn, PACES, srcText, LEVELS, LEVEL_SCORE, DAYNAMES, MIN_OPTS, OTHER_TYPES, BASIC_SECS, budgetFor, moreFor, make, edit, info, phaseOf, isSkipped, isDayOff, arrange, movedFrom, moveTask, testOn, moveTest, testSlot, missedTest, tookTest, minsOn, keyType, tasksFor, weekView, outline, PHASE_NAMES, PHASE_GOALS };
})();
