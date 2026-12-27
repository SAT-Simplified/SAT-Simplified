/* app3.js — quick logging of official tests (misses become practice), "Am I on track?", sharing with a tutor,
   the tutor dashboard, local-time deadlines, calendar export, moving to a new address, and the result form. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, C = window.Content, P = window.Plan, Ss = window.Session, A = window.App, Ad = window.Adapt;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = S.esc, R = A.ROUTES, H = A.afterHooks, plural = A.plural, pct = A.pct;
const SHORT = k => St.SHORT[k] || k;

/* =================== QUICK LOG: official tests =================== */
// Reading and Writing questions come in a fixed order inside every module, so the number gives a good guess of the skill.
const RW_POS = [[4, 'Words in Context'], [6, 'Text Structure and Purpose'], [7, 'Cross-Text Connections'], [9, 'Central Ideas and Details'], [11, 'Command of Evidence'],
  [12, 'Command of Evidence (Quantitative)'], [14, 'Inferences'], [21, 'SEC'], [24, 'Transitions'], [27, 'Rhetorical Synthesis']];
const guessRW = n => (RW_POS.find(([max]) => n <= max) || RW_POS[RW_POS.length - 1])[1];
const SKILL_LABEL = k => k === 'SEC' ? 'Punctuation or grammar' : k === 'Math' ? 'Not sure which topic' : SHORT(k);
const RW_OPTS = St.RW_ORDER.slice(0, 7).concat(['SEC', 'Boundaries', 'Form, Structure, and Sense', 'Transitions', 'Rhetorical Synthesis']);
const M_OPTS = ['Math'].concat(St.MATH_DOMAINS);
const WHY_RW = [['', 'Why? (optional)'], ['Vocabulary', 'Didn\'t know a word'], ['Didn\'t fully get the text', 'Didn\'t get the passage'], ['Picked something the text doesn\'t say', 'Picked what the text doesn\'t say'], ['Logic or direction', 'Mixed up the direction'], ['Grammar rule', 'Didn\'t know the rule'], ['Guessed / ran out of time', 'Ran out of time or guessed']];
const WHY_M = [['', 'Why? (optional)'], ['Math: careless or misread', 'Careless or misread'], ['Math: didn\'t know the method', 'Didn\'t know how'], ['Guessed / ran out of time', 'Ran out of time or guessed']];
const MODS = [['RW', 1], ['RW', 2], ['Math', 1], ['Math', 2]];
const TESTS = { psatp: { label: 'Bluebook PSAT practice test', kind: 'Bluebook PSAT practice', grid: true }, other: { label: 'Another full practice test', kind: 'Other practice test', grid: true },
  sat: { label: 'Real SAT', kind: 'Official SAT', real: true }, psat: { label: 'Real PSAT/NMSQT', kind: 'Official PSAT/NMSQT', real: true }, qb: { label: 'Question Bank set', kind: null, qb: true } };
