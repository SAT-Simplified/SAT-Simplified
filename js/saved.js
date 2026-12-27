/* saved.js — everything a student started and hasn't finished, in one place: practice sets, timed modules, full tests, the 15-minute check,
   Word Match rounds and lessons. Each has Continue and Start over. Shown on its task (Today and the calendar), in an "Unfinished" list on
   Today and Practice, and as one line at the top of the other pages.
   Storage is St.live (one localStorage key each). A practice set has no type; the others say type: 'words' | 'lesson'. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, Ss = window.Session, A = window.App, P = window.Plan;
const esc = S.esc, mmss = Ss.mmss, plural = A.plural;
const clockAt = iso => { const d = new Date(iso), n = St.daysBetween(d, new Date()), t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); return n <= 0 ? `today at ${t}` : n === 1 ? `yesterday at ${t}` : St.fmtDate(St.ymd(d), { weekday: 'short', month: 'short', day: 'numeric' }); };
const MODN = { rw1: 1, rw2: 2, m1: 3, m2: 4 };

/* one shape for all of them: {id, kind, title, done, total, word, left, at, task, spec, mock, les} */
let memo = null;
function list(){
  if (memo && performance.now() - memo.t < 40) return memo.l;
  const out = [], tests = new Set();
  for (const o of Ss.saves()){
    const done = Ss.answeredOf(o), total = o.total || o.items.length, mock = o.resume && o.resume.type === 'mock' ? o.resume.id : null;
    if (mock) tests.add(mock);
    out.push({ id: o.id, kind: mock ? 'mock' : o.resume && o.resume.type === 'check' ? 'check' : 'set', title: mock ? `Full practice test ${mock}, module ${MODN[o.resume.stage]} of 4` : o.title, done, total, word: 'answered', left: o.limit ? Math.max(0, o.limit - (o.used || 0)) : null, at: o.at, task: o.task || null, spec: o.spec || null, mock, module: o.kind === 'module', stage: mock ? o.resume.stage : null });
  }
  // a full test that was stopped between two modules has no open set, but it isn't finished either
  for (const [id, m] of Object.entries(St.state.mocks)) if (m && m.stage && m.stage !== 'done' && !tests.has(id) && St.DATA.bank.mocks[id] && Object.keys(m.res || {}).length){ const d = Object.keys(m.res).length, last = Object.keys(m.res).pop(), a = St.state.attempts.find(x => x.id === m.res[last].attempt);
    out.push({ id: 'mock:' + id, kind: 'mock', title: `Full practice test ${id}`, done: d, total: 4, word: 'modules done', left: null, at: a ? a.at : m.startedAt, task: m.task || null, mock: id }); }
  for (const o of St.live.all()){
    if (o.type === 'words' && o.wm && Array.isArray(o.wm.items) && o.wm.items.length){ const d = o.wm.items.filter(x => x.pick != null).length; if (d) out.push({ id: o.id, kind: 'words', title: 'Word Match · ' + (o.name || ''), done: d, total: o.wm.items.length, word: 'done', left: null, at: o.at, task: o.task || null }); }
    else if (o.type === 'lesson'){ const l = (St.DATA.lessons || []).find(x => x.id === o.les); if (l && o.i > 0 && o.i < l.steps.length) out.push({ id: o.id, kind: 'lesson', title: 'Lesson · ' + l.t, done: o.i, total: l.steps.length, word: 'steps done', left: null, at: o.at, task: o.task || null, les: l.id }); }
  }
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  memo = { t: performance.now(), l: out }; return out;
}
const get = id => list().find(x => x.id === id);
/* the unfinished work that belongs to a task on the plan */
function forTask(t){
  const L = t.launch || '';
  if (/^mock:/.test(L)) return P.keyType(t.key) === 'score' ? null : list().find(x => x.mock === L.slice(5)) || null;
  if (/^lesson:/.test(L)) return list().find(x => x.les === L.slice(7)) || null;
  return list().find(x => x.task && (x.task.key === t.key || (t.orig && (x.task.key === t.orig || x.task.orig === t.orig)))) || null;
}
const progress = x => `<span class="svbar" role="img" aria-label="${x.done} of ${x.total} ${x.word}"><i style="width:${Math.max(3, Math.round(100 * x.done / x.total))}%"></i></span><span class="svtxt"><b>${x.done} of ${x.total}</b> ${x.word}${x.left != null ? ` · ${mmss(x.left)} left` : ''}</span>`;
const overBtn = x => x.kind === 'mock' && String(x.id).startsWith('mock:') ? '' : `<button class="btn sm ghost" data-act="svover" data-id="${esc(x.id)}">Start over</button>`;
/* the strip inside a task that was started and saved */
const strip = (x, t) => `<div class="svline">${progress(x)}<span class="svbtns">${overBtn(x)}<button class="btn sm pri" data-act="svgo" data-id="${esc(x.id)}" data-task="${esc(t.key)}" data-tt="${esc(t.text.slice(0, 140))}" data-tm="${t.mins || 0}" data-tl="${esc(t.launch || '')}"${t.orig ? ` data-torig="${esc(t.orig)}"` : ''}>Continue</button></span></div>`;

