/* tests.js — the 15-minute starting check, and the full practice tests with their score reports.
   Everything is worked out in the browser from the student's own answers; nothing is sent anywhere. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, Ss = window.Session, A = window.App, Ad = window.Adapt, P = window.Plan, C = window.Content;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = S.esc, R = A.ROUTES, H = A.afterHooks, plural = A.plural, pct = A.pct, mmss = Ss.mmss;
const SHORT = k => St.SHORT[k] || k;
const r10 = x => Math.round(x / 10) * 10;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ================= the measuring model (for the starting check) =================
   Each question tier has a rough difficulty on the 200–800 section scale. The chance of a right answer rises with skill,
   and never falls below the guessing rate. Answers move a bell curve over possible scores; the middle is the estimate and
   the width is how unsure it is. Fourteen questions leave a wide range, and the page says so. */
const { TIER_B, pRight, GRID } = Ad;
function posterior(answers, mean = 520, sd = 170){
  // answers: [{b, mc, ok, dk}]
  const w = GRID.map(t => { let l = -((t - mean) ** 2) / (2 * sd * sd); for (const a of answers){ const p = pRight(t, a.b, a.mc && !a.dk); l += Math.log(a.ok ? p : 1 - p); } return l; });
  const m = Math.max(...w), e = w.map(x => Math.exp(x - m)), sum = e.reduce((a, b) => a + b, 0);
  const mu = e.reduce((s, x, i) => s + x * GRID[i], 0) / sum, v = e.reduce((s, x, i) => s + x * (GRID[i] - mu) ** 2, 0) / sum;
  return { mu, sd: Math.sqrt(v) };
}
const ansOf = (qid, ok, dk) => { const q = St.q(qid); return { b: TIER_B[q.t || 3], mc: !!q.c, ok: !!ok, dk: !!dk, k: St.statKey(q), s: q.s }; };

/* the 14 slots: every big question type once, in test order; difficulty adapts to the answers so far */
const SLOTS = [['RW', 'Words in Context'], ['RW', 'Text Structure and Purpose'], ['RW', 'Command of Evidence'], ['RW', 'Inferences'], ['RW', 'Boundaries'], ['RW', 'Form, Structure, and Sense'], ['RW', 'Transitions'], ['RW', 'Rhetorical Synthesis'],
  ['Math', 'Algebra'], ['Math', 'Advanced Math'], ['Math', 'Problem-Solving and Data Analysis'], ['Math', 'Algebra'], ['Math', 'Geometry and Trigonometry'], ['Math', 'Advanced Math']];
