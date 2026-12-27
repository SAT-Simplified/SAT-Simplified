/* lessons.js — short lessons you tap through: find the verb, name the relationship, solve one line at a time, move the graph.
   The content is data/lessons.json (see CLAUDE.md for the step types). Results are saved per lesson in state.lessons. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, A = window.App;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = S.esc, R = A.ROUTES, H = A.afterHooks;
const all = () => St.DATA.lessons || [];
const byId = id => all().find(l => l.id === id);
const done = id => !!St.state.lessons[id];
const GROUPS = [['grammar', 'Grammar', 'The most learnable points on the test.'], ['reading', 'Reading', 'A method for each question type.'], ['math', 'Math', 'One line at a time, and graphs you can move.']];
/* the lesson for a skill: one not done yet if there is one, else the first */
function forSkill(k){ const ls = all().filter(l => l.sk.includes(k)); return ls.find(l => !done(l.id)) || ls[0] || null; }
/* the next lesson for the daily plan: not done, for one of the weakest skills */
function pick(rw, m, away, skip = 0){
  const ks = []; const a = away === 'RW' ? [] : (rw || []), b = away === 'Math' ? [] : (m || []);
  for (let i = 0; i < 3; i++){ if (a[i]) ks.push(a[i].k); if (b[i]) ks.push(b[i].k); }
  const q = []; for (const k of ks) for (const l of all()) if (l.sk.includes(k) && !done(l.id) && !q.includes(l)) q.push(l);
  // one lesson per weak skill first, then the second ones, then everything else
  const first = [], rest = []; for (const l of q) (first.some(x => x.sk[0] === l.sk[0]) ? rest : first).push(l);
  const mine = l => away === 'Math' ? l.g !== 'math' : away === 'RW' ? l.g === 'math' : true;      // only this section's lessons when the other one is off the table
  const line = first.concat(rest, all().filter(l => !done(l.id) && !q.includes(l))).filter(mine);
  return line[skip] || null;
}
/* ---- the list (inside Learn) ---- */
function page(){
  const n = all().filter(l => done(l.id)).length;
  return `<article class="page"><a class="crumb" href="#/learn">← Learn</a><h1>Interactive lessons</h1><p class="lede">${all().length} short lessons. Each one is a single idea you tap through in about 4 minutes, with practice at the end. Wrong taps are fine: they tell you why.</p>${n ? `<p class="muted">${n} of ${all().length} done.</p>` : ''}
  ${GROUPS.map(([g, t, d]) => `<h2>${t}</h2><p class="muted">${d}</p><div class="lgrid">${all().filter(l => l.g === g).map(l => `<a class="lcard${done(l.id) ? ' done' : ''}" href="#/lesson/${l.id}"><b>${esc(l.t)}</b><span>${esc(l.goal)}</span><small>${done(l.id) ? `✓ Done · ${St.state.lessons[l.id].first}/${St.state.lessons[l.id].n} first try` : (o => o && o.i ? `Step ${o.i + 1} of ${l.steps.length}: continue` : `${l.m} min`)(St.live.get('lesson-' + l.id))}</small></a>`).join('')}</div>`).join('')}</article>`;
}

