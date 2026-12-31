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
/* questions waiting in an unfinished set aren't handed out again in a new one */
let heldIds = new Set();
const holdNow = () => { heldIds = new Set(); for (const o of saves()) for (const it of o.items || []) heldIds.add(it.qid); };
const free = id => unseen(id) && !heldIds.has(id);
/* new questions first; ones waiting in an unfinished set only when nothing else is left */
const freshOf = ids => { const a = ids.filter(unseen), b = a.filter(id => !heldIds.has(id)); return b.length ? b : a; };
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
function pick(section, key, n, opts = {}){ holdNow(); return pick1(section, key, n, opts); }
function pick1(section, key, n, opts = {}){
  // several topics at once ("Algebra+Geometry and Trigonometry"): split the count evenly, keep test order
  if (key && key.includes('+')){
    const keys = key.split('+').filter(Boolean), out = [], used = new Set();
    keys.forEach((k, i) => { const share = Math.floor(n / keys.length) + (i < n % keys.length ? 1 : 0); for (const it of pick1(section, k, share, opts)) if (!used.has(it.qid)){ used.add(it.qid); out.push(it); } });
    if (section === 'RW') out.sort((a, b) => { const A = St.q(a.qid), B = St.q(b.qid); return St.RW_ORDER.indexOf(St.statKey(A)) - St.RW_ORDER.indexOf(St.statKey(B)) || (A.t || 3) - (B.t || 3); });
    return section === 'Math' ? shuffle(out) : out;
  }
  if (key === 'comebacks') return comebacks(section, n);
  if (key === 'saved') return Object.keys(St.state.saved).filter(id => { const qq = St.q(id); return qq && qq.s === section; }).slice(0, n).map(id => ({ qid: id }));
  if (key === 'weak'){
    const w = (window.Adapt ? window.Adapt.turn(section, 0) : St.weakest(section, 2)).map(x => x.k);
    return pick1(section, [...new Set(w)].join('+') + (w.length < 2 ? '+' : ''), n, opts);
  }
  // a mixed set mixes topics the way the real test does, each at the student's level for that topic
  if (!key || key === 'all') return mixed(section, n, opts);
  let ids = poolIds(section, key);
  if (section === 'Math'){
    const band = opts.anyTier || key === 'hand' || key === 'fig' ? null : bandOf(St.MATH_DOMAINS.includes(key) ? key : (window.Adapt ? window.Adapt.top('Math', 1)[0].k : 'Algebra'));
    const hand = shuffle(freshOf(ids).filter(id => !band || ((St.q(id).t || 3) >= band[0] && (St.q(id).t || 3) <= band[1])));
    const wantHand = key === 'hand' ? n : Math.min(hand.length, Math.round(n * 0.3));
    const picked = hand.slice(0, wantHand);
    const fill = key === 'hand' ? [] : genMath(n - picked.length, key, key === 'fig', band);
    return shuffle(picked.concat(fill)).slice(0, n).map(id => ({ qid: id }));
  }
  const all = ids.filter(unseen), un = shuffle(all.filter(id => !heldIds.has(id)));
  let fresh = opts.anyTier ? un : byBand(un);
  if (fresh.length < n) fresh = fresh.concat(shuffle(all.filter(id => heldIds.has(id))).slice(0, n - fresh.length));
  const reps = new Set();
  if (fresh.length < n && opts.allowSeen !== false){
    // out of new ones: repeat the ones you did longest ago (never a miss that's still open: those come back as twins)
    const seen = ids.filter(id => !unseen(id)).filter(id => !St.state.miss[id] || St.state.miss[id].status !== 'open').sort((a, b) => String(St.state.seen[a].last).localeCompare(String(St.state.seen[b].last))).slice(0, n - fresh.length);
    seen.forEach(id => reps.add(id)); fresh = fresh.concat(seen);
  }
  const picked = fresh.slice(0, n);
  // keep College Board order within a set: by skill order, then difficulty
  picked.sort((a, b) => { const A = St.q(a), B = St.q(b); return St.RW_ORDER.indexOf(St.statKey(A)) - St.RW_ORDER.indexOf(St.statKey(B)) || (A.t || 3) - (B.t || 3); });
  return picked.map(id => reps.has(id) ? { qid: id, rep: true } : { qid: id });
}
function mixed(section, n, opts){
  const ks = section === 'Math' ? St.MATH_DOMAINS : St.RW_ORDER, SH = window.Adapt ? window.Adapt.SHARE : {}, tot = ks.reduce((a, k) => a + (SH[k] || 1), 0);
  const cnt = {}; let x = Math.random(), acc = 0; const order = shuffle(ks);
  for (const k of order){ acc += n * (SH[k] || 1) / tot; cnt[k] = 0; while (x < acc - 1e-9){ cnt[k]++; x++; } }       // each topic gets its share of the real test, rounded fairly
  const got = Object.values(cnt).reduce((a, b) => a + b, 0); if (got < n) cnt[order[0]] += n - got;
  const out = []; for (const k of ks) if (cnt[k]) out.push(...pick1(section, k, cnt[k], opts));
  if (section === 'Math') out.sort((a, b) => (St.q(a.qid).t || 3) - (St.q(b.qid).t || 3));                              // easier first, like a real math module
  return out;
}
/* questions that fit the student first, then the next closest difficulty, and so on */
function byBand(ids){
  const gap = id => { const qq = St.q(id), [lo, hi] = bandOf(St.statKey(qq)), t = qq.t || 3; return t < lo ? lo - t : t > hi ? t - hi : 0; };
  return ids.map(id => [gap(id), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
/* how many new questions are left for a skill (or a whole section) at the student's level */
function stock(section, key){ const ids = poolIds(section, key).filter(unseen); return { all: ids.length, fit: ids.filter(inBand).length }; }
/* A twin: a NEW question with the same skill (and trap family when we know it). Never the same question. */
function twinFor(missId, taken){
  if (String(missId).startsWith('man:')){
    const e = St.state.manual.find(x => 'man:' + x.id === missId); if (!e) return null;
    if (e.s === 'Math' || St.MATH_DOMAINS.includes(e.k)){ const ids = genMath(1, St.MATH_DOMAINS.includes(e.k) ? e.k : undefined, false, St.MATH_DOMAINS.includes(e.k) ? bandOf(e.k) : null); return ids[0] && !taken.has(ids[0]) ? ids[0] : null; }
    const ks = e.k2 ? [e.k, e.k2] : [e.k];
    const cands = St.DATA.bank.rw.filter(x => !taken.has(x.id) && ks.includes(St.statKey(x)) && free(x.id));
    const [lo, hi] = bandOf(e.k), inB = cands.filter(x => (x.t || 3) >= lo && (x.t || 3) <= hi);
    const list = inB.length ? inB : cands.length ? cands : St.DATA.bank.rw.filter(x => !taken.has(x.id) && ks.includes(St.statKey(x)));
    return list.length ? list[Math.floor(Math.random() * list.length)].id : null;
  }
  const m = St.q(missId); if (!m) return null;
  if (m.gen){ const tid = missId.split(':')[0]; for (let i = 0; i < 20; i++){ const g = S.GEN.make(tid, 1 + Math.floor(Math.random() * 2e9)); if (g && !taken.has(g.id)){ const qq = St.fromGen(g); St.byId[qq.id] = qq; return qq.id; } } return null; }
  if (m.s === 'Math'){ const ids = genMath(1, m.d); return ids[0] || null; }
  const key = St.statKey(m);
  const cands = St.DATA.bank.rw.filter(x => x.id !== missId && !taken.has(x.id) && St.statKey(x) === key && free(x.id));
  const sameConcept = m.cn ? cands.filter(x => x.cn === m.cn) : [];
  const pool = sameConcept.length ? sameConcept : cands.filter(x => Math.abs((x.t || 3) - (m.t || 3)) <= 1);
  const list = pool.length ? pool : cands;
  return list.length ? list[Math.floor(Math.random() * list.length)].id : null;
}
function openMisses(section){
  return Object.entries(St.state.miss).filter(([id, m]) => m.status === 'open' && (!section || m.s === section))
    .concat(St.state.manual.filter(m => m.status !== 'retired' && m.k && (!section || m.s === section)).map(m => ['man:' + m.id, Object.assign({ last: m.last || m.date }, m)]));
}
/* Spacing: the first twin comes the day after the miss, the second at least 3 days after the first one you get right.
   opts.now: include misses that aren't due yet (when a student asks for twins right away). */
function comebacks(section, n, opts = {}){
  holdNow();
  const open = openMisses(section), byDate = (a, b) => String(b[1].last).localeCompare(String(a[1].last));
  const due = open.filter(([, m]) => St.twinInfo(m).due).sort(byDate);
  const early = opts.now ? open.filter(([, m]) => !St.twinInfo(m).due).sort(byDate) : [];
  const taken = new Set(), out = [];
  for (const [id] of (opts.recent ? open.slice().sort(byDate) : due.concat(early))){ if (out.length >= n) break; const t = twinFor(id, taken); if (t){ taken.add(t); out.push({ qid: t, twinOf: id }); } }
  return out;
}
function comebacksDue(section){ return openMisses(section).filter(([, m]) => St.twinInfo(m).due).length; }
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
  holdNow();
  const taken = new Set(), out = [];
  for (let i = 0; i < n * 3 && out.length < n; i++){ const t = twinFor(missId, taken); if (t && !taken.has(t)){ taken.add(t); out.push({ qid: t, twinOf: missId }); } }
  return out;
}
/* A full timed module in College Board order. */
const RW_SLOTS = [['Words in Context',4],['Text Structure and Purpose',3],['Cross-Text Connections',1],['Central Ideas and Details',2],['Command of Evidence',2],['Command of Evidence (Quantitative)',2],['Inferences',2],['Boundaries',4],['Form, Structure, and Sense',3],['Transitions',2],['Rhetorical Synthesis',2]];
/* Module 1 of a real test mixes difficulties; these mix the band that fits the student, so a beginner isn't handed a wall of hard ones. */
/* tiers: fixed question tiers instead of the student's own band (the easier second module of a practice test) */
function rwModule(tiers){
  holdNow();
  const out = [];
  for (const [k, n] of RW_SLOTS){
    const all = St.DATA.bank.rw.filter(q => St.statKey(q) === k).map(q => q.id);
    // an easier second module still mixes: some easy, mostly medium, a few hard
    const mix = ids => { const pool = ids.slice(), got = []; for (let j = 0; j < n && pool.length; j++){ const want = [2, 1, 2, 3][(out.length + j) % 4]; pool.sort((a, b) => Math.abs((St.q(a).t || 3) - want) - Math.abs((St.q(b).t || 3) - want)); got.push(pool.shift()); } return got; };
    const nu = shuffle(all.filter(free)).concat(all.filter(id => unseen(id) && heldIds.has(id))), un = tiers ? mix(nu.slice(0, Math.max(n, nu.filter(free).length))) : byBand(nu.filter(free)).concat(nu.filter(id => heldIds.has(id))), old = all.filter(id => !unseen(id)).sort((a, b) => String(St.state.seen[a].last).localeCompare(String(St.state.seen[b].last)));
    out.push(...un.slice(0, n).map(id => ({ qid: id })).concat(old.slice(0, Math.max(0, n - un.length)).map(id => ({ qid: id, rep: true }))).sort((a, b) => (St.q(a.qid).t || 3) - (St.q(b.qid).t || 3)));
  }
  return out;
}
function mathModule(tiers){
  holdNow();
  const slots = [['Algebra',8],['Advanced Math',7],['Problem-Solving and Data Analysis',4],['Geometry and Trigonometry',3]];
  let all = [];
  for (const [d, n] of slots){
    const band = tiers || bandOf(d), fits = q => (q.t || 3) >= band[0] && (q.t || 3) <= band[1];
    const hand = shuffle(St.DATA.bank.math.filter(q => St.statKey(q) === d && free(q.id) && fits(q))).slice(0, Math.floor(n * .35)).map(q => q.id);
    all = all.concat(hand, genMath(n - hand.length, d, false, band));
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
/* A session in progress is saved in this browser after every answer, under its own key (St.live), so a refresh, a crash, a closed tab
   or starting something else never loses work. Each one remembers the plan task it came from (o.task) and how to make a new set like it
   (o.spec, the launch code). App registers how to rebuild special sessions (mock modules, the starting check) in resumers. */
const resumers = {};
let cur = null, tick = null;
const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function newItem(x){ const qq = St.q(x.qid); return { qid: x.qid, twinOf: x.twinOf, rep: x.rep || undefined, choice: null, ok: null, sec: 0, marked: false, struck: {}, checked: false, statKey: St.statKey(qq) }; }
function start(cfg){
  const items = (cfg.items || []).map(x => typeof x === 'string' ? { qid: x } : x).filter(x => St.q(x.qid));
  if (!items.length){ window.App && App.toast('No questions left in that pool. Try another topic or allow seen questions.'); return; }
  cur = {
    id: newId(), planned: items.length, cfg, title: cfg.title || 'Practice', section: cfg.section || St.q(items[0].qid).s, kind: cfg.kind || 'gym',
    mode: cfg.mode || 'check', i: 0, paused: false, reading: false, hideClock: false, elim: false, hlOn: false,
    items: items.map(newItem), limit: cfg.limitSec ? St.withTime(cfg.section, cfg.limitSec / 60) * 60 : null, used: 0, last: Date.now(), away: 0, hash: location.hash
  };
  if (cur.mode === 'timed' && !cur.limit) cur.limit = cur.items.reduce((s, it) => s + St.timing(St.q(it.qid))[0], 0);
  open();
  const reps = cur.items.filter(it => it.rep).length;
  if (reps && window.App) App.toast(reps === cur.items.length ? 'You\'ve done every new question in this topic, so these are repeats, oldest first.' : `${reps} of these ${reps === 1 ? 'is a repeat' : 'are repeats'}: you\'ve used up the new questions in this topic.`);
}
/* while a practice screen covers the page, nothing behind it can be clicked, tabbed to or pressed. Without this the Start button that opened
   the screen keeps the keyboard, and Enter starts another set instead of checking the answer */
function cover(on){
  for (const q of ['.skip', '#top', '#main', '#foot', '#tabbar']){ const x = $(q); if (x) x.inert = on; }
  const a = document.activeElement; if (on && a && a !== document.body && !$('#session').contains(a)) a.blur();
}
function open(){
  const el = $('#session'); el.hidden = false; document.body.classList.add('in-session'); cover(true);
  el.innerHTML = shell(); cur._drawn = null; cur._sec = null;
  bind(); X().hooks.open(); draw(); saveLive();
  const d = $('.ss', el); d.tabIndex = -1; d.focus({ preventScroll: true });
  clearInterval(tick); tick = setInterval(onTick, 250);
}
/* ---- saving and resuming ---- */
function saveLive(){
  if (!cur || cur.review === 'done') return false;
  const c = cur.cfg; cur._saved = Date.now();
  return cur.ok = St.live.put({ id: cur.id, v: 2, at: new Date().toISOString(), title: cur.title, section: cur.section, kind: cur.kind, mode: cur.mode, limit: cur.limit, used: Math.round(cur.used * 10) / 10, i: cur.i, review: !!cur.review,
    extra: c.extra, resume: c.resume, total: c.total, spec: c.spec, planned: cur.planned, task: window.App && App.peekTask ? App.peekTask() : null, items: cur.items });
}
const answeredOf = o => (o.items || []).filter(it => (it.choice != null && it.choice !== '') || it.dk).length;
/* can this saved set still be opened? Sets with nothing answered yet have nothing to save (a full test's module does: its clock) */
function valid(o){
  if (!o || !Array.isArray(o.items) || !o.items.length) return false;
  if (o.resume && (!resumers[o.resume.type] || !resumers[o.resume.type](o))) return false;
  if (!answeredOf(o) && o.kind !== 'mock') return false;
  return o.items.every(it => St.q(it.qid));
}
/* every unfinished practice set, newest first (Word Match rounds and lessons keep their own: o.type) */
const saves = () => St.DATA.bank ? St.live.all().filter(o => !o.type && valid(o)) : [];
const savedSet = id => { const o = St.live.get(id); return o && !o.type && valid(o) ? o : null; };
/* old leftovers nobody can open any more (nothing answered, or a finished test's module): cleared when the site opens, a day later */
function tidy(){ for (const o of St.live.all()) if (!o.type && !valid(o) && Date.now() - new Date(o.at || 0).getTime() > 864e5) St.live.drop(o.id); St.live.trim(); }
function restore(o){
  const extraCfg = o.resume ? resumers[o.resume.type](o) : {};
  if (!extraCfg) { St.live.drop(o.id); return false; }
  const cfg = Object.assign({ title: o.title, section: o.section, kind: o.kind, mode: o.mode, limitSec: o.limit, extra: o.extra, resume: o.resume, total: o.total, spec: o.spec }, extraCfg);
  cur = { id: o.id === 'old' ? newId() : o.id, planned: o.planned || o.items.length, cfg, title: o.title, section: o.section, kind: o.kind, mode: o.mode, i: Math.min(o.i || 0, o.items.length - 1), paused: false, reading: false, hideClock: false, elim: false, hlOn: false, wide: '',
    items: o.items, limit: o.limit, used: o.used || 0, last: Date.now(), away: 0, hash: location.hash, review: !!o.review };
  if (o.id === 'old') St.live.drop('old');                                               // from the single slot older versions used to its own key
  if (window.App && App.setTask) App.setTask(o.task ? Object.assign({}, o.task, { at: Date.now() }) : null);
  return true;
}
/* task: the plan task it's being continued from, when that isn't the one it was started from (a catch-up, for example) */
function resume(id, task){ const o = savedSet(id); if (!o) return false; if (task) o.task = task; if (!restore(o)) return false; open(); return true; }
function finishSaved(id){ const o = savedSet(id); if (!o || !restore(o)) return false; endNow(); return true; }
/* the same questions again with a clean slate and a full clock */
function startAgain(id){
  const o = savedSet(id); if (!o) return false;
  if (window.App && App.setTask) App.setTask(o.task ? Object.assign({}, o.task, { at: Date.now() }) : null);
  St.live.drop(id);
  start({ title: o.title, section: o.section, kind: o.kind, mode: o.mode, extra: o.extra, spec: o.spec, limitSec: o.kind === 'module' ? (o.section === 'RW' ? 32 : 35) * 60 : undefined, items: o.items.map(it => ({ qid: it.qid, twinOf: it.twinOf, rep: it.rep })) });
  return true;
}

const X = () => window.Access;      // accommodations and test tools (js/access.js)
const plainSec = s => s === 'Math' ? 'Math' : 'Reading and Writing';
const realTest = () => cur.kind === 'mock' || cur.kind === 'module';      // screens that should behave exactly like test day
function tools(){
  const isM = cur.section === 'Math';
  return `${isM ? '<button class="ss-tool" data-act="calc" aria-expanded="false"><span aria-hidden="true">▦</span> Calculator</button><button class="ss-tool" data-act="ref"><span aria-hidden="true">𝑥²</span> Reference</button>' : `<button class="ss-tool${cur.hlOn ? ' on' : ''}" data-act="hl" aria-pressed="${cur.hlOn}" title="Highlight everything you select. Or just select words any time and pick a color."><span aria-hidden="true">✎</span> Highlights &amp; Notes</button>`}
      <button class="ss-tool" data-act="moretools" aria-expanded="false" aria-haspopup="true"><span aria-hidden="true">⋮</span> More</button>
      <button class="ss-tool ss-exit" data-act="exit">Exit</button>`;
}
function shell(){
  return `<div class="ss${cur.hlOn ? ' hl-on' : ''}" role="dialog" aria-label="${esc(cur.title)}">
  <header class="ss-top">
    <div class="ss-l"><div class="ss-title">${esc(cur.title)}</div><button class="ss-link" data-act="dir">Directions ▾</button></div>
    <div class="ss-c"><div class="ss-clock" id="ssClock" aria-live="off">0:00</div><div class="ss-cb"><button class="ss-hide" data-act="hideclock" aria-label="Hide or show the timer">Hide</button><button class="ss-hide" data-act="pause">Pause</button></div></div>
    <div class="ss-r" id="ssTools"></div>
  </header>
  <div class="ss-dash" aria-hidden="true"></div>
  <div class="ss-body" id="ssBody"></div>
  <footer class="ss-foot">
    <div class="ss-who"><span class="ss-mode">${cur.cfg.next ? 'Starting check' : cur.kind === 'mock' ? 'Practice test' : cur.mode === 'check' ? 'Check each answer' : cur.mode === 'timed' ? 'Timed' : 'Test mode'}</span></div>
    <button class="ss-nav" data-act="grid" id="ssNav" aria-expanded="false">Question 1 of ${cur.cfg.total || cur.items.length} ▴</button>
    <div class="ss-btns"><button class="btn ghost" data-act="dk" id="ssDk" hidden>I don't know</button><button class="btn ghost" data-act="back" id="ssBack">Back</button><button class="btn pri" data-act="next" id="ssNext">Next</button></div>
  </footer>
  <div class="ss-grid" id="ssGrid" hidden></div>
  <div class="ss-calc" id="ssCalc" hidden></div>
  <div class="ss-more" id="ssMore" role="group" aria-label="More tools" hidden></div>
  <div class="ss-pause" id="ssPause" role="dialog" aria-label="Paused" hidden><div><h2>Paused</h2><p>The clock is stopped and the question is hidden. Your answers are saved, so take as long as you need.</p><button class="btn pri" data-act="resume">Resume</button>${realTest() && !St.state.settings.ban ? '<p class="muted small">On test day, only students approved for breaks as needed can pause. To practice without it, use <b>More → Unscheduled break</b> instead: the clock keeps running.</p>' : ''}</div></div>
  <div class="ss-pause" id="ssBreak" role="dialog" aria-label="Unscheduled break" hidden><div><h2>Unscheduled break</h2><p>The question is hidden, but <b>the clock is still running</b>, like on test day.</p><p class="brk" id="ssBrkT"></p><button class="btn pri" data-act="backtotest">Back to the test</button></div></div>
</div>`;
}
function curItem(){ return cur.items[cur.i]; }
function draw(){
  if (!cur) return;
  if (cur.review) return drawReview();
  const it = curItem(), qq = St.q(it.qid), body = $('#ssBody');
  const fresh = cur._drawn !== cur.i + '|' + it.qid;
  if (cur._sec !== qq.s){ cur._sec = cur.section = qq.s; $('#ssTools').innerHTML = tools(); if (qq.s !== 'Math'){ $('#ssCalc').hidden = true; $('.ss').classList.remove('calc-on'); } }
  const key = cur.i + '|' + it.qid;
  if (cur._drawn !== key){
    // a new question: build the passage once, so highlights and scroll position survive every tap on an answer
    const hasPass = !!(qq.p && qq.p.trim());
    body.className = 'ss-body' + (hasPass ? ' split' + (cur.wide || '') : ' single');
    body.innerHTML = `${hasPass ? `<section class="ss-pass" id="ssPass"><div class="psg">${it.hl || S.rich(qq.p)}</div></section><div class="ss-div"><button data-act="widep" aria-label="Make the passage wider" title="Make the passage wider">▶</button><button data-act="wideq" aria-label="Make the question wider" title="Make the question wider">◀</button></div>` : ''}<section class="ss-q" id="ssQ"></section>`;
    body.scrollTop = 0; cur._drawn = key; cur._fb = false;
  }
  drawQ(it, qq);
  X().hooks.drawn(fresh, qq.s);
}
function drawQ(it, qq){
  const box = $('#ssQ'), a = document.activeElement, keep = a && box.contains(a) ? (a.dataset.ch ? `[data-ch="${a.dataset.ch}"]` : a.dataset.x ? `[data-x="${a.dataset.x}"]` : a.dataset.act ? `[data-act="${a.dataset.act}"]` : null) : null;
  const choicesHTML = qq.c ? `<div class="choices" role="radiogroup" aria-label="Answer choices">${qq.c.map((c, k) => {
      const L = 'ABCD'[k], sel = it.choice === L, struck = it.struck[L];
      let cls = 'ch' + (sel ? ' sel' : '') + (struck ? ' struck' : '');
      if (it.checked){ if (L === qq.a) cls += ' right'; else if (sel) cls += ' wrong'; }
      return `<div class="ch-row"><button class="${cls}" data-ch="${L}" role="radio" aria-checked="${sel}" ${it.checked ? 'disabled' : ''}><span class="ch-l">${L}</span><span class="ch-t">${S.rich(c)}</span></button>${cur.elim && !it.checked ? `<button class="ch-x${struck ? ' on' : ''}" data-x="${L}" aria-label="${struck ? 'Undo strike' : 'Strike out'} ${L}">${struck ? 'Undo' : `<s>${L}</s>`}</button>` : ''}</div>`;
    }).join('')}</div>`
    : `<div class="spr"><label for="sprIn">Your answer</label><input id="sprIn" inputmode="text" autocomplete="off" maxlength="7" value="${esc(it.choice || '')}" ${it.checked ? 'disabled' : ''}><div class="spr-prev" id="sprPrev">${it.choice ? 'Answer preview: ' + esc(it.choice) : ''}</div><p class="spr-help">Type a number, fraction (like 3/4) or decimal. Negative: start with −.</p></div>`;
  const fb = it.checked ? `<div class="fb ${it.ok ? 'ok' : 'no'}"><div class="fb-h">${it.ok ? 'Correct.' : 'Not quite.'}${it.twinOf ? ' <span class="pill">twin of an earlier miss</span>' : ''}${it.rep ? ' <span class="pill">you\'ve seen this one before</span>' : ''}</div>${Explain.block(qq, {choice: it.choice, ok: it.ok, inSession: true})}</div>` : '';
  const tgt = St.timing(qq);
  box.innerHTML = `<div class="ss-qhead"><span class="qnum">${cur.i + 1}</span>
      <button class="mark${it.marked ? ' on' : ''}" data-act="mark" aria-pressed="${it.marked}"><span class="bm" aria-hidden="true"></span>Mark for Review</button>
      ${qq.c ? `<button class="elim${cur.elim ? ' on' : ''}" data-act="elim" aria-pressed="${cur.elim}" title="Cross out answers you think are wrong" aria-label="Answer eliminator"><s>ABC</s></button>` : ''}
      ${realTest() || cur.cfg.next ? '' : `<span class="qtimer" id="qTimer" title="Time on this question (target ${mmss(tgt[0])})"></span>`}
    </div>
    <div class="prompt">${it.hlq || S.promptHTML(qq.q)}</div>
    ${choicesHTML}
    ${fb}
    ${it.checked ? `<div class="after"><button class="lnk" data-act="save">${St.state.saved[it.qid] ? '★ Saved' : '☆ Save this question'}</button>${window.SITE.FEEDBACK_URL ? `<a class="lnk" target="_blank" rel="noopener" href="${esc(reportLink(it.qid))}">Report a problem with this question</a>` : ''}</div>` : ''}`;
  if (keep){ const f = $(keep, box); if (f && !f.disabled) f.focus({ preventScroll: true }); }
  $('#ssNav').textContent = `Question ${cur.i + 1} of ${total()} ▴`;
  $('#ssNav').disabled = false;
  $('#ssBack').hidden = false; $('#ssBack').disabled = cur.i === 0;
  const dk = $('#ssDk'); dk.hidden = !cur.cfg.next; dk.classList.toggle('on', !!it.dk); dk.setAttribute('aria-pressed', String(!!it.dk));
  const inp = $('#sprIn');
  if (inp && !it.checked) inp.addEventListener('input', () => { it.choice = inp.value.trim() || null; if (it.choice && it.dk){ it.dk = false; $('#ssDk').classList.remove('on'); $('#ssDk').setAttribute('aria-pressed', 'false'); } $('#sprPrev').textContent = it.choice ? 'Answer preview: ' + it.choice : ''; nextState(); saveLive(); });
  nextState();
  cur.reading = it.checked;
  updateClock();
  if (it.checked && !cur._fb){ cur._fb = true; const el = $('.fb', box); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function nextState(){
  const it = curItem(), next = $('#ssNext'), empty = it.choice == null || it.choice === '';
  if (cur.mode === 'check' && !it.checked && !empty){ next.textContent = 'Check'; next.disabled = false; }
  else if (cur.mode === 'check' && !it.checked){ next.textContent = 'Skip'; next.disabled = false; }
  else { next.textContent = 'Next'; next.disabled = false; }
}
/* ---- the review page at the end of every set, like the one at the end of a real module ---- */
/* the starting check picks each question when it's first opened, so some of its squares have no question behind them yet */
const total = () => cur.cfg.total || cur.items.length;
const hasAns = it => it.choice != null && it.choice !== '';
function gridHTML(){
  return `<div class="rgrid">${Array.from({ length: total() }, (_, k) => { const it = cur.items[k] || {}, has = hasAns(it);
    return `<button class="rg${has || it.dk ? ' ans' : ''}${it.dk ? ' dk' : ''}${it.marked ? ' mkd' : ''}${!cur.review && k === cur.i ? ' cur' : ''}${it.checked ? (it.ok ? ' okc' : ' noc') : ''}" data-go="${k}" aria-label="Question ${k + 1}, ${has ? 'answered' : it.dk ? 'answered: I don\'t know' : 'unanswered'}${it.marked ? ', marked for review' : ''}">${k + 1}</button>`; }).join('')}</div>`;
}
const legend = () => `<p class="rlegend">${cur.review ? '' : '<span><i class="lg-cur" aria-hidden="true"></i>Current</span>'}<span><i class="lg-un" aria-hidden="true"></i>Unanswered</span><span><i class="lg-mk" aria-hidden="true"></i>For Review</span>${cur.cfg.next ? '<span><i class="lg-dk" aria-hidden="true">?</i>I don\'t know</span>' : ''}${cur.mode === 'check' ? '<span><i class="lg-ok" aria-hidden="true"></i>Right</span><span><i class="lg-no" aria-hidden="true"></i>Missed</span>' : ''}</p>`;
function drawReview(){
  const body = $('#ssBody'); body.className = 'ss-body single'; cur._drawn = null;
  const left = total() - cur.items.filter(it => hasAns(it) || it.dk).length, mk = cur.items.filter(it => it.marked).length;
  const timed = cur.mode === 'timed';
  body.innerHTML = `<section class="ss-review"><h2 tabindex="-1" id="rvH">Check Your Work</h2>
    <p>${realTest() ? 'On test day, you can\'t move on until this module\'s time runs out, so use every minute to check.' : 'Tap any question number to go back to it.'}<br>${realTest() ? `Here, press <b>Next</b> when you're ready.` : `Press <b>${cur.mode === 'check' ? 'Finish' : 'Submit'}</b> when you're done.`}</p>
    <div class="rcard"><div class="rcard-h"><b>${esc(cur.kind === 'mock' || cur.cfg.next ? cur.title : plainSec(cur.section) + ' questions')}</b>${legend()}</div>${gridHTML()}</div>
    <p class="rsum">${left ? `<b class="bad">${left} unanswered.</b> ${cur.cfg.next ? 'Answer them, or press I don\'t know. Ones you never open are left out of your result, which makes it less exact.' : timed || cur.mode === 'test' ? 'There\'s no penalty for guessing, so never leave a blank.' : ''}` : 'Every question has an answer.'}${mk ? ` <b>${mk}</b> marked for review.` : ''}</p></section>`;
  $('#ssNav').textContent = 'Review page'; $('#ssNav').disabled = true;
  $('#ssBack').hidden = false; $('#ssBack').disabled = false; $('#ssDk').hidden = true;
  const n = $('#ssNext'); n.disabled = false; n.textContent = realTest() ? 'Next' : cur.mode === 'check' ? 'Finish' : 'Submit';
  const h = $('#rvH'); if (h) h.focus({ preventScroll: true });
  updateClock(); X().hooks.drawn(!cur._rv, cur.section); cur._rv = true;
}
function drawGrid(){
  $('#ssGrid').innerHTML = `<div class="gr-in"><div class="gr-h"><b>${esc(cur.kind === 'mock' || cur.cfg.next ? cur.title : plainSec(cur.section) + ' questions')}</b><button class="x" data-act="grid" aria-label="Close">✕</button></div>${legend()}${gridHTML()}
    <div class="center"><button class="btn" data-act="toreview">Go to Review Page</button></div></div>`;
}
function toggleGrid(show){ const g = $('#ssGrid'); if (show){ drawGrid(); g.hidden = false; } else g.hidden = true; $('#ssNav').setAttribute('aria-expanded', String(!!show)); }

/* ---- the clock ----
   Timed work: the clock keeps running when you switch tabs, exactly like test day (Pause stops it).
   Untimed work: time away counts for up to 3 minutes (enough for a calculator), so a forgotten tab doesn't ruin your stats. */
function onTick(){
  if (!cur || cur.review === 'done') return;
  const now = Date.now(); let dt = (now - cur.last) / 1000; cur.last = now;
  if (cur.paused) return;
  if (cur.mode !== 'timed'){
    if (document.hidden || dt > 5){ const room = Math.max(0, 180 - cur.away); cur.away += dt; dt = Math.min(dt, room); }
    else cur.away = 0;
  }
  if (!cur.review && !cur.reading && !cur.brk) curItem().sec += dt;
  if (!cur.reading || cur.mode !== 'check') cur.used += dt;
  if (cur.limit && cur.used >= cur.limit){ finish(true); return; }
  if (cur.limit && !cur._five && cur.limit >= 900 && cur.limit - cur.used <= 300){ cur._five = true; cur.hideClock = false; const b = $('.ss-hide'); if (b) b.textContent = 'Hide'; if (window.App) App.toast(cur.cfg.next ? '5 minutes left.' : '5 minutes left in this module.'); }
  if (now - (cur._saved || 0) > 5000) saveLive();
  updateClock();
}
function updateClock(){
  const c = $('#ssClock'); if (!c) return;
  if (cur.brk){ const b = $('#ssBrkT'); if (b) b.textContent = mmss(cur.limit ? cur.limit - cur.used : cur.used); }
  if (cur.hideClock){ c.textContent = ''; c.className = 'ss-clock hidden'; }
  else if (cur.limit){ const left = cur.limit - cur.used; c.textContent = mmss(left); c.className = 'ss-clock' + (left <= 300 ? ' low' : ''); }
  else { c.textContent = mmss(cur.used); c.className = 'ss-clock'; }
  const qt = $('#qTimer');
  if (qt && !cur.review){
    const it = curItem(), [tg, bail] = St.timing(St.q(it.qid)), s = it.sec;
    qt.textContent = mmss(s);
    qt.className = 'qtimer' + (s > bail ? ' over' : s > tg ? ' warn' : '');
    if (cur.section === 'RW' && s > bail && !it.checked && !it._nudged){ it._nudged = true; window.App && App.toast('That\'s 1:30+. Bail rule: best guess, Mark for Review, move on.'); }
  }
}
/* the starting check: questions are picked one at a time from the answers so far, up to the one being opened. Going back and changing an answer is fine:
   it counts in the result, and the questions already picked stay the same */
function fill(k){
  if (!cur.cfg.next) return;
  for (const it of cur.items) it.ok = it.dk ? false : hasAns(it) ? isRight(St.q(it.qid), it.choice) : null;
  while (cur.items.length <= k && cur.items.length < cur.cfg.total){ const nx = cur.cfg.next(cur.items); if (!nx) break; cur.items.push(newItem({ qid: nx })); }
}
function go(k){ if (!cur) return; fill(k); cur.review = false; cur._rv = false; cur.i = Math.max(0, Math.min(cur.items.length - 1, k)); toggleGrid(false); draw(); saveLive(); }
const DESMOS = 'https://www.desmos.com/testing/cb-digital-sat/graphing';
/* the calculator: Desmos's College Board version, in a panel you can move, so you never leave the question */
function calc(){
  const el = $('#ssCalc'), show = el.hidden, btn = $('[data-act=calc]');
  if (show && !el.innerHTML) el.innerHTML = `<div class="calc-h" id="calcH"><b>Calculator</b><span><a href="${DESMOS}" target="_blank" rel="noopener">Open in a tab ↗</a><button data-act="calcbig" aria-label="Make the calculator bigger or smaller">⤢</button><button data-act="calc" aria-label="Close the calculator">✕</button></span></div>${navigator.onLine === false ? `<p class="calc-off">The calculator needs an internet connection. Everything else here works offline.</p>` : `<iframe src="${DESMOS}" title="Desmos graphing calculator"></iframe>`}`;
  el.hidden = !show; $('.ss').classList.toggle('calc-on', show); if (btn) btn.setAttribute('aria-expanded', String(show));
  const h = $('#calcH');
  if (h && !h._b){ h._b = true; h.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button') || innerWidth <= 820) return; const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; h.setPointerCapture(e.pointerId); el.classList.add('drag');
    const mv = m => { el.style.left = Math.max(0, Math.min(innerWidth - 120, m.clientX - dx)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 60, m.clientY - dy)) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; };
    const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); el.classList.remove('drag'); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); }); }
}
function select(L){ const it = curItem(); if (it.checked) return; it.choice = L; it.dk = false; it.struck[L] = false; draw(); saveLive(); }
function bind(){
  const root = $('#session');
  root.onclick = e => {
    const t = e.target.closest('[data-act],[data-ch],[data-x],[data-go]');
    const mk = cur && e.target.closest('mark'), more = $('#ssMore');
    if (more && !more.hidden && !e.target.closest('#ssMore,[data-act=moretools]')) more.hidden = true;
    if (mk && !(t && t.dataset.ch)){ X().openNote(mk, saveHL); return; }
    X().closeNote();
    if (!t || !cur) { if (cur && !e.target.closest('#ssGrid')) toggleGrid(false); return; }
    if (t.dataset.go != null) return go(+t.dataset.go);
    if (t.dataset.x){ const it = curItem(), L = t.dataset.x; it.struck[L] = !it.struck[L]; if (it.struck[L] && it.choice === L) it.choice = null; draw(); return saveLive(); }
    if (t.dataset.ch) return select(t.dataset.ch);
    const a = t.dataset.act;
    if (a === 'next') return next();
    if (a === 'dk'){ const it = curItem(); if (it.dk){ it.dk = false; draw(); return saveLive(); } it.choice = null; it.dk = true; return next(); }
    if (a === 'back') return cur.review ? go(total() - 1) : go(cur.i - 1);
    if (a === 'mark'){ const it = curItem(); it.marked = !it.marked; draw(); return saveLive(); }
    if (a === 'elim'){ cur.elim = !cur.elim; return draw(); }
    if (a === 'grid') return toggleGrid($('#ssGrid').hidden);
    if (a === 'toreview'){ toggleGrid(false); cur.review = true; saveLive(); return draw(); }
    if (a === 'pause') return pause(true);
    if (a === 'resume') return pause(false);
    if (a === 'widep' || a === 'wideq'){ const w = a === 'widep' ? ' wide-p' : ' wide-q'; cur.wide = cur.wide ? (cur.wide === w ? w : '') : w; $('#ssBody').className = 'ss-body split' + cur.wide; return; }
    if (X().act(a, t)) return;
    if (a === 'ubreak' || a === 'backtotest'){ cur.brk = a === 'ubreak'; if (cur.brk) X().hooks.quiet(); $('#ssBreak').hidden = !cur.brk; updateClock(); const f = cur.brk ? $('[data-act=backtotest]') : $('[data-act=moretools]'); if (f) f.focus({ preventScroll: true }); return; }
    if (a === 'hideclock'){ cur.hideClock = !cur.hideClock; t.textContent = cur.hideClock ? 'Show' : 'Hide'; return updateClock(); }
    if (a === 'calc') return calc();
    if (a === 'calcbig') return $('#ssCalc').classList.toggle('big');
    if (a === 'ref') return App.modal('Math reference', window.Content.referenceSheet());
    if (a === 'dir') return App.modal('Directions', window.Content.directions(cur.section, cur.mode));
    if (a === 'hl') return toggleHL();
    if (a === 'save'){ const it = curItem(); if (St.state.saved[it.qid]) delete St.state.saved[it.qid]; else St.state.saved[it.qid] = new Date().toISOString(); St.save(); return draw(); }
    if (a === 'exit') return askExit();
  };
  root.onpointerdown = e => { ptr = e.pointerType; down = true; if (!e.target.closest('#ssSel')) X().closeSel(); };
  root.onpointercancel = () => { down = false; };
  root.onpointerup = () => { down = false; setTimeout(() => { if (!cur) return; if (cur.hlOn) highlight(true); else onSelect(); }, 10); };
  document.onkeydown = e => {
    if (!cur || cur.review === 'done' || ($('#modal') && !$('#modal').hidden)) return;
    if (cur.paused || cur.brk){ if (e.code === 'KeyP' && e.altKey && (e.ctrlKey || e.metaKey) && cur.paused){ e.preventDefault(); pause(false); } return; }
    if (X().key(e, keyApi)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target, el = tg.closest ? tg.closest('button,a,summary') : null;
    if (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT'){ if (e.key === 'Enter' && tg.id === 'sprIn'){ e.preventDefault(); next(); } return; }
    if (e.key === 'Enter'){
      if (tg.tagName === 'MARK') return X().openNote(tg, saveHL);
      if (el && el.dataset.ch && el.getAttribute('aria-checked') === 'true'){ e.preventDefault(); return next(); }   // Enter again on the picked answer moves on
      if (el) return;                                                                                                // any other focused button does its own job, and only that
      e.preventDefault(); return next();                                                                             // or the same keypress would also press the Next button that gets the focus, and skip the explanation
    }
    if (e.key === 'Escape'){ X().closeSel(); const m = $('#ssMore'); if (m && !m.hidden){ m.hidden = true; const b = $('[data-act=moretools]'); if (b){ b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); } return; } X().closeNote(); return toggleGrid(false); }
    if (cur.review){ if (e.key === 'ArrowLeft') go(total() - 1); return; }
    const it = curItem();
    if (/^[a-d]$/i.test(e.key) && St.q(it.qid).c && !it.checked) select(e.key.toUpperCase());
    else if (e.key === 'ArrowRight' && cur.i < total() - 1) go(cur.i + 1);
    else if (e.key === 'ArrowLeft' && cur.i > 0) go(cur.i - 1);
  };
}
function pause(on){
  cur.paused = on; cur.last = Date.now(); $('#ssPause').hidden = !on; if (on){ X().hooks.quiet(); saveLive(); }
  const t = $('#toast'); if (on && t) t.classList.remove('on', 'act');
  const f = on ? $('[data-act=resume]') : $('.ss-c [data-act=pause]'); if (f) f.focus({ preventScroll: true });
}
/* what the keyboard shortcuts can do to the choices */
const keyApi = {
  hl: () => toggleHL(),
  pick(L){ const it = curItem(); if (cur.review || it.checked || !St.q(it.qid).c) return; if (it.choice === L){ it.choice = null; draw(); saveLive(); } else select(L); },
  strike(L){ const it = curItem(); if (cur.review || it.checked || !St.q(it.qid).c) return; cur.elim = true; it.struck[L] = !it.struck[L]; if (it.struck[L] && it.choice === L) it.choice = null; draw(); saveLive(); }
};
/* ---- highlights and notes: select words in the passage or the question and pick from the bar that pops up. Tap a highlight to change it, add a
   note or remove it. With the Highlights & Notes button on, every selection is highlighted right away instead.
   Saved with the question until the set is finished. ---- */
function saveHL(){ if (!cur || cur.review) return; const it = curItem(), p = $('#ssPass .psg'), q = $('#ssQ .prompt'); if (p) it.hl = p.querySelector('mark') ? p.innerHTML : undefined; if (q) it.hlq = q.querySelector('mark') ? q.innerHTML : undefined; saveLive(); }
function toggleHL(){
  if (highlight(false)) { cur.hlOn = true; }
  else cur.hlOn = !cur.hlOn;
  const b = $('#ssTools [data-act=hl]'); if (b){ b.classList.toggle('on', cur.hlOn); b.setAttribute('aria-pressed', String(cur.hlOn)); }
  $('.ss').classList.toggle('hl-on', cur.hlOn);
  App.toast(cur.hlOn ? 'Highlighter on: whatever you select is highlighted right away.' : 'Highlighter off. You can still select words and pick a color from the bar that pops up.');
}
/* words selected in the passage or the question: offer the highlight bar (js/access.js). A finger's selection ends without a pointer event on
   iPhones and iPads, so the browser's own "selection changed" is watched too, once it has been still for a moment. */
let ptr = 'mouse', down = false, selT = null;
const selBox = r => ['#ssPass .psg', '#ssQ .prompt'].map(x => $(x)).find(x => x && x.contains(r.commonAncestorContainer));
function onSelect(){
  const sel = window.getSelection(); if (!cur || cur.review || cur.paused || cur.brk || !sel || sel.isCollapsed || !sel.rangeCount) return;
  const r = sel.getRangeAt(0).cloneRange(); if (!r.toString().trim() || !selBox(r)) return;
  const at = r.commonAncestorContainer, inEl = at.nodeType === 1 ? at : at.parentElement; if (inEl.closest('mark')) return;      // inside one highlight: the click already opened its own box
  X().closeNote();
  X().openSel(r, ptr !== 'mouse', kind => {
    if (!cur || !selBox(r)) return;
    const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(r);
    const g = highlight(true), marks = g ? [...document.querySelectorAll(`#ssBody mark[data-g="${g}"]`)] : [...document.querySelectorAll('#ssBody mark')].filter(m => r.intersectsNode(m));      // already highlighted: change that one
    s2.removeAllRanges(); if (!marks.length) return;
    if (kind !== 'note'){ marks.forEach(m => { m.classList.remove('c2', 'c3', 'ul'); if (kind) m.classList.add(kind); }); return saveHL(); }
    X().openNote(marks[0], saveHL); const t = document.getElementById('ntTx'); if (t) t.focus();
  });
}
document.addEventListener('selectionchange', () => {
  if (!cur) return; clearTimeout(selT); const s = window.getSelection();
  if (!s || s.isCollapsed){ if (!X().selHeld()) X().closeSel(); return; }
  if (!down || ptr !== 'mouse') selT = setTimeout(() => { if (cur && (!down || ptr !== 'mouse') && !X().selHeld()) onSelect(); }, 350);
});
function highlight(quiet){
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount || cur.review) return false;
  const r = sel.getRangeAt(0), psg = selBox(r); if (!psg) return false;
  // wrap each piece of text in the selection, so it works across lines, italics and paragraphs
  const w = document.createTreeWalker(psg, NodeFilter.SHOW_TEXT), nodes = [], maths = new Set(); let n;
  while ((n = w.nextNode())) if (r.intersectsNode(n) && n.data.trim() && !n.parentElement.closest('mark,svg')){ const m = n.parentElement.closest('.math'); if (m) maths.add(m); else nodes.push(n); }      // a formula is highlighted whole, never cut in half
  let did = false; const g = Date.now().toString(36), wrap = x => { const m = document.createElement('mark'); m.dataset.g = g; if (!did) m.tabIndex = 0; x.parentNode.insertBefore(m, x); m.appendChild(x); did = true; };
  for (const nd of nodes){
    let node = nd; const a = nd === r.startContainer ? r.startOffset : 0, b = nd === r.endContainer ? r.endOffset : nd.length;
    if (b <= a) continue;
    if (b < node.length) node.splitText(b); if (a > 0) node = node.splitText(a);
    wrap(node);
  }
  maths.forEach(wrap);
  sel.removeAllRanges();
  if (did) saveHL();
  return did ? g : false;
}

function next(){
  const it = curItem();
  if (cur.review) return finish(false);
  if (cur.mode === 'check' && !it.checked && it.choice != null && it.choice !== ''){
    it.checked = true; it.ok = isRight(St.q(it.qid), it.choice); cur.reading = true; cur._fb = false;
    draw(); saveLive(); const n = $('#ssNext'); if (n) n.focus({ preventScroll: true }); return;
  }
  fill(cur.i + 1);
  if (cur.i < cur.items.length - 1) return go(cur.i + 1);
  cur.review = true; draw(); saveLive();
}
function askExit(){
  if (!cur) return;
  const answered = answeredOf(cur), test = !!cur.cfg.resume, keep = answered || cur.kind === 'mock', tot = cur.cfg.total || cur.items.length, task = window.App && App.peekTask ? App.peekTask() : null;
  const where = cur.kind === 'mock' ? 'the practice test\'s page and on <b>Practice</b>' : task ? '<b>Today</b> (the task will say Continue) and on <b>Practice</b>' : '<b>Practice</b> and <b>Today</b>, under Unfinished';
  App.modal('Leave this session?', `<p>${answered ? `You've answered <b>${answered} of ${tot}</b>. ${cur.limit ? 'Your answers and the clock are saved.' : 'Your answers are saved.'}` : 'You haven\'t answered anything yet.'}</p>
    <div class="choice-cards"><button class="cc" data-m="stay"><b>Keep going</b></button>
    ${keep ? `<button class="cc" data-m="later"><b>Save and exit</b><small>Come back any time, even another day. It waits for you on ${where}.</small></button>` : ''}
    ${answered && !test ? `<button class="cc" data-m="end"><b>End now and see results</b><small>Only the ${answered === 1 ? 'question' : answered + ' questions'} you answered count${answered === 1 ? 's' : ''}. The rest are dropped.</small></button>` : ''}
    ${!keep ? '<button class="cc" data-m="quit"><b>Leave</b><small>There\'s nothing to save yet.</small></button>' : ''}</div>`, m => {
      if (!cur) return;
      if (m === 'later'){ const ok = saveLive(), mock = cur.kind === 'mock'; close(true); App.route(); App.toast(!ok ? 'Your browser didn\'t let the site save this. Private windows and full storage often do that.' : mock ? 'Saved. Press Continue when you\'re ready.' : task ? 'Saved. This task now says Continue.' : 'Saved. It\'s under Unfinished on Practice and Today.'); }
      else if (m === 'end') endNow();
      else if (m === 'quit') { close(); App.route(); }
    });
}
/* stop here: only answered questions count */
function endNow(){
  cur.items = cur.items.filter(it => (it.choice != null && it.choice !== '') || it.dk);
  if (!cur.items.length){ close(); return App.route(); }
  finish(false);
}
function close(keep){
  clearInterval(tick); tick = null; document.onkeydown = null; X().hooks.close();
  const el = $('#session'); el.hidden = true; el.innerHTML = ''; document.body.classList.remove('in-session'); cover(false); $('#main').focus({ preventScroll: true });
  const id = cur && cur.id; cur = null; if (!keep && id) St.live.drop(id);
}
function finish(timeUp){
  if (!cur || cur.review === 'done') return;
  if (cur.cfg.next){
    // the starting check: what they never opened is left out; what they looked at and left blank counts as "I don't know"
    cur.items = cur.items.filter(it => hasAns(it) || it.dk || it.sec >= 1);
    for (const it of cur.items){ it.ok = null; if (!hasAns(it)) it.dk = true; }
    if (!cur.items.some(it => hasAns(it) || it.dk)){ close(); App.route(); App.toast('Nothing was answered, so there\'s no result yet. Start again whenever you like.'); return; }
  }
  for (const it of cur.items){ if (it.choice === '') it.choice = null; if (it.ok == null) it.ok = it.choice != null ? isRight(St.q(it.qid), it.choice) : false; delete it.hl; delete it.hlq; delete it._nudged; }
  const att = St.record({ kind: cur.kind, title: cur.title, section: cur.cfg.section === 'Both' ? 'Both' : cur.section, mode: cur.mode, items: cur.items, totalSec: cur.used, extra: cur.cfg.extra, timeUp: !!timeUp });
  cur.review = 'done';
  const cfg = cur.cfg, items = cur.items, used = cur.used, title = cur.title, limit = cur.limit, planned = cur.planned;
  close();
  if (cfg.onDone){ cfg.onDone(att, { items, timeUp, used, limit }); return; }
  App.showResults(att, { items, timeUp, used, title, cfg, planned });
}
window.addEventListener('pagehide', () => saveLive());
/* the same set was finished or deleted in another tab: close it here too, instead of bringing it back */
window.addEventListener('live-sync', e => { const d = e.detail; if (!cur || cur.review === 'done' || !d.gone || (d.key !== null && d.key !== St.live.key(cur.id))) return; close(true); App.route(); App.toast('This set was finished or deleted in another tab.'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveLive(); });
/* the browser's Back button during a session: stay on the question and ask what to do */
function guardBack(){
  if (!cur) return false;
  if (location.hash !== cur.hash){ history.pushState(null, '', cur.hash || '#/'); if ($('#modal').hidden) askExit(); }
  return true;
}

/* what the More menu and Help need to know about the open set */
const info = () => cur ? { section: cur.section, limit: cur.limit, i: cur.i, n: cur.cfg.total || cur.items.length, kind: cur.kind, mode: cur.mode, hlOn: cur.hlOn } : {};
window.Session = { info, cover, start, saves, savedSet, answeredOf, resume, finishSaved, startAgain, tidy, resumers, guardBack, DESMOS, pick, comebacks, comebacksDue, twinsOf, genFrom, openMisses, twinFor, rwModule, mathModule, checkSPR, isRight, poolIds, genMath, stock, mmss, shuffle, get active(){ return !!cur; } };
})();
