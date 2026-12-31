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
const fmtMin = m => m < 60 ? m + ' minutes' : Math.floor(m / 60) + (m >= 120 ? ' hours' : ' hour') + (m % 60 ? ' ' + (m % 60) + ' min' : '');
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;

/* ============ small UI helpers ============ */
let toastT;
function toast(msg, undo){
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('act', !!undo);
  if (undo){ const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => { t.classList.remove('on', 'act'); undo(); }; t.appendChild(b); }
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on', 'act'), undo ? 8000 : Math.max(3200, msg.length * 55));
}
function modal(title, html, onPick){
  const m = $('#modal'); m.hidden = false; $('#toast').classList.remove('on', 'act');
  m.innerHTML = `<div class="md-back" data-m="close"></div><div class="md" tabindex="-1" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="md-h"><h2>${esc(title)}</h2><button class="x" data-m="close" aria-label="Close">✕</button></div><div class="md-b">${html}</div></div>`;
  m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const v = b.dataset.m;
    const vals = {}; m.querySelectorAll('input[id],select[id],textarea[id]').forEach(el => { vals[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    shut(); if (v !== 'close' && onPick) onPick(v, vals); };
  const back = document.activeElement, shut = () => { m.hidden = true; m.innerHTML = ''; m.onkeydown = null; document.removeEventListener('keydown', esc_, true); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); };
  // Esc closes it wherever the focus is (clicking on the text inside takes the focus off the buttons)
  const esc_ = e => { if (e.key === 'Escape'){ e.stopPropagation(); e.preventDefault(); shut(); } };
  document.removeEventListener('keydown', modal.esc, true); modal.esc = esc_; document.addEventListener('keydown', esc_, true);
  m.onkeydown = e => {
    if (e.key === 'Tab'){ const f = $$('button:not(:disabled),a[href],input,select,textarea,summary', m).filter(x => x.offsetParent), a = f[0], z = f[f.length - 1]; if (!a) return; if (e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); } } };      // Tab stays inside the box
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
  if (kind === 'comebacks'){ const sec = rest[0] === 'all' ? null : rest[0]; const n = +rest[1] || 10; return startComebacks(sec, n, rest[2] === 'now'); }
  if (kind === 'lesson'){ location.hash = '#/lesson/' + rest[0]; return; }
  if (kind === 'check'){ location.hash = '#/check'; return; }
  if (kind === 'words'){ if (rest[0] === 'match' && rest[1] && window.App2) window.App2.setAutoWM(+rest[1], spec); location.hash = '#/words' + (rest[0] ? '?m=' + rest[0] + (rest[1] ? '&n=' + rest[1] : '') : ''); return; }
  if (kind === 'log'){ location.hash = '#/log' + (rest[0] ? '?t=' + rest[0] : ''); return; }
  if (kind === 'twins'){ const id = rest.join(':'); const items = Ss.twinsOf(id, 3); if (!items.length){ toast('No twins available for that one right now.'); return; } Ss.start({ title: 'Twins of one miss', section: St.q(items[0].qid).s, kind: 'twins', mode: 'check', items, spec: 'twins:' + id }); return; }
  if (kind === 'grammar'){ location.hash = '#/learn/grammar?open=' + rest[0]; return; }
  if (kind === 'learn'){ const [page, anchor] = (rest[0] || '').split('#'); location.hash = '#/learn' + (page ? '/' + page : '') + (anchor ? '?open=' + anchor : ''); return; }
  if (kind === 'mistakes'){ location.hash = '#/mistakes'; return; }
  if (kind === 'share'){ location.hash = '#/share'; return; }
  if (kind === 'gen'){ const items = Ss.genFrom((rest[0] || '').split(','), +rest[1] || 10); if (!items.length){ toast('Couldn\'t make those questions. Try again.'); return; } Ss.start({ title: rest[2] || 'Basics practice', section: 'Math', kind: 'gym', mode: 'check', items, spec: String(spec) }); return; }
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
  return St.SHORT[pool] || pool;
}
function startGym(section, pool, n, mode){
  const items = Ss.pick(section, pool, n);
  if (!items.length){ toast(pool === 'saved' ? 'No saved questions yet. Tap ☆ Save after checking a question.' : pool === 'comebacks' ? 'No comebacks due. Nice.' : 'Nothing left in that pool.'); return; }
  const title = `${section === 'RW' ? 'Reading and Writing' : 'Math'} · ${poolLabel(section, pool)}`;
  Ss.start({ title: title.charAt(0).toUpperCase() + title.slice(1), section, kind: 'gym', mode, items, spec: `gym:${section}:${pool || 'all'}:${n}:${mode}` });
}
function startComebacks(section, n, recent){
  let items = Ss.comebacks(section, n, recent ? { recent: true } : {}), early = !!recent;
  if (!items.length){ items = Ss.comebacks(section, n, { now: true }); early = true; }
  if (!items.length){ toast(Ss.openMisses().length ? 'No twins available right now. Try again tomorrow.' : 'No open misses. Comebacks appear after you miss something.'); return; }
  Ss.start({ title: early ? 'Twins of your misses' : 'Comebacks · new twins of your misses', section: St.q(items[0].qid).s, kind: 'twins', mode: 'check', items, spec: `comebacks:${section || 'all'}:${n}${early ? ':now' : ''}` });
}
/* new questions like the ones just missed (from a results page or a test report) */
function twinsOfThese(ids, n){
  const taken = new Set(), items = [];
  for (let round = 0; round < 2 && items.length < n; round++) for (const id of ids){ if (items.length >= n) break; const t = Ss.twinFor(id, taken); if (t){ taken.add(t); items.push({ qid: t, twinOf: id }); } }
  if (!items.length){ toast('No twins available for those right now.'); return; }
  Ss.start({ title: 'Twins of these misses', section: St.q(items[0].qid).s, kind: 'twins', mode: 'check', items });
}
function startModule(section){
  const items = section === 'RW' ? Ss.rwModule() : Ss.mathModule();
  Ss.start({ title: section === 'RW' ? 'Reading and Writing · timed module' : 'Math · timed module', section, kind: 'module', mode: 'timed', limitSec: section === 'RW' ? 32 * 60 : 35 * 60, items, spec: 'module:' + section });
}

/* ============ router ============ */
const ROUTES = {};
let counted = null, pendingTask = null;      // pendingTask: the plan task that was just started, until it's finished
/* draw the current page again without losing your place: same scroll position, same open "Why and how" boxes, same focused button */
function refresh(){
  const y = window.scrollY, open = $$('.task[data-key] details.how[open]').map(d => d.closest('.task').dataset.key), a = document.activeElement, li = a && a.closest && a.closest('.task[data-key]'), foc = li ? [li.dataset.key, a.matches('input') ? 'input' : 'button'] : null;
  route();
  $$('.task[data-key]').forEach(x => { if (open.includes(x.dataset.key)){ const d = $('details.how', x); if (d) d.open = true; } if (foc && x.dataset.key === foc[0]){ const f = $(foc[1], x); if (f) f.focus({ preventScroll: true }); } });
  window.scrollTo(0, y);
}
function route(){
  if (Ss.guardBack()) return;
  if (window.Adapt) window.Adapt.invalidate();
  window.Saved.forget();
  const h = decodeURI(location.hash.slice(1) || '/');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  const name = parts[0] || 'home';
  const fn = ROUTES[name] || ROUTES.home;
  $$('[data-nav]').forEach(a => { const inTab = !!a.closest('#tabbar'); const moreSet = ['check', 'tutor', 'me', 'about', 'links', 'start', 'calendar', 'log', 'share', 'move', 'more', 'accommodations', 'assign'].concat(inTab ? ['words', 'mistakes', 'progress', 'decide'] : []);
    const on = a.dataset.nav === name || (name === 'lesson' && a.dataset.nav === 'learn') || (name === 'mock' && a.dataset.nav === 'practice') || (a.dataset.nav === 'more' && moreSet.includes(name)) || (name === 'results' && a.dataset.nav === 'practice');
    a.classList.toggle('on', on); if (on && a.tagName === 'A') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  closeMore();
  document.body.classList.toggle('no-chrome', false);
  if ((name === 'today' || name === 'calendar') && !Ss.active) pendingTask = null;      // back at the list: whatever was started isn't running any more
  try { main.innerHTML = window.Saved.bar(name, parts[1]) + taskBar(name) + (fn(parts.slice(1), params) || '') + C.pageFaq(name); }
  catch(e){ console.error(e); main.innerHTML = `<section class="page"><h1>Something went wrong</h1><p>${esc(e.message)}</p><p><a href="#/">Go home</a></p></section>`; }
  window.scrollTo(0, 0);
  if (params.open){ const el = document.getElementById(params.open) || document.getElementById('gl-' + params.open) || document.getElementById('pb-' + params.open); if (el){ if (el.tagName === 'DETAILS') el.open = true; setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2200); }, 60); } }
  afterRender(name);
  const fq = $('#faqQ'); if (fq) fq.addEventListener('input', () => C.faqFilter(fq.value));
  if (params.find && window.Search) window.Search.findOnPage(params.find);
  const at = '/' + (parts.join('/') || '');
  if (at !== counted){ counted = at; if (window.goatcounter && window.goatcounter.count) try { window.goatcounter.count({ path: at }); } catch(e){} }      // redrawing the same page isn't a new visit
  document.title = (pageTitle || SITE.SITE_NAME) + (pageTitle ? ' · ' + SITE.SITE_NAME : ' · Free Digital SAT prep');
  pageTitle = '';
}
/* reading tasks (a Learn page, the mistake log) have no finish line of their own, so they get a "Done" button that ticks the task and goes back */
function taskBar(name){
  const t = pendingTask; if (!t || !['learn', 'mistakes', 'share', 'scores'].includes(name) || St.state.done[t.key]) return '';
  return `<div class="taskbar" role="region" aria-label="Your task"><span><b>Your task:</b> ${esc(t.t)}</span><button class="btn sm pri" data-act="taskdone">Done</button><button class="lnk" data-act="taskback">Back</button></div>`;
}
let pageTitle = '';
const afterHooks = {};
function afterRender(name){ if (afterHooks[name]) afterHooks[name](); }

/* the desktop "More" menu: click or tap opens it; on a keyboard, Enter or the down arrow opens it, arrows move, Esc closes */
const moreEls = () => ({ m: document.getElementById('moreMenu'), b: document.getElementById('moreBtn') });
function closeMore(back){ const { m, b } = moreEls(); if (!m || m.hidden) return; m.hidden = true; b.setAttribute('aria-expanded', 'false'); if (back) b.focus({ preventScroll: true }); }
function openMore(focus){ const { m, b } = moreEls(); m.hidden = false; m.scrollTop = 0; b.setAttribute('aria-expanded', 'true'); if (focus){ const as = m.querySelectorAll('a'); (focus === 'last' ? as[as.length - 1] : as[0]).focus(); } }
document.addEventListener('click', e => {
  if (e.target.closest('#moreBtn')){ if (moreEls().m.hidden) openMore(); else closeMore(); return; }
  if (!e.target.closest('#moreMenu') || e.target.closest('#moreMenu a')) closeMore();      // a link to the page you're already on closes it too
});
document.addEventListener('keydown', e => {
  const { m, b } = moreEls(); if (!m) return;
  if (e.target === b && (e.key === 'ArrowDown' || e.key === 'ArrowUp')){ e.preventDefault(); openMore(e.key === 'ArrowUp' ? 'last' : 'first'); return; }
  if (m.hidden) return;
  if (e.key === 'Escape'){ closeMore(true); return; }
  if (!m.contains(e.target)) return;
  const as = Array.from(m.querySelectorAll('a')), i = as.indexOf(document.activeElement), go = { ArrowDown: i + 1, ArrowUp: i - 1, ArrowRight: i + 4, ArrowLeft: i - 4, Home: 0, End: as.length - 1 }[e.key];
  if (go == null) return;
  e.preventDefault(); (e.key === 'ArrowUp' && i === 0 ? b : as[Math.max(0, Math.min(as.length - 1, go))]).focus();
});
document.addEventListener('focusin', e => { if (e.target.id === 'sizeCustom') $('input[name=size][value=custom]').checked = true; const { m, b } = moreEls(); if (m && !m.hidden && e.target !== b && !m.contains(e.target)) closeMore(); });
ROUTES.links = () => { pageTitle = 'Official SAT links'; return C.officialPage(); };

