/* adapt.js — the "brain" of the plan, built from plain math on the student's own data (no AI, nothing sent anywhere).
   - skill model: how weak each skill is, from recent accuracy, logged official misses and pace
   - ability: one level per section and skill (200–800 scale) from tests, practice, the check and the plan's level
   - difficulty band: which question tiers fit each skill right now, and a forecast for future days
   - balance: how much time goes to math, and whose turn it is among the skills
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
/* ---------- how good is the student right now? ----------
   One scale for everything: the 200–800 section scale. Each question tier sits somewhere on it, and the chance of a right
   answer rises with skill. Evidence is blended by how much it can be trusted: official full tests most, then lots of
   practice here, the starting check, and last the level picked when the plan was made (which fades as real results come in).
   So a student who starts at 900 and improves is moved up to harder questions, and one who struggles is moved back down. */
const TIER_B = { 1: 420, 2: 520, 3: 640, 4: 730 }, SLOPE = 62;     // rough difficulty of each tier (a judgment, not a calibration)
const REAL_B = 585;                                                  // about the average difficulty of a real test question
const pRight = (th, b, mc) => { const c = mc ? .22 : .03; return c + (1 - c) / (1 + Math.exp(-(th - b) / SLOPE)); };
const GRID = Array.from({ length: 61 }, (_, i) => 200 + i * 10);
/* log-chances for every tier × kind × right/wrong, worked out once */
const LOGP = {}; for (const t of [1, 2, 3, 4]) for (const mc of [0, 1]){ const p = GRID.map(g => pRight(g, TIER_B[t], mc)); LOGP[t + '|' + mc + '|1'] = p.map(Math.log); LOGP[t + '|' + mc + '|0'] = p.map(x => Math.log(1 - x)); }
const LEVEL_MID = { basics: 350, new: 450, base: 550, mid: 650, high: 725, top: 765 };
const CUTS = [470, 570, 680];                              // section level where the questions step up: below the first cut = band 0
const bandAt = th => th < CUTS[0] ? 0 : th < CUTS[1] ? 1 : th < CUTS[2] ? 2 : 3;
const TIERS = [[1, 2], [1, 3], [2, 4], [3, 4]];          // question tiers: 1 easy … 4 hardest
const BAND_NAME = ['easy', 'easy to medium', 'medium to hard', 'hard'];
const QB_NAME = ['Easy', 'Easy and Medium', 'Medium and Hard', 'Hard'];
const LEVELS = [['basics', 0], ['new', 800], ['base', 1000], ['mid', 1200], ['high', 1400], ['top', 1500]];
const levelOf = t => LEVELS.filter(l => t >= l[1]).pop()[0];
const secOf = k => St.MATH_DOMAINS.includes(k) ? 'Math' : 'RW';
const ageDays = iso => Math.max(0, (Date.now() - new Date(iso).getTime()) / DAY);
const planLevel = () => (St.state.plan && St.state.plan.level) || St.state.profile.level || null;
/* blend independent estimates: [{m, sd}] → {m, sd} */
function blend(list){ let w = 0, x = 0; for (const o of list){ const k = 1 / (o.sd * o.sd); w += k; x += k * o.m; } return { m: x / w, sd: Math.sqrt(1 / w) }; }
/* add up weighted answers on the grid */
function posterior(sum, mean, sd){
  const w = GRID.map((t, i) => sum[i] - ((t - mean) ** 2) / (2 * sd * sd)), m = Math.max(...w), e = w.map(x => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0);
  const mu = e.reduce((s, x, i) => s + x * GRID[i], 0) / z, v = e.reduce((s, x, i) => s + x * (GRID[i] - mu) ** 2, 0) / z;
  return { m: mu, sd: Math.sqrt(v) };
}

