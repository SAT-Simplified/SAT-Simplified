/* plan.js — turns a test date, a level and a daily time budget into a day-by-day plan.
   The plan is computed on the fly from a few settings, so it adapts to your data (weakest skills, misses). */
(function(){
'use strict';
const St = window.Store;
const LEVELS = [
  ['new', 'Never taken it, or under 1000', 'Foundations first: learn every question type and the basic math, using easier official questions.'],
  ['base', '1000–1190', 'Fill gaps in the basics, learn the grammar rules, then start hard practice.'],
  ['mid', '1200–1390', 'Review-driven practice on your weakest skills, grammar rules, the math checking routine.'],
  ['high', '1400–1490', 'Hard-module practice, timing, and fixing the few traps that keep costing you.'],
  ['top', '1500+', 'Hard and timed only. Hunt your last few misses and polish test day.']
];
const LEVEL_SCORE = { new: 900, base: 1100, mid: 1300, high: 1450, top: 1520 };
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
    pace: opts.pace || 'build', bbDone: (opts.bbDone || []).map(Number), extras: opts.extras !== false, dressSave: opts.dressSave !== false };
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
  const EXTRA = ['mockA', 'mockB', 'princeton'].filter(x => !usedPast.includes(x));
  const fullTests = pastFull.map(f => Object.assign({ past: true }, f)).concat(slots.map((f, i) => {
    if (i < pool.length) return { ymd: f.ymd, n: np + i + 1, src: 'bluebook', bb: pool[i] };
    const e = i - pool.length;
    return { ymd: f.ymd, n: np + i + 1, src: e < EXTRA.length ? EXTRA[e] : 'qbdiy' };
  }));
  const usedExtras = fullTests.filter(f => f.src !== 'bluebook').map(f => f.src);
  const dressSrc = dressTest ? 'bluebook' : !dressYmd ? null : extras && !usedExtras.includes('mockA') ? 'mockA' : extras && !usedExtras.includes('mockB') ? 'mockB' : 'modules';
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
  if (src === 'mockA') return { text: 'Full practice test A on this site (adaptive, harder than the real test)', launch: 'mock:A', mins: 140 };
  if (src === 'mockB') return { text: 'Full practice test B on this site (adaptive, harder than the real test)', launch: 'mock:B', mins: 140 };
  if (src === 'princeton') return { text: 'Princeton Review free full-length test', ext: window.Content.LINKS.princeton, mins: 140 };
  return { text: 'Build a full test from the Question Bank: 2 RW modules of 27 + 2 math modules of 22, Hard, timed', ext: window.Content.LINKS.qb, mins: 140 };
}
const RW_TYPES = ['Words in Context', 'Text Structure and Purpose', 'Central Ideas and Details', 'Command of Evidence', 'Command of Evidence (Quantitative)', 'Inferences', 'Boundaries', 'Form, Structure, and Sense', 'Transitions', 'Rhetorical Synthesis', 'Cross-Text Connections'];
const PB_ID = { 'Words in Context':'wic', 'Text Structure and Purpose':'tsp', 'Cross-Text Connections':'ctc', 'Central Ideas and Details':'cid', 'Command of Evidence':'coe-t', 'Command of Evidence (Quantitative)':'coe-q', 'Inferences':'inf', 'Boundaries':'bnd', 'Form, Structure, and Sense':'fss', 'Transitions':'trn', 'Rhetorical Synthesis':'rs' };
const short = k => St.SHORT[k] || k;
/* one line on why each kind of task is on the list (shown under the task) */
const WHY = {
  test: 'Your brain needs rest more than one more question. Trust the work.',
  dress: 'A full rehearsal at test-day time shows how your focus and pacing hold up for the whole test.',
  dressrev: 'Reviewing while you still remember your thinking is where the points come from.',
  score: 'Logged scores show your trend and tell you when you\'re ready.',
  pack: 'Doing this the night before removes every avoidable test-morning problem.',
  rules: 'Your own rules are the fastest reminder of the traps you personally fall for.',
  cb: 'New questions that test the same thing you missed. Two right in a row and that miss is fixed.',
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
/* What to do on one date. Returns [] on rest days. */
function tasksFor(p, dateStr){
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
      : ds === 'mockA' || ds === 'mockB' ? { text: `Dress rehearsal: full practice test ${ds.slice(-1)} on this site, at the same time of day as the real test`, launch: 'mock:' + ds.slice(-1), mins: 140 }
      : { text: 'Dress rehearsal: a timed Reading and Writing module and a timed math module, back to back, at test-day time', launch: 'module:RW', mins: 90 });
    add('dressrev', ds === 'bluebook' ? { text: 'Review it the same day in My Practice (Score Details), and write a reason for every miss', ext: window.Content.LINKS.mypractice, mins: 30 } : { text: 'Review it the same day: write a reason and a cause tag for every miss', launch: 'mistakes', mins: 30 });
    add('score', { text: 'Log the score', launch: 'scores', mins: 2 });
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
    if (full.src === 'bluebook') add('review', { text: 'Review it in My Practice (same sign-in as Bluebook): open Score Details, go through every miss, then add each one to your mistake log here with your reason', ext: window.Content.LINKS.mypractice, mins: 40 });
    else add('review', { text: 'Review the same day or tomorrow: every miss gets your reason and a cause tag', launch: 'mistakes', mins: 40 });
    add('score', { text: 'Log the score (section scores and how many you missed per module)', launch: 'scores', mins: 2 });
    return T;
  }
  if (!p.days.includes(date.getDay())) return T;
  // study day: rotate through day types
  const studyIndex = (() => { let n = 0; for (let d = St.parseYmd(p.start); d < date; d = St.addDays(d, 1)) if (p.days.includes(d.getDay()) && !I.fullTests.some(f => f.ymd === St.ymd(d))) n++; return n; })();
  const big = p.minutes >= 75, small = p.minutes < 40;
  const typeIdx = Math.floor(studyIndex / 5) % RW_TYPES.length;
  const rwType = RW_TYPES[(studyIndex + typeIdx) % RW_TYPES.length];
  const rules = St.DATA.content ? St.DATA.content.rules : [];
  const rule = rules.length ? rules[Math.floor(studyIndex / 5) % rules.length] : null;
  const slot = studyIndex % 5;
  const qbLevel = ph === 'foundation' ? 'Easy and Medium' : ph === 'build' && (p.level === 'base' || p.level === 'mid') ? 'Medium and Hard' : 'Hard';
  if (ph === 'foundation'){
    if (slot === 0){ add('learn', { text: `Learn: ${short(rwType)} (the playbook card)`, launch: `learn:rw#pb-${PB_ID[rwType]}`, mins: 10 }); add('qb', { text: `Question Bank: 8 ${short(rwType)} questions, ${qbLevel}`, ext: window.Content.LINKS.qb, mins: 20 }); }
    if (slot === 1){ add('khan', { text: 'Khan Academy: one math lesson and its practice (algebra first)', ext: window.Content.LINKS.khan, mins: 25 }); if (!small) add('qbm', { text: `Question Bank: 8 math questions, ${qbLevel}`, ext: window.Content.LINKS.qb, mins: 20 }); }
    if (slot === 2){ if (rule) add('gl', { text: `Grammar Lab: ${S_plain(rule.title)} + its drill`, launch: `grammar:${rule.id}`, mins: 10 }); add('qbg', { text: `Question Bank: 10 punctuation and grammar questions, ${qbLevel}`, ext: window.Content.LINKS.qb, mins: 15 }); }
    if (slot === 3){ add('vocab', { text: 'Words: Word Match, 15 words', launch: 'words:match', mins: 10 }); add('khan2', { text: 'Khan Academy: one Reading and Writing lesson', ext: window.Content.LINKS.khan, mins: 20 }); }
    if (slot === 4){ add('log', { text: 'Mistake log: write your reason and a cause tag for every open miss', launch: 'mistakes', mins: 15 }); add('learn2', { text: 'Read one Learn page you haven\'t read yet', launch: 'learn', mins: 15 }); }
  } else if (ph === 'build'){
    if (slot === 0){ add('weakrw', { text: 'Practice: 12 questions on your weakest Reading and Writing skills (check mode)', launch: 'gym:RW:weak:12:check', mins: 20 }); if (!small) add('qb', { text: `Question Bank: 8 ${short(rwType)} questions, ${qbLevel}, timed`, ext: window.Content.LINKS.qb, mins: 15 }); }
    if (slot === 1){ add('weakm', { text: 'Practice: 12 math questions on your weakest areas (check mode)', launch: 'gym:Math:weak:12:check', mins: 25 }); if (!small) add('chk', { text: 'Reread the math checking routine before you start', launch: 'learn:math', mins: 3 }); }
    if (slot === 2){ if (rule) add('gl', { text: `Grammar Lab: ${S_plain(rule.title)} + its drill`, launch: `grammar:${rule.id}`, mins: 8 }); add('sec', { text: 'Practice: 12 punctuation and grammar questions (check mode)', launch: 'gym:RW:Standard English Conventions:12:check', mins: 12 }); if (!small) add('trn', { text: 'Practice: 8 transitions and notes questions', launch: 'gym:RW:Expression of Ideas:8:check', mins: 10 }); }
    if (slot === 3){ add('wic', { text: 'Practice: 10 words in context questions (check mode)', launch: 'gym:RW:Words in Context:10:check', mins: 12 }); add('vocab', { text: 'Words: Word Match, 15 words', launch: 'words:match', mins: 10 }); }
    if (slot === 4){ add('cb', { text: 'Comebacks: twins of your open misses', launch: 'comebacks:all:10', mins: 15 }); add('log', { text: 'Mistake log: reasons and cause tags; turn any repeated trap into a rule', launch: 'mistakes', mins: 10 }); }
  } else { // sharpen
    if (slot === 0){ add('modrw', { text: 'Timed Reading and Writing module (27 questions, 32 minutes), then review', launch: 'module:RW', mins: 45 }); }
    if (slot === 1){ add('modm', { text: 'Timed math module (22 questions, 35 minutes), then review', launch: 'module:Math', mins: 50 }); }
    if (slot === 2){ add('cb', { text: 'Comebacks: twins of your open misses', launch: 'comebacks:all:12', mins: 20 }); add('qb', { text: `Question Bank: 10 Hard ${short(rwType)} questions, timed`, ext: window.Content.LINKS.qb, mins: 15 }); }
    if (slot === 3){ add('weak', { text: 'Practice: 15 on your weakest skills, timed', launch: 'gym:RW:weak:15:timed', mins: 22 }); add('m', { text: 'Practice: 8 hard math, timed', launch: 'gym:Math:all:8:timed', mins: 15 }); }
    if (slot === 4){ add('light', { text: 'Light day: reread your rules and the timing checkpoints', launch: 'learn:timing', mins: 10 }); add('vocab', { text: 'Words: Word Match, 15 words', launch: 'words:match', mins: 10 }); }
  }
  if (big) add('bonus', { text: 'Bonus: 8 more on your weakest skill', launch: 'gym:RW:weak:8:check', mins: 15, bonus: true });
  if (small && T.length > 1) T.length = 1;
  return T;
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
window.Plan = { PACES, srcText, LEVELS, LEVEL_SCORE, DAYNAMES, make, edit, info, phaseOf, tasksFor, weekView, outline, PHASE_NAMES, PHASE_GOALS };
})();
