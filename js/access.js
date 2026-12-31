/* access.js — accommodations and the testing tools every student gets.
   On the practice screen: the More menu, Help, keyboard shortcuts, line reader, read aloud, text size and colors, highlight colors and notes,
   unscheduled breaks. Plus the Accommodations page (#/accommodations), where extended time and breaks are set.
   Minutes, break lengths and tool names follow College Board's own pages (see SOURCES at the bottom of the page this file draws).
   Everything is saved in state.settings: xt, xtMath, brk, ban, tts, ttsRate, ttsVol, ttsVoice, zoom, theme, lr, lrH. */
(function(){
'use strict';
const S = window.SAT, St = window.Store, Ss = window.Session, A = window.App, C = window.Content;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = S.esc, R = A.ROUTES, H = A.afterHooks;
const set = () => St.state.settings;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');

const ZOOMS = [[1, '100%'], [1.15, '115%'], [1.3, '130%'], [1.5, '150%'], [1.75, '175%'], [2, '200%']];
const THEMES = [['', 'Standard', 'Black on white'], ['cream', 'Cream', 'Black on cream'], ['blue', 'Soft blue', 'Black on light blue'], ['dark', 'Dark', 'White on black'], ['yellow', 'High contrast', 'Yellow on black']];
const TIMES = { 1: 'Standard time', 1.5: 'Time and one-half (+50%)', 2: 'Double time (+100%)' };
const BREAKS = { '': 'Standard breaks', extra: 'Extra breaks', extended: 'Extended breaks', both: 'Extra and extended breaks' };
const timeName = () => { const x = +set().xt || 1; return TIMES[x] || `More than double time (+${Math.round((x - 1) * 100)}%)`; };

/* one line that says what's on, with the way to change it */
function summary(){
  const s = set(), x = +s.xt || 1, out = [timeName() + (x > 1 ? (s.xtMath ? ', Math only' : ', whole test') : '')];
  if (s.brk) out.push(BREAKS[s.brk].toLowerCase()); if (s.ban) out.push('breaks as needed');
  if (s.tts) out.push(s.tts === 'math' ? 'read aloud in Math' : 'read aloud'); if ((s.zoom || 1) > 1) out.push(`text at ${Math.round(s.zoom * 100)}%`); if (s.theme) out.push((THEMES.find(t => t[0] === s.theme) || ['', 'other'])[1].toLowerCase() + ' colors'); if (s.lr) out.push('line reader');
  return out.join(' · ');
}
const line = () => `<p class="accline"><span><b>Your settings:</b> ${esc(summary())}</span> <a href="#/accommodations">Extra time, breaks and tools</a></p>`;

/* ================= look of the practice screen: text size and colors ================= */
function applyLook(){
  const el = $('.ss'); if (!el) return; const s = set();
  el.style.setProperty('--z', s.zoom || 1); el.classList.toggle('zoomed', (s.zoom || 1) > 1);
  if (s.theme) el.dataset.theme = s.theme; else delete el.dataset.theme;
}
const lookHTML = () => { const s = set(); return `<h3 class="lk-h" id="lkZ">Text size</h3><div class="lk-row" role="group" aria-labelledby="lkZ">${ZOOMS.map(([z, l]) => `<button type="button" class="tchip${(s.zoom || 1) === z ? ' on' : ''}" data-zoom="${z}" aria-pressed="${(s.zoom || 1) === z}">${l}</button>`).join('')}</div>
  <h3 class="lk-h" id="lkC">Colors</h3><div class="lk-row" role="group" aria-labelledby="lkC">${THEMES.map(([k, l, d]) => `<button type="button" class="clr clr-${k || 'std'}${(s.theme || '') === k ? ' on' : ''}" data-theme-pick="${k}" aria-pressed="${(s.theme || '') === k}" title="${d}">${l}</button>`).join('')}</div>`; };
function lookClick(e, box){
  const z = e.target.closest('[data-zoom]'), t = e.target.closest('[data-theme-pick]'); if (!z && !t) return false;
  if (z) set().zoom = +z.dataset.zoom; if (t) set().theme = t.dataset.themePick;
  St.save(); applyLook(); placeLR(); const f = z ? `[data-zoom="${z.dataset.zoom}"]` : `[data-theme-pick="${t.dataset.themePick}"]`; box.innerHTML = lookHTML(); const b = $(f, box); if (b) b.focus({ preventScroll: true }); return true;
}
function display(){
  A.modal('Text size and colors', `<div id="lkBox">${lookHTML()}</div><p class="muted small">Changes show right away and stay on for next time. You can also use your browser's own zoom (${isMac ? '⌘' : 'Ctrl'} and +), or pinch to zoom on a phone or tablet.</p><div class="row"><button class="btn pri" data-m="close">Done</button></div>`);
  const b = $('#lkBox'); if (b) b.addEventListener('click', e => lookClick(e, b));
}

/* ================= line reader: a clear strip, with everything around it dimmed ================= */
let lr = null;                                                       // {y, h}: the strip's top and height inside the question area
function placeLR(){
  const el = $('#ssLR'), body = $('#ssBody'); if (!el || !lr || !body) return;
  const H0 = body.offsetHeight; lr.h = clamp(lr.h, 26, Math.max(40, H0 - 60)); lr.y = clamp(lr.y, 0, Math.max(0, H0 - lr.h));
  el.style.top = body.offsetTop + 'px'; el.style.height = H0 + 'px';
  $('.lr-t', el).style.height = lr.y + 'px'; $('.lr-b', el).style.top = lr.y + lr.h + 'px';
  const bar = $('.lr-bar', el), under = lr.y + lr.h + 46 <= H0; bar.style.top = (under ? lr.y + lr.h + 4 : Math.max(0, lr.y - 42)) + 'px';
  bar.setAttribute('aria-valuenow', Math.round(100 * lr.y / Math.max(1, H0 - lr.h)));
}
/* put the strip on the first line of the text */
function startLR(){ if (!lr) return; const b = $('#ssBody'), t = $('#ssPass .psg') || $('#ssQ .prompt'); lr.y = t && b ? t.getBoundingClientRect().top - b.getBoundingClientRect().top - 2 : 24; placeLR(); }
function lineReader(on){
  const was = !!$('#ssLR'); if (on === undefined) on = !was; if (on === was) return;
  if (!on){ $('#ssLR').remove(); lr = null; menuState(); return; }
  const el = document.createElement('div'); el.id = 'ssLR'; el.className = 'lr';
  el.innerHTML = `<div class="lr-m lr-t"></div><div class="lr-m lr-b"></div><div class="lr-bar"><span class="lr-grip" tabindex="0" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Line reader. Up and down arrows move it, left and right change its height."><span aria-hidden="true">⠿</span> Line reader <small>drag me</small></span><button data-lr="-" aria-label="Show fewer lines">−</button><button data-lr="+" aria-label="Show more lines">+</button><button data-lr="x" aria-label="Close the line reader">✕</button></div>`;
  $('.ss').appendChild(el);
  const z = set().zoom || 1; lr = { y: 0, h: set().lrH || Math.round(62 * z) }; startLR();
  el.addEventListener('click', e => { const b = e.target.closest('[data-lr]'); if (!b) return; e.stopPropagation(); if (b.dataset.lr === 'x') return lineReader(false); size(b.dataset.lr === '+' ? 30 : -30); });
  const size = d => { lr.h += d; placeLR(); set().lrH = lr.h; St.save(); };
  const g = $('.lr-grip', el);
  g.addEventListener('keydown', e => { const m = { ArrowDown: 14, ArrowUp: -14, PageDown: lr.h, PageUp: -lr.h }[e.key]; if (m){ e.preventDefault(); e.stopPropagation(); lr.y += m; placeLR(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); e.stopPropagation(); size(e.key === 'ArrowRight' ? 14 : -14); } });
  g.addEventListener('pointerdown', e => { const y0 = e.clientY - lr.y; g.setPointerCapture(e.pointerId); e.preventDefault(); g.focus({ preventScroll: true });
    const mv = m => { lr.y = m.clientY - y0; placeLR(); }, up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); });
  menuState();
}
window.addEventListener('resize', () => { placeLR(); placeTTS(); });

/* ================= read aloud (text-to-speech), using the voices built into the device ================= */
const synth = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
const T = { open: false, click: false, state: 'idle', list: [], end: 0, i: 0, off: 0, tok: 0, u: null, at: null, small: false };
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const voices = () => (synth ? synth.getVoices() : []).filter(v => /^en/i.test(v.lang)).sort((a, b) => (b.default ? 1 : 0) - (a.default ? 1 : 0) || (/US/i.test(b.lang) ? 1 : 0) - (/US/i.test(a.lang) ? 1 : 0) || (b.localService ? 1 : 0) - (a.localService ? 1 : 0)).slice(0, 14);
const BLOCK = /^(P|DIV|LI|UL|OL|TR|TABLE|SECTION|H[1-6]|BR|BLOCKQUOTE|DL|DT|DD|DETAILS|SUMMARY|BUTTON)$/;
const say = t => t.replace(/_{2,}/g, ' blank ').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/\u2212/g, 'minus ').replace(/[•▴▾✓✗★☆]/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.;:!?])/g, '$1').trim();
/* the question as a list of sentences, each knowing where it sits on the page (so it can be highlighted, or found from a tap) */
function sentences(root, prefix){
  const blocks = []; let s = '', pos = [];
  const flush = () => { if (s.trim()) blocks.push([s, pos]); s = ''; pos = []; };
  const put = (t, node, k) => { for (let i = 0; i < t.length; i++){ s += t[i]; pos.push(node ? [node, k < 0 ? -1 : k + i] : null); } };
  if (prefix) put(prefix, null, 0);
  (function walk(n){
    if (n.nodeType === 3) return put(n.data.replace(/\s/g, ' '), n, 0);
    if (n.nodeType !== 1 || n.hidden || n.getAttribute('aria-hidden') === 'true' || n.classList.contains('ch-l')) return;
    if (n.classList.contains('math') || (n.tagName.toLowerCase() === 'svg' && n.getAttribute('aria-label'))) return put(' ' + (n.getAttribute('aria-label') || n.textContent) + (n.tagName === 'SPAN' ? '' : ' '), n, -1);
    if (n.tagName === 'DETAILS' && !n.open){ const q = n.querySelector('summary'); flush(); if (q) q.childNodes.forEach(walk); return flush(); }
    const b = BLOCK.test(n.tagName); if (b) flush();
    if (n.tagName === 'U') put(' underlined: ', null, 0);
    n.childNodes.forEach(walk);
    if (n.tagName === 'U') put(', end underline, ', null, 0);
    if (n.tagName === 'TD' || n.tagName === 'TH') put(', ', null, 0);
    if (b) flush();
  })(root); flush();
  const out = [];
  for (const [txt, ps] of blocks){
    let segs = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(txt)].map(x => [x.index, x.segment]) : [...txt.matchAll(/[^.!?]+(?:[.!?]+["'”’)]*|$)\s*/g)].map(m => [m.index, m[0]]);
    const join = []; for (const x of segs){ const l = join[join.length - 1]; if (l && /(\b(Dr|Mr|Mrs|Ms|Prof|St|vs|etc|No|Jr|Sr|cf|ca)|\b[A-Z]|e\.g|i\.e)\.\s*$/.test(l[1])) l[1] += x[1]; else join.push([x[0], x[1]]); }
    for (const [k, seg] of join){ const t = say(seg); if (!/[A-Za-z0-9]/.test(t)) continue; const p = ps.slice(k, k + seg.length).filter(Boolean); if (p.length) out.push({ t, a: p[0], z: p[p.length - 1], ps: p }); }
  }
  return out;
}
function build(){
  const list = [], add = (el, pre) => { if (el) list.push(...sentences(el, pre)); };
  const rv = $('.ss-review'); if (rv){ add($('h2', rv)); $$(':scope > p', rv).forEach(p => add(p)); T.end = list.length; return list; }
  add($('#ssPass .psg')); add($('#ssQ .prompt')); $$('#ssQ .ch').forEach(b => add($('.ch-t', b), `Choice ${b.dataset.ch}: `));
  T.end = list.length; add($('#ssQ .fb')); return list;
}
const rangeOf = c => { const r = document.createRange(); try { c.a[1] < 0 ? r.setStartBefore(c.a[0]) : r.setStart(c.a[0], c.a[1]); c.z[1] < 0 ? r.setEndAfter(c.z[0]) : r.setEnd(c.z[0], Math.min(c.z[0].length, c.z[1] + 1)); return r; } catch(e){ return null; } };
function glow(c, scroll){
  const hs = window.CSS && CSS.highlights; if (hs) hs.delete('tts'); if (!c) return;
  const r = rangeOf(c); if (!r) return; if (hs && window.Highlight) hs.set('tts', new Highlight(r));
  if (scroll){ const el = c.a[0].nodeType === 1 ? c.a[0] : c.a[0].parentElement; if (el && el.scrollIntoView && el.isConnected){ const b = r.getBoundingClientRect(), v = $('#ssBody').getBoundingClientRect(); if (b.top < v.top + 6 || b.bottom > v.bottom - 90) el.scrollIntoView({ block: 'center' }); } }
}
function speak(){
  const c = T.list[T.i]; if (!c || (T.i >= T.end && !T.free)) return stopTTS();
  const tok = ++T.tok, base = T.off, u = new SpeechSynthesisUtterance(c.t.slice(base)), s = set();
  u.lang = 'en-US'; u.rate = s.ttsRate || 1; u.volume = s.ttsVol == null ? 1 : s.ttsVol; const v = voices().find(x => x.name === s.ttsVoice); if (v){ u.voice = v; u.lang = v.lang; }
  T.beat = Date.now(); u.onstart = () => { if (tok === T.tok) T.beat = Date.now(); };
  u.onboundary = e => { if (tok === T.tok){ T.off = base + (e.charIndex || 0); T.beat = Date.now(); T.words = true; } };
  u.onend = () => { if (tok !== T.tok || T.state !== 'play') return; T.i++; T.off = 0; T.tries = 0; speak(); };
  u.onerror = e => { if (tok !== T.tok || /interrupted|canceled/.test(e.error || '')) return; stopTTS(); A.toast('This device couldn\'t read that aloud. Try another voice in the read aloud settings (⚙).'); };
  T.u = u; T.state = 'play'; glow(c, true); synth.speak(u); drawTTS();
}
/* a device's voice sometimes hangs in the middle of a sentence without saying so. If nothing has been heard for too long, start again from the same word
   (up to three times), then move on to the next sentence. Voices that don't report each word get as long as the sentence should take. */
setInterval(() => {
  if (T.state !== 'play' || !T.u || document.hidden) return; const c = T.list[T.i]; if (!c) return;
  const max = T.words ? 4000 : 5000 + (c.t.length - T.off) * 130 / (set().ttsRate || 1); if (Date.now() - T.beat < max) return;
  T.tries = (T.tries || 0) + 1; T.beat = Date.now(); if (T.tries > 3){ T.tries = 0; from(T.i + 1, 0); } else from(T.i, T.off);
}, 1000);
function from(i, off){ const busy = synth.speaking || synth.pending; T.tok++; T.i = i; T.off = off || 0; T.state = 'play'; if (busy){ synth.cancel(); setTimeout(() => { if (T.state === 'play') speak(); }, 60); } else speak(); }
function playPause(){
  if (!synth) return A.toast('This browser can\'t read aloud. Try Chrome, Safari or Edge.');
  if (T.state === 'play'){ T.tok++; T.state = 'pause'; synth.cancel(); return drawTTS(); }
  if (T.state === 'pause') return from(T.i, T.off);
  T.list = build(); T.free = false; from(0, 0);
}
function stopTTS(){ T.tok++; T.tries = 0; if (synth && (synth.speaking || synth.pending)) synth.cancel(); T.state = 'idle'; T.i = 0; T.off = 0; T.free = false; glow(null); drawTTS(); }
function clickRead(e){
  if (!T.open || !T.click || !synth || e.target.closest('.ch-l,.ch-x,.ss-qhead,.ss-div,input,a,summary,.fb button,.after')) return;
  if (!e.target.closest('.psg,.prompt,.ch,.fb,.ss-review')) return;
  e.preventDefault(); e.stopPropagation();
  const list = build(), at = e.target.closest('.math,svg'); let hit = -1;
  if (at) hit = list.findIndex(c => c.ps.some(p => p[0] === at));
  else { const p = document.caretPositionFromPoint ? document.caretPositionFromPoint(e.clientX, e.clientY) : null, r = !p && document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null, n = p ? p.offsetNode : r ? r.startContainer : null, k = p ? p.offset : r ? r.startOffset : 0;
    if (n) hit = list.findIndex(c => c.ps.some(x => x[0] === n && (x[1] === k || x[1] === k - 1))); }
  if (hit < 0){ const box = e.target.closest('.ch-t,.ch,p,li,td,.prompt,.psg,.fb'); if (box) hit = list.findIndex(c => box.contains(c.a[0])); }
  if (hit < 0) return; T.list = list; T.free = hit >= T.end; from(hit, 0);
}
function placeTTS(){ const el = $('#ssTTS'); if (!el || !T.at) return; const p = el.parentNode, w = el.offsetWidth, h = el.offsetHeight; if (innerWidth <= 820){ el.style.left = el.style.top = el.style.bottom = ''; return; } T.at.x = clamp(T.at.x, 4, Math.max(4, p.offsetWidth - w - 4)); T.at.y = clamp(T.at.y, 4, Math.max(4, p.offsetHeight - h - 4)); el.style.left = T.at.x + 'px'; el.style.top = T.at.y + 'px'; el.style.bottom = 'auto'; el.style.transform = 'none'; }
function drawTTS(){
  const el = $('#ssTTS'); if (!el) return; const b = $('[data-tts=play]', el), p = T.state;
  b.innerHTML = p === 'play' ? '<span aria-hidden="true">❚❚</span> Pause' : p === 'pause' ? '<span aria-hidden="true">▶</span> Resume' : '<span aria-hidden="true">▶</span> Play all'; b.classList.toggle('on', p === 'play');
  const st = $('[data-tts=stop]', el), cm = $('[data-tts=click]', el); st.disabled = p === 'idle'; cm.classList.toggle('on', T.click); cm.setAttribute('aria-pressed', String(T.click));
  el.classList.toggle('small', T.small); const mn = $('[data-tts=min]', el); mn.textContent = T.small ? '+' : '–'; mn.setAttribute('aria-label', T.small ? 'Show the read aloud controls' : 'Collapse the read aloud controls'); mn.setAttribute('aria-expanded', String(!T.small));
  const root = $('.ss'); if (root) root.classList.toggle('tts-click', T.click);
}
function toggleTTS(on){
  if (on === undefined) on = !T.open; const el0 = $('#ssTTS');
  if (!on){ stopTTS(); T.open = false; T.click = false; if (el0) el0.remove(); const r = $('.ss'); if (r) r.classList.remove('tts-on', 'tts-click'); return menuState(); }
  if (el0) return; const s = set(); T.open = true; T.small = false;
  const el = document.createElement('div'); el.id = 'ssTTS'; el.className = 'tts'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Read aloud');
  el.innerHTML = `<div class="tts-r"><button class="tts-grip" data-tts="grip" aria-label="Move the read aloud controls: drag, or use the arrow keys"><span aria-hidden="true">⠿</span></button><button data-tts="play"></button><span class="tts-x"><button data-tts="stop"><span aria-hidden="true">■</span> Stop</button><button data-tts="click" aria-pressed="false" title="Tap any sentence to hear it, then it keeps reading from there">Click mode</button><label>Speed <select data-tts="rate">${RATES.map(r => `<option value="${r}" ${(s.ttsRate || 1) === r ? 'selected' : ''}>${r}×</option>`).join('')}</select></label><button data-tts="set" aria-expanded="false" aria-label="Voice and volume">⚙</button></span><button data-tts="min">–</button><button data-tts="close" aria-label="Close read aloud">✕</button></div>
    <div class="tts-s" hidden><label>Volume <input type="range" data-tts="vol" min="0" max="1" step="0.1" value="${s.ttsVol == null ? 1 : s.ttsVol}"></label><label>Voice <select data-tts="voice"></select></label></div>`;
  $('.ss').appendChild(el); $('.ss').classList.add('tts-on');
  const vo = $('[data-tts=voice]', el), fill = () => { const vs = voices(); vo.innerHTML = `<option value="">Your device's usual voice</option>` + vs.map(v => `<option ${set().ttsVoice === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join(''); }; fill(); if (synth) synth.onvoiceschanged = () => { if (vo.isConnected) fill(); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-tts]'); if (!b) return; e.stopPropagation(); const k = b.dataset.tts;
    if (k === 'play') playPause(); else if (k === 'stop') stopTTS(); else if (k === 'close') toggleTTS(false); else if (k === 'min'){ T.small = !T.small; $('.tts-s', el).hidden = true; drawTTS(); placeTTS(); }
    else if (k === 'click') clickMode(); else if (k === 'set'){ const p = $('.tts-s', el); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); placeTTS(); } });
  const again = () => { if (T.state === 'play') from(T.i, T.off); };
  el.addEventListener('change', e => { const k = e.target.dataset.tts; if (k === 'rate') set().ttsRate = +e.target.value; else if (k === 'vol') set().ttsVol = +e.target.value; else if (k === 'voice') set().ttsVoice = e.target.value === e.target.options[0].text ? '' : e.target.value; else return; St.save(); again(); });
  const g = $('.tts-grip', el), here = () => { const r = el.getBoundingClientRect(), p = el.parentNode.getBoundingClientRect(); return { x: r.left - p.left, y: r.top - p.top }; };
  g.addEventListener('pointerdown', e => { if (innerWidth <= 820) return; T.at = here(); const dx = e.clientX - T.at.x, dy = e.clientY - T.at.y; g.setPointerCapture(e.pointerId); const mv = m => { T.at = { x: m.clientX - dx, y: m.clientY - dy }; placeTTS(); }, up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); });
  g.addEventListener('keydown', e => { const m = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (!m) return; e.preventDefault(); e.stopPropagation(); if (!T.at) T.at = here(); T.at.x += m[0]; T.at.y += m[1]; placeTTS(); });
  drawTTS(); placeTTS(); menuState();
  if (!synth) A.toast('This browser can\'t read aloud. Try Chrome, Safari or Edge.');
}
function clickMode(){ if (!T.open) toggleTTS(true); T.click = !T.click; drawTTS(); A.toast(T.click ? 'Click mode on. Tap any sentence to hear it from there. To pick an answer, tap its letter (A, B, C or D).' : 'Click mode off.'); }

/* ================= highlight colors and notes ================= */
const HL = [['', 'Yellow'], ['c2', 'Blue'], ['c3', 'Pink'], ['ul', 'Underline']];
let noteOn = null, saveHL = () => {};
const groupOf = m => m.dataset.g ? $$(`mark[data-g="${m.dataset.g}"]`, $('#ssBody')) : [m];
function closeNote(){ const p = $('#ssNote'); if (p) p.remove(); noteOn = null; }
function openNote(m, save){
  closeNote(); saveHL = save; const all = groupOf(m), first = all[0]; noteOn = all;
  const el = document.createElement('div'); el.id = 'ssNote'; el.className = 'nt'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Highlight options');
  const cl = HL.map(x => x[0]).find(k => k && first.classList.contains(k)) || '';
  el.innerHTML = `<div class="nt-r">${HL.map(([k, l]) => `<button class="nt-c nt-${k || 'c1'}${cl === k ? ' on' : ''}" data-nt="${k}" aria-pressed="${cl === k}" aria-label="${l}">${k === 'ul' ? '<u>U</u>' : ''}</button>`).join('')}<button class="nt-del" data-nt="del">Remove</button><button class="x" data-nt="x" aria-label="Close">✕</button></div><label class="nt-l">Your note<textarea id="ntTx" rows="2" maxlength="400" placeholder="Add a note for yourself">${esc(first.dataset.note || '')}</textarea></label>`;
  $('.ss').appendChild(el);
  const r = first.getBoundingClientRect(), p = $('.ss').getBoundingClientRect(); if (innerWidth > 820){ el.style.left = clamp(r.left - p.left, 8, p.width - el.offsetWidth - 8) + 'px'; const y = r.bottom - p.top + 8; el.style.top = (y + el.offsetHeight > p.height - 80 ? Math.max(8, r.top - p.top - el.offsetHeight - 8) : y) + 'px'; }
  el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-nt]'); if (!b) return; const k = b.dataset.nt;
    if (k === 'x') return closeNote();
    if (k === 'del'){ noteOn.forEach(unwrap); saveHL(); return closeNote(); }
    noteOn.forEach(x => { x.classList.remove('c2', 'c3', 'ul'); if (k) x.classList.add(k); }); $$('.nt-c', el).forEach(x => { const on = x.dataset.nt === k; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); saveHL(); });
  $('#ntTx').addEventListener('input', e => { const v = e.target.value.trim(); if (v){ first.dataset.note = v; first.title = v; } else { delete first.dataset.note; first.removeAttribute('title'); } saveHL(); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape'){ e.stopPropagation(); closeNote(); first.focus && first.focus(); } });
}
/* select words and this small bar pops up beside them, like in Bluebook: a color, an underline or a note. Click anywhere else and it goes away.
   act(kind) does the highlighting; kind = '' | 'c2' | 'c3' | 'ul' | 'note'. The selection itself is kept by Session, because tapping a button can clear it. */
let selBusy = 0;
function closeSel(){ const p = $('#ssSel'); if (p) p.remove(); }
function openSel(r, touch, act){
  if (T.click){ return closeSel(); }                                 // in read-aloud click mode a tap already means "read this"
  closeSel(); const el = document.createElement('div'); el.id = 'ssSel'; el.className = 'nt sel'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Highlight the selected words');
  el.innerHTML = HL.map(([k, l]) => `<button type="button" class="nt-c nt-${k || 'c1'}" data-sel="${k}" aria-label="${k === 'ul' ? 'Underline' : 'Highlight ' + l.toLowerCase()}" title="${l}">${k === 'ul' ? '<u>U</u>' : ''}</button>`).join('') + '<button type="button" class="sel-n" data-sel="note">Add a note</button>';
  $('.ss').appendChild(el);
  const rs = [...r.getClientRects()].filter(b => b.width > 1), b0 = rs[0] || r.getBoundingClientRect(), b1 = rs[rs.length - 1] || b0, p = $('.ss').getBoundingClientRect(), body = $('#ssBody').getBoundingClientRect();
  // a mouse gets it above the first line; a finger gets it below the last one, clear of the phone's own Copy bar and the drag handles
  const up = b0.top - el.offsetHeight - 8, dn = b1.bottom + (touch ? 30 : 8), roomUp = up > body.top, roomDn = dn + el.offsetHeight < Math.min(body.bottom, innerHeight - 4);
  const y = touch ? (roomDn ? dn : Math.max(body.top + 4, up - 44)) : roomUp ? up : roomDn ? dn : body.top + 4, bx = (touch ? roomDn : !roomUp) ? b1 : b0;
  el.style.top = y - p.top + 'px'; el.style.left = clamp(bx.left + bx.width / 2 - el.offsetWidth / 2 - p.left, 8, Math.max(8, p.width - el.offsetWidth - 8)) + 'px';
  el.addEventListener('pointerdown', e => { selBusy = Date.now(); if (e.pointerType === 'mouse') e.preventDefault(); });
  el.addEventListener('mousedown', e => e.preventDefault());
  el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-sel]'); if (!b) return; closeSel(); selBusy = 0; act(b.dataset.sel); });
}
const selHeld = () => Date.now() - selBusy < 700;                    // a button on the bar is being pressed right now
function unwrap(m){ const p = m.parentNode; if (!p) return; while (m.firstChild) p.insertBefore(m.firstChild, m); m.remove(); p.normalize(); }

/* ================= the More menu, Help and shortcuts ================= */
const phone = () => innerWidth <= 820 && window.matchMedia && matchMedia('(hover:none) and (pointer:coarse)').matches;      // no keyboard there
const ITEMS = () => { const c = Ss.info(); return [['help', 'Help', 'What every button does'], ...(phone() ? [] : [['keys', 'Keyboard shortcuts', '']]), ['lr', 'Line reader', 'Focus on a few lines at a time', !!$('#ssLR')], ['tts', 'Read aloud', 'Text-to-speech', T.open], ['display', 'Text size and colors', '']]
  .concat(c.section === 'Math' ? [['hl', 'Highlights & Notes', '', c.hlOn]] : []).concat(c.limit ? [['ubreak', 'Unscheduled break', 'The clock keeps running, like test day']] : []); };
const menuHTML = () => ITEMS().map(([k, l, d, on]) => `<button class="mr-i" data-act="${k}"${on === undefined ? '' : ` aria-pressed="${on}"`}><b>${l}${on === undefined ? '' : `<i>${on ? 'On' : 'Off'}</i>`}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('');
function menuState(){ const m = $('#ssMore'); if (m && !m.hidden) m.innerHTML = menuHTML(); }
function moreMenu(show){
  const m = $('#ssMore'), b = $('[data-act=moretools]'); if (!m) return; if (show === undefined) show = m.hidden;
  if (show){ m.innerHTML = menuHTML(); const r = b.getBoundingClientRect(), p = $('.ss').getBoundingClientRect(); m.hidden = false; m.style.top = r.bottom - p.top + 6 + 'px'; m.style.maxHeight = p.height - (r.bottom - p.top) - 20 + 'px'; m.style.left = clamp(r.right - p.left - m.offsetWidth, 8, Math.max(8, p.width - m.offsetWidth - 8)) + 'px'; const f = $('button', m); if (f) f.focus({ preventScroll: true }); }
  else m.hidden = true;
  if (b) b.setAttribute('aria-expanded', String(!!show));
}
/* [id, what it does, Windows and Chromebook, Mac and iPad]: Bluebook's own shortcuts, so what you learn here works on test day */
const KEYS = [['keys', 'Show this list', 'F1', 'F1'], ['region', 'Move between the parts of the screen', 'F6', 'F6'], ['next', 'Next', 'Ctrl+Alt+X', 'Cmd+Ctrl+X'], ['back', 'Back', 'Ctrl+Alt+B', 'Cmd+Ctrl+B'], ['grid', 'Question menu', 'Ctrl+Alt+G', 'Cmd+Ctrl+G'], ['mark', 'Mark for Review', 'Ctrl+Alt+V', 'Cmd+Shift+V'],
  ['pick', 'Pick or unpick choice A, B, C, D', 'Ctrl+Shift+1…4', 'Cmd+Ctrl+1…4'], ['elim', 'Answer eliminator on or off', 'Ctrl+Alt+O', 'Cmd+Ctrl+O'], ['strike', 'Cross out choice A, B, C, D', 'Ctrl+Alt+1…4', 'Cmd+Option+1…4'], ['hl', 'Highlights & Notes', 'Ctrl+H', 'Ctrl+H'], ['lr', 'Line reader', 'Ctrl+L', 'Cmd+L'],
  ['calc', 'Calculator (Math)', 'Ctrl+Alt+C', 'Cmd+Option+C'], ['ref', 'Reference sheet (Math)', 'Ctrl+Alt+R', 'Cmd+Option+R'], ['dir', 'Directions', 'Ctrl+Alt+Shift+D', 'Cmd+Ctrl+Shift+D'], ['help', 'Help', 'Ctrl+Alt+H', 'Cmd+Ctrl+H'], ['hideclock', 'Hide or show the timer', 'Ctrl+Alt+T', 'Cmd+Option+T'], ['pause', 'Pause or resume', 'Ctrl+Alt+P', 'Cmd+Option+P'],
  ['ttsplay', 'Read aloud: play or pause', 'Alt+P', 'Option+P'], ['ttsclick', 'Read aloud: click mode', 'Alt+C', 'Option+C'], ['ttsstop', 'Read aloud: stop', 'Ctrl', 'Ctrl']];
const keyName = k => isMac ? k.replace('Cmd', '⌘').replace('Option', '⌥').replace(/\bCtrl\b/, 'control').replace('Shift', '⇧').replace(/\+/g, ' ') : k.replace(/\+/g, ' + ');
function keysModal(){
  A.modal('Keyboard shortcuts', `<p>Quick keys on this site: <b>A</b>, <b>B</b>, <b>C</b>, <b>D</b> pick an answer, <b>Enter</b> moves on, <b>← →</b> change question.</p><p>Bluebook's own shortcuts work here too${isMac ? '' : ' (this list is for Windows and Chromebook; a Mac or iPad shows its own)'}:</p>
  <div class="table-wrap"><table class="t keys"><tbody>${KEYS.map(k => `<tr><td>${k[1]}</td><td><kbd>${keyName(isMac ? k[3] : k[2])}</kbd></td></tr>`).join('')}<tr><td>Zoom in, zoom out, back to 100%</td><td><kbd>${isMac ? '⌘' : 'Ctrl'} and +, −, 0</kbd></td></tr></tbody></table></div><p class="muted small">Some browsers and computers keep a few of these keys for themselves. Every tool is also a button on the screen, so you never need a shortcut.</p>`);
}
const COMBO = {}; for (const k of KEYS){ if (/…/.test(k[2]) || k[0] === 'ttsstop') continue; for (const c of isMac ? [k[3]] : [k[2]]) COMBO[c] = k[0]; }
let ctrlAlone = false;
/* returns true when the key was one of ours */
function key(e, api){
  if (e.key === 'Control'){ ctrlAlone = !e.altKey && !e.metaKey && !e.shiftKey; return false; } ctrlAlone = false;
  const mods = (isMac ? [['Cmd', e.metaKey], ['Ctrl', e.ctrlKey], ['Option', e.altKey], ['Shift', e.shiftKey]] : [['Ctrl', e.ctrlKey], ['Alt', e.altKey], ['Shift', e.shiftKey]]).filter(x => x[1]).map(x => x[0]);
  if (!isMac && e.metaKey) return false;
  const code = /^Key[A-Z]$/.test(e.code) ? e.code[3] : /^(Digit|Numpad)[0-9]$/.test(e.code) ? e.code.slice(-1) : e.key, name = mods.concat(code).join('+');
  if (e.key === 'F6'){ e.preventDefault(); region(e.shiftKey ? -1 : 1); return true; }
  if (/^[1-4]$/.test(code) && mods.length === 2){ const L = 'ABCD'[+code - 1], m = mods.join('+'); if (m === (isMac ? 'Cmd+Ctrl' : 'Ctrl+Shift')){ e.preventDefault(); api.pick(L); return true; } if (m === (isMac ? 'Cmd+Option' : 'Ctrl+Alt')){ e.preventDefault(); api.strike(L); return true; } }
  const id = COMBO[name]; if (!id) return false; e.preventDefault();
  if (id === 'ttsplay'){ if (!T.open) toggleTTS(true); playPause(); } else if (id === 'ttsclick') clickMode();
  else if (id === 'next' || id === 'back'){ const b = $(id === 'next' ? '#ssNext' : '#ssBack'); if (b && !b.hidden && !b.disabled) b.click(); }
  else if (id === 'hl') api.hl(); else if (act(id)) {} else { const b = $(`#session [data-act="${id}"]`); if (b && !b.disabled) b.click(); }
  return true;
}
document.addEventListener('keyup', e => { if (e.key === 'Control' && ctrlAlone && T.state !== 'idle') stopTTS(); if (e.key === 'Control') ctrlAlone = false; });
function region(d){
  const rs = ['#ssTools button', '#ssPass', '#ssQ', '.ss-review', '#ssNav:not(:disabled)', '#ssNext'].map(s => $(s)).filter(x => x && !x.hidden); if (!rs.length) return;
  const at = rs.findIndex(x => x.contains(document.activeElement) || x === document.activeElement), n = rs[(at + d + rs.length) % rs.length]; if (n.tagName === 'SECTION') n.tabIndex = -1; n.focus();
}
const faqLink = (t, find) => `<a href="#/learn/faq${find ? '?find=' + encodeURIComponent(find) : ''}" target="_blank" rel="noopener">${t}</a>`;
function help(){
  const c = Ss.info(), M = c.section === 'Math', d = (t, b, o) => `<details class="faq"${o ? ' open' : ''}><summary>${t}</summary>${b}</details>`;
  A.modal('Help', `<p>${c.limit ? 'The clock keeps running while this is open. Press <b>Pause</b> first if you want to stop it.' : 'Take your time: this set has no time limit.'}</p>
  ${d('What does every button do?', `<ul class="plain-list">
    <li><b>Mark for Review</b> flags a question so you can find it again in the question menu.</li>
    <li><b><s>ABC</s></b> (answer eliminator) lets you cross out choices you think are wrong. Tap Undo to bring one back.</li>
    ${M ? '<li><b>Calculator</b> opens Desmos, the same one as on the real test. Drag its top bar to move it.</li><li><b>Reference</b> shows the formula sheet.</li><li><b>Highlight or add a note:</b> select words in the question, then pick a color or <b>Add a note</b>.</li>' : '<li><b>Highlight or add a note:</b> select words with your mouse or finger, then pick a color or <b>Add a note</b>. Tap a highlight to change it or remove it. Turn on <b>Highlights &amp; Notes</b> if you\'d rather have every selection highlighted right away.</li>'}
    <li><b>Question ${c.i + 1} of ${c.n}</b> at the bottom opens the question menu: jump to any question, and see what's unanswered or marked.</li>
    <li><b>Directions</b>, at the top left, explains the section.</li>
    <li>On a computer, the two arrows between the passage and the question make one side wider.</li>
    <li><b>More</b> has the line reader, read aloud, text size and colors, and keyboard shortcuts.</li></ul>`, true)}
  ${d('How do I pause, or save and come back later?', `<p><b>Pause</b>, under the clock, stops the clock and hides the question. <b>Exit → Save and exit</b> closes the ${c.kind === 'mock' ? 'test' : 'set'} and saves your answers${c.limit ? ' and your time' : ''}. Come back whenever you like: its task on Today says Continue, and everything you haven't finished is listed under Unfinished on the Practice page.</p>${c.limit ? '<p>On the real test, only students approved for <b>breaks as needed</b> have a Pause button. Everyone else can take an <b>unscheduled break</b> (in More): the question is hidden, but the clock keeps running.</p>' : ''}`)}
  ${d('How do I move on?', `<p><b>Next</b> goes to the next question. After the last one you reach the review page, which shows what's blank or marked. ${c.kind === 'mock' || c.kind === 'module' ? 'On test day, a module ends only when its standard time is over. Here you can move on early.' : c.mode === 'check' ? '<b>Check</b> shows whether you\'re right, and why.' : 'Your answers are checked when you submit.'}</p>`)}
  ${M ? d('How do I type an answer?', '<p>Type a number, a decimal or a fraction like 3/4. Start a negative answer with a minus sign. Leave out units, commas and the % and $ signs. For mixed numbers, use a fraction or decimal: 3½ is 7/2 or 3.5. If a decimal is too long, fill the box: .6667 or 0.667 for 2/3.</p>') : ''}
  ${d('Can I get extra time, extra breaks or read aloud?', '<p>Yes. <b>Read aloud</b>, the <b>line reader</b> and <b>text size and colors</b> are in More right now. Extra time and breaks are on the <a href="#/accommodations" target="_blank" rel="noopener">Accommodations page</a>, and they start with your next set or module.</p>')}
  ${d('Is this the same as Bluebook?', `<p>It works the same way: the same tools, the same shortcuts, the same review page and timing. The differences: you can pause, you can move on early, and ${c.mode === 'check' ? 'this mode shows you the answer right away' : 'the questions are this site\'s own'}. Take at least one official practice test in the Bluebook app too, so the real thing feels familiar.</p>`)}
  <p>Something else? ${faqLink('Open the FAQ')} (in a new tab, so you keep your place).${window.SITE.FEEDBACK_URL ? ` Something broken? <a href="${esc(window.SITE.FEEDBACK_URL)}" target="_blank" rel="noopener">Report a problem</a>.` : ''}</p>`);
}

/* ================= hooks the practice screen calls ================= */
/* every tool that lives here, by its data-act name; true = handled */
function act(a, el){
  if (a === 'moretools'){ moreMenu(); return true; }
  const inMenu = el && el.closest && el.closest('#ssMore'), done = keep => { if (inMenu && !keep){ moreMenu(false); const b = $('[data-act=moretools]'); if (b) b.focus({ preventScroll: true }); } };
  if (a === 'help'){ done(); help(); return true; }
  if (a === 'keys'){ done(); keysModal(); return true; }
  if (a === 'display'){ done(); display(); return true; }
  if (a === 'lr'){ done(); lineReader(); return true; }
  if (a === 'tts'){ done(); toggleTTS(); return true; }
  if (a === 'hl' || a === 'ubreak') done();
  return false;
}
let lastSec = null;
const hooks = {
  open(){ T.open = false; T.click = false; T.at = null; T.state = 'idle'; lastSec = null; lr = null; applyLook(); const b = $('#ssBody'); b.addEventListener('click', clickRead, true); if (set().lr) lineReader(true); if (window.ResizeObserver){ const o = new ResizeObserver(() => placeLR()); o.observe(b); } },
  /* fresh = a different question (or the review page) is on screen now */
  drawn(fresh, sec){
    if (fresh){ closeNote(); closeSel(); startLR(); if (T.state !== 'idle') stopTTS(); }
    else if (T.state !== 'idle'){ const n = build(); if (n.length >= T.i){ T.list = n; if (n[T.i]) glow(n[T.i]); } }
    if (sec !== lastSec){ lastSec = sec; const want = set().tts === 'all' || (set().tts === 'math' && sec === 'Math'); if (want && !T.open) toggleTTS(true); else if (!want && set().tts === 'math' && T.open) toggleTTS(false); }
  },
  quiet(){ if (T.state === 'play') playPause(); moreMenu(false); closeNote(); closeSel(); },          // paused, or on a break
  close(){ stopTTS(); T.open = false; T.click = false; lr = null; closeNote(); closeSel(); }
};
window.addEventListener('pagehide', () => { if (synth) synth.cancel(); });
window.addEventListener('store-sync', () => { if (Ss.active) applyLook(); });          // settings changed in another tab

/* ================= the Accommodations page ================= */
function timeTable(){
  const b = St.breaks(), rw = St.modMin('RW'), m = St.modMin('Math'), t = St.testMin(), row = (n, x, c) => `<tr${c ? ' class="muted"' : ''}><td>${n}</td><td class="nowrap">${x} min</td></tr>`;
  return `<div class="table-wrap"><table class="t acct"><tbody>${row('<b>Reading and Writing</b>, Module 1', rw)}${b.rw ? row('Break', b.rw, 1) : ''}${row('<b>Reading and Writing</b>, Module 2', rw)}${row('Break between sections', b.mid, 1)}${row('<b>Math</b>, Module 1', m)}${b.math ? row('Break', b.math, 1) : ''}${row('<b>Math</b>, Module 2', m)}</tbody><tfoot><tr><th>Whole test, with breaks</th><th class="nowrap">${St.hm(t.work + t.rest)}</th></tr></tfoot></table></div>`;
}
const CB = 'https://satsuite.collegeboard.org/sat/accommodations/using-accommodations', CBB = 'https://bluebook.collegeboard.org/students/accommodations-and-assistive-technology/text-to-speech', CBK = 'https://bluebook.collegeboard.org/students/accommodations-assistive-technology/accessing-bluebook-features-content',
  CBT = 'https://bluebook.collegeboard.org/students/tools', CBP = 'https://satsuite.collegeboard.org/practice/practice-tests/accommodations', CBS = 'https://accommodations.collegeboard.org', CBG = 'https://satsuite.collegeboard.org/media/pdf/sats-accommodations-guide.pdf';
const out = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
R.accommodations = () => {
  A.setTitle('Accommodations and test tools');
  const s = set(), x = +s.xt || 1, more = x > 2 || !TIMES[x], opt = (v, l, on) => `<option value="${v}" ${on ? 'selected' : ''}>${l}</option>`;
  return `<section class="page narrow accpage"><h1>Accommodations and test tools</h1>
  <p class="lede">Set the time, breaks and tools you're approved for. Every timed module and full practice test here then works the way your real test will.</p>
  <p class="muted">No accommodations? Leave the first card alone. The <a href="#/accommodations?find=Tools everyone gets">tools everyone gets</a> are for you too.</p>
  <section class="card"><h2>1. Time and breaks</h2>
    <label>Extended time <select id="acT">${opt('1', TIMES[1], x === 1)}${opt('1.5', TIMES[1.5], x === 1.5)}${opt('2', TIMES[2], x === 2)}${opt('more', 'More than double time (over +100%)', more)}</select></label>
    <label id="acMoreW" ${more ? '' : 'hidden'}>How much extra time does your approval letter give? <span class="acpct">+ <input type="number" id="acPct" min="101" max="300" step="1" value="${more ? Math.round((x - 1) * 100) : 150}" inputmode="numeric"> %</span></label>
    <fieldset id="acWhoW" class="plainset" ${x > 1 ? '' : 'hidden'}><legend>Which part is it for?</legend>
      <label class="chk"><input type="radio" name="acWho" value="all" ${s.xtMath ? '' : 'checked'}> <span><b>The whole test</b> <small class="muted">Your letter says "reading". Every section has reading, so it covers both.</small></span></label>
      <label class="chk"><input type="radio" name="acWho" value="math" ${s.xtMath ? 'checked' : ''}> <span><b>Math only</b> <small class="muted">Reading and Writing stays at standard time.</small></span></label></fieldset>
    <label>Breaks <select id="acB">${opt('', 'Standard: one 10-minute break', !s.brk)}${opt('extra', 'Extra breaks: 5 more minutes between the two modules of each section', s.brk === 'extra')}${opt('extended', 'Extended breaks: every break is twice as long', s.brk === 'extended')}${opt('both', 'Extra and extended breaks', s.brk === 'both')}</select></label>
    <label class="chk"><input type="checkbox" id="acN" ${s.ban ? 'checked' : ''}> <span><b>Breaks as needed</b> <small class="muted">You can pause the real test whenever you need to. The Pause button here works the same way.</small></span></label>
    <h3>Your test, with these settings</h3><div id="acOut">${timeTable()}</div>
    <p class="muted small">Extended time comes with extra breaks in the sections it covers, so they're added for you. These are the times in ${out(CBG, 'College Board\'s Accommodations Guide')}. Changes save by themselves. A module you've already started keeps the time it began with.</p></section>
  <section class="card"><h2>2. Reading and seeing</h2>
    <label>Read aloud (text-to-speech) <select id="acS">${opt('', 'Off. I can still open it from More', !s.tts)}${opt('math', 'On for Math only', s.tts === 'math')}${opt('all', 'On for the entire test', s.tts === 'all')}</select></label>
    <label class="chk"><input type="checkbox" id="acL" ${s.lr ? 'checked' : ''}> <span><b>Open the line reader when I start</b> <small class="muted">It dims everything except a few lines.</small></span></label>
    <div id="acLook">${lookHTML()}</div>
    <p class="muted small">Text size and colors change the practice screen.</p>
    <div class="row"><button class="btn pri" data-launch="gym:RW:all:5:check">Try them on 5 questions</button><button class="btn ghost" data-act="accreset">Back to standard</button></div></section>

  <h2>Tools everyone gets</h2><p>These are in Bluebook for every student, with no approval needed. They're all here too.</p>
  <dl class="coverlist wide">${[['Testing timer', 'At the top. Press Hide if it makes you nervous: it comes back when 5 minutes are left.'], ['Calculator', 'Math only. Desmos, the same one as on the real test.'], ['Reference sheet', 'Math only. The formulas you\'re given.'], ['Highlights & Notes', 'Turn it on, then select words. Tap a highlight to change its color, add a note or remove it. In Math, it\'s in More.'], ['Mark for Review', 'Flags a question so you can find it again.'], ['Line reader', 'More → Line reader. Shows a few lines and dims the rest. Drag it down as you read.'], ['Option eliminator', 'The ABC button with a line through it. Cross out choices you think are wrong.'], ['Question menu', '"Question 3 of 27" at the bottom. Jump anywhere, and see what\'s blank or marked.'], ['Expand passage or question', 'On a computer, the arrows on the middle line make one side wider.'], ['Zoom', `Pinch on a phone or tablet, press ${isMac ? '⌘' : 'Ctrl'} and + on a computer, or use More → Text size and colors.`], ['Color contrast', 'More → Text size and colors.'], ['Keyboard shortcuts', 'More → Keyboard shortcuts. They\'re Bluebook\'s own, so they\'ll work on test day.']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>

  <h2>What each accommodation means on test day</h2>
  <div class="table-wrap"><table class="t acc-t"><thead><tr><th>Accommodation</th><th>On the real SAT</th><th>Here</th></tr></thead><tbody>${[
    ['Extended time', 'Bluebook gives you the extra time by itself. Once the standard time has passed, you can move on whenever you\'re ready.', 'Set it above. You can move on at any time.'],
    ['Extra breaks', 'A 5-minute break between Module 1 and Module 2 of each section.', 'Set it above.'],
    ['Extended breaks', 'Your breaks are twice as long.', 'Set it above.'],
    ['Breaks as needed', 'You get a Pause button below the timer.', 'Everyone has a Pause button here, below the clock.'],
    ['Text-to-speech', 'Bluebook reads the questions to you, for Math or for the entire test. You need wired headphones.', 'Read aloud, in More. It uses your device\'s own voices, so it may sound different.'],
    ['Screen reader', 'You use your device\'s own (VoiceOver, NVDA, JAWS, ChromeVox).', 'Yours works here. Math and graphs are written out in words for it.'],
    ['Large print or magnification', 'You use your device\'s zoom.', 'Your device\'s zoom, or Text size and colors in More.'],
    ['Color overlay or contrast', 'You use your device\'s color settings, or a plastic sheet over the screen.', 'The same, or Text size and colors in More.'],
    ['Dictation (instead of a scribe)', 'You answer with your device\'s speech-to-text.', 'Your device\'s dictation works in the answer box.'],
    ['Raised line drawings', 'A printed booklet of the figures you can feel, used next to the digital test.', 'Not available. Ask College Board for practice materials.'],
    ['Braille', 'A refreshable braille display, or a paper braille test.', 'Braille displays that work with your browser work here. For paper braille practice, ask College Board.'],
    ['Human reader or scribe', 'Rare. A person reads to you or writes for you.', 'Ask someone to do it with you. Human readers come with time and one-half, so set that too.'],
    ['Small group, food, medicine, blood sugar checks', 'You need approval, but the test itself is the same.', 'Nothing to set.']].map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>

  <h2>How to get accommodations on the real SAT</h2>
  <ol class="steps"><li><b>Talk to your school's SSD coordinator</b> (often a counselor). SSD is College Board's Services for Students with Disabilities.</li><li><b>They send the request</b> through College Board's SSD Online, at least <b>seven weeks</b> before your test date. Start early: gathering papers can take a while.</li><li><b>College Board decides</b> and tells you exactly what you're approved for. Set those same things at the top of this page.</li><li><b>On test day</b> they're already in Bluebook. Your name and accommodations show on a screen at the start, so check it.</li></ol>
  <div class="callout"><b>Not approved?</b> Practice with standard time. Using these settings here doesn't get you approved, and extra time you won't have on test day makes your practice scores look better than they are.</div>
  <p>Official pages: ${out(CBS, 'how to request accommodations')} · ${out(CB, 'how each one works on the SAT')} · ${out(CBP, 'practicing with them in Bluebook')} · ${out(CBT, 'Bluebook\'s tools')} · ${out(CBB, 'text-to-speech')} · ${out(CBK, 'keyboard shortcuts')}</p></section>`;
};
H.accommodations = () => {
  const s = set(), ok = () => { St.save(); const o = $('#acOut'); if (o) o.innerHTML = timeTable(); }, on = (id, f, ev) => { const e = $(id); if (e) e.addEventListener(ev || 'change', () => { f(e); ok(); }); };
  const pct = () => { const e = $('#acPct'), v = clamp(Math.round(+e.value || 150), 101, 300); return 1 + v / 100; };
  on('#acT', e => { const m = e.value === 'more'; $('#acMoreW').hidden = !m; $('#acWhoW').hidden = e.value === '1'; s.xt = m ? pct() : +e.value; if (s.xt === 1) s.xtMath = false; });
  on('#acPct', e => { s.xt = pct(); e.value = Math.round((s.xt - 1) * 100); }); 
  document.querySelectorAll('input[name=acWho]').forEach(r => r.addEventListener('change', () => { s.xtMath = r.value === 'math' && r.checked; ok(); }));
  on('#acB', e => { s.brk = e.value; }); on('#acN', e => { s.ban = e.checked; }); on('#acS', e => { s.tts = e.value; }); on('#acL', e => { s.lr = e.checked; });
  const l = $('#acLook'); if (l) l.addEventListener('click', e => lookClick(e, l));
};
function reset(){ const s = set(); for (const k of ['xt', 'xtMath', 'brk', 'ban', 'tts', 'ttsRate', 'ttsVol', 'ttsVoice', 'zoom', 'theme', 'lr', 'lrH']) delete s[k]; St.save(); A.refresh(); A.toast('Back to standard time, breaks and display.'); }

window.Access = { summary, line, act, key, hooks, openNote, closeNote, openSel, closeSel, selHeld, reset, sentences, build, KEYS, tts: T };
})();