const testInfo = id => /^bb\d+$/.test(id) ? { id, label: 'Bluebook Practice Test ' + id.slice(2), kind: 'Bluebook practice test', bb: +id.slice(2), grid: true } : TESTS[id] ? Object.assign({ id }, TESTS[id]) : null;
let lg = null;
/* the day a test was most likely taken: the day your plan had it, if that was in the last two weeks; otherwise today */
function likelyDate(t){ const p = St.state.plan, bb = /^bb(\d+)$/.exec(t || ''); if (!p || !bb) return St.ymd(); const I = P.info(p), f = I.fullTests.find(x => x.bb === +bb[1]), d = f ? f.ymd : I.dressTest === +bb[1] ? I.dress : null; return d && d <= St.ymd() && St.daysBetween(St.parseYmd(d), new Date()) <= 14 ? d : St.ymd(); }
/* what's typed and tapped so far is kept until it's saved, so switching to My Practice and back (phones often reload the page) loses nothing */
function keepLog(){ if (!lg || lg.saved) return; const any = Object.keys(lg.picks).length || Object.values(lg.counts).some(n => n > 0) || lg.rw || lg.math; if (any) St.draft.put('log', { test: lg.test, date: lg.date, rw: lg.rw, math: lg.math, picks: lg.picks, counts: lg.counts }); else St.draft.drop('log'); }
const newLog = t => ({ test: t || null, date: likelyDate(t), rw: '', math: '', picks: {}, counts: {}, saved: null });
function loggedTests(){ const s = new Set(); St.state.tests.forEach(t => { if (t.bb) s.add('bb' + t.bb); }); St.state.manual.forEach(m => { if (m.test) s.add(m.test); }); return s; }
R.log = (parts, params) => {
  A.setTitle('Log a test');
  if (!lg){ const d = St.draft.get('log'); if (d && d.picks && d.counts && (!params.t || d.test === params.t)) lg = Object.assign(newLog(d.test), d, { saved: null, kept: true }); }      // half-filled and then the page was closed or refreshed
  if (!lg || (params.t && lg.test !== params.t)) lg = newLog(params.t || null);
  if (lg.saved) return logDone();
  keepLog();
  const done = loggedTests();
  const tests = C.BLUEBOOK_TESTS.map(n => ['bb' + n, 'Practice Test ' + n]).concat([['psatp', 'PSAT practice test'], ['other', 'Other full test'], ['qb', 'Question Bank set'], ['sat', 'Real SAT'], ['psat', 'Real PSAT']]);
  const T = lg.test ? testInfo(lg.test) : null;
  let body = '';
  if (T && (T.grid || T.real)){
    body += `<section class="lg-step"><h2>2. Your scores <small class="muted">(optional)</small></h2><div class="row"><label>Reading and Writing <input type="number" id="lgRw" min="160" max="800" step="10" value="${esc(lg.rw)}" inputmode="numeric"></label><label>Math <input type="number" id="lgMath" min="160" max="800" step="10" value="${esc(lg.math)}" inputmode="numeric"></label><label>Day you took it <input type="date" id="lgDate" max="${St.ymd()}" value="${esc(lg.date)}"></label></div></section>`;
  }
  if (T && T.grid){
    body += `<section class="lg-step"><h2>3. Tap the questions you missed</h2><p class="muted">Open <a href="${C.LINKS.mypractice}" target="_blank" rel="noopener">My Practice ↗</a> → your test → <b>Score Details</b>. Missed questions are marked there. Tap the same numbers here, module by module. For Reading and Writing, the skill is filled in for you. For Math, pick the topic if you know it.</p>
    <details class="covers"><summary>Which math topic is it?</summary>${A.coversTable('Math')}<p class="muted small">These are the same four names My Practice and the Question Bank use. Still not sure? Leave it: you'll get mixed math practice instead.</p></details>
    ${MODS.map(([sec, mod]) => modPanel(sec, mod)).join('')}</section>`;
  }
  if (T && (T.qb || T.real)){
    body += `<section class="lg-step"><h2>${T.qb ? '2. How many did you miss in each skill?' : '3. Anything you remember missing? <small class="muted">(optional)</small>'}</h2><p class="muted">${T.qb ? 'The Question Bank shows each question\'s skill. Tap + once for each question you missed.' : 'Real tests don\'t show you the questions, so this is only if a skill clearly gave you trouble.'}</p>
    <div class="lg-counts">${St.RW_ORDER.concat(St.MATH_DOMAINS).map(k => { const n = lg.counts[k] || 0; return `<div class="lg-count${n ? ' on' : ''}"><span>${esc(SHORT(k))}</span><button class="lnk" data-act="lgminus" data-k="${esc(k)}" aria-label="One fewer">−</button><b>${n}</b><button class="tchip" data-act="lgplus" data-k="${esc(k)}" aria-label="One more">+</button></div>`; }).join('')}</div></section>`;
  }
  const nMiss = Object.keys(lg.picks).length + Object.values(lg.counts).reduce((a, b) => a + b, 0);
  return `<section class="page"><h1>Log a test</h1><p class="lede">Took a full practice test or a Question Bank set? Log it here in about two minutes. Every miss becomes practice: the site serves new twin questions that test the same skill, and your daily plan leans toward the skills that cost you points.</p>
  <section class="lg-step"><h2>1. Which test?</h2><div class="lg-tests">${tests.map(([id, l]) => `<button class="lg-test${lg.test === id ? ' on' : ''}" data-act="lgtest" data-t="${id}">${esc(l)}${done.has(id) ? ' <small>✓ logged</small>' : ''}</button>`).join('')}</div>
  ${lg.test && done.has(lg.test) && T && !T.qb ? '<p class="muted small">You logged this one before. Saving again adds only questions you haven\'t logged yet, and updates the score if you type one.</p>' : ''}</section>
  ${lg.kept && nMiss ? `<p class="callout">We kept what you'd filled in last time (${plural(nMiss, 'miss', 'misses')}). <button class="lnk" data-act="lgclear">Clear it and start over</button></p>` : ''}
  ${body}
  ${T ? `<div class="lg-save"><button class="btn pri big" data-act="lgsave">Save${nMiss ? ` · ${plural(nMiss, 'miss', 'misses')}` : ''}</button><span class="muted small">Saved only on this device.</span></div>` : ''}</section>`;
};
function modPanel(sec, mod){
  const n = sec === 'RW' ? 27 : 22, key = sec + mod;
  const mine = Object.entries(lg.picks).filter(([k]) => k.startsWith(key + ':')).map(([k, v]) => Object.assign({ q: +k.split(':')[1], id: k }, v)).sort((a, b) => a.q - b.q);
  const name = (sec === 'RW' ? 'Reading and Writing' : 'Math') + ', module ' + mod;
  return `<details class="lg-mod" ${mine.length || (sec === 'RW' && mod === 1) ? 'open' : ''}><summary><b>${name}</b>${mine.length ? ` <span class="pill warn">${mine.length} missed</span>` : ''}</summary>
  <div class="lg-grid" role="group" aria-label="${name}: questions you missed">${Array.from({ length: n }, (_, i) => i + 1).map(q => `<button class="lg-q${lg.picks[key + ':' + q] ? ' on' : ''}" data-act="lgq" data-m="${key}" data-q="${q}" aria-pressed="${!!lg.picks[key + ':' + q]}">${q}</button>`).join('')}</div>
  ${mine.length ? `<ul class="lg-list">${mine.map(x => `<li><b>Q${x.q}</b><select data-lgk="${x.id}" aria-label="${sec === 'RW' ? 'Skill' : 'Math topic'} for question ${x.q}">${(sec === 'RW' ? RW_OPTS : M_OPTS).map(k => `<option value="${esc(k)}" ${k === x.k ? 'selected' : ''}>${esc(SKILL_LABEL(k))}${sec === 'RW' && k === guessRW(x.q) ? ' (likely)' : ''}</option>`).join('')}</select><select data-lgw="${x.id}" aria-label="Why you missed question ${x.q}">${(sec === 'RW' ? WHY_RW : WHY_M).map(([v, l]) => `<option value="${esc(v)}" ${v === (x.cause || '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></li>`).join('')}</ul>
    <p class="muted small">${sec === 'RW' ? 'The skill is our best guess from the question number. Change it if Score Details shows something else.' : 'Math questions aren\'t in a fixed order. Pick the topic if you know it (My Practice shows it when you review the question), or leave "Not sure which topic".'}</p>` : ''}</details>`;
}
function logDone(){
  const s = lg.saved;
  return `<section class="page narrow"><h1>Logged ✓</h1><div class="donebox"><b>${esc(s.label)}</b>${s.score ? ` · score ${s.score}` : ''}<p>${s.n ? `${plural(s.n, 'miss', 'misses')} saved${s.skipped ? ` (${s.skipped} already logged, skipped)` : ''}. They're in your <a href="#/mistakes">mistake log</a> and will come back as new twin questions. Two right twins and a miss is fixed.` : s.skipped ? `${plural(s.skipped, 'question was', 'questions were')} already logged, so nothing new was added.` : 'No misses to save.'}</p></div>
  ${s.planned ? `<p class="muted">${s.planned === 'ticked' ? 'It\'s ticked off on your plan.' : s.planned === 'moved' ? 'Your plan had this test on another day, so it now counts for the day you took it. The day it was planned for is a normal study day again.' : 'Your plan was saving this test for later, so it picked a different one for that day.'}</p>` : ''}
  ${s.top.length ? `<h2>What this test says</h2><ul class="plain-list">${s.top.map(([k, n]) => `<li><b>${esc(SKILL_LABEL(k))}</b>: ${plural(n, 'miss', 'misses')}</li>`).join('')}</ul><p class="muted">Your daily plan now leans toward these.</p>` : ''}
  <div class="row">${s.n ? `<button class="btn pri big" data-launch="comebacks:all:${Math.min(12, Math.max(3, s.n))}:now">Practice twins now</button>` : ''}<a class="btn ghost" href="#/today">Back to Today</a><button class="btn ghost" data-act="lgnew">Log another test</button></div>
  ${onTrack(false)}</section>`;
}
function readLogInputs(){
  const v = id => ($('#' + id) || {}).value;
  if ($('#lgRw')) lg.rw = v('lgRw') || ''; if ($('#lgMath')) lg.math = v('lgMath') || ''; if ($('#lgDate')) lg.date = v('lgDate') || St.ymd();
}
function saveLog(){
  readLogInputs();
  const T = testInfo(lg.test), st = St.state;
  const rw = +lg.rw, math = +lg.math, hasScore = rw >= 160 && rw <= 800 && math >= 160 && math <= 800;
  if ((lg.rw || lg.math) && !hasScore){ A.toast('Type both section scores (160–800), or leave both empty.'); return; }
  const picks = Object.entries(lg.picks), counts = Object.entries(lg.counts).filter(([, n]) => n > 0);
  if (!hasScore && !picks.length && !counts.length){ A.toast(T.qb ? 'Tap + for each question you missed.' : 'Type your scores or tap the questions you missed.'); return; }
  const testId = T.grid && T.id === 'other' ? 'other-' + lg.date.replace(/-/g, '') : T.qb ? 'qb-' + lg.date.replace(/-/g, '') : T.id;
  const now = new Date().toISOString(), have = new Set(st.manual.filter(m => m.test === testId && m.n).map(m => m.sec + m.mod + ':' + m.n));
  let n = 0, skipped = 0; const bySkill = {};
  const mk = o => { st.manual.unshift(Object.assign({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: lg.date, test: testId, status: 'open', twins: 0, reason: '', last: now }, o)); n++; bySkill[o.k2 ? 'SEC' : o.k] = (bySkill[o.k2 ? 'SEC' : o.k] || 0) + 1; };
  for (const [id, v] of picks){
    const [mkey, q] = id.split(':'), sec = mkey.startsWith('RW') ? 'RW' : 'Math', mod = +mkey.slice(-1);
    if (have.has(sec + mod + ':' + q)){ skipped++; continue; }
    const sk = v.k === 'SEC' ? 'Boundaries' : v.k;
    mk({ source: T.label, sec, mod, n: +q, k: sk, k2: v.k === 'SEC' ? 'Form, Structure, and Sense' : undefined, s: sec, skill: SKILL_LABEL(v.k === 'Math' ? 'Math' : v.k), cause: v.cause || '', note: `${T.label}, ${sec === 'RW' ? 'Reading and Writing' : 'Math'} module ${mod}, question ${q}` });
  }
  for (const [k, c] of counts) for (let i = 0; i < c; i++) mk({ source: T.label, k, s: St.MATH_DOMAINS.includes(k) ? 'Math' : 'RW', skill: SHORT(k), cause: '', note: T.qb ? 'Question Bank' : T.label + ' (from memory)' });
  // the score: update this test's record if it's already there, otherwise add it
  let scoreTxt = '';
  if (hasScore && T.kind){
    const cnt = (sec, mod) => picks.filter(([id]) => id.startsWith(sec + mod + ':')).length;
    const rec = { date: lg.date, kind: T.kind, bb: T.bb || null, name: T.bb ? 'Bluebook Practice Test ' + T.bb : T.label, rw, math, rw1: T.grid ? cnt('RW', 1) : null, rw2: T.grid ? cnt('RW', 2) : null, m1: T.grid ? cnt('Math', 1) : null, m2: T.grid ? cnt('Math', 2) : null, note: '' };
    const old = T.bb ? st.tests.find(t => t.bb === T.bb) : null;
    if (old) Object.assign(old, rec); else st.tests.push(Object.assign({ id: 't' + Date.now().toString(36) }, rec));
    scoreTxt = String(rw + math);
  } else if (T.grid && T.bb){ // no score typed: still record the miss counts on an existing record
    const old = st.tests.find(t => t.bb === T.bb);
    if (old){ const c2 = (sec, mod) => st.manual.filter(m => m.test === testId && m.sec === sec && m.mod === mod).length; Object.assign(old, { rw1: c2('RW', 1), rw2: c2('RW', 2), m1: c2('Math', 1), m2: c2('Math', 2) }); }
  }
  // the plan's own "log it" task for this test ticks itself
  const p = st.plan; let planned = null;
  if (p){ if (T.bb) planned = P.tookTest(p, T.bb, lg.date);
    for (const t of P.tasksFor(p, St.ymd())) if (t.launch === 'log:' + T.id && !st.done[t.key]) A.setDone(t.key, { at: now, t: t.text.slice(0, 140), m: t.mins || 0, auto: true }); }
  St.save(); Ad.invalidate();
  St.draft.drop('log');
  lg.saved = { label: T.label, n, skipped, planned, score: scoreTxt, top: Object.entries(bySkill).sort((a, b) => b[1] - a[1]).slice(0, 4) };
  A.route(); window.scrollTo(0, 0);
}

/* =================== AM I ON TRACK? =================== */
const VERDICT = { there: ['At or above your target', 'good'], on: ['On track', 'good'], close: ['Close', 'warn'], behind: ['Behind pace', 'bad'], none: ['Your trend', ''] };
function onTrack(compact){
  const f = Ad.forecast(), p = St.state.plan;
  if (!f.tests.length){
    if (compact && f.diag) return `<div class="ontrack none"><b>Starting point: about ${f.diag.total}</b> <span>(${f.diag.lo}–${f.diag.hi}, from your 15-minute check). Log a full practice test and this shows where you're heading.</span> <a href="#/log">Log a test →</a></div>`;
    if (compact) return p ? `<div class="ontrack none"><b>Am I on track?</b> <span>Log a full practice test and this shows where you're heading.</span> <a href="#/log">Log a test →</a></div>` : '';
    return `<section class="card ontrack-full"><h2>Am I on track?</h2><p>Log at least one full practice test (a Bluebook test is best). Then this shows your level now, where your scores are heading by test day, and which skills are worth the most points.</p><a class="btn pri" href="#/log">Log a test</a></section>`;
  }
  const [vt, cls] = VERDICT[f.verdict] || VERDICT.none;
  const heading = f.proj != null && f.slope != null && f.daysLeft > 0;
  if (compact) return `<div class="ontrack v-${f.verdict}"><b class="pill ${cls}">${vt}</b> <span>Now about <b>${f.now}</b>${heading ? `, heading for <b>${f.lo}–${f.hi}</b> by test day` : ''}${f.target ? ` · target <b>${f.target}</b>` : ''}</span> <a href="#/scores?open=ontrack">Details →</a></div>`;
  const pts = Ad.pointsBySkill().slice(0, 4);
  const need = f.target && f.need != null && f.need > 0 ? f.need : null;
  const realism = need == null ? '' : need <= 10 ? 'That\'s a realistic pace with steady practice.' : need <= 20 ? 'That\'s ambitious but possible with focused daily work on your weakest skills.' : 'That\'s a lot. Consider a later test date, or focus hard on the skills below.';
  return `<section class="card ontrack-full" id="ontrack"><h2>Am I on track? <b class="pill ${cls}">${vt}</b></h2>
  ${chart(f)}
  <ul class="plain-list">
    <li><b>Now:</b> about ${f.now} (${f.nowRw} Reading and Writing, ${f.nowMath} Math), the average of your last ${plural(f.basis, 'full test')}. Averages predict real scores better than your best test.</li>
    <li><b>Trend:</b> ${f.slope != null ? `${f.slope >= 0 ? '+' : ''}${Math.round(f.slope)} points a week across your recent tests.` : 'one test so far (or tests too close together), so there\'s no trend yet. Log your next full test and the forecast appears.'}</li>
    ${heading ? `<li><b>By test day</b> (${St.fmtDate(f.testDate, { month: 'short', day: 'numeric' })}): about <b>${f.lo}–${f.hi}</b> if the trend keeps going. Gains usually slow down near the top, so the forecast counts only part of your trend.</li>` : ''}
    ${f.target ? `<li><b>Target ${f.target}:</b> ${f.now >= f.target ? 'you\'re there already. Keep it steady, and use the time to make it consistent.' : need != null ? `you need about <b>+${need} points a week</b> from here. ${realism}` : `you're ${f.target - f.now} points away.`}</li>` : '<li><a href="#/start">Add a target score to your plan</a> to see whether you\'re on pace.</li>'}
  </ul>
  ${pts.length ? `<h3>Where your next points are</h3><ul class="pts">${pts.map(x => `<li><span><b>${esc(SHORT(x.k))}</b>: about ${Math.round(x.misses * 10) / 10} ${x.misses > 1.05 ? 'misses' : 'miss'} per test${x.from === 'official' ? ' (from your logged tests)' : ' (from your practice here)'}. Fixing most of them is worth roughly <b>+${x.pts}</b>.</span><button class="btn sm" data-launch="gym:${x.sec}:${esc(x.k)}:${x.sec === 'RW' ? 12 : 10}:check">Practice</button></li>`).join('')}</ul>` : ''}
  <p class="muted small">A rough estimate from your own scores, not a promise. Real tests vary by about 30 points per section from one sitting to the next.</p></section>`;
}
function chart(f){
  const small = innerWidth < 640, W = small ? 340 : 600, Hh = 200, padL = small ? 36 : 44, padR = 14, padT = 14, padB = 26;      // drawn at phone width on a phone, so the labels stay readable
  const pts = f.tests.slice(-10), d0 = St.parseYmd(pts[0].date).getTime();
  const dEnd = f.testDate && f.daysLeft > 0 ? St.parseYmd(f.testDate).getTime() : Math.max(Date.now(), St.parseYmd(pts[pts.length - 1].date).getTime() + 864e5);
  const ys = pts.map(t => t.total).concat(f.target ? [f.target] : []).concat(f.hi ? [f.hi, f.lo] : []);
  let y0 = Math.floor((Math.min(...ys) - 40) / 50) * 50, y1 = Math.ceil((Math.max(...ys) + 40) / 50) * 50; y0 = Math.max(400, y0); y1 = Math.min(1600, y1);
  const X = t => padL + (W - padL - padR) * ((t - d0) / Math.max(1, dEnd - d0)), Y = v => padT + (Hh - padT - padB) * (1 - (v - y0) / Math.max(1, y1 - y0));
  const grid = []; for (let v = y0; v <= y1; v += (y1 - y0 > 400 ? 100 : 50)) grid.push(`<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`);
  const now = Date.now(), lastX = X(Math.min(now, dEnd));
  const band = f.proj != null && f.slope != null && f.daysLeft > 0 ? `<polygon class="band" points="${lastX},${Y(f.now)} ${X(dEnd)},${Y(f.hi)} ${X(dEnd)},${Y(f.lo)}"/><line class="proj" x1="${lastX}" y1="${Y(f.now)}" x2="${X(dEnd)}" y2="${Y(f.proj)}"/><text class="pl" x="${X(dEnd) - 4}" y="${Math.min(Hh - padB - 4, Y(f.lo) + 14)}" text-anchor="end">${f.lo}–${f.hi}</text>` : '';
  const nowMark = `<rect class="nowm" x="${lastX - 5}" y="${Y(f.now) - 5}" width="10" height="10" transform="rotate(45 ${lastX} ${Y(f.now)})"/><text class="pl" x="${lastX + (lastX > W * .55 ? -9 : 9)}" y="${Y(f.now) + 18}" text-anchor="${lastX > W * .55 ? 'end' : 'start'}">now ≈ ${f.now} (average)</text>`;
  const tgt = f.target ? `<line class="tgt" x1="${padL}" x2="${W - padR}" y1="${Y(f.target)}" y2="${Y(f.target)}"/><text class="tl" x="${W - padR}" y="${Y(f.target) - 5}" text-anchor="end">target ${f.target}</text>` : '';
  const dots = pts.map(t => `<circle cx="${X(St.parseYmd(t.date).getTime())}" cy="${Y(t.total)}" r="5" class="${t.w >= .9 ? 'off' : 'oth'}"><title>${esc(t.name)} · ${t.date}: ${t.total}</title></circle>`).join('');
  const line = pts.length > 1 ? `<polyline class="ln" points="${pts.map(t => `${X(St.parseYmd(t.date).getTime())},${Y(t.total)}`).join(' ')}"/>` : '';
  const testMark = f.testDate && f.daysLeft > 0 ? `<line class="td" x1="${X(dEnd)}" x2="${X(dEnd)}" y1="${padT}" y2="${Hh - padB}"/><text x="${X(dEnd)}" y="${Hh - 8}" text-anchor="end">test day</text>` : '';
  return `<svg class="otchart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Your full test scores${f.proj ? ' and the forecast to test day' : ''}">${grid.join('')}${band}${tgt}${line}${dots}${nowMark}${testMark}<text x="${padL}" y="${Hh - 8}">${St.fmtDate(pts[0].date, { month: 'short', day: 'numeric' })}</text></svg>`;
}