function nextCheck(items){
  // answers can still change and questions can be skipped, so only the ones with an answer right now count
  const i = items.length; if (i >= SLOTS.length) return null;
  const [sec, k] = SLOTS[i], done = items.filter(it => it.dk || it.ok != null).map(it => ansOf(it.qid, it.ok, it.dk));
  const same = done.filter(a => a.s === sec), other = done.filter(a => a.s !== sec);
  // math starts from where Reading and Writing ended up (people's sections are usually close)
  const est = posterior(same, same.length || !other.length ? (other.length ? .6 * posterior(other).mu + 210 : 530) : .6 * posterior(other).mu + 210).mu;
  const tier = [1, 2, 3, 4].sort((a, b) => Math.abs(TIER_B[a] - est) - Math.abs(TIER_B[b] - est))[0];
  const used = new Set(items.map(it => it.qid));
  if (sec === 'Math'){
    const fams = new Set(items.filter(it => String(it.qid).includes(':')).map(it => it.qid.split(':')[0]));
    for (let t = 0; t < 12; t++){ const g = S.GEN.batch(1, { domain: k, minTier: tier, maxTier: tier, avoid: Object.keys(St.state.seen) })[0]; if (!g) break; if (fams.has(g.id.split(':')[0]) && t < 11) continue; const q = St.fromGen(g); St.byId[q.id] = q; return q.id; }
  }
  const pool = (sec === 'RW' ? St.DATA.bank.rw : St.DATA.bank.math).filter(q => St.statKey(q) === k && !used.has(q.id));
  const by = pool.map(q => [Math.abs((q.t || 3) - tier) + (St.state.seen[q.id] ? 10 : 0) + Math.random() * .5, q.id]).sort((a, b) => a[0] - b[0]);
  return by.length ? by[0][1] : null;
}
const checkCfg = () => ({ next: nextCheck, total: SLOTS.length, section: 'Both', resume: { type: 'check' }, onDone: checkDone });
Ss.resumers.check = () => checkCfg();
/* forget the unfinished sets that belong to the check, or to one test */
function dropSets(f){ St.live.all().forEach(o => { if (o.resume && f(o.resume)) St.live.drop(o.id); }); window.Saved.forget(); }
const CHECK_MIN = 15, checkMin = () => St.withTime('Both', CHECK_MIN);
function startCheck(){ dropSets(o => o.type === 'check'); Ss.start(Object.assign(checkCfg(), { title: '15-minute check', kind: 'diag', mode: 'timed', limitSec: CHECK_MIN * 60, items: [{ qid: nextCheck([]) }] })); }
const a0 = (ans, k) => ans.some(a => a.k === k);
const { levelOf, REAL_B } = Ad;
function checkDone(att, info){
  const ans = info.items.map(it => ansOf(it.qid, it.ok, it.dk)), out = { v: 1, at: new Date().toISOString(), a: att.id, skills: {} };
  const res = {};
  for (const sec of ['RW', 'Math']) res[sec] = posterior(ans.filter(a => a.s === sec));
  // time ran out before one of the sections: start it from the other one (people's sections are usually close), with a wide range
  const got = s => ans.some(a => a.s === s);
  if (!got('Math') && got('RW')) res.Math = posterior([], .6 * res.RW.mu + 210, 110); else if (!got('RW') && got('Math')) res.RW = posterior([], .6 * res.Math.mu + 210, 110);
  out.n = ans.length;
  for (const k of St.RW_ORDER.concat(St.MATH_DOMAINS)){
    const sec = St.MATH_DOMAINS.includes(k) ? 'Math' : 'RW', kk = k === 'Command of Evidence (Quantitative)' || k === 'Central Ideas and Details' ? 'Command of Evidence' : k === 'Cross-Text Connections' ? 'Text Structure and Purpose' : k;
    const mine = ans.filter(a => a.k === kk), t = posterior(mine, res[sec].mu, 120).mu;
    out.skills[k] = Math.round(pRight(t, REAL_B, true) * 1000) / 1000;
    if (a0(ans, k)) out.seen = Object.assign(out.seen || {}, { [k]: ans.filter(a => a.k === k).every(a => a.ok) ? 1 : 0 });
  }
  out.rw = clamp(r10(res.RW.mu), 200, 800); out.math = clamp(r10(res.Math.mu), 200, 800); out.total = out.rw + out.math;
  const sd = Math.sqrt(res.RW.sd ** 2 + res.Math.sd ** 2) * 1.2;
  out.lo = clamp(r10(out.total - sd), 400, 1600); out.hi = clamp(r10(out.total + sd), 400, 1600);
  out.rwR = [clamp(r10(out.rw - res.RW.sd * 1.2), 200, 800), clamp(r10(out.rw + res.RW.sd * 1.2), 200, 800)]; out.mR = [clamp(r10(out.math - res.Math.sd * 1.2), 200, 800), clamp(r10(out.math + res.Math.sd * 1.2), 200, 800)];
  out.level = levelOf(out.total);
  St.state.diag = out; St.save(); Ad.invalidate();
  if (location.hash === '#/check') A.route(); else location.hash = '#/check';
}
/* the three skills worth the most points: share of the test × how often they'd miss it */
function costliest(d, n = 3){
  // what the check actually saw counts most: a skill they got right drops down the list, a skill they missed moves up; both sections get a say
  const seen = d.seen || {}, all = Object.entries(d.skills).map(([k, p]) => { const sec = St.MATH_DOMAINS.includes(k) ? 'Math' : 'RW', miss = (1 - p) * Ad.SHARE[k] * Ad.PER_TEST[sec]; return { k, sec, miss, pts: Math.max(5, Math.round(miss * Ad.PTS[sec] * .6 / 5) * 5) }; });
  const rank = x => x.pts * (seen[x.k] === 1 ? .35 : seen[x.k] === 0 ? 1.5 : .5) * (x.sec === 'Math' ? .6 : 1);   // math areas are broad (a third of the section each), so they'd always win on size alone
  const out = [], cap = Math.ceil(n * 2 / 3);
  for (const x of all.sort((a, b) => rank(b) - rank(a))) if (out.length < n && out.filter(y => y.sec === x.sec).length < cap) out.push(x);
  return out;
}
const rangeBar = (lo, hi, v, a, b) => `<div class="rbar" role="img" aria-label="Estimated ${v}, likely between ${lo} and ${hi}"><i style="left:${100 * (lo - a) / (b - a)}%;width:${100 * (hi - lo) / (b - a)}%"></i><b style="left:${100 * (v - a) / (b - a)}%"></b><span>${a}</span><span>${b}</span></div>`;
function skillCard(x, i){
  const les = window.Lessons ? window.Lessons.forSkill(x.k) : null;
  return `<li><span class="cs-n">${i + 1}</span><div><b>${esc(SHORT(x.k))}</b><p>Worth roughly <b>+${x.pts} points</b> if you fix most of these.</p><div class="row">${les ? `<a class="btn sm pri" href="#/lesson/${les.id}">${les.m}-minute lesson</a>` : ''}<button class="btn sm" data-launch="gym:${x.sec}:${esc(x.k)}:8:check">Practice 8</button></div></div></li>`;
}
R.check = () => {
  A.setTitle('15-minute check');
  const st = St.state, d = st.diag, p = st.plan;
  const lv0 = window.Saved.list().find(x => x.kind === 'check');
  const going = lv0 ? `<section class="card"><h2>You're partway through</h2><p>${lv0.done} of ${lv0.total} answered. Your answers are saved.</p><div class="row"><button class="btn pri big" data-act="svgo" data-id="${esc(lv0.id)}">Continue the check</button><button class="btn ghost big" data-act="svover" data-id="${esc(lv0.id)}">Start over</button></div></section>` : '';
  if (!d) return `<section class="page narrow"><h1>The 15-minute check</h1>${going}<p class="lede">14 questions, one of each main type, with one ${checkMin()}-minute clock for all of them. They get harder or easier as you go, so everyone meets questions at their level.</p>
    <ul class="plain-list"><li><b>You'll get:</b> a rough score range, the three skills costing you the most points, and a study plan built from them.</li><li><b>Don't know one?</b> Press <b>I don't know</b> instead of guessing. It makes your result more accurate.</li><li><b>Move around like on the real test:</b> skip, go back, change an answer, mark a question for review, or tap the question number at the bottom to jump anywhere. A page at the end shows what's still blank.</li><li>Have scratch paper ready. Desmos, the test's calculator, is built in for the math.</li></ul>
    ${lv0 ? '' : '<div class="row"><button class="btn pri big" data-act="checkgo">Start</button><a class="btn ghost big" href="#/start">Skip it: I know my score</a></div>'}
    <p class="muted small">It's a quick estimate, not a real score. A full Bluebook practice test is far more accurate, and your plan includes them.</p></section>`;
  const top = costliest(d), ups = C.upcomingDates(), lv = (P.LEVELS.find(l => l[0] === d.level) || [])[1];
  const att = st.attempts.find(a => a.id === d.a), old = St.daysBetween(new Date(d.at), new Date());
  return `<section class="page narrow"><h1>Your starting point</h1>${going}
  <div class="scorecard"><div class="sc-main"><span>Estimated score</span><b>${d.total}</b><small>likely between ${d.lo} and ${d.hi}</small>${rangeBar(d.lo, d.hi, d.total, 400, 1600)}</div>
    <div class="sc-sec"><div><span>Reading and Writing</span><b>${d.rw}</b><small>${d.rwR[0]}–${d.rwR[1]}</small></div><div><span>Math</span><b>${d.math}</b><small>${d.mR[0]}–${d.mR[1]}</small></div></div></div>
  <p class="muted small">${d.n && d.n < 14 ? `You got to ${d.n} of the 14 questions, so this range is extra rough` : '14 questions can only give a rough range'}${old > 0 ? ` (taken ${old === 1 ? 'yesterday' : old + ' days ago'})` : ''}. Your practice and your first Bluebook test sharpen it.</p>
  <h2>Where your points are</h2><ol class="costly">${top.map(skillCard).join('')}</ol>
  ${p ? `<div class="callout"><b>Your plan is already using this.</b> Today's list and the days after it now lean toward these skills.${p.level !== d.level ? ` Your plan is set to <b>${esc((P.LEVELS.find(l => l[0] === p.level) || [])[1] || p.level)}</b>, but this check points to <b>${esc(lv)}</b>. <button class="btn sm" data-act="checklevel">Change my plan's level</button>` : ''}</div><p><a class="btn pri big" href="#/today">Go to Today</a></p>`
    : `<h2>Now make your plan</h2><form id="planForm" class="form quickplan" onsubmit="return false"><input type="hidden" name="level" value="${d.level}">${P.DAYNAMES.map((_, i) => i === 5 ? '' : `<input type="hidden" name="days" value="${i}">`).join('')}<input type="hidden" name="testDay" value="6"><input type="hidden" name="pace" value="build"><input type="hidden" name="dressSave" value="on"><input type="hidden" name="extras" value="on">
      <label>Your test date<select name="testDate" id="pfDate">${ups.map((x, i) => `<option value="${x}" ${i === 0 ? 'selected' : ''}>${St.fmtDate(x, { weekday:'short', month:'long', day:'numeric', year:'numeric' })}</option>`).join('')}<option value="custom">Another date…</option></select><input type="date" name="customDate" id="pfCustom" aria-label="Your test date" value="${ups[0] || ''}" hidden></label>
      <label>Time each study day<select name="minutes">${P.MIN_OPTS.map(m => `<option value="${m}" ${m === 60 ? 'selected' : ''}>${A.fmtMin(m)}</option>`).join('')}</select></label>
      <label>Target score (optional)<input type="number" name="target" min="400" max="1600" step="10" placeholder="e.g. ${Math.min(1600, Math.ceil((d.total + 120) / 50) * 50)}"></label>
      <button class="btn pri big" data-act="saveplan" data-mode="new">Make my plan</button></form><p class="muted small">Friday is your day off and full tests go on Saturdays unless you change it: <a href="#/start">more options</a>.</p>`}
  <p class="muted">${att ? `<a href="#/results?id=${att.id}">Review ${d.n && d.n < 14 ? 'your' : 'the 14'} questions</a>` : ''}${lv0 ? '' : `${att ? ' · ' : ''}<button class="lnk" data-act="checkagain">Take the check again</button> (new questions)`}</p></section>`;
};
H.check = () => { const d = $('#pfDate'); if (d) d.onchange = () => { $('#pfCustom').hidden = d.value !== 'custom'; }; };

/* ================= FULL PRACTICE TESTS ================= */
const FLOW = ['rw1', 'rw2', 'break', 'm1', 'm2', 'done'];
const NAME = { rw1: 'Section 1, Module 1: Reading and Writing', rw2: 'Section 1, Module 2: Reading and Writing', m1: 'Section 2, Module 1: Math', m2: 'Section 2, Module 2: Math' };
const LIMIT0 = { rw1: 32, rw2: 32, m1: 35, m2: 35 };
const secOf = k => k[0] === 'r' ? 'RW' : 'Math';
const LIMIT = new Proxy(LIMIT0, { get: (o, k) => St.modMin(secOf(k)) });      // minutes on screen, with approved extended time if it's set
const RW_EST = [800, 790, 780, 770, 760, 750, 740, 730, 720, 710, 700, 690, 680, 670, 660, 650, 640, 630, 620, 610, 600];
const M_EST = [800, 790, 780, 770, 750, 740, 730, 720, 710, 700, 690, 680, 670, 660, 650, 640, 630, 620, 610, 600, 590];
const est1 = (wrong, T) => wrong < T.length ? T[wrong] : Math.max(200, T[T.length - 1] - (wrong - T.length + 1) * 10);
/* the easier route: estimated from how hard each question was, and it tops out around 650, like the real test's easier second module */
function estLower(m, ks, cap){
  const ans = []; for (const k of ks){ const a = St.state.attempts.find(x => x.id === m.res[k].attempt); if (a) a.items.forEach(it => ans.push(ansOf(it.q, it.ok, it.c == null))); }
  return Math.min(cap, r10(posterior(ans, 480, 140).mu));
}
const liveFor = id => Ss.saves().find(o => o.resume && o.resume.type === 'mock' && o.resume.id === id) || null;
const mockIds = () => Object.keys(St.DATA.bank.mocks);

R.mock = parts => {
  const id = mockIds().includes(parts[0]) ? parts[0] : 'A', m = St.state.mocks[id];
  A.setTitle('Practice test ' + id);
  if (m && m.stage === 'done') return report(id, m);
  const mods = St.DATA.bank.mocks[id], stage = m ? m.stage : null, lv = liveFor(id);
  const row = k => `<tr><td>${NAME[k]}</td><td>${mods[k].length} questions · ${LIMIT[k]} min</td><td>${m && m.res && m.res[k] ? '✓ done' : lv && lv.resume.stage === k ? '<b>in progress</b>' : stage === k ? '<b>next</b>' : ''}</td></tr>`;
  const brkRow = n => n ? `<tr><td colspan="3" class="muted">${n}-minute break</td></tr>` : '';
  const label = lv ? 'Continue where you left off' : !m ? 'Start the test' : stage === 'break' || m.mb ? 'Go to the break' : `Start ${NAME[stage]}`;
  return `<section class="page narrow"><a class="crumb" href="#/practice">← Practice</a><h1>Full practice test ${id}</h1>
  <p class="lede">Built like the real SAT: two Reading and Writing modules, a break, two Math modules, all timed. The second module of each section adapts to how you did on the first, like test day. You see your results at the end, not between modules.</p>
  <div class="table-wrap"><table class="t"><tbody>${row('rw1')}${brkRow(St.breaks().rw)}${row('rw2')}${brkRow(St.breaks().mid)}${row('m1')}${brkRow(St.breaks().math)}${row('m2')}</tbody></table></div>
  ${window.Access.line()}
  ${lv ? `<p><b>${Ss.answeredOf(lv)} of ${lv.items.length}</b> answered in this module · <b>${mmss(Math.max(0, lv.limit - lv.used))}</b> left on the clock.</p>` : ''}
  <div class="row"><button class="btn pri big" data-mock="${id}:${m || lv ? 'next' : 'start'}">${label}</button>${lv ? `<button class="btn ghost big" data-act="svover" data-id="${esc(lv.id)}">Start this module over</button>` : ''}</div>
  ${m && Object.keys(m.res || {}).length ? `<p class="muted small"><button class="lnk" data-mock="${id}:reset">Start the whole test over</button></p>` : ''}
  <h2>What you get at the end</h2><ul class="plain-list"><li>An estimated score with a range, for the total and each section</li><li>Which skills cost you points, and what each is worth</li><li>Your timing: where you ran slow and where you rushed</li><li>Every question with a full explanation, and each miss turned into future practice</li></ul>
  <p class="muted small">Plan ${St.testLen()} in one sitting. You can pause at any time or stop and come back later: every answer and the clock are saved as you go. Official Bluebook tests predict your real score better, so use those first and these for extra practice.</p></section>`;
};
function mockCfg(id, stage){
  return { extra: { mock: id, module: stage }, resume: { type: 'mock', id, stage }, onDone: (att, info) => moduleDone(id, stage, att, info) };
}
Ss.resumers.mock = o => { const m = St.state.mocks[o.resume.id]; return m && m.stage === o.resume.stage ? mockCfg(o.resume.id, o.resume.stage) : null; };
/* Module 2 adapts like the real test: do well in module 1 and you get the hard one; otherwise an easier one, built from questions
   this student hasn't seen (and remembered, so stopping and coming back shows the same questions) */
function moduleItems(id, m, stage){
  const sec = stage[0] === 'r' ? 'rw' : 'math';
  if (stage.slice(-1) === '2' && m.route[sec] === 'lower'){
    m.sets = m.sets || {};
    if (!m.sets[stage]){ m.sets[stage] = (sec === 'rw' ? Ss.rwModule([1, 3]) : Ss.mathModule([1, 3])).map(x => x.qid); St.save(); }
    return m.sets[stage].filter(q => St.q(q)).map(q => ({ qid: q }));
  }
  return St.DATA.bank.mocks[id][stage].map(q => ({ qid: q.id }));
}
function startModule(id){
  const m = St.state.mocks[id], stage = m.stage, isRW = stage[0] === 'r';
  dropSets(o => o.type === 'mock' && o.id === id);
  Ss.start(Object.assign({ title: NAME[stage], section: isRW ? 'RW' : 'Math', kind: 'mock', mode: 'timed', limitSec: LIMIT0[stage] * 60, items: moduleItems(id, m, stage) }, mockCfg(id, stage)));
}
/* the same module from question 1 with a full clock; modules already finished stay */
function restartModule(id){ const m = St.state.mocks[id]; if (!m || m.stage === 'done') return A.route(); A.setTask(m.task ? Object.assign({ at: Date.now() }, m.task) : A.peekTask()); startModule(id); }
/* forget one test completely (its past sessions and misses stay in the history) */
function dropTest(id){ dropSets(o => o.type === 'mock' && o.id === id); delete St.state.mocks[id]; St.save(); }
function mockAct(spec){
  const [id, act] = spec.split(':'), st = St.state;
  if (act === 'reset'){ const over = st.mocks[id] && st.mocks[id].stage === 'done';
    A.modal(over ? 'Take this test again?' : 'Start the whole test over?', `<p>${over ? 'This report is removed and you start over. The questions are the same, so the new score will run high.' : 'The modules you finished in this test are cleared, and you start again from Module 1 with the same questions.'} Your mistake log and past sessions stay.</p><div class="row"><button class="btn pri" data-m="yes">${over ? 'Clear and retake' : 'Start over'}</button><button class="btn ghost" data-m="no">Cancel</button></div>`, v => { if (v === 'yes'){ dropTest(id); A.route(); } }); return; }
  if (act === 'start' && !st.mocks[id]){ st.mocks[id] = { stage: 'rw1', res: {}, route: {}, startedAt: new Date().toISOString() }; St.save(); }
  const m = st.mocks[id]; if (!m || m.stage === 'done') return A.route();
  { const t = A.peekTask(); if (t && (!t.l || t.l === 'mock:' + id)){ m.task = { key: t.key, t: t.t, m: t.m, orig: t.orig, l: t.l }; St.save(); } }      // so finishing it another day still ticks the task it came from
  const lv = liveFor(id); if (lv && Ss.resume(lv.id)) return;
  if (m.stage === 'break' || m.mb) return breakScreen(id);
  startModule(id);
}
function moduleDone(id, stage, att, info){
  const st = St.state, m = st.mocks[id]; if (!m) return A.route();
  m.res[stage] = { correct: att.correct, total: att.n, sec: att.sec, attempt: att.id, up: info.timeUp ? 1 : 0, lim: info.limit ? Math.round(info.limit / 60) : undefined };
  if (stage === 'rw1') m.route.rw = att.correct >= 16 ? 'harder' : 'lower';
  if (stage === 'm1') m.route.math = att.correct >= 14 ? 'harder' : 'lower';
  m.stage = FLOW[FLOW.indexOf(stage) + 1];
  const B = St.breaks(), rest = stage === 'rw1' ? B.rw : stage === 'm1' ? B.math : 0;
  if (m.stage === 'break'){ m.breakAt = Date.now(); m.breakMin = B.mid; }
  if (rest) m.mb = { at: Date.now(), min: rest };                      // approved extra break between the two modules of a section
  if (m.stage === 'done') score(id, m);
  St.save();
  if (m.stage === 'done'){ const t = A.takePending(new RegExp('^mock:' + id)) || m.task || ownTask(id); if (t) A.tickTask(t); over('You\'re all done', 'All your work has been saved. Your score report is ready.', 'See my score report', () => { shut(); if (location.hash === '#/mock/' + id) A.route(); else location.hash = '#/mock/' + id; }); return; }
  if (m.stage === 'break' || m.mb) return breakScreen(id);
  over('This module is over', `All your work has been saved.${info.timeUp ? ' Time ran out.' : ''} Next: ${NAME[m.stage]}.`, 'Start the next module', () => { shut(); startModule(id); }, id);
}
/* taken from the Practice page on the day the plan had it: that task is done too */
function ownTask(id){ const p = St.state.plan, t = p && P.tasksFor(p, St.ymd()).find(x => x.launch === 'mock:' + id && /^(full|dress)$/.test(P.keyType(x.key)) && !St.state.done[x.key]); return t ? { key: t.key, t: t.text, m: t.mins } : null; }
function score(id, m){
  const w = k => m.res[k].total - m.res[k].correct, rwW = w('rw1') + w('rw2'), mW = w('m1') + w('m2');
  const rw = m.route.rw === 'lower' ? estLower(m, ['rw1', 'rw2'], 650) : est1(rwW, RW_EST), math = m.route.math === 'lower' ? estLower(m, ['m1', 'm2'], 650) : est1(mW, M_EST), sp = v => v >= 740 ? 30 : 40;
  const rng = v => [clamp(v - sp(v), 200, 800), clamp(v + sp(v), 200, 800)];
  m.est = { rw, math, total: rw + math, rwR: rng(rw), mR: rng(math) };
  m.est.lo = clamp(m.est.total - 50, 400, 1600); m.est.hi = clamp(m.est.total + 50, 400, 1600);
  m.doneAt = new Date().toISOString();
  St.state.tests.unshift({ id: 't' + Date.now().toString(36), date: St.ymd(), kind: 'Site practice test', name: 'Practice test ' + id + ' (this site)', rw, math, rw1: w('rw1'), rw2: w('rw2'), m1: w('m1'), m2: w('m2'), est: true });
}
/* ---- the screens between modules ---- */
let brk = null;
function shut(){ clearInterval(brk); brk = null; const el = $('#session'); el.hidden = true; el.innerHTML = ''; el.onclick = null; document.body.classList.remove('in-session'); Ss.cover(false); }
function over(title, text, btn, fn, id){
  const el = $('#session'); el.hidden = false; document.body.classList.add('in-session'); Ss.cover(true); document.onkeydown = null;
  el.innerHTML = `<div class="ss-over"><div class="ov-card"><h1>${title}</h1><p id="ovText">${text}</p><button class="btn pri big" id="ovGo">${btn}</button>${id ? '<button class="lnk" id="ovStop">Stop here and continue later</button>' : ''}</div></div>`;
  el.onclick = e => { if (e.target.closest('#ovGo')) fn(); else if (e.target.closest('#ovStop')){ shut(); if (location.hash === '#/mock/' + id) A.route(); else location.hash = '#/mock/' + id; } };
  setTimeout(() => { const b = $('#ovGo'); if (b) b.focus(); }, 40);
}
function breakScreen(id){
  const m = St.state.mocks[id], mb = m.mb; if (!mb && !m.breakAt) m.breakAt = Date.now();
  const min = mb ? mb.min : m.breakMin || 10, at = mb ? mb.at : m.breakAt;
  const left = () => Math.max(0, min * 60 - Math.round((Date.now() - at) / 1000));
  over(`${min}-minute break`, '', mb ? 'Start Module 2' : 'Start the Math section', () => { if (mb) delete m.mb; else m.stage = 'm1'; St.save(); shut(); startModule(id); }, id);
  const paint = () => { const t = $('#ovText'); if (!t){ clearInterval(brk); return; } const s = left(); t.innerHTML = s ? `<span class="brk">${mmss(s)}</span><br>Stand up, drink some water, rest your eyes. No phone, like test day.<br><small>On test day you stay on this screen until the break ends. Here you can start whenever you\'re ready.</small>` : 'Break time is over. Start when you\'re ready.'; };
  paint(); brk = setInterval(paint, 500);
}