let memo = null, memoAt = 0;
/* recompute at most once a second (pages call this many times while drawing) */
/* Basics-page questions (fractions, negatives…) are below SAT level: they don't count toward the SAT skill model */
const isBasic = id => { const B = window.SAT && window.SAT.GEN && window.SAT.GEN.BASIC; return !!(B && B.has(String(id).split(':')[0])); };
let TT = null;
const tierOf = id => { if (!TT){ TT = {}; for (const t of window.SAT.GEN.templates) TT[t.id] = t.tier; } const f = String(id).split(':'); if (f.length === 2 && TT[f[0]]) return TT[f[0]]; const q = St.byId[id]; return (q && q.t) || 3; };
function model(){
  if (memo && Date.now() - memoAt < 1000) return memo;
  const st = St.state, lvl = planLevel(), pl = st.plan;
  const out = {}, zero = () => GRID.map(() => 0);
  const dg = st.diag && st.diag.skills || {};
  for (const k of St.RW_ORDER.concat(St.MATH_DOMAINS)) out[k] = { k, sec: secOf(k), n: 0, eff: 0, okW: 0, off: 0, offN: 0, sec2: 0, tgt: 0, tn: 0, wk: 0, ll: zero() };
  const secLL = { RW: zero(), Math: zero() }, secEff = { RW: 0, Math: 0 }, wkN = { RW: 0, Math: 0 };
  // site practice: recent answers count more (half-life 16 days). Harder questions say more about a strong student, easier ones about a beginner.
  for (const a of st.attempts){
    if (a.kind === 'diag') continue;           // the starting check sets the starting point (below) instead of counting twice
    const age = ageDays(a.at), w = Math.pow(.5, age / 16); if (w < .02) continue;
    for (const it of a.items){
      if ((it.c == null && !it.b) || !it.k || !out[it.k] || isBasic(it.q)) continue;
      const o = out[it.k]; o.n++; o.eff += w; if (it.ok) o.okW += w;
      if (age <= 7){ o.wk++; wkN[o.sec]++; }
      const L = LOGP[tierOf(it.q) + '|' + (it.c == null || /^[A-D]$/.test(it.c) ? 1 : 0) + '|' + (it.ok ? 1 : 0)], S = secLL[o.sec];
      for (let i = 0; i < L.length; i++){ o.ll[i] += w * L[i] * .6; S[i] += w * L[i] * .6; }
      secEff[o.sec] += w;
      if (age <= 30 && it.s){ const qq = St.q(it.q); if (qq){ o.sec2 += it.s; o.tgt += St.timing(qq)[0]; o.tn++; } }
    }
  }
  // logged official misses (Bluebook, real tests, Question Bank): still open ones weigh in, recent ones more (half-life 30 days)
  for (const m of st.manual){
    if (m.status === 'retired' || !m.k || !out[m.k]) continue;
    out[m.k].off += Math.pow(.5, ageDays(m.last || m.date) / 30); out[m.k].offN++;
  }
  // the section level
  const sec = {};
  for (const s of ['RW', 'Math']){
    const since = pl ? (pl.levelAt || pl.start) : null, wks = since ? Math.max(0, St.daysBetween(St.parseYmd(since), new Date()) / 7) : 0;
    const ev = [{ m: LEVEL_MID[lvl] || 600, sd: lvl ? Math.min(170, 70 + 9 * wks) : 130 }];
    if (st.diag && st.diag[s === 'RW' ? 'rw' : 'math']) ev.push({ m: st.diag[s === 'RW' ? 'rw' : 'math'], sd: 65 + 6 * ageDays(st.diag.at) / 7 });
    for (const t of st.tests){ const v = +(s === 'RW' ? t.rw : t.math), w = FULL_KINDS[t.kind]; if (!w || !v || !t.date) continue; ev.push({ m: v, sd: 30 / Math.sqrt(w) + 9 * ageDays(t.date) / 7 }); }
    if (secEff[s] >= 3){ const p = posterior(secLL[s], 600, 150); ev.push({ m: p.m, sd: Math.sqrt(p.sd * p.sd + 40 * 40) }); }
    sec[s] = blend(ev);
  }
  for (const o of Object.values(out)){
    o.start = dg[o.k] != null ? dg[o.k] : null;
    const S = sec[o.sec];
    let base = { m: S.m, sd: 60 };
    if (o.start != null){ const c = .22, p = Math.min(.985, Math.max(.24, o.start)), th = REAL_B - SLOPE * Math.log((1 - c) / (p - c) - 1), off = th - (st.diag[o.sec === 'RW' ? 'rw' : 'math'] || th); base = blend([base, { m: S.m + off, sd: 80 + 6 * ageDays(st.diag.at) / 7 }]); }
    o.th = Math.max(200, Math.min(800, o.eff ? posterior(o.ll, base.m, base.sd).m : base.m));
    o.acc = pRight(o.th, REAL_B, true);        // chance of getting an average real question of this type right
    o.rawAcc = o.eff ? o.okW / o.eff : null;
    o.pace = o.tn >= 6 ? o.sec2 / o.tgt : null;
    o.weak = SHARE[o.k] * (1.02 - o.acc) * (1 + .35 * o.off) * (o.pace && o.pace > 1.25 ? 1.15 : 1) * (o.eff < 3 ? 1.1 : 1) * (st.focus && st.focus.k === o.k && st.focus.until >= St.ymd() ? 1.35 : 1);
    o.dose = o.wk; o.band = bandAt(o.th); delete o.ll;
  }
  Object.defineProperty(out, '_sec', { value: sec, enumerable: false });
  Object.defineProperty(out, '_seq', { value: {}, enumerable: false });
  memo = out; memoAt = Date.now();
  return out;
}
const invalidate = () => { memo = null; };
/* the section levels now: {RW, Math, total} */
function now(){ const s = model()._sec; return { RW: s.RW.m, Math: s.Math.m, total: s.RW.m + s.Math.m }; }