/* =================== DIFFICULTY PATH: what level the plan uses now, and when it should step up =================== */
const LV = ['Easy', 'Easy to medium', 'Medium to hard', 'Hard'];
function pathCard(full){
  const p = St.state.plan; if (!p) return '';
  const left = St.daysBetween(new Date(), St.parseYmd(p.testDate)); if (left < 5) return '';
  const log = Ad.track(), g = Ad.growth(), when = w => St.fmtDate(St.ymd(St.addDays(new Date(), Math.round(w * 7))), { month: 'short', day: 'numeric' });
  const row = (sec, name) => { const P2 = Ad.path(sec), end = Math.max(.5, P2.end);
    const seg = P2.steps.map((x, i) => { const to = P2.steps[i + 1] ? P2.steps[i + 1].week : end, w = 100 * (to - x.week) / end; return `<i class="lv${x.band}" style="width:${w.toFixed(1)}%" title="${LV[x.band]}">${w > 24 ? `<span>${LV[x.band]}</span>` : ''}</i>`; }).join('');
    return `<div class="pth"><b>${name}</b><div class="pthbar">${seg}</div><p>Now: <b>${LV[P2.steps[0].band].toLowerCase()}</b>${P2.steps.slice(1).map(x => ` · around ${when(x.week)}: <b>${LV[x.band].toLowerCase()}</b>`).join('')}${P2.steps.length === 1 ? P2.steps[0].band === 3 ? ', the top level' : ' until your results go up' : ''}</p></div>`; };
  const gain = Math.round(g.RW + g.Math), ch = log.slice(0, full ? 8 : 3), K = k => (St.SHORT[k] || k);
  return `<section class="card pathcard"><h2>How hard your questions will be</h2>
    ${row('RW', 'Reading and Writing')}${row('Math', 'Math')}
    <p class="muted small">Today's level comes from your results. The later dates are a forecast: they assume you improve about ${gain} points a week${p.target ? ' toward your target' : ''}. Do better and harder questions come sooner. If a level is too hard, it steps back down.</p>
    ${ch.length ? `<h3>What has changed so far</h3><ul class="plain-list lvlog">${ch.map(x => `<li><b>${esc(K(x.k))}</b> ${x.to > x.from ? 'moved up' : 'stepped back'}: ${LV[x.from].toLowerCase()} → <b>${LV[x.to].toLowerCase()}</b> <span class="muted small">${St.fmtDate(x.d, { month: 'short', day: 'numeric' })}</span></li>`).join('')}</ul>` : ''}
    ${full ? '' : '<p class="small"><a href="#/learn/plan">How your plan works, and why each task is there →</a></p>'}</section>`;
}
/* the one-line version, for Today */
function levelLine(){
  const p = St.state.plan; if (!p) return '';
  const left = St.daysBetween(new Date(), St.parseYmd(p.testDate)); if (left < 0) return '';
  const R = Ad.path('RW').steps, M = Ad.path('Math').steps, low = b => LV[b].toLowerCase();
  const next = [R[1] && { w: R[1].week, t: 'reading and writing' }, M[1] && { w: M[1].week, t: 'math' }].filter(Boolean).sort((a, b) => a.w - b.w)[0];
  const last = Ad.track()[0], fresh = last && St.daysBetween(St.parseYmd(String(last.d).slice(0, 10)), new Date()) <= 3 ? `<b>${esc(St.SHORT[last.k] || last.k)}</b> just ${last.to > last.from ? 'moved up' : 'stepped back'} to ${low(last.to)}. ` : '';
  return `<p class="levelline">${fresh}Your question level now: <b>${low(R[0].band)}</b> in Reading and Writing, <b>${low(M[0].band)}</b> in math.${next && left >= 5 ? ` Next step up: ${next.t}, around ${St.fmtDate(St.ymd(St.addDays(new Date(), Math.round(next.w * 7))), { month: 'short', day: 'numeric' })} if you keep improving.` : ''} <a href="#/learn/plan">How your plan works</a></p>`;
}
/* how a day's minutes split between the two sections */
function splitLine(tasks){
  const s = P.split(tasks); if (!s.R && !s.M) return '';
  const share = Ad.mathShare(), lean = share >= .56 ? 'Math is your weaker section, so it gets more time each week.' : share <= .44 ? 'Reading and Writing is your weaker section, so it gets more time each week.' : 'Over a week, both sections get about the same time.';
  return `<p class="splitline"><span class="sb" aria-hidden="true"><i class="r" style="flex:${s.R}"></i><i class="m" style="flex:${s.M}"></i></span><span>${[s.R ? `<b>${s.R} min</b> Reading and Writing` : '', s.M ? `<b>${s.M} min</b> math` : '', s.both ? `<b>${s.both} min</b> your misses` : ''].filter(Boolean).join(' · ')}</span> <span class="muted">${lean} <a href="#/learn/plan">Why?</a></span></p>`;
}