/* ---- one lesson ---- */
let L = null;   // {les, i, board, first, asked, st}
function begin(id, fresh){
  const les = byId(id); if (!les) return false;
  const o = fresh ? null : St.live.get('lesson-' + id);
  if (o && o.i > 0 && o.i < les.steps.length){
    const s = les.steps[o.i], q = o.st || {}, fits = s.pick ? Array.isArray(q.order) && q.order.length === s.c.length && q.bad : s.tap ? Array.isArray(q.toks) && q.hit : s.graph ? !!q.v : 'ok' in q;
    L = { les, i: o.i, board: Array.isArray(o.board) ? o.board : [], first: o.first || 0, asked: o.asked || 0, st: q, back: true }; if (!fits) enter();      // the lesson changed since it was saved: same step, fresh
    return true;
  }
  L = { les, i: 0, board: [], first: 0, asked: 0, st: {} }; enter(); return true;
}
/* where you are in a lesson is saved after every step and tap, so leaving halfway (or a refresh) picks up at the same step */
function saveStep(){
  if (!L) return; const id = 'lesson-' + L.les.id;
  if (L.i <= 0 || L.i >= L.les.steps.length) return St.live.drop(id);
  St.live.put({ id, v: 2, type: 'lesson', at: new Date().toISOString(), les: L.les.id, i: L.i, board: L.board, first: L.first, asked: L.asked, st: L.st, task: A.peekTask() });
}
function drop(id){ St.live.drop('lesson-' + id); if (L && L.les.id === id) L = null; }
const asks = s => !!(s.pick || s.tap || s.graph);
function enter(){
  const s = L.les.steps[L.i]; if (!s) return;
  L.st = { ok: !asks(s), tries: 0, msg: '', bad: {} };
  if (s.pick){ let seed = L.i * 7 + L.les.id.length * 13; const o = s.c.map((_, i) => i); for (let i = o.length - 1; i > 0; i--){ seed = (seed * 9301 + 49297) % 233280; const j = Math.floor(seed / 233280 * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } L.st.order = o; if (s.bd) L.board = [s.bd]; else if (!s.then) L.board = L.board.length && L.les.steps[L.i - 1] && L.les.steps[L.i - 1].then ? L.board : []; }
  else if (!s.say) L.board = [];
  if (s.tap){ L.st.toks = parse(s.s); L.st.hit = {}; }
  if (s.graph) L.st.v = Object.assign({ m: 1, b: 0, a: 1, h: 0, k: 0, r: 2 }, s.from);
}
/* "word{note}" or "word{!note}" (a right answer); underscores join words into one piece */
function parse(str){
  const out = [], re = /([^\s{]+)(?:\{(!?)([^}]*)\})?/g; let m;
  while ((m = re.exec(str))) out.push({ w: m[1].replace(/_{3,}/g, '\u0001').replace(/_/g, ' ').replace(/\u0001/g, '______'), ok: !!m[2], n: m[3] || '', p: /^[.,;:!?—]+$/.test(m[1]) || /^_{3,}$/.test(m[1]) });
  return out;
}
R.lesson = parts => {
  const id = parts[0]; if (!L || L.les.id !== id){ if (!begin(id)) return page(); }
  const les = L.les, n = les.steps.length; A.setTitle(les.t);
  if (L.i >= n) return finish();
  const s = les.steps[L.i];
  return `<section class="page narrow lesson"><div class="ls-top"><a class="crumb" href="#/learn/lessons">← All lessons</a><span class="muted">${L.i + 1} of ${n}</span></div>
  <div class="ls-bar"><i style="width:${100 * L.i / n}%"></i></div><h1>${esc(les.t)}</h1>
  ${L.back ? '<p class="muted small ls-back">You\'re back where you left off. <button class="lnk" data-act="lsagain">Start over</button></p>' : ''}
  <div class="ls-card" id="lsCard">${step(s)}</div>
  <div class="ls-foot">${L.i ? '<button class="btn ghost" data-act="lsback">Back</button>' : '<span></span>'}<button class="btn pri big" data-act="lsnext" ${L.st.ok ? '' : 'disabled'}>${L.i === n - 1 ? 'Finish' : 'Continue'}</button></div></section>`;
};
function step(s){
  const st = L.st;
  const board = L.board.length ? `<div class="ls-board">${L.board.map((b, i) => `<div class="${i === L.board.length - 1 && i ? 'new' : ''}">${S.rich('$' + b + '$')}</div>`).join('')}</div>` : '';
  if (s.say) return `<div class="ls-say">${s.say}</div>`;
  if (s.pick) return `${board}<h2>${S.rich(s.pick)}</h2>${s.x ? `<div class="ls-x">${S.rich(s.x)}</div>` : ''}<div class="ls-opts">${st.order.map(i => `<button class="ls-o${st.ok && i === 0 ? ' ok' : st.bad[i] ? ' no' : ''}" data-act="lspick" data-i="${i}" ${st.ok || st.bad[i] ? 'disabled' : ''}>${S.rich(s.c[i])}</button>`).join('')}</div>${msg()}`;
  if (s.tap) return `<h2>${S.rich(s.tap)}</h2><p class="ls-tap">${st.toks.map((t, i) => t.p ? `<span class="ls-p">${esc(t.w)}</span>` : `<button class="ls-w${st.hit[i] ? (t.ok ? ' ok' : ' no') : ''}" data-act="lstap" data-i="${i}">${esc(t.w)}</button>`).join(' ')}</p>${msg()}`;
  if (s.graph) return `<h2>${s.q}</h2>${graph(s)}${msg()}`;
  return '';
}
const msg = () => `<div class="ls-msg${L.st.ok ? ' ok' : L.st.msg ? ' no' : ''}" role="status" aria-live="polite">${L.st.msg ? `<b>${L.st.ok ? 'Yes.' : 'Not quite.'}</b> ${S.rich(L.st.msg)}` : ''}</div>`;
function answer(right, text){
  const st = L.st; if (!st.tries) { L.asked++; if (right) L.first++; }
  st.tries++; st.msg = text; if (right) st.ok = true;
}
/* ---- graphs with sliders ---- */
const SL = { line: [['m', 'slope m', -3, 3, .5], ['b', 'y-intercept b', -5, 5, 1]], parab: [['a', 'a', -2, 2, .5], ['h', 'h', -5, 5, 1], ['k', 'k', -5, 5, 1]], circle: [['h', 'h', -4, 4, 1], ['k', 'k', -4, 4, 1], ['r', 'radius r', 1, 5, 1]] };
const nice = x => String(x).replace('-', '−');
const sg = x => x < 0 ? `− ${nice(-x)}` : `+ ${nice(x)}`, inS = (v, x) => x === 0 ? v + '²' : `(${v} ${x > 0 ? '− ' + nice(x) : '+ ' + nice(-x)})²`;
function eq(kind, v){
  if (kind === 'line') return `y = ${v.m === 0 ? '' : (v.m === 1 ? '' : v.m === -1 ? '−' : nice(v.m)) + 'x'}${v.m === 0 ? nice(v.b) : v.b ? ' ' + sg(v.b) : ''}`;
  if (kind === 'parab') return `y = ${v.a === 1 ? '' : v.a === -1 ? '−' : nice(v.a)}${inS('x', v.h)}${v.k ? ' ' + sg(v.k) : ''}`;
  return `${inS('x', v.h)} + ${inS('y', v.k)} = ${v.r * v.r}`;
}
const X = x => 150 + x * 23, Y = y => 150 - y * 23;
function curve(kind, v, cls){
  if (kind === 'line') return `<line class="${cls}" x1="${X(-7)}" y1="${Y(-7 * v.m + v.b)}" x2="${X(7)}" y2="${Y(7 * v.m + v.b)}"/>`;
  if (kind === 'circle') return `<circle class="${cls}" cx="${X(v.h)}" cy="${Y(v.k)}" r="${v.r * 23}"/><circle class="ctr" cx="${X(v.h)}" cy="${Y(v.k)}" r="3"/>`;
  let d = ''; for (let x = -7; x <= 7.001; x += .1) d += (d ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(Math.max(-40, Math.min(40, v.a * (x - v.h) ** 2 + v.k))).toFixed(1); return `<path class="${cls}" d="${d}"/>`;
}
function plot(s){
  let g = ''; for (let i = -6; i <= 6; i++) g += `<line class="gr" x1="${X(i)}" x2="${X(i)}" y1="0" y2="300"/><line class="gr" y1="${Y(i)}" y2="${Y(i)}" x1="0" x2="300"/>`;
  g += `<line class="ax" x1="0" x2="300" y1="150" y2="150"/><line class="ax" x1="150" x2="150" y1="0" y2="300"/>`; for (const i of [-4, -2, 2, 4]) g += `<text x="${X(i)}" y="163" text-anchor="middle">${nice(i)}</text><text x="144" y="${Y(i) + 4}" text-anchor="end">${nice(i)}</text>`;
  return g + (s.fix ? curve(s.graph, s.fix, 'fx') : '') + curve(s.graph, L.st.v, 'cv') + s.pts.map(p => `<circle class="dot" cx="${X(p[0])}" cy="${Y(p[1])}" r="6"/>`).join('');
}
function graph(s){
  const v = L.st.v;
  return `<div class="ls-graph"><svg viewBox="0 0 300 300" id="lsPlot" role="img" aria-label="Graph of ${eq(s.graph, v)}">${plot(s)}</svg><div class="ls-ctl"><p class="ls-eq" id="lsEq">${eq(s.graph, v)}</p>${SL[s.graph].map(([k, t, a, b, st]) => `<label>${t} = <b id="lsv-${k}">${nice(v[k])}</b><input type="range" data-ls="${k}" min="${a}" max="${b}" step="${st}" value="${v[k]}"></label>`).join('')}</div></div>`;
}
document.addEventListener('input', e => {
  const r = e.target.closest('[data-ls]'); if (!r || !L) return; const s = L.les.steps[L.i], v = L.st.v; if (!s || !s.graph) return;
  let x = +r.value; if (r.dataset.ls === 'a' && x === 0){ x = v.a > 0 ? -.5 : .5; r.value = x; }
  v[r.dataset.ls] = x; $('#lsPlot').innerHTML = plot(s); $('#lsPlot').setAttribute('aria-label', 'Graph of ' + eq(s.graph, v)); $('#lsEq').textContent = eq(s.graph, v); $('#lsv-' + r.dataset.ls).textContent = nice(x);
  const hit = Object.entries(s.to).every(([k, t]) => t === 'neg' ? v[k] < 0 : v[k] === t);
  if (hit && !L.st.ok){ answer(true, s.ok); const m = $('.ls-msg'); m.outerHTML = msg(); $('[data-act=lsnext]').disabled = false; } saveStep();
});
function finish(){
  const les = L.les, st = St.state, prev = st.lessons[les.id];
  if (!L.saved){ L.saved = true; St.live.drop('lesson-' + les.id); st.lessons[les.id] = { at: new Date().toISOString(), first: prev ? Math.max(prev.first, L.first) : L.first, n: L.asked, runs: (prev ? prev.runs : 0) + 1 }; St.save(); const t = A.takePending(new RegExp('^lesson:' + les.id + '$')); if (t) A.tickTask(t, 'Lesson done. That task is ticked off.'); }
  const nx = all().filter(l => l.g === les.g && !done(l.id))[0] || all().find(l => !done(l.id));
  return `<section class="page narrow lesson"><div class="ls-top"><a class="crumb" href="#/learn/lessons">← All lessons</a></div><div class="ls-bar"><i style="width:100%"></i></div>
  <h1>Lesson done</h1><p class="lede">${L.first} of ${L.asked} right on the first try.${L.first === L.asked ? ' You\'ve got this idea.' : ' The ones you missed are the ones you just learned.'}</p>
  <div class="coach big"><div><b>Now use it on real questions</b><p>New ideas stick when you use them within the hour.</p></div><button class="btn pri" data-launch="${esc(les.end)}">Practice now</button></div>
  <p class="row">${nx ? `<a class="btn" href="#/lesson/${nx.id}">Next lesson: ${esc(nx.t)}</a>` : ''}<button class="btn ghost" data-act="lsagain">Do it again</button><a class="btn ghost" href="#/today">Today</a></p></section>`;
}
function redraw(focus){ A.route(); const f = focus && $(focus); if (f) f.focus({ preventScroll: true }); }
function act(name, el){
  if (!/^ls/.test(name) || !L) return false;
  const s = L.les.steps[L.i], y = window.scrollY, keep = f => { redraw(f); window.scrollTo(0, y); };
  if (name === 'lsnext'){ L.i++; L.back = false; enter(); saveStep(); redraw('[data-act=lsnext]:not([disabled])'); return true; }
  if (name === 'lsback'){ L.i = Math.max(0, L.i - 1); L.board = []; L.back = false; enter(); saveStep(); redraw(); return true; }
  if (name === 'lsagain'){ St.live.drop('lesson-' + L.les.id); begin(L.les.id, true); redraw(); return true; }
  if (name === 'lspick'){ const i = +el.dataset.i; if (i === 0){ answer(true, s.y[0]); if (s.then) L.board.push(s.then); } else { L.st.bad[i] = 1; answer(false, s.y[i]); } saveStep(); keep(L.st.ok ? '[data-act=lsnext]' : null); return true; }
  if (name === 'lstap'){ const i = +el.dataset.i, t = L.st.toks[i]; if (L.st.hit[i] && t.ok) return true; L.st.hit[i] = 1; const need = L.st.toks.filter(x => x.ok).length, got = L.st.toks.filter((x, j) => x.ok && L.st.hit[j]).length;
    if (t.ok && got === need) answer(true, s.ok); else if (t.ok) { L.st.msg = ''; L.st.part = got; L.st.ok = false; } else answer(false, t.n ? '“' + t.w + '”: ' + t.n : s.d);
    saveStep();
    keep(L.st.ok ? '[data-act=lsnext]' : null); if (t.ok && got < need){ const m = $('.ls-msg'); if (m){ m.className = 'ls-msg ok'; m.innerHTML = `<b>That's one.</b> ${need - got} more to find.`; } } return true; }
  return false;
}
/* leaving a lesson puts it away; coming back opens the saved step */
window.addEventListener('hashchange', () => { if (L && !location.hash.startsWith('#/lesson/' + L.les.id)) L = null; });
window.Lessons = { drop, page, forSkill, pick, all, act, parse };
})();
