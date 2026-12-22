/* session.js — the practice engine: a Bluebook-style screen for any set of questions,
   plus the helpers that pick questions (pools, twins, timed modules). */
(function(){
'use strict';
const S = window.SAT, St = window.Store;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = S.esc;
const mmss = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), r = s % 60; return `${m}:${String(r).padStart(2, '0')}`; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ============ picking questions ============ */
const unseen = id => !St.state.seen[id];
function poolIds(section, key){
  const B = St.DATA.bank;
  if (section === 'RW'){
    const all = B.rw;
    if (!key || key === 'all') return all.map(q => q.id);
    if (St.RW_DOMAIN[key]) return all.filter(q => St.statKey(q) === key).map(q => q.id);
    const dom = Object.entries(St.RW_DOMAIN).filter(([, d]) => d === key).map(([k]) => k);
    if (dom.length) return all.filter(q => dom.includes(St.statKey(q))).map(q => q.id);
    return all.map(q => q.id);
  }
  const all = B.math;
  if (!key || key === 'all') return all.map(q => q.id);
  if (key === 'hand') return all.map(q => q.id);
  if (key === 'fig') return all.filter(q => /<fig>|<chart>/.test(q.p + q.q)).map(q => q.id);
  return all.filter(q => St.statKey(q) === key).map(q => q.id);
}
/* Math sessions mix hand-written questions with generated ones (endless, keys checked by code). */
function genMath(n, domain, fig, band){
  if (n <= 0) return [];
  const avoid = Object.keys(St.state.seen);
  const dom = St.MATH_DOMAINS.includes(domain) ? domain : undefined;
  const o = { domain: dom, fig: !!fig, avoid };
  if (band){ o.minTier = band[0]; o.maxTier = band[1]; }
  return S.GEN.batch(n, o).map(g => { const qq = St.fromGen(g); St.byId[qq.id] = qq; return qq.id; });
}
/* the difficulty band (question tiers) that fits a skill right now, from the student's numbers */
const bandOf = k => (window.Adapt && k) ? window.Adapt.tiers(k) : [1, 4];
const inBand = id => { const qq = St.q(id); if (!qq) return false; const [lo, hi] = bandOf(St.statKey(qq)); const t = qq.t || 3; return t >= lo && t <= hi; };
/* the feedback form, opened with this question's id already filled in (when the form has a pre-fill field) */
function reportLink(qid){
  const u = window.SITE.FEEDBACK_URL, f = window.SITE.FEEDBACK_QID_FIELD;
  if (!f) return u;
  return u + (u.includes('?') ? '&' : '?') + 'usp=pp_url&' + encodeURIComponent(f) + '=' + encodeURIComponent(qid);
}
function pick(section, key, n, opts = {}){
  // several topics at once ("Algebra+Geometry and Trigonometry"): split the count evenly, keep test order
  if (key && key.includes('+')){
    const keys = key.split('+').filter(Boolean), out = [], used = new Set();
    keys.forEach((k, i) => { const share = Math.floor(n / keys.length) + (i < n % keys.length ? 1 : 0); for (const it of pick(section, k, share, opts)) if (!used.has(it.qid)){ used.add(it.qid); out.push(it); } });
    if (section === 'RW') out.sort((a, b) => { const A = St.q(a.qid), B = St.q(b.qid); return St.RW_ORDER.indexOf(St.statKey(A)) - St.RW_ORDER.indexOf(St.statKey(B)) || (A.t || 3) - (B.t || 3); });
    return section === 'Math' ? shuffle(out) : out;
  }
  if (key === 'comebacks') return comebacks(section, n);
  if (key === 'saved') return Object.keys(St.state.saved).filter(id => { const qq = St.q(id); return qq && qq.s === section; }).slice(0, n).map(id => ({ qid: id }));
  if (key === 'weak'){
    const w = (window.Adapt ? window.Adapt.top(section, 2) : St.weakest(section, 2)).map(x => x.k);
    const half = Math.ceil(n / 2);
    return pick(section, w[0], half, opts).concat(pick(section, w[1] || w[0], n - half, opts));
  }
  let ids = poolIds(section, key);
  if (section === 'Math'){
    const band = opts.anyTier || key === 'hand' || key === 'fig' ? null : bandOf(St.MATH_DOMAINS.includes(key) ? key : (window.Adapt ? window.Adapt.top('Math', 1)[0].k : 'Algebra'));
    const hand = shuffle(ids.filter(unseen).filter(id => !band || ((St.q(id).t || 3) >= band[0] && (St.q(id).t || 3) <= band[1])));
    const wantHand = key === 'hand' ? n : Math.min(hand.length, Math.round(n * 0.35));
    const picked = hand.slice(0, wantHand);
    const fill = key === 'hand' ? [] : genMath(n - picked.length, key, key === 'fig', band);
    return shuffle(picked.concat(fill)).slice(0, n).map(id => ({ qid: id }));
  }
  const un = shuffle(ids.filter(unseen));
  let fresh = opts.anyTier ? un : un.filter(inBand).concat(un.filter(id => !inBand(id)));
  if (fresh.length < n && opts.allowSeen !== false){
    const seen = shuffle(ids.filter(id => !unseen(id)).filter(id => !St.state.miss[id] || St.state.miss[id].status !== 'open'));
    fresh = fresh.concat(seen);
  }
  const picked = fresh.slice(0, n);
  // keep College Board order within a set: by skill order, then difficulty
  picked.sort((a, b) => { const A = St.q(a), B = St.q(b); return St.RW_ORDER.indexOf(St.statKey(A)) - St.RW_ORDER.indexOf(St.statKey(B)) || (A.t || 3) - (B.t || 3); });
  return picked.map(id => ({ qid: id }));
}
/* A twin: a NEW question with the same skill (and trap family when we know it). Never the same question. */
function twinFor(missId, taken){
  if (String(missId).startsWith('man:')){
    const e = St.state.manual.find(x => 'man:' + x.id === missId); if (!e) return null;
    if (e.s === 'Math' || St.MATH_DOMAINS.includes(e.k)){ const ids = genMath(1, St.MATH_DOMAINS.includes(e.k) ? e.k : undefined, false, St.MATH_DOMAINS.includes(e.k) ? bandOf(e.k) : null); return ids[0] && !taken.has(ids[0]) ? ids[0] : null; }
    const ks = e.k2 ? [e.k, e.k2] : [e.k];
    const cands = St.DATA.bank.rw.filter(x => !taken.has(x.id) && ks.includes(St.statKey(x)) && unseen(x.id));
    const [lo, hi] = bandOf(e.k), inB = cands.filter(x => (x.t || 3) >= lo && (x.t || 3) <= hi);
    const list = inB.length ? inB : cands.length ? cands : St.DATA.bank.rw.filter(x => !taken.has(x.id) && ks.includes(St.statKey(x)));
    return list.length ? list[Math.floor(Math.random() * list.length)].id : null;
  }
  const m = St.q(missId); if (!m) return null;
  if (m.gen){ const tid = missId.split(':')[0]; for (let i = 0; i < 20; i++){ const g = S.GEN.make(tid, 1 + Math.floor(Math.random() * 2e9)); if (g && !taken.has(g.id)){ const qq = St.fromGen(g); St.byId[qq.id] = qq; return qq.id; } } return null; }
  if (m.s === 'Math'){ const ids = genMath(1, m.d); return ids[0] || null; }
  const key = St.statKey(m);
  const cands = St.DATA.bank.rw.filter(x => x.id !== missId && !taken.has(x.id) && St.statKey(x) === key && unseen(x.id));
  const sameConcept = m.cn ? cands.filter(x => x.cn === m.cn) : [];
  const pool = sameConcept.length ? sameConcept : cands.filter(x => Math.abs((x.t || 3) - (m.t || 3)) <= 1);
  const list = pool.length ? pool : cands;
  return list.length ? list[Math.floor(Math.random() * list.length)].id : null;
}
function openMisses(section){
  return Object.entries(St.state.miss).filter(([id, m]) => m.status === 'open' && (!section || m.s === section))
    .concat(St.state.manual.filter(m => m.status !== 'retired' && m.k && (!section || m.s === section)).map(m => ['man:' + m.id, Object.assign({ last: m.last || m.date }, m)]));
}
function comebacks(section, n){
  const due = openMisses(section)
    .filter(([id, m]) => !m.lastTwin || St.daysBetween(new Date(m.lastTwin), new Date()) >= (m.twins ? 3 : 1) || St.daysBetween(new Date(m.last), new Date()) >= 1)
    .sort((a, b) => String(b[1].last).localeCompare(String(a[1].last)));
  const taken = new Set(), out = [];
  for (const [id] of due){ if (out.length >= n) break; const t = twinFor(id, taken); if (t){ taken.add(t); out.push({ qid: t, twinOf: id }); } }
  return out;
}
function comebacksDue(section){
  return openMisses(section).length;
}
/* fresh questions from named generator families (the Basics page practice) */
function genFrom(ids, n){
  const out = [], have = new Set(Object.keys(St.state.seen)), fams = ids.filter(id => S.GEN.byId && S.GEN.byId[id] || true);
  for (let i = 0; out.length < n && i < n * 25; i++){
    const g = S.GEN.make(fams[i % fams.length], 1 + Math.floor(Math.random() * 9e6)); if (!g) continue;
    const qq = St.fromGen(g); if (have.has(qq.id)) continue; have.add(qq.id); St.byId[qq.id] = qq; out.push({ qid: qq.id });
  }
  return shuffle(out);
}
/* twins of one miss (from its row in the mistake log) */
function twinsOf(missId, n){
  const taken = new Set(), out = [];
  for (let i = 0; i < n * 3 && out.length < n; i++){ const t = twinFor(missId, taken); if (t && !taken.has(t)){ taken.add(t); out.push({ qid: t, twinOf: missId }); } }
  return out;
}
/* A full timed module in College Board order. */
const RW_SLOTS = [['Words in Context',4],['Text Structure and Purpose',3],['Cross-Text Connections',1],['Central Ideas and Details',2],['Command of Evidence',2],['Command of Evidence (Quantitative)',2],['Inferences',2],['Boundaries',4],['Form, Structure, and Sense',3],['Transitions',2],['Rhetorical Synthesis',2]];
function rwModule(){
  const out = [];
  for (const [k, n] of RW_SLOTS){
    let c = shuffle(St.DATA.bank.rw.filter(q => St.statKey(q) === k && unseen(q.id)));
    if (c.length < n) c = c.concat(shuffle(St.DATA.bank.rw.filter(q => St.statKey(q) === k && !unseen(q.id))));
    out.push(...c.slice(0, n).sort((a, b) => (a.t || 3) - (b.t || 3)));
  }
  return out.map(q => ({ qid: q.id }));
}
function mathModule(){
  const slots = [['Algebra',8],['Advanced Math',7],['Problem-Solving and Data Analysis',4],['Geometry and Trigonometry',3]];
  let all = [];
  for (const [d, n] of slots){
    const hand = shuffle(St.DATA.bank.math.filter(q => St.statKey(q) === d && unseen(q.id))).slice(0, Math.floor(n / 2)).map(q => q.id);
    all = all.concat(hand, genMath(n - hand.length, d));
  }
  all.sort((a, b) => (St.q(a).t || 3) - (St.q(b).t || 3));
  return all.map(id => ({ qid: id }));
}

/* ============ answer checking ============ */
function numVal(s){
  s = String(s).trim().replace(/\u2212/g, '-').replace(/^\+/, '');
  if (/^-?\d+\/\d+$/.test(s)){ const [a, b] = s.split('/').map(Number); return b ? a / b : NaN; }
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return parseFloat(s);
  return NaN;
}
function checkSPR(input, keys){
  const raw = String(input || '').trim().replace(/\s+/g, '').replace(/\u2212/g, '-');
  if (!raw) return false;
  const ks = (Array.isArray(keys) ? keys : [keys]).map(String);
  if (ks.includes(raw)) return true;
  const v = numVal(raw); if (!isFinite(v)) return false;
  const decs = (raw.split('.')[1] || '').length;
  return ks.some(k => { const kv = numVal(k); if (!isFinite(kv)) return false; if (Math.abs(v - kv) < 1e-9) return true; return decs >= 3 && Math.abs(v - kv) < 0.001; });
}
const isRight = (qq, choice) => qq.c ? choice === qq.a : checkSPR(choice, qq.a);

/* ============ the session screen ============ */
let cur = null, tick = null;

function start(cfg){
  const items = (cfg.items || []).map(x => typeof x === 'string' ? { qid: x } : x).filter(x => St.q(x.qid));
  if (!items.length){ window.App && App.toast('No questions left in that pool. Try another topic or allow seen questions.'); return; }
  cur = {
    cfg, title: cfg.title || 'Practice', section: cfg.section || St.q(items[0].qid).s, kind: cfg.kind || 'gym',
    mode: cfg.mode || 'check', i: 0, startedAt: Date.now(), paused: false, reading: false, hideClock: false, elim: false,
    items: items.map(x => { const qq = St.q(x.qid); return { qid: x.qid, twinOf: x.twinOf, choice: null, ok: null, sec: 0, marked: false, struck: {}, checked: false, statKey: St.statKey(qq) }; }),
    limit: cfg.limitSec || null, used: 0, last: Date.now()
  };
  if (cur.mode === 'timed' && !cur.limit) cur.limit = cur.items.reduce((s, it) => s + St.timing(St.q(it.qid))[0], 0);
  const el = $('#session'); el.hidden = false; document.body.classList.add('in-session');
  el.innerHTML = shell();
  bind();
  draw();
  clearInterval(tick); tick = setInterval(onTick, 250);
}
function shell(){
  const isM = cur.section === 'Math';
  return `<div class="ss" role="dialog" aria-label="${esc(cur.title)}">
  <header class="ss-top">
    <div class="ss-l"><div class="ss-title">${esc(cur.title)}</div><button class="ss-link" data-act="dir">Directions</button></div>
    <div class="ss-c"><div class="ss-clock" id="ssClock" aria-live="off">0:00</div><button class="ss-hide" data-act="hideclock">Hide</button></div>
    <div class="ss-r">
      ${isM ? '<a class="ss-tool" href="https://www.desmos.com/calculator" target="_blank" rel="noopener" title="Opens the Desmos graphing calculator in a new tab">Desmos ↗</a><button class="ss-tool" data-act="ref">Reference</button>' : '<button class="ss-tool" data-act="hl" title="Select text in the passage, then tap Highlight">Highlight</button>'}
      <button class="ss-tool" data-act="pause">Pause</button>
      <button class="ss-tool ss-exit" data-act="exit">Exit</button>
    </div>
  </header>
  <div class="ss-dash" aria-hidden="true"></div>
  <div class="ss-body" id="ssBody"></div>
  <footer class="ss-foot">
    <div class="ss-who"><span class="ss-mode">${cur.mode === 'check' ? 'Check each answer' : cur.mode === 'timed' ? 'Timed' : 'Test mode'}</span></div>
    <button class="ss-nav" data-act="grid" id="ssNav">Question 1 of ${cur.items.length} ▴</button>
    <div class="ss-btns"><button class="btn ghost" data-act="back" id="ssBack">Back</button><button class="btn pri" data-act="next" id="ssNext">Next</button></div>
  </footer>
  <div class="ss-grid" id="ssGrid" hidden></div>
  <div class="ss-pause" id="ssPause" hidden><div><h2>Paused</h2><p>The clock is stopped and the question is hidden.</p><button class="btn pri" data-act="resume">Resume</button></div></div>
</div>`;
}
function curItem(){ return cur.items[cur.i]; }
function draw(){
  if (!cur) return;
  if (cur.review) return drawReview();
  const it = curItem(), qq = St.q(it.qid);
  const body = $('#ssBody');
  const hasPass = !!(qq.p && qq.p.trim());
  const tgt = St.timing(qq);
  const choicesHTML = qq.c ? `<div class="choices" role="radiogroup">${qq.c.map((c, k) => {
      const L = 'ABCD'[k], sel = it.choice === L, struck = it.struck[L];
      let cls = 'ch' + (sel ? ' sel' : '') + (struck ? ' struck' : '');
      if (it.checked){ if (L === qq.a) cls += ' right'; else if (sel) cls += ' wrong'; }
      return `<div class="ch-row"><button class="${cls}" data-ch="${L}" role="radio" aria-checked="${sel}" ${it.checked ? 'disabled' : ''}><span class="ch-l">${L}</span><span class="ch-t">${S.rich(c)}</span></button>${cur.elim && !it.checked ? `<button class="ch-x${struck ? ' on' : ''}" data-x="${L}" aria-label="${struck ? 'Undo strike' : 'Strike out'} ${L}">${struck ? 'Undo' : `<s>${L}</s>`}</button>` : ''}</div>`;
    }).join('')}</div>`
    : `<div class="spr"><label for="sprIn">Your answer</label><input id="sprIn" inputmode="decimal" autocomplete="off" maxlength="7" value="${esc(it.choice || '')}" ${it.checked ? 'disabled' : ''}><div class="spr-prev" id="sprPrev">${it.choice ? 'Answer preview: ' + esc(it.choice) : ''}</div><p class="spr-help">Type a number, fraction (like 3/4) or decimal. Negative: start with −.</p></div>`;
  const fb = it.checked ? `<div class="fb ${it.ok ? 'ok' : 'no'}"><div class="fb-h">${it.ok ? 'Correct.' : 'Not quite.'}${it.twinOf ? ' <span class="pill">twin of an earlier miss</span>' : ''}</div>${Explain.block(qq, {choice: it.choice, ok: it.ok, inSession: true})}</div>` : '';
  body.className = 'ss-body' + (hasPass ? ' split' : ' single');
  body.innerHTML = `${hasPass ? `<section class="ss-pass" id="ssPass"><div class="psg">${S.rich(qq.p)}</div></section>` : ''}
  <section class="ss-q">
    <div class="ss-qhead"><span class="qnum">${cur.i + 1}</span>
      <button class="mark${it.marked ? ' on' : ''}" data-act="mark" aria-pressed="${it.marked}"><span class="bm" aria-hidden="true"></span>Mark for Review</button>
      ${qq.c ? `<button class="elim${cur.elim ? ' on' : ''}" data-act="elim" aria-pressed="${cur.elim}" title="Answer eliminator"><s>ABC</s></button>` : ''}
      <span class="qtimer" id="qTimer" title="Time on this question (target ${mmss(tgt[0])})"></span>
    </div>
    <div class="prompt">${S.promptHTML(qq.q)}</div>
    ${choicesHTML}
    ${fb}
    ${it.checked ? `<div class="after"><button class="lnk" data-act="save">${St.state.saved[it.qid] ? '★ Saved' : '☆ Save this question'}</button>${window.SITE.FEEDBACK_URL ? `<a class="lnk" target="_blank" rel="noopener" href="${esc(reportLink(it.qid))}">Report a problem with this question</a>` : ''}</div>` : ''}
  </section>`;
  $('#ssNav').textContent = `Question ${cur.i + 1} of ${cur.items.length} ▴`;
  $('#ssBack').disabled = cur.i === 0;
  const next = $('#ssNext');
  if (cur.mode === 'check' && !it.checked) { next.textContent = 'Check'; next.disabled = it.choice == null || it.choice === ''; }
  else next.textContent = cur.i === cur.items.length - 1 ? (cur.mode === 'check' ? 'Finish' : 'Review') : 'Next';
  if (cur.mode !== 'check' || it.checked) next.disabled = false;
  const inp = $('#sprIn');
  if (inp && !it.checked){ inp.addEventListener('input', () => { it.choice = inp.value.trim() || null; $('#sprPrev').textContent = it.choice ? 'Answer preview: ' + it.choice : ''; if (cur.mode === 'check') $('#ssNext').disabled = !it.choice; }); }
  cur.reading = it.checked;
  updateClock();
  if (cur._drawn !== cur.i){ body.scrollTop = 0; const pass = $('#ssPass'); if (pass) pass.scrollTop = 0; cur._drawn = cur.i; }
  else if (it.checked){ const fbEl = $('.fb', body); if (fbEl) fbEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function drawReview(){
  const body = $('#ssBody'); body.className = 'ss-body single';
  const left = cur.items.filter(it => it.choice == null || it.choice === '').length;
  body.innerHTML = `<section class="ss-q ss-review"><h2>Check your work</h2>
    <p>${left ? `<b>${left}</b> unanswered. ` : 'Every question has an answer. '}Tap a number to go back to it. When you're ready, submit.</p>
    <div class="rgrid">${cur.items.map((it, k) => `<button class="rg${it.choice ? ' ans' : ''}${it.marked ? ' mk' : ''}" data-go="${k}">${k + 1}</button>`).join('')}</div>
    <p class="legend"><span class="rg ans sm"></span> answered <span class="rg sm"></span> unanswered <span class="rg mk sm"></span> marked</p>
    <button class="btn pri big" data-act="submit">Submit answers</button></section>`;
  $('#ssNav').textContent = 'Review';
  $('#ssBack').disabled = false; $('#ssNext').textContent = 'Submit'; $('#ssNext').disabled = false;
}
function drawGrid(){
  const g = $('#ssGrid');
  g.innerHTML = `<div class="gr-in"><div class="gr-h"><b>${esc(cur.title)}</b><button class="x" data-act="grid">✕</button></div>
    <div class="rgrid">${cur.items.map((it, k) => `<button class="rg${it.choice ? ' ans' : ''}${it.marked ? ' mk' : ''}${k === cur.i ? ' cur' : ''}${it.checked ? (it.ok ? ' okc' : ' noc') : ''}" data-go="${k}">${k + 1}</button>`).join('')}</div>
    ${cur.mode !== 'check' ? '<button class="btn ghost" data-act="toreview">Go to review page</button>' : ''}</div>`;
}
function onTick(){
  if (!cur || cur.review === 'done') return;
  const now = Date.now(), dt = (now - cur.last) / 1000; cur.last = now;
  if (cur.paused || document.hidden) return;
  if (!cur.review){ const it = curItem(); if (!cur.reading) it.sec += dt; }
  if (!cur.reading || cur.mode !== 'check') cur.used += dt;
  if (cur.limit && cur.used >= cur.limit){ finish(true); return; }
  updateClock();
}
function updateClock(){
  const c = $('#ssClock'); if (!c) return;
  if (cur.hideClock){ c.textContent = ''; c.className = 'ss-clock hidden'; }
  else if (cur.limit){ const left = cur.limit - cur.used; c.textContent = mmss(left); c.className = 'ss-clock' + (left <= 300 ? ' low' : ''); }
  else { c.textContent = mmss(cur.used); c.className = 'ss-clock'; }
  const qt = $('#qTimer');
  if (qt && !cur.review){
    const it = curItem(), [tg, bail] = St.timing(St.q(it.qid));
    const s = it.sec;
    qt.textContent = mmss(s);
    qt.className = 'qtimer' + (s > bail ? ' over' : s > tg ? ' warn' : '');
    if (cur.section === 'RW' && s > bail && !it.checked && !it._nudged){ it._nudged = true; window.App && App.toast('That\'s 1:30+. Bail rule: best guess, Mark for Review, move on.'); }
  }
}
function go(k){ if (!cur) return; cur.review = false; cur.i = Math.max(0, Math.min(cur.items.length - 1, k)); $('#ssGrid').hidden = true; draw(); }
function bind(){
  const root = $('#session');
  root.onclick = e => {
    const t = e.target.closest('[data-act],[data-ch],[data-x],[data-go]'); if (!t || !cur) return;
    if (t.dataset.go != null) return go(+t.dataset.go);
    if (t.dataset.x){ const it = curItem(); const L = t.dataset.x; it.struck[L] = !it.struck[L]; if (it.struck[L] && it.choice === L) it.choice = null; return draw(); }
    if (t.dataset.ch){ const it = curItem(); if (it.checked) return; it.choice = t.dataset.ch; it.struck[t.dataset.ch] = false; return draw(); }
    const a = t.dataset.act;
    if (a === 'next') return next();
    if (a === 'back') return cur.review ? go(cur.items.length - 1) : go(cur.i - 1);
    if (a === 'mark'){ const it = curItem(); it.marked = !it.marked; return draw(); }
    if (a === 'elim'){ cur.elim = !cur.elim; return draw(); }
    if (a === 'grid'){ const g = $('#ssGrid'); if (g.hidden){ drawGrid(); g.hidden = false; } else g.hidden = true; return; }
    if (a === 'toreview'){ $('#ssGrid').hidden = true; cur.review = true; return draw(); }
    if (a === 'submit') return finish(false);
    if (a === 'pause'){ cur.paused = true; $('#ssPause').hidden = false; return; }
    if (a === 'resume'){ cur.paused = false; cur.last = Date.now(); $('#ssPause').hidden = true; return; }
    if (a === 'hideclock'){ cur.hideClock = !cur.hideClock; t.textContent = cur.hideClock ? 'Show' : 'Hide'; return updateClock(); }
    if (a === 'calc'){ const w = window.open('https://www.desmos.com/calculator', 'desmos', 'width=520,height=700'); if (!w) window.open('https://www.desmos.com/calculator', '_blank'); return; }
    if (a === 'ref') return App.modal('Math reference', window.Content.referenceSheet());
    if (a === 'dir') return App.modal('Directions', window.Content.directions(cur.section, cur.mode));
    if (a === 'hl') return highlight();
    if (a === 'save'){ const it = curItem(); if (St.state.saved[it.qid]) delete St.state.saved[it.qid]; else St.state.saved[it.qid] = new Date().toISOString(); St.save(); return draw(); }
    if (a === 'exit') return askExit();
  };
  document.onkeydown = e => {
    if (!cur || cur.review === 'done' || $('#modal') && !$('#modal').hidden) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'){ if (e.key === 'Enter') next(); return; }
    const it = curItem && !cur.review ? curItem() : null;
    if (it && /^[a-d]$/i.test(e.key) && St.q(it.qid).c && !it.checked){ it.choice = e.key.toUpperCase(); draw(); }
    else if (e.key === 'Enter') next();
    else if (e.key === 'ArrowRight' && !cur.review) go(cur.i + 1);
    else if (e.key === 'ArrowLeft') cur.review ? go(cur.items.length - 1) : go(cur.i - 1);
  };
}
function highlight(){
  const sel = window.getSelection(); const pass = $('#ssPass');
  if (!sel || sel.isCollapsed || !pass || !pass.contains(sel.anchorNode)){ App.toast('Select some text in the passage first.'); return; }
  try { const r = sel.getRangeAt(0); const m = document.createElement('mark'); r.surroundContents(m); sel.removeAllRanges(); }
  catch(e){ App.toast('Highlight one sentence or phrase at a time.'); }
}
function next(){
  const it = curItem();
  if (cur.review) return finish(false);
  if (cur.mode === 'check' && !it.checked){
    if (it.choice == null || it.choice === '') return;
    it.checked = true; it.ok = isRight(St.q(it.qid), it.choice); cur.reading = true;
    return draw();
  }
  if (cur.i < cur.items.length - 1) return go(cur.i + 1);
  if (cur.mode === 'check') return finish(false);
  cur.review = true; draw();
}
function askExit(){
  const answered = cur.items.filter(it => it.choice != null && it.choice !== '').length;
  App.modal('Leave this session?', `<p>${answered ? `You've answered ${answered}. Those answers will be saved to your progress.` : 'Nothing will be saved.'}</p>
    <div class="row"><button class="btn pri" data-m="stay">Keep going</button><button class="btn ghost" data-m="leave">Leave</button></div>`, m => {
      if (m === 'leave'){ if (answered){ cur.items = cur.items.filter(it => it.choice != null && it.choice !== ''); finish(false, true); } else close(); }
    });
}
function close(){
  clearInterval(tick); tick = null; document.onkeydown = null;
  const el = $('#session'); el.hidden = true; el.innerHTML = ''; document.body.classList.remove('in-session');
  cur = null;
}
function finish(timeUp, quiet){
  if (!cur || cur.review === 'done') return;
  for (const it of cur.items){ if (it.ok == null) it.ok = it.choice != null && it.choice !== '' ? isRight(St.q(it.qid), it.choice) : false; if (it.choice === '') it.choice = null; }
  const done = { kind: cur.kind, title: cur.title, section: cur.section, mode: cur.mode, items: cur.items, totalSec: cur.used, extra: cur.cfg.extra };
  const att = St.record(done);
  cur.review = 'done';
  const cfg = cur.cfg, items = cur.items, used = cur.used, title = cur.title;
  close();
  if (cfg.onDone){ cfg.onDone(att, { items, timeUp, used }); return; }
  if (!quiet || items.length) App.showResults(att, { items, timeUp, used, title, cfg });
}

window.Session = { start, pick, comebacks, comebacksDue, twinsOf, genFrom, openMisses, twinFor, rwModule, mathModule, checkSPR, isRight, poolIds, genMath, mmss, shuffle, get active(){ return !!cur; } };
})();
