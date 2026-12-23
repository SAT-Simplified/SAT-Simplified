/* adapt.js — the "brain" of the plan, built from plain math on the student's own data (no AI, nothing sent anywhere).
   - skill model: how weak each skill is, from recent accuracy, logged official misses and pace
   - difficulty band: which question tiers fit each skill right now
   - forecast: where the scores are heading, and whether that reaches the target by test day */
(function(){
'use strict';
const St = window.Store;
const DAY = 864e5;
/* share of each skill on a real test (Reading and Writing by skill, math by domain) */
const SHARE = { 'Words in Context': .15, 'Text Structure and Purpose': .09, 'Cross-Text Connections': .04, 'Central Ideas and Details': .07, 'Command of Evidence': .07,
  'Command of Evidence (Quantitative)': .06, 'Inferences': .07, 'Boundaries': .15, 'Form, Structure, and Sense': .11, 'Transitions': .10, 'Rhetorical Synthesis': .09,
  'Algebra': .35, 'Advanced Math': .35, 'Problem-Solving and Data Analysis': .15, 'Geometry and Trigonometry': .15 };
const PER_TEST = { RW: 54, Math: 44 };          // questions per full test
const PTS = { RW: 10, Math: 13 };               // rough scaled points per question (600-point range spread over the section)
const PRIOR = { basics: .35, new: .45, base: .55, mid: .65, high: .75, top: .82 };
const BASE_BAND = { basics: 0, new: 0, base: 1, mid: 2, high: 3, top: 3 };
const TIERS = [[1, 2], [1, 3], [2, 4], [3, 4]];          // question tiers: 1 easy … 4 hardest
const BAND_NAME = ['easier', 'easy to medium', 'medium to hard', 'hard'];
const secOf = k => St.MATH_DOMAINS.includes(k) ? 'Math' : 'RW';
const ageDays = iso => Math.max(0, (Date.now() - new Date(iso).getTime()) / DAY);
const planLevel = () => (St.state.plan && St.state.plan.level) || St.state.profile.level || null;

let memo = null, memoAt = 0;
/* recompute at most once a second (pages call this many times while drawing) */
/* Basics-page questions (fractions, negatives…) are below SAT level: they don't count toward the SAT skill model */
const isBasic = id => { const B = window.SAT && window.SAT.GEN && window.SAT.GEN.BASIC; return !!(B && B.has(String(id).split(':')[0])); };
function model(){
  if (memo && Date.now() - memoAt < 1000) return memo;
  const st = St.state, lvl = planLevel(), prior = PRIOR[lvl] ?? .6;
  const out = {};
  const dg = st.diag && st.diag.skills || {};
  for (const k of St.RW_ORDER.concat(St.MATH_DOMAINS)) out[k] = { k, sec: secOf(k), n: 0, eff: 0, okW: 0, off: 0, offN: 0, sec2: 0, tgt: 0, tn: 0 };
  // site practice: recent answers count more (half-life 3 weeks)
  for (const a of st.attempts){
    if (a.kind === 'diag') continue;           // the starting check sets the starting point (below) instead of counting twice
    const w = Math.pow(.5, ageDays(a.at) / 21);
    for (const it of a.items){
      if ((it.c == null && !it.b) || !it.k || !out[it.k] || isBasic(it.q)) continue;
      const o = out[it.k]; o.n++; o.eff += w; if (it.ok) o.okW += w;
      if (ageDays(a.at) <= 30 && it.s){ const qq = St.q(it.q); if (qq){ o.sec2 += it.s; o.tgt += St.timing(qq)[0]; o.tn++; } }
    }
  }
  // logged official misses (Bluebook, real tests, Question Bank): still open ones weigh in, recent ones more (half-life 30 days)
  for (const m of st.manual){
    if (m.status === 'retired' || !m.k || !out[m.k]) continue;
    out[m.k].off += Math.pow(.5, ageDays(m.last || m.date) / 30); out[m.k].offN++;
  }
  for (const o of Object.values(out)){
    o.start = dg[o.k] != null ? dg[o.k] : null;
    o.acc = (o.okW + 3 * (o.start ?? prior)) / (o.eff + 3);
    o.rawAcc = o.eff ? o.okW / o.eff : null;
    o.pace = o.tn >= 6 ? o.sec2 / o.tgt : null;
    o.weak = SHARE[o.k] * (1 - o.acc) * (1 + .35 * o.off) * (o.pace && o.pace > 1.25 ? 1.15 : 1) * (o.eff < 3 ? 1.1 : 1) * (st.focus && st.focus.k === o.k && st.focus.until >= St.ymd() ? 1.35 : 1);
    let b = BASE_BAND[lvl] ?? 2;
    if (o.eff >= 6){ if (o.acc < .5) b--; else if (o.acc >= .8) b++; }
    o.band = Math.max(0, Math.min(3, b));
  }
  memo = out; memoAt = Date.now();
  return out;
}
const invalidate = () => { memo = null; };
/* skills of one section, weakest first */
function top(section, n){
  const M = model();
  return Object.values(M).filter(o => o.sec === section).sort((a, b) => b.weak - a.weak).slice(0, n || 3);
}
function band(k){ const o = model()[k]; return o ? o.band : 2; }
function tiers(k){ return TIERS[band(k)]; }
function bandName(k){ return BAND_NAME[band(k)]; }
function qbLevel(k){ return ['Easy', 'Easy and Medium', 'Medium and Hard', 'Hard'][band(k)]; }
/* one line for a task's "why": what the numbers say about these skills */
function why(keys){
  const M = model();
  const bits = keys.filter(k => M[k]).map(k => {
    const o = M[k], name = ({ 'Boundaries': 'punctuation', 'Form, Structure, and Sense': 'grammar', 'Command of Evidence (Quantitative)': 'graphs and tables', 'Rhetorical Synthesis': 'notes questions' })[k] || (St.SHORT[k] || k).toLowerCase();
    const parts = [];
    if (o.eff >= 3) parts.push(`${Math.round(o.rawAcc * 100)}% right lately`);
    if (o.offN) parts.push(`${o.offN} official miss${o.offN > 1 ? 'es' : ''} logged`);
    if (o.pace && o.pace > 1.25) parts.push('slow');
    if (!parts.length && o.start != null) parts.push('from your starting check');
    return parts.length ? `${name} (${parts.join(', ')})` : null;
  }).filter(Boolean);
  return bits.length ? 'Picked from your numbers: ' + bits.join(' and ') + '.' : '';
}
/* has this student given the site anything to go on yet? */
function hasData(section){ return Object.values(model()).some(o => (!section || o.sec === section) && (o.eff > 0 || o.offN || o.start != null)); }
/* the open official misses, for twins */
function officialOpen(section){
  return St.state.manual.filter(m => m.status !== 'retired' && m.k && (!section || m.s === section));
}

/* ---------- forecast ---------- */
const FULL_KINDS = { 'Bluebook practice test': 1, 'Official SAT': 1, 'Bluebook PSAT practice': .9, 'Official PSAT/NMSQT': .9, 'Other practice test': .5, 'Site practice test': .5 };
function forecast(){
  const st = St.state, p = st.plan;
  const tests = st.tests.filter(t => FULL_KINDS[t.kind] && +t.rw && +t.math).map(t => ({ date: t.date, total: (+t.rw) + (+t.math), rw: +t.rw, math: +t.math, w: FULL_KINDS[t.kind], kind: t.kind, name: t.name || t.kind }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const target = p && p.target ? +p.target : null;
  const testDate = p ? p.testDate : null;
  const daysLeft = testDate ? St.daysBetween(new Date(), St.parseYmd(testDate)) : null;
  const weeksLeft = daysLeft != null ? Math.max(0, daysLeft / 7) : null;
  const res = { tests, target, testDate, daysLeft, weeksLeft, now: null, proj: null, lo: null, hi: null, slope: null, verdict: 'none', need: null };
  if (!tests.length){ if (st.diag) res.diag = st.diag; return res; }
  // "now": weighted average of the last three full tests (the plain average predicted real scores better than the best one)
  const strong = tests.filter(t => t.w >= .9), base = (strong.length ? strong : tests).slice(-3);
  const ws = base.map((t, i) => t.w * (1 + i * .25));
  res.now = Math.round(base.reduce((s, t, i) => s + t.total * ws[i], 0) / ws.reduce((a, b) => a + b, 0) / 10) * 10;
  res.nowRw = Math.round(base.reduce((s, t, i) => s + t.rw * ws[i], 0) / ws.reduce((a, b) => a + b, 0) / 10) * 10;
  res.nowMath = res.now - res.nowRw;
  res.basis = base.length;
  // trend: weighted least squares over the last 6 months, only with 2+ tests at least two weeks apart
  const recent = tests.filter(t => St.daysBetween(St.parseYmd(t.date), new Date()) <= 183);
  if (recent.length >= 2){
    const x0 = St.parseYmd(recent[0].date).getTime();
    const xs = recent.map(t => (St.parseYmd(t.date).getTime() - x0) / (7 * DAY)), ys = recent.map(t => t.total), w = recent.map(t => t.w);
    const span = xs[xs.length - 1] - xs[0];
    if (span >= 2){
      const W = w.reduce((a, b) => a + b, 0), mx = xs.reduce((s, x, i) => s + x * w[i], 0) / W, my = ys.reduce((s, y, i) => s + y * w[i], 0) / W;
      let num = 0, den = 0; xs.forEach((x, i) => { num += w[i] * (x - mx) * (ys[i] - my); den += w[i] * (x - mx) * (x - mx); });
      res.slope = den ? Math.max(-10, Math.min(15, num / den)) : null;   // points per week, capped to what's realistic
    }
  }
  if (weeksLeft != null){
    const gain = res.slope != null ? Math.max(-60, Math.min(150, res.slope * weeksLeft * .7)) : 0;   // gains slow down near the top, so only 70% of the trend carries forward
    res.proj = Math.max(400, Math.min(1600, Math.round((res.now + gain) / 10) * 10));
    const spread = tests.length >= 3 ? 30 : 50;
    res.lo = Math.max(400, res.proj - spread); res.hi = Math.min(1600, res.proj + spread);
  }
  if (target){
    res.need = weeksLeft ? Math.round((target - res.now) / Math.max(1, weeksLeft)) : null;
    const ref = res.proj ?? res.now;
    res.verdict = res.now >= target ? 'there' : ref >= target ? 'on' : ref >= target - 40 ? 'close' : 'behind';
  }
  return res;
}
/* where the next points are: estimated misses per test by skill, and what fixing most of them is worth */
function pointsBySkill(){
  const st = St.state, M = model();
  // official misses per logged test, by skill
  const byTest = {}, perSkill = {};
  for (const m of st.manual){ if (!m.test || !m.k) continue; byTest[m.test] = 1; (perSkill[m.k] = perSkill[m.k] || 0); perSkill[m.k]++; }
  const nTests = Object.keys(byTest).length;
  const out = [];
  for (const o of Object.values(M)){
    let misses = null, from = '';
    if (nTests && perSkill[o.k]){ misses = perSkill[o.k] / nTests; from = 'official'; }
    else if (o.eff >= 5){ misses = (1 - o.rawAcc) * SHARE[o.k] * PER_TEST[o.sec] * (o.sec === 'RW' ? 1 : 1); from = 'practice'; }
    if (misses == null || misses < .3) continue;
    const pts = Math.round(misses * PTS[o.sec] * .6 / 5) * 5; if (pts < 5) continue;
    out.push({ k: o.k, sec: o.sec, misses, pts, from });
  }
  return out.sort((a, b) => b.pts - a.pts);
}

window.Adapt = { SHARE, PER_TEST, hasData, model, invalidate, top, band, tiers, bandName, qbLevel, why, officialOpen, forecast, pointsBySkill, PTS };
})();