/* the Unfinished list. skip = task keys already on the page with their own Continue button */
function section(shown){
  const L = list().filter(x => !shown || !shown.has(x.id)); if (!L.length) return '';
  const from = x => x.task && /^\d{4}-\d\d-\d\d:/.test(x.task.key || '') ? ` · from your list for ${St.fmtDate(x.task.key.slice(0, 10), { weekday: 'short', month: 'short', day: 'numeric' })}` : '';
  return `<section class="unf" id="unfinished"><h2>Unfinished <span class="pill">${L.length}</span></h2><p class="muted small">Saved on this device until you finish or delete it.</p>
  <ul>${L.map(x => `<li><div class="unf-h"><b>${esc(x.title)}</b><small>Saved ${esc(clockAt(x.at))}${esc(from(x))}</small></div><div class="svline">${progress(x)}<span class="svbtns">${overBtn(x)}<button class="btn sm pri" data-act="svgo" data-id="${esc(x.id)}">Continue</button></span></div>
    <div class="unf-f">${x.kind === 'set' && x.done ? `<button class="lnk" data-act="svend" data-id="${esc(x.id)}">End it and see results</button>` : ''}<button class="lnk" data-act="svdel" data-id="${esc(x.id)}" aria-label="Delete: ${esc(x.title)}">Delete</button></div></li>`).join('')}</ul></section>`;
}
/* one line at the top of the other pages */
const hidden = new Set();
function bar(name, id){
  if (['today', 'practice', 'calendar', 'results', 'lesson'].includes(name) || (name === 'words' && window.App2.wmOn())) return '';      // and not on top of a lesson or a round that's going on
  const L = list().filter(x => !hidden.has(x.id) && !(name === 'check' && x.kind === 'check') && !(name === 'mock' && x.mock === id) && !(name === 'words' && x.kind === 'words') && !(name === 'lesson' && x.les === id)); if (!L.length) return '';
  const x = L[0];
  return `<div class="livebar"><div><b>Unfinished: ${esc(x.title)}</b><span>${x.done} of ${x.total} ${x.word}${x.left != null ? ` · ${mmss(x.left)} left` : ''}</span></div><button class="btn sm pri" data-act="svgo" data-id="${esc(x.id)}">Continue</button><a class="lnk" href="#/practice?open=unfinished">${L.length > 1 ? `See all ${L.length}` : 'More options'}</a><button class="x" data-act="svhide" aria-label="Hide this for now" title="Hide this for now">✕</button></div>`;
}