/* =================== REGISTRATION REMINDER (in local time) =================== */
function regReminder(p){
  const row = C.DATES.find(d => d[0] === p.testDate); if (!row) return '';
  if ((St.state.profile.registered || {})[p.testDate]) return '';
  const now = new Date(), reg = C.etDeadline(row[1]), late = C.etDeadline(row[2]), testD = St.fmtDate(p.testDate, { month: 'long', day: 'numeric' });
  if (now > late) return St.ymd() < p.testDate ? `<div class="regcard urgent"><div><b>Registration for the ${testD} SAT has closed.</b><p>If you're already registered, you're set. If not, <a href="#/learn/dates">pick another date</a> and edit your plan.</p></div><button class="btn sm ghost" data-act="registered" data-d="${p.testDate}">I'm registered</button></div>` : '';
  const isLate = now > reg, dl = isLate ? late : reg, days = Math.ceil((dl - now) / 864e5);
  if (days > 45) return '';
  return `<div class="regcard${days <= 7 ? ' urgent' : ''}"><div><b>${isLate ? 'Late registration' : 'Registration'} for your ${testD} SAT closes ${days <= 1 ? 'within a day' : `in ${days} days`}</b>
  <p>${C.inET() ? `11:59 pm on ${St.fmtDate(row[isLate ? 2 : 1], { weekday: 'short', month: 'short', day: 'numeric' })}` : `<b>${esc(C.fmtLocal(dl))}</b> your time · that's 11:59 pm US Eastern on ${St.fmtDate(row[isLate ? 2 : 1], { month: 'short', day: 'numeric' })}`}.${isLate ? ' Late registration costs extra.' : ` Late registration (extra fee) runs until ${St.fmtDate(row[2], { month: 'short', day: 'numeric' })}.`}</p></div>
  <div class="row"><a class="btn sm pri" href="${C.LINKS.register}" target="_blank" rel="noopener">Register ↗</a><button class="btn sm ghost" data-act="registered" data-d="${p.testDate}">I've registered</button></div></div>`;
}

