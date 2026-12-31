/* search.js — one search box for the whole site: pages, every Learn section, strategy cards, grammar rules,
   FAQ answers, official College Board links and the word list (with definitions right in the results).
   Open it with the Search button, the / key, or Ctrl/Cmd+K. Everything runs in the browser. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, C = window.Content;
const esc = S.esc;
const norm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");

/* the site's pages, with the words people might type to find them */
const PAGES = [
  ['#/today', 'Today', 'Your plan for today, your countdown and your next best step.', 'today plan to-do tasks schedule countdown home dashboard skip a task move a task delay postpone reschedule day off can\'t study busy'],
  ['#/log', 'Log a test', 'Type your scores and tap the numbers of the questions you missed. Each miss turns into twin practice questions.', 'log test misses bluebook practice test score details my practice missed questions question numbers record official mistakes import'],
  ['#/share', 'Share with your tutor', 'Send your tutor a link to your progress, misses and plan.', 'tutor share progress link schoolhouse send coach teacher'],
  ['#/calendar', 'My calendar', 'Every day of your plan up to test day. Tap any date to see that day\'s tasks.', 'calendar future days schedule month what to do tomorrow next week plan days progress move task move test reschedule delay postpone trip vacation day off'],
  ['#/start', 'My plan (build or edit)', 'Pick your test date, level, study days and how often to take practice tests.', 'plan study plan schedule test date edit plan practice test frequency every week weeks bluebook tests'],
  ['#/learn', 'Learn: the guide', 'Every part of the Digital SAT explained, with strategies for each question type.', 'learn guide lessons strategy how to study tips'],
  ['#/practice', 'Practice questions', 'Original practice questions on a Bluebook-style screen, timed modules and full practice tests.', 'practice questions drill quiz gym module timed full test mock practice test bluebook style'],
  ['#/practice', 'Full practice tests on this site', 'Three full timed practice tests (A, B and C) with an estimated score, a range and a full report.', 'mock full length practice test adaptive a b c score report diagnostic'],
  ['#/check', 'The 15-minute check', '14 questions that show roughly where you would score and which three skills cost you the most points.', 'diagnostic quick check placement level test where am i starting point baseline'],
  ['#/learn/desmos', 'Desmos and shortcuts', 'What to type in Desmos for each kind of math question, when it bites, and one shortcut for every reading question type.', 'desmos calculator graphing tricks tips hacks shortcuts regression table intersection slider tilde fast faster calculator use solve equation notes question skip notes cheat sheet'],
  ['#/words', 'Words (vocabulary)', 'Word Match, flashcards and word parts for Words in Context questions.', 'words vocabulary vocab flashcards word match definitions dictionary'],
  ['#/mistakes', 'Mistake log', 'Every question you missed, why, and twins to fix it.', 'mistakes mistake log errors misses wrong answers review comebacks error log'],
  ['#/scores', 'Scores', 'Log your practice test and real SAT scores and see your trend.', 'scores score log add score results practice test score real score chart trend my scores'],
  ['#/decide', 'Decide: keep your score or retake?', 'Your realistic odds of a higher score, your colleges, the dates that still fit, and your decision.', 'decide decision retake again keep score stop stop score superscore odds chance colleges percentile common data set second time enough good score done with the sat'],
  ['#/practice?open=unfinished', 'Unfinished sets', 'Everything you started and saved: continue it or start over.', 'unfinished continue resume save saved exit finish later restart start over in progress where is my set'],
  ['#/progress', 'Progress', 'Accuracy by skill, time per question, and what your data says.', 'progress stats statistics accuracy pace speed time insights'],
  ['#/links', 'Official SAT links', 'Bluebook, My Practice, registration, your real scores: every College Board page you need.', 'official college board links bluebook my practice student score reports register registration score release fee waiver accommodations'],
  ['#/tutor', 'Tutor tools', 'For tutors: plan links for students and reading a student\'s progress code.', 'tutor tutoring teacher student plan link progress code assignment'],
  ['#/accommodations', 'Accommodations and test tools', 'Extra time, extra and extended breaks, read aloud, line reader, text size and colors, and how to get them on the real SAT.', 'accommodations accommodation extra time extended time time and a half one-half double time 1.5 2x breaks as needed extended breaks text to speech read aloud tts screen reader line reader large print zoom magnification color contrast overlay dyslexia adhd disability ssd 504 iep tools keyboard shortcuts pause'],
  ['#/learn/faq', 'FAQ: answers to every question', 'Your plan, moving tasks, practice tests, accommodations, your progress and the SAT.', 'faq help questions how do i support answers stuck confused'],
  ['#/me', 'My data: back up, move, delete', 'Back up your progress, move it to another device or browser, edit or delete it.', 'my data backup back up restore import export transfer move device browser phone laptop delete reset clear sync settings extra time accommodations home screen app lost progress'],
  ['#/more', 'Menu: everything on the site', 'Every page on the site in one list.', 'menu more all pages site map navigation'],
  ['#/about', 'About this site', 'Who made it, privacy, and that it isn\'t affiliated with College Board.', 'about privacy who made credit contact']
];