/* ---- actions ---- */
const now = t => t ? Object.assign({}, t, { at: Date.now() }) : null;
const ask = (title, body, buttons, fn) => A.modal(title, `${body}<div class="choice-cards">${buttons.map(([v, t, d]) => `<button class="cc" data-m="${v}"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div>`, fn);
function go(id, task){
  const x = get(id); if (!x){ A.toast('That one isn\'t saved any more.'); return A.refresh(); }
  if (x.kind === 'words') return window.App2.wmOpen(id, task || x.task);
  if (x.kind === 'lesson'){ A.setTask(now(task || x.task)); location.hash = '#/lesson/' + x.les; return; }
  if (String(id).startsWith('mock:')){ A.setTask(now(task || x.task)); location.hash = '#/mock/' + x.mock; return; }
  if (!Ss.resume(id, task)){ A.toast('That set couldn\'t be opened.'); A.refresh(); }
}
function over(id){
  const x = get(id); if (!x) return A.refresh();
  const gone = `<p>You've done <b>${x.done} of ${x.total}</b>. Starting over clears ${x.done === 1 ? 'that answer' : 'those answers'}: ${x.done === 1 ? 'it won\'t' : 'they won\'t'} count anywhere.</p>`, no = ['close', 'Cancel', 'Keep it as it is.'];
  if (x.kind === 'lesson') return ask('Start this lesson over?', '<p>You go back to the first step.</p>', [['yes', 'Start over'], no], v => { if (v === 'yes'){ window.Lessons.drop(x.les); A.setTask(now(x.task)); if (location.hash === '#/lesson/' + x.les) A.route(); else location.hash = '#/lesson/' + x.les; } });
  if (x.kind === 'words') return ask('Start this round over?', `<p>You've done <b>${x.done} of ${x.total}</b> words. What you got right or wrong so far still counts toward your word progress.</p>`, [['same', 'Same words'], ['new', 'New words'], no], v => { if (v === 'same' || v === 'new') window.App2.wmOver(id, v); });
  if (x.kind === 'check') return ask('Start the check over?', gone, [['yes', 'Start over', 'You get new questions.'], no], v => { if (v === 'yes') window.Tests.startCheck(); });
  if (x.kind === 'mock') return ask('Start this module over?', gone + '<p>The questions stay the same, because this is a fixed test, and the clock goes back to full time. Modules you\'ve finished stay finished.</p>', [['yes', 'Start this module over'], no], v => { if (v === 'yes') window.Tests.restartModule(x.mock); });
  const same = ['same', 'Same questions', x.left != null ? 'From question 1, with a full clock.' : 'From question 1.'], fresh = ['new', 'New questions', 'A new set like this one: same topics, same length.'];
  ask('Start this set over?', gone, (x.spec ? [fresh, same] : [same]).concat([no]), v => {
    if (v === 'same') Ss.startAgain(id);
    else if (v === 'new'){ A.setTask(now(x.task)); A.launch(x.spec); if (Ss.active) St.live.drop(id); else A.refresh(); memo = null; }
  });
}
function act(name, el){
  const id = el.dataset.id; if (/^sv/.test(name)) memo = null;
  if (name === 'svgo'){ go(id, el.dataset.task ? { key: el.dataset.task, t: el.dataset.tt || '', m: +el.dataset.tm || 0, orig: el.dataset.torig || undefined, l: el.dataset.tl || undefined, back: /^#\/calendar/.test(location.hash) ? location.hash : '#/today', at: Date.now() } : null); return true; }
  if (name === 'svover'){ over(id); return true; }
  if (name === 'svhide'){ list().forEach(x => hidden.add(x.id)); A.refresh(); return true; }
  if (name === 'svend'){ const x = get(id); if (!x){ A.refresh(); return true; } ask('End this set here?', `<p>Only the ${x.done === 1 ? 'question' : `<b>${x.done}</b> questions`} you answered count${x.done === 1 ? 's' : ''}. The other ${x.total - x.done} are dropped.</p>`, [['yes', 'End it and see results'], ['close', 'Cancel']], v => { if (v === 'yes' && !Ss.finishSaved(id)) A.refresh(); }); return true; }
  if (name === 'svdel'){ const x = get(id); if (!x){ A.refresh(); return true; } const test = x.kind === 'mock';
    ask('Delete this?', test ? `<p>This deletes your progress in <b>full practice test ${x.mock}</b>, including modules you finished in it. You can take the test again from the start.</p>` : `<p>The ${x.done} you did in <b>${esc(x.title)}</b> ${x.done === 1 ? 'is' : 'are'} deleted. Everything else stays.</p>`, [['yes', 'Delete'], ['close', 'Keep it']], v => { if (v !== 'yes') return; if (test) window.Tests.dropTest(x.mock); else St.live.drop(id); memo = null; A.refresh(); A.toast('Deleted.'); }); return true; }
  return false;
}
window.addEventListener('live-sync', () => { memo = null; clearTimeout(act.t); act.t = setTimeout(() => { const h = document.getElementById('modal'); if (!Ss.active && (!h || h.hidden) && /^#\/(today|practice|calendar)/.test(location.hash) && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) A.refresh(); }, 300); });
window.Saved = { list, get, forTask, strip, section, bar, act, forget: () => { memo = null; } };
})();
