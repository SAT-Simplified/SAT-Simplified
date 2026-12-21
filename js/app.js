/* app.js — the router and the main pages: home, today, plan builder, learn, practice, mock tests, results. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, C = window.Content, P = window.Plan, Ss = window.Session;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = S.esc;
const main = $('#main');
const SITE = window.SITE;
const pct = (r, n) => n ? Math.round(100 * r / n) : 0;
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;

/* ============ small UI helpers ============ */
let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
function modal(title, html, onPick){
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="md-back" data-m="close"></div><div class="md" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="md-h"><h2>${esc(title)}</h2><button class="x" data-m="close" aria-label="Close">✕</button></div><div class="md-b">${html}</div></div>`;
  m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const v = b.dataset.m;
    const vals = {}; m.querySelectorAll('input[id],select[id],textarea[id]').forEach(el => { vals[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    m.hidden = true; m.innerHTML = ''; if (v !== 'close' && onPick) onPick(v, vals); };
  const f = m.querySelector('button,input,textarea,select'); if (f) setTimeout(() => f.focus(), 30);
}
async function copy(text, okMsg){
  try { await navigator.clipboard.writeText(text); toast(okMsg || 'Copied.'); }
  catch(e){ modal('Copy this', `<textarea class="copybox" readonly>${esc(text)}</textarea><p class="muted">Select all and copy.</p>`); setTimeout(() => { const t = $('.copybox'); if (t){ t.focus(); t.select(); } }, 50); }
}
const mmss = Ss.mmss;
const ago = iso => { const d = St.daysBetween(new Date(iso), new Date()); return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };

/* ============ launching anything ============ */
function launch(spec){
  const [kind, ...rest] = String(spec).split(':');
  if (kind === 'gym'){ const [section, pool, n, mode] = rest; return startGym(section, pool, +n || 10, mode || 'check'); }
  if (kind === 'module') return startModule(rest[0]);
  if (kind === 'mock'){ location.hash = '#/mock/' + rest[0]; return; }
  if (kind === 'comebacks'){ const sec = rest[0] === 'all' ? null : rest[0]; const n = +rest[1] || 10; return startComebacks(sec, n); }
  if (kind === 'words'){ location.hash = '#/words' + (rest[0] ? '?m=' + rest[0] : ''); return; }
  if (kind === 'grammar'){ location.hash = '#/learn/grammar?open=' + rest[0]; return; }
  if (kind === 'learn'){ const [page, anchor] = (rest[0] || '').split('#'); location.hash = '#/learn' + (page ? '/' + page : '') + (anchor ? '?open=' + anchor : ''); return; }
  if (kind === 'mistakes'){ location.hash = '#/mistakes'; return; }
  if (kind === 'scores'){ location.hash = '#/scores'; return; }
  if (kind === 'url'){ window.open(rest.join(':'), '_blank', 'noopener'); return; }
}
function poolLabel(section, pool){
  if (pool && pool.includes('+')){ const ks = pool.split('+'); return ks.length > 3 ? ks.length + ' topics' : ks.map(k => poolLabel(section, k)).join(' + '); }
  if (pool === 'weak') return 'your weakest skills';
  if (pool === 'all' || !pool) return 'mixed';
  if (pool === 'comebacks') return 'comebacks';
  if (pool === 'saved') return 'saved questions';
  if (pool === 'hand') return 'hand-written math';
  if (pool === 'fig') return 'figures and graphs';
  return (St.SHORT[pool] || pool).toLowerCase();
}
function startGym(section, pool, n, mode){
  const items = Ss.pick(section, pool, n);
  if (!items.length){ toast(pool === 'saved' ? 'No saved questions yet. Tap ☆ Save after checking a question.' : pool === 'comebacks' ? 'No comebacks due. Nice.' : 'Nothing left in that pool.'); return; }
  const title = `${section === 'RW' ? 'Reading and Writing' : 'Math'} · ${poolLabel(section, pool)}`;
  Ss.start({ title: title.charAt(0).toUpperCase() + title.slice(1), section, kind: 'gym', mode, items });
}
function startComebacks(section, n){
  const items = Ss.comebacks(section, n);
  if (!items.length){ toast(Object.values(St.state.miss).some(m => m.status === 'open') ? 'No twins available right now. Try again tomorrow.' : 'No open misses. Comebacks appear after you miss something.'); return; }
  Ss.start({ title: 'Comebacks · new twins of your misses', section: St.q(items[0].qid).s, kind: 'twins', mode: 'check', items });
}
function startModule(section){
  const items = section === 'RW' ? Ss.rwModule() : Ss.mathModule();
  Ss.start({ title: section === 'RW' ? 'Reading and Writing · timed module' : 'Math · timed module', section, kind: 'module', mode: 'timed', limitSec: section === 'RW' ? 32 * 60 : 35 * 60, items });
}

/* ============ router ============ */
const ROUTES = {};
function route(){
  if (Ss.active) return;
  const h = decodeURI(location.hash.slice(1) || '/');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  const name = parts[0] || 'home';
  const fn = ROUTES[name] || ROUTES.home;
  $$('[data-nav]').forEach(a => { const inTab = !!a.closest('#tabbar'); const moreSet = ['tutor', 'me', 'about', 'links', 'start', 'more'].concat(inTab ? ['words', 'mistakes', 'progress'] : []);
    const on = a.dataset.nav === name || (name === 'mock' && a.dataset.nav === 'practice') || (a.dataset.nav === 'more' && moreSet.includes(name)) || (name === 'results' && a.dataset.nav === 'practice');
    a.classList.toggle('on', on); if (on && a.tagName === 'A') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  closeMore();
  try { main.innerHTML = fn(parts.slice(1), params) || ''; }
  catch(e){ console.error(e); main.innerHTML = `<section class="page"><h1>Something went wrong</h1><p>${esc(e.message)}</p><p><a href="#/">Go home</a></p></section>`; }
  window.scrollTo(0, 0);
  if (params.open){ const el = document.getElementById(params.open) || document.getElementById('gl-' + params.open) || document.getElementById('pb-' + params.open); if (el){ if (el.tagName === 'DETAILS') el.open = true; setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2200); }, 60); } }
  afterRender(name);
  if (params.find && window.Search) window.Search.findOnPage(params.find);
  if (window.goatcounter && window.goatcounter.count) try { window.goatcounter.count({ path: '/' + (parts.join('/') || '') }); } catch(e){}
  document.title = (pageTitle || SITE.SITE_NAME) + (pageTitle ? ' · ' + SITE.SITE_NAME : ' · Free Digital SAT prep');
  pageTitle = '';
}
let pageTitle = '';
const afterHooks = {};
function afterRender(name){ if (afterHooks[name]) afterHooks[name](); }

/* the desktop "More" menu */
function closeMore(){ const m = document.getElementById('moreMenu'), b = document.getElementById('moreBtn'); if (m) m.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => {
  const b = e.target.closest('#moreBtn');
  if (b){ const m = document.getElementById('moreMenu'); const show = m.hidden; m.hidden = !show; b.setAttribute('aria-expanded', String(show)); return; }
  if (!e.target.closest('#moreMenu')) closeMore();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });
ROUTES.links = () => { pageTitle = 'Official SAT links'; return C.officialPage(); };

/* ============ HOME ============ */
ROUTES.home = () => {
  const st = St.state, hasPlan = !!st.plan, tot = St.totals();
  return `<section class="hero"><div class="hero-in">
  <h1>${esc(SITE.SITE_NAME)}</h1><p class="hero-sub">${esc(SITE.TAGLINE)}</p>
  <p class="hero-p">A complete, free guide to the Digital SAT, hundreds of original hard practice questions on a Bluebook-style screen, a day-by-day plan and a mistake log that fills itself. No account. Everything saves on your device.</p>
  <div class="hero-cta">${hasPlan ? `<a class="btn pri big" href="#/today">Open today's plan</a>` : `<a class="btn pri big" href="#/start">Start here: build my plan</a>`}<a class="btn ghost big" href="#/practice">Practice now</a></div>
  ${tot.n ? `<p class="hero-stat">${plural(tot.n, 'question')} answered · ${pct(tot.r, tot.n)}% right${St.streak() ? ` · ${St.streak()}-day streak` : ''}</p>` : ''}
  </div></section>
  <section class="page">
  <h2 class="center">Three ideas that matter most</h2>
  <div class="three"><div><b>1</b><h3>Practice tests measure you. Review moves you.</h3><p>Taking test after test without reviewing them keeps your score flat. Write why you missed each question before you read the explanation.</p></div>
  <div><b>2</b><h3>Every repeated mistake becomes a rule.</h3><p>Most lost points come from the same few traps. Name each one and check it every time.</p></div>
  <div><b>3</b><h3>Module 2 decides your score.</h3><p>The test adapts. The harder second module is where top scores are decided, so that's the level to practice at.</p></div></div>
  <h2 class="center">What's here</h2>
  <div class="cards">
    <a class="card link" href="#/learn"><span class="ic ic-book"></span><h3>Learn</h3><p>The full guide: format, every question type, grammar, math, timing, vocab, test day, PSAT, retakes, AI.</p></a>
    <a class="card link" href="#/practice"><span class="ic ic-practice"></span><h3>Practice</h3><p>${St.DATA.bank.rw.length} Reading and Writing questions, endless checked math, timed modules and two full adaptive tests.</p></a>
    <a class="card link" href="#/start"><span class="ic ic-compass"></span><h3>A plan for your date</h3><p>Tell it your test date, level and time per day. Get a daily to-do list with one-tap launchers.</p></a>
    <a class="card link" href="#/mistakes"><span class="ic ic-loop"></span><h3>Mistake log</h3><p>Every miss is logged with a box for your reason and a cause tag, then comes back later as a new twin question.</p></a>
    <a class="card link" href="#/scores"><span class="ic ic-chart"></span><h3>Scores and progress</h3><p>Log your Bluebook scores and watch the trend. See your accuracy by skill.</p></a>
    <a class="card link" href="#/learn/ai"><span class="ic ic-spark"></span><h3>Study with AI</h3><p>Copy-paste prompts and a button that turns your progress into context for any AI tutor.</p></a>
  </div>
  <h2 class="center">Your progress, your device</h2>
  <div class="datastrip"><div><b>No account</b><span>Your progress saves automatically in this browser as you practice.</span></div><div><b>Private</b><span>Nothing is sent to a server. Only you can see it.</span></div><div><b>Portable</b><span>Copy a backup code to move or combine your progress across devices and browsers.</span></div><div><b>Safe through updates</b><span>New questions and fixes never touch your saved progress.</span></div></div>
  <p class="center muted"><a href="#/me">Back up, move, edit or delete your data →</a></p>
  <div class="callout"><b>Official practice still comes first.</b> Use College Board's free <a href="${C.LINKS.bluebook}" target="_blank" rel="noopener">Bluebook</a> tests and <a href="${C.LINKS.qb}" target="_blank" rel="noopener">Question Bank</a> alongside this site. The plan here tells you when.</div>
  </section>`;
};

/* ============ START (plan builder) ============ */
ROUTES.start = () => {
  pageTitle = 'Build your plan';
  const p = St.state.plan || {}, prof = St.state.profile;
  const ups = C.upcomingDates();
  const td = p.testDate || prof.testDate || ups[0] || St.ymd(St.addDays(new Date(), 60));
  const days = p.days || [0, 1, 2, 3, 4, 6];
  const bbDone = p.bbDone || [], pace = p.pace || 'build';
  return `<section class="page narrow"><h1>Build your plan</h1><p class="lede">Five quick questions. The plan turns them into a short to-do list for every day until your test. You can change any answer later.</p>
  <form id="planForm" class="form" onsubmit="return false">
  <fieldset><legend>1. Where are you now?</legend><div class="radios">${P.LEVELS.map(([id, t, d]) => `<label class="radio"><input type="radio" name="level" value="${id}" ${(p.level || prof.level || 'mid') === id ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
  <p class="muted">Not sure? Take a full Bluebook practice test first. The plan starts with one anyway.</p></fieldset>
  <fieldset><legend>2. When is your test?</legend><select name="testDate" id="pfDate">${ups.map(d => `<option value="${d}" ${d === td ? 'selected' : ''}>${St.fmtDate(d, { weekday:'short', month:'long', day:'numeric', year:'numeric' })}</option>`).join('')}<option value="custom" ${!ups.includes(td) ? 'selected' : ''}>Another date…</option></select>
  <input type="date" name="customDate" id="pfCustom" value="${td}" ${ups.includes(td) ? 'hidden' : ''}></fieldset>
  <fieldset><legend>3. Your goal</legend><label>Target score <input type="number" name="target" min="400" max="1600" step="10" value="${p.target || prof.target || ''}" placeholder="e.g. 1400"></label></fieldset>
  <fieldset><legend>4. Your time</legend><label>Minutes a day <select name="minutes">${[30, 45, 60, 90].map(m => `<option ${(p.minutes || 60) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  <div class="daysel"><span>Study days</span>${P.DAYNAMES.map((d, i) => `<label class="chip"><input type="checkbox" name="days" value="${i}" ${days.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
  <label>Full practice tests on <select name="testDay">${P.DAYNAMES.map((d, i) => `<option value="${i}" ${(p.testDay ?? 6) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
  <p class="muted">Pick a day when you have about 2.5 hours free, ideally the same weekday as the real test.</p></fieldset>
  <fieldset><legend>5. Official practice tests</legend>
  <p>Bluebook has <b>${C.BLUEBOOK_TESTS.length} free full-length SAT practice tests</b>: Practice Tests ${C.BLUEBOOK_TESTS[0]} to ${C.BLUEBOOK_TESTS[C.BLUEBOOK_TESTS.length - 1]}. They're the best predictor of your real score, and there are only ${C.BLUEBOOK_TESTS.length}, so the plan schedules them in order and never repeats one.</p>
  <div class="daysel"><span>Which have you already taken?</span>${C.BLUEBOOK_TESTS.map(n => `<label class="chip"><input type="checkbox" name="bbDone" value="${n}" ${bbDone.includes(n) ? 'checked' : ''}>Test ${n}</label>`).join('')}</div>
  <p class="muted small">Not sure? Sign in to <a href="${C.LINKS.mypractice}" target="_blank" rel="noopener">My Practice</a>: it lists every Bluebook practice test you've finished.</p>
  <label>How often do you want to take one?</label>
  <div class="radios">${P.PACES.map(([id, t, d]) => `<label class="radio"><input type="radio" name="pace" value="${id}" ${pace === id ? 'checked' : ''}><span><b>${t}</b><small>${d}</small><small class="forme" id="forme-${id}"></small></span></label>`).join('')}</div>
  <label class="chk"><input type="checkbox" name="dressSave" ${p.dressSave === false ? '' : 'checked'}> Save my last unused official test for a dress rehearsal 4 days before the real test</label>
  <label class="chk"><input type="checkbox" name="extras" ${p.extras === false ? '' : 'checked'}> If I run out of official tests, add free extra tests: this site's 2 practice tests, then Princeton Review's free test. (Untick to use only official tests. Doesn't apply to the last option.)</label>
  </fieldset>
  <div id="planPreview" class="preview"></div>
  <div class="row"><button class="btn pri big" data-act="saveplan">Save my plan</button>${St.state.plan ? '<button class="btn ghost" data-act="delplan">Remove plan</button>' : ''}</div>
  </form></section>`;
};
function readPlanForm(){
  const f = $('#planForm'); if (!f) return null;
  const fd = new FormData(f);
  let testDate = fd.get('testDate'); if (testDate === 'custom') testDate = fd.get('customDate');
  if (!testDate || testDate <= St.ymd()) return { err: 'Pick a test date in the future.' };
  return { level: fd.get('level'), testDate, target: fd.get('target'), minutes: fd.get('minutes'), days: fd.getAll('days').map(Number), testDay: +fd.get('testDay'),
    pace: fd.get('pace') || 'build', bbDone: fd.getAll('bbDone').map(Number), dressSave: fd.get('dressSave') === 'on', extras: fd.get('extras') === 'on' };
}
function planPreview(){
  const o = readPlanForm(); const box = $('#planPreview'); if (!box) return;
  if (!o || o.err){ box.innerHTML = o ? `<p class="bad">${o.err}</p>` : ''; return; }
  const p = P.make(o); const { I, phases } = P.outline(p);
  // under each option: what it would mean for these exact dates
  for (const [id] of P.PACES){
    const el = document.getElementById('forme-' + id); if (!el) continue;
    const J = P.info(P.make(Object.assign({}, o, { pace: id })));
    const off = J.fullTests.filter(f => f.src === 'bluebook').length, ex = J.fullTests.length - off;
    el.textContent = !J.fullTests.length ? 'For your dates: no full tests before the dress rehearsal.'
      : `For your dates: ${plural(J.fullTests.length, 'test')} (${off} official${ex ? ` + ${ex} extra` : ''})${J.dress ? ' + the dress rehearsal' : ''}${J.leftOver.length ? `; ${plural(J.leftOver.length, 'official test')} left unused` : ''}${J.dropped > 0 ? `; you'd need ${J.wanted}, so it keeps the first and the ones nearest test day` : ''}.`;
  }
  const tname = f => f.src === 'bluebook' ? `Bluebook Practice Test ${f.bb}` : f.src === 'mockA' ? 'This site\'s practice test A' : f.src === 'mockB' ? 'This site\'s practice test B' : f.src === 'princeton' ? 'Princeton Review free test' : 'Build-your-own test from the Question Bank';
  const rows = I.fullTests.map(f => `<li><span>${St.fmtDate(f.ymd, { weekday:'short', month:'short', day:'numeric' })}</span><b>${tname(f)}</b></li>`);
  if (I.dress) rows.push(`<li class="dress"><span>${St.fmtDate(I.dress, { weekday:'short', month:'short', day:'numeric' })}</span><b>Dress rehearsal: ${I.dressSrc === 'bluebook' ? 'Bluebook Practice Test ' + I.dressTest : I.dressSrc === 'mockA' || I.dressSrc === 'mockB' ? 'this site\'s practice test ' + I.dressSrc.slice(-1) : 'timed modules on this site'}</b></li>`);
  const notes = [];
  notes.push(`You have <b>${I.avail.length} of ${I.all.length}</b> official tests left${I.done.length ? ` (you've taken ${I.done.map(n => 'Test ' + n).join(', ')})` : ''}.`);
  if (I.leftOver.length) notes.push(`${plural(I.leftOver.length, 'official test')} won't be used by this schedule (${I.leftOver.map(n => 'Test ' + n).join(', ')}). That's fine: keep ${I.leftOver.length > 1 ? 'them' : 'it'} for a retake, or pick a more frequent option.`);
  if (I.dropped > 0) notes.push(`Your pace wants ${I.wanted} tests but you only have ${I.avail.length - (I.dressTest ? 1 : 0)} to use, and extra tests are off, so the plan keeps your first test as a starting point and puts the rest closest to test day.`);
  if (I.fullTests.some(f => f.src !== 'bluebook')) notes.push('Once the official tests run out, the plan uses free extra tests. They\'re harder than the real test and predict your score less well, so judge them by how many you miss.');
  if (!I.avail.length && !I.extras) notes.push('No official tests left and extras are off, so the plan has no full tests. Timed modules on this site still train your pacing.');
  box.innerHTML = `<h3>Your plan at a glance</h3><p><b>${plural(I.totalDays, 'day')}</b> to go · <b>${plural(I.fullTests.length + (I.dress ? 1 : 0), 'full practice test')}</b>, counting the dress rehearsal</p>
  <h4>Your full practice tests, in order</h4>${rows.length ? `<ol class="tlist">${rows.join('')}</ol>` : '<p class="muted">None scheduled.</p>'}
  <ul class="notes">${notes.map(n => `<li>${n}</li>`).join('')}</ul>
  <h4>Phases</h4>
  <ol class="phases">${phases.filter(x => x.ph !== 'after').map(x => `<li><b>${P.PHASE_NAMES[x.ph]}</b> <span class="muted">${St.fmtDate(x.from, { month:'short', day:'numeric' })}${x.to !== x.from ? ' – ' + St.fmtDate(x.to, { month:'short', day:'numeric' }) : ''}</span><br><small>${P.PHASE_GOALS[x.ph]}</small></li>`).join('')}</ol>
  ${I.totalDays < 21 ? '<p class="warn">That\'s a short runway. The plan focuses on review, timing and your weakest skills. Consider a later date if you can.</p>' : ''}`;
}
afterHooks.start = () => {
  const f = $('#planForm'); if (!f) return;
  f.addEventListener('input', e => { if (e.target.id === 'pfDate') $('#pfCustom').hidden = e.target.value !== 'custom'; planPreview(); });
  f.addEventListener('change', planPreview);
  planPreview();
};

/* ============ TODAY ============ */
function taskRow(t){
  const done = !!St.state.done[t.key];
  const btn = t.launch ? `<button class="btn sm ${done ? 'ghost' : 'pri'}" data-launch="${esc(t.launch)}">Start</button>` : t.ext ? `<a class="btn sm ${done ? 'ghost' : 'pri'}" href="${esc(t.ext)}" target="_blank" rel="noopener">Open ↗</a>` : '';
  return `<li class="task${done ? ' done' : ''}${t.bonus ? ' bonus' : ''}"><label class="tk"><input type="checkbox" data-done="${esc(t.key)}" ${done ? 'checked' : ''}><span>${esc(t.text)}${t.mins ? ` <small>${t.mins} min</small>` : ''}${t.bonus ? ' <small class="pill">bonus</small>' : ''}${t.why ? `<span class="why">${esc(t.why)}</span>` : ''}</span></label>${btn}</li>`;
}
function assignmentTasks(ds){
  const a = St.state.tutor.assignment; if (!a) return [];
  const off = St.daysBetween(St.parseYmd(a.start), St.parseYmd(ds));
  return a.tasks.map((t, i) => ({ t, i })).filter(({ t }) => (t.d || 0) === off).map(({ t, i }) => ({ key: 'as:' + a.id + ':' + i, text: t.text, launch: t.launch, ext: t.ext, mins: t.mins }));
}
function upcomingAssign(as, today){
  const off = St.daysBetween(St.parseYmd(as.start), St.parseYmd(today));
  const next = as.tasks.map((t, i) => ({ t, i })).filter(({ t }) => (t.d || 0) > off).sort((x, y) => (x.t.d || 0) - (y.t.d || 0));
  if (!next.length) return '<p class="muted">Nothing left from your tutor. Send them your progress code.</p>';
  const d = next[0].t.d || 0, ds = St.ymd(St.addDays(St.parseYmd(as.start), d));
  return `<p class="muted">Nothing for today. Next up, <b>${St.fmtDate(ds)}</b>:</p><ul>${next.filter(x => (x.t.d || 0) === d).map(x => `<li>${esc(x.t.text)}</li>`).join('')}</ul>`;
}
ROUTES.today = () => {
  pageTitle = 'Today';
  const st = St.state, p = st.plan, today = St.ymd();
  const as = st.tutor.assignment;
  const asToday = assignmentTasks(today);
  const tot = St.totals(), open = Object.values(st.miss).filter(m => m.status === 'open').length;
  const stats = `<div class="stats"><div><b>${St.streak()}</b><span>day streak</span></div><div><b>${St.minutesOn(today)}</b><span>min practiced today</span></div><div><b>${tot.n ? pct(tot.r, tot.n) + '%' : '—'}</b><span>accuracy (${tot.n})</span></div><div><a href="#/mistakes"><b>${open}</b><span>open misses</span></a></div></div>`;
  if (!p && !as){
    return `<section class="page"><h1>Today</h1><p class="lede">Once you have a plan, this page tells you exactly what to do each day.</p>${stats}${St.totals().n ? window.Coach.block(3) : ''}<div class="empty"><h2>No plan yet</h2><p>Build one in a minute: your test date, your level and how much time you have. You'll get a to-do list for every day, with one-tap buttons.</p><a class="btn pri big" href="#/start">Build my plan</a></div>
    <h2>Or just practice</h2><div class="quick">${quickButtons()}</div></section>`;
  }
  let head = '', list = '';
  if (p){
    const left = St.daysBetween(new Date(), St.parseYmd(p.testDate)), ph = P.phaseOf(p, today);
    const tasks = P.tasksFor(p, today);
    head = `<div class="countdown"><div class="cd-n">${left > 0 ? left : left === 0 ? 'Today' : 'Done'}</div><div class="cd-t">${left > 0 ? `days to your SAT · ${St.fmtDate(p.testDate, { weekday:'long', month:'long', day:'numeric' })}` : left === 0 ? 'Good luck. You\'ve done the work.' : 'Your test date has passed. <a href="#/scores">Log your score</a>, then <a href="#/start">plan the next one</a>.'}</div>
      <div class="cd-ph"><b>${P.PHASE_NAMES[ph]}</b> · ${P.PHASE_GOALS[ph]}</div></div>`;
    const PI = P.info(p);
    const nt = PI.fullTests.find(f => f.ymd >= today);
    const nameOf = f => f.src === 'bluebook' ? `Bluebook Practice Test ${f.bb}` : f.src === 'mockA' ? 'this site\'s practice test A' : f.src === 'mockB' ? 'this site\'s practice test B' : f.src === 'princeton' ? 'the Princeton Review free test' : 'a Question Bank test you build';
    if (nt || (PI.dress && PI.dress >= today)) head += `<p class="nexttest">📅 Next full practice test: ${nt ? `<b>${nameOf(nt)}</b> on ${St.fmtDate(nt.ymd, { weekday:'long', month:'short', day:'numeric' })}` : `<b>your dress rehearsal</b> on ${St.fmtDate(PI.dress, { weekday:'long', month:'short', day:'numeric' })}`} · <a href="#/start">See all your test dates</a></p>`;
    list = tasks.length ? `<ul class="tasks">${tasks.map(taskRow).join('')}</ul>` : `<p class="muted">Rest day. ${Ss.comebacksDue() ? 'If you want something light: <button class="btn sm" data-launch="comebacks:all:5">5 comebacks</button>' : ''}</p>`;
  }
  const asBlock = as ? `<section class="assign"><h2>From your tutor: ${esc(as.title || 'Assignment')}</h2>${as.note ? `<p>${esc(as.note)}</p>` : ''}
    ${asToday.length ? `<ul class="tasks">${asToday.map(taskRow).join('')}</ul>` : upcomingAssign(as, today)}
    ${as.prompts && as.prompts.length ? `<details><summary>AI prompts from your tutor</summary>${as.prompts.map((pr, i) => `<div class="prompt-card"><div class="pc-h"><b>Prompt ${i + 1}</b><button class="btn sm ghost" data-copytext="${esc(pr)}">Copy</button></div><p>${esc(pr)}</p></div>`).join('')}</details>` : ''}
    <p class="muted"><a href="#/tutor">See the whole assignment</a> · <button class="lnk" data-act="progresscode">Send my progress to my tutor</button></p></section>` : '';
  const week = p ? `<h2>The next 7 days</h2><div class="week">${P.weekView(p).map(d => `<div class="wd${d.ds === today ? ' now' : ''}"><b>${d.day}</b><small>${St.fmtDate(d.ds, { month:'short', day:'numeric' })}</small>${d.tasks.length ? d.tasks.filter(t => !t.bonus).map(t => `<span class="wt${St.state.done[t.key] ? ' done' : ''}">${esc(t.text.split(':')[0].split('(')[0])}</span>`).join('') : '<span class="wt rest">Rest</span>'}</div>`).join('')}</div>` : '';
  return `<section class="page"><h1>Today <small class="muted">${St.fmtDate(today, { weekday:'long', month:'long', day:'numeric' })}</small></h1><p class="lede">Your to-do list for today from your plan. Do the tasks in order, tick each one off, and come back tomorrow for the next list.</p>${window.App2.backupNag()}${head}${stats}
  ${window.Coach.block(4)}
  ${p ? `<h2>Today's plan</h2><p class="muted small">Each task says why it's there. Tick it when you're done; practice on this site is also logged automatically.</p>${list}` : ''}${asBlock}${week}
  <p class="muted">${p ? `<a href="#/start">Edit plan</a> · ` : ''}Tick tasks off as you finish. Practice sessions are logged automatically.</p></section>`;
};
function quickButtons(){
  const cb = Ss.comebacksDue();
  return `<button class="qb" data-launch="gym:RW:all:10:check"><b>10 Reading and Writing</b><small>mixed, check each</small></button>
  <button class="qb" data-launch="gym:Math:all:10:check"><b>10 Math</b><small>mixed, check each</small></button>
  <button class="qb" data-launch="module:RW"><b>Timed RW module</b><small>27 questions · 32 min</small></button>
  <button class="qb" data-launch="module:Math"><b>Timed Math module</b><small>22 questions · 35 min</small></button>
  ${cb ? `<button class="qb" data-launch="comebacks:all:10"><b>Comebacks</b><small>${cb} open misses as new twins</small></button>` : ''}
  <a class="qb" href="#/words"><b>Word Match</b><small>vocabulary drill</small></a>`;
}

/* ============ LEARN ============ */
ROUTES.learn = (parts) => {
  const id = parts[0];
  if (!id){ pageTitle = 'Learn'; return C.hub(); }
  if (id === 'start'){ location.replace('#/start'); return ''; }
  const fn = C.pages[id]; if (!fn) return C.hub();
  pageTitle = (C.PAGES.find(x => x[0] === id) || [])[1] || 'Learn';
  return fn();
};
afterHooks.learn = () => {
  const si = () => { const r = +($('#siRW') || {}).value || 0, m = +($('#siM') || {}).value || 0; const o = $('#siOut'); if (o) o.textContent = 'Index: ' + Math.round((2 * r + m) / 10); };
  if ($('#siRW')){ $('#siRW').oninput = si; $('#siM').oninput = si; si(); }
  const sf = $('#stopForm');
  if (sf){ const upd = () => { const fd = new FormData(sf); const a = {}; for (const [k, v] of fd.entries()) a[k] = v; St.state.stop = a; St.save(); $('#stopOut').innerHTML = C.stopVerdict(a); }; sf.oninput = upd; sf.onchange = upd; upd(); }
};

/* ============ PRACTICE ============ */
let pracSec = 'RW';
ROUTES.practice = (parts, params) => {
  pageTitle = 'Practice';
  if (params.s) pracSec = params.s === 'Math' ? 'Math' : 'RW';
  const B = St.DATA.bank;
  const unseenCount = ids => ids.filter(id => !St.state.seen[id]).length;
  const st = St.skillStats();
  const acc = k => { const o = st[k]; return o && o.n ? `<span class="acc ${o.r / o.n >= 0.8 ? 'g' : o.r / o.n >= 0.6 ? 'm' : 'b'}">${pct(o.r, o.n)}%</span>` : '<span class="acc">new</span>'; };
  const pools = pracSec === 'RW'
    ? [['all', 'Mixed: all question types', unseenCount(B.rw.map(q => q.id))]].concat(St.RW_ORDER.map(k => [k, St.SHORT[k], unseenCount(Ss.poolIds('RW', k)), acc(k)]))
    : [['all', 'Mixed: all math', '∞'], ['hand', 'Hand-written hard set only', unseenCount(B.math.map(q => q.id))]].concat(St.MATH_DOMAINS.map(k => [k, St.SHORT[k], '∞', acc(k)])).concat([['fig', 'Figures and graphs', '∞']]);
  const cb = Ss.comebacksDue(pracSec), saved = Object.keys(St.state.saved).filter(id => { const qq = St.q(id); return qq && qq.s === pracSec; }).length;
  return `<section class="page"><h1>Practice</h1>
  <p class="lede">Original questions written at hard-module level, on a Bluebook-style screen. Misses go into your mistake log and come back later as new twin questions.</p>
  ${St.totals().n ? window.Coach.block(1) : ''}
  <div class="seg" role="tablist"><button role="tab" class="${pracSec === 'RW' ? 'on' : ''}" data-sec="RW">Reading and Writing</button><button role="tab" class="${pracSec === 'Math' ? 'on' : ''}" data-sec="Math">Math</button></div>
  <div class="gym">
    <div class="gym-pools"><h3>1. What to practice</h3>
      <div class="smart">
        <label class="pool"><input type="radio" name="pool" value="topics" checked><span class="pl"><b>Topics I pick below</b></span><span class="pn">tick one or more</span></label>
        <label class="pool"><input type="radio" name="pool" value="weak"><span class="pl">My weakest skills (smart)</span><span class="pn">auto</span></label>
        <label class="pool"><input type="radio" name="pool" value="comebacks" ${cb ? '' : 'disabled'}><span class="pl">Comebacks: twins of my misses</span><span class="pn">${cb} open</span></label>
        <label class="pool"><input type="radio" name="pool" value="saved" ${saved ? '' : 'disabled'}><span class="pl">Saved questions</span><span class="pn">${saved}</span></label>
      </div>
      <div class="topics" id="topicBox"><div class="topics-h"><span class="muted small">Tick as many as you like. Nothing ticked = everything mixed. The questions are split evenly between your picks.</span><span><button class="lnk" data-act="topicsall">All</button> · <button class="lnk" data-act="topicsnone">None</button></span></div>
      ${pools.filter(([k]) => k !== 'all').map(([k, label, n, a]) => `<label class="pool"><input type="checkbox" name="topic" value="${esc(k)}"><span class="pl">${esc(label)}</span><span class="pn">${n === '∞' ? 'endless' : n + ' new'}</span>${a || ''}</label>`).join('')}
      </div>
    </div>
    <div class="gym-opts"><h3>2. How many</h3><div class="sizes">${[5, 10, 15, 22, 27].map(n => `<label class="chip"><input type="radio" name="size" value="${n}" ${n === 10 ? 'checked' : ''}>${n}</label>`).join('')}<label class="chip"><input type="radio" name="size" value="custom">Other <input type="number" id="sizeCustom" min="1" max="100" value="20"></label></div>
    <h3>3. Mode</h3><div class="modes">
      <label class="mode"><input type="radio" name="mode" value="check" checked><span><b>Check each answer</b><small>See the explanation right away. The clock stops while you read.</small></span></label>
      <label class="mode"><input type="radio" name="mode" value="test"><span><b>Test mode</b><small>No feedback until you submit.</small></span></label>
      <label class="mode"><input type="radio" name="mode" value="timed"><span><b>Timed</b><small>A real countdown (the sum of each question's target time). Answers at the end.</small></span></label></div>
    <button class="btn pri big" data-act="gymgo">Start</button></div>
  </div>
  <h2>Full-length practice</h2>
  <div class="quick">
    <button class="qb" data-launch="module:RW"><b>Timed Reading and Writing module</b><small>27 questions · 32 min · test order</small></button>
    <button class="qb" data-launch="module:Math"><b>Timed Math module</b><small>22 questions · 35 min</small></button>
    ${['A', 'B'].map(id => { const m = St.state.mocks[id]; const s = m ? (m.stage === 'done' ? `done · est. ${m.est ? m.est.total : ''}` : 'in progress') : 'adaptive · about 2 h 15 min'; return `<a class="qb" href="#/mock/${id}"><b>Full practice test ${id}</b><small>${s}</small></a>`; }).join('')}
  </div>
  <p class="muted">These questions are written to be at least as hard as the hardest real module, so 70% here is a good sign. If you're scoring under about 1200, mix in Easy and Medium questions from the <a href="${C.LINKS.qb}" target="_blank" rel="noopener">official Question Bank</a> too.</p>
  </section>`;
};

/* ============ MOCK TESTS ============ */
const MOCK_FLOW = ['rw1', 'rw2', 'break', 'm1', 'm2', 'done'];
const RW_EST = [800, 790, 780, 770, 760, 750, 740, 730, 720, 710, 700, 690, 680, 670, 660, 650, 640, 630, 620, 610, 600];
const M_EST = [800, 790, 780, 770, 750, 740, 730, 720, 710, 700, 690, 680, 670, 660, 650, 640, 630, 620, 610, 600, 590];
function estimate(wrong, route, table){ const base = wrong < table.length ? table[wrong] : Math.max(200, table[table.length - 1] - (wrong - table.length + 1) * 10); return route === 'lower' ? Math.min(base, 650) : base; }
ROUTES.mock = (parts) => {
  const id = parts[0] === 'B' ? 'B' : 'A';
  pageTitle = 'Practice test ' + id;
  const mods = St.DATA.bank.mocks[id];
  const m = St.state.mocks[id];
  const stage = m ? m.stage : null;
  const row = (k, label, limit) => { const r = m && m.res && m.res[k]; return `<tr><td>${label}</td><td>${mods[k].length} questions · ${limit} min</td><td>${r ? `${r.correct}/${r.total}` : stage === k ? '<b>next</b>' : ''}</td></tr>`; };
  let action = '';
  if (!m) action = `<button class="btn pri big" data-mock="${id}:start">Start module 1</button>`;
  else if (stage === 'break'){ const left = Math.max(0, 600 - Math.round((Date.now() - m.breakAt) / 1000)); action = `<div class="callout"><b>Break.</b> Stand up, drink water. ${left ? `About ${Math.ceil(left / 60)} min left.` : 'Break time is over.'}</div><button class="btn pri big" data-mock="${id}:next">Start Math module 1</button>`; }
  else if (stage === 'done') action = `<button class="btn ghost" data-mock="${id}:reset">Clear and retake (questions will repeat)</button>`;
  else action = `<button class="btn pri big" data-mock="${id}:next">Start ${({ rw2: 'Reading and Writing module 2', m1: 'Math module 1', m2: 'Math module 2' })[stage] || 'next module'}</button>`;
  const est = m && m.est ? `<div class="est"><h2>Estimated score: ${m.est.total} <small>(±40)</small></h2><p>Reading and Writing ${m.est.rw} · Math ${m.est.math}</p><p class="muted">Rough estimate. These modules are harder than the real test and module 2 doesn't have an easier version here, so treat it as a floor more than a prediction. Bluebook tests predict far better.</p></div>` : '';
  return `<section class="page narrow"><a class="crumb" href="#/practice">← Practice</a><h1>Full practice test ${id}</h1>
  <p class="lede">Same structure as the real SAT: two Reading and Writing modules, a 10-minute break, two Math modules, all timed. Your module 1 result decides the route. Take it in one sitting if you can; you can also stop between modules and come back.</p>
  <div class="table-wrap"><table class="t"><tbody>${row('rw1', 'Reading and Writing · Module 1', 32)}${row('rw2', 'Reading and Writing · Module 2', 32)}<tr><td colspan="3" class="muted">10-minute break</td></tr>${row('m1', 'Math · Module 1', 35)}${row('m2', 'Math · Module 2', 35)}</tbody></table></div>
  ${m && m.route ? `<p class="muted">Route: Reading and Writing ${m.route.rw || '…'}${m.route.math ? ' · Math ' + m.route.math : ''}</p>` : ''}
  ${est}${action}</section>`;
};
function mockAct(spec){
  const [id, act] = spec.split(':');
  const st = St.state;
  if (act === 'reset'){ modal('Clear this test?', '<p>Your result for this practice test will be removed and you can take it again. The questions will be the same.</p><div class="row"><button class="btn pri" data-m="yes">Clear it</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ delete st.mocks[id]; St.save(); route(); } }); return; }
  if (act === 'start'){ st.mocks[id] = { stage: 'rw1', res: {}, route: {}, startedAt: new Date().toISOString() }; St.save(); }
  const m = st.mocks[id]; if (!m) return;
  if (m.stage === 'break') m.stage = 'm1';
  const stage = m.stage; if (stage === 'done') return;
  const mods = St.DATA.bank.mocks[id];
  const isRW = /^rw/.test(stage);
  Ss.start({ title: `Practice test ${id} · ${isRW ? 'Reading and Writing' : 'Math'} · Module ${/2$/.test(stage) ? 2 : 1}`, section: isRW ? 'RW' : 'Math', kind: 'mock', mode: 'timed',
    limitSec: isRW ? 32 * 60 : 35 * 60, items: mods[stage].map(q => ({ qid: q.id })), extra: { mock: id, module: stage },
    onDone: (att, info) => {
      m.res[stage] = { correct: att.correct, total: att.n, sec: att.sec, attempt: att.id };
      if (stage === 'rw1') m.route.rw = att.correct >= 16 ? 'harder' : 'lower';
      if (stage === 'm1') m.route.math = att.correct >= 14 ? 'harder' : 'lower';
      const i = MOCK_FLOW.indexOf(stage); m.stage = MOCK_FLOW[i + 1];
      if (m.stage === 'break') m.breakAt = Date.now();
      if (m.stage === 'done'){
        const rwW = (m.res.rw1.total - m.res.rw1.correct) + (m.res.rw2.total - m.res.rw2.correct);
        const mW = (m.res.m1.total - m.res.m1.correct) + (m.res.m2.total - m.res.m2.correct);
        const rw = estimate(rwW, m.route.rw === 'lower' ? 'lower' : 'h', RW_EST), ma = estimate(mW, m.route.math === 'lower' ? 'lower' : 'h', M_EST);
        m.est = { rw, math: ma, total: rw + ma };
        St.state.tests.unshift({ id: 't' + Date.now().toString(36), date: St.ymd(), kind: 'Site practice test', name: 'Practice test ' + id + ' (this site)', rw, math: ma, rwWrong: rwW, mathWrong: mW, est: true });
      }
      St.save();
      showResults(att, Object.assign({}, info, { title: att.title, after: `#/mock/${id}`, afterLabel: m.stage === 'done' ? 'See your estimated score' : 'Continue the test' }));
    } });
}

/* ============ RESULTS ============ */
let lastResults = null;
function showResults(att, info){ lastResults = { att, info }; if (location.hash === '#/results') route(); else location.hash = '#/results'; }
const CAUSES = ['Vocabulary', 'Didn\'t fully get the text', 'Picked something the text doesn\'t say', 'Logic or direction', 'Grammar rule', 'Math: careless or misread', 'Math: didn\'t know the method', 'Guessed / ran out of time'];
ROUTES.results = () => {
  pageTitle = 'Results';
  if (!lastResults) return `<section class="page"><h1>Results</h1><p>No session to show. <a href="#/progress">See your progress</a>.</p></section>`;
  const { att, info } = lastResults;
  const items = info.items;
  const wrong = items.filter(it => !it.ok);
  const byK = {}; items.forEach(it => { const o = byK[it.statKey] || (byK[it.statKey] = { n: 0, r: 0 }); o.n++; if (it.ok) o.r++; });
  return `<section class="page"><h1>${esc(info.title || att.title)}</h1>
  <div class="res-sum"><div class="big-n">${att.correct}<small>/${att.n}</small></div><div><b>${pct(att.correct, att.n)}% right</b><br><span class="muted">${mmss(info.used || att.sec)} total · ${mmss((info.used || att.sec) / Math.max(1, att.n))} per question${info.timeUp ? ' · time ran out' : ''}</span></div>
  ${info.after ? `<a class="btn pri" href="${info.after}">${esc(info.afterLabel || 'Continue')}</a>` : `<button class="btn pri" data-act="again">Another set like this</button>`}</div>
  <div class="bars">${Object.entries(byK).map(([k, o]) => `<div class="bar"><span>${esc(St.SHORT[k] || k)}</span><i style="--w:${pct(o.r, o.n)}%"></i><b>${o.r}/${o.n}</b></div>`).join('')}</div>
  ${wrong.length ? `<div class="callout"><b>Before you read the explanations:</b> for each miss, write why you picked your answer and tag the cause. That's the step that moves your score. It saves to your mistake log.</div>` : '<div class="callout good"><b>Clean set.</b> Nothing to log. Try a harder pool or a timed module.</div>'}
  <ol class="review">${items.map((it, k) => reviewItem(it, k)).join('')}</ol>
  <div class="row">${wrong.length ? `<button class="btn" data-launch="comebacks:${att.section}:${Math.min(10, wrong.length * 2)}">Practice twins of these misses</button>` : ''}<a class="btn ghost" href="#/practice">Back to practice</a><a class="btn ghost" href="#/mistakes">Mistake log</a></div></section>`;
};
function reviewItem(it, k){
  const qq = St.q(it.qid); if (!qq) return '';
  const m = St.state.miss[it.qid];
  const yours = it.choice == null ? '<i>no answer</i>' : qq.c ? `${it.choice}` : esc(it.choice);
  const key = qq.c ? qq.a : esc((Array.isArray(qq.a) ? qq.a : [qq.a])[0]);
  return `<li class="ri ${it.ok ? 'ok' : 'no'}"><details ${!it.ok ? '' : ''}><summary><span class="ri-n">${k + 1}</span><span class="ri-k">${esc(St.SHORT[it.statKey] || it.statKey)}</span><span class="ri-r">${it.ok ? '✓' : '✗'} ${!it.ok ? `you: ${yours} · key: ${key}` : ''}</span><span class="ri-t">${mmss(it.sec)}</span></summary>
  <div class="ri-b">${qq.p ? `<div class="psg">${S.rich(qq.p)}</div>` : ''}<div class="prompt">${S.promptHTML(qq.q)}</div>
  ${qq.c ? `<ol class="rch" type="A">${qq.c.map((c, j) => { const L = 'ABCD'[j]; return `<li class="${L === qq.a ? 'key' : L === it.choice ? 'mine' : ''}">${S.rich(c)}</li>`; }).join('')}</ol>` : ''}
  ${!it.ok && m ? missForm(it.qid, m) : ''}
  <details class="expl"><summary>Full explanation</summary>${Explain.block(qq, {choice: it.choice, ok: it.ok})}</details>
  </div></details></li>`;
}
function missForm(qid, m){
  return `<div class="missform" data-miss="${esc(qid)}"><label>Why did you pick your answer? <textarea data-f="reason" rows="2" placeholder="Be honest: what were you thinking?">${esc(m.reason || '')}</textarea></label>
  <div class="row"><label>Cause <select data-f="cause"><option value="">Pick one…</option>${CAUSES.map(c => `<option ${m.cause === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
  <label class="chk"><input type="checkbox" data-f="pressed" ${m.pressed ? 'checked' : ''}> I was pressed for time</label>
  <label>My rule for next time <input data-f="rule" value="${esc(m.rule || '')}" placeholder="e.g. a semicolon needs a sentence on both sides"></label></div></div>`;
}

/* ============ global events ============ */
document.addEventListener('click', e => {
  const L = e.target.closest('[data-launch]'); if (L){ e.preventDefault(); launch(L.dataset.launch); return; }
  const mk = e.target.closest('[data-mock]'); if (mk){ mockAct(mk.dataset.mock); return; }
  const sec = e.target.closest('[data-sec]'); if (sec){ pracSec = sec.dataset.sec; route(); return; }
  const ex = e.target.closest('[data-ex]'); if (ex){ ex.classList.toggle('open'); return; }
  const da = e.target.closest('[data-dans]'); if (da){ gradeDrill(da); return; }
  const cp = e.target.closest('[data-copy]'); if (cp){ copy(C.PROMPTS[+cp.dataset.copy][1], 'Prompt copied.'); return; }
  const ct = e.target.closest('[data-copytext]'); if (ct){ copy(ct.dataset.copytext, 'Copied.'); return; }
  const a = e.target.closest('[data-act]'); if (!a || e.target.closest('#session')) return;
  const act = a.dataset.act;
  if (act === 'saveplan'){ const o = readPlanForm(); if (!o || o.err){ toast(o ? o.err : 'Check the form.'); return; } St.state.plan = P.make(o); St.state.profile = Object.assign(St.state.profile, { level: o.level, target: o.target, testDate: o.testDate }); St.save(); toast('Plan saved.'); location.hash = '#/today'; }
  else if (act === 'delplan'){ modal('Remove your plan?', '<p>Your practice history and mistake log stay. Only the daily plan goes.</p><div class="row"><button class="btn pri" data-m="yes">Remove</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ St.state.plan = null; St.save(); location.hash = '#/today'; } }); }
  else if (act === 'gymgo'){
    let pool = ($('input[name=pool]:checked') || {}).value || 'topics';
    if (pool === 'topics'){ const ks = [...document.querySelectorAll('input[name=topic]:checked')].map(x => x.value); pool = ks.length ? ks.join('+') : 'all'; }
    let size = ($('input[name=size]:checked') || {}).value || '10'; if (size === 'custom') size = +$('#sizeCustom').value || 10;
    const mode = ($('input[name=mode]:checked') || {}).value || 'check';
    if (pool === 'comebacks') return startComebacks(pracSec, +size);
    startGym(pracSec, pool, Math.max(1, Math.min(100, +size)), mode);
  }
  else if (act === 'again' && lastResults){ const c = lastResults.info.cfg || {}; if (c.kind === 'module') startModule(c.section); else if (c.kind === 'twins') startComebacks(c.section, c.items ? c.items.length : 10); else { const h = location.hash; location.hash = '#/practice'; } }
  else if (act === 'topicsall' || act === 'topicsnone'){ document.querySelectorAll('input[name=topic]').forEach(x => { x.checked = act === 'topicsall'; }); const r = $('input[name=pool][value=topics]'); if (r) r.checked = true; }
  else if (act === 'clearkit'){ St.state.checklist = {}; St.save(); route(); }
  else if (act === 'copyai') window.App2.copyAI();
  else if (act === 'progresscode') window.App2.progressCode();
  else if (window.App2 && window.App2.act) window.App2.act(act, a);
});
document.addEventListener('change', e => {
  const d = e.target.closest('[data-done]'); if (d){ if (d.checked) St.state.done[d.dataset.done] = new Date().toISOString(); else delete St.state.done[d.dataset.done]; St.save(); d.closest('.task').classList.toggle('done', d.checked); return; }
  if (e.target.name === 'topic'){ const r = $('input[name=pool][value=topics]'); if (r) r.checked = true; return; }
  const ck = e.target.closest('[data-ck]'); if (ck){ if (ck.checked) St.state.checklist[ck.dataset.ck] = true; else delete St.state.checklist[ck.dataset.ck]; St.save(); return; }
});
document.addEventListener('input', e => {
  const f = e.target.closest('.missform [data-f]'); if (!f) return;
  const qid = f.closest('.missform').dataset.miss; const m = St.state.miss[qid]; if (!m) return;
  m[f.dataset.f] = f.type === 'checkbox' ? f.checked : f.value; St.save();
});
document.addEventListener('change', e => { const f = e.target.closest('.missform [data-f]'); if (f){ const qid = f.closest('.missform').dataset.miss; const m = St.state.miss[qid]; if (m){ m[f.dataset.f] = f.type === 'checkbox' ? f.checked : f.value; St.save(); } } });
function gradeDrill(btn){
  const dq = btn.closest('.dq'), drill = btn.closest('.drill'); if (dq.classList.contains('done')) return;
  const rule = St.DATA.content.rules.find(r => r.id === drill.dataset.rule); const d = rule.drill[+dq.dataset.k];
  const ok = btn.dataset.dans === d.a; dq.classList.add('done', ok ? 'ok' : 'no');
  $$('[data-dans]', dq).forEach(b => { if (b.dataset.dans === d.a) b.classList.add('key'); else if (b === btn) b.classList.add('mine'); b.disabled = true; });
  $('.dwhy', dq).hidden = false;
  const all = $$('.dq', drill); if (all.every(x => x.classList.contains('done'))){ const score = all.filter(x => x.classList.contains('ok')).length; const g = St.state.grammar[rule.id] || { best: 0, runs: 0 }; g.last = score; g.best = Math.max(g.best, score); g.runs++; St.state.grammar[rule.id] = g; St.save(); toast(`Drill: ${score}/${all.length}`); }
}

/* ============ boot ============ */
function footer(){
  $('#foot').innerHTML = `<div class="foot-in"><p>${esc(SITE.CREDIT)}</p><p class="muted">Not affiliated with College Board. SAT, PSAT/NMSQT and Bluebook are trademarks of College Board. Practice questions here are original. Your data stays on this device.</p><p><a href="#/about">About and privacy</a> · <a href="#/me">My data</a> · <a href="#/learn/faq">FAQ</a>${SITE.FEEDBACK_URL ? ` · <a href="${esc(SITE.FEEDBACK_URL)}" target="_blank" rel="noopener">Report a problem</a>` : ''}</p></div>`;
}
function updateBanner(){
  if (document.getElementById('updBar')) return;
  const d = document.createElement('div'); d.id = 'updBar'; d.className = 'updbar';
  d.innerHTML = '<span>The site was just updated. Your saved progress is untouched.</span><button class="btn sm pri" onclick="location.reload()">Refresh</button><button class="lnk" onclick="this.parentNode.remove()">Later</button>';
  document.body.appendChild(d);
}
async function boot(){
  $('#brandName').textContent = SITE.SITE_NAME;
  footer();
  try { await St.loadAll(); }
  catch(e){ main.innerHTML = `<section class="page"><h1>Couldn't load the questions</h1><p>${esc(e.message)}. If you opened the file directly from your computer, run it from a web server or GitHub Pages instead.</p></section>`; return; }
  window.addEventListener('hashchange', route);
  route();
  if (SITE.GOATCOUNTER){ window.goatcounter = { no_onload: true, allow_local: false }; const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = `https://${SITE.GOATCOUNTER}.goatcounter.com/count`; s.onload = () => { try { window.goatcounter.count({ path: '/' + location.hash.replace(/^#\/?/, '').split('?')[0] }); } catch(e){} }; document.head.appendChild(s); }
  // offline + install-as-app; skipped inside previews hosted by Claude
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/i.test(location.hostname)){
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) updateBanner(); });
  }
  // ask the browser to keep this site's storage even when space runs low (silently; some browsers say no)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p && St.totals().n >= 5) navigator.storage.persist().catch(() => {}); }).catch(() => {});
  window.addEventListener('store-sync', () => { if (!Ss.active) route(); });
  if (!St.storageOk) toast('Your browser is blocking storage, so progress won\'t be saved. Private or incognito windows often do this.');
  document.body.classList.toggle('no-qtimer', !!St.state.settings.hideQTimer);
}
window.App = { route, ROUTES, afterHooks, toast, modal, copy, launch, showResults, missForm, CAUSES, plural, pct, startGym, startComebacks, setTitle: t => { pageTitle = t; } };
document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
})();
