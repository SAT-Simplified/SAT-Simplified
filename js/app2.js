/* app2.js — words, mistake log, scores, progress, tutor tools, my data, about, assignment links. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, C = window.Content, P = window.Plan, Ss = window.Session, A = window.App;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = S.esc, R = A.ROUTES, H = A.afterHooks, pct = A.pct, plural = A.plural;
const mmss = Ss.mmss;

/* ============ WORDS ============ */
let wm = null; // current Word Match round. It's saved after every word (St.live, type 'words'), so leaving or refreshing never loses it
const WM_MODES = { def: 'Meaning → word', rev: 'Word → meaning', syn: 'Word → synonym', dec: 'Word parts (decipher)' };
const WM_SRC = { core: 'Core deck (156 hard-module words)', big: 'Big list (1,117 words)', miss: 'My shaky and missed words' };
R.words = (parts, params) => {
  A.setTitle('Words');
  const tab = parts[0] || (params.m === 'cards' ? 'cards' : params.m === 'parts' ? 'parts' : 'match');
  const W = St.DATA.words;
  if (!W){ St.loadWords().then(() => { if (location.hash.startsWith('#/words')) A.route(); }); return `<section class="page"><h1>Words</h1><p>Loading words…</p></section>`; }
  const ws = St.state.words, counts = { known: 0, shaky: 0, missed: 0 };
  Object.values(ws).forEach(v => { if (counts[v.st] != null) counts[v.st]++; });
  const nav = `<div class="seg"><a class="${tab === 'match' ? 'on' : ''}" href="#/words/match">Word Match</a><a class="${tab === 'cards' ? 'on' : ''}" href="#/words/cards">Flashcards</a><a class="${tab === 'parts' ? 'on' : ''}" href="#/words/parts">Word parts</a></div>`;
  let body = '';
  if (tab === 'match' && autoWM){ const n = autoWM; autoWM = null; const shaky = counts.shaky + counts.missed; wm = null; setTimeout(() => startWM('def', shaky >= n ? 'miss' : 'core', n), 0); }
  if (tab !== 'match' && wm && wm.done) wm = null;
  const waiting = tab === 'match' && !wm ? window.Saved.list().filter(x => x.kind === 'words') : [];
  if (tab === 'match'){
    body = wm && !wm.done ? wmQuestion() : wm && wm.done ? wmSummary() : `${waiting.length ? `<div class="card wmwait"><h2>Unfinished ${waiting.length === 1 ? 'round' : 'rounds'}</h2>${waiting.slice(0, 5).map(x => `<div class="svline"><span class="svtxt"><b>${x.done} of ${x.total}</b> done · ${esc(x.title.replace('Word Match · ', ''))}</span><span class="svbtns"><button class="btn sm ghost" data-act="svover" data-id="${esc(x.id)}">Start over</button><button class="btn sm pri" data-act="svgo" data-id="${esc(x.id)}">Continue</button></span></div>`).join('')}</div>` : ''}<div class="form narrow"><p>See a clue, pick the word. Retrieval like this sticks far better than rereading a list.</p>
      <label>Mode <select id="wmMode">${Object.entries(WM_MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Words from <select id="wmSrc">${Object.entries(WM_SRC).map(([k, v]) => `<option value="${k}" ${k === 'miss' && !(counts.shaky + counts.missed) ? 'disabled' : ''}>${v}${k === 'miss' ? ` (${counts.shaky + counts.missed})` : ''}</option>`).join('')}</select></label>
      <label>Round length <select id="wmN">${[10, 15, 20, 25, 30].map(n => `<option ${n === (+params.n || 15) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button class="btn pri big" data-act="wmstart">Start</button></div>`;
  } else if (tab === 'cards'){
    body = cardView();
  } else {
    body = `<p>Many hard words are built from Latin and Greek parts. Knowing a few dozen lets you make a smart guess at words you've never seen.</p>
    <div class="parts">${W.parts.map(p => `<div class="part"><b>${esc(p.p)}</b><span>${esc(p.m)}</span><small>${esc((p.ex || []).slice(0, 4).join(', '))}</small></div>`).join('')}</div>`;
  }
  return `<section class="page"><h1>Words</h1><p class="lede">Vocabulary for Words in Context questions. Pick a mode below: Word Match quizzes you, flashcards teach you, and word parts help you guess words you've never seen.</p><p class="muted">Your progress: ${counts.known} known · ${counts.shaky} shaky · ${counts.missed} missed. Saved on this device.</p>${nav}${body}</section>`;
};
function wordPool(src){
  const W = St.DATA.words, deck = St.DATA.content.deck;
  const big = W.words.map(x => ({ w: x.w, pos: x.pos, d: x.d, syn: x.syn || [] }));
  // core-deck words borrow synonyms from the big list when it has the same word (so synonym mode works on the core deck)
  const bigSyn = {}; for (const x of big) if (x.syn.length) bigSyn[x.w.toLowerCase()] = x.syn;
  const core = deck.map(d => ({ w: d.w, pos: d.pos, d: d.m, ex: d.ex, syn: bigSyn[d.w.toLowerCase()] || [] }));
  if (src === 'core') return core;
  if (src === 'big') return big;
  const bad = new Set(Object.entries(St.state.words).filter(([, v]) => v.st !== 'known').map(([k]) => k));
  return core.concat(big).filter(x => bad.has(x.w));
}
function startWM(mode, src, n){
  const W = St.DATA.words;
  let pool = mode === 'dec' ? W.decipher.map(x => ({ w: x.w, pos: x.pos, d: x.d, parts: x.parts })) : wordPool(src);
  if (mode === 'syn') pool = pool.filter(x => x.syn && x.syn.length);
  if (pool.length < 4){ A.toast(src === 'miss' ? 'No shaky or missed words yet. Play a round with another list first, and words you miss will collect here.' : 'Not enough words in that list for this mode. Try the big list.'); return; }
  const all = mode === 'dec' ? pool : wordPool('core').concat(wordPool('big'));
  const items = Ss.shuffle(pool).slice(0, n).map(x => {
    const same = Ss.shuffle(all.filter(y => y.w !== x.w && (y.pos || '').charAt(0) === (x.pos || '').charAt(0)));
    let opts, ans;
    // meta: for every option, which word it belongs to and what that word means (shown after answering)
    const meta = {};
    if (mode === 'def'){ const ws = [x].concat(same.slice(0, 3)); opts = ws.map(y => y.w); ans = x.w; ws.forEach(y => { meta[y.w] = { w: y.w, d: y.d }; }); }
    else if (mode === 'syn'){ ans = x.syn[0]; const others = Ss.shuffle(all.filter(y => y.w !== x.w && y.syn && y.syn.length && !x.syn.includes(y.syn[0]))).slice(0, 3); opts = [ans].concat(others.map(y => y.syn[0])); meta[ans] = { w: x.w, d: x.d }; others.forEach(y => { meta[y.syn[0]] = { w: y.w, d: y.d }; }); }
    else { const ws = [x].concat(same.slice(0, 3)); opts = ws.map(y => y.d); ans = x.d; ws.forEach(y => { meta[y.d] = { w: y.w, d: y.d }; }); }
    return { x, opts: Ss.shuffle(opts), ans, pick: null, meta };
  });
  wm = { id: 'w' + Date.now().toString(36), mode, src, items, i: 0, done: false, right: 0 };
  saveWM(); A.route();
}
function saveWM(){
  if (!wm || !wm.id) return;
  if (wm.done || !wm.items.some(x => x.pick != null)){ St.live.drop(wm.id); return; }
  St.live.put({ id: wm.id, v: 2, type: 'words', at: new Date().toISOString(), name: WM_MODES[wm.mode] || '', task: A.peekTask(), wm });
}
/* back into a saved round, or the same round again (same words, or new ones) */
function wmOpen(id, task){ const o = St.live.get(id); if (!o || !o.wm) return A.refresh(); wm = o.wm; wm.id = id; if (wm.items[wm.i] && wm.items[wm.i].pick != null && wm.i < wm.items.length - 1) wm.i++; A.setTask(task ? Object.assign({}, task, { at: Date.now() }) : null); if (/^#\/words(\/match)?$/.test(location.hash)) A.route(); else location.hash = '#/words/match'; }
function wmOver(id, how){
  const o = St.live.get(id); if (!o || !o.wm) return A.refresh(); St.live.drop(id); A.setTask(o.task ? Object.assign({}, o.task, { at: Date.now() }) : null);
  const go = () => { if (how === 'new') return startWM(o.wm.mode, o.wm.src, o.wm.items.length); wm = Object.assign({}, o.wm, { id: 'w' + Date.now().toString(36), i: 0, right: 0, done: false, items: Ss.shuffle(o.wm.items).map(x => Object.assign({}, x, { pick: null, opts: Ss.shuffle(x.opts) })) }); saveWM(); A.route(); };
  if (/^#\/words(\/match)?$/.test(location.hash)) go(); else { wm = null; history.pushState(null, '', '#/words/match'); if (St.DATA.words) go(); else St.loadWords().then(go); }
}
function wmQuestion(){
  const it = wm.items[wm.i], x = it.x;
  const clue = wm.mode === 'def' ? `<p class="wm-clue">${esc(x.d)}</p>${x.pos ? `<p class="muted">(${esc(x.pos)})</p>` : ''}`
    : wm.mode === 'dec' ? `<p class="wm-word">${esc(x.w)}</p><details><summary>Hint: the parts</summary><p>${x.parts.map(p => `<b>${esc(p[0])}</b> = ${esc(p[1])}`).join(' · ')}</p></details>`
    : `<p class="wm-word">${esc(x.w)}</p>${x.pos ? `<p class="muted">(${esc(x.pos)})</p>` : ''}`;
  return `<div class="wm"><div class="wm-top"><span>${wm.i + 1} / ${wm.items.length}</span><span>${wm.right} right</span><span class="wm-end"><button class="lnk" data-act="wmsave">Save and exit</button><button class="lnk" data-act="wmend">End round</button></span></div>${clue}
  <div class="wm-opts">${it.opts.map((o, k) => { let cls = 'wm-o'; if (it.pick != null){ if (o === it.ans) cls += ' right'; else if (o === it.pick) cls += ' wrong'; } return `<button class="${cls}" data-wm="${k}" ${it.pick != null ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}</div>
  ${it.pick != null ? `<div class="wm-fb"><p>${it.pick === it.ans ? '<b class="okc">Right.</b>' : '<b class="noc">Not quite.</b>'} <b>${esc(x.w)}</b>${x.pos ? ` <i>(${esc(x.pos)})</i>` : ''} means: ${esc(x.d)}${x.ex ? `<br><i>${esc(x.ex)}</i>` : ''}</p>${wmOthers(it)}</div><button class="btn pri" data-act="wmnext">${wm.i === wm.items.length - 1 ? 'Finish' : 'Next'}</button>` : ''}</div>`;
}
/* after an answer: what the other options mean, so a wrong pick teaches something too */
function wmOthers(it){
  if (!it.meta || wm.mode === 'dec') return '';
  const rows = it.opts.filter(o => o !== it.ans && it.meta[o]).map(o => { const m = it.meta[o];
    const label = wm.mode === 'def' ? `<b>${esc(m.w)}</b> means: ${esc(m.d)}` : wm.mode === 'syn' ? `<b>${esc(o)}</b> goes with <b>${esc(m.w)}</b> (${esc(m.d)})` : `“${esc(o)}” is what <b>${esc(m.w)}</b> means`;
    return `<li class="${o === it.pick ? 'picked' : ''}">${label}${o === it.pick ? ' <em>← your pick</em>' : ''}</li>`; });
  return rows.length ? `<p class="muted small">The other choices:</p><ul class="wm-others">${rows.join('')}</ul>` : '';
}
function wmSummary(){
  const missed = wm.items.filter(it => it.pick !== it.ans);
  const pend = A.takePending(/^words/), of = wm.of || wm.items.length; if (pend){ if (wm.items.length >= Math.ceil(of * .6)) A.tickTask(pend); else A.toast(`You did ${wm.items.length} of ${of} words, so this task stays on your list.`); }
  return `<div class="wm"><h2>${wm.right}/${wm.items.length}</h2>${missed.length ? `<p>Words to review:</p><ul>${missed.map(it => `<li><b>${esc(it.x.w)}</b>: ${esc(it.x.d)}</li>`).join('')}</ul>` : '<p>Perfect round.</p>'}<div class="row"><button class="btn pri" data-act="wmagain">Another round</button><button class="btn ghost" data-act="wmquit">Change settings</button></div></div>`;
}
function wmPick(k){
  const it = wm.items[wm.i]; if (it.pick != null) return;
  it.pick = it.opts[k]; const ok = it.pick === it.ans; if (ok) wm.right++;
  const w = it.x.w, cur = St.state.words[w] || { r: 0, wr: 0 };
  if (ok){ cur.r++; cur.st = cur.st === 'missed' ? 'shaky' : (cur.r >= 2 || !cur.wr ? 'known' : 'shaky'); } else { cur.wr++; cur.st = 'missed'; }
  cur.last = new Date().toISOString(); St.state.words[w] = cur; St.save(); saveWM();
  A.route();
}
let card = null;
function cardView(){
  const deck = St.DATA.content.deck;
  if (!card){ const order = Ss.shuffle(deck.filter(d => (St.state.words[d.w] || {}).st !== 'known')); card = { order: order.length ? order : Ss.shuffle(deck), i: 0, flip: false }; }
  const d = card.order[card.i % card.order.length];
  return `<div class="fc"><p class="muted">Card ${card.i + 1} of ${card.order.length} (unknown words first)</p>
  <button class="fc-face" data-act="flip">${card.flip ? `<span class="fc-w">${esc(d.w)}</span><span class="fc-m">${esc(d.m)}</span>${d.ex ? `<span class="fc-ex">${esc(d.ex)}</span>` : ''}${d.cf ? `<span class="fc-cf">Don't confuse: ${esc(d.cf)}</span>` : ''}` : `<span class="fc-w">${esc(d.w)}</span><span class="muted">${esc(d.pos)} · tap to flip</span>`}</button>
  ${card.flip ? `<div class="row center"><button class="btn" data-rate="missed">Didn't know</button><button class="btn" data-rate="shaky">Shaky</button><button class="btn pri" data-rate="known">Knew it</button></div>` : ''}</div>`;
}

/* ============ MISTAKE LOG ============ */
let mFilter = { status: 'open', s: '', cause: '' };
R.mistakes = () => {
  A.setTitle('Mistake log');
  const st = St.state;
  const auto = Object.entries(st.miss).map(([id, m]) => Object.assign({ id, auto: true }, m));
  const man = st.manual.map(m => Object.assign({ manual: true }, m));
  let list = auto.concat(man).sort((a, b) => String(b.last || b.date).localeCompare(String(a.last || a.date)));
  const causeCount = {}; list.forEach(m => { if (m.status !== 'retired' && m.cause) causeCount[m.cause] = (causeCount[m.cause] || 0) + 1; });
  const untagged = list.filter(m => m.status !== 'retired' && !m.cause).length;
  list = list.filter(m => (mFilter.status === 'all' || (mFilter.status === 'open' ? m.status !== 'retired' : m.status === 'retired')) && (!mFilter.s || m.s === mFilter.s) && (!mFilter.cause || m.cause === mFilter.cause));
  const top = Object.entries(causeCount).sort((a, b) => b[1] - a[1]);
  return `<section class="page"><h1>Mistake log</h1>
  <p class="lede">Every question you miss in Practice lands here, and so does every official miss you log. Write why you picked your answer and tag a cause. A miss is fixed after you get one of its twins right, then another at least 3 days later.</p>
  ${top.length ? `<div class="causes"><h3>What's costing you points</h3>${top.map(([c, n]) => `<div class="bar"><span>${esc(c)}</span><i style="--w:${Math.round(100 * n / top[0][1])}%"></i><b>${n}</b></div>`).join('')}${untagged ? `<p class="muted">${untagged} not tagged yet.</p>` : ''}<p class="muted">Practice your top cause, not everything.</p></div>` : ''}
  <div class="filters"><select data-mf="status" aria-label="Open or fixed"><option value="open" ${mFilter.status === 'open' ? 'selected' : ''}>Open</option><option value="retired" ${mFilter.status === 'retired' ? 'selected' : ''}>Fixed</option><option value="all" ${mFilter.status === 'all' ? 'selected' : ''}>All</option></select>
  <select data-mf="s" aria-label="Section"><option value="">Both sections</option><option value="RW" ${mFilter.s === 'RW' ? 'selected' : ''}>Reading and Writing</option><option value="Math" ${mFilter.s === 'Math' ? 'selected' : ''}>Math</option></select>
  <select data-mf="cause" aria-label="Cause"><option value="">Any cause</option>${A.CAUSES.map(c => `<option ${mFilter.cause === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
  <button class="btn sm" data-launch="comebacks:all:10" ${Ss.openMisses().length ? '' : 'disabled'}>${Ss.comebacksDue() ? `Comebacks (${Ss.comebacksDue()} due)` : Ss.openMisses().length ? 'Practice twins early' : 'Comebacks'}</button><a class="btn sm pri" href="#/log">Log a test: tap the questions you missed</a><button class="btn sm ghost" data-act="addmiss">+ Add one by hand</button></div>
  ${list.length ? `<ul class="mlog">${list.map(mRow).join('')}</ul>` : `<div class="empty"><p>${mFilter.status === 'open' ? 'No open misses.' : 'Nothing here.'} ${st.attempts.length ? '' : 'Do some practice and your misses will show up here.'}</p></div>`}</section>`;
};
/* where a miss is on its way to being fixed */
function twinPill(m){ const t = St.twinInfo(m), n = t.n ? '1 of 2 right' : 'not fixed yet'; return `${n} · ${t.due ? 'twin due' : 'twin ' + (t.on === St.ymd(St.addDays(new Date(), 1)) ? 'tomorrow' : St.fmtDate(t.on, { weekday: 'short', day: 'numeric', month: 'short' }))}`; }
function mRow(m){
  if (m.manual){ const kOpts = (m.s === 'Math' ? ['Math'].concat(St.MATH_DOMAINS) : St.RW_ORDER.slice(0, 7).concat(['SEC'], St.RW_ORDER.slice(7))); const kNow = m.k2 ? 'SEC' : m.k || (m.s === 'Math' ? 'Math' : '');
    return `<li class="mi manual"><div class="mi-h"><b>${esc(m.source || 'Outside practice')}</b>${m.mod ? ` · ${m.sec === 'Math' ? 'Math' : 'Reading and Writing'} module ${m.mod}, question ${m.n}` : ''} · ${esc(St.missName(m))} <span class="muted">${m.date ? St.fmtDate(m.date, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</span>${m.status === 'retired' ? ' <span class="pill good">fixed</span>' : m.k ? ` <span class="pill">${twinPill(m)}</span>` : ''}</div>
    ${m.note && !m.mod ? `<p>${esc(m.note)}</p>` : ''}${m.status !== 'retired' && m.k ? `<p><button class="btn sm" data-launch="twins:man:${esc(m.id)}">Practice 3 twins</button> <span class="muted small">New questions that test the same skill. Get one right now and another in a few days, and this miss is fixed.</span></p>` : ''}<div class="missform manualform" data-man="${esc(m.id)}"><label>${m.s === 'Math' ? 'Math topic' : 'Skill'} <select data-mf2="k">${kOpts.map(k => `<option value="${esc(k)}" ${k === kNow ? 'selected' : ''}>${esc(k === 'Math' ? 'Not sure which topic' : k === 'SEC' ? 'Punctuation or grammar (not sure which)' : St.SHORT[k] || k)}</option>`).join('')}</select></label><label>Why did you pick your answer? <textarea data-mf2="reason" rows="2">${esc(m.reason || '')}</textarea></label><div class="row"><label>Cause <select data-mf2="cause"><option value="">Pick one…</option>${A.CAUSES.map(c => `<option ${m.cause === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label>My rule <input data-mf2="rule" value="${esc(m.rule || '')}"></label></div>
    <div class="row"><button class="btn sm ghost" data-act="manretire" data-id="${esc(m.id)}">${m.status === 'retired' ? 'Reopen' : 'Mark fixed'}</button><button class="btn sm ghost" data-act="mandel" data-id="${esc(m.id)}">Delete</button></div></div></li>`; }
  const qq = St.q(m.id); if (!qq) return '';
  const k = St.SHORT[St.statKey(qq)] || St.statKey(qq);
  return `<li class="mi"><details><summary><span class="mi-k">${esc(k)}</span><span class="mi-p">${esc(S.plain(qq.q).slice(0, 90))}${S.plain(qq.q).length > 90 ? '…' : ''}</span><span class="mi-s">${m.status === 'retired' ? '<span class="pill good">fixed</span>' : twinPill(m)}${m.cause ? '' : ' · <span class="pill warn">no tag</span>'}</span></summary>
  <div class="ri-b">${qq.p ? `<div class="psg">${S.rich(qq.p)}</div>` : ''}<div class="prompt">${S.promptHTML(qq.q)}</div>
  ${qq.c ? `<ol class="rch" type="A">${qq.c.map((c, j) => { const L = 'ABCD'[j]; return `<li class="${L === qq.a ? 'key' : L === m.choice ? 'mine' : ''}">${S.rich(c)}</li>`; }).join('')}</ol>` : `<p>You: <b>${esc(m.choice || '')}</b> · Key: <b>${esc((Array.isArray(qq.a) ? qq.a : [qq.a])[0])}</b></p>`}
  ${A.missForm(m.id, m)}
  <details class="expl"><summary>Full explanation</summary>${Explain.block(qq, {choice: m.choice, ok: false})}</details>
  <p class="muted">Missed ${plural(m.count, 'time')}, last ${new Date(m.last).toLocaleDateString()}.</p></div></details></li>`;
}

/* ============ SCORES ============ */
const KINDS = ['Bluebook practice test', 'Official SAT', 'Bluebook PSAT practice', 'Official PSAT/NMSQT', 'Other practice test', 'Site practice test'];
R.scores = () => {
  A.setTitle('Scores');
  const tests = St.state.tests.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const prac = tests.filter(t => /Bluebook practice/.test(t.kind)).slice(-3);
  const avg = prac.length ? Math.round(prac.reduce((s, t) => s + (+t.rw) + (+t.math), 0) / prac.length / 10) * 10 : null;
  const target = St.state.plan && St.state.plan.target;
  const taken = St.state.tests.map(t => t.bb).filter(Boolean);
  const C = window.Content;
  return `<section class="page"><h1>Scores</h1><p class="lede">Write down the score of every full practice test and real SAT here, so you can see your trend. The average of your last three Bluebook practice tests is the best predictor of your real score. <b>Saved only on this device; nothing is sent anywhere.</b></p>
  <div class="where-scores"><a class="olink" href="${C.LINKS.mypractice}" target="_blank" rel="noopener"><b>Practice test scores ↗</b><span>Took a Bluebook practice test? Your score and every question are in <b>My Practice</b> (same sign-in as Bluebook).</span></a>
  <a class="olink" href="${C.LINKS.studentScores}" target="_blank" rel="noopener"><b>Real SAT and PSAT scores ↗</b><span>Your official scores are in College Board's <b>Student Score Reports</b>.</span></a>
  <a class="olink" href="${C.LINKS.scoreDates}" target="_blank" rel="noopener"><b>When do real scores come out? ↗</b><span>College Board's score release dates for every test date.</span></a></div>
  <p class="muted small">Bluebook practice tests taken so far: ${C.BLUEBOOK_TESTS.map(n => taken.includes(n) ? `<span class="pill good">Test ${n} ✓</span>` : `<span class="pill">Test ${n}</span>`).join(' ')} · More official pages: <a href="#/links">Official SAT links</a></p>
  ${avg ? `<div class="stats"><div><b>${avg}</b><span>${prac.length === 1 ? 'your Bluebook practice test' : `average of your last ${prac.length} Bluebook practice tests`}</span></div>${target ? `<div><b>${target}</b><span>your target</span></div><div><b>${avg >= target ? '✓' : (target - avg)}</b><span>${avg >= target ? 'at or above target' : 'points to go'}</span></div>` : ''}</div>` : ''}
  <p><a class="btn pri" href="#/log">Log a test: scores + the questions you missed</a> <span class="muted small">The fastest way. Or type just the scores below.</span></p>
  ${window.Decide.card()}${window.App3 ? window.App3.onTrack(false) : tests.length >= 2 ? scoreChart(tests, target) : ''}
  <details class="addtest" ${tests.length ? '' : 'open'}><summary class="btn pri">+ Add a score</summary><form id="testForm" class="form" onsubmit="return false">
  <div class="row"><label>Date <input type="date" name="date" value="${St.ymd()}"></label><label>Type <select name="kind" id="tfKind">${KINDS.slice(0, 5).map(k => `<option>${k}</option>`).join('')}</select></label>
  <label id="tfBbWrap">Which practice test? <select name="bb">${C.BLUEBOOK_TESTS.map(n => `<option value="${n}" ${n === C.BLUEBOOK_TESTS.find(x => !taken.includes(x)) ? 'selected' : ''}>Practice Test ${n}${taken.includes(n) ? ' (logged)' : ''}</option>`).join('')}</select></label>
  <label>Name (optional) <input name="name" placeholder="e.g. School mock"></label></div>
  <div class="row"><label>Reading and Writing <input type="number" name="rw" min="160" max="800" step="10" required></label><label>Math <input type="number" name="math" min="160" max="800" step="10" required></label></div>
  <div class="row"><label>Reading and Writing, module 1: how many missed <input type="number" name="rw1" min="0" max="27" placeholder="optional"></label><label>Reading and Writing, module 2: how many missed <input type="number" name="rw2" min="0" max="27" placeholder="optional"></label><label>Math, module 1: how many missed <input type="number" name="m1" min="0" max="22" placeholder="optional"></label><label>Math, module 2: how many missed <input type="number" name="m2" min="0" max="22" placeholder="optional"></label></div>
  <label>Notes <input name="note" placeholder="How did it feel? Timing? Anything odd?"></label>
  <button class="btn pri" data-act="addtest">Save score</button></form></details>
  ${tests.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Date</th><th>Test</th><th>Total</th><th>Reading and Writing</th><th>Math</th><th>Missed (module 1 / module 2)</th><th></th></tr></thead><tbody>${tests.slice().reverse().map(t => `<tr><td class="nowrap">${/^\d{4}-\d\d-\d\d$/.test(t.date || '') ? St.fmtDate(t.date, { month: 'short', day: 'numeric', year: 'numeric' }) : esc(t.date || '')}</td><td>${esc(t.name || t.kind)}${t.est ? ' <span class="pill">estimate</span>' : ''}</td><td><b>${(+t.rw) + (+t.math)}</b></td><td>${t.rw}</td><td>${t.math}</td><td class="muted">${t.rw1 != null || t.rw2 != null ? `Reading and Writing ${t.rw1 ?? '?'} / ${t.rw2 ?? '?'}` : ''}${(t.rw1 != null || t.rw2 != null) && (t.m1 != null || t.m2 != null) ? '<br>' : ''}${t.m1 != null || t.m2 != null ? `Math ${t.m1 ?? '?'} / ${t.m2 ?? '?'}` : ''}${t.note ? ` · ${esc(t.note)}` : ''}</td><td class="nowrap"><button class="lnk" data-act="edittest" data-id="${esc(t.id)}">Edit</button> · <button class="lnk" data-act="deltest" data-id="${esc(t.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : ''}
  <p class="muted">PSAT sections top out at 760, so PSAT scores sit a little below SAT scores for the same skill. Count misses per module too: almost everyone's misses cluster in module 2, and the count is steadier than the scaled score.</p>
  ${window.App3 ? window.App3.resultCard() : ''}</section>`;
};
function scoreChart(tests, target){
  const W = 640, H = 240, L = 44, Rr = 12, T = 14, B = 30;
  const tot = tests.map(t => (+t.rw) + (+t.math));
  const lo = Math.max(400, Math.floor((Math.min(...tot, target || 1600) - 60) / 100) * 100), hi = Math.min(1600, Math.ceil((Math.max(...tot, target || 0) + 40) / 100) * 100);
  const x = i => L + (tests.length === 1 ? (W - L - Rr) / 2 : i * (W - L - Rr) / (tests.length - 1)), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  for (let v = lo; v <= hi; v += 100) g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  if (target && target >= lo && target <= hi) g += `<line x1="${L}" x2="${W - Rr}" y1="${y(target)}" y2="${y(target)}" class="tg"/><text x="${W - Rr}" y="${y(target) - 5}" text-anchor="end" class="tgl">target ${target}</text>`;
  const pts = tests.map((t, i) => `${x(i)},${y(tot[i])}`).join(' ');
  g += `<polyline points="${pts}" class="ln"/>`;
  tests.forEach((t, i) => { const psat = /PSAT/.test(t.kind); g += psat ? `<rect x="${x(i) - 5}" y="${y(tot[i]) - 5}" width="10" height="10" transform="rotate(45 ${x(i)} ${y(tot[i])})" class="pt ps"><title>${esc(t.date)}: ${tot[i]}</title></rect>` : `<circle cx="${x(i)}" cy="${y(tot[i])}" r="5" class="pt${/Official/.test(t.kind) ? ' of' : ''}"><title>${esc(t.date)}: ${tot[i]}</title></circle>`; g += `<text x="${x(i)}" y="${y(tot[i]) - 10}" text-anchor="middle" class="pv">${tot[i]}</text>`; });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Score trend">${g}</svg><p class="muted">Filled dots: official tests · diamonds: PSAT · circles: practice.</p></div>`;
}

/* ============ PROGRESS ============ */
R.progress = () => {
  A.setTitle('Progress');
  const st = St.skillStats(), tot = St.totals();
  const row = k => { const o = st[k] || { n: 0, r: 0, sec: 0 }; return `<div class="bar"><span>${esc(St.SHORT[k])}</span><i style="--w:${o.n ? pct(o.r, o.n) : 0}%" class="${o.n ? (o.r / o.n >= 0.8 ? 'g' : o.r / o.n >= 0.6 ? 'm' : 'b') : ''}"></i><b>${o.n ? `${pct(o.r, o.n)}% · ${o.n}` : '—'}</b>${o.n ? `<small>${mmss(o.sec / o.n)}/q</small>` : ''}</div>`; };
  const days = []; for (let i = 13; i >= 0; i--){ const d = St.ymd(St.addDays(new Date(), -i)); days.push([d, St.minutesOn(d)]); }
  const maxM = Math.max(30, ...days.map(d => d[1]));
  return `<section class="page"><h1>Progress</h1><p class="lede">How you're doing, worked out from every question you've answered on this site. Full test scores are on the <a href="#/scores">Scores</a> page; questions you missed are in the <a href="#/mistakes">Mistake log</a>.</p>
  <div class="stats"><div><b>${tot.n}</b><span>questions answered</span></div><div><b>${tot.n ? pct(tot.r, tot.n) + '%' : '—'}</b><span>right</span></div><div><b>${Math.round(tot.sec / 60)}</b><span>minutes practiced</span></div><div><b>${St.streak()}</b><span>day streak</span></div></div>
  ${window.App3 ? window.App3.weekSummary() : ''}
  <h2>Last 14 days</h2><div class="spark">${days.map(([d, m]) => `<div title="${d}: ${m} min"><i style="--h:${Math.round(100 * m / maxM)}%"></i><small>${St.parseYmd(d).getDate()}</small></div>`).join('')}</div>
  <div class="two"><div><h2>Reading and Writing</h2>${St.RW_ORDER.map(row).join('')}</div><div><h2>Math</h2>${St.MATH_DOMAINS.map(row).join('')}</div></div>
  <p class="muted">Each bar shows the share you got right, how many you've answered, and your average time per question. Green is 80% or more, amber 60–79%, red under 60%. A skill needs a handful of answers before its number means much. Questions here match your level and get harder as you improve, so staying around 60–80% is normal and healthy: it means the level is right.</p>
  ${(() => { const ins = window.Coach.insights(); const pc = window.Coach.pace(); const cs = window.Coach.causes();
    return `<h2>What your data says</h2>${ins.length ? ins.slice(0, 5).map((x, i) => `<div class="coach${i === 0 ? ' big' : ''}"><div><b>${esc(x.title)}</b><p>${esc(x.body)}</p></div>${x.launch ? `<button class="btn sm pri" data-launch="${esc(x.launch)}">${esc(x.cta)}</button>` : x.href ? `<a class="btn sm pri" href="${esc(x.href)}">${esc(x.cta)}</a>` : ''}</div>`).join('') : '<p class="muted">Do a few sets and this fills in.</p>'}
    ${pc.length ? `<h3>Pace in the last 30 days</h3><div class="table-wrap"><table class="t"><thead><tr><th>Skill</th><th>Answered</th><th>Your average</th><th>Target</th><th></th></tr></thead><tbody>${pc.sort((a, b) => b.ratio - a.ratio).map(x => `<tr><td>${esc(St.SHORT[x.k] || x.k)}</td><td>${x.n}</td><td>${mmss(x.avg)}</td><td>${mmss(x.target)}</td><td>${x.ratio >= 1.3 ? '<span class="pill warn">slow</span>' : x.ratio <= 0.6 ? '<span class="pill">fast: check you\'re reading carefully</span>' : '<span class="pill good">on pace</span>'}</td></tr>`).join('')}</tbody></table></div><p class="muted small">Target = the time a question like this should take on test day. Only skills with 6+ answers are shown.</p>` : ''}
    ${cs.length ? `<h3>Why you miss (from your tags)</h3><ul class="causes">${cs.map(([c, n]) => `<li><b>${n}</b> ${esc(c)}</li>`).join('')}</ul>` : ''}`; })()}
  ${planHistory()}
  <h2>Recent sessions</h2>${St.state.attempts.length ? `<ul class="sessions">${St.state.attempts.slice(0, 25).map(a => `<li><span>${new Date(a.at).toLocaleDateString()}</span><span><a href="#/results?id=${esc(a.id)}">${esc(a.title)}</a></span><b>${a.correct}/${a.n}</b><small>${mmss(a.sec)}</small><button class="lnk" data-act="delsession" data-id="${esc(a.id)}" aria-label="Delete this session">Delete</button></li>`).join('')}</ul>` : '<p class="muted">No sessions yet.</p>'}
  <p><a href="#/mistakes">Mistake log</a> · <a href="#/scores">Scores</a> · <button class="lnk" data-act="copyai">Copy my progress for AI</button></p></section>`;
};

/* everything ticked off, across every plan (kept when a plan is edited or replaced) */
function planHistory(){
  const st = St.state, rows = Object.entries(st.done).filter(([, v]) => !(v && v.via)).map(([k, v]) => ({ k, ds: st.moves[k] ? st.moves[k].to : /^\d{4}-/.test(k) ? k.slice(0, 10) : St.ymd(new Date(v && v.at ? v.at : v)), at: v && v.at ? v.at : v, t: v && v.t ? v.t : '', m: v && v.m ? v.m : 0 }));
  if (!rows.length && !st.plan) return '';
  const days = new Set(rows.map(r => r.ds)), mins = rows.reduce((s, r) => s + r.m, 0);
  const byDay = {}; for (const r of rows) (byDay[r.ds] = byDay[r.ds] || []).push(r);
  const recent = Object.keys(byDay).sort().reverse().slice(0, 14);
  return `<h2>Your plan progress</h2>
  <div class="stats"><div><b>${rows.length}</b><span>plan tasks done</span></div><div><b>${days.size}</b><span>days with a task done</span></div><div><b>${mins ? Math.round(mins / 60 * 10) / 10 : '—'}</b><span>hours of planned work done</span></div><div><b>${(st.plans || []).length + (st.plan ? 1 : 0)}</b><span>${(st.plans || []).length + (st.plan ? 1 : 0) === 1 ? 'plan' : 'plans'} so far</span></div></div>
  ${st.plan ? A.planProgressLine(st.plan) : ''}
  ${recent.length ? `<details class="donehist"><summary>What you've done, day by day</summary>${recent.map(ds => `<div class="dh"><a href="#/calendar?d=${ds}"><b>${St.fmtDate(ds, { weekday:'short', month:'short', day:'numeric' })}</b></a><ul>${byDay[ds].map(r => `<li>✓ ${esc(r.t || 'A task (ticked before this list existed)')}</li>`).join('')}</ul></div>`).join('')}${Object.keys(byDay).length > 14 ? `<p class="muted small">Showing your last 14 days with ticked tasks. Older days are on your <a href="#/calendar">calendar</a>.</p>` : ''}</details>` : ''}
  <p class="muted small">Ticked tasks stay counted when you edit your plan or make a new one.${rows.some(r => !r.t) ? ' Tasks ticked before this update show without their names.' : ''}</p>`;
}

/* ============ AI context + progress code ============ */
function aiText(){
  const st = St.state, p = st.plan, sk = St.skillStats(), tot = St.totals();
  const lines = ['Here is my SAT prep context. Use it to help me study (explain, quiz, plan). Don\'t do my practice for me.', ''];
  if (p) lines.push(`Test date: ${p.testDate} (${St.daysBetween(new Date(), St.parseYmd(p.testDate))} days away). Level when I started: ${(P.LEVELS.find(l => l[0] === p.level) || [])[1] || p.level}. Target: ${p.target || 'not set'}. I study about ${p.minutes} minutes a day.`);
  const tests = st.tests.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
  if (tests.length){ lines.push('', 'Recent full tests:'); tests.forEach(t => lines.push(`- ${t.date} ${t.name || t.kind}: ${(+t.rw) + (+t.math)} (Reading and Writing ${t.rw}, Math ${t.math})${t.rw1 != null ? `, Reading and Writing misses in modules 1 and 2: ${t.rw1} and ${t.rw2}` : ''}${t.m1 != null ? `, Math misses in modules 1 and 2: ${t.m1} and ${t.m2}` : ''}${t.note ? `. Note: ${t.note}` : ''}`)); }
  if (tot.n){ lines.push('', `Practice on a question bank that adapts to my level: ${tot.n} answered, ${pct(tot.r, tot.n)}% right. By skill (accuracy, number answered):`);
    St.RW_ORDER.concat(St.MATH_DOMAINS).forEach(k => { const o = sk[k]; if (o && o.n) lines.push(`- ${St.SHORT[k]}: ${pct(o.r, o.n)}% of ${o.n}, ${mmss(o.sec / o.n)} per question`); }); }
  const misses = Object.entries(st.miss).filter(([, m]) => m.status === 'open').sort((a, b) => String(b[1].last).localeCompare(String(a[1].last))).slice(0, 12);
  if (misses.length){ lines.push('', 'Recent misses (skill, my cause tag, my reason):'); misses.forEach(([id, m]) => { const qq = St.q(id); lines.push(`- ${qq ? St.SHORT[St.statKey(qq)] : m.k}${m.cause ? ` [${m.cause}]` : ''}${m.pressed ? ' [pressed for time]' : ''}: ${m.reason ? m.reason : '(no reason written yet)'}${m.rule ? ` · my rule: ${m.rule}` : ''}`); }); }
  st.manual.filter(m => m.status !== 'retired').slice(0, 8).forEach(m => lines.push(`- ${m.source || 'Outside'}: ${St.missName(m)}${m.cause ? ` [${m.cause}]` : ''}: ${m.reason || m.note || ''}`));
  const causes = {}; Object.values(st.miss).concat(st.manual).forEach(m => { if (m.status !== 'retired' && m.cause) causes[m.cause] = (causes[m.cause] || 0) + 1; });
  const top = Object.entries(causes).sort((a, b) => b[1] - a[1]);
  if (top.length) lines.push('', 'My mistakes by cause: ' + top.map(([c, n]) => `${c} ${n}`).join(', ') + '.');
  lines.push('', 'Please: 1) tell me what my data says I should focus on, 2) give me a plan for my next study session, 3) quiz me on my weakest skill with hints before answers.');
  return lines.join('\n');
}
function copyAI(){
  const t = aiText();
  if (!St.totals().n && !St.state.tests.length && !St.state.plan){ A.modal('Copy my progress for AI', `<p>There's not much to copy yet. Build a plan, log a score or do some practice first. Here's what it would copy now:</p><textarea class="copybox" readonly>${esc(t)}</textarea>`); return; }
  A.copy(t, 'Copied. Paste it into your AI chat.');
}
async function progressCode(){
  A.modal('Send progress to your tutor', `<p>This makes a short code with your stats: your plan, scores, accuracy by skill and recent mistake causes. No name, email or other personal details, unless you type a nickname below.</p>
  <label>Nickname or initials (optional) <input id="pcNick" maxlength="20" placeholder="so your tutor knows it's you"></label>
  <button class="btn pri" data-m="make">Make my code</button>`, async (v, vals) => {
    if (v !== 'make') return;
    const nick = vals.pcNick || '';
    const code = await makeProgressCode(nick);
    A.modal('Your progress code', `<p>Copy it and send it to your tutor in your tutoring platform's chat. It's a snapshot of today.</p><textarea class="copybox" readonly>${esc(code)}</textarea><button class="btn pri" data-m="copy">Copy code</button>`, w => { if (w === 'copy') A.copy(code, 'Code copied.'); });
  });
}
async function makeProgressCode(nick){
  const st = St.state, sk = St.skillStats(), tot = St.totals(), p = st.plan;
  const days = []; for (let i = 13; i >= 0; i--) days.push(St.minutesOn(St.ymd(St.addDays(new Date(), -i))));
  const causes = {}; Object.values(st.miss).concat(st.manual).forEach(m => { if (m.status !== 'retired' && m.cause) causes[m.cause] = (causes[m.cause] || 0) + 1; });
  const as = st.tutor.assignment;
  const asDone = as ? as.tasks.filter((t, i) => st.done['as:' + as.id + ':' + i]).length : 0;
  const obj = { v: 1, t: 'progress', at: new Date().toISOString(), nick: nick.slice(0, 20),
    plan: p ? { d: p.testDate, l: p.level, g: p.target, m: p.minutes } : null,
    tot: [tot.n, tot.r, tot.sessions, Math.round(tot.sec / 60)], days,
    sk: Object.fromEntries(Object.entries(sk).map(([k, o]) => [k, [o.n, o.r, Math.round(o.sec / Math.max(1, o.n))]])),
    tests: st.tests.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6).map(t => [t.date, t.kind, +t.rw, +t.math]),
    miss: { open: Object.values(st.miss).filter(m => m.status === 'open').length + st.manual.filter(m => m.status !== 'retired').length, retired: Object.values(st.miss).filter(m => m.status === 'retired').length, causes },
    recent: Object.values(st.miss).filter(m => m.status === 'open').sort((a, b) => String(b.last).localeCompare(String(a.last))).slice(0, 6).map(m => [m.k, m.cause || '', (m.reason || '').slice(0, 90)]),
    as: as ? { id: as.id, done: asDone, total: as.tasks.length } : null, streak: St.streak() };
  return 'SS1-' + await St.pack(obj);
}

/* ============ TUTOR ============ */
let draft = null, autoWM = null;
const TASK_TYPES = [
  ['gym:RW', 'Practice: Reading and Writing questions'], ['gym:Math', 'Practice: Math questions'], ['module:RW', 'Timed Reading and Writing module'], ['module:Math', 'Timed Math module'],
  ['mock:A', 'Full practice test A (this site)'], ['mock:B', 'Full practice test B (this site)'], ['mock:C', 'Full practice test C (this site)'], ['comebacks', 'Comebacks (twins of their misses)'], ['words:match', 'Word Match'],
  ['grammar', 'Grammar Lab rule'], ['learn', 'Read a Learn page'], ['bluebook', 'Bluebook full practice test (official)'], ['qb', 'Question Bank set (official)'], ['custom', 'Custom (text only)']
];
function newDraft(){ return { title: '', note: '', from: '', start: St.ymd(St.addDays(new Date(), 1)), tasks: [{ d: 0, type: 'gym:RW', pool: 'all', n: 10, mode: 'check', text: '' }], prompts: [] }; }
function taskAuto(t){
  if (t.type === 'gym:RW' || t.type === 'gym:Math'){ const sec = t.type.split(':')[1]; return { text: `${t.n} ${sec === 'RW' ? 'Reading and Writing' : 'math'} questions: ${t.pool === 'all' ? 'mixed' : ({ weak: 'your weakest skills', hand: 'the hand-written hard set', fig: 'figures and graphs' })[t.pool] || St.SHORT[t.pool] || t.pool} (${t.mode === 'timed' ? 'timed' : t.mode === 'test' ? 'test mode' : 'check each'})`, launch: `gym:${sec}:${t.pool}:${t.n}:${t.mode}`, mins: Math.round(t.n * (sec === 'RW' ? 1.3 : 1.8)) }; }
  if (t.type === 'module:RW') return { text: `Timed Reading and Writing module (27 questions, ${St.modMin('RW')} min), then review`, launch: 'module:RW', mins: 13 + St.modMin('RW') };
  if (t.type === 'module:Math') return { text: `Timed math module (22 questions, ${St.modMin('Math')} min), then review`, launch: 'module:Math', mins: 15 + St.modMin('Math') };
  if (/^mock:/.test(t.type)) return { text: `Full practice test ${t.type.slice(-1)} on this site`, launch: t.type, mins: St.testTask() };
  if (t.type === 'comebacks') return { text: `Comebacks: ${t.n} twins of your misses`, launch: `comebacks:all:${t.n}`, mins: t.n * 1.5 | 0 };
  if (t.type === 'words:match') return { text: 'Word Match, 15 words', launch: 'words:match', mins: 10 };
  if (t.type === 'grammar'){ const r = St.DATA.content.rules.find(x => x.id === t.pool) || St.DATA.content.rules[0]; return { text: `Grammar Lab: ${S.plain(r.title)} + drill`, launch: `grammar:${r.id}`, mins: 10 }; }
  if (t.type === 'learn'){ const pg = C.PAGES.find(x => x[0] === t.pool) || C.PAGES[1]; return { text: `Read: ${pg[1]}`, launch: `learn:${pg[0]}`, mins: 10 }; }
  if (t.type === 'bluebook') return { text: 'Full Bluebook practice test, timed, in one sitting; log the score', ext: C.LINKS.bluebook, mins: St.testTask() };
  if (t.type === 'qb') return { text: `Question Bank: ${t.n} questions (${t.pool === 'all' ? 'any skill' : St.SHORT[t.pool] || t.pool}), Hard, "Exclude active questions" ticked`, ext: C.LINKS.qb, mins: t.n * 1.5 | 0 };
  return { text: t.text || 'Task', mins: 15 };
}
R.tutor = () => {
  A.setTitle('Tutor');
  const st = St.state, as = st.tutor.assignment;
  if (!draft){ const d = St.draft.get('tutor'); draft = d && Array.isArray(d.tasks) && d.tasks.length && Array.isArray(d.prompts) ? d : newDraft(); }      // a half-written plan is still here after a refresh
  const poolOpts = (type, val) => {
    if (type === 'gym:RW' || type === 'qb') return [['all', 'Mixed']].concat(St.RW_ORDER.map(k => [k, St.SHORT[k]])).concat(type === 'qb' ? St.MATH_DOMAINS.map(k => [k, St.SHORT[k]]) : []).concat(type === 'gym:RW' ? [['weak', 'Their weakest skills']] : []).map(([k, l]) => `<option value="${esc(k)}" ${val === k ? 'selected' : ''}>${esc(l)}</option>`).join('');
    if (type === 'gym:Math') return [['all', 'Mixed'], ['hand', 'Hand-written hard'], ['fig', 'Figures and graphs'], ['weak', 'Their weakest areas']].concat(St.MATH_DOMAINS.map(k => [k, St.SHORT[k]])).map(([k, l]) => `<option value="${esc(k)}" ${val === k ? 'selected' : ''}>${esc(l)}</option>`).join('');
    if (type === 'grammar') return St.DATA.content.rules.map(r => `<option value="${esc(r.id)}" ${val === r.id ? 'selected' : ''}>${esc(S.plain(r.title))}</option>`).join('');
    if (type === 'learn') return C.PAGES.map(pg => `<option value="${pg[0]}" ${val === pg[0] ? 'selected' : ''}>${esc(pg[1])}</option>`).join('');
    return '';
  };
  const rows = draft.tasks.map((t, i) => { const auto = taskAuto(t); const needPool = ['gym:RW', 'gym:Math', 'grammar', 'learn', 'qb'].includes(t.type); const needN = ['gym:RW', 'gym:Math', 'comebacks', 'qb'].includes(t.type);
    return `<div class="trow" data-i="${i}"><label>Day <input type="number" min="1" max="60" data-tf="d" value="${(t.d || 0) + 1}"></label>
    <label>Task <select data-tf="type">${TASK_TYPES.map(([k, l]) => `<option value="${k}" ${t.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${needPool ? `<label>Topic <select data-tf="pool">${poolOpts(t.type, t.pool)}</select></label>` : ''}
    ${needN ? `<label>How many <input type="number" min="1" max="60" data-tf="n" value="${t.n || 10}"></label>` : ''}
    ${t.type.startsWith('gym') ? `<label>Mode <select data-tf="mode"><option value="check" ${t.mode === 'check' ? 'selected' : ''}>Check each</option><option value="test" ${t.mode === 'test' ? 'selected' : ''}>Test mode</option><option value="timed" ${t.mode === 'timed' ? 'selected' : ''}>Timed</option></select></label>` : ''}
    <label class="grow">Text they'll see <input data-tf="text" value="${esc(t.text || '')}" placeholder="${esc(auto.text)}"></label>
    <button class="x" data-act="tdel" data-i="${i}" aria-label="Remove task">✕</button></div>`; }).join('');
  const saved = st.tutor.students;
  return `<section class="page"><h1>Tutor tools</h1>
  <p class="lede">For tutors and students working together. Students share their progress with a link; tutors see every student on one dashboard and send back plan links. Nothing goes through a server, and no names, emails or contact details are collected.</p>
  <div id="tdAddBox"></div>
  ${window.App3 ? window.App3.dashboard() : ''}
  <div class="two">
  <section class="card"><h2>I'm a student</h2><p><a class="btn pri" href="#/share">Share my progress with my tutor</a></p>
    ${as ? `<p><b>Your assignment:</b> ${esc(as.title || 'From your tutor')} · starts ${St.fmtDate(as.start)} · ${plural(as.tasks.length, 'task')}. Its tasks show up on <a href="#/today">Today</a> on their days.</p>
      <details><summary>See every task</summary><ol>${as.tasks.map((t, i) => `<li>Day ${(t.d || 0) + 1}: ${esc(t.text)}${St.state.done['as:' + as.id + ':' + i] ? ' ✓' : ''}</li>`).join('')}</ol></details>
      <button class="btn sm ghost" data-act="asremove">Remove this assignment</button>` : '<p>Got a plan link from your tutor? Just open it: the tasks get added to your Today page.</p>'}
  </section>
  <section class="card"><h2>How it works for tutors</h2><ol><li>Your student opens <b>Share with your tutor</b> and sends you the link.</li><li>Opening it adds them to <b>Your students</b> above. A newer link updates them.</li><li>Press <b>Make a plan for…</b> to draft a week from their weakest skills, edit it, and send the plan link back.</li></ol><p class="muted small">Everything you see is a snapshot from when the student made the link. Ask for a new one before each session.</p></section></div>
  <section class="card" id="planLinkCard"><h2>Make a plan link${draft.forName ? ` for ${esc(draft.forName)}` : ''}</h2>
    <p>Build a short plan for one student. You'll get a link; send it to them through your tutoring platform's chat. When they open it, the tasks appear on their Today page, day by day, with one-tap buttons.</p>
    <div class="row"><label class="grow">Title <input id="dfTitle" value="${esc(draft.title)}" placeholder="e.g. Week 1: punctuation and timing"></label><label>Starts <input type="date" id="dfStart" value="${esc(draft.start)}"></label><label>From (optional) <input id="dfFrom" value="${esc(draft.from)}" maxlength="24" placeholder="your first name"></label></div>
    <label>Note to the student <textarea id="dfNote" rows="2" placeholder="What this week is about, what to focus on">${esc(draft.note)}</textarea></label>
    <h3>Tasks</h3><div class="trows">${rows}</div><button class="btn sm" data-act="tadd">+ Add a task</button>
    <h3>AI prompts (optional)</h3><p class="muted">Prompts the student can copy into an AI tutor, written for them.</p>
    <div class="prows">${draft.prompts.map((pr, i) => `<div class="prow"><textarea data-pi="${i}" rows="2">${esc(pr)}</textarea><button class="x" data-act="pdel" data-i="${i}">✕</button></div>`).join('')}</div>
    <div class="row"><button class="btn sm" data-act="padd">+ Add a prompt</button><select id="pPreset" aria-label="Add one of the site's prompts"><option value="">…or add one of the site's prompts</option>${C.PROMPTS.map(([t], i) => `<option value="${i}">${esc(t)}</option>`).join('')}</select></div>
    <div class="row"><button class="btn pri big" data-act="mklink">Make the link</button><button class="btn ghost" data-act="dreset">Start over</button></div>
    <div id="linkOut"></div>
  </section></section>`;
};
function prefillDraft(sug){ draft = Object.assign(newDraft(), { title: sug.title || '', note: sug.note || '', tasks: sug.tasks.map(t => Object.assign({ n: 10, mode: 'check', pool: 'all', text: '' }, t)), forName: sug.forName || '' }); St.draft.put('tutor', draft); }
function readDraft(){
  if (!draft || !$('#dfTitle')) return;
  const v = id => ($('#' + id) || {}).value;
  draft.title = v('dfTitle') || ''; draft.start = v('dfStart') || St.ymd(); draft.from = v('dfFrom') || ''; draft.note = v('dfNote') || '';
  $$('.trow').forEach(r => { const t = draft.tasks[+r.dataset.i]; $$('[data-tf]', r).forEach(inp => { const f = inp.dataset.tf; let val = inp.value; if (f === 'd') val = Math.max(0, (+val || 1) - 1); if (f === 'n') val = +val || 10; t[f] = val; }); });
  $$('[data-pi]').forEach(tx => { draft.prompts[+tx.dataset.pi] = tx.value; });
  St.draft.put('tutor', draft);
}
async function makeLink(){
  readDraft();
  const tasks = draft.tasks.map(t => { const a = taskAuto(t); return { d: t.d || 0, text: (t.text || '').trim() || a.text, launch: a.launch, ext: a.ext, mins: a.mins }; });
  const obj = { v: 1, t: 'assign', id: 'as' + Date.now().toString(36), title: draft.title.trim(), note: draft.note.trim(), from: draft.from.trim(), start: draft.start, tasks, prompts: draft.prompts.map(p => p.trim()).filter(Boolean) };
  const code = await St.pack(obj);
  const url = location.href.split('#')[0] + '#/assign?d=' + code;
  $('#linkOut').innerHTML = `<div class="callout"><p><b>Your link</b> (${url.length} characters). Send it to the student. Opening it shows a preview before anything is added.</p><textarea class="copybox" readonly rows="3">${esc(url)}</textarea><div class="row"><button class="btn pri" data-copytext="${esc(url)}">Copy link</button><a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Preview it</a></div></div>`;
}
async function readProgress(code, save){
  const out = $('#pcOut');
  try {
    const o = await St.unpack(String(code).replace(/^[A-Z]{2}\d-/, ''));
    if (o.t !== 'progress') throw new Error('That\'s not a progress code.');
    out.innerHTML = progressView(o);
    if (save){ const label = o.nick || 'Student'; const list = St.state.tutor.students; const i = list.findIndex(s => s.label === label); const rec = { label, code, at: o.at }; if (i >= 0) list[i] = rec; else list.unshift(rec); St.save(); }
  } catch(e){ out.innerHTML = `<p class="bad">${esc(e.message || 'Couldn\'t read that code.')}</p>`; }
}
function progressView(o){
  const sk = o.sk || {};
  const row = k => { const v = sk[k]; return `<div class="bar"><span>${esc(St.SHORT[k] || k)}</span><i style="--w:${v && v[0] ? pct(v[1], v[0]) : 0}%" class="${v && v[0] ? (v[1] / v[0] >= .8 ? 'g' : v[1] / v[0] >= .6 ? 'm' : 'b') : ''}"></i><b>${v && v[0] ? `${pct(v[1], v[0])}% · ${v[0]}` : '—'}</b></div>`; };
  const causes = Object.entries((o.miss || {}).causes || {}).sort((a, b) => b[1] - a[1]);
  return `<div class="pview"><h3>${esc(o.nick || 'Student')} <small class="muted">snapshot ${new Date(o.at).toLocaleString()}</small></h3>
  ${o.plan ? `<p>Test date <b>${esc(o.plan.d)}</b> (${St.daysBetween(new Date(), St.parseYmd(o.plan.d))} days) · started at ${esc((P.LEVELS.find(l => l[0] === o.plan.l) || [])[1] || o.plan.l)} · target ${o.plan.g || '—'} · ${o.plan.m} min/day</p>` : '<p class="muted">No plan set.</p>'}
  <div class="stats"><div><b>${o.tot[0]}</b><span>answered</span></div><div><b>${o.tot[0] ? pct(o.tot[1], o.tot[0]) + '%' : '—'}</b><span>right</span></div><div><b>${o.tot[3]}</b><span>minutes</span></div><div><b>${o.streak || 0}</b><span>day streak</span></div></div>
  <div class="spark">${(o.days || []).map(m => `<div><i style="--h:${Math.round(100 * m / Math.max(30, ...(o.days || [1])))}%"></i></div>`).join('')}</div><p class="muted">Minutes per day, last 14 days.</p>
  ${o.as ? `<p>Your assignment: <b>${o.as.done}/${o.as.total}</b> tasks ticked.</p>` : ''}
  ${(o.tests || []).length ? `<h4>Scores</h4><ul>${o.tests.map(t => `<li>${esc(t[0])} · ${esc(t[1])}: <b>${t[2] + t[3]}</b> (${t[2]} / ${t[3]})</li>`).join('')}</ul>` : ''}
  <div class="two"><div><h4>Reading and Writing</h4>${St.RW_ORDER.map(row).join('')}</div><div><h4>Math</h4>${St.MATH_DOMAINS.map(row).join('')}</div></div>
  <h4>Open misses: ${(o.miss || {}).open || 0} · retired: ${(o.miss || {}).retired || 0}</h4>${causes.length ? `<p>${causes.map(([c, n]) => `${esc(c)} <b>${n}</b>`).join(' · ')}</p>` : ''}
  ${(o.recent || []).length ? `<ul>${o.recent.map(r => `<li>${esc(St.SHORT[r[0]] || r[0] || '')}${r[1] ? ` [${esc(r[1])}]` : ''}${r[2] ? `: “${esc(r[2])}”` : ''}</li>`).join('')}</ul>` : ''}</div>`;
}

/* ============ ASSIGNMENT LINK ============ */
let pendingAssign = null;
R.assign = (parts, params) => {
  A.setTitle('Plan from your tutor');
  if (!params.d) return `<section class="page"><h1>Plan link</h1><p>This link is missing its plan. Ask your tutor to send it again.</p></section>`;
  St.unpack(params.d).then(o => {
    if (o.t !== 'assign') throw new Error('Not a plan link.');
    pendingAssign = o;
    const box = $('#asPrev'); if (!box) return;
    box.innerHTML = `<h2>${esc(o.title || 'Your plan')}</h2>${o.from ? `<p class="muted">From ${esc(o.from)}</p>` : ''}${o.note ? `<p>${esc(o.note)}</p>` : ''}
    <p>Starts <b>${St.fmtDate(o.start, { weekday:'long', month:'long', day:'numeric' })}</b> · ${plural(o.tasks.length, 'task')}</p>
    <ol>${o.tasks.map(t => `<li>Day ${(t.d || 0) + 1}: ${esc(t.text)}</li>`).join('')}</ol>
    ${o.prompts && o.prompts.length ? `<p>Plus ${plural(o.prompts.length, 'AI prompt')}.</p>` : ''}
    ${St.state.tutor.assignment ? '<p class="warn">This replaces the assignment you have now.</p>' : ''}
    <div class="row"><button class="btn pri big" data-act="asadd">Add to my Today</button><a class="btn ghost" href="#/">Not now</a></div>`;
  }).catch(e => { const box = $('#asPrev'); if (box) box.innerHTML = `<p class="bad">${esc(e.message || 'This link doesn\'t work.')}</p>`; });
  return `<section class="page narrow"><h1>A plan from your tutor</h1><div id="asPrev"><p>Reading the link…</p></div></section>`;
};

/* ============ MY DATA ============ */
const ago2 = iso => { if (!iso) return 'never'; const d = St.daysBetween(new Date(iso), new Date()); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
R.me = () => {
  A.setTitle('My data');
  const st = St.state, bytes = JSON.stringify(st).length, c = St.counts();
  const has = Object.values(c).some(n => n > 0);
  return `<section class="page narrow"><h1>My data</h1>
  <p class="lede">You don't need an account. Your progress saves automatically, as you go, in this browser. This page lets you back it up, move it, combine it, edit it or delete it.</p>
  <section class="card"><h2>Where your data lives</h2>
  <ul class="plain-list">
    <li><b>In this browser, on this device, only.</b> Nothing is sent to a server, and nobody else (including the site's maker) can see it.</li>
    <li><b>Each browser keeps its own copy.</b> Chrome and Safari on the same laptop don't share progress, and neither do your phone and your laptop. To use more than one, move your data with a backup (below).</li>
    <li><b>Site updates never delete it.</b> When the site gets new questions or fixes, your progress stays exactly as it was.</li>
    <li><b>Things that do delete it:</b> clearing your browser's history or site data, using a private or incognito window (it's wiped when you close it), or uninstalling the browser.</li>
    <li><b>Safari (iPhone, iPad, Mac):</b> Safari can erase a site's saved data if you don't open it for 7 days. Using the site from your Home Screen (Share → Add to Home Screen) avoids that.</li>
    <li><b>Home Screen on iPhone and iPad:</b> the Home Screen version keeps <b>its own copy and starts empty</b>. If you already have progress in Safari, copy a backup code here first, then open the new icon, come to My data and paste it.</li>
  </ul>
  <p class="muted">Right now this browser holds ${Math.round(bytes / 1024)} KB of your progress. Last backup: <b>${ago2(st.meta.lastBackup)}</b>.</p></section>

  <section class="card"><h2>1. Back up or copy your data</h2>
  <p>A backup is a copy of everything: plan, practice history, unfinished sets, mistake log, scores and words. Make one every week or so, and before you clear your browser.</p>
  <div class="row"><button class="btn pri" data-act="bkcode">Copy a backup code</button><button class="btn" data-act="bkfile">Download a backup file</button></div>
  <p class="muted small">A backup code is a long line of text: paste it into a note, an email to yourself, or straight into the site on your other device. A backup file is the same thing saved as a .json file.</p></section>

  <section class="card"><h2>2. Restore, move or combine</h2>
  <p>On your other device or browser, open this site, come to My data, and paste the code or pick the file. You'll then choose:</p>
  <ul class="plain-list"><li><b>Combine</b> (recommended): adds the backup to what's already here. Nothing here is lost; sessions, scores and misses from both are kept.</li><li><b>Replace</b>: wipes this browser's data and puts the backup in its place.</li></ul>
  <textarea id="bkIn" rows="3" aria-label="Backup code" placeholder="Paste a backup code here"></textarea>
  <div class="row"><button class="btn pri" data-act="bkrestore">Use this code</button><label class="btn">Choose a backup file<input type="file" id="bkFile" accept=".json,application/json" hidden></label></div>
  <p class="muted small">To keep two devices in step, make a backup on the one you used last and combine it into the other.</p></section>

  <section class="card"><h2>3. Edit your data</h2>
  <ul class="plain-list">
    <li><b>Scores:</b> <a href="#/scores">Scores</a> → Edit or Delete on any row.</li>
    <li><b>Mistake log:</b> <a href="#/mistakes">Mistake log</a> → change your reason, cause or rule, mark a miss fixed, or delete it.</li>
    <li><b>Study plan:</b> <a href="#/start">My plan</a> → change your test date, level or study days. Your progress is kept.</li>
    <li><b>Practice sessions:</b> <a href="#/progress">Progress</a> → Delete on any session you don't want counted.</li>
    <li><b>Word progress:</b> <a href="#/words">Words</a> → mark words known or learning as you go.</li>
  </ul></section>

  <section class="card"><h2>4. Delete some or all of it</h2>
  <p>Tick what to delete. Everything else stays. ${has ? 'Make a backup first if you might want it back.' : ''}</p>
  <div class="delparts">${Object.entries(St.PARTS).map(([k, [label, desc]]) => `<label class="chk"><input type="checkbox" name="delpart" value="${k}" ${c[k] || (k === 'practice' && c.open) ? '' : 'disabled'}> <span><b>${esc(label)}</b> <small class="muted">(${c[k]}${k === 'practice' && c.open ? ` + ${c.open} unfinished` : ''})</small><br><small class="muted">${esc(desc)}</small></span></label>`).join('')}</div>
  <div class="row"><button class="btn" data-act="delparts">Delete selected</button><button class="btn danger" data-act="wipe">Delete everything</button></div></section>

  <section class="card"><h2>Use it with AI</h2><p>Copies your plan, scores, accuracy by skill and recent mistakes as plain text, ready to paste into any AI tutor.</p><button class="btn" data-act="copyai">Copy my progress for AI</button></section>
  <section class="card"><h2>Settings</h2><label class="chk"><input type="checkbox" id="setHideTimer" ${st.settings.hideQTimer ? 'checked' : ''}> Hide the per-question timer in practice</label>
  ${window.Access.line()}
  <label class="chk"><input type="checkbox" id="setNoNag" ${st.settings.noBackupNag ? 'checked' : ''}> Don't remind me to make backups</label></section></section>`;
};
H.scores = () => {
  const k = $('#tfKind'), w = $('#tfBbWrap'); if (!k || !w) return;
  const sync = () => { w.hidden = k.value !== 'Bluebook practice test'; };
  k.onchange = sync; sync();
};
H.me = () => {
  const f = $('#bkFile'); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; try { const obj = JSON.parse(await file.text()); confirmRestore(obj.data || obj); } catch(e){ A.toast('That file isn\'t a backup from this site.'); } f.value = ''; };
  const h = $('#setHideTimer'); if (h) h.onchange = () => { St.state.settings.hideQTimer = h.checked; St.save(); document.body.classList.toggle('no-qtimer', h.checked); };
  const n = $('#setNoNag'); if (n) n.onchange = () => { St.state.settings.noBackupNag = n.checked; St.save(); };
};
function confirmRestore(obj){
  if (obj && (obj.t === 'progress' || obj.t === 'assign')){ A.toast(obj.t === 'assign' ? 'That\'s a plan from a tutor, not a backup. Open its link instead.' : 'That\'s a progress code for a tutor, not a backup. A backup code comes from My data on your other device.'); return; }
  if (!obj || typeof obj !== 'object' || !('attempts' in obj)){ A.toast('That isn\'t a backup from this site.'); return; }
  const o = St.migrate(JSON.parse(JSON.stringify(obj))), c = St.counts(Object.assign({}, o, { open: obj.open })), here = St.counts();
  o.open = obj.open;
  const line = x => `${plural(x.practice, 'session')}, ${x.open ? plural(x.open, 'unfinished set') + ', ' : ''}${plural(x.scores, 'score')}, ${plural(x.mistakes, 'logged miss', 'logged misses')}, ${plural(x.words, 'word')}${x.ticks ? ', ' + plural(x.ticks, 'ticked plan task') : ''}${x.plan ? ', a plan' : ''}`;
  // a fresh browser (new device, new site address): nothing to lose, so one button
  if (!Object.values(here).some(n => n > 0)){
    A.modal('Bring this backup over?', `<p><b>The backup has:</b> ${line(c)}.</p><p>This browser has nothing saved yet, so nothing here gets overwritten.</p><div class="row"><button class="btn pri" data-m="merge">Bring it over</button><button class="btn ghost" data-m="no">Cancel</button></div>`, v => {
      if (v === 'merge'){ St.merge(o); A.toast('Done. Your progress is here now.'); location.hash = '#/today'; }
    });
    return;
  }
  A.modal('What should happen to this backup?', `<p><b>The backup has:</b> ${line(c)}.</p><p><b>This browser has:</b> ${line(here)}.</p>
  <div class="choice-cards"><button class="cc" data-m="merge"><b>Combine them</b><small>Recommended. Keeps everything from both. If both have a plan, this browser's plan stays.</small></button>
  <button class="cc" data-m="replace"><b>Replace this browser's data</b><small>Deletes what's here and puts the backup in its place. Can't be undone.</small></button></div>
  <div class="row"><button class="btn ghost" data-m="no">Cancel</button></div>`, v => {
    if (v === 'merge'){ St.merge(o); A.toast('Combined. Everything from both is here now.'); location.hash = '#/today'; }
    else if (v === 'replace') A.modal('Replace everything here?', '<p>This browser\'s current data will be deleted and replaced with the backup. This can\'t be undone.</p><div class="row"><button class="btn danger" data-m="yes">Yes, replace</button><button class="btn ghost" data-m="no">Cancel</button></div>', w => { if (w === 'yes'){ St.replace(o); A.toast('Restored from the backup.'); location.hash = '#/today'; } });
  });
}
/* a quiet reminder on Today when there's real progress and no recent backup */
function backupNag(){
  const st = St.state; if (st.settings.noBackupNag) return '';
  const c = St.counts(); if (c.practice < 5 && !c.scores) return '';
  if (St.daysBetween(new Date(st.created || Date.now()), new Date()) < 2) return '';
  const last = st.meta.lastBackup, nag = st.meta.backupNag;
  if (last && St.daysBetween(new Date(last), new Date()) < 10) return '';
  if (nag && St.daysBetween(new Date(nag), new Date()) < 4) return '';
  return `<div class="nag"><span><b>Your progress lives only in this browser.</b> ${last ? `Last backup: ${ago2(last)}.` : 'You haven\'t made a backup yet.'} A backup takes 10 seconds and lets you move to another device.</span><a class="btn sm pri" href="#/me">Back up</a><button class="lnk" data-act="nagoff">Later</button></div>`;
}

/* ============ MORE, ABOUT ============ */
R.more = () => {
  A.setTitle('Menu');
  const tile = (href, t, d, ext) => `<a class="mtile" href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}><b>${t}${ext ? ' ↗' : ''}</b><span>${d}</span></a>`;
  const C = window.Content;
  return `<section class="page narrow"><h1>Menu</h1><p class="lede">Every page on the site. Can't find something? Search for it.</p>
  <button class="fakesearch" data-search=""><span class="si" aria-hidden="true"></span>Search the site: scores, backup, comma rules, a word…</button>
  <h2>Study</h2><div class="mtiles">
    ${tile('#/today', 'Today', 'Your to-do list for today and your next best step.')}
    ${tile('#/check', '15-minute check', 'See roughly where you\'d score and which skills cost you the most points.')}
    ${tile('#/learn/lessons', 'Interactive lessons', 'Short lessons you tap through: grammar, reading and math.')}
    ${tile('#/learn/plan', 'How your plan works', 'Why each task is there, how hard it gets and when, and free places to read.')}
    ${tile('#/learn', 'Learn', 'The guide: every part of the test and how to beat each question type.')}
    ${tile('#/practice', 'Practice', 'Practice questions, timed modules and three full practice tests. Unfinished sets wait here.')}
    ${tile('#/words', 'Words', 'Vocabulary: Word Match, flashcards, word parts.')}</div>
  <h2>Track your progress</h2><div class="mtiles">
    ${tile('#/scores', 'Scores', 'Log practice test and real SAT scores. See your trend.')}
    ${tile('#/decide', 'Decide', 'Keep your score or retake? See your odds and make the call.')}
    ${tile('#/mistakes', 'Mistake log', 'Every question you missed and how to fix it.')}
    ${tile('#/progress', 'Progress', 'Accuracy by skill, your pace, and what your data says.')}
    ${tile('#/start', 'My plan', 'Edit your plan (progress is kept) or make a new one.')}
    ${tile('#/calendar', 'My calendar', 'Every day of your plan up to test day. Tap a day to see its tasks.')}
    ${tile('#/log', 'Log a test', 'Scores and the questions you missed, in about 2 minutes. Misses become practice.')}
    ${tile('#/share', 'Share with your tutor', 'Send your tutor a link to your progress.')}</div>
  <h2>Official College Board pages</h2><div class="mtiles">
    ${tile(C.LINKS.bluebookDownload, 'Bluebook', 'Download the app for official practice tests.', true)}
    ${tile(C.LINKS.mypractice, 'My Practice', 'Your Bluebook practice test scores and review.', true)}
    ${tile(C.LINKS.studentScores, 'My real scores', 'Official SAT and PSAT score reports.', true)}
    ${tile('#/links', 'All official links', 'Registration, dates, fee waivers, sending scores and more.')}</div>
  <h2>Help and tools</h2><div class="mtiles">
    ${tile('#/learn/faq', 'FAQ', 'Answers to every question about the site, your plan and the SAT.')}
    ${tile('#/accommodations', 'Accommodations and test tools', 'Extra time, breaks, read aloud, line reader, text size and colors.')}
    ${tile('#/me', 'My data', 'Back up, move to another device, edit or delete your progress.')}
    ${tile('#/tutor', 'Tutor tools', 'For tutors and students: plan links and progress codes.')}
    ${tile('#/learn/dates', 'Test dates', 'Upcoming SAT dates and registration deadlines.')}
    ${tile('#/about', 'About', 'Who made this site, and privacy.')}
    ${window.SITE.FEEDBACK_URL ? tile(esc(window.SITE.FEEDBACK_URL), 'Report a problem', 'Found a mistake or a bug? Tell us.', true) : ''}</div></section>`;
};
R.about = () => { A.setTitle('About'); return `<section class="page narrow prose"><h1>About</h1>
  <p>${esc(window.SITE.CREDIT)}</p>
  <h2>What this is</h2><p>A free, complete Digital SAT study site: a guide to every part of the test, hundreds of original practice questions on a Bluebook-style screen, endlessly generated math practice with every answer checked by code, timed modules, full adaptive practice tests, a study plan, a mistake log, score tracking and tools for tutors.</p>
  <h2>Questions and accuracy</h2><p>Every practice question here is original: written for this site, not copied from College Board or any book. Passages are written for practice; some describe real research in simplified form and others use invented people and numbers, so don't quote them as facts. If you find a mistake${window.SITE.FEEDBACK_URL ? `, <a href="${esc(window.SITE.FEEDBACK_URL)}" target="_blank" rel="noopener">please report it</a>` : ', please let the site\'s maker know'}.</p>
  <h2>Privacy</h2><ul><li>No accounts, no sign-in, no ads.</li><li>Your progress is stored only in your browser on your device (localStorage). It never leaves unless you copy a code or file yourself.</li>
  <li>${window.SITE.GOATCOUNTER ? 'The site counts visits with GoatCounter, which uses no cookies and collects no personal data, so the maker can see roughly how many people use it.' : 'The site doesn\'t count or track visits.'}</li><li>Tutor plan links and progress codes contain only what's shown on screen. No names, emails or contact details are collected.</li></ul>
  <h2>Not affiliated</h2><p>SAT, PSAT/NMSQT and Bluebook are trademarks of College Board, which is not involved with this site and doesn't endorse it. Official practice: <a href="${C.LINKS.bluebook}" target="_blank" rel="noopener">Bluebook</a> and the <a href="${C.LINKS.qb}" target="_blank" rel="noopener">Question Bank</a>.</p>
  <p class="muted">Version ${esc(window.SITE.VERSION)}.</p></section>`; };

/* redraw after a small edit without jumping back to the top of the page */
const keepPlace = () => { const y = window.scrollY; A.route(); window.scrollTo(0, y); };
/* ============ actions ============ */
function act(name, el){
  const st = St.state;
  if (name === 'wmstart') return startWM($('#wmMode').value, $('#wmSrc').value, +$('#wmN').value);
  if (name === 'wmnext'){ wm.i++; if (wm.i >= wm.items.length) wm.done = true; saveWM(); return A.route(); }
  if (name === 'wmquit'){ wm = null; return A.route(); }
  if (name === 'wmend'){ const n = wm.items.filter(x => x.pick != null); if (!n.length){ St.live.drop(wm.id); wm = null; return A.route(); } wm.of = wm.of || wm.items.length; wm.items = n; wm.done = true; saveWM(); return A.route(); }
  if (name === 'wmsave'){ const any = wm.items.some(x => x.pick != null), t = A.peekTask(); saveWM(); wm = null; A.toast(any ? t ? 'Saved. This task now says Continue.' : 'Saved. It\'s under Unfinished on Practice and Today.' : 'Nothing to save yet.'); if (t && t.back) location.hash = t.back; else A.route(); return; }
  if (name === 'wmagain') return startWM(wm.mode, wm.src, wm.of || wm.items.length);
  if (name === 'flip'){ card.flip = !card.flip; return A.route(); }
  if (name === 'addmiss') return A.modal('Add a miss by hand', `<p>For questions from Bluebook, the Question Bank or anywhere else. Don't copy the question; describe it.</p>
    <label>Where <select id="amSrc"><option>Bluebook practice test</option><option>Question Bank</option><option>Official test (from memory)</option><option>Other</option></select></label>
    <label>Skill or topic <select id="amSkill"><optgroup label="Reading and Writing">${St.RW_ORDER.map(k => `<option value="${esc(k)}">${esc(St.SHORT[k])}</option>`).join('')}</optgroup><optgroup label="Math">${St.MATH_DOMAINS.concat('Math').map(k => `<option value="${esc(k)}">${esc(St.SHORT[k] || 'Not sure which math topic')}</option>`).join('')}</optgroup></select></label>
    <details class="covers"><summary>Which one is it?</summary>${A.coversTable()}</details>
    <label>Which question, or what it was about <input id="amNote" placeholder="e.g. Practice Test 5, Reading and Writing module 2, question 14: inference about a fossil study"></label>
    <label>Why I picked my answer <textarea id="amReason" rows="2"></textarea></label>
    <label>Cause <select id="amCause"><option value="">Pick one…</option>${A.CAUSES.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
    <button class="btn pri" data-m="save">Save</button>`, (v, vals) => {
      if (v !== 'save') return;
      const skill = vals.amSkill || '';
      st.manual.unshift({ id: 'm' + Date.now().toString(36), date: St.ymd(), source: vals.amSrc, skill: St.SHORT[skill] || (skill === 'Math' ? 'Math, topic not set' : skill), k: skill, s: skill === 'Math' || St.MATH_DOMAINS.includes(skill) ? 'Math' : 'RW', twins: 0, note: vals.amNote, reason: vals.amReason, cause: vals.amCause, status: 'open', last: new Date().toISOString() });
      St.save(); A.toast('Added. It comes back as new practice tomorrow.'); A.route();
    });
  if (name === 'manretire'){ const m = st.manual.find(x => x.id === el.dataset.id); if (m){ m.status = m.status === 'retired' ? 'open' : 'retired'; St.save(); A.route(); } return; }
  if (name === 'mandel'){ return A.modal('Delete this entry?', '<div class="row"><button class="btn pri" data-m="yes">Delete</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ st.manual = st.manual.filter(x => x.id !== el.dataset.id); St.save(); A.route(); } }); }
  if (name === 'addtest'){
    const f = $('#testForm'); const fd = new FormData(f); const rw = +fd.get('rw'), math = +fd.get('math');
    if (!(rw >= 160 && rw <= 800 && math >= 160 && math <= 800)){ A.toast('Enter both section scores (160–800).'); return; }
    const n = k => fd.get(k) === '' || fd.get(k) == null ? null : +fd.get(k);
    const kind = fd.get('kind'), bb = kind === 'Bluebook practice test' ? +fd.get('bb') : null;
    st.tests.push({ id: 't' + Date.now().toString(36), date: fd.get('date') || St.ymd(), kind, bb, name: fd.get('name') || (bb ? 'Bluebook Practice Test ' + bb : ''), rw, math, rw1: n('rw1'), rw2: n('rw2'), m1: n('m1'), m2: n('m2'), note: fd.get('note') });
    St.save(); A.toast('Score saved.'); return A.route();
  }
  if (name === 'deltest') return A.modal('Delete this score?', '<div class="row"><button class="btn pri" data-m="yes">Delete</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ st.tests = st.tests.filter(t => t.id !== el.dataset.id); St.save(); A.route(); } });
  if (name === 'tadd'){ readDraft(); const last = draft.tasks[draft.tasks.length - 1]; draft.tasks.push({ d: last ? last.d : 0, type: 'gym:RW', pool: 'all', n: 10, mode: 'check', text: '' }); St.draft.put('tutor', draft); return keepPlace(); }
  if (name === 'tdel'){ readDraft(); draft.tasks.splice(+el.dataset.i, 1); if (!draft.tasks.length) draft.tasks.push({ d: 0, type: 'gym:RW', pool: 'all', n: 10, mode: 'check', text: '' }); St.draft.put('tutor', draft); return keepPlace(); }
  if (name === 'padd'){ readDraft(); draft.prompts.push(''); return keepPlace(); }
  if (name === 'pdel'){ readDraft(); draft.prompts.splice(+el.dataset.i, 1); St.draft.put('tutor', draft); return keepPlace(); }
  if (name === 'dreset'){ draft = newDraft(); St.draft.drop('tutor'); return A.route(); }
  if (name === 'mklink') return makeLink();
  if (name === 'pcread') return readProgress(($('#pcIn') || {}).value, true).then(() => {});
  if (name === 'pcopen'){ const s = st.tutor.students[+el.dataset.i]; if (s){ $('#pcIn').value = s.code; readProgress(s.code, false); } return; }
  if (name === 'pcdel'){ st.tutor.students.splice(+el.dataset.i, 1); St.save(); return A.route(); }
  if (name === 'asadd'){ if (!pendingAssign) return; st.tutor.assignment = pendingAssign; St.save(); A.toast('Added. Its tasks are on your Today page.'); location.hash = '#/today'; return; }
  if (name === 'asremove') return A.modal('Remove the assignment?', '<p>Your practice history stays.</p><div class="row"><button class="btn pri" data-m="yes">Remove</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ st.tutor.assignment = null; St.save(); A.route(); } });
  if (name === 'bkcode'){ return St.pack(St.full()).then(code => { St.markBackup(); A.modal('Your backup code', `<p>${code.length.toLocaleString()} characters. Copy it and keep it somewhere safe (a note or an email to yourself), or paste it into this site on your other device.</p><textarea class="copybox" readonly>${esc(code)}</textarea><button class="btn pri" data-m="copy">Copy</button>`, v => { if (v === 'copy') A.copy(code, 'Backup code copied.'); }); }); }
  if (name === 'bkfile'){ const blob = new Blob([JSON.stringify({ site: window.SITE.SITE_NAME, at: new Date().toISOString(), data: St.full() })], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sat-simplified-backup-${St.ymd()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); St.markBackup(); A.toast('Backup file downloaded.'); return; }
  if (name === 'nagoff'){ st.meta.backupNag = new Date().toISOString(); St.save(); const n = el.closest('.nag'); if (n) n.remove(); return; }
  if (name === 'delparts'){ const keys = [...document.querySelectorAll('input[name=delpart]:checked')].map(x => x.value); if (!keys.length) return A.toast('Tick what you want to delete first.');
    return A.modal('Delete this data?', `<p>This deletes: <b>${keys.map(k => esc(St.PARTS[k][0])).join(', ')}</b>. Everything else stays. This can't be undone.</p><div class="row"><button class="btn danger" data-m="yes">Delete</button><button class="btn ghost" data-m="no">Cancel</button></div>`, v => { if (v === 'yes'){ St.clearParts(keys); A.toast('Deleted.'); A.route(); } }); }
  if (name === 'delsession') return A.modal('Delete this session?', '<p>It stops counting toward your accuracy and time stats. Your mistake log stays as it is.</p><div class="row"><button class="btn danger" data-m="yes">Delete</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ st.attempts = st.attempts.filter(a => a.id !== el.dataset.id); St.save(); A.route(); } });
  if (name === 'edittest'){ const t = st.tests.find(x => x.id === el.dataset.id); if (!t) return;
    const nf = (id, label, v, mx) => `<label>${label} <input type="number" id="${id}" min="0" max="${mx}" value="${v ?? ''}"></label>`;
    return A.modal('Edit score', `<div class="form"><div class="row"><label>Date <input type="date" id="etDate" value="${esc(t.date || '')}"></label><label>Type <select id="etKind">${KINDS.map(k => `<option ${k === t.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
      <label>Name <input id="etName" value="${esc(t.name || '')}"></label>
      <div class="row"><label>Reading and Writing <input type="number" id="etRw" min="160" max="800" step="10" value="${t.rw}"></label><label>Math <input type="number" id="etMath" min="160" max="800" step="10" value="${t.math}"></label></div>
      <div class="row">${nf('etRw1', 'Reading and Writing, module 1 misses', t.rw1, 27)}${nf('etRw2', 'Reading and Writing, module 2 misses', t.rw2, 27)}${nf('etM1', 'Math, module 1 misses', t.m1, 22)}${nf('etM2', 'Math, module 2 misses', t.m2, 22)}</div>
      <label>Notes <input id="etNote" value="${esc(t.note || '')}"></label><button class="btn pri" data-m="save">Save changes</button></div>`, (v, x) => {
      if (v !== 'save') return; const rw = +x.etRw, math = +x.etMath;
      if (!(rw >= 160 && rw <= 800 && math >= 160 && math <= 800)){ A.toast('Section scores must be 160–800. Nothing changed.'); return; }
      const n = s => s === '' || s == null ? null : +s;
      Object.assign(t, { date: x.etDate || t.date, kind: x.etKind, name: x.etName, rw, math, rw1: n(x.etRw1), rw2: n(x.etRw2), m1: n(x.etM1), m2: n(x.etM2), note: x.etNote });
      St.save(); A.toast('Score updated.'); A.route(); }); }
  if (name === 'bkrestore'){ const code = ($('#bkIn') || {}).value; if (!code) return A.toast('Paste a backup code first.'); return St.unpack(code).then(confirmRestore).catch(e => A.toast(e.message || 'That code didn\'t work.')); }
  if (name === 'wipe') return A.modal('Delete everything?', '<p>This can\'t be undone. Make a backup first if you might want it back.</p><div class="row"><button class="btn danger" data-m="yes">Delete everything</button><button class="btn ghost" data-m="no">Cancel</button></div>', v => { if (v === 'yes'){ St.reset(); A.toast('Everything deleted.'); location.hash = '#/'; } });
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-wm]'); if (w){ wmPick(+w.dataset.wm); return; }
  const r = e.target.closest('[data-rate]'); if (r){ const d = card.order[card.i % card.order.length]; const cur = St.state.words[d.w] || { r: 0, wr: 0 }; cur.st = r.dataset.rate; if (r.dataset.rate === 'known') cur.r++; else cur.wr++; cur.last = new Date().toISOString(); St.state.words[d.w] = cur; St.save(); card.i++; card.flip = false; A.route(); return; }
});
document.addEventListener('change', e => {
  const mf = e.target.closest('[data-mf]'); if (mf){ mFilter[mf.dataset.mf] = mf.value; keepPlace(); return; }
  const tf = e.target.closest('[data-tf]'); if (tf && (tf.dataset.tf === 'type' || tf.dataset.tf === 'pool')){ readDraft(); const t = draft.tasks[+tf.closest('.trow').dataset.i]; if (tf.dataset.tf === 'type'){ t.pool = t.type === 'grammar' ? St.DATA.content.rules[0].id : t.type === 'learn' ? 'method' : 'all'; t.text = ''; } St.draft.put('tutor', draft); keepPlace(); return; }
  const pp = e.target.closest('#pPreset'); if (pp && pp.value !== ''){ readDraft(); draft.prompts.push(C.PROMPTS[+pp.value][1]); St.draft.put('tutor', draft); keepPlace(); return; }
});
document.addEventListener('input', e => {
  if (e.target.closest('#planLinkCard') && !e.target.closest('#linkOut')) readDraft();
  const m2 = e.target.closest('[data-mf2]'); if (m2){ const id = m2.closest('[data-man]').dataset.man; const m = St.state.manual.find(x => x.id === id); if (m){ if (m2.dataset.mf2 === 'k'){ const k = m2.value; m.k = k === 'SEC' ? 'Boundaries' : k; m.k2 = k === 'SEC' ? 'Form, Structure, and Sense' : undefined; m.skill = St.missName(m); if (window.Adapt) window.Adapt.invalidate(); } else m[m2.dataset.mf2] = m2.value; St.save(); } }
});

window.App2 = { wmOn: () => !!(wm && !wm.done), wmOpen, wmOver, prefillDraft, setAutoWM: n => { autoWM = n; }, act, copyAI, progressCode, aiText, makeProgressCode, backupNag, confirmRestore };
})();