/* ============ HOME ============ */
ROUTES.home = () => {
  const st = St.state, hasPlan = !!st.plan, tot = St.totals();
  const diag = st.diag;
  return `<section class="hero"><div class="hero-in">
  <h1>${esc(SITE.SITE_NAME)}</h1><p class="hero-sub">${esc(SITE.TAGLINE)}</p>
  <p class="hero-p">${hasPlan ? 'Your plan, your practice and your mistake log are all here. No account. Everything saves on your device.' : 'Answer 14 questions and see roughly where you\'d score, the three skills costing you the most points, and a day-by-day plan to fix them. Free, no account.'}</p>
  <div class="hero-cta">${hasPlan ? `<a class="btn pri big" href="#/today">Open today's plan</a><a class="btn ghost big" href="#/practice">Practice now</a>` : diag ? `<a class="btn pri big" href="#/check">See my results and make my plan</a><a class="btn ghost big" href="#/practice">Practice now</a>` : `<a class="btn pri big" href="#/check">Start the 15-minute check</a><a class="btn ghost big" href="#/start">I know my score: build my plan</a>`}</div>
  ${tot.n ? `<p class="hero-stat">${plural(tot.n, 'question')} answered · ${pct(tot.r, tot.n)}% right${St.streak() ? ` · ${St.streak()}-day streak` : ''}</p>` : hasPlan ? '' : `<p class="hero-stat"><a href="#/practice">Or just practice</a></p>`}
  </div></section>
  <section class="page">
  ${!hasPlan && !tot.n && (navigator.standalone || matchMedia('(display-mode: standalone)').matches) ? `<div class="callout"><b>Used this site in your browser before?</b> Your progress is still there, safe. On iPhone and iPad this Home Screen version keeps its own copy, so it starts empty. In Safari, open <b>My data → Copy a backup code</b>, then <a href="#/me">paste it here</a>.</div>` : ''}
  <h2 class="center">Three ideas that matter most</h2>
  <div class="three"><div><b>1</b><h3>Practice tests measure you. Review moves you.</h3><p>Taking test after test without reviewing them keeps your score flat. Write why you missed each question before you read the explanation.</p></div>
  <div><b>2</b><h3>Every repeated mistake becomes a rule.</h3><p>Most lost points come from the same few traps. Name each one and check it every time.</p></div>
  <div><b>3</b><h3>Module 2 decides your score.</h3><p>The test adapts. The harder second module is where top scores are decided, so that's the level to practice at.</p></div></div>
  <h2 class="center">What's here</h2>
  <div class="cards">
    <a class="card link" href="#/learn"><span class="ic ic-book"></span><h3>Learn</h3><p>Interactive lessons you tap through, plus the full guide: every question type, timing, test day, retakes, AI.</p></a>
    <a class="card link" href="#/practice"><span class="ic ic-practice"></span><h3>Practice</h3><p>${St.DATA.bank.rw.length} Reading and Writing questions, endless checked math, timed modules and ${Object.keys(St.DATA.bank.mocks).length} full practice tests with score reports.</p></a>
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
ROUTES.start = (parts, params) => {
  const cur = St.state.plan, isNew = !cur || params.new === '1';
  pageTitle = cur && !isNew ? 'Edit your plan' : 'Build your plan';
  const p = (isNew && cur ? {} : cur) || {}, prof = St.state.profile;
  const ups = C.upcomingDates();
  const td = (/^\d{4}-\d\d-\d\d$/.test(params.date || '') && params.date) || p.testDate || prof.testDate || ups[0] || St.ymd(St.addDays(new Date(), 60));
  const days = p.days || [0, 1, 2, 3, 4, 6];
  const bbDone = p.bbDone || [], pace = p.pace || 'build';
  const head = cur && !isNew
    ? `<h1>Edit your plan</h1><p class="lede">Change any answer below and save. <b>Your progress is kept:</b> your plan keeps its start date (${St.fmtDate(cur.start, { month:'long', day:'numeric' })}), and every task you've ticked, every practice session, score and mistake stays.</p>
       <p class="muted small"><a href="#/calendar">See your full calendar</a> · Want to start over from today instead? <a href="#/start?new=1">Make a new plan</a> (your progress is kept then too).</p>`
    : cur ? `<h1>Make a new plan</h1><div class="callout"><b>This starts a fresh plan from today.</b> Your current plan moves to "Past plans", and everything you've done (ticked tasks, practice, scores, mistakes, words) stays on the site. Only want to change something, like your test date? <a href="#/start">Edit your current plan instead</a>.</div>`
    : `<h1>Build your plan</h1><p class="lede">Three questions, then you're done. You can change anything later.</p>${St.state.diag ? '' : `<div class="callout"><b>Not sure of your level?</b> <a href="#/check">Take the 15-minute check</a>. It finds your level and weakest skills, then builds the plan from them.</div>`}${pasteOldData()}`;
  const dl = St.state.diag ? St.state.diag.level : null;
  return `<section class="page narrow">${head}
  <form id="planForm" class="form" onsubmit="return false">
  <fieldset><legend>1. Where are you now?</legend><div class="radios">${P.LEVELS.map(([id, t, d]) => `<label class="radio"><input type="radio" name="level" value="${id}" ${(p.level || dl || prof.level || 'mid') === id ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
  ${dl ? `<p class="muted">Your 15-minute check pointed to <b>${esc((P.LEVELS.find(l => l[0] === dl) || [])[1] || dl)}</b>.</p>` : ''}</fieldset>
  <fieldset><legend>2. When is your test?</legend><select name="testDate" id="pfDate" aria-label="Test date">${ups.map(d => `<option value="${d}" ${d === td ? 'selected' : ''}>${St.fmtDate(d, { weekday:'short', month:'long', day:'numeric', year:'numeric' })}</option>`).join('')}<option value="custom" ${!ups.includes(td) ? 'selected' : ''}>Another date…</option></select>
  <input type="date" name="customDate" id="pfCustom" aria-label="Your test date" value="${td}" ${ups.includes(td) ? 'hidden' : ''}></fieldset>
  <fieldset><legend>3. How much time do you have?</legend><label>Minutes a day <select name="minutes" id="pfMins">${P.MIN_OPTS.concat(P.MIN_OPTS.includes(+p.minutes) || !p.minutes ? [] : [+p.minutes]).map(m => `<option value="${m}" ${(+p.minutes || 60) === m ? 'selected' : ''}>${fmtMin(m)}</option>`).join('')}<option value="custom">Another amount…</option></select></label>
  <input type="number" name="minutesCustom" id="pfMinsC" min="10" max="300" step="5" placeholder="minutes" aria-label="Minutes a day" hidden>
  <p class="muted small">Your daily list is sized to fill this time, task by task, with the minutes shown. On any day you can change that day's time on the Today page.</p>
  <p class="muted small">Do you get extra time or breaks on the real SAT? Set them on the <a href="#/accommodations">Accommodations</a> page, and your timed practice and tests will use them.</p>
  </fieldset>
  <details class="finetune" ${cur && !isNew ? 'open' : ''}><summary><b>Fine-tune (optional)</b><span>Target score, study days, how often to take full tests, a book or class you're using. The defaults work for most people.</span></summary>
  <fieldset><legend>Your goal</legend><label>Target score <input type="number" name="target" min="400" max="1600" step="10" value="${p.target || prof.target || ''}" placeholder="e.g. 1400"></label></fieldset>
  <fieldset><legend>Your week</legend>
  <div class="daysel"><span>Study days</span>${P.DAYNAMES.map((d, i) => `<label class="chip"><input type="checkbox" name="days" value="${i}" ${days.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
  <label>Full practice tests on <select name="testDay">${P.DAYNAMES.map((d, i) => `<option value="${i}" ${(p.testDay ?? 6) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
  <p class="muted">Pick a day when you have about 2.5 hours free, ideally the same weekday as the real test.</p>
  <details class="altmins" ${p.minutesAlt ? 'open' : ''}><summary>Different time on some days?</summary>
  <div class="daysel"><span>These days</span>${P.DAYNAMES.map((d, i) => `<label class="chip"><input type="checkbox" name="altDays" value="${i}" ${(p.altDays || []).includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
  <label>get <select name="minutesAlt"><option value="">(same as other days)</option>${P.MIN_OPTS.map(m => `<option value="${m}" ${+p.minutesAlt === m ? 'selected' : ''}>${m} minutes</option>`).join('')}</select></label></details>
  </fieldset>
  <fieldset><legend>Official practice tests</legend>
  <p>Bluebook has <b>${C.BLUEBOOK_TESTS.length} free full-length SAT practice tests</b>: Practice Tests ${C.BLUEBOOK_TESTS[0]} to ${C.BLUEBOOK_TESTS[C.BLUEBOOK_TESTS.length - 1]}. They're the best predictor of your real score, and there are only ${C.BLUEBOOK_TESTS.length}, so the plan schedules them in order and never repeats one.</p>
  <div class="daysel"><span>Which have you already taken?</span>${C.BLUEBOOK_TESTS.map(n => `<label class="chip"><input type="checkbox" name="bbDone" value="${n}" ${bbDone.includes(n) ? 'checked' : ''}>Test ${n}</label>`).join('')}</div>
  <p class="muted small">Not sure? Sign in to <a href="${C.LINKS.mypractice}" target="_blank" rel="noopener">My Practice</a>: it lists every Bluebook practice test you've finished.</p>
  <label>How often do you want to take one?</label>
  <div class="radios">${P.PACES.map(([id, t, d]) => `<label class="radio"><input type="radio" name="pace" value="${id}" ${pace === id ? 'checked' : ''}><span><b>${t}</b><small>${d}</small><small class="forme" id="forme-${id}"></small></span></label>`).join('')}</div>
  <label class="chk"><input type="checkbox" name="dressSave" ${p.dressSave === false ? '' : 'checked'}> Save my last unused official test for a dress rehearsal 4 days before the real test</label>
  <label class="chk"><input type="checkbox" name="extras" ${p.extras === false ? '' : 'checked'}> If I run out of official tests, add free extra tests: this site's ${Object.keys(St.DATA.bank.mocks).length} practice tests and Princeton Review's free test. (Untick to use only official tests. Doesn't apply to the last option.)</label>
  </fieldset>
  ${othersFieldset(p.others || [])}
  </details>
  <div id="planPreview" class="preview"></div>
  <div class="row"><button class="btn pri big" data-act="saveplan" data-mode="${cur && !isNew ? 'edit' : 'new'}">${cur && !isNew ? 'Save changes' : cur ? 'Start this new plan' : 'Save my plan'}</button>${cur && !isNew ? '<a class="btn ghost" href="#/today">Cancel</a>' : ''}</div>
  ${cur && !isNew ? `<p class="muted small">Don't want a plan at all? <button class="lnk" data-act="delplan">Stop using a plan</button> (it moves to Past plans; nothing you've done is deleted).</p>` : ''}
  ${pastPlans()}
  </form></section>`;
};
/* "Anything else you're using?": a prep book, class, tutor or app gets its own time; the site plans around it */
const OTH_REC = {
  bookm: 'Worth it if your math misses are mostly "I didn\'t know how to do it" (often math scores below about 600): the book teaches topics step by step. Not worth it if your misses are mostly careless or about running out of time; timed practice and reviewing your mistakes fix those. The plan points you to the chapter for your weakest math area, and on those days gives the site\'s time to Reading and Writing (plus timed math). Save the book\'s full tests for after your free Bluebook tests.',
  bookr: 'Worth it if you often don\'t know the grammar rule or the question type. Not worth it if you know them and still miss questions from rushing. The plan points you to the chapter for your weakest Reading and Writing skill, and on those days gives the site\'s time to math (plus timed Reading and Writing). Save the book\'s full tests for after your free Bluebook tests.',
  bookb: 'Use it for lessons on what you don\'t know yet. The plan alternates math and Reading and Writing chapters, picked from your weakest areas, and fills the rest with practice here. Save its full tests for after your free Bluebook tests.',
  class: 'The plan gives your class its own time and fills the rest. If the class gives full practice tests, tell your teacher which Bluebook tests you\'ve already used so you don\'t repeat one.',
  tutor: 'Before each session, send your tutor a progress link (Menu → Share with your tutor): they\'ll see your misses and your plan. Ask them to use Bluebook tests you haven\'t taken yet.',
  app: 'Fine for extra questions, as long as they look like the real test (the free official ones are best). Misses from it can be added on Log a test, so they come back here as practice.',
  other: 'The plan gives it its own time and fills the rest with practice here.' };
function othersFieldset(list){
  const row = (o, i) => `<div class="othone" data-oth="${i}" ${i > 0 && !o.type ? 'hidden' : ''}>
    <div class="othrow"><label>What is it?<select name="othType" data-othtype="${i}"><option value="">(nothing)</option>${P.OTHER_TYPES.map(([id, t]) => `<option value="${id}" ${o.type === id ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Its name (optional)<input name="othName" maxlength="40" value="${esc(o.name || '')}" placeholder="e.g. a book's title"></label>
    <label>Minutes a day<select name="othMins">${[15, 20, 30, 45, 60, 90].map(m => `<option value="${m}" ${(+o.mins || 30) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
    <button class="lnk othdel" data-act="othclear" data-i="${i}" type="button">Remove</button></div>
    <div class="daysel small"><span>Only on these days (leave all unticked for every study day)</span>${P.DAYNAMES.map((d, j) => `<label class="chip"><input type="checkbox" name="othDays${i}" value="${j}" ${(o.days || []).includes(j) ? 'checked' : ''}>${d}</label>`).join('')}</div>
    <p class="othrec" id="othrec${i}" ${o.type ? '' : 'hidden'}>${o.type ? OTH_REC[o.type] : ''}</p></div>`;
  const rows = [0, 1, 2].map(i => list[i] || {});
  return `<fieldset class="others"><legend>Anything else you're using?</legend>
  <p class="muted small">A prep book, a class, a tutor or another app. The plan gives it its own minutes each day (taken out of your time above), adds a task for it with exactly what to do, and fills the rest of your time here with what it doesn't cover.</p>
  ${rows.map(row).join('')}
  <button class="btn sm ghost" type="button" data-act="othadd" ${rows.every(o => o.type) ? 'hidden' : ''}>+ Add another</button>
  <p class="muted small" id="othWarn"></p></fieldset>`;
}
function readOthers(fd){
  const types = fd.getAll('othType'), names = fd.getAll('othName'), mins = fd.getAll('othMins');
  return types.map((t, i) => t ? { type: t, name: (names[i] || '').trim(), mins: +mins[i] || 30, days: fd.getAll('othDays' + i).map(Number) } : null).filter(Boolean);
}
function readPlanForm(){
  const f = $('#planForm'); if (!f) return null;
  const fd = new FormData(f);
  let testDate = fd.get('testDate'); if (testDate === 'custom') testDate = fd.get('customDate');
  if (!testDate || testDate <= St.ymd()) return { err: 'Pick a test date in the future.' };
  let minutes = fd.get('minutes'); if (minutes === 'custom') minutes = Math.max(10, Math.min(300, +fd.get('minutesCustom') || 60));
  return { level: fd.get('level'), testDate, target: fd.get('target'), minutes, minutesAlt: fd.get('minutesAlt') || null, altDays: fd.getAll('altDays').map(Number), days: fd.getAll('days').map(Number), testDay: +fd.get('testDay'),
    pace: fd.get('pace') || 'build', bbDone: fd.getAll('bbDone').map(Number), dressSave: fd.get('dressSave') === 'on', extras: fd.get('extras') === 'on', others: readOthers(fd) };
}
function planPreview(){
  const o = readPlanForm(); const box = $('#planPreview'); if (!box) return;
  $$('[data-othtype]').forEach(sel => { const i = sel.dataset.othtype, rec = document.getElementById('othrec' + i); if (rec){ rec.hidden = !sel.value; rec.textContent = sel.value ? OTH_REC[sel.value] : ''; } });
  const w = $('#othWarn'); if (w && o && !o.err){ const om = (o.others || []).filter(x => !x.days.length).reduce((a, x) => a + x.mins, 0), left = +o.minutes - om;
    w.innerHTML = !om ? '' : left < 15 ? `<span class="bad">That leaves ${Math.max(0, left)} minutes a day for this site. Add more time above, or fewer minutes for the other material: the plan needs at least 15 minutes for practice and your mistakes.</span>` : `That leaves <b>${left} minutes</b> a day for this site's tasks.`; }
  if (!o || o.err){ box.innerHTML = o ? `<p class="bad">${o.err}</p>` : ''; return; }
  const p = mkPlan(o); const { I, phases } = P.outline(p);
  // under each option: what it would mean for these exact dates
  for (const [id] of P.PACES){
    const el = document.getElementById('forme-' + id); if (!el) continue;
    const J = P.info(mkPlan(Object.assign({}, o, { pace: id })));
    const FT = J.fullTests.filter(f => !f.past), taken = J.fullTests.length - FT.length;
    const off = FT.filter(f => f.src === 'bluebook').length, ex = FT.length - off;
    el.textContent = !FT.length ? 'For your dates: no more full tests before the dress rehearsal.'
      : `For your dates: ${taken ? 'from today, ' : ''}${plural(FT.length, 'test')} (${off} official${ex ? ` + ${ex} extra` : ''})${J.dress ? ' + the dress rehearsal' : ''}${J.leftOver.length ? `; ${plural(J.leftOver.length, 'official test')} left unused` : ''}${J.dropped > 0 ? `; you'd need ${J.wanted}, so it keeps the first and the ones nearest test day` : ''}.`;
  }
  const tname = f => f.src === 'bluebook' ? `Bluebook Practice Test ${f.bb}` : /^mock/.test(f.src) ? 'This site\'s practice test ' + f.src.slice(-1) : f.src === 'princeton' ? 'Princeton Review free test' : 'Build-your-own test from the Question Bank';
  const rows = I.fullTests.map(f => `<li${f.past ? ' class="taken"' : ''}><span>${St.fmtDate(f.ymd, { weekday:'short', month:'short', day:'numeric' })}</span><b>${tname(f)}${f.past ? ' ✓ taken' : ''}</b></li>`);
  if (I.dress) rows.push(`<li class="dress"><span>${St.fmtDate(I.dress, { weekday:'short', month:'short', day:'numeric' })}</span><b>Dress rehearsal: ${I.dressSrc === 'bluebook' ? 'Bluebook Practice Test ' + I.dressTest : /^mock/.test(I.dressSrc || '') ? 'this site\'s practice test ' + I.dressSrc.slice(-1) : 'timed modules on this site'}</b></li>`);
  const notes = [];
  notes.push(`You have <b>${I.avail.length} of ${I.all.length}</b> official tests left${I.done.length ? ` (you've taken ${I.done.map(n => 'Test ' + n).join(', ')})` : ''}.`);
  if (I.leftOver.length) notes.push(`${plural(I.leftOver.length, 'official test')} won't be used by this schedule (${I.leftOver.map(n => 'Test ' + n).join(', ')}). That's fine: keep ${I.leftOver.length > 1 ? 'them' : 'it'} for a retake, or pick a more frequent option.`);
  if (I.dropped > 0) notes.push(`Your pace wants ${I.wanted} tests but you only have ${I.avail.length - (I.dressTest ? 1 : 0)} to use, and extra tests are off, so the plan keeps your first test as a starting point and puts the rest closest to test day.`);
  if (I.fullTests.some(f => f.src !== 'bluebook')) notes.push('Once the official tests run out, the plan uses free extra tests. They\'re harder than the real test and predict your score less well, so judge them by how many you miss.');
  if (!I.avail.length && !I.extras) notes.push('No official tests left and extras are off, so the plan has no full tests. Timed modules on this site still train your pacing.');
  const toGo = Math.max(0, St.daysBetween(new Date(), St.parseYmd(p.testDate))), ahead = I.fullTests.filter(f => !f.past).length;
  box.innerHTML = `<h3>Your plan at a glance</h3><p><b>${plural(toGo, 'day')}</b> to go · <b>${plural(ahead + (I.dress ? 1 : 0), 'full practice test')}</b> ahead, counting the dress rehearsal${ahead < I.fullTests.length ? ` (plus ${I.fullTests.length - ahead} you've already taken)` : ''}</p>
  <h4>Your full practice tests, in order</h4>${rows.length ? `<ol class="tlist">${rows.join('')}</ol>` : '<p class="muted">None scheduled.</p>'}
  <ul class="notes">${notes.map(n => `<li>${n}</li>`).join('')}</ul>
  <h4>Phases</h4>
  <ol class="phases">${phases.filter(x => x.ph !== 'after').map(x => `<li><b>${P.PHASE_NAMES[x.ph]}</b> <span class="muted">${St.fmtDate(x.from, { month:'short', day:'numeric' })}${x.to !== x.from ? ' – ' + St.fmtDate(x.to, { month:'short', day:'numeric' }) : ''}</span><br><small>${P.PHASE_GOALS[x.ph]}</small></li>`).join('')}</ol>
  ${I.totalDays < 21 ? '<p class="warn">That\'s a short runway. The plan focuses on review, timing and your weakest skills. Consider a later date if you can.</p>' : ''}`;
}
afterHooks.start = () => {
  const f = $('#planForm'); if (!f) return;
  f.addEventListener('input', e => { if (e.target.id === 'pfDate') $('#pfCustom').hidden = e.target.value !== 'custom'; if (e.target.id === 'pfMins') $('#pfMinsC').hidden = e.target.value !== 'custom'; planPreview(); });
  f.addEventListener('change', planPreview);
  planPreview();
};

/* on the edit page, previews use the edited plan (same start, tests re-spaced from today) */
const mkPlan = o => document.querySelector('[data-act=saveplan][data-mode=edit]') && St.state.plan ? P.edit(St.state.plan, o, St.state.done) : P.make(o);

/* ============ PLAN PROGRESS, PAST PLANS, OLD DATA ============ */
const doneAt = v => v && v.at ? v.at : v;               // ticked-task records: {at, t, m} (older saves: an ISO time)
/* how far through the current plan: tasks due so far that are ticked (bonus tasks don't count against you) */
function planCounts(p){
  const today = St.ymd(), end = p.testDate < today ? p.testDate : today;
  let due = 0, done = 0, skipped = 0, d = St.parseYmd(p.start);
  for (let i = 0; i < 800 && St.ymd(d) <= end; i++, d = St.addDays(d, 1)){
    const c = countDay(P.tasksFor(p, St.ymd(d))); due += c.due; done += c.done; skipped += P.isDayOff(St.ymd(d)) ? 0 : c.skipped;
  }
  const I = P.info(p), dayNo = Math.max(1, St.daysBetween(St.parseYmd(p.start), St.parseYmd(today)) + 1);
  return { due, done, skipped, off: Object.keys(St.state.skip).filter(k => k.endsWith(':*') && k.slice(0, 10) >= p.start && k.slice(0, 10) <= end).length, dayNo, totalDays: I.totalDays + 1 };
}
/* tasks that count for one day. Skipped on purpose = not owed. Bonus tasks never count against you, and a catch-up is the same task as the one it stands for. */
function countDay(ts){
  let due = 0, done = 0, skipped = 0;
  for (const t of ts){ const d = !!St.state.done[t.key]; if (t.bonus || (P.keyType(t.key) === 'catch' && (t.orig || !d))) continue; if (!d && P.isSkipped(t.key)){ skipped++; continue; } due++; if (d) done++; }
  return { due, done, skipped };
}
function planProgressLine(p, onCal){
  const c = planCounts(p), pct = c.due ? Math.round(c.done / c.due * 100) : 0;
  return `<div class="planprog" id="planProg"><div><b>Day ${Math.min(c.dayNo, c.totalDays)} of ${c.totalDays}</b> · ${c.done} of ${plural(c.due, 'task')} done so far (${pct}%)${c.skipped || c.off ? ` <span class="muted">· ${[c.skipped ? c.skipped + ' skipped' : '', c.off ? plural(c.off, 'day') + ' off' : ''].filter(Boolean).join(', ')} on purpose, not counted as missed</span>` : ''}</div><div class="ppbar"><i style="width:${pct}%"></i></div>${onCal ? '' : '<a href="#/calendar">See your full calendar →</a>'}</div>`;
}
function pastPlans(){
  const ps = St.state.plans || []; if (!ps.length) return '';
  return `<details class="pastplans"><summary>Past plans (${ps.length})</summary><ul>${ps.slice().reverse().map(x => `<li><b>${St.fmtDate(x.start, { month:'short', day:'numeric', year:'numeric' })} → ${x.ended ? St.fmtDate(x.ended, { month:'short', day:'numeric' }) : '?'}</b> · aiming for the test on ${St.fmtDate(x.testDate, { month:'short', day:'numeric', year:'numeric' })}${x.target ? ` · target ${x.target}` : ''}</li>`).join('')}</ul><p class="muted small">Tasks you ticked in past plans still count in your totals on the Progress page.</p></details>`;
}
/* for first-time visitors who used the site somewhere else (another device or browser, or an old address) */
function pasteOldData(){
  return `<details class="pasteold"><summary><b>Used this site before?</b> Bring your progress and plan with you</summary>
  <p>On the device or browser you used before, open <b>My data → Copy a backup code</b>. Then paste it here. Your plan, practice history, scores, mistakes and words all come across.</p>
  <textarea id="oldData" rows="3" aria-label="Your backup code" placeholder="Paste your backup code here"></textarea><div class="row"><button class="btn pri" data-act="pasteold">Bring my progress over</button><a class="btn ghost" href="#/me">Use a backup file instead</a></div></details>`;
}

/* ============ CALENDAR ============ */
ROUTES.calendar = (parts, params) => {
  pageTitle = 'Your calendar';
  const p = St.state.plan;
  if (!p) return `<section class="page narrow"><h1>Your calendar</h1><p class="lede">Your calendar shows every day of your plan, from today to test day.</p><div class="empty"><p>You don't have a plan yet.</p><a class="btn pri" href="#/start">Build my plan</a></div></section>`;
  const today = St.ymd(), I = P.info(p);
  const sel = params.d && /^\d{4}-\d{2}-\d{2}$/.test(params.d) ? params.d : (today < p.start ? p.start : today > p.testDate ? p.testDate : today);
  const fullSet = {}; for (const f of I.fullTests) fullSet[f.ymd] = f;
  // month grids from the plan's start to test day
  const months = []; let m = new Date(St.parseYmd(p.start).getFullYear(), St.parseYmd(p.start).getMonth(), 1);
  const lastM = new Date(St.parseYmd(p.testDate).getFullYear(), St.parseYmd(p.testDate).getMonth(), 1);
  for (let guard = 0; m <= lastM && guard < 24; guard++, m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(new Date(m));
  const cell = date => {
    const ds = St.ymd(date), inPlan = ds >= p.start && ds <= p.testDate;
    if (!inPlan) return `<span class="cd out">${date.getDate()}</span>`;
    const ts = P.tasksFor(p, ds).filter(t => !t.bonus), live = ts.filter(t => St.state.done[t.key] || !P.isSkipped(t.key)), dn = live.filter(t => St.state.done[t.key]).length;
    const mark = ds === p.testDate ? '<i class="mk test" title="Test day">★</i>' : fullSet[ds] ? '<i class="mk full" title="Full practice test">T</i>' : ds === I.dress ? '<i class="mk full" title="Dress rehearsal">D</i>' : '';
    const state = P.isDayOff(ds) && !dn ? 'off' : !ts.length ? 'rest' : !live.length ? 'off' : dn === live.length ? 'all' : dn ? 'some' : ds < today ? 'missed' : '';
    return `<a class="cd ${state}${mark && ds !== p.testDate ? ' ft' : ''}${ds === today ? ' now' : ''}${ds === sel ? ' sel' : ''}" href="#/calendar?d=${ds}" aria-label="${St.fmtDate(ds, { weekday:'long', month:'long', day:'numeric' })}">${date.getDate()}${mark}</a>`;
  };
  const grids = months.map(mo => {
    const first = new Date(mo), pad = first.getDay(), dim = new Date(mo.getFullYear(), mo.getMonth() + 1, 0).getDate();
    let html = '<span class="cd blank"></span>'.repeat(pad);
    for (let d = 1; d <= dim; d++) html += cell(new Date(mo.getFullYear(), mo.getMonth(), d));
    return `<div class="month"><h3>${mo.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3><div class="cgrid">${['S','M','T','W','T','F','S'].map(x => `<span class="dn">${x}</span>`).join('')}${html}</div></div>`;
  }).join('');
  // the chosen day
  const selIn = sel >= p.start && sel <= p.testDate;
  const ts = (selIn ? P.tasksFor(p, sel) : []).concat(assignmentTasks(sel));
  const keys = new Set(ts.map(t => t.key));
  const extra = Object.entries(St.state.done).filter(([k, v]) => k.startsWith(sel + ':') && !keys.has(k) && !St.state.moves[k] && !(v && v.via)).map(([, v]) => v);
  const ph = P.phaseOf(p, sel);
  const dayPanel = `<section class="daypanel" id="dayPanel"><h2>${St.fmtDate(sel, { weekday:'long', month:'long', day:'numeric' })}${sel === today ? ' <small class="pill">today</small>' : ''}</h2>
    <p class="muted">${!selIn ? '' : sel === p.testDate ? 'Test day. Good luck!' : `${P.PHASE_NAMES[ph] || ''}${P.PHASE_GOALS[ph] ? ' · ' + P.PHASE_GOALS[ph] : ''}`}</p>
    ${selIn && P.isDayOff(sel) ? dayOffBox(sel) : ''}${ts.length ? taskList(ts, sel) : selIn ? movedLines(p, sel) ? '<p>Nothing left on this day.</p>' : P.isDayOff(sel) ? '' : '<p>A rest day: nothing planned.</p>' : `<p>This day is outside your plan (it runs ${St.fmtDate(p.start, { month:'short', day:'numeric' })} to ${St.fmtDate(p.testDate, { month:'short', day:'numeric' })}).</p>`}
    ${selIn ? movedLines(p, sel) : ''}
    ${extra.length ? `<h4>Also done that day</h4><ul class="plain-list">${extra.map(v => `<li>✓ ${esc(v.t || 'A task')}</li>`).join('')}</ul>` : ''}
    ${sel > today ? `<p class="muted small">This day is a preview. ${ts.some(t => t.sec) ? 'Its question levels are a forecast that assumes you keep improving, and the topics shift toward whatever you miss. ' : ''}You can still start a task early, tick it off, or move it.</p>` : ''}
    ${selIn && sel >= today && sel < p.testDate && ts.some(t => !t.from && !St.state.done[t.key] && !P.isSkipped(t.key) && canArrange(t)) ? `<p><button class="lnk" data-act="daymenu" data-ds="${sel}">${P.testOn(p, sel) ? 'Can\'t take the test this day?' : sel === today ? 'Can\'t study today?' : 'Can\'t study this day?'}</button></p>` : ''}
    <div class="row"><a class="btn ghost sm" href="#/calendar?d=${St.ymd(St.addDays(St.parseYmd(sel), -1))}">← Previous day</a><a class="btn ghost sm" href="#/calendar?d=${St.ymd(St.addDays(St.parseYmd(sel), 1))}">Next day →</a>${sel !== today ? '<a class="btn ghost sm" href="#/calendar">Back to today</a>' : ''}</div></section>`;
  return `<section class="page"><h1>Your calendar</h1><p class="lede">Every day of your plan, from the start to test day. Tap any day to see its tasks. To change one, open its day and press <b>Skip or move</b>.</p>
  ${planProgressLine(p, true)}
  <div class="calwrap"><div class="cal">${grids}<p class="legend"><span><span class="cd all mini"></span> all done</span><span><span class="cd some mini"></span> some done</span><span><span class="cd missed mini"></span> not done</span><span><span class="cd rest mini"></span> rest day</span><span><span class="cd off mini"></span> skipped or day off</span><span><i class="mk full">T</i> full practice test</span><span><i class="mk full">D</i> dress rehearsal</span><span><i class="mk test">★</i> test day</span></p></div>${dayPanel}</div>
  <div class="row"><button class="btn sm" data-act="ics">Add test dates to my calendar app (.ics)</button><a class="btn sm ghost" href="#/start">Edit your plan</a></div>
  ${window.App3 ? window.App3.pathCard(false) : ''}
  <p class="muted small">Past days and today keep the list you were shown. Future days are a preview: they change as you practice. Tasks you moved stay exactly as they were when you moved them.</p></section>`;
};
afterHooks.calendar = () => { if (/[?&]d=/.test(location.hash) && innerWidth < 900){ const el = document.getElementById('dayPanel'); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); } };

/* ============ TODAY ============ */
/* numbered steps for a task, folded away until asked for (steps hold trusted markup written in howto.js) */
function howBlock(t){
  const st = window.HowTo && window.HowTo.steps(t), has = st && st.length, rs = window.HowTo ? window.HowTo.reasons(t) : []; if (!has && !t.why) return '';
  return `<details class="how"><summary>Why and how</summary>${t.why ? `<p class="why">${esc(t.why)}</p>` : ''}${has ? `<b class="how-h">What to do</b><ol>${st.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}${rs.length ? `<b class="how-h">Why it's done this way</b><dl class="whys">${rs.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>` : ''}</details>`;
}
/* one task. ds = the day it's shown on */
const canArrange = t => !/^(test|pack)$/.test(P.keyType(t.key)) || /^as:/.test(t.key);      // test day and the night-before list stay where they are
const dayWord = ds => { const n = St.daysBetween(new Date(), St.parseYmd(ds)); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : St.fmtDate(ds); };
function taskRow(t, ds){
  const done = !!St.state.done[t.key], skipped = !done && P.isSkipped(t.key), quiet = done || skipped, sv = quiet ? null : window.Saved.forTask(t);
  const btn = sv ? '' : t.launch ? `<button class="btn sm ${quiet ? 'ghost' : 'pri'}" data-launch="${esc(t.launch)}" data-task="${esc(t.key)}" data-tt="${esc(t.text.slice(0, 140))}" data-tm="${t.mins || 0}"${t.orig ? ` data-torig="${esc(t.orig)}"` : ''}>Start</button>` : t.ext ? `<a class="btn sm ${quiet ? 'ghost' : 'pri'}" href="${esc(t.ext)}" target="_blank" rel="noopener">Open ↗</a>` : '';
  const ctl = skipped ? `<button class="lnk tmove" data-act="unskip" data-key="${esc(t.key)}" data-ds="${ds}">Undo skip</button>` : !done && canArrange(t) ? `<button class="lnk tmove" data-act="taskmenu" data-key="${esc(t.key)}" data-ds="${ds}" aria-label="Skip or move: ${esc(t.text.slice(0, 80))}">Skip or move</button>` : '';
  return `<li class="task${sv ? ' saved' : ''}${done ? ' done' : ''}${skipped ? ' skipped' : ''}${t.bonus ? ' bonus' : ''}" data-key="${esc(t.key)}"><label class="tk"><input type="checkbox" data-done="${esc(t.key)}" data-t="${esc(t.text.slice(0, 140))}" data-m="${t.mins || 0}"${t.orig ? ` data-orig="${esc(t.orig)}"` : ''} ${done ? 'checked' : ''}><span>${esc(t.text)}${t.mins ? ` <small class="nowrap">${t.mins} min</small>` : ''}${t.bonus ? ' <small class="pill">bonus</small>' : ''}${skipped ? ' <small class="pill skp">skipped</small>' : ''}${t.from ? ` <small class="pill">moved from ${esc(dayWord(t.from))}</small>` : ''}</span></label>${btn}${sv ? window.Saved.strip(sv, t) : ''}<div class="tfoot">${howBlock(t) || '<span></span>'}${ctl}</div></li>`;
}
/* a day off hides its own tasks; anything already ticked, or moved here on purpose, still shows */
function taskList(ts, ds){ const show = P.isDayOff(ds) ? ts.filter(t => St.state.done[t.key] || !P.isSkipped(t.key)) : ts; return show.length ? `<ul class="tasks">${show.map(t => taskRow(t, ds)).join('')}</ul>` : ''; }
function dayOffBox(ds){ const td = ds === St.ymd(); return `<div class="empty dayoff"><h3>Day off</h3><p>You took ${td ? 'today' : 'this day'} off on purpose. It doesn't count as missed, it doesn't break your streak, and nothing carries over.</p><button class="btn sm" data-act="undayoff" data-ds="${ds}">Undo: bring ${td ? 'today\'s' : 'its'} tasks back</button></div>`; }
/* where tasks that left this day went */
function movedLines(p, ds){
  const rows = P.movedFrom(p.id, ds).map(m => ({ t: m.t.text, to: m.to, key: m.key, done: !!St.state.done[m.key] }));
  const tm = p.testMoves && p.testMoves[ds]; if (tm) rows.unshift({ t: testName(P.testOn(p, tm.to), p), to: tm.to, test: true });
  if (!rows.length) return '';
  return `<ul class="movedl" aria-label="Moved to another day">${rows.map(r => `<li><span aria-hidden="true">↪</span> <span>${esc(r.t.length > 90 ? r.t.slice(0, 88) + '…' : r.t)} <b>moved to <a href="#/calendar?d=${r.to}">${esc(dayWord(r.to))}</a></b>${r.done ? ' ✓ done' : ''}${!r.done && (!r.test || ds >= St.ymd()) ? ` · <button class="lnk" data-act="moveback" data-ds="${ds}" ${r.test ? `data-test="${r.to}"` : `data-key="${esc(r.key)}"`}>Bring it back</button>` : ''}</span></li>`).join('')}</ul>`;
}
const srcName = (src, bb) => src === 'bluebook' ? `Bluebook Practice Test ${bb}` : /^mock/.test(src || '') ? `Practice test ${src.slice(-1)} on this site` : src === 'princeton' ? 'The Princeton Review test' : src === 'modules' ? 'The timed modules' : 'The Question Bank test';
function testName(o, p){ if (!o) return 'The full practice test'; if (o.dress){ const I = P.info(p); return 'Your dress rehearsal' + (I.dressTest ? ` (Practice Test ${I.dressTest})` : ''); } return srcName(o.f.src, o.f.bb); }

/* ---- skip or move: one small menu for a task, one for a whole day ---- */
function findTask(key, ds){ const p = St.state.plan; return (p ? P.tasksFor(p, ds) : []).concat(assignmentTasks(ds)).find(t => t.key === key); }
const pidOf = key => /^as:/.test(key) ? key.split(':').slice(0, 2).join(':') : (St.state.plan || {}).id;
function dayChips(ds, test){
  const p = St.state.plan, out = [], today = St.ymd();
  // the days around the one you're looking at: from today for today or a past day, from 3 days before for a future one
  const from = Math.max(0, St.daysBetween(new Date(), St.parseYmd(ds)) - 3);
  for (let i = from; i < from + 10 && out.length < 7; i++){
    const d = St.ymd(St.addDays(St.parseYmd(today), i)); if (d === ds) continue; if (p && d >= p.testDate) break;
    const has = p && P.testOn(p, d), mins = p ? P.minsOn(p, d) : 0, no = test && !P.testSlot(p, d);
    out.push(`<button class="mvday" data-m="to:${d}" ${no ? 'disabled' : ''}><b>${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : St.fmtDate(d)}</b><small>${has ? 'full test that day' : p && P.isDayOff(d) ? 'day off' : no ? 'too close to your SAT' : mins ? mins + ' min planned' : 'nothing planned'}</small></button>`);
  }
  return `<div class="mvdays">${out.join('')}</div>`;
}
const otherDate = () => { const p = St.state.plan; return `<div class="row mvother"><label>Another date <input type="date" id="mvDate" min="${St.ymd()}" ${p ? `max="${St.ymd(St.addDays(St.parseYmd(p.testDate), -1))}"` : ''}></label><button class="btn sm" data-m="date">Move to that date</button></div>`; };
function pickedDay(v, vals, test){
  const p = St.state.plan; if (v.startsWith('to:')) return v.slice(3); const d = vals.mvDate;
  if (!d){ toast('Pick a date first.'); return null; }
  if (d < St.ymd()){ toast('That date has already passed. Pick today or later.'); return null; }
  if (p && d >= p.testDate){ toast('That\'s on or after your test date. Pick an earlier day.'); return null; }
  if (test && !P.testSlot(p, d)){ toast('A full test can\'t go there: that day already has one, or it\'s too close to your SAT.'); return null; }
  return d;
}
function taskMenu(key, ds){
  const t = findTask(key, ds), p = St.state.plan; if (!t) return refresh();
  const ty = P.keyType(key), test = /^(full|dress|dressm)$/.test(ty) && !t.from && !/^as:/.test(key);
  modal(test ? 'Skip or move this test' : 'Skip or move this task', `<p class="mv-t">${esc(t.text)}</p>
    <h3>Move it to another day</h3>${test ? '<p class="muted small">Its review and logging move with it. The new day\'s usual tasks make room for the test, and the day it leaves becomes a normal day. Your other tests stay where they are.</p>' : ''}
    ${dayChips(ds, test)}${otherDate()}
    <h3>Or skip it on purpose</h3><p class="muted small">${test ? 'The test stays unused, so you can still take it any time.' : 'It won\'t count as missed and it won\'t come back.'} You can undo this.</p>
    <div class="row"><button class="btn" data-m="skip">Skip this ${test ? 'test' : 'task'}</button></div>
    ${test || t.bonus ? '' : '<p class="muted small mv-n"><b>Not sure?</b> Close this and leave it unticked. If it\'s the most useful thing you missed, it comes back on your next study day as a catch-up.</p>'}`, (v, vals) => {
      if (v === 'skip') return skipTask(t, ds);
      const to = pickedDay(v, vals, test); if (!to || to === ds) return;
      if (test){ if (P.moveTest(p, ds, to)){ if (window.Adapt) window.Adapt.invalidate(); refresh(); toast(`Test moved to ${dayWord(to)}.`, () => { P.moveTest(p, to, ds); refresh(); }); } return; }
      const pid = pidOf(key); P.moveTask(t, pid, ds, to); refresh(); toast(`Moved to ${dayWord(to)}.`, () => { P.moveTask(t, pid, to, ds); refresh(); });
    });
}
/* skipping a test skips its review and logging too */
function skipTask(t, ds){
  const st = St.state, ty = P.keyType(t.key), day = t.key.slice(0, 10), group = ty === 'full' ? ['full', 'review', 'score'] : /^dressm?$/.test(ty) ? ['dress', 'dressm', 'dressrev', 'score'] : null;
  const list = findAll(ds), keys = group && !t.from ? group.map(k => day + ':' + k).filter(k => list.some(x => x.key === k)) : [t.key], put = [];
  for (const k of keys){ if (st.done[k]) continue; const x = list.find(y => y.key === k) || t; st.skip[k] = { at: new Date().toISOString(), t: x.text.slice(0, 140), m: x.mins || 0 }; put.push(k); }
  St.save(); refresh(); toast(group ? 'Test skipped. It stays unused, so you can take it any time.' : 'Skipped. It won\'t count as missed.', () => { put.forEach(k => { delete st.skip[k]; }); St.save(); refresh(); });
}
const findAll = ds => (St.state.plan ? P.tasksFor(St.state.plan, ds) : []).concat(assignmentTasks(ds));
function dayMenu(ds){
  const p = St.state.plan, st = St.state; if (!p) return;
  if (P.testOn(p, ds)) return taskMenu(ds + (P.testOn(p, ds).dress ? ':dress' : ':full'), ds);
  const left = () => P.tasksFor(p, ds).filter(t => !st.done[t.key] && !P.isSkipped(t.key) && canArrange(t)), n = left().length, mins = left().reduce((a, t) => a + (t.mins || 0), 0), name = ds === St.ymd() ? 'today' : St.fmtDate(ds, { weekday: 'long', month: 'short', day: 'numeric' });
  modal(`Can't study ${name}?`, `<h3>Only have a little time?</h3><p class="muted small">Your list gets rebuilt to fit.</p><div class="row">${[20, 30, 45].filter(m => m < P.budgetFor(p, ds)).map(m => `<button class="btn sm" data-m="mins:${m}">${m} minutes</button>`).join('') || '<span class="muted small">This day is already as short as it gets.</span>'}</div>
    <h3>Move what's left to another day</h3><p class="muted small">${plural(n, 'task')}, about ${mins} minutes, on top of what that day already has.</p>${dayChips(ds)}${otherDate()}
    <h3>Take the day off</h3><p class="muted small">Doesn't count as missed, doesn't break your streak, and nothing carries over. One day off won't change your score.</p><div class="row"><button class="btn" data-m="off">Take ${ds === St.ymd() ? 'today' : 'the day'} off</button></div>`, (v, vals) => {
      const offKey = ds + ':*';
      if (v.startsWith('mins:')){ const was = st.dayMins[ds]; st.dayMins[ds] = +v.slice(5); St.save(); refresh(); toast(`The list now fits ${v.slice(5)} minutes.`, () => { if (was) st.dayMins[ds] = was; else delete st.dayMins[ds]; St.save(); refresh(); }); return; }
      if (v === 'off'){ st.skip[offKey] = { at: new Date().toISOString(), t: 'Day off', m: 0 }; St.save(); refresh(); toast('Day off. Rest well.', () => { delete st.skip[offKey]; St.save(); refresh(); }); return; }
      const to = pickedDay(v, vals); if (!to || to === ds) return;
      const L = left(); L.forEach(t => P.moveTask(t, p.id, ds, to));
      const mark = ds > St.ymd() && !st.skip[offKey]; if (mark){ st.skip[offKey] = { at: new Date().toISOString(), t: 'Day off', m: 0, mv: L.map(t => t.key) }; St.save(); }      // a future day is rebuilt from scratch, so close it too
      refresh(); toast(`${plural(L.length, 'task')} moved to ${dayWord(to)}.`, () => { L.forEach(t => P.moveTask(t, p.id, to, ds)); if (mark) delete st.skip[offKey]; St.save(); refresh(); });
    });
}
/* a full test whose day went by: took it, move it, or let it go */
function missedTestCard(p){
  const m = P.missedTest(p); if (!m) return '';
  const nm = m.dress ? 'your dress rehearsal' : srcName(m.src, m.bb).replace(/^The /, 'the '), day = St.fmtDate(m.ymd, { weekday: 'long', month: 'short', day: 'numeric' });
  return `<div class="coach big missedt"><div><b>Did you take ${esc(nm)} on ${esc(day)}?</b><p>If you did, log it so your misses turn into practice. If not, pick a new day or skip it. The test stays unused either way, so you haven't lost anything.</p></div>
    <div class="row"><button class="btn sm pri" data-act="mtdone" data-ds="${m.ymd}">Yes, I took it</button><button class="btn sm" data-act="taskmenu" data-key="${m.key}" data-ds="${m.ymd}">Move it</button><button class="btn sm ghost" data-act="mtskip" data-key="${m.key}" data-ds="${m.ymd}">Skip it</button></div></div>`;
}
/* how the page works: open the first time, one line after that */
function howPage(){
  const seen = !!St.state.settings.seenToday;
  if (!seen) return `<div class="howpage new"><b>New here?</b><ul>
    <li><b>Start</b> opens the task here and ticks it when you finish. <b>Open ↗</b> goes to another site, so come back and tick the box yourself.</li>
    <li>Need to stop halfway? Press <b>Exit</b>, then <b>Save and exit</b>. The task then says <b>Continue</b>.</li>
    <li>Not sure what to do? <b>Why and how</b> has the exact steps.</li>
    <li>Can't do one? <b>Skip or move</b> it. If you just leave it, the most useful one comes back next time.</li></ul><button class="btn sm pri" data-act="seentoday">Got it</button></div>`;
  return `<details class="howpage"><summary>How this page works</summary><ul>
    <li><b>Start</b> opens the task here and ticks it when you finish (reading tasks have a <b>Done</b> button at the top). <b>Open ↗</b> goes to another site (Bluebook, the Question Bank, Khan Academy): come back and tick the box yourself.</li>
    <li><b>Stopping halfway?</b> Press <b>Exit</b>, then <b>Save and exit</b>. The task shows how far you got, with <b>Continue</b> and <b>Start over</b>.</li>
    <li><b>Why and how</b> under each task gives the exact steps and the reason for it.</li>
    <li><b>Skip or move</b> puts a task on another day, or drops it on purpose. Busy all day? Press <b>Can't study today?</b> instead.</li>
    <li><b>Didn't get to something?</b> Just leave it unticked. The most useful one comes back on your next study day, so nothing piles up.</li>
    <li>Any order is fine, and everything saves by itself on this device. More answers: <a href="#/learn/faq">FAQ</a>.</li></ul></details>`;
}
function assignmentTasks(ds){
  const a = St.state.tutor.assignment; if (!a) return [];
  const off = St.daysBetween(St.parseYmd(a.start), St.parseYmd(ds));
  return P.arrange(a.tasks.map((t, i) => ({ t, i })).filter(({ t }) => (t.d || 0) === off).map(({ t, i }) => ({ key: 'as:' + a.id + ':' + i, text: t.text, launch: t.launch, ext: t.ext, mins: t.mins })), ds, 'as:' + a.id);
}
function upcomingAssign(as, today){
  for (let i = 1; i < 120; i++){ const ds = St.ymd(St.addDays(St.parseYmd(today), i)), ts = assignmentTasks(ds); if (ts.length) return `<p class="muted">Nothing for today. Next up, <b>${St.fmtDate(ds)}</b>:</p><ul>${ts.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul>`; }
  return '<p class="muted">Nothing left from your tutor. <a href="#/share">Send them your progress</a>.</p>';
}
ROUTES.today = () => {
  pageTitle = 'Today';
  const st = St.state, p = st.plan, today = St.ymd();
  const as = st.tutor.assignment;
  const asToday = assignmentTasks(today);
  const tot = St.totals(), open = Ss.openMisses().length;
  const stats = `<div class="stats"><div><b>${St.streak()}</b><span>day streak</span></div><div><b>${St.minutesOn(today)}</b><span>min practiced today</span></div><div><b>${tot.n ? pct(tot.r, tot.n) + '%' : '—'}</b><span>accuracy (${tot.n})</span></div><div><a href="#/mistakes"><b>${open}</b><span>open misses</span></a></div></div>`;
  if (!p && !as){
    return `<section class="page"><h1>Today</h1><div class="empty">${st.diag ? `<h2>Your check is done. One step left.</h2><p>Pick your test date and daily time, and this page fills with a short to-do list for every day.</p><a class="btn pri big" href="#/check">See my results and make my plan</a>` : `<h2>Start with the 15-minute check</h2><p>14 questions. You'll see roughly where you'd score and the three skills costing you the most points, then get a to-do list for every day until your test.</p><div class="row center"><a class="btn pri big" href="#/check">Start the check</a><a class="btn ghost big" href="#/start">I know my score: build my plan</a></div>`}</div>
    ${window.Saved.section()}${tot.n || st.tests.length ? '' : pasteOldData()}
    <h2>Or just practice</h2><div class="quick">${quickButtons()}</div>${tot.n ? window.Coach.block(3) + stats : ''}</section>`;
  }
  let top = '', list = '', lower = '';
  if (p){
    const left = St.daysBetween(new Date(), St.parseYmd(p.testDate)), ph = P.phaseOf(p, today);
    const tasks = P.tasksFor(p, today), PI = P.info(p);
    const nt = PI.fullTests.find(f => f.ymd >= today);
    const nameOf = f => f.src === 'bluebook' ? `Bluebook Practice Test ${f.bb}` : /^mock/.test(f.src) ? 'this site\'s practice test ' + f.src.slice(-1) : f.src === 'princeton' ? 'the Princeton Review free test' : 'a Question Bank test you build';
    const nextT = nt ? `Next full test: <b>${nameOf(nt)}</b>, ${nt.ymd === today ? 'today' : St.fmtDate(nt.ymd, { weekday:'short', month:'short', day:'numeric' })}` : PI.dress && PI.dress >= today ? `Next full test: <b>your dress rehearsal</b>, ${St.fmtDate(PI.dress, { weekday:'short', month:'short', day:'numeric' })}` : '';
    top = `<p class="dayline">${left > 0 ? `<span><b class="dl-n">${left}</b> days to your SAT</span>` : left === 0 ? '<b>Test day.</b> Good luck. You\'ve done the work.' : 'Your test date has passed. <a href="#/log?t=sat">Log your score</a>, then <a href="#/decide">decide: keep it or retake</a>.'}${nextT ? `<span>${nextT}</span>` : ''}</p>`;
    const off = P.isDayOff(today), all = tasks.filter(t => !t.bonus), core = all.filter(t => st.done[t.key] || !P.isSkipped(t.key)), skipN = all.length - core.length, doneN = core.filter(t => st.done[t.key]).length, total = core.reduce((x, t) => x + (t.mins || 0), 0);
    const budget = P.budgetFor(p, today), studyDay = core.length && !core.some(t => /:(full|dress|test|pack)$/.test(t.key)), moved = movedLines(p, today);
    const opts = [20, 30, 45, 60, 90, 120, 180].concat([20, 30, 45, 60, 90, 120, 180].includes(budget) ? [] : [budget]).sort((x, y) => x - y);
    const short = m => m < 60 ? m + ' min' : (m / 60) + ' h';
    const cant = core.some(t => !st.done[t.key] && canArrange(t)) && left > 0 ? `<button class="lnk cant" data-act="daymenu" data-ds="${today}">${P.testOn(p, today) ? 'Can\'t take it today?' : 'Can\'t study today?'}</button>` : '';
    const chips = studyDay && !off ? `<details class="timepick"><summary>Different time today?</summary><div class="timechips">${opts.map(m => `<button class="tchip${m === budget ? ' on' : ''}" data-act="daymins" data-m="${m}" aria-pressed="${m === budget}">${short(m)}</button>`).join('')}</div></details>` : '';
    const sum = core.length ? `<div class="daysum"><span><b>${doneN} of ${core.length}</b> done${skipN && !off ? ` · ${skipN} skipped` : ''} · about <b>${total} min</b></span><span class="dayctl">${chips}${cant}</span></div>` : '';
    const tomorrow = St.ymd(St.addDays(new Date(), 1));
    const more = `<div class="row"><button class="btn sm" data-act="keepgoing">Keep going: add one more task</button><a class="btn sm ghost" href="#/calendar?d=${tomorrow}">See tomorrow's list</a></div>`;
    const doneBox = core.length && doneN === core.length ? `<div class="donebox"><b>✓ Done for today.</b> That's about ${total} minutes of focused work, and it counts. Come back tomorrow for the next list.${more}</div>`
      : !off && !core.length && all.length ? `<div class="donebox plain"><b>Nothing left for today.</b> You skipped ${skipN === 1 ? 'the only task' : `all ${skipN} tasks`} on purpose, so nothing counts as missed. Changed your mind? Undo a skip below, or do one small task instead.${more}</div>` : '';
    list = `${off ? dayOffBox(today) : ''}${tasks.length ? `${sum}${studyDay && !off && window.App3 ? window.App3.splitLine(tasks) : ''}${doneBox}${taskList(tasks, today)}` : off ? '' : moved ? `<div class="empty"><h2>Nothing left today</h2><p>You moved today's tasks to another day.</p>${more.replace('Keep going: add one more task', 'Do one small task anyway')}</div>` : `<div class="empty"><h2>Rest day</h2><p>Nothing to do. Rest is part of the plan, and it doesn't break your streak.</p>${Ss.comebacksDue() ? '<button class="btn sm" data-launch="comebacks:all:5">Feel like something light? 5 comebacks</button>' : ''}</div>`}${moved}`;
    lower = `${planProgressLine(p)}${window.App3 ? window.App3.onTrack(true) : ''}${window.App3 ? window.App3.levelLine() : ''}<p class="muted small"><b>${P.PHASE_NAMES[ph]}:</b> ${P.PHASE_GOALS[ph]}</p>`;
  }
  // unfinished work that isn't one of the tasks on this page
  const shown = new Set((p ? P.tasksFor(p, today) : []).concat(asToday).filter(t => !st.done[t.key] && !P.isSkipped(t.key)).map(t => window.Saved.forTask(t)).filter(Boolean).map(x => x.id)), unf = window.Saved.section(shown);
  const asBlock = as ? `<section class="assign"><h2>From your tutor: ${esc(as.title || 'Assignment')}</h2>${as.note ? `<p>${esc(as.note)}</p>` : ''}
    ${asToday.length ? `<ul class="tasks">${asToday.map(t => taskRow(t, today)).join('')}</ul>` : upcomingAssign(as, today)}
    ${as.prompts && as.prompts.length ? `<details><summary>AI prompts from your tutor</summary>${as.prompts.map((pr, i) => `<div class="prompt-card"><div class="pc-h"><b>Prompt ${i + 1}</b><button class="btn sm ghost" data-copytext="${esc(pr)}">Copy</button></div><p>${esc(pr)}</p></div>`).join('')}</details>` : ''}
    <p class="muted"><a href="#/tutor">See the whole assignment</a> · <button class="lnk" data-act="progresscode">Send my progress to my tutor</button></p></section>` : '';
  const week = p ? `<h2>The next 7 days <a class="h2link" href="#/calendar">Full calendar →</a></h2><div class="week">${P.weekView(p).map(d => `<a class="wd${d.ds === today ? ' now' : ''}" href="#/calendar?d=${d.ds}"><b>${d.day}</b><small>${St.fmtDate(d.ds, { month:'short', day:'numeric' })}</small>${(() => { const ts = d.tasks.filter(t => !t.bonus && !(d.off && !st.done[t.key] && P.isSkipped(t.key))); return ts.length ? ts.map(t => `<span class="wt${st.done[t.key] ? ' done' : P.isSkipped(t.key) ? ' skp' : ''}">${esc(t.lab || t.text.split(':')[0].split('(')[0])}</span>`).join('') : `<span class="wt rest">${d.off ? 'Day off' : movedLines(p, d.ds) ? 'Moved' : 'Rest'}</span>`; })()}</a>`).join('')}</div>` : '';
  const urgent = window.Coach.insights().find(x => x.prio >= 88 && x.prio < 90);   // "log the test you just took" is the one thing that goes above the list
  return `<section class="page"><h1>Today <small class="muted">${St.fmtDate(today, { weekday:'long', month:'long', day:'numeric' })}</small></h1>${top}
  ${p ? missedTestCard(p) : ''}${urgent ? window.Coach.card(urgent, true) : ''}${p && !st.settings.seenToday ? howPage() : ''}${p && window.App3 ? window.App3.recapCard() : ''}
  ${list}${asBlock}${unf}${p && st.settings.seenToday ? howPage() : ''}
  ${p && window.App3 ? window.App3.regReminder(p) : ''}${window.App2.backupNag()}${week}
  <h2>How it's going</h2>${lower}${stats}
  ${window.Coach.block(4)}
  ${p ? `<p class="muted"><a href="#/start">Edit plan</a> · <a href="#/calendar">Full calendar</a> · <a href="#/start?new=1">Make a new plan</a></p>` : ''}</section>`;
};
function quickButtons(){
  const cb = Ss.comebacksDue();
  return `<button class="qb" data-launch="gym:RW:all:10:check"><b>10 Reading and Writing</b><small>mixed, check each</small></button>
  <button class="qb" data-launch="gym:Math:all:10:check"><b>10 Math</b><small>mixed, check each</small></button>
  <button class="qb" data-launch="module:RW"><b>Timed Reading and Writing module</b><small>27 questions · ${St.modMin('RW')} min</small></button>
  <button class="qb" data-launch="module:Math"><b>Timed math module</b><small>22 questions · ${St.modMin('Math')} min</small></button>
  ${cb ? `<button class="qb" data-launch="comebacks:all:10"><b>Comebacks</b><small>${cb} due today, as new questions</small></button>` : ''}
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
  const openM = Ss.openMisses(pracSec).length, cb = Ss.comebacksDue(pracSec), saved = Object.keys(St.state.saved).filter(id => { const qq = St.q(id); return qq && qq.s === pracSec; }).length;
  return `<section class="page"><h1>Practice</h1>
  <p class="lede">Original questions on a test-style screen, picked to fit your level. Misses go into your mistake log and come back later as new twin questions.</p>
  ${window.Saved.section()}${St.totals().n ? window.Coach.block(1) : ''}
  <div class="seg" role="tablist"><button role="tab" class="${pracSec === 'RW' ? 'on' : ''}" data-sec="RW">Reading and Writing</button><button role="tab" class="${pracSec === 'Math' ? 'on' : ''}" data-sec="Math">Math</button></div>
  <div class="gym">
    <div class="gym-pools"><h3>1. What to practice</h3>
      <div class="smart">
        <label class="pool"><input type="radio" name="pool" value="topics" checked><span class="pl"><b>Topics I pick below</b></span><span class="pn">tick one or more</span></label>
        <label class="pool"><input type="radio" name="pool" value="weak"><span class="pl">My weakest skills (smart)</span><span class="pn">auto</span></label>
        <label class="pool"><input type="radio" name="pool" value="comebacks" ${openM ? '' : 'disabled'}><span class="pl">Comebacks: twins of my misses</span><span class="pn">${cb} due${openM > cb ? ` · ${openM} open` : ''}</span></label>
        <label class="pool"><input type="radio" name="pool" value="saved" ${saved ? '' : 'disabled'}><span class="pl">Saved questions</span><span class="pn">${saved}</span></label>
      </div>
      <div class="topics" id="topicBox"><div class="topics-h"><span class="muted small">Tick as many as you like. Nothing ticked = everything mixed. The questions are split evenly between your picks.</span><span><button class="lnk" data-act="topicsall">All</button> · <button class="lnk" data-act="topicsnone">None</button></span></div>
      ${pools.filter(([k]) => k !== 'all').map(([k, label, n, a]) => `<label class="pool"><input type="checkbox" name="topic" value="${esc(k)}"><span class="pl">${esc(label)}${St.COVERS[k] ? `<small>${esc(St.COVERS[k])}</small>` : ''}</span><span class="pn">${n === '∞' ? 'endless' : n + ' new'}</span>${a || ''}</label>`).join('')}
      </div>
    </div>
    <div class="gym-opts"><h3>2. How many</h3><div class="sizes">${[5, 10, 15, 22, 27].map(n => `<label class="chip"><input type="radio" name="size" value="${n}" ${n === 10 ? 'checked' : ''}>${n}</label>`).join('')}<label class="chip"><input type="radio" name="size" value="custom">Other <input type="number" id="sizeCustom" min="1" max="100" value="20" aria-label="How many questions"></label></div>
    <h3>3. Mode</h3><div class="modes">
      <label class="mode"><input type="radio" name="mode" value="check" checked><span><b>Check each answer</b><small>See the explanation right away. The clock stops while you read.</small></span></label>
      <label class="mode"><input type="radio" name="mode" value="test"><span><b>Test mode</b><small>No feedback until you submit.</small></span></label>
      <label class="mode"><input type="radio" name="mode" value="timed"><span><b>Timed</b><small>A real countdown (the sum of each question's target time). Answers at the end.</small></span></label></div>
    <button class="btn pri big" data-act="gymgo">Start</button></div>
  </div>
  <h2>Full-length practice</h2>
  <div class="quick">
    <button class="qb" data-launch="module:RW"><b>Timed Reading and Writing module</b><small>27 questions · ${St.modMin('RW')} min · test order</small></button>
    <button class="qb" data-launch="module:Math"><b>Timed math module</b><small>22 questions · ${St.modMin('Math')} min</small></button>
    ${Object.keys(B.mocks).map(id => { const m = St.state.mocks[id]; const s = m ? (m.stage === 'done' ? `done · est. ${m.est ? m.est.total : ''}` : 'in progress: continue') : `98 questions · ${St.customTime() ? St.testLen() : 'about 2 h 15 min'} · full score report`; return `<a class="qb" href="#/mock/${id}"><b>Full practice test ${id}</b><small>${s}</small></a>`; }).join('')}
  </div>
  ${window.Access.line()}
  <p class="muted">Questions start at your level and get harder as you improve. The hardest ones are at least as hard as the hardest real module, so 70% on those is a good sign. Mix in official questions from the <a href="${C.LINKS.qb}" target="_blank" rel="noopener">Question Bank</a> too.</p>
  </section>`;
};

/* ============ RESULTS ============ */
let lastResults = null;
/* a task started from Today ticks itself when the practice is mostly done (pendingTask is set near the top of this file) */
/* for: which launch codes this ending counts for, so finishing a lesson can't tick a reading task that was opened before it */
function takePending(what){ const t = pendingTask; pendingTask = null; return t && Date.now() - t.at < 14 * 3600e3 && !(what && t.l && !what.test(t.l)) ? t : null; }
/* tick a task. Ticking undoes a skip, and a finished catch-up also ticks the task it stands for. */
function setDone(key, rec, orig){ const st = St.state; st.done[key] = rec; delete st.skip[key]; if (orig && !st.done[orig]) st.done[orig] = { at: rec.at, t: String(rec.t || '').replace(/^Catch-up from \w+: /, ''), m: 0, via: key }; St.save(); }
function unDone(key){ const st = St.state; delete st.done[key]; for (const [k, v] of Object.entries(st.done)) if (v && v.via === key) delete st.done[k]; St.save(); }
function tickTask(t, why){ if (!t || St.state.done[t.key]) return; setDone(t.key, { at: new Date().toISOString(), t: t.t || '', m: t.m || 0, auto: true }, t.orig); toast(why || 'Nice. That task is ticked off.'); }
function showResults(att, info){ const t = takePending(/^(gym|module|comebacks|twins|gen|check)\b/); const of = Math.max(info.planned || 0, att.n || 1);
  if (t && att && att.answered >= Math.max(1, Math.ceil(of * 0.6))) tickTask(t); else if (t && !St.state.done[t.key]) toast(`You answered ${att.answered} of ${of}, so this task stays on your list.`); lastResults = { att, info }; const h = '#/results?id=' + att.id; if (location.hash === h) route(); else location.hash = h; }
/* a saved session as a list the review can draw */
const itemsOf = att => att.items.map(x => ({ qid: x.q, choice: x.c, ok: x.ok, sec: x.s, statKey: x.k, twinOf: x.tw, blank: !!x.b }));
const CAUSES = ['Vocabulary', 'Didn\'t fully get the text', 'Picked something the text doesn\'t say', 'Logic or direction', 'Grammar rule', 'Math: careless or misread', 'Math: didn\'t know the method', 'Guessed / ran out of time'];
ROUTES.results = (parts, params) => {
  pageTitle = 'Results';
  const saved = params.id ? St.state.attempts.find(a => a.id === params.id) : null;
  if (saved && !(lastResults && lastResults.att.id === saved.id)) lastResults = { att: saved, info: { items: itemsOf(saved), used: saved.sec, timeUp: !!saved.up, title: saved.title, cfg: { kind: saved.kind, section: saved.section, items: saved.items } } };
  if (!lastResults) return `<section class="page"><h1>Results</h1><p>No session to show. <a href="#/progress">See your progress</a>.</p></section>`;
  const { att, info } = lastResults;
  const items = info.items;
  const wrong = items.filter(it => !it.ok), blank = items.filter(it => it.choice == null).length;
  const byK = {}; items.forEach(it => { const o = byK[it.statKey] || (byK[it.statKey] = { n: 0, r: 0 }); o.n++; if (it.ok) o.r++; });
  const worst = Object.entries(byK).filter(([, o]) => o.n - o.r >= 2).sort((a, b) => (b[1].n - b[1].r) - (a[1].n - a[1].r))[0], les = worst && window.Lessons ? window.Lessons.forSkill(worst[0]) : null;
  return `<section class="page"><h1>${esc(info.title || att.title)}</h1>
  <div class="res-sum"><div class="big-n">${att.correct}<small>/${att.n}</small></div><div><b>${pct(att.correct, att.n)}% right</b><br><span class="muted">${mmss(info.used || att.sec)} total · ${mmss((info.used || att.sec) / Math.max(1, att.n))} per question${blank ? ` · ${blank} blank` : ''}${info.timeUp ? ' · time ran out' : ''}</span></div>
  <button class="btn pri" data-act="again">Another set like this</button></div>
  <div class="bars">${Object.entries(byK).map(([k, o]) => `<div class="bar"><span>${esc(St.SHORT[k] || k)}</span><i style="--w:${pct(o.r, o.n)}%"></i><b>${o.r}/${o.n}</b></div>`).join('')}</div>
  ${les ? `<div class="coach big"><div><b>${worst[1].n - worst[1].r} misses in ${esc(St.SHORT[worst[0]] || worst[0])}</b><p>Take the interactive lesson “${esc(les.t)}” (about ${les.m} minutes), then try a fresh set.</p></div><a class="btn sm pri" href="#/lesson/${les.id}">Start the lesson</a></div>` : ''}
  ${wrong.length ? `<div class="callout"><b>Before you read the explanations:</b> for each miss, write why you picked your answer and tag the cause. That's the step that moves your score. It saves to your mistake log.</div>` : '<div class="callout good"><b>Clean set.</b> Nothing to log. Try a harder pool or a timed module.</div>'}
  <ol class="review">${items.map((it, k) => reviewItem(it, k)).join('')}</ol>
  <div class="row">${wrong.length ? `<button class="btn" data-act="twinsthese">Practice twins of these misses</button>` : ''}<a class="btn ghost" href="#/practice">Back to practice</a><a class="btn ghost" href="#/mistakes">Mistake log</a></div></section>`;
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
  if (e.target.closest('a.skip')){ e.preventDefault(); main.focus(); window.scrollTo(0, 0); return; }      // "Skip to content": move there without changing the page
  const L = e.target.closest('[data-launch]'); if (L){ e.preventDefault(); pendingTask = L.dataset.task ? { key: L.dataset.task, t: L.dataset.tt || '', m: +L.dataset.tm || 0, orig: L.dataset.torig || undefined, l: L.dataset.launch, back: /^#\/calendar/.test(location.hash) ? location.hash : '#/today', at: Date.now() } : null; launch(L.dataset.launch); return; }
  const mk = e.target.closest('[data-mock]'); if (mk){ window.Tests.mockAct(mk.dataset.mock); return; }
  const sec = e.target.closest('[data-sec]'); if (sec){ pracSec = sec.dataset.sec; route(); return; }
  const ex = e.target.closest('[data-ex]'); if (ex){ ex.classList.toggle('open'); return; }
  const da = e.target.closest('[data-dans]'); if (da){ gradeDrill(da); return; }
  const cp = e.target.closest('[data-copy]'); if (cp){ copy(C.PROMPTS[+cp.dataset.copy][1], 'Prompt copied.'); return; }
  const ct = e.target.closest('[data-copytext]'); if (ct){ copy(ct.dataset.copytext, 'Copied.'); return; }
  const a = e.target.closest('[data-act]'); if (!a || e.target.closest('#session')) return;
  const act = a.dataset.act;
  if (act === 'saveplan'){
    const o = readPlanForm(); if (!o || o.err){ toast(o ? o.err : 'Check the form.'); return; }
    const st = St.state, old = st.plan, np = a.dataset.mode === 'edit' && old ? P.edit(old, o, st.done) : P.make(o);
    const finish = msg => { st.profile = Object.assign(st.profile, { level: o.level, target: o.target, testDate: o.testDate }); St.save(); toast(msg); location.hash = '#/today'; };
    if (a.dataset.mode === 'edit' && old){
      st.plan = np; finish('Changes saved. Your progress is kept.');
    } else if (old){
      modal('Start a new plan from today?', `<p>Your current plan (started ${St.fmtDate(old.start, { month:'long', day:'numeric' })}) moves to <b>Past plans</b>. Everything you've done stays: ticked tasks, practice, scores, mistakes and words.</p><div class="row"><button class="btn pri" data-m="yes">Start the new plan</button><button class="btn ghost" data-m="no">Cancel</button></div>`, v => {
        if (v !== 'yes') return;
        st.plans.push(Object.assign({}, old, { ended: St.ymd() })); np.id = 'p' + Date.now().toString(36); st.plan = np; finish('New plan started. Your past progress is kept.');
      });
    } else { np.id = 'p' + Date.now().toString(36); st.plan = np; finish('Plan saved.'); }
  }
  else if (act === 'pasteold'){ const v = ($('#oldData') || {}).value || ''; if (!v.trim()) return toast('Paste your backup code first.'); St.unpack(v.trim()).then(obj => window.App2.confirmRestore(obj)).catch(() => toast('That code didn\'t work. Copy the whole backup code and try again.')); }
  else if (act === 'delplan'){ modal('Stop using a plan?', '<p>Your plan moves to Past plans. Your practice history, ticked tasks, scores and mistake log all stay. You can make a new plan any time.</p><div class="row"><button class="btn pri" data-m="yes">Stop the plan</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ St.state.plans.push(Object.assign({}, St.state.plan, { ended: St.ymd() })); St.state.plan = null; St.save(); location.hash = '#/today'; } }); }
  else if (act === 'gymgo'){
    pendingTask = null;
    let pool = ($('input[name=pool]:checked') || {}).value || 'topics';
    if (pool === 'topics'){ const ks = [...document.querySelectorAll('input[name=topic]:checked')].map(x => x.value); pool = ks.length ? ks.join('+') : 'all'; }
    let size = ($('input[name=size]:checked') || {}).value || '10'; if (size === 'custom') size = Math.round(+$('#sizeCustom').value) || 10;
    const mode = ($('input[name=mode]:checked') || {}).value || 'check';
    if (pool === 'comebacks') return startComebacks(pracSec, +size);
    startGym(pracSec, pool, Math.max(1, Math.min(100, +size)), mode);
  }
  else if (act === 'again' && lastResults){ const a0 = lastResults.att; if (a0.kind === 'module') startModule(a0.section); else if (a0.kind === 'twins') startComebacks(null, a0.n);
    else if (a0.section !== 'RW' && a0.section !== 'Math') location.hash = '#/practice';
    else { const ks = [...new Set(a0.items.map(x => x.k))]; startGym(a0.section, ks.length > 4 ? 'all' : ks.join('+'), a0.n, a0.mode); } }
  else if (act === 'twinsthese' && lastResults){ const w = lastResults.info.items.filter(it => !it.ok).map(it => it.qid); twinsOfThese(w, Math.min(12, w.length * 2)); }
  else if (window.Saved.act(act, a)) {}
  else if (window.Tests && window.Tests.act(act, a)) {}
  else if (window.Lessons && window.Lessons.act(act, a)) {}
  else if (act === 'topicsall' || act === 'topicsnone'){ document.querySelectorAll('input[name=topic]').forEach(x => { x.checked = act === 'topicsall'; }); const r = $('input[name=pool][value=topics]'); if (r) r.checked = true; }
  else if (act === 'faqjump'){ const g = document.getElementById('faqg' + a.dataset.i); if (g){ g.scrollIntoView({ behavior: 'smooth', block: 'start' }); const s = $('summary', g); if (s) s.focus({ preventScroll: true }); } }
  else if (act === 'faqsearch'){ const q = ($('#faqQ') || {}).value || ''; if (window.Search) window.Search.open(q); }
  else if (act === 'accreset') window.Access.reset();
  else if (act === 'clearkit'){ St.state.checklist = {}; St.save(); route(); }
  else if (act === 'copyai') window.App2.copyAI();
  else if (act === 'progresscode') window.App2.progressCode();
  else if (act === 'daymins'){ const m = +a.dataset.m, today = St.ymd(), p = St.state.plan; if (p && m === P.budgetFor(Object.assign({}, p), today) && !St.state.dayMins[today]) return; if (p && m === +p.minutes && !(p.altDays || []).includes(new Date().getDay())) delete St.state.dayMins[today]; else St.state.dayMins[today] = m; St.save(); toast(`Today's list now fills about ${fmtMin(m)}. Ticked tasks stay ticked.`); route(); }
  else if (act === 'othadd'){ const next = $$('.othone[hidden]')[0]; if (next) next.hidden = false; if (!$$('.othone[hidden]').length) a.hidden = true; planPreview(); }
  else if (act === 'othclear'){ const box = $(`.othone[data-oth="${a.dataset.i}"]`); if (box){ box.querySelectorAll('select[name=othType]').forEach(x => { x.value = ''; }); box.querySelectorAll('input[name=othName]').forEach(x => { x.value = ''; }); box.querySelectorAll('input[type=checkbox]').forEach(x => { x.checked = false; }); if (a.dataset.i !== '0') box.hidden = true; const add = $('[data-act=othadd]'); if (add) add.hidden = false; planPreview(); } }
  else if (act === 'taskdone'){ const t = takePending(); if (t) tickTask(t); location.hash = t && t.back || '#/today'; }
  else if (act === 'taskback'){ location.hash = (pendingTask || {}).back || '#/today'; }
  else if (act === 'taskmenu') taskMenu(a.dataset.key, a.dataset.ds);
  else if (act === 'daymenu') dayMenu(a.dataset.ds);
  else if (act === 'unskip'){ const k = a.dataset.key, ty = P.keyType(k), day = k.slice(0, 10); (ty === 'full' ? ['full', 'review', 'score'] : ty === 'dress' ? ['dress', 'dressm', 'dressrev', 'score'] : [ty]).forEach(x => { delete St.state.skip[/^as:/.test(k) ? k : day + ':' + x]; }); St.save(); refresh(); toast('It\'s back on your list.'); }
  else if (act === 'undayoff'){ const k = a.dataset.ds + ':*', mv = (St.state.skip[k] || {}).mv || []; delete St.state.skip[k]; for (const x of mv) if (!St.state.done[x]) delete St.state.moves[x]; St.save(); refresh(); toast('The day\'s tasks are back.'); }
  else if (act === 'moveback'){ const p = St.state.plan, ds = a.dataset.ds; if (a.dataset.test) P.moveTest(p, a.dataset.test, ds); else { delete St.state.moves[a.dataset.key]; delete St.state.skip[a.dataset.key]; delete St.state.skip[ds + ':*']; St.save(); } refresh(); toast('Moved back.'); }
  else if (act === 'mtdone'){ const p = St.state.plan, m = p && P.missedTest(p); if (!m) return refresh(); setDone(m.key, { at: new Date().toISOString(), t: (m.dress ? 'Dress rehearsal' : srcName(m.src, m.bb)) + ': the full test', m: 140 }); if (m.bb) location.hash = '#/log?t=bb' + m.bb; else if (/^mock/.test(m.src || '')) location.hash = '#/mock/' + m.src.slice(-1); else if (m.src === 'modules'){ refresh(); toast('Ticked. Nice work.'); } else location.hash = '#/log?t=' + (m.src === 'princeton' ? 'other' : 'qb'); }
  else if (act === 'mtskip'){ const t = findTask(a.dataset.key, a.dataset.ds) || { key: a.dataset.key, text: 'Full practice test', mins: 140 }; skipTask(t, a.dataset.ds); }
  else if (act === 'seentoday'){ St.state.settings.seenToday = St.ymd(); St.save(); refresh(); }
  else if (act === 'keepgoing'){ const t = St.state.plan && P.moreFor(St.state.plan); if (!t) return toast('That\'s everything for today. Rest well.'); toast('Added one more task.'); route(); }
  else if (act === 'registered'){ const d = a.dataset.d; St.state.profile.registered = Object.assign({}, St.state.profile.registered, { [d]: true }); St.save(); route(); }
  else if (window.Decide && window.Decide.act(act, a)) {}
  else if (window.App3 && window.App3.act && window.App3.act(act, a)) {}
  else if (window.App2 && window.App2.act) window.App2.act(act, a);
});
document.addEventListener('change', e => {
  const d = e.target.closest('[data-done]'); if (d){
    if (d.checked) setDone(d.dataset.done, { at: new Date().toISOString(), t: d.dataset.t || '', m: +d.dataset.m || 0 }, d.dataset.orig); else unDone(d.dataset.done);
    const had = !!$('.donebox:not(.plain)'); refresh(); if (d.checked && !had && $('.donebox:not(.plain)')) toast('That\'s everything for today. Nice work.'); return; }
  if (e.target.name === 'topic'){ const r = $('input[name=pool][value=topics]'); if (r) r.checked = true; return; }
  const ck = e.target.closest('[data-ck]'); if (ck){ if (ck.checked) St.state.checklist[ck.dataset.ck] = true; else delete St.state.checklist[ck.dataset.ck]; St.save(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'sizeCustom'){ $('input[name=size][value=custom]').checked = true; return; }                  // the number arrows change it without focusing it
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
  $('#foot').innerHTML = `<div class="foot-in"><p>${esc(SITE.CREDIT)}</p><p class="muted">Not affiliated with College Board. SAT, PSAT/NMSQT and Bluebook are trademarks of College Board. Practice questions here are original. Your data stays on this device.</p><p><a href="#/about">About and privacy</a> · <a href="#/me">My data</a> · <a href="#/accommodations">Accommodations</a> · <a href="#/learn/faq"><b>FAQ: answers to every question</b></a>${SITE.FEEDBACK_URL ? ` · <a href="${esc(SITE.FEEDBACK_URL)}" target="_blank" rel="noopener">Report a problem</a>` : ''}</p></div>`;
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
  window.addEventListener('hashchange', () => { const t = $('#toast'); if (t.classList.contains('act')) t.classList.remove('on', 'act'); route(); });
  Ss.tidy(); route();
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
/* what each skill or topic covers, in plain words (used wherever someone has to pick one) */
const coversTable = sec => `<dl class="coverlist">${(sec === 'Math' ? St.MATH_DOMAINS : sec === 'RW' ? St.RW_ORDER : St.RW_ORDER.concat(St.MATH_DOMAINS)).map(k => `<div><dt>${esc(St.SHORT[k])}</dt><dd>${esc(St.COVERS[k])}</dd></div>`).join('')}</dl>`;
window.App = { coversTable, refresh, setDone, countDay, itemsOf, reviewItem, twinsOfThese, readPlanForm, peekTask: () => pendingTask, setTask: t => { pendingTask = t; }, route, ROUTES, afterHooks, toast, modal, copy, launch, showResults, takePending, tickTask, fmtMin, taskRow, assignmentTasks, missForm, CAUSES, plural, pct, startGym, startComebacks, setTitle: t => { pageTitle = t; }, planProgressLine };
document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
})();
/* in the first minutes after an update a browser can still hold the config.js from before 1.10.0, whose list doesn't have these two files */
if (document.readyState === 'loading') ['js/saved.js', 'js/decide.js'].filter(f => !(window.SITE.FILES || []).includes(f)).forEach(f => document.write('<script src="' + f + '?v=' + encodeURIComponent(window.SITE.VERSION) + '"><\/script>'));
