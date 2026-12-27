/* store.js — everything the site remembers lives here, in this browser's localStorage.
   Nothing is sent to a server. A backup code lets a student move their data to another device. */
(function(){
'use strict';
const KEY = 'satsimplified.v1';
const S = window.SAT;

/* ---------- state ---------- */
const blank = () => ({
  v: 1,
  created: new Date().toISOString(),
  profile: {},            // {level, target, testDate, minutes, days:[0..6], testDay}
  plan: null,             // built by plan.js
  plans: [],              // past plans (kept when a new plan is made)
  done: {},               // taskKey -> {at, t: task text, m: minutes} (older saves: an ISO time)
  skip: {},               // taskKey -> {at, t, m}: tasks skipped on purpose (they don't count as missed and never come back as catch-up)
  moves: {},              // taskKey -> {from, to, pid, at, t: the task}: tasks moved to another day (full tests move with plan.testMoves instead)
  attempts: [],           // practice sessions (newest first)
  seen: {},               // qid -> {r, w, last}
  miss: {},               // qid -> mistake-log entry for a site question
  manual: [],             // mistake-log entries typed in by hand (Bluebook, Question Bank)
  tests: [],              // full-test scores typed in by the student
  words: {},              // word -> {st, r, wr, last}
  saved: {},              // bookmarked qids
  grammar: {},            // ruleId -> {best, last, runs}
  checklist: {},          // test-day checklist ticks
  stop: {},               // answers from the old retake guide (before 1.10.0); the Decide page starts from them
  decide: null,           // the Decide page: {rw, math, ..., choice, why, at}
  mocks: {},              // adaptive mock progress
  tutor: { assignment: null, students: [], notes: {} },
  days: {},               // ymd -> {sig, pid, tasks}: each day's list as first shown, so ticks always line up
  dayMins: {},            // ymd -> minutes, when the student changes one day's time
  share: { id: null, nick: '' },   // sharing with a tutor: a random id so updates replace the old snapshot
  settings: { clock: 'coach' },
  diag: null,             // the 15-minute starting check: {at, rw, math, total, lo, hi, skills:{k:p}, a: attempt id}
  lessons: {},            // lesson id -> {at, first, n, runs}
  focus: null,            // {k, until}: the skill the weekly recap picked for this week
  lv: null,               // {cur:{skill: band}, log:[{d, k, from, to}]}: when each topic's difficulty moved up or down
  meta: { lastBackup: null, backupNag: null }
});
const SCHEMA = 2;
/* Bring any saved data (older versions, other devices, backups) up to the current shape.
   It only ever ADDS missing pieces, so a site update never deletes anyone's progress. */
function migrate(obj){
  const b = blank(), o = (obj && typeof obj === 'object') ? obj : {};
  const out = Object.assign(b, o);
  for (const k of ['profile', 'done', 'seen', 'miss', 'words', 'saved', 'grammar', 'checklist', 'stop', 'mocks', 'days', 'dayMins', 'lessons', 'skip', 'moves']) if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {};
  for (const k of ['attempts', 'manual', 'tests', 'plans']) if (!Array.isArray(out[k])) out[k] = [];
  if (out.plan && !out.plan.id) out.plan.id = 'p' + String(out.plan.created || '').replace(/-/g, '');
  out.tutor = Object.assign({ assignment: null, students: [], notes: {} }, o.tutor || {}); if (!Array.isArray(out.tutor.students)) out.tutor.students = []; if (!out.tutor.notes || typeof out.tutor.notes !== 'object') out.tutor.notes = {};
  if (!out.decide || typeof out.decide !== 'object' || Array.isArray(out.decide)) out.decide = null;
  delete out.open;                                             // unfinished sets travel inside a backup as "open"; they live under their own keys (see live)
  if (!out.lv || typeof out.lv !== 'object' || !out.lv.cur || !Array.isArray(out.lv.log)) out.lv = null;
  out.share = Object.assign({ id: null, nick: '' }, o.share || {});
  out.settings = Object.assign({ clock: 'coach' }, o.settings || {});
  out.meta = Object.assign({ lastBackup: null, backupNag: null }, o.meta || {});
  out.tests.forEach((t, i) => { if (!t.id) t.id = 't' + i + Date.now().toString(36); });
  out.manual.forEach((m, i) => { if (!m.id) m.id = 'm' + i + Date.now().toString(36); });
  out.v = SCHEMA;
  return out;
}
/* ---------- unfinished work ----------
   Every unfinished set, Word Match round and lesson is saved under its own key, LIVE + '.' + id, so starting something new never
   overwrites something old. LIVE on its own is the single slot that versions before 1.10.0 used: it's still read, never renamed.
   DRAFT + name holds half-filled forms (Log a test, a tutor's plan). */
const LIVE = 'satsimplified.live', DRAFT = 'satsimplified.draft.', LIVE_MAX = 60;
const live = {
  key: id => id === 'old' ? LIVE : LIVE + '.' + id,
  all(){
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k !== LIVE && !k.startsWith(LIVE + '.')) continue;
      try { const o = JSON.parse(localStorage.getItem(k)); if (o && typeof o === 'object'){ o.id = k === LIVE ? 'old' : k.slice(LIVE.length + 1); out.push(o); } } catch(e){} } } catch(e){}
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  },
  get(id){ try { const o = JSON.parse(localStorage.getItem(live.key(id)) || 'null'); if (o) o.id = id; return o; } catch(e){ return null; } },
  put(o){
    const w = () => localStorage.setItem(live.key(o.id), JSON.stringify(o));
    try { w(); return true; }
    catch(e){ const l = live.all().filter(x => x.id !== o.id); if (l.length < 2) return false; live.drop(l[l.length - 1].id); try { w(); return true; } catch(e2){ return false; } }      // storage is full: the oldest one makes room
  },
  drop(id){ try { localStorage.removeItem(live.key(id)); } catch(e){} },
  clear(){ live.all().forEach(o => live.drop(o.id)); try { localStorage.removeItem(LIVE); } catch(e){} },
  trim(){ live.all().slice(LIVE_MAX).forEach(o => live.drop(o.id)); }
};
const draft = {
  get(n){ try { return JSON.parse(localStorage.getItem(DRAFT + n) || 'null'); } catch(e){ return null; } },
  put(n, o){ try { localStorage.setItem(DRAFT + n, JSON.stringify(o)); } catch(e){} },
  drop(n){ try { localStorage.removeItem(DRAFT + n); } catch(e){} },
  clear(){ ['log', 'tutor'].forEach(draft.drop); }
};
/* everything a backup holds: the saved state plus the unfinished sets */
const full = () => Object.assign({}, state, { open: live.all() });
function bringOpen(list){ if (!Array.isArray(list)) return; for (const o of list){ if (!o || typeof o !== 'object' || !/^[\w-]{1,60}$/.test(o.id || '')) continue; const id = o.id === 'old' ? 'b' + Date.now().toString(36) : o.id, have = live.get(id); if (!have || String(o.at) > String(have.at)) live.put(Object.assign({}, o, { id })); } live.trim(); }
let state;
try { state = migrate(JSON.parse(localStorage.getItem(KEY) || 'null')); }
catch(e){ state = blank(); }
let saveTimer = null, storageOk = true;
/* a save that's still waiting (60 ms) is written before the page goes away, so closing or refreshing right after an answer loses nothing */
window.addEventListener('pagehide', () => { if (saveTimer) saveNow(); });
try { localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test'); } catch(e){ storageOk = false; }
/* If the site is open in two tabs, keep them in step instead of one overwriting the other. */
window.addEventListener('storage', e => {
  if (e.key === null || e.key === LIVE || String(e.key).startsWith(LIVE + '.')) window.dispatchEvent(new CustomEvent('live-sync', { detail: { key: e.key, gone: !e.newValue } }));
  if (e.key !== KEY || !e.newValue) return;
  try { state = migrate(JSON.parse(e.newValue)); window.dispatchEvent(new Event('store-sync')); } catch(err){}
});
function save(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; }
    catch(e){ storageOk = false; console.warn('Could not save', e); }
  }, 60);
}
function saveNow(){ clearTimeout(saveTimer); saveTimer = null; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch(e){ storageOk = false; } }
function reset(){ state = blank(); saveNow(); live.clear(); draft.clear(); }
function replace(obj){ const open = obj && obj.open; state = migrate(JSON.parse(JSON.stringify(obj))); saveNow(); live.clear(); bringOpen(open); }
/* Merge a backup into what's here: nothing already here is lost. */
function merge(obj){
  const o = migrate(JSON.parse(JSON.stringify(obj))), s = state;
  bringOpen(obj && obj.open);
  const newer = (a, b) => (String(b && (b.last || b.at || '')) > String(a && (a.last || a.at || '')) ? b : a);
  const ids = new Set(s.attempts.map(a => a.id));
  s.attempts = s.attempts.concat(o.attempts.filter(a => !ids.has(a.id))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 400);
  const byKey = (arr, add) => { const have = new Set(arr.map(x => x.id)); return arr.concat(add.filter(x => !have.has(x.id))); };
  s.tests = byKey(s.tests, o.tests);
  s.manual = byKey(s.manual, o.manual);
  for (const [k, v] of Object.entries(o.seen)){ const a = s.seen[k]; s.seen[k] = a ? { r: Math.max(a.r || 0, v.r || 0), w: Math.max(a.w || 0, v.w || 0), last: [a.last, v.last].sort().pop() } : v; }
  for (const [k, v] of Object.entries(o.miss)) s.miss[k] = s.miss[k] ? newer(s.miss[k], v) : v;
  for (const [k, v] of Object.entries(o.words)) s.words[k] = s.words[k] ? newer(s.words[k], v) : v;
  for (const [k, v] of Object.entries(o.grammar)){ const a = s.grammar[k]; s.grammar[k] = a ? Object.assign({}, a, v, { best: Math.max(a.best || 0, v.best || 0), runs: Math.max(a.runs || 0, v.runs || 0) }) : v; }
  for (const k of ['done', 'saved', 'checklist', 'dayMins', 'skip']) Object.assign(s[k], o[k]);
  for (const [k, v] of Object.entries(o.moves || {})) s.moves[k] = s.moves[k] ? newer(s.moves[k], v) : v;
  for (const k of Object.keys(s.done)) delete s.skip[k];      // done on either device beats skipped
  for (const [k, v] of Object.entries(o.lessons || {})) if (!s.lessons[k]) s.lessons[k] = v;
  if (o.diag && (!s.diag || String(o.diag.at) > String(s.diag.at))) s.diag = o.diag;
  for (const [d, v] of Object.entries(o.days || {})) if (!s.days[d]) s.days[d] = v;
  if (!s.share.id && o.share && o.share.id) s.share = o.share;
  Object.assign(s.tutor.notes, (o.tutor && o.tutor.notes) || {});
  for (const [k, v] of Object.entries(o.mocks)) if (!s.mocks[k] || (v.stage === 'done' && s.mocks[k].stage !== 'done')) s.mocks[k] = v;
  if (!s.plan && o.plan){ s.plan = o.plan; s.profile = Object.assign({}, o.profile, s.profile); }
  else if (s.plan && o.plan && o.plan.id !== s.plan.id && !s.plans.some(x => x.id === o.plan.id)) s.plans.push(Object.assign({}, o.plan, { ended: o.plan.ended || ymd() }));
  { const have = new Set(s.plans.map(x => x.id)); for (const x of o.plans) if (!have.has(x.id)) s.plans.push(x); }
  if (!s.tutor.assignment && o.tutor.assignment) s.tutor.assignment = o.tutor.assignment;
  const codes = new Set(s.tutor.students.map(x => x.code)); s.tutor.students = s.tutor.students.concat(o.tutor.students.filter(x => !codes.has(x.code)));
  if (!Object.keys(s.stop).length) s.stop = o.stop;
  if (o.decide && (!s.decide || String(o.decide.at || '') > String(s.decide.at || ''))) s.decide = o.decide;
  saveNow();
}
/* Delete one kind of data. */
const PARTS = {
  practice: ['Practice history', 'every practice session, unfinished sets, accuracy and time stats, which questions you\'ve seen, your starting check and site practice tests', s => { s.attempts = []; s.seen = {}; s.mocks = {}; s.diag = null; s.focus = null; s.lv = null; live.clear(); }],
  mistakes: ['Mistake log', 'every logged miss, your reasons, cause tags and rules, and misses you added by hand', s => { s.miss = {}; s.manual = []; }],
  scores: ['Scores', 'every score you logged', s => { s.tests = []; }],
  words: ['Word progress', 'which words you know and your Word Match history', s => { s.words = {}; }],
  plan: ['Study plan', 'your plan, past plans, test date, and every ticked, skipped or moved task', s => { s.plan = null; s.plans = []; s.profile = {}; s.done = {}; s.skip = {}; s.moves = {}; s.days = {}; s.dayMins = {}; }],
  saved: ['Saved questions', 'your bookmarked questions', s => { s.saved = {}; }],
  tutor: ['Tutor data', 'an assignment from your tutor, and (for tutors) saved students and your notes on them', s => { s.tutor = { assignment: null, students: [], notes: {} }; draft.drop('tutor'); }],
  extras: ['Tools', 'lesson and Grammar Lab results, test-day checklist ticks and your answers on the Decide page', s => { s.grammar = {}; s.lessons = {}; s.checklist = {}; s.stop = {}; s.decide = null; }]
};
function clearParts(keys){ for (const k of keys) if (PARTS[k]) PARTS[k][2](state); saveNow(); }
function counts(o = state){
  return { practice: o.attempts.length, open: o === state ? live.all().length : (o.open || []).length, mistakes: Object.keys(o.miss).length + o.manual.length, scores: o.tests.length, words: Object.keys(o.words).length,
    plan: (o.plan ? 1 : 0) + (o.plans || []).length, ticks: Object.keys(o.done || {}).length, saved: Object.keys(o.saved).length, tutor: (o.tutor.assignment ? 1 : 0) + o.tutor.students.length, extras: Object.keys(o.grammar).length + Object.keys(o.lessons || {}).length + Object.keys(o.checklist).length + Object.keys(o.stop).length + (o.decide ? 1 : 0) };
}
function markBackup(){ state.meta.lastBackup = new Date().toISOString(); saveNow(); }

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseYmd(ymd(b)) - parseYmd(ymd(a))) / 86400000);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmtDate = (s, opts) => parseYmd(s).toLocaleDateString(undefined, opts || { weekday:'short', month:'short', day:'numeric' });