/* =================== SHARE WITH A TUTOR =================== */
async function shareCode(nick){
  const st = St.state, sk = St.skillStats(), tot = St.totals(), p = st.plan, M = Ad.model(), f = Ad.forecast();
  if (!st.share.id) st.share.id = 's' + Math.random().toString(36).slice(2, 10);
  st.share.nick = nick; St.save();
  const days = []; for (let i = 13; i >= 0; i--) days.push(St.minutesOn(St.ymd(St.addDays(new Date(), -i))));
  // plan adherence, last 14 days (tasks due vs ticked)
  let due = 0, done = 0, skip = 0;
  if (p){ for (let i = 14; i >= 1; i--){ const ds = St.ymd(St.addDays(new Date(), -i)); if (ds < p.start) continue; const c = A.countDay(P.tasksFor(p, ds)); due += c.due; done += c.done; skip += c.skipped; } }
  const causes = {}; Object.values(st.miss).concat(st.manual).forEach(m => { if (m.status !== 'retired' && m.cause) causes[m.cause] = (causes[m.cause] || 0) + 1; });
  const as = st.tutor.assignment, offOpen = st.manual.filter(m => m.status !== 'retired');
  const offBy = {}; offOpen.forEach(m => { const k = m.k2 ? 'SEC' : m.k; if (k) offBy[k] = (offBy[k] || 0) + 1; });
  const obj = { v: 2, t: 'progress', sid: st.share.id, at: new Date().toISOString(), nick: String(nick || '').slice(0, 24),
    plan: p ? { d: p.testDate, l: p.level, g: p.target, m: p.minutes, s: p.start } : null,
    ft: f.now != null ? { now: f.now, rw: f.nowRw, m: f.nowMath, proj: f.proj, lo: f.lo, hi: f.hi, sl: f.slope != null ? Math.round(f.slope) : null, v: f.verdict, need: f.need } : null,
    adh: p ? [done, due, skip] : null, tot: [tot.n, tot.r, tot.sessions, Math.round(tot.sec / 60)], days,
    sk: Object.fromEntries(Object.entries(sk).map(([k, o]) => [k, [o.n, o.r, Math.round(o.sec / Math.max(1, o.n))]])),
    weak: Ad.top('RW', 3).map(o => o.k).concat(Ad.top('Math', 2).map(o => o.k)),
    pts: Ad.pointsBySkill().slice(0, 4).map(x => [x.k, Math.round(x.misses * 10) / 10, x.pts]),
    tests: st.tests.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8).map(t => [t.date, t.name || t.kind, +t.rw, +t.math]),
    off: offOpen.slice(0, 15).map(m => [m.source || '', m.sec || m.s || '', m.mod || 0, m.n || 0, m.k2 ? 'SEC' : m.k || '', m.cause || '', (m.reason || '').slice(0, 90)]), offBy,
    miss: { open: Ss.openMisses().length, retired: Object.values(st.miss).filter(m => m.status === 'retired').length + st.manual.filter(m => m.status === 'retired').length, causes },
    recent: Object.values(st.miss).filter(m => m.status === 'open').sort((a, b) => String(b.last).localeCompare(String(a.last))).slice(0, 6).map(m => [m.k, m.cause || '', (m.reason || '').slice(0, 90)]),
    as: as ? { id: as.id, done: as.tasks.filter((t, i) => st.done['as:' + as.id + ':' + i]).length, total: as.tasks.length } : null,
    streak: St.streak(), words: Object.values(st.words).filter(w => w.st === 'known').length };
  void M;
  return 'SS2-' + await St.pack(obj);
}
R.share = () => {
  A.setTitle('Share with your tutor');
  const st = St.state, as = st.tutor.assignment;
  return `<section class="page narrow"><h1>Share with your tutor</h1>
  <p class="lede">Working with a tutor (on Schoolhouse.world, at school, anywhere)? Send them a link and they'll see your progress on their tutor dashboard: your plan, whether you're on track, your weakest skills, the questions you missed and why, and how many of your daily tasks you've done.</p>
  <section class="card"><h2>1. A name your tutor will recognize <small class="muted">(optional)</small></h2>
  <label>Nickname or initials <input id="shNick" maxlength="24" value="${esc(st.share.nick || '')}" placeholder="e.g. Sam R."></label>
  <p class="muted small">No email, phone number or account. Nothing is sent anywhere until you send the link yourself.</p></section>
  <section class="card"><h2>2. Make your link</h2><button class="btn pri big" data-act="shmake">Make my share link</button><div id="shOut"></div>
  <p class="muted small">The link is a snapshot of right now. Send a new one whenever you want your tutor to see your latest progress: it replaces the old snapshot on their dashboard instead of adding a second copy.</p></section>
  <section class="card"><h2>Got a plan from your tutor?</h2>${as ? `<p>You have one: <b>${esc(as.title || 'From your tutor')}</b>, ${plural(as.tasks.length, 'task')}, starting ${St.fmtDate(as.start)}. Its tasks show up on <a href="#/today">Today</a>.</p>` : '<p>Just open the plan link they send you. Its tasks get added to your Today page, day by day.</p>'}</section>
  <details><summary>What exactly is in the link?</summary><p>Your test date, target and daily minutes; your logged scores and the on-track forecast; accuracy and speed by skill; your open misses (skill, the reason you wrote, and for official tests the test, module and question number); how many plan tasks you ticked or skipped in the last 14 days; minutes practiced per day; your streak. Not included: anything you didn't log here, your answers to practice questions, or any personal details beyond the nickname you type.</p></details></section>`;
};
async function makeShare(){
  const nick = (($('#shNick') || {}).value || '').trim();
  const code = await shareCode(nick);
  const url = location.href.split('#')[0] + '#/tutor?add=' + code;
  const out = $('#shOut'); if (!out) return;
  out.innerHTML = `<div class="callout"><p><b>Your link is ready.</b> Send it to your tutor in your tutoring platform's chat or by message.</p><textarea class="copybox" readonly rows="3">${esc(url)}</textarea>
  <div class="row"><button class="btn pri" data-copytext="${esc(url)}">Copy link</button>${navigator.share ? '<button class="btn ghost" data-act="shnative">Share…</button>' : ''}<button class="btn ghost" data-copytext="${esc(code)}">Copy as a code instead</button></div></div>`;
  out.dataset.url = url;
}

