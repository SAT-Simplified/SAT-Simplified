/* coach.js — reads your own practice history and suggests the most useful next step.
   Everything is computed in the browser from saved data; nothing is sent anywhere. */
(function(){
'use strict';
const St = window.Store, S = window.SAT;
const esc = S.esc;
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const CAUSE_TIP = {
  'Vocabulary': ['Most of your misses come from words you didn\'t know.', 'Do Word Match a few times a week, and add every unknown word to it from your misses.', 'words:match', 'Word Match'],
  'Didn\'t fully get the text': ['Most of your misses happen when the passage itself didn\'t make sense.', 'Before the choices, say the passage\'s point in five words. If you can\'t, reread the first and last sentence.', 'learn:rw', 'Reading method'],
  'Picked something the text doesn\'t say': ['You often pick answers that go beyond the text.', 'For every choice, point to the words in the passage that prove it. No proof, no pick.', 'learn:rw#pb-claim', 'Evidence card'],
  'Logic or direction': ['You often get the direction of an idea backwards (support vs. weaken, contrast vs. continue).', 'Before the choices, decide the direction in one word: "same," "opposite," "because," "despite."', 'learn:rw#pb-trn', 'Transitions card'],
  'Grammar rule': ['Your misses are mostly grammar and punctuation rules.', 'These are the most learnable points on the test. Work through the Grammar Lab, one rule a day.', 'learn:grammar', 'Grammar Lab'],
  'Math: careless or misread': ['Most of your math misses are careless or misread.', 'Before you pick, reread the last line of the question and check what it asks for (x, 2x, the total?).', 'learn:math#pb-m2', 'Checking routine'],
  'Math: didn\'t know the method': ['Most of your math misses are methods you didn\'t know yet.', 'Learn the method for each one: open the explanation, then do a fresh twin with Comebacks.', 'learn:math', 'Math guide'],
  'Guessed / ran out of time': ['Time is costing you points.', 'Use the bail rule: if a question passes its target time, guess, mark it and come back.', 'learn:timing', 'Timing guide']
};
function recentItems(days){
  const since = Date.now() - days * 864e5, out = [];
  for (const a of St.state.attempts){ if (new Date(a.at).getTime() < since) break; for (const it of a.items) if (it.c != null) out.push(it); }
  return out;
}
/* average time per skill vs the target time for those questions */
function pace(){
  const by = {};
  for (const it of recentItems(30)){
    if (!it.k || !it.s) continue;
    const qq = St.q(it.q); if (!qq) continue;
    const o = by[it.k] || (by[it.k] = { n: 0, sec: 0, target: 0 });
    o.n++; o.sec += it.s; o.target += St.timing(qq)[0];
  }
  return Object.entries(by).filter(([, o]) => o.n >= 6).map(([k, o]) => ({ k, n: o.n, avg: o.sec / o.n, target: o.target / o.n, ratio: o.sec / o.target }));
}
function causes(){
  const c = {};
  for (const m of Object.values(St.state.miss)) if (m.cause) c[m.cause] = (c[m.cause] || 0) + 1;
  for (const m of St.state.manual || []) if (m.cause) c[m.cause] = (c[m.cause] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}
/* list of suggestions, most useful first. Each: {title, body, launch|href, cta, tone} */
function insights(){
  const st = St.state, out = [];
  const tot = St.totals();
  const misses = Object.values(st.miss);
  const untagged = misses.filter(m => m.status === 'open' && !m.cause).length;
  const due = window.Session ? window.Session.comebacksDue() : 0;
  const tests = (st.tests || []).filter(t => /Bluebook|Official/.test(t.kind || ''));
  const p = st.plan;
  const daysLeft = p ? St.daysBetween(new Date(), St.parseYmd(p.testDate)) : null;
  if (p && daysLeft >= 0 && daysLeft <= 3) out.push({ prio: 100, title: daysLeft === 0 ? 'Test day' : 'Test week: rest beats cramming', body: 'No new hard sets now. Reread your rules, pack your bag, finish Bluebook\'s exam setup and sleep. Last-minute cramming usually costs more than it gains.', href: '#/learn/testday', cta: 'Test-day checklist' });
  if (!tests.length && tot.n < 15) out.push({ prio: 90, title: st.diag || p ? 'Take a full test when you can' : 'Start with the 15-minute check', body: st.diag ? 'Your check gave a rough starting point. A full Bluebook practice test, timed, gives you a real one. Log it here and everything gets sharper.' : p ? 'Your plan includes full Bluebook practice tests. If you haven\'t taken one yet, take one soon: that first score shows where you really are. Log it on the Scores page and the suggestions here get sharper.' : '14 questions that show roughly where you\'d score and which three skills cost you the most points. Then the site builds your plan from them.', href: st.diag || p ? '#/learn/resources' : '#/check', cta: st.diag || p ? 'Get Bluebook' : 'Start the check' });
  // a Bluebook test on the plan in the last few days that hasn't been logged yet
  if (p && window.Plan){ const today = St.ymd(); const pend = window.Plan.info(p).fullTests.filter(f => f.src === 'bluebook' && f.ymd <= today && st.done[f.ymd + ':full'] && St.daysBetween(St.parseYmd(f.ymd), new Date()) <= 5 && !(st.tests || []).some(t => t.bb === f.bb) && !(st.manual || []).some(m => m.test === 'bb' + f.bb)).pop();
    if (pend) out.push({ prio: 88, title: `Log Practice Test ${pend.bb}`, body: 'Type your two section scores, then tap the numbers of the questions you missed (they\'re marked in My Practice → Score Details). It takes about two minutes, and every miss turns into practice.', href: `#/log?t=bb${pend.bb}`, cta: 'Log it' }); }
  if (untagged >= 3) out.push({ prio: 85, title: `Tag ${untagged} misses`, body: 'For each open miss, write why you picked your answer and choose a cause. It takes about a minute each, and it\'s the step that actually changes your score: the site uses the tags to point you at what\'s really costing you points.', href: '#/mistakes', cta: 'Open mistake log' });
  if (due >= 3) out.push({ prio: 80, title: `${due} comebacks ready`, body: 'These are new questions built to test the same thing you missed. Get one right today and another a few days later, and that miss is fixed for good.', launch: 'comebacks:all:' + Math.min(due, 12), cta: 'Start comebacks' });
  const stats = St.skillStats();
  const weak = [];
  for (const sec of ['RW', 'Math']) for (const w of St.weakest(sec, 3)) if (w.n >= 6 && w.acc < 0.7) weak.push(Object.assign({ sec }, w));
  weak.sort((a, b) => a.acc - b.acc);
  if (weak[0]){ const w = weak[0]; out.push({ prio: 70, title: `Biggest leak: ${St.SHORT[w.k] || w.k}`, body: `You're getting ${Math.round(w.acc * 100)}% of these right (${w.n} answered). Read the strategy card once, then do a focused set.`, launch: `gym:${w.sec}:${w.k}:10:check`, cta: 'Practice 10' }); }
  const slow = pace().filter(x => x.ratio >= 1.3).sort((a, b) => b.ratio - a.ratio)[0];
  if (slow) out.push({ prio: 60, title: `Too slow on ${St.SHORT[slow.k] || slow.k}`, body: `Your average is ${mmss(slow.avg)} per question against a target of about ${mmss(slow.target)}. Practice this skill in Timed mode and use the bail rule: past the target, guess, mark it and move on.`, launch: `gym:${St.RW_DOMAIN[slow.k] ? 'RW' : 'Math'}:${slow.k}:10:timed`, cta: 'Timed set' });
  const top = causes()[0];
  if (top && top[1] >= 3 && CAUSE_TIP[top[0]]){ const [h, tip, l, cta] = CAUSE_TIP[top[0]]; out.push({ prio: 55, title: 'Your most common cause', body: `${h} (${top[1]} tagged.) ${tip}`, launch: l, cta }); }
  if (tot.n >= 40 && !tests.length) out.push({ prio: 50, title: 'Time for an official test', body: 'You\'ve done plenty of practice. An official Bluebook practice test will show how it\'s translating into a real score. Log it on the Scores page.', href: '#/learn/resources', cta: 'Where to get it' });
  if (!p && tot.n >= 10) out.push({ prio: 45, title: 'Make a plan', body: 'A plan turns this into a short daily to-do list that builds up to your test date. It takes a minute.', href: '#/start', cta: 'Build my plan' });
  if (tot.n && !stats['Rhetorical Synthesis'] && !stats['Transitions']) out.push({ prio: 30, title: 'Quick points: notes and transitions', body: 'Notes and transitions questions come at the end of each Reading and Writing module and are some of the fastest to learn.', launch: 'gym:RW:Expression of Ideas:8:check', cta: 'Practice 8' });
  if (tot.n && !out.length) out.push({ prio: 10, title: 'Keep it going', body: 'Nothing urgent stands out. Do a mixed set or a timed module to keep your pace sharp.', launch: 'gym:RW:all:10:check', cta: 'Mixed set' });
  return out.sort((a, b) => b.prio - a.prio);
}
function card(it, big){
  const btn = it.launch ? `<button class="btn sm pri" data-launch="${esc(it.launch)}">${esc(it.cta)}</button>` : it.href ? `<a class="btn sm pri" href="${esc(it.href)}">${esc(it.cta)}</a>` : '';
  return `<div class="coach${big ? ' big' : ''}"><div><b>${esc(it.title)}</b><p>${esc(it.body)}</p></div>${btn}</div>`;
}
/* the block shown on Today and Practice */
function block(max = 3){
  const list = insights(); if (!list.length) return '';
  return `<section class="coachbox"><h2>Your next best step</h2>${card(list[0], true)}${list.length > 1 && max > 1 ? `<details class="more-ins"><summary>${list.length - 1} more suggestion${list.length > 2 ? 's' : ''}</summary>${list.slice(1, max).map(x => card(x)).join('')}</details>` : ''}<p class="muted small">Worked out from your own practice history on this device.</p></section>`;
}
window.Coach = { card, insights, block, pace, causes };
})();