/* ---------- static data ---------- */
const DATA = { bank: null, words: null, content: null, lessons: null };
const byId = {};
async function getJSON(path){
  const r = await fetch(path + '?v=' + encodeURIComponent((self.SITE && self.SITE.VERSION) || '1'));
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
async function loadAll(){
  const [bank, content, lessons] = await Promise.all([getJSON('data/bank.json'), getJSON('data/content.json'), getJSON('data/lessons.json')]);
  DATA.bank = bank; DATA.content = content; DATA.lessons = lessons;
  for (const q of bank.rw) { q.s = 'RW'; byId[q.id] = q; }
  for (const q of bank.math) { q.s = 'Math'; byId[q.id] = q; }
  for (const [mid, mods] of Object.entries(bank.mocks)) for (const [mod, qs] of Object.entries(mods)) for (const q of qs){ q.s = /^rw/.test(mod) ? 'RW' : 'Math'; q.mock = mid; byId[q.id] = q; }
  return DATA;
}
async function loadWords(){ if (!DATA.words) DATA.words = await getJSON('data/words.json'); return DATA.words; }

/* A question by id. Generated math ids look like "tid:seed" and are rebuilt on demand. */
function q(id){
  if (byId[id]) return byId[id];
  if (/^[a-z0-9]+:\d+$/i.test(id)){ const g = S.GEN.fromId(id); if (g){ const n = fromGen(g); byId[id] = n; return n; } }
  return null;
}
function fromGen(g){
  return { id: g.id, s: 'Math', d: g.domain, k: g.skill, p: g.passage || '', q: g.prompt, c: g.choices || null,
    a: g.answer, e: g.explanation, tr: g.trap, t: g.tier, tSec: g.tSec, maxSec: g.maxSec, gen: true };
}

/* ---------- skills ---------- */
const RW_ORDER = ['Words in Context','Text Structure and Purpose','Cross-Text Connections','Central Ideas and Details','Command of Evidence','Command of Evidence (Quantitative)','Inferences','Boundaries','Form, Structure, and Sense','Transitions','Rhetorical Synthesis'];
const RW_DOMAIN = { 'Words in Context':'Craft and Structure', 'Text Structure and Purpose':'Craft and Structure', 'Cross-Text Connections':'Craft and Structure',
  'Central Ideas and Details':'Information and Ideas', 'Command of Evidence':'Information and Ideas', 'Command of Evidence (Quantitative)':'Information and Ideas', 'Inferences':'Information and Ideas',
  'Boundaries':'Standard English Conventions', 'Form, Structure, and Sense':'Standard English Conventions', 'Transitions':'Expression of Ideas', 'Rhetorical Synthesis':'Expression of Ideas' };
const MATH_DOMAINS = ['Algebra','Advanced Math','Problem-Solving and Data Analysis','Geometry and Trigonometry'];
/* Every skill and topic is shown under College Board's own name, so it matches Bluebook, My Practice and the Question Bank word for word.
   A plain-English tag follows when the official name doesn't explain itself. */
const SHORT = { 'Words in Context':'Words in Context', 'Text Structure and Purpose':'Text Structure and Purpose', 'Cross-Text Connections':'Cross-Text Connections', 'Central Ideas and Details':'Central Ideas and Details',
  'Command of Evidence':'Command of Evidence (text)', 'Command of Evidence (Quantitative)':'Command of Evidence (graphs and tables)', 'Inferences':'Inferences', 'Boundaries':'Boundaries (punctuation)',
  'Form, Structure, and Sense':'Form, Structure, and Sense (grammar)', 'Transitions':'Transitions', 'Rhetorical Synthesis':'Rhetorical Synthesis (notes)', 'Algebra':'Algebra', 'Advanced Math':'Advanced Math',
  'Problem-Solving and Data Analysis':'Problem-Solving and Data Analysis', 'Geometry and Trigonometry':'Geometry and Trigonometry' };
/* what each one covers, in a few plain words */
const COVERS = { 'Words in Context':'Pick the word that fits the blank, or what a word means here', 'Text Structure and Purpose':'What a sentence does, or why the text was written', 'Cross-Text Connections':'Two short texts: how would one author answer the other?',
  'Central Ideas and Details':'The main idea, or a detail the text states', 'Command of Evidence':'Which finding or quotation supports the claim?', 'Command of Evidence (Quantitative)':'Which choice uses the graph or table correctly?', 'Inferences':'Finish the last sentence logically',
  'Boundaries':'Commas, semicolons, colons, dashes, periods', 'Form, Structure, and Sense':'Verbs, pronouns, apostrophes, modifiers', 'Transitions':'However, therefore, for example...', 'Rhetorical Synthesis':'Bullet-point notes and a goal',
  'Algebra':'Lines, linear equations and systems, inequalities', 'Advanced Math':'Quadratics, exponents, polynomials, functions, radicals', 'Problem-Solving and Data Analysis':'Percentages, ratios, rates and units, averages, probability, graphs of data',
  'Geometry and Trigonometry':'Angles, triangles, circles, area and volume, sine and cosine' };
/* what to call a logged miss: some only know "punctuation or grammar", or have no topic yet */
const missName = m => m.k2 ? 'Punctuation or grammar' : SHORT[m.k] || (m.s === 'Math' ? 'Math, topic not set' : m.skill || '');
/* the "skill" used for stats: RW by skill, math by domain */
const statKey = qq => qq.s === 'RW' ? (RW_DOMAIN[qq.k] ? qq.k : 'Words in Context') : (MATH_DOMAINS.includes(qq.d) ? qq.d : 'Algebra');
/* per-question time targets [target, bail] in seconds, by skill (RW) or tier (math) */
const QT = { 'Words in Context':[50,90], 'Text Structure and Purpose':[65,110], 'Cross-Text Connections':[85,140], 'Central Ideas and Details':[70,120], 'Command of Evidence':[80,135],
  'Command of Evidence (Quantitative)':[85,140], 'Inferences':[85,140], 'Boundaries':[35,70], 'Form, Structure, and Sense':[35,70], 'Transitions':[35,65], 'Rhetorical Synthesis':[45,80] };
const QT_M = { 1:[35,75], 2:[55,110], 3:[90,165], 4:[115,210] };
/* ---- approved accommodations (the Accommodations page). All in settings: xt = time multiplier, xtMath = extended time for Math only,
   brk = '' | 'extra' | 'extended' | 'both', ban = breaks as needed, tts = '' | 'math' | 'all', zoom, theme, lr = open the line reader.
   Minutes and breaks follow the Bluebook timing chart in College Board's SAT Suite Accommodations Guide. ---- */
const extraTime = sec => { const x = +state.settings.xt || 1; return x > 1 && state.settings.xtMath && sec === 'RW' ? 1 : x; };
const withTime = (sec, min) => Math.ceil(min * extraTime(sec) - 1e-9);                     // whole minutes, rounded up: a 35-minute module at time and one-half is 53
const modMin = sec => withTime(sec, sec === 'RW' ? 32 : 35);
function breaks(){
  const s = state.settings, x = +s.xt || 1, ext = s.brk === 'extended' || s.brk === 'both', extra = s.brk === 'extra' || s.brk === 'both';
  const mod = sec => extra || extraTime(sec) > 1 ? (ext ? 10 : 5) : 0;                    // extended time brings extra breaks in the sections it covers
  const meal = s.xtMath ? x > 2 : x >= 2;                                                  // very long tests get a 20-minute nutrition break
  return { rw: mod('RW'), mid: ext || meal ? 20 : 10, math: mod('Math') };
}
const testMin = () => { const b = breaks(); return { work: 2 * modMin('RW') + 2 * modMin('Math'), rest: b.rw + b.mid + b.math }; };
const customTime = () => (+state.settings.xt || 1) > 1 || !!state.settings.brk;
const hm = m => { const h = Math.floor(m / 60), r = m % 60; return (h ? `${h} hour${h > 1 ? 's' : ''}` : '') + (h && r ? ' ' : '') + (r ? `${r} minutes` : ''); };
/* how long a full test takes, for plans and pages; the wording for standard time never changes */
const testLen = () => { const t = testMin(); return customTime() ? `about ${hm(t.work + t.rest)} with your breaks` : 'about 2 hours 15 minutes'; };
const testTask = () => { const t = testMin(); return customTime() ? t.work + t.rest : 140; };
function timing(qq){ const x = extraTime(qq.s); return x === 1 ? timing1(qq) : timing1(qq).map(s => Math.round(s * x)); }
function timing1(qq){
  if (qq.tSec) return [qq.tSec, qq.maxSec || Math.round(qq.tSec * 1.8)];
  if (qq.s === 'RW') return QT[qq.k] || [60, 100];
  return QT_M[qq.t] || [90, 165];
}

/* ---------- recording answers ---------- */
/* a question left blank in a test (or "I don't know") counts as a miss if the student actually looked at it */
const blankMiss = (session, it) => it.choice == null && !it.ok && (it.dk || (session.mode !== 'check' && (it.sec || 0) >= 3));
const TWIN_WAIT = 3;   // days between the first and the second right twin
/* when an open miss should come back: {due, on: 'YYYY-MM-DD', n: right twins so far} */
function twinInfo(m){
  const from = m.lastTwin || m.last || m.date, wait = m.lastTwin && m.twins ? TWIN_WAIT : 1;
  if (!from) return { due: true, on: ymd(), n: 0 };
  const on = ymd(addDays(new Date(from.length === 10 ? from + 'T12:00' : from), wait));
  return { due: on <= ymd(), on, n: m.twins || 0 };
}
function record(session){
  // session: {kind, title, section, mode, startedAt, items:[{qid, choice, ok, sec}], totalSec}
  const items = session.items.filter(x => x.choice != null || x.ok != null);
  const correct = items.filter(x => x.ok).length;
  const att = { id: 'a' + Date.now().toString(36), at: new Date().toISOString(), kind: session.kind, title: session.title, section: session.section,
    mode: session.mode, n: session.items.length, answered: items.length, correct, sec: Math.round(session.totalSec || 0),
    items: session.items.map(x => ({ q: x.qid, c: x.choice, ok: !!x.ok, s: Math.round(x.sec || 0), k: x.statKey, tw: x.twinOf || undefined, b: blankMiss(session, x) ? 1 : undefined })) };
  if (session.extra) att.extra = session.extra;
  if (session.timeUp) att.up = 1;
  state.attempts.unshift(att);
  if (state.attempts.length > 400) state.attempts.length = 400;
  const now = att.at;
  for (const it of session.items){
    if (it.choice == null && !blankMiss(session, it)) continue;
    const s = state.seen[it.qid] || (state.seen[it.qid] = { r: 0, w: 0 });
    if (it.ok) s.r++; else s.w++;
    s.last = now;
    const qq = q(it.qid);
    if (!it.ok){
      const m = state.miss[it.qid] || (state.miss[it.qid] = { first: now, count: 0, status: 'open', twins: 0, reason: '', cause: '' });
      m.count++; m.last = now; m.choice = it.choice; m.status = 'open'; m.k = qq ? statKey(qq) : it.statKey; m.s = qq ? qq.s : session.section;
      if (it.choice == null && session.timeUp && !m.cause) m.cause = 'Guessed / ran out of time';
    }
    // a right answer on a twin counts toward retiring the original miss (site misses, or logged official ones: "man:<id>")
    const tm = it.twinOf ? (String(it.twinOf).startsWith('man:') ? state.manual.find(x => 'man:' + x.id === it.twinOf) : state.miss[it.twinOf]) : null;
    if (tm){
      const m = tm;
      // two right, at least 3 days apart: extra twins in between are good practice but don't count twice
      if (it.ok){ if (!m.twins){ m.twins = 1; m.lastTwin = now; } else if (daysBetween(new Date(m.lastTwin), new Date(now)) >= TWIN_WAIT){ m.twins = 2; m.lastTwin = now; m.status = 'retired'; m.retiredAt = now; } }
      else { m.twins = 0; m.lastTwin = now; }
    }
  }
  save();
  return att;
}

/* ---------- stats ---------- */
function skillStats(){
  const out = {};
  const add = (k, ok, sec) => { const o = out[k] || (out[k] = { n: 0, r: 0, sec: 0 }); o.n++; if (ok) o.r++; o.sec += sec || 0; };
  for (const a of state.attempts) for (const it of a.items) if (it.c != null && it.k) add(it.k, it.ok, it.s);
  return out;
}
function totals(){
  let n = 0, r = 0, sec = 0, sessions = state.attempts.length;
  for (const a of state.attempts){ for (const it of a.items){ if (it.c != null){ n++; if (it.ok) r++; } } sec += a.sec || 0; }
  return { n, r, sec, sessions };
}
function weakest(section, howMany = 3){
  const st = skillStats();
  const keys = section === 'RW' ? RW_ORDER : MATH_DOMAINS;
  const scored = keys.map(k => { const o = st[k] || { n: 0, r: 0 }; const acc = o.n ? o.r / o.n : null; return { k, n: o.n, acc }; });
  // unseen skills count as weak-ish (0.55) so they get practice; need at least 4 answers to trust accuracy
  scored.sort((a, b) => (a.n >= 4 ? a.acc : 0.55) - (b.n >= 4 ? b.acc : 0.55));
  return scored.slice(0, howMany);
}
function streak(){
  const days = new Set(state.attempts.map(a => ymd(new Date(a.at))));
  for (const t of Object.values(state.done)) days.add(ymd(new Date(t && t.at ? t.at : t)));
  // rest days in the plan and days taken off on purpose don't break a streak (they don't add to it either)
  const p = state.plan, off = x => { const k = ymd(x); return !!p && k >= p.start && (!!state.skip[k + ':*'] || !(p.days || []).includes(x.getDay())); };
  let n = 0, d = new Date();
  if (!days.has(ymd(d))) d = addDays(d, -1);
  for (let i = 0; i < 1000 && (days.has(ymd(d)) || off(d)); i++){ if (days.has(ymd(d))) n++; d = addDays(d, -1); }
  return n;
}
function minutesOn(dayStr){
  let s = 0; for (const a of state.attempts) if (ymd(new Date(a.at)) === dayStr) s += a.sec || 0;
  return Math.round(s / 60);
}

/* ---------- compact codes (backup, progress, plan links) ---------- */
const b64u = {
  enc(bytes){ let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str){ str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
};
async function pack(obj){
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function'){
    try {
      const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = new Uint8Array(await new Response(cs).arrayBuffer());
      return 'z' + b64u.enc(buf);
    } catch(e){}
  }
  return 'j' + b64u.enc(bytes);
}
async function unpack(code){
  code = String(code || '').trim().replace(/\s+/g, '');
  const m = /^(?:[A-Z]{2}\d?-)?([zj])([A-Za-z0-9_-]+)$/.exec(code.replace(/^.*[?&]d=/, ''));
  if (!m) throw new Error('That code doesn\'t look right.');
  let bytes = b64u.dec(m[2]);
  if (m[1] === 'z'){
    if (typeof DecompressionStream !== 'function') throw new Error('This browser can\'t read compressed codes. Try Chrome, Safari or Firefox.');
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    bytes = new Uint8Array(await new Response(ds).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

window.Store = {
  get state(){ return state; }, live, draft, full, save, saveNow, reset, replace, merge, migrate, clearParts, counts, PARTS, markBackup, KEY, get storageOk(){ return storageOk; },
  DATA, loadAll, loadWords, q, fromGen, byId,
  RW_ORDER, RW_DOMAIN, MATH_DOMAINS, SHORT, COVERS, missName, statKey, timing, extraTime, withTime, modMin, breaks, testMin, testLen, testTask, customTime, hm,
  record, twinInfo, TWIN_WAIT, skillStats, totals, weakest, streak, minutesOn,
  ymd, parseYmd, daysBetween, addDays, fmtDate,
  pack, unpack
};
})();