/* =================== TUTOR DASHBOARD =================== */
async function decode(code){ const o = await St.unpack(String(code).replace(/^[A-Z]{2}\d-/, '')); if (o.t !== 'progress') throw new Error('That isn\'t a progress link or code.'); return o; }
/* add or update a student from a link or code; returns the entry */
async function addStudent(code){
  const o = await decode(code), list = St.state.tutor.students;
  const key = o.sid || ('n:' + (o.nick || 'Student'));
  const i = list.findIndex(s => (s.sid || ('n:' + (s.label || 'Student'))) === key);
  const rec = { sid: o.sid || null, label: o.nick || (i >= 0 ? list[i].label : 'Student ' + (list.length + 1)), code, at: o.at, data: o, added: i >= 0 ? list[i].added || o.at : new Date().toISOString() };
  if (i >= 0) list[i] = rec; else list.unshift(rec);
  St.save();
  return { rec, updated: i >= 0 };
}
function dashboard(){
  const list = St.state.tutor.students;
  // older saved entries only hold the code: decode them once, then redraw
  const pending = list.filter(s => !s.data && s.code);
  if (pending.length) Promise.all(pending.map(s => decode(s.code).then(o => { s.data = o; s.sid = s.sid || o.sid || null; }).catch(() => { s.data = { bad: true }; }))).then(() => { St.save(); if (location.hash.startsWith('#/tutor')) A.route(); });
  const ready = list.filter(s => s.data && !s.data.bad).sort((a, b) => String((a.data.plan || {}).d || '9').localeCompare(String((b.data.plan || {}).d || '9')));
  const card = s => {
    const o = s.data, age = St.daysBetween(new Date(o.at), new Date()), left = o.plan ? St.daysBetween(new Date(), St.parseYmd(o.plan.d)) : null;
    const [vt, cls] = o.ft ? (VERDICT[o.ft.v] || VERDICT.none) : ['No scores yet', ''];
    const mins7 = (o.days || []).slice(-7).reduce((a, b) => a + b, 0);
    const adh = o.adh && o.adh[1] ? Math.round(100 * o.adh[0] / o.adh[1]) : null;
    return `<article class="stu" data-sid="${esc(s.sid || s.label)}"><header><h3>${esc(s.label)}</h3><span class="muted small">${age <= 0 ? 'updated today' : `updated ${plural(age, 'day')} ago`}${age >= 7 ? ' <span class="pill warn">ask for a new link</span>' : ''}</span></header>
    <div class="stu-k"><div><b>${left != null ? (left >= 0 ? left : '—') : '—'}</b><span>${o.plan ? `days to ${St.fmtDate(o.plan.d, { month: 'short', day: 'numeric' })}` : 'no plan'}</span></div>
    <div><b>${o.ft ? o.ft.now : '—'}</b><span>${o.plan && o.plan.g ? `now · target ${o.plan.g}` : 'score now'}</span></div>
    <div><b>${adh != null ? adh + '%' : '—'}</b><span>tasks done, 14 days</span></div><div><b>${mins7}</b><span>min, last 7 days</span></div></div>
    <p>${o.ft ? `<b class="pill ${cls}">${vt}</b> ` : ''}${(o.weak || []).length ? `Weakest: ${o.weak.slice(0, 3).map(k => `<span class="pill">${esc(SKILL_LABEL(k))}</span>`).join(' ')}` : ''}${o.offBy && Object.keys(o.offBy).length ? ` · ${plural(Object.values(o.offBy).reduce((a, b) => a + b, 0), 'official miss', 'official misses')} open` : ''}</p>
    <div class="row"><button class="btn sm pri" data-act="tdopen" data-sid="${esc(s.sid || s.label)}">Open</button><button class="btn sm" data-act="tdplan" data-sid="${esc(s.sid || s.label)}">Make a plan for ${esc(s.label)}</button><button class="lnk" data-act="tddel" data-sid="${esc(s.sid || s.label)}">Remove</button></div>
    <div class="stu-detail" id="det-${esc(s.sid || s.label).replace(/[^\w-]/g, '_')}" hidden></div></article>`;
  };
  return `<section class="card tdash"><h2>Your students</h2>
  <p class="muted">Students send you a link from their <b>Share with your tutor</b> page. Opening it adds them here (a newer link replaces the older snapshot). Everything stays on this device.</p>
  ${ready.length ? `<div class="stus">${ready.map(card).join('')}</div>` : pending.length ? '<p>Loading…</p>' : '<p>No students yet.</p>'}
  <details ${ready.length ? '' : 'open'}><summary>Add a student by pasting their link or code</summary><textarea id="tdIn" rows="3" aria-label="Your student's link or code" placeholder="Paste the link or code your student sent"></textarea><button class="btn pri" data-act="tdadd">Add student</button><div id="tdMsg"></div></details></section>`;
}
function detail(o, sid){
  const sk = o.sk || {}, row = k => { const v = sk[k]; return `<div class="bar"><span>${esc(SHORT(k))}</span><i style="--w:${v && v[0] ? pct(v[1], v[0]) : 0}%" class="${v && v[0] ? (v[1] / v[0] >= .8 ? 'g' : v[1] / v[0] >= .6 ? 'm' : 'b') : ''}"></i><b>${v && v[0] ? `${pct(v[1], v[0])}% · ${v[0]}` : '—'}</b></div>`; };
  const note = St.state.tutor.notes[sid] || '';
  const mx = Math.max(30, ...(o.days || [1]));
  return `${o.plan ? `<p>Test <b>${St.fmtDate(o.plan.d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</b> · started at ${esc((P.LEVELS.find(l => l[0] === o.plan.l) || [])[1] || o.plan.l || '?')} · ${o.plan.m} min a day</p>` : '<p class="muted">No plan set.</p>'}
  ${o.ft ? `<p><b>On track:</b> now about ${o.ft.now} (${o.ft.rw} Reading and Writing, ${o.ft.m} Math)${o.ft.sl != null ? `, trend ${o.ft.sl >= 0 ? '+' : ''}${o.ft.sl} a week` : ''}${o.ft.lo ? `, heading for ${o.ft.lo}–${o.ft.hi}` : ''}${o.ft.need > 0 ? `; needs about +${o.ft.need} a week to reach the target` : ''}.</p>` : ''}
  ${(o.tests || []).length ? `<h4>Scores</h4><ul class="plain-list">${o.tests.map(t => `<li>${esc(t[0])} · ${esc(t[1])}: <b>${t[2] + t[3]}</b> (${t[2]} / ${t[3]})</li>`).join('')}</ul>` : ''}
  ${(o.pts || []).length ? `<h4>Where their next points are</h4><ul class="plain-list">${o.pts.map(([k, m, p2]) => `<li>${esc(SKILL_LABEL(k))}: about ${m} misses per test, worth roughly +${p2}</li>`).join('')}</ul>` : ''}
  <div class="spark">${(o.days || []).map(m => `<div title="${m} min"><i style="--h:${Math.round(100 * m / mx)}%"></i></div>`).join('')}</div><p class="muted small">Minutes practiced per day, last 14 days${o.adh ? ` · ${o.adh[0]} of ${o.adh[1]} plan tasks ticked${o.adh[2] ? ` (${o.adh[2]} more skipped on purpose)` : ''}` : ''}${o.streak ? ` · ${o.streak}-day streak` : ''}.</p>
  <div class="two"><div><h4>Reading and Writing</h4>${St.RW_ORDER.map(row).join('')}</div><div><h4>Math</h4>${St.MATH_DOMAINS.map(row).join('')}</div></div>
  ${(o.off || []).length ? `<h4>Official misses they logged</h4><div class="table-wrap"><table class="t"><thead><tr><th>Test</th><th>Where</th><th>Skill</th><th>Why (their words)</th></tr></thead><tbody>${o.off.map(r => `<tr><td>${esc(r[0])}</td><td>${r[2] ? `${r[1] === 'RW' ? 'Reading and Writing' : 'Math'}, module ${r[2]}, question ${r[3]}` : '—'}</td><td>${esc(SKILL_LABEL(r[4]))}</td><td>${esc([r[5], r[6]].filter(Boolean).join(': ') || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${(o.recent || []).length ? `<h4>Recent misses on this site</h4><ul class="plain-list">${o.recent.map(r => `<li>${esc(SHORT(r[0]) || '')}${r[1] ? ` [${esc(r[1])}]` : ''}${r[2] ? `: “${esc(r[2])}”` : ''}</li>`).join('')}</ul>` : ''}
  ${o.as ? `<p>Your assignment: <b>${o.as.done}/${o.as.total}</b> tasks ticked.</p>` : ''}
  <label>Your private notes <textarea data-tnote="${esc(sid)}" rows="2" placeholder="Only on this device">${esc(note)}</textarea></label>`;
}
/* a first draft of a week's plan for a student, built from their weakest skills (the tutor can edit it) */
function suggestFor(o){
  const rw = (o.weak || []).filter(k => !St.MATH_DOMAINS.includes(k)), m = (o.weak || []).filter(k => St.MATH_DOMAINS.includes(k));
  const r1 = rw[0] === 'SEC' ? 'Boundaries' : rw[0] || 'Words in Context', r2 = (rw[1] === 'SEC' ? 'Form, Structure, and Sense' : rw[1]) || 'Transitions', m1 = m[0] || 'Algebra';
  const sec = k => ['Boundaries', 'Form, Structure, and Sense'].includes(k);
  const rules = St.DATA.content.rules;
  const tasks = [
    { d: 0, type: 'gym:RW', pool: r1, n: 12, mode: 'check', text: '' },
    sec(r1) && rules[0] ? { d: 0, type: 'grammar', pool: rules[0].id, text: '' } : { d: 0, type: 'learn', pool: 'rw', text: '' },
    { d: 1, type: 'gym:Math', pool: m1, n: 10, mode: 'check', text: '' },
    { d: 2, type: 'comebacks', n: 10, text: '' },
    { d: 3, type: 'qb', pool: r2, n: 10, text: '' },
    { d: 4, type: 'gym:RW', pool: r2, n: 12, mode: 'check', text: '' },
    { d: 5, type: 'module:RW', text: '' }
  ];
  return { title: `This week: ${SKILL_LABEL(rw[0] || r1)} + ${SHORT(m1)}`, note: `Based on your progress link: your weakest areas right now are ${[rw[0], m1].filter(Boolean).map(SKILL_LABEL).join(' + ')}. One focused task a day.`, tasks };
}
async function tutorAdd(params){
  const box = $('#tdAddBox'); if (!box || !params.add) return;
  try {
    const o = await decode(params.add), list = St.state.tutor.students, exists = list.find(s => o.sid && s.sid === o.sid);
    box.innerHTML = `<div class="callout"><p><b>${esc(o.nick || 'A student')}</b> shared a progress snapshot from ${new Date(o.at).toLocaleString()}.${exists ? ' You already have this student: adding replaces their older snapshot.' : ''}</p><div class="row"><button class="btn pri" data-act="tdaddlink">${exists ? 'Update' : 'Add to my students'}</button><a class="btn ghost" href="#/tutor">Not now</a></div></div>`;
    box.dataset.code = params.add;
  } catch(e){ box.innerHTML = `<p class="bad">${esc(e.message || 'That link doesn\'t work. Ask your student to make a new one.')}</p>`; }
}

/* =================== CALENDAR FILE (.ics) =================== */
function icsFile(){
  const p = St.state.plan; if (!p) return;
  const I = P.info(p), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The SAT Simplified//Plan//EN', 'CALSCALE:GREGORIAN'];
  const day = (ymd, title, desc) => { const d = ymd.replace(/-/g, ''), n = St.ymd(St.addDays(St.parseYmd(ymd), 1)).replace(/-/g, ''); lines.push('BEGIN:VEVENT', `UID:${d}-${title.replace(/\W/g, '').slice(0, 20)}@sat-simplified`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${n}`, `SUMMARY:${title}`, `DESCRIPTION:${(desc || '').replace(/[,;]/g, ' ')}`, 'END:VEVENT'); };
  day(p.testDate, 'SAT test day', 'Good luck. Bring your ID and your charged device.');
  for (const f of I.fullTests) if (!f.past) day(f.ymd, f.src === 'bluebook' ? `Full practice test: Bluebook Practice Test ${f.bb}` : 'Full practice test', St.testLen().replace(/^a/, 'A') + '. Log it on the site afterward.');
  if (I.dress) day(I.dress, 'Dress rehearsal (full practice test)', 'Same time of day as the real test.');
  const row = C.DATES.find(d => d[0] === p.testDate);
  if (row) for (const [ymd, t] of [[row[1], 'SAT registration deadline'], [row[2], 'SAT late registration deadline']]){ const dt = C.etDeadline(ymd).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; lines.push('BEGIN:VEVENT', `UID:${ymd}-${t.replace(/\W/g, '')}@sat-simplified`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART:${dt}`, `DTEND:${dt}`, `SUMMARY:${t} (11:59 pm US Eastern)`, 'END:VEVENT'); }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'sat-plan.ics'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  A.toast('Calendar file downloaded. Open it to add the dates to your calendar.');
}

/* =================== MOVING TO A NEW ADDRESS =================== */
R.move = (parts, params) => {
  A.setTitle('Bring your progress');
  if (!params.d) return `<section class="page narrow"><h1>Bring your progress</h1><p>This link is missing its data. Go back to the old site and press "Move my progress" again.</p></section>`;
  St.unpack(params.d).then(obj => { try { history.replaceState(null, '', location.pathname + '#/move'); } catch(e){} window.App2.confirmRestore(obj); }).catch(() => { const b = $('#mvMsg'); if (b) b.innerHTML = '<p class="bad">That link didn\'t work. Go back to the old site and try again, or copy a backup code from its My data page.</p>'; });
  return `<section class="page narrow"><h1>Bring your progress</h1><div id="mvMsg"><p>Reading your data…</p></div></section>`;
};
function moveBanner(){
  const to = window.SITE.MOVE_TO; if (!to || document.getElementById('moveBar') || location.href.startsWith(to)) return;
  const bar = document.createElement('div'); bar.id = 'moveBar'; bar.className = 'movebar';
  bar.innerHTML = `<span>This site has a new address. Bring your progress with one tap.</span><button class="btn sm pri" data-act="movego">Move my progress</button>`;
  document.body.insertBefore(bar, document.body.firstChild);
}

/* =================== WEEK SUMMARY (Progress) =================== */
function weekSummary(){
  const st = St.state, now = new Date();
  const span = (from, to) => { let q = 0, r = 0, sec = 0, tasks = 0, fixed = 0;
    for (const a of st.attempts){ const t = new Date(a.at); if (t < from || t >= to) continue; sec += a.sec || 0; for (const it of a.items) if (it.c != null){ q++; if (it.ok) r++; } }
    for (const v of Object.values(st.done)){ if (v && v.via) continue; const t = new Date(v && v.at ? v.at : v); if (t >= from && t < to) tasks++; }
    for (const m of Object.values(st.miss).concat(st.manual)) if (m.retiredAt){ const t = new Date(m.retiredAt); if (t >= from && t < to) fixed++; }
    return { q, acc: q ? Math.round(100 * r / q) : null, mins: Math.round(sec / 60), tasks, fixed }; };
  const d7 = St.addDays(now, -7), d14 = St.addDays(now, -14), a = span(d7, now), b = span(d14, d7);
  if (!a.q && !b.q && !a.tasks && !b.tasks) return '';
  const diff = (x, y, unit = '') => x == null || y == null ? '' : x === y ? '' : `<small class="${x > y ? 'up' : 'down'}">${x > y ? '▲' : '▼'} ${Math.abs(x - y)}${unit}</small>`;
  return `<h2>This week vs last week</h2><div class="stats wk"><div><b>${a.mins}</b><span>minutes ${diff(a.mins, b.mins)}</span></div><div><b>${a.q}</b><span>questions ${diff(a.q, b.q)}</span></div><div><b>${a.acc != null ? a.acc + '%' : '—'}</b><span>right ${diff(a.acc, b.acc, ' pts')}</span></div><div><b>${a.tasks}</b><span>plan tasks done ${diff(a.tasks, b.tasks)}</span></div><div><b>${a.fixed}</b><span>misses fixed ${diff(a.fixed, b.fixed)}</span></div></div>`;
}

/* =================== THE WEEKLY RECAP (Today, once a week) =================== */
function recap(){
  const st = St.state, now = new Date(), d7 = St.addDays(now, -7), d14 = St.addDays(now, -14);
  const wk = (from, to) => { const k = {}; let q = 0, r = 0, sec = 0; const days = new Set();
    for (const a of st.attempts){ const t = new Date(a.at); if (t < from || t >= to) continue; sec += a.sec || 0; days.add(St.ymd(t)); for (const it of a.items){ if (it.c == null && !it.b) continue; q++; if (it.ok) r++; if (!it.k || !SHORT(it.k)) continue; const o = k[it.k] || (k[it.k] = { n: 0, r: 0 }); o.n++; if (it.ok) o.r++; } }
    let tasks = 0; for (const v of Object.values(st.done)){ if (v && v.via) continue; const t = new Date(v && v.at ? v.at : v); if (t >= from && t < to){ tasks++; days.add(St.ymd(t)); } }
    let fixed = 0; for (const m of Object.values(st.miss).concat(st.manual)) if (m.retiredAt){ const t = new Date(m.retiredAt); if (t >= from && t < to) fixed++; }
    return { k, q, r, mins: Math.round(sec / 60), days: days.size, tasks, fixed }; };
  const a = wk(d7, now), b = wk(d14, d7), known = Object.keys(a.k).filter(k => St.RW_ORDER.includes(k) || St.MATH_DOMAINS.includes(k));
  const acc = o => o.r / o.n;
  const up = known.filter(k => a.k[k].n >= 4 && b.k[k] && b.k[k].n >= 4 && acc(a.k[k]) - acc(b.k[k]) >= .08).sort((x, y) => (acc(a.k[y]) - acc(b.k[y])) - (acc(a.k[x]) - acc(b.k[x])))[0];
  const best = known.filter(k => a.k[k].n >= 5 && acc(a.k[k]) >= .8).sort((x, y) => acc(a.k[y]) - acc(a.k[x]))[0];
  const top = Ad.top('RW', 1).concat(Ad.top('Math', 1)).sort((x, y) => y.weak * Ad.PER_TEST[y.sec] - x.weak * Ad.PER_TEST[x.sec])[0];
  return { a, b, up, best, focus: top };
}
function recapCard(){
  const st = St.state, last = st.meta.recapAt, today = St.ymd();
  if (last && last !== today && St.daysBetween(St.parseYmd(last), new Date()) < 7) return '';
  if (last === today) return '';
  const first = st.attempts.length ? st.attempts[st.attempts.length - 1].at : null;
  if (!first || St.daysBetween(new Date(first), new Date()) < 7) return '';
  const { a, b, up, best, focus } = recap(); if (a.q < 10) return '';
  const p = o => Math.round(100 * o.r / o.n), k = focus.k, les = window.Lessons ? window.Lessons.forSkill(k) : null;
  return `<details class="recap"><summary><b>Your week is in</b><span>${a.q} questions over ${plural(a.days, 'day')}. See what moved and what to focus on next.</span></summary>
  <ul class="plain-list"><li><b>What you did:</b> ${plural(a.q, 'question')}, ${a.mins} minutes${a.tasks ? `, ${plural(a.tasks, 'plan task')}` : ''}${a.fixed ? `, ${plural(a.fixed, 'old miss', 'old misses')} fixed for good` : ''}.${b.q ? ` The week before: ${b.q} questions.` : ''}</li>
  ${up ? `<li><b>Getting better:</b> ${esc(SHORT(up))}, from ${p(b.k[up])}% to ${p(a.k[up])}% right.</li>` : best ? `<li><b>Strongest:</b> ${esc(SHORT(best))}, ${p(a.k[best])}% right.</li>` : ''}
  <li><b>Still leaking:</b> ${esc(SHORT(k))}${a.k[k] && a.k[k].n >= 3 ? `, ${p(a.k[k])}% right this week` : ''}. It's worth the most points for you right now.</li></ul>
  <div class="row"><button class="btn sm pri" data-act="recapfocus" data-k="${esc(k)}">Make it my focus for the week</button>${les ? `<a class="btn sm" href="#/lesson/${les.id}">Lesson (${les.m} min)</a>` : ''}<button class="btn sm ghost" data-act="recapok">Got it</button></div></details>`;
}

/* =================== SHARE YOUR RESULT (optional Google Form) =================== */
function resultCard(){
  const S2 = window.SITE, url = S2.RESULT_URL; if (!url) return '';
  const st = St.state, tests = st.tests.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!tests.length) return '';
  const F = S2.RESULT_FIELDS || {}, first = tests[0], last = tests[tests.length - 1];
  const weeks = Math.max(1, Math.round(St.daysBetween(new Date(st.created), new Date()) / 7));
  const vals = { start: (+first.rw) + (+first.math), latest: (+last.rw) + (+last.math), latestKind: last.kind, weeks, tests: tests.length };
  const q = Object.entries(F).filter(([k, v]) => v && vals[k] != null).map(([k, v]) => encodeURIComponent(v) + '=' + encodeURIComponent(vals[k])).join('&');
  const link = url + (q ? (url.includes('?') ? '&' : '?') + 'usp=pp_url&' + q : '');
  return `<section class="card resultcard"><h2>Share your result <small class="muted">(optional)</small></h2><p>Did the site help? A short anonymous form tells us how it went, so the site can get better for the next person. Your first and latest scores are filled in for you; change anything you like before you send it.</p><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Open the form ↗</a></section>`;
}

/* =================== actions =================== */
function act(name, el){
  if (name === 'recapfocus' || name === 'recapok'){ const st = St.state; st.meta.recapAt = St.ymd(); if (name === 'recapfocus'){ st.focus = { k: el.dataset.k, until: St.ymd(St.addDays(new Date(), 7)) }; Ad.invalidate(); A.toast(`Your plan leans toward ${SHORT(el.dataset.k)} this week, starting tomorrow.`); } St.save(); A.route(); return true; }
  if (name === 'lgtest'){ if (lg && !lg.saved) readLogInputs(); const t = el.dataset.t; if (!lg || lg.test !== t){ const keep = lg && !lg.saved ? { rw: lg.rw, math: lg.math, date: lg.date } : {}; lg = Object.assign(newLog(t), keep); } try { history.replaceState(null, '', '#/log?t=' + t); } catch(e){} A.route(); return true; }
  if (name === 'lgq'){ readLogInputs(); const id = el.dataset.m + ':' + el.dataset.q; if (lg.picks[id]) delete lg.picks[id]; else lg.picks[id] = { k: el.dataset.m.startsWith('RW') ? guessRW(+el.dataset.q) : 'Math', cause: '' }; const y = window.scrollY; A.route(); window.scrollTo(0, y); return true; }
  if (name === 'lgplus' || name === 'lgminus'){ readLogInputs(); const k = el.dataset.k; lg.counts[k] = Math.max(0, (lg.counts[k] || 0) + (name === 'lgplus' ? 1 : -1)); const y = window.scrollY; A.route(); window.scrollTo(0, y); return true; }
  if (name === 'lgsave'){ saveLog(); return true; }
  if (name === 'lgclear'){ const t = lg.test; St.draft.drop('log'); lg = newLog(t); A.route(); return true; }
  if (name === 'lgnew'){ lg = newLog(null); try { history.replaceState(null, '', '#/log'); } catch(e){} A.route(); return true; }
  if (name === 'progresscode'){ location.hash = '#/share'; return true; }
  if (name === 'shmake'){ makeShare(); return true; }
  if (name === 'shnative'){ const url = ($('#shOut') || {}).dataset.url; if (url && navigator.share) navigator.share({ title: 'My SAT progress', url }).catch(() => {}); return true; }
  if (name === 'tdadd'){ const v = (($('#tdIn') || {}).value || '').trim(); if (!v) { A.toast('Paste the link or code first.'); return true; } addStudent(v.replace(/^.*[?&]add=/, '')).then(({ rec, updated }) => { A.toast(updated ? `Updated ${rec.label}.` : `Added ${rec.label}.`); A.route(); }).catch(e => { const m = $('#tdMsg'); if (m) m.innerHTML = `<p class="bad">${esc(e.message || 'That didn\'t work.')}</p>`; }); return true; }
  if (name === 'tdaddlink'){ const code = ($('#tdAddBox') || {}).dataset.code; if (code) addStudent(code).then(({ rec, updated }) => { A.toast(updated ? `Updated ${rec.label}.` : `Added ${rec.label}.`); location.hash = '#/tutor'; }); return true; }
  if (name === 'tdopen'){ const s = findStu(el.dataset.sid); const box = document.getElementById('det-' + el.dataset.sid.replace(/[^\w-]/g, '_')); if (s && box){ const art = box.closest('.stu'); if (box.hidden){ box.innerHTML = detail(s.data, el.dataset.sid); box.hidden = false; el.textContent = 'Close'; art.classList.add('wide'); } else { box.hidden = true; el.textContent = 'Open'; art.classList.remove('wide'); } } return true; }
  if (name === 'tdplan'){ const s = findStu(el.dataset.sid); if (s && window.App2.prefillDraft){ window.App2.prefillDraft(Object.assign(suggestFor(s.data), { forName: s.label })); A.route(); setTimeout(() => { const t = $('#planLinkCard'); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 60); A.toast(`Drafted a week for ${s.label} from their weakest skills. Edit anything, then make the link.`); } return true; }
  if (name === 'tddel'){ const s = findStu(el.dataset.sid); if (!s) return true; A.modal(`Remove ${esc(s.label)}?`, '<p>Their snapshot and your notes about them are deleted from this device. They can send you a new link any time.</p><div class="row"><button class="btn danger" data-m="yes">Remove</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ St.state.tutor.students = St.state.tutor.students.filter(x => x !== s); delete St.state.tutor.notes[el.dataset.sid]; St.save(); A.route(); } }); return true; }
  if (name === 'ics'){ icsFile(); return true; }
  if (name === 'movego'){ St.pack(St.full()).then(code => { location.href = window.SITE.MOVE_TO.replace(/#.*$/, '') + '#/move?d=' + code; }); return true; }
  return false;
}
const findStu = sid => St.state.tutor.students.find(s => (s.sid || s.label) === sid);
document.addEventListener('change', e => {
  const k = e.target.closest('[data-lgk]'); if (k && lg && lg.picks[k.dataset.lgk]){ lg.picks[k.dataset.lgk].k = k.value; keepLog(); return; }
  const w = e.target.closest('[data-lgw]'); if (w && lg && lg.picks[w.dataset.lgw]){ lg.picks[w.dataset.lgw].cause = w.value; keepLog(); return; }
});
document.addEventListener('input', e => {
  if (/^lg(Rw|Math|Date)$/.test(e.target.id) && lg && !lg.saved){ readLogInputs(); keepLog(); }
  const n = e.target.closest('[data-tnote]'); if (n){ St.state.tutor.notes[n.dataset.tnote] = n.value; St.save(); }
});
H.tutor = () => { const m = /[?&]add=([^&]+)/.exec(location.hash); if (m) tutorAdd({ add: decodeURIComponent(m[1]) }); };
window.addEventListener('load', moveBanner); if (document.readyState === 'complete') setTimeout(moveBanner, 0);

window.App3 = { pathCard, levelLine, splitLine, recapCard, act, onTrack, regReminder, dashboard, weekSummary, resultCard, shareCode, guessRW, suggestFor };
})();