/* ---------- looking ahead ----------
   Future days in the plan are a forecast: they assume steady progress toward the target, never faster than what's realistic.
   Today's list never uses this: it goes by results only. */
const CAP = th => th < 500 ? 10 : th < 600 ? 8 : th < 680 ? 6 : 4;       // points a week per section with steady daily work
function growth(){
  const n = now(), p = St.state.plan, left = p ? Math.max(1, St.daysBetween(new Date(), St.parseYmd(p.testDate)) / 7) : 10;
  const goal = p && p.target ? +p.target : null, g = {};
  for (const s of ['RW', 'Math']){ const c = CAP(n[s]) * (p && +p.minutes < 40 ? .7 : 1), want = goal ? Math.max(0, (goal - n.total) / 2 / left) : c * .75; g[s] = Math.min(c, Math.max(want, goal && goal <= n.total ? 0 : 1)); }
  return g;
}
const ahead = (th, sec, weeks) => { if (!weeks) return th; const g = growth()[sec]; let x = th; for (let w = weeks; w > 0; w--) x += Math.min(g, CAP(x)) * Math.min(1, w); return Math.min(790, x); };
/* the student's level ('new', 'base', …) now or some weeks ahead. Starts from the plan's level and moves only when results clearly say so. */
function levelNow(weeks = 0){
  const n = now(), p = planLevel(), tot = weeks ? ahead(n.RW, 'RW', weeks) + ahead(n.Math, 'Math', weeks) : n.total;
  if (!p) return levelOf(tot);
  const ix = l => LEVELS.findIndex(x => x[0] === l), up = ix(levelOf(tot - 25)), down = ix(levelOf(tot + 40)), cur = ix(p);
  return LEVELS[up > cur ? up : down < cur ? down : cur][0];
}
/* what part of study time goes to math: half, moving up to 15 points toward the weaker section */
function mathShare(){
  const n = now(), st = St.state, seen = s => Object.values(model()).filter(o => o.sec === s).reduce((a, o) => a + o.eff, 0);
  const sure = st.diag || st.tests.some(t => FULL_KINDS[t.kind]) ? 1 : Math.min(1, Math.min(seen('RW'), seen('Math')) / 25);      // no lopsided days from one lucky set
  const gap = (n.Math - n.RW) * sure;
  return Math.abs(gap) < 20 ? .5 : Math.round((.5 - Math.max(-.15, Math.min(.15, gap / 600))) * 100) / 100; }