/* ---- the score report ---- */
const DIFF = { 1: 'Easier', 2: 'Medium', 3: 'Hard', 4: 'Hardest' };
function report(id, m){
  const e = m.est, st = St.state, mods = St.DATA.bank.mocks[id];
  const rows = [], byMod = {};
  for (const k of ['rw1', 'rw2', 'm1', 'm2']){ const a = st.attempts.find(x => x.id === (m.res[k] || {}).attempt); byMod[k] = a || null; if (a) a.items.forEach((it, i) => { const q = St.q(it.q); if (q) rows.push({ mod: k, n: i + 1, it, q, k: it.k, ok: it.ok, s: it.s }); }); }
  const lo = e.lo ?? e.total - 50, hi = e.hi ?? e.total + 50, rwR = e.rwR || [e.rw - 40, e.rw + 40], mR = e.mR || [e.math - 40, e.math + 40];
  const sk = {}; rows.forEach(r => { const o = sk[r.k] || (sk[r.k] = { k: r.k, sec: r.mod[0] === 'r' ? 'RW' : 'Math', n: 0, w: 0, s: 0, tg: 0 }); o.n++; if (!r.ok) o.w++; o.s += r.s; o.tg += St.timing(r.q)[0]; });
  const cost = Object.values(sk).filter(o => o.w).map(o => Object.assign(o, { pts: Math.max(5, Math.round(o.w * Ad.PTS[o.sec] * .6 / 5) * 5) })).sort((a, b) => b.pts - a.pts);
  const wrong = rows.filter(r => !r.ok), blank = rows.filter(r => r.it.c == null).length;
  const df = {}; rows.forEach(r => { const o = df[r.q.t || 3] || (df[r.q.t || 3] = { n: 0, r: 0 }); o.n++; if (r.ok) o.r++; });
  const easyMiss = wrong.filter(r => (r.q.t || 3) <= 2).length;
  const rushed = wrong.filter(r => r.it.c != null && r.s < St.timing(r.q)[0] * .4).length, slow = rows.filter(r => r.s > St.timing(r.q)[1]).sort((a, b) => b.s - a.s);
  const traps = {}; wrong.forEach(r => { const t = S.plain(r.q.tr || ''); if (t) traps[t] = (traps[t] || 0) + 1; }); const topTraps = Object.entries(traps).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const modW = k => m.res[k].total - m.res[k].correct;
  // three things to do next, from what this test actually shows
  const todo = [];
  if (cost[0]) cost.slice(0, 2).forEach(c => { const les = window.Lessons ? window.Lessons.forSkill(c.k) : null; todo.push([`Work on ${SHORT(c.k)}`, `${c.w} of ${c.n} missed, worth roughly +${c.pts}.`, les ? `<a class="btn sm pri" href="#/lesson/${les.id}">${les.m}-minute lesson</a>` : '', `<button class="btn sm" data-launch="gym:${c.sec}:${esc(c.k)}:10:check">Practice 10</button>`]); });
  if (blank >= 2) todo.push(['Never leave a blank', `${blank} questions had no answer. A guess costs nothing and is right about one time in four.`, '<a class="btn sm" href="#/learn/timing">Timing guide</a>', '']);
  else if (rushed >= 3) todo.push(['Slow down where it\'s quick', `${rushed} misses took you less than half the time they should. Reread the question before you pick.`, '<a class="btn sm" href="#/learn/timing">Timing guide</a>', '']);
  else if (easyMiss >= 3) todo.push(['Bank the easier ones', `${easyMiss} misses were easier or medium questions. Those are the fastest points to get back.`, `<button class="btn sm" data-act="mocktwins" data-id="${id}">Twins of my misses</button>`, '']);
  else if (slow.length >= 4) todo.push(['Use the bail rule', `${slow.length} questions ran well past their time. Guess, mark, move on, come back.`, '<a class="btn sm" href="#/learn/timing">Timing guide</a>', '']);
  if (wrong.length && todo.length < 3) todo.push(['Practice twins of your misses', 'New questions that test exactly what you missed here.', `<button class="btn sm" data-act="mocktwins" data-id="${id}">Start</button>`, '']);
  const skRow = o => `<div class="bar"><span>${esc(SHORT(o.k))}</span><i style="--w:${pct(o.n - o.w, o.n)}%" class="${o.w / o.n <= .2 ? 'g' : o.w / o.n <= .4 ? 'm' : 'b'}"></i><b>${o.n - o.w}/${o.n}</b></div>`;
  const order = St.RW_ORDER.concat(St.MATH_DOMAINS);
  const secBars = sec => order.filter(k => sk[k] && sk[k].sec === sec).map(k => skRow(sk[k])).join('');
  const strip = k => byMod[k] ? `<div class="qstrip">${byMod[k].items.map((it, i) => `<a href="#" data-act="mockq" data-mod="${k}" data-n="${i}" class="${it.ok ? 'ok' : it.c == null ? 'bl' : 'no'}" aria-label="Question ${i + 1}: ${it.ok ? 'right' : it.c == null ? 'blank' : 'missed'}">${i + 1}</a>`).join('')}</div>` : '';
  return `<section class="page narrow" data-mockid="${id}"><a class="crumb" href="#/practice">← Practice</a><h1>Practice test ${id}: your score report</h1>
  <div class="scorecard"><div class="sc-main"><span>Estimated total score</span><b>${e.total}</b><small>likely range ${lo}–${hi}</small>${rangeBar(lo, hi, e.total, 400, 1600)}</div>
    <div class="sc-sec"><div><span>Reading and Writing</span><b>${e.rw}</b><small>range ${rwR[0]}–${rwR[1]}</small></div><div><span>Math</span><b>${e.math}</b><small>range ${mR[0]}–${mR[1]}</small></div></div></div>
  <p class="muted small">Estimated from how many you missed, using how official practice tests turn misses into scores. These questions run a little harder than the real test, so a real score is often somewhat higher. Bluebook tests predict better. This score is on your <a href="#/scores">Scores</a> page, and your plan is already using it.</p>
  ${m.route && m.route.rw ? `<p class="routes">${[['Reading and Writing', m.route.rw], ['Math', m.route.math]].filter(x => x[1]).map(([n, r]) => `<span><b>${n}:</b> you got the ${r === 'lower' ? 'easier' : 'harder'} second module</span>`).join('')}</p>` : ''}
  ${!rows.length ? '<div class="callout">The question-by-question details for this test were deleted from your history, so only the score is left.</div>' : `
  <h2>Do these ${todo.length === 1 ? 'first' : todo.length + ' things'} next</h2><ol class="costly">${todo.slice(0, 3).map((t, i) => `<li><span class="cs-n">${i + 1}</span><div><b>${esc(t[0])}</b><p>${esc(t[1])}</p><div class="row">${t[2]}${t[3]}</div></div></li>`).join('')}</ol>
  <h2>Skill by skill</h2><div class="two"><div><h3>Reading and Writing</h3>${secBars('RW')}</div><div><h3>Math</h3>${secBars('Math')}</div></div>
  <h2>By difficulty and by module</h2><div class="two"><div>${Object.keys(df).sort().map(t => `<div class="bar"><span>${DIFF[t]}</span><i style="--w:${pct(df[t].r, df[t].n)}%"></i><b>${df[t].r}/${df[t].n}</b></div>`).join('')}</div>
    <div><table class="t"><thead><tr><th>Module</th><th>Missed</th><th>Time used</th></tr></thead><tbody>${['rw1', 'rw2', 'm1', 'm2'].map(k => `<tr><td class="nowrap">${k[0] === 'r' ? 'Reading and Writing' : 'Math'} module ${k.slice(-1)}</td><td>${modW(k)} of ${m.res[k].total}</td><td>${mmss(m.res[k].sec)} of ${m.res[k].lim || LIMIT0[k]}:00${m.res[k].up ? ' <span class="pill warn">ran out</span>' : ''}</td></tr>`).join('')}</tbody></table></div></div>
  <h2>Timing</h2><ul class="plain-list">${slow.length ? `<li><b>${plural(slow.length, 'question')}</b> ran well past the time they should take. The slowest: ${slow.slice(0, 3).map(r => `${r.mod[0] === 'r' ? 'Reading and Writing' : 'Math'} module ${r.mod.slice(-1)}, question ${r.n} (${mmss(r.s)})`).join('; ')}.</li>` : '<li>No question ran far past its time. Good pacing.</li>'}<li>${rushed ? `<b>${plural(rushed, 'miss', 'misses')}</b> came from answering very fast.` : 'You didn\'t lose points by rushing.'}</li>${blank ? `<li><b>${blank}</b> left blank.</li>` : ''}</ul>
  ${topTraps.length ? `<h3>Traps that caught you more than once</h3><ul class="plain-list">${topTraps.map(([t, n]) => `<li><b>${n}×</b> ${esc(t)}</li>`).join('')}</ul>` : ''}
  <h2>Every question</h2><p class="muted">Green is right, red is missed, gray is blank. Tap a number to see the question and its full explanation. Every miss is already in your <a href="#/mistakes">mistake log</a> and will come back as new practice.</p>
  ${['rw1', 'rw2', 'm1', 'm2'].map(k => `<h3>${NAME[k]}</h3>${strip(k)}<div class="mq" id="mq-${k}"></div>`).join('')}`}
  <p class="row"><button class="btn ghost" data-mock="${id}:reset">Clear and retake</button>${mockIds().filter(x => !(st.mocks[x] && st.mocks[x].stage === 'done')).slice(0, 1).map(x => `<a class="btn" href="#/mock/${x}">Practice test ${x}</a>`).join('')}</p></section>`;
}
function act(name, el){
  const st = St.state;
  if (name === 'checkgo' || name === 'checkagain'){
    const o = window.Saved.list().find(x => x.kind === 'check'); if (o) Ss.resume(o.id); else startCheck();
    return true;
  }
  if (name === 'checklevel'){ const p = st.plan, d = st.diag; if (p && d){ p.level = d.level; p.edited = p.levelAt = St.ymd(); st.profile.level = d.level; St.save(); Ad.invalidate(); A.toast('Done. Your plan now fits your level. Your progress is kept.'); A.route(); } return true; }
  if (name === 'mocktwins'){ const m = st.mocks[el.dataset.id], ids = []; for (const k of ['rw1', 'rw2', 'm1', 'm2']){ const a = st.attempts.find(x => x.id === (m.res[k] || {}).attempt); if (a) a.items.forEach(it => { if (!it.ok) ids.push(it.q); }); } A.twinsOfThese(Ss.shuffle(ids), 12); return true; }
  if (name === 'mockq'){
    const id = el.closest('[data-mockid]').dataset.mockid, k = el.dataset.mod, a = st.attempts.find(x => x.id === st.mocks[id].res[k].attempt), box = document.getElementById('mq-' + k), n = +el.dataset.n;
    if (box.dataset.n === String(n)){ box.innerHTML = ''; box.dataset.n = ''; el.classList.remove('cur'); return true; }
    el.parentNode.querySelectorAll('.cur').forEach(x => x.classList.remove('cur')); el.classList.add('cur'); box.dataset.n = n;
    box.innerHTML = `<ol class="review">${A.reviewItem(A.itemsOf(a)[n], n)}</ol>`; box.querySelectorAll('.ri > details, .expl').forEach(d => { d.open = true; }); return true;
  }
  return false;
}
document.addEventListener('click', e => { const a = e.target.closest('a[data-act=mockq]'); if (a) e.preventDefault(); });
window.Tests = { restartModule, dropTest, act, mockAct, posterior, pRight, nextCheck, SLOTS, TIER_B, startCheck, costliest, mockIds };
})();
/* a page saved from before 1.9.0 doesn't know about access.js, and the practice screen needs it */
if (!window.Access && document.readyState === 'loading') document.write('<script src="js/access.js?v=' + encodeURIComponent(window.SITE.VERSION) + '"><\/script>');
