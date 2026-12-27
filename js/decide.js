/* decide.js — the Decide page (#/decide): keep this score, or take the SAT again?
   The student's score, the score that would make a retake worth it, the realistic odds, their colleges, the dates that still fit, five honest
   questions, then a read of all of it and their own decision. Saved in state.decide; nothing is sent anywhere.
   The odds use College Board's own score ranges: about 40 points either way on the total, about 30 on a section. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, C = window.Content, A = window.App;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = S.esc, R = A.ROUTES, H = A.afterHooks, plural = A.plural;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r10 = x => Math.round(x / 10) * 10;
const inSec = v => { const n = +v; return n >= 200 && n <= 800 ? r10(n) : null; }, inTot = v => { const n = +v; return n >= 400 && n <= 1600 ? r10(n) : null; };

/* five questions; each answer pushes toward a retake (+) or toward keeping the score (−), with the reason that's shown */
const QS = [
  ['day', 'How did test day go, compared with your practice?', [['worse', 'Worse. Something went wrong', 1, 'Test day went worse than your practice, so there may be points you already have.'], ['same', 'About the same', 0, ''], ['better', 'Better than usual', -1, 'It went better than usual, and a second try may not.']]],
  ['how', 'What would you do differently this time?', [['plan', 'Work on specific weak spots', 1, 'You know what to fix, and that\'s what moves a score.'], ['more', 'Practice some more', 0, ''], ['nothing', 'Nothing really, just try again', -1.5, 'Trying again without changing how you study mostly gives the same score, plus or minus luck.']]],
  ['cost', 'What would the study time take away from?', [['none', 'Nothing important', .5, 'The time costs you little.'], ['some', 'A bit of everything', -.5, ''], ['lots', 'Something that matters a lot', -1.5, 'The time would come out of something that matters. That may do more for you, and for your applications, than a few more points.']]],
  ['feel', 'How do you feel about taking it again?', [['fine', 'Fine with it', .25, ''], ['meh', 'A little stressed', -.25, ''], ['dread', 'I\'d dread it', -1.25, 'You\'d dread it. That\'s a real cost, not an excuse.']]],
  ['bother', 'A month from now, will this score still bother you?', [['yes', 'Yes', .75, 'This score would keep bothering you.'], ['little', 'A little', 0, ''], ['no', 'No', -.75, 'You\'d be at peace with this score in a month.']]]
];

/* what's known: typed here first, otherwise read from the Scores page */
function official(){ return St.state.tests.filter(t => t.kind === 'Official SAT' && inSec(t.rw) && inSec(t.math)); }
function practiceAvg(){ const l = St.state.tests.filter(t => /Bluebook practice/.test(t.kind || '') && +t.rw && +t.math).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-3); return l.length ? { v: r10(l.reduce((s, t) => s + +t.rw + +t.math, 0) / l.length), n: l.length } : null; }
function get(){
  const d = St.state.decide; if (d) return d;
  const o = St.state.stop || {};                                     // answers from the retake guide this page replaced
  return { have: null, rw: '', math: '', sit: o.sittings || '', avg: o.avg || '', worth: '', stop: o.stopScore || '', gain: 20, sup: o.superscore || '', cols: o.p25 || o.p75 ? [{ n: '', lo: o.p25 || '', hi: o.p75 || '' }] : [], due: '', a: o.cost === 'lots' ? { cost: 'lots' } : {}, choice: '', why: '', date: '', rule: '' };
}
function facts(d = get()){
  const off = official(), pa = practiceAvg();
  const rw = inSec(d.rw) || (off.length ? Math.max(...off.map(t => +t.rw)) : null), math = inSec(d.math) || (off.length ? Math.max(...off.map(t => +t.math)) : null);
  const sit = d.sit !== '' && d.sit != null ? clamp(Math.round(+d.sit), 0, 12) : off.length || null, avg = inTot(d.avg) || (pa ? pa.v : null);
  const p = St.state.plan, have = d.have ? d.have === 'yes' : !!(rw && math) || !(p && p.testDate >= St.ymd());      // a plan for a test that hasn't happened yet: start with the stop score
  return { rw, math, total: rw && math ? rw + math : null, sit, avg, have, offN: off.length, paN: pa ? pa.n : 0, fromScores: !inSec(d.rw) && !!off.length };
}
/* the chance of every new best total after one more sitting. Each section lands around the student's level (halfway between this score and
   the practice average, plus what studying adds) with the spread College Board reports. sup: the better of the two sittings counts, section by section. */