/* skills of one section, weakest first */
function top(section, n){
  const M = model();
  return Object.values(M).filter(o => o.sec === section).sort((a, b) => b.weak - a.weak).slice(0, n || 3);
}
/* The skills to practice on study day number i from now (0 = today), two a day. Weak skills come up most, but a skill that has
   just had plenty of practice waits its turn, so every question type keeps showing up. */
const SETS = [['Words in Context', 3], ['Boundaries', 1.8], ['Form, Structure, and Sense', 1.4], ['Transitions', 1], ['Rhetorical Synthesis', 1]];
function turn(section, i = 0){
  const M = model(), seq = M._seq[section] || (M._seq[section] = { days: [], dose: {}, tot: 0 });
  const ks = Object.values(M).filter(o => o.sec === section);
  if (!seq.days.length){ for (const o of ks){ seq.dose[o.k] = o.dose; seq.tot += o.dose; } }
  while (seq.days.length <= i){
    const need = o => o.weak / (.45 + (seq.dose[o.k] / (seq.tot + 12)) / SHARE[o.k]);
    const two = ks.slice().sort((a, b) => need(b) - need(a)).slice(0, 2);
    seq.days.push(two);
    for (const k of Object.keys(seq.dose)) seq.dose[k] *= .87;             // a week or so later, old practice stops counting
    seq.tot *= .87; for (const o of two){ seq.dose[o.k] += 8; seq.tot += 8; }
    if (section === 'RW') for (const [k, x] of SETS){ seq.dose[k] += x; seq.tot += x; }      // the plan's grammar, words and transitions sets already cover these
  }
  return seq.days[i];
}
function band(k, weeks){ const o = model()[k]; return o ? weeks ? Math.max(o.band, bandAt(ahead(o.th, o.sec, weeks))) : o.band : 2; }
function tiers(k){ return TIERS[band(k)]; }
function bandName(k, weeks){ return BAND_NAME[band(k, weeks)]; }
function qbLevel(k, weeks){ return QB_NAME[band(k, weeks)]; }
/* when each section's questions should step up, if progress stays steady: [{band, week}] up to test day */
function path(section){
  const n = now()[section], p = St.state.plan, end = p ? Math.max(0, St.daysBetween(new Date(), St.parseYmd(p.testDate)) / 7) : 0;
  const out = [{ band: bandAt(n), week: 0 }];
  for (let d = 1; d <= end * 7; d++){ const b = bandAt(ahead(n, section, d / 7)); if (b > out[out.length - 1].band) out.push({ band: b, week: d / 7 }); }
  return { now: n, end, steps: out };
}
/* remember when a topic's difficulty changes, so the site can show that the plan really is adapting */
function track(){
  const st = St.state, M = model(), lv = st.lv || (st.lv = { cur: {}, log: [] }), today = St.ymd(); let ch = false;
  for (const o of Object.values(M)){ const was = lv.cur[o.k]; if (was == null){ lv.cur[o.k] = o.band; ch = true; } else if (was !== o.band){
    const last = lv.log[0]; if (last && last.d === today && last.k === o.k){ last.to = o.band; if (last.from === last.to) lv.log.shift(); } else lv.log.unshift({ d: today, k: o.k, from: was, to: o.band });
    lv.cur[o.k] = o.band; ch = true; } }
  if (lv.log.length > 40) lv.log.length = 40;
  if (ch) St.save();
  return lv.log;
}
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

window.Adapt = { SHARE, PER_TEST, TIER_B, REAL_B, SLOPE, pRight, GRID, BAND_NAME, QB_NAME, TIERS, levelOf, hasData, model, invalidate, now, growth, ahead, levelNow, mathShare, top, turn, path, track, band, tiers, bandName, qbLevel, why, officialOpen, forecast, pointsBySkill, PTS };
})();