let INDEX = null, words = null;
function addSection(out, pageId, pageTitle, title, text, el){
  const id = el && (el.id || (el.closest && el.closest('[id]') && el.closest('[id]').id));
  const href = id && /^(pb-|gl-|kit|faq)/.test(id) ? `#/learn/${pageId}?open=${encodeURIComponent(id)}` : `#/learn/${pageId}?find=${encodeURIComponent(title.slice(0, 60))}`;
  out.push({ t: title, where: 'Learn › ' + pageTitle, d: text.slice(0, 300), href, kw: '', text: norm(text), tn: norm(title), w: 2 });
}
function build(){
  const out = [];
  for (const [href, t, d, kw] of PAGES) out.push({ t, where: 'Page', d, href, kw: norm(kw), tn: norm(t), text: norm(d), w: 5 });
  // official links
  for (const [group, items] of C.OFFICIAL) for (const [k, t, d] of items) out.push({ t, where: 'Official link › ' + group, d, href: C.LINKS[k], ext: true, kw: norm('official college board ' + group), tn: norm(t), text: norm(d), w: 4 });
  // Learn pages, split into their sections
  const dp = new DOMParser();
  for (const [id, title, desc] of C.PAGES){
    out.push({ t: title, where: 'Learn page', d: desc, href: '#/learn/' + id, kw: norm('learn guide'), tn: norm(title), text: norm(desc), w: 4 });
    const fn = C.pages[id]; if (!fn) continue;
    let html = ''; try { html = fn(); } catch(e){ continue; }
    const doc = dp.parseFromString(`<div>${html}</div>`, 'text/html');
    doc.querySelectorAll('h2, h3, details > summary').forEach(h => {
      const box = h.tagName === 'SUMMARY' ? h.parentElement : null;
      if (box && (/^(pb-|gl-)/.test(box.id || '') || (C.FAQ || []).some(x => x[0] === h.textContent.trim()))) return;            // strategy cards, grammar rules and FAQ answers are indexed on their own
      // a summary can hold a number, a title and a tag: use the first piece that isn't just a number
      const pieces = Array.from(h.childNodes).map(n => n.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean);
      const title2 = (h.tagName === 'SUMMARY' ? (pieces.find(x => !/^\d+$/.test(x)) || '') : h.textContent.trim().replace(/\s+/g, ' '));
      if (!title2 || title2.length > 120) return;
      let text = '';
      if (h.tagName === 'SUMMARY') text = h.parentElement.textContent.replace(title2, '');
      else { let n = h.nextElementSibling; while (n && !/^H[23]$/.test(n.tagName) && text.length < 1500){ text += ' ' + n.textContent; n = n.nextElementSibling; } }
      addSection(out, id, title, title2, text.replace(/\s+/g, ' ').trim(), h.tagName === 'SUMMARY' ? h.parentElement : h);
    });
  }
  for (const l of (window.Lessons ? window.Lessons.all() : [])) out.push({ t: l.t, where: 'Interactive lesson · ' + l.m + ' min', d: l.goal, href: '#/lesson/' + l.id, kw: norm('lesson interactive ' + l.g + ' ' + l.sk.join(' ')), tn: norm(l.t), text: norm(l.goal), w: 4 });
  // FAQ
  for (const [q, a] of (C.FAQ || [])) out.push({ t: q, where: 'FAQ', d: S.plain(a), href: '#/learn/faq?find=' + encodeURIComponent(q.slice(0, 60)), kw: 'faq question', tn: norm(q), text: norm(S.plain(a)), w: 3 });
  // strategy cards and grammar rules
  const ct = St.DATA.content || {};
  for (const c of ct.playbook || []) out.push({ t: S.plain(c.title), where: 'Strategy card · ' + (c.section === 'Math' ? 'Math' : 'Reading and Writing'), d: S.plain(c.tell || (c.steps || [])[0] || ''), href: `#/learn/${c.section === 'Math' ? 'math' : 'rw'}?open=pb-${c.id}`, kw: norm((c.skills || []).join(' ') + ' strategy method'), tn: norm(S.plain(c.title)), text: norm(S.plain((c.steps || []).join(' '))), w: 3 });
  for (const r of ct.rules || []) out.push({ t: S.plain(r.title), where: 'Grammar Lab rule', d: S.plain(r.rule || '').slice(0, 220), href: `#/learn/grammar?open=gl-${r.id}`, kw: norm('grammar punctuation rule ' + (r.area || '')), tn: norm(S.plain(r.title)), text: norm(S.plain(r.rule || '') + ' ' + S.plain(r.trap || '')), w: 3 });
  return out;
}
function run(q){
  if (!INDEX) INDEX = build();
  const nq = norm(q).trim(); if (!nq) return [];
  const toks = nq.split(/\s+/).filter(Boolean);
  const res = [];
  for (const e of INDEX){
    const hay = e.tn + ' ' + e.kw + ' ' + e.text;
    if (!toks.every(t => hay.includes(t))) continue;
    let sc = e.w;
    if (e.tn === nq) sc += 30; else if (e.tn.startsWith(nq)) sc += 18; else if (e.tn.includes(nq)) sc += 12;
    for (const t of toks){ if (new RegExp('\\b' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(e.tn)) sc += 5; if (e.kw.includes(t)) sc += 3; }
    res.push([sc, e]);
  }
  res.sort((a, b) => b[0] - a[0]);
  const seen = new Set(), top = [];
  for (const [, e] of res){ const k = e.href + e.t; if (seen.has(k)) continue; seen.add(k); top.push(e); if (top.length >= 12) break; }
  // a word from the word list: show its meaning right away
  if (words && toks.length === 1){
    const w = words.find(x => norm(x.w) === nq) || (nq.length >= 4 ? words.find(x => norm(x.w).startsWith(nq)) : null);
    if (w) top.unshift({ t: w.w, where: 'Word list' + (w.pos ? ' · ' + w.pos : ''), d: w.d + (/[.!?]$/.test(w.d) ? '' : '.') + (w.syn && w.syn.length ? ' Similar: ' + w.syn.slice(0, 4).join(', ') + '.' : ''), href: '#/words', word: true });
  }
  return top;
}
function snippet(e, q){
  const d = e.d || ''; const t = norm(q).split(/\s+/)[0]; const i = norm(d).indexOf(t);
  const s = i > 80 ? '…' + d.slice(i - 60, i + 140) : d.slice(0, 200);
  return esc(s + (d.length > s.length && !s.endsWith('…') ? '…' : '')).replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>');
}

let sel = 0, results = [], back = null;                                                                        // back: what had the focus before the search opened
function open(prefill){
  if (document.activeElement && document.activeElement.id !== 'sq') back = document.activeElement;
  let box = document.getElementById('searchBox');
  if (!box){
    box = document.createElement('div'); box.id = 'searchBox'; box.className = 'sbox'; box.hidden = true;
    box.innerHTML = `<div class="sbox-in" role="dialog" aria-modal="true" aria-label="Search the site"><div class="sbox-top"><span class="si" aria-hidden="true"></span><input id="sq" type="search" autocomplete="off" placeholder="Search: scores, comma splice, backup, sanguine…" aria-label="Search the site"><button class="lnk" data-s="close">Close</button></div><div id="sres" class="sres" role="listbox"></div><p class="sfoot muted small">Tip: press <kbd>/</kbd> anywhere to search. <kbd>↑</kbd><kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close.</p></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-s=close]')) close(); const r = e.target.closest('[data-i]'); if (r){ e.preventDefault(); go(+r.dataset.i); } });
    const inp = box.querySelector('#sq');
    inp.addEventListener('input', () => { sel = 0; render(inp.value); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown'){ e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); render(inp.value, true); }
      else if (e.key === 'ArrowUp'){ e.preventDefault(); sel = Math.max(0, sel - 1); render(inp.value, true); }
      else if (e.key === 'Enter'){ e.preventDefault(); if (results.length) go(sel); }
      else if (e.key === 'Escape'){ e.preventDefault(); close(); }
    });
  }
  box.hidden = false; document.body.classList.add('noscroll');
  const inp = box.querySelector('#sq'); inp.value = prefill || ''; sel = 0; render(inp.value); inp.focus(); setTimeout(() => inp.focus(), 20);
  if (!words) St.loadWords().then(w => { words = (w && w.words) || []; if (!box.hidden) render(inp.value); }).catch(() => { words = []; });
}
function close(){
  const box = document.getElementById('searchBox'), inp = document.getElementById('sq'); if (box) box.hidden = true; document.body.classList.remove('noscroll');
  if (inp) inp.blur();
  if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true });
  back = null;
}
function render(q, keepScroll){
  const out = document.getElementById('sres'); if (!out) return;
  if (!q.trim()){
    results = PAGES.filter(p => ['#/scores', '#/mistakes', '#/start', '#/links', '#/me', '#/words'].includes(p[0])).map(([href, t, d]) => ({ href, t, d, where: 'Popular' }));
  } else results = run(q);
  out.innerHTML = results.length ? results.map((e, i) => `<a href="${esc(e.href)}" data-i="${i}" class="sr${i === sel ? ' on' : ''}${e.word ? ' word' : ''}" role="option" aria-selected="${i === sel}"${e.ext ? ' target="_blank" rel="noopener"' : ''}><span class="sw">${esc(e.where)}${e.ext ? ' ↗' : ''}</span><b>${esc(e.t)}</b><span class="sd">${q.trim() ? snippet(e, q) : esc(e.d)}</span></a>`).join('')
    : `<p class="muted sempty">Nothing found for “${esc(q)}”. Try a shorter word, or open the <a href="#/more" data-s="close">menu of every page</a>.</p>`;
  const on = out.querySelector('.sr.on'); if (on && keepScroll) on.scrollIntoView({ block: 'nearest' });
}
function go(i){
  const e = results[i]; if (!e) return;
  if (e.ext){ window.open(e.href, '_blank', 'noopener'); return; }
  close();
  if (location.hash === e.href) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = e.href;
}
/* after a page opens from a search result: scroll to the matching heading and flash it */
function findOnPage(text){
  if (!text) return;
  const want = norm(text);
  const main = document.getElementById('main');
  const cands = main.querySelectorAll('h2, h3, h4, summary, dt, b, strong');
  for (const el of cands){
    if (!norm(el.textContent).includes(want)) continue;
    const d = el.closest('details'); if (d) d.open = true;
    setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2200); }, 80);
    return;
  }
}
document.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
  if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')){
    if (document.getElementById('session') && !document.getElementById('session').hidden) return; // not during a practice session
    e.preventDefault(); open();
  }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-search]'); if (b){ e.preventDefault(); open(b.dataset.search || ''); } });
window.Search = { open, close, run, findOnPage };
})();