function odds(f, gain, sup){
  const lvl = f.avg ? (f.total + f.avg) / 2 : f.total, shift = (lvl - f.total) / 2 + gain / 2, sd = f.avg ? 30 : 33;
  const cdf = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  const sec = v => { const m = v + shift, out = []; for (let s = 200; s <= 800; s += 10) out.push([s, (s === 800 ? 1 : cdf((s + 5 - m) / sd)) - (s === 200 ? 0 : cdf((s - 5 - m) / sd))]); return out; };
  const a = sec(f.rw), b = sec(f.math), by = {};
  for (const [x, p] of a) for (const [y, q] of b){ const t = sup ? Math.max(x, f.rw) + Math.max(y, f.math) : Math.max(f.total, x + y); by[t] = (by[t] || 0) + p * q; }
  return { by, atLeast: t => Object.entries(by).reduce((s, [k, p]) => s + (+k >= t ? p : 0), 0), mean: Object.entries(by).reduce((s, [k, p]) => s + k * p, 0) };
}
const say = p => p >= .97 ? 'almost certain' : p >= .85 ? 'about 9 in 10' : p >= .7 ? 'about 3 in 4' : p >= .58 ? 'about 2 in 3' : p >= .42 ? 'about even' : p >= .29 ? 'about 1 in 3' : p >= .22 ? 'about 1 in 4' : p >= .15 ? 'about 1 in 5' : p >= .07 ? 'about 1 in 10' : p >= .03 ? 'about 1 in 20' : 'less than 1 in 30';
const isSup = d => d.sup !== 'no';

/* ---- reading it all together ---- */
function verdict(d, f){
  const up = [], down = []; let s = 0, n = 0;
  const add = (v, t) => { s += v; if (t && v) (v > 0 ? up : down).push(t); };
  if (f.total >= 1600) return { max: true, up, down, s: -9, n: 9 };
  if (d.worth === 'none'){ n++; add(-3, 'You said no score would be worth taking it again.'); }
  else if (inTot(d.worth) && +d.worth > f.total){ n++; const p = odds(f, +d.gain || 0, isSup(d)).atLeast(+d.worth), t = `The odds of reaching ${d.worth}, the score that would make it worth it, are ${say(p)}.`; add(p >= .58 ? 2 : p >= .42 ? 1 : p >= .28 ? 0 : p >= .15 ? -1 : -2, t); }
  const stop = inTot(d.stop); if (stop){ n++; if (f.total >= stop) add(-2.5, `You've reached the stop score you set (${stop}). You chose it with a calm head.`); else add(.75, `You're ${stop - f.total} points under the stop score you set (${stop}).`); }
  const cs = cols(d); if (cs.length){ n++; const lo = cs.filter(c => f.total < c.lo), hi = cs.filter(c => f.total >= c.hi), nm = l => l.map(c => c.n || 'a college on your list').join(', ');
    if (lo.length) add(lo.length === cs.length ? 2.5 : 1.25, `Your score is below the middle half of students at ${nm(lo)}.`);
    if (hi.length === cs.length) add(-3, `You're at or above the top of the usual range at ${cs.length === 1 ? nm(cs) : 'every college on your list'}. More points change little there.`);
    else if (hi.length) add(-.5, ''); if (!lo.length && hi.length < cs.length) add(-.25, 'Your score already sits inside the usual range at your colleges, so a higher one is an upgrade, not a rescue.'); }
  if (f.avg){ n++; if (f.avg >= f.total + 30) add(1.75, `Your practice average (${f.avg}) is well above this score, so this sitting was probably below your level.`); else if (f.avg <= f.total - 20) add(-1.5, `This score is above your practice average (${f.avg}). Another try would more likely land lower than higher.`); else add(-.75, `This score matches your practice average (${f.avg}), so it's your real level right now. It moves if your studying changes, not by itself.`); }
  if (f.sit >= 3){ add(-1.5, `You've taken it ${f.sit} times. Gains usually shrink with each try.`); } else if (f.sit === 1){ add(.5, 'You\'ve taken it once. College Board says most students score higher the second time.'); }
  for (const [k, , opts] of QS){ const o = opts.find(x => x[0] === (d.a || {})[k]); if (o){ n++; add(o[2], o[3]); } }
  let late = false;
  if (d.due){ const l = dateRows(d).filter(x => x.fit !== 'late'); n++; if (!l.length){ late = true; add(-6, 'No SAT date gets your scores there before your deadline.'); } }
  return { s, n, up, down, late, v: late || s <= -1.75 ? 'keep' : s >= 1.75 ? 'retake' : 'close' };
}
const cols = d => (d.cols || []).map(c => ({ n: String(c.n || '').trim(), lo: inTot(c.lo), hi: inTot(c.hi) })).filter(c => c.lo && c.hi && c.hi > c.lo);
/* scores have been coming out 13 days after a weekend SAT, so two weeks is the safe guess */
function dateRows(d){
  return C.upcomingDates().slice(0, 6).map(t => { const reg = C.DATES.find(x => x[0] === t), out = St.ymd(St.addDays(St.parseYmd(t), 14)), gap = d.due ? St.daysBetween(St.parseYmd(out), St.parseYmd(d.due)) : null;
    const closed = reg && new Date() > C.etDeadline(reg[2]);
    return { t, reg: reg ? reg[1] : null, out, closed, weeks: Math.max(0, Math.round(St.daysBetween(new Date(), St.parseYmd(t)) / 7)), fit: closed ? 'late' : gap == null ? '' : gap < 0 ? 'late' : gap < 7 ? 'tight' : 'ok' }; });
}

/* ---- pieces of the page ---- */
const opts = (list, val) => list.map(([v, t]) => `<option value="${v}" ${String(val || '') === v ? 'selected' : ''}>${t}</option>`).join('');
function chart(d, f){
  const o = odds(f, +d.gain || 0, isSup(d)), worth = inTot(d.worth), w = worth && worth - f.total > 120 ? 40 : 20;
  // where each bar starts: no change, +10, then every 20 (or 40) points, and always one that starts exactly at the score worth having
  const at = [...new Set([f.total, f.total + 10].concat([1, 2, 3, 4, 5, 6, 7].map(k => f.total + k * w), worth && worth > f.total ? [worth] : []))].filter(x => x <= 1600).sort((x, y) => x - y);
  const bars = at.map((x, i) => { const last = i === at.length - 1, end = last ? 1600 : at[i + 1] - 10; return { a: x, b: end, last, p: Object.entries(o.by).reduce((s, [k, p]) => s + (+k >= x && +k <= end ? p : 0), 0) }; });
  const mx = Math.max(...bars.map(x => x.p), .01), pc = p => p < .005 ? '<1%' : Math.round(p * 100) + '%', lab = x => x.a === f.total ? 'Same' : x.a === x.b ? `${x.a}` : x.last ? `${x.a}+` : `${x.a}<wbr>–${x.b}`, plain = x => lab(x).replace('<wbr>', '');
  return `<div class="dc-chart" role="img" aria-label="Chance of each best score after one more sitting: ${bars.map(x => `${plain(x)}, ${pc(x.p)}`).join('; ')}">${bars.map(x => `<div class="dc-b${worth && x.a >= worth ? ' hit' : ''}" title="${plain(x)}: ${pc(x.p)}"><span>${pc(x.p)}</span><i style="height:${Math.max(2, Math.round(120 * x.p / mx))}px"></i><small>${lab(x)}</small></div>`).join('')}</div>`;
}
function oddsBox(d, f){
  const o = odds(f, +d.gain || 0, isSup(d)), w = inTot(d.worth), up = r10(o.mean) - f.total, p1 = o.atLeast(f.total + 10);
  return `${chart(d, f)}<p class="muted small center">Your best score after one more sitting${w && w > f.total ? '. Blue: reaches ' + w : ''}</p>
  <ul class="plain-list">${w && w > f.total ? `<li><b>Reaching ${w}:</b> ${say(o.atLeast(w))} (${Math.round(100 * o.atLeast(w))}%).</li>` : ''}
    <li><b>Any improvement at all:</b> ${say(p1)} (${Math.round(100 * p1)}%).</li>
    <li><b>On average:</b> your best score goes up by about ${Math.max(0, up)} points${isSup(d) ? ', partly because colleges that superscore keep your better section' : ''}.</li></ul>`;
}
function colBars(d, f){
  const cs = cols(d); if (!cs.length) return '';
  const lo = Math.max(400, Math.min(f.total, ...cs.map(c => c.lo)) - 60), hi = Math.min(1600, Math.max(f.total, ...cs.map(c => c.hi)) + 40), x = v => 100 * (v - lo) / (hi - lo);
  return `<div class="dc-cols">${cs.map(c => `<div class="dc-col"><b>${esc(c.n || 'College')}</b><div class="dc-rng" role="img" aria-label="${esc(c.n || 'College')}: middle half ${c.lo} to ${c.hi}. Your score: ${f.total}."><i style="left:${x(c.lo)}%;width:${x(c.hi) - x(c.lo)}%"></i><em style="left:${x(f.total)}%"></em></div><span>${c.lo}–${c.hi} · ${f.total < c.lo ? `<b class="bad">${c.lo - f.total} below the range</b>` : f.total >= c.hi ? '<b class="okc">at or above the top</b>' : 'you\'re inside it'}</span></div>`).join('')}<p class="muted small">The bar is the middle half of the students who enrolled. The dark line is you (${f.total}).</p></div>`;
}
function readBox(d, f){
  const v = verdict(d, f);
  if (v.n < 3 && !v.late) return `<p class="muted">Fill in a little more above (${3 - v.n} more ${3 - v.n === 1 ? 'answer' : 'answers'}) and your read appears here.</p>`;
  const [t, sub] = { keep: ['Lean toward keeping your score', v.late ? 'There\'s no date left that helps these applications.' : 'What you wrote points more to stopping than to another try.'], retake: ['Lean toward one more try', 'What you wrote points to a retake being worth it, if you study the weak spots first.'], close: ['It\'s a close call', 'Neither side clearly wins. Go with the one you\'d regret less, and don\'t look back.'] }[v.v], pos = clamp(50 + v.s * 7, 4, 96);
  return `<div class="v-${v.v === 'keep' ? 'stop' : v.v}"><h3>${t}</h3><p>${sub}</p><div class="dc-scale" role="img" aria-label="${t}"><em style="left:${pos}%"></em></div><div class="dc-ends"><span>Keep it</span><span>Retake</span></div></div>
  <div class="two dc-why"><div><h4>For keeping it</h4>${v.down.length ? `<ul>${v.down.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">Nothing yet.</p>'}</div><div><h4>For one more try</h4>${v.up.length ? `<ul>${v.up.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">Nothing yet.</p>'}</div></div>
  <p class="muted small">A rough guide built from your own answers, not a rule. People who know you (a parent, a counselor) can see things this page can't.</p>`;
}
function datesTable(d){
  const L = dateRows(d), F = { ok: '<span class="pill good">in time</span>', tight: '<span class="pill warn">very tight</span>', late: '<span class="pill">too late</span>', '': '' }, md = x => St.fmtDate(x, { month: 'short', day: 'numeric', year: 'numeric' });
  return `<div class="table-wrap"><table class="t dc-dates"><thead><tr><th>SAT date</th><th>Register by</th><th>Scores out around</th></tr></thead><tbody>${L.map(x => `<tr${x.fit === 'late' ? ' class="muted"' : ''}><td><b class="nowrap">${md(x.t)}</b> ${F[x.fit]}<br><small class="muted">${x.weeks ? plural(x.weeks, 'week') + ' to study' : 'this week'}</small></td><td>${x.closed ? 'closed' : x.reg ? md(x.reg) : 'not announced'}</td><td>${md(x.out)}</td></tr>`).join('')}</tbody></table></div>`;
}
function choiceBox(d, f){
  const c = d.choice, ups = C.upcomingDates(), pick = [['keep', f.have ? 'Keep my score' : 'Set my stop score', f.have ? 'I\'m done with the SAT.' : ''], ['retake', 'Take it again', 'One more try, with a plan.'], ['wait', 'Not yet', 'I\'ll come back to this.']];
  const next = c === 'keep' ? `<div class="donebox"><b>✓ Decided: you're keeping ${f.total || 'your score'}.</b> Nice work. What's left:<ul><li><a href="${C.LINKS.sendScores}" target="_blank" rel="noopener">Send your scores ↗</a> to the colleges that want them.</li><li>${St.state.plan ? '<button class="lnk" data-act="delplan">Stop your study plan</button> so Today stops giving you tasks. Nothing you did is deleted.' : 'Your practice history stays here if you ever want it.'}</li><li>Don't reopen this every week. You decided it for a reason.</li></ul></div>`
    : c === 'retake' ? `<div class="donebox plain"><b>Decided: one more try.</b>
      <div class="row"><label>On which date? <select data-dc="date">${ups.map(x => `<option value="${x}" ${d.date === x ? 'selected' : ''}>${St.fmtDate(x, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}</option>`).join('')}</select></label>
      <label>When do you stop? <select data-dc="rule">${opts([['', 'Pick one…'], ['any', 'After this sitting, whatever it says'], ['worth', `When I reach ${inTot(d.worth) && +d.worth > (f.total || 0) ? d.worth : 'my stop score'}, or after this sitting`], ['two', 'After two more sittings at most']], d.rule)}</select></label></div>
      <div class="row"><button class="btn pri" data-act="dcplan">${St.state.plan ? 'Point my study plan at this date' : 'Make a study plan for this date'}</button><a class="btn ghost" href="${C.LINKS.register}" target="_blank" rel="noopener">Register ↗</a></div></div>` : '';
  return `<div class="choice-cards dc-pick" role="radiogroup" aria-label="Your decision">${pick.map(([v, t, s]) => `<button class="cc${c === v ? ' on' : ''}" role="radio" aria-checked="${c === v}" data-act="dcpick" data-v="${v}"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>
  <label>Why? One sentence, for the you who doubts this in two weeks. <textarea data-dc="why" rows="2" maxlength="400">${esc(d.why || '')}</textarea></label>${next}`;
}

/* the lowest guaranteed score that would make another try worth it, as buttons */
function worthChips(d, f){
  const l = [20, 40, 60, 80, 100, 120, 160, 200].map(x => f.total + x).filter(x => x < 1600).concat(f.total >= 1400 && f.total < 1600 ? [1600] : []); if (inTot(d.worth) && +d.worth > f.total && !l.includes(+d.worth)) l.push(+d.worth);
  return `<div class="timechips dc-worth" role="group" aria-label="Lowest score worth a retake">${l.sort((a, b) => a - b).map(x => `<button class="tchip${String(d.worth) === String(x) ? ' on' : ''}" data-act="dcworth" data-v="${x}" aria-pressed="${String(d.worth) === String(x)}">${x}</button>`).join('')}<button class="tchip${d.worth === 'none' ? ' on' : ''}" data-act="dcworth" data-v="none" aria-pressed="${d.worth === 'none'}">None. I'm done</button></div>`;
}
/* everything under the score: it opens once both section scores are in */
function rest(d, f){
  if (!f.total) return '<p class="muted">Type both section scores and the rest of the page opens up.</p>';
  const row = (c, i) => `<div class="dc-crow" data-i="${i}"><label>College <input data-col="n" maxlength="40" value="${esc(c.n || '')}" placeholder="name"></label><label>25th percentile <input type="number" data-col="lo" min="400" max="1600" step="10" inputmode="numeric" value="${esc(c.lo || '')}"></label><label>75th percentile <input type="number" data-col="hi" min="400" max="1600" step="10" inputmode="numeric" value="${esc(c.hi || '')}"></label><button class="x" data-act="dccdel" data-i="${i}" aria-label="Remove this college">✕</button></div>`, cl = d.cols && d.cols.length ? d.cols : [{}];
  if (f.total >= 1600) return '<section class="card"><h2>You have a 1600</h2><p>There\'s nothing left to gain. Go do something else.</p></section>';
  return `<section class="card"><h2>2. What score would be worth it?</h2><p>Imagine someone <b>guarantees</b> you a score if you take the test again. Tap the lowest one that would make you say yes.</p>
    <div id="dcWorth">${worthChips(d, f)}</div>
    <label>The stop score you set before the test, if you had one <input type="number" data-dc="stop" min="400" max="1600" step="10" inputmode="numeric" value="${esc(d.stop || '')}" placeholder="optional"></label></section>
  <section class="card"><h2>3. What one more try would probably do</h2>
    <label>Points you honestly expect your studying to add: <b id="dcGainV">+${+d.gain || 0}</b><input type="range" data-dc="gain" min="0" max="150" step="10" value="${+d.gain || 0}" aria-label="Points you expect your studying to add"></label>
    <p class="muted small">Not studying differently? Leave it at 0. A few focused weeks often add a little; big jumps take months of reviewing mistakes.</p>
    <label>Do your colleges superscore (combine your best sections from different dates)? <select data-dc="sup">${opts([['', 'Not sure (many do)'], ['yes', 'Yes'], ['no', 'No, they use one test date']], d.sup)}</select></label>
    <div id="dcOdds">${oddsBox(d, f)}</div>
    <details><summary>Where do these numbers come from?</summary><p>College Board says a score can move about 40 points either way on the total, and about 30 on a section, just from taking the test on another day. This page spreads your next score around your level by that much. Your level is ${f.avg ? 'halfway between this score and your practice average' : 'this score (add your practice average for a better guess)'}, plus the points you expect to add. It's an estimate, not a promise.</p></details></section>
  <section class="card"><h2>4. Your colleges <small class="muted">(optional)</small></h2><p>Compare your score with the students who enrolled. Search the college's name with "Common Data Set" and look at section C9.</p>
    <div id="dcCols">${cl.map(row).join('')}</div>${cl.length < 5 ? '<button class="btn sm ghost" data-act="dccadd">+ Add a college</button>' : ''}<div id="dcBars">${colBars(d, f)}</div></section>
  <section class="card"><h2>5. Is there time?</h2><label>When is your first application due? <small class="muted">(optional)</small> <input type="date" data-dc="due" min="${St.ymd()}" value="${esc(d.due || '')}"></label>
    <div id="dcDates">${datesTable(d)}</div><p class="muted small">Scores have been coming out about two weeks after test day. Check the <a href="${C.LINKS.scoreDates}" target="_blank" rel="noopener">official release dates ↗</a> and each college's last accepted test date.</p></section>
  <section class="card"><h2>6. Five honest questions</h2>${QS.map(([k, q, os]) => `<fieldset class="dc-q"><legend>${q}</legend><div class="radios">${os.map(([v, t]) => `<label class="radio"><input type="radio" name="dcq-${k}" value="${v}" ${(d.a || {})[k] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</section>
  <section class="card"><h2>What it adds up to</h2><div id="dcRead" class="verdict" aria-live="polite">${readBox(d, f)}</div></section>
  <section class="card" id="dcYou"><h2>Your decision</h2><div id="dcPick">${choiceBox(d, f)}</div></section>
  <p class="row"><button class="lnk" data-act="dcclear">Clear this page</button></p>`;
}

R.decide = () => {
  A.setTitle('Decide');
  const d = get(), f = facts(d);
  const head = `<h1>Keep your score, or retake?</h1><p class="lede">Put in your score and answer a few honest questions. This page shows what one more try would realistically do, then you decide. It all saves on this device, so you can come back to it.</p>`;
  const have = `<div class="seg" role="group" aria-label="Have you taken the SAT?"><button class="${f.have ? 'on' : ''}" data-act="dchave" data-v="yes" aria-pressed="${f.have}">I have a score</button><button class="${f.have ? '' : 'on'}" data-act="dchave" data-v="no" aria-pressed="${!f.have}">I haven't taken it yet</button></div>`;
  if (!f.have) return `<section class="page narrow decide" id="decide">${head}${have}
    <section class="card"><h2>Set your stop score now</h2><p>On score day you'll be too happy or too upset to be fair to yourself. So pick the number today: the score where you'd be done, even if a friend got more.</p>
    <label>I'm done with the SAT when I reach <input type="number" data-dc="stop" min="400" max="1600" step="10" inputmode="numeric" value="${esc(d.stop || '')}" placeholder="e.g. 1400"></label>
    <div id="dcStop">${stopNote(d)}</div>
    <h3>How to pick it</h3><ul class="plain-list"><li><b>Look up your colleges.</b> Search the college's name with "Common Data Set" and open section C9. It lists the 25th and 75th percentile scores of the students who enrolled. A score in the top half of that range is plenty.</li><li><b>Check it against your practice.</b> ${f.avg ? `Your recent practice average is <b>${f.avg}</b>. A stop score up to about 100 points above it is ambitious but possible with time to study.` : 'Take a full practice test first. A stop score far above your practice average needs months, not weeks.'}</li><li><b>Scholarships count.</b> Some have a fixed score. If you need one, that's your number.</li></ul></section>
    <p>After your scores come out, come back here and press <b>I have a score</b>.</p></section>`;
  const src = f.fromScores ? `<p class="muted small">Filled in from your <a href="#/scores">Scores</a> page: your best sections from ${plural(f.offN, 'official SAT')}. Type here to change it.</p>` : `<p class="muted small">Taken it more than once? Use your best score in each section.</p>`;
  return `<section class="page narrow decide" id="decide">${head}${have}
  <section class="card"><h2>1. Your score</h2>
    <div class="row"><label>Reading and Writing <input type="number" data-dc="rw" min="200" max="800" step="10" inputmode="numeric" value="${esc(d.rw || '')}" placeholder="${f.fromScores ? f.rw : 'e.g. 640'}"></label><label>Math <input type="number" data-dc="math" min="200" max="800" step="10" inputmode="numeric" value="${esc(d.math || '')}" placeholder="${f.fromScores ? f.math : 'e.g. 660'}"></label><div class="dc-tot"><span>Total</span><b id="dcTot">${f.total || '—'}</b></div></div>${src}
    <div class="row"><label>How many times have you taken it? <input type="number" data-dc="sit" min="0" max="12" inputmode="numeric" value="${esc(d.sit === 0 ? '0' : d.sit || '')}" placeholder="${f.offN || 'e.g. 1'}"></label><label>Average of your last 3 practice tests <input type="number" data-dc="avg" min="400" max="1600" step="10" inputmode="numeric" value="${esc(d.avg || '')}" placeholder="${f.paN ? f.avg : 'optional'}"></label></div>
    <div id="dcLevel">${levelNote(d, f)}</div></section>
  <div id="dcRest" data-mode="${modeOf(f)}">${rest(d, f)}</div>
  <p class="muted">Want the background first? <a href="#/learn/retake">Retakes and when to stop</a> explains superscoring, score ranges and what a retake costs.</p></section>`;
};
function stopNote(d){ const s = inTot(d.stop); return s ? `<div class="donebox"><b>✓ Saved: you stop at ${s}.</b> When your real score comes in at ${s} or higher, you're done.</div>` : ''; }
function levelNote(d, f){
  if (!f.total || !f.avg) return '';
  const g = f.total - f.avg; return `<p class="${g <= -30 ? 'warn' : 'muted'}">${g <= -30 ? `That's <b>${-g} below</b> your practice average. This sitting was probably below your level.` : g >= 20 ? `That's <b>${g} above</b> your practice average. You did better than usual, which is hard to repeat on demand.` : 'That matches your practice average, so it\'s a fair picture of your level right now.'}</p>`;
}

/* ---- saving and live updates ---- */
function save(ch){ const d = Object.assign({}, get(), ch, { at: new Date().toISOString() }); St.state.decide = d; St.save(); return d; }
function paint(d, final){
  const f = facts(d), put = (id, h) => { const e = document.getElementById(id); if (e) e.innerHTML = h; };
  put('dcTot', String(f.total || '—')); put('dcLevel', levelNote(d, f)); put('dcStop', stopNote(d));
  // the rest of the page opens once both scores are in. While a score is being retyped it stays as it is, and only closes if it's left empty
  const box = $('#dcRest'), mode = modeOf(f); if (box && box.dataset.mode !== mode && (mode !== 'none' || final)){ box.dataset.mode = mode; box.innerHTML = rest(d, f); return; } if (mode !== 'open') return;
  put('dcWorth', worthChips(d, f));
  put('dcOdds', oddsBox(d, f)); put('dcBars', colBars(d, f)); put('dcDates', datesTable(d)); put('dcRead', readBox(d, f)); const g = $('#dcGainV'); if (g) g.textContent = '+' + (+d.gain || 0);
}
const modeOf = f => !f.total ? 'none' : f.total >= 1600 ? 'max' : 'open';
const readCols = () => [...document.querySelectorAll('.dc-crow')].map(r => ({ n: $('[data-col=n]', r).value, lo: $('[data-col=lo]', r).value, hi: $('[data-col=hi]', r).value }));
H.decide = () => {
  const el = $('#decide'); if (!el) return;
  el.addEventListener('input', e => {
    const k = e.target.dataset.dc; let d = null;
    if (k && !['date', 'rule', 'sup'].includes(k)){ d = save({ [k]: e.target.value }); if (k === 'why') return; }
    else if (e.target.dataset.col) d = save({ cols: readCols() });
    if (d) paint(d);
  });
  // a score left empty closes the page. Only then: redrawing while someone taps a button would swallow the tap
  el.addEventListener('focusout', e => { if (/^(rw|math)$/.test(e.target.dataset.dc || '') && !facts().total) paint(get(), true); });
  el.addEventListener('change', e => {
    const k = e.target.dataset.dc; if (k === 'date' || k === 'rule' || k === 'sup') return paint(save({ [k]: e.target.value }));
    if (/^dcq-/.test(e.target.name || '')){ const d = get(); paint(save({ a: Object.assign({}, d.a, { [e.target.name.slice(4)]: e.target.value }) })); }
  });
};
function act(name, el){
  if (!/^dc/.test(name)) return false; const d = get();
  if (name === 'dchave') save({ have: el.dataset.v });
  else if (name === 'dcworth') save({ worth: String(d.worth) === el.dataset.v ? '' : el.dataset.v });
  else if (name === 'dcpick'){ const v = el.dataset.v; save(v === 'retake' ? { choice: v, date: d.date || C.upcomingDates()[0] || '', choiceAt: new Date().toISOString() } : { choice: v, choiceAt: new Date().toISOString() }); }
  else if (name === 'dccadd') save({ cols: readCols().concat({}) });
  else if (name === 'dccdel'){ const c = readCols(); c.splice(+el.dataset.i, 1); save({ cols: c }); }
  else if (name === 'dcclear'){ A.modal('Clear this page?', '<p>Your answers and your decision on this page are deleted. Your scores on the Scores page stay.</p><div class="row"><button class="btn danger" data-m="yes">Clear it</button><button class="btn ghost" data-m="no">Keep it</button></div>', v => { if (v === 'yes'){ St.state.decide = null; St.state.stop = {}; St.save(); A.route(); } }); return true; }
  else if (name === 'dcplan'){ const t = d.date || C.upcomingDates()[0]; St.state.profile.testDate = t; St.save(); location.hash = St.state.plan && St.state.plan.testDate >= St.ymd() ? '#/start?date=' + t : '#/start?new=1&date=' + t; return true; }
  A.refresh();
  const f = name === 'dchave' ? `[data-act=dchave][data-v="${el.dataset.v}"]` : name === 'dcworth' ? `[data-act=dcworth][data-v="${el.dataset.v}"]` : name === 'dcpick' ? `[data-act=dcpick][data-v="${el.dataset.v}"]` : name === 'dccadd' ? '.dc-crow:last-child input' : null, n = f && $(f); if (n) n.focus({ preventScroll: true });
  return true;
}
/* a short pointer for the Scores page, once there's an official score */
function card(){
  if (!official().length) return ''; const d = St.state.decide || {}, f = facts();
  const t = d.choice === 'keep' ? ['You decided to keep your score', d.why ? `“${esc(d.why)}”` : 'You\'re done with the SAT.', 'See your decision'] : d.choice === 'retake' ? ['You decided to take it again', d.date ? `Aiming for ${St.fmtDate(d.date, { month: 'long', day: 'numeric', year: 'numeric' })}.` : 'One more try.', 'See your decision'] : ['Keep this score, or retake?', 'See your realistic odds of a higher score, check your colleges and dates, and decide.', 'Help me decide'];
  return `<div class="coach big"><div><b>${t[0]}${f.total && !d.choice ? `: ${f.total}` : ''}</b><p>${t[1]}</p></div><a class="btn sm pri" href="#/decide">${t[2]}</a></div>`;
}
window.Decide = { act, card, odds, verdict, facts, get };
})();
