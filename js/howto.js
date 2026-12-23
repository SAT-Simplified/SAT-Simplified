/* howto.js — "How to do this" steps for every kind of daily task, written so anyone can follow them
   (including someone who has never seen the SAT, or who needs things spelled out). */
(function(){
'use strict';
const St = window.Store;
const SH = k => (St.SHORT[k] || k);
const QB_SKILL = k => k === 'Command of Evidence (Quantitative)' ? 'Command of Evidence (pick the questions with a table or graph)' : k === 'Command of Evidence' ? 'Command of Evidence' : k;
const RW_DOM = k => St.RW_DOMAIN[k] || 'the domain that holds the skill named in this task';
const typeOf = t => (t.hp && t.hp.ty) || String(t.key || '').split(':').pop().replace(/\d+$/, '');
const PRACTICE = (n, extra) => [
  `Press <b>Start</b>. ${n ? n + ' questions open' : 'The questions open'} right here on the site, one at a time.`,
  'Read the question first, then the passage or the math. Try to answer before you look at the choices.',
  'Pick your answer and press <b>Check</b>. Read the whole explanation, even when you got it right: the goal is to be able to explain the answer to a friend.',
  extra || 'Missed one? It goes into your mistake log by itself and comes back later as a new "twin" question. You don\'t need to write anything down.',
  'When you finish, this task ticks itself.'];
const QB_INTRO = '<b>Open</b> takes you to the College Board Question Bank in a new tab. It\'s free and official, and you don\'t need an account.';
const QB_LEVEL = lv => `Difficulty: tick <b>${lv}</b>. (College Board\'s own tip: if your score report shows 1–3 boxes filled for this area, use Easy; 4–5, Medium; 6–7, Hard.) If you see a box for "Exclude active questions", tick it: it keeps out questions from the Bluebook practice tests you haven\'t taken yet.`;
const QB_DO = n => `Do ${n ? n + ' questions' : 'the questions'}. For each one: answer it on paper or in your head first, then show the answer and read College Board\'s explanation. Count how many you got right.`;
const QB_BACK = 'Come back here and tick this task. If you missed some, go to <b>Log a test → Question Bank set</b> and tap + for each miss: they\'ll come back here as practice.';

const STEPS = {
  weakrw: t => PRACTICE(t.hp && t.hp.n, 'The site picked your weakest skills from your own results, at a difficulty that fits you right now. It changes as you improve.'),
  weakm: t => PRACTICE(t.hp && t.hp.n, 'Use the built-in calculator (the Calculator button at the top) whenever it helps: you get the same calculator on the real test.'),
  skill: t => PRACTICE(t.hp && t.hp.n, 'Use the steps you just read in the Learn card. If you\'re unsure, open the card again (Learn → Reading and Writing).'),
  sec: t => PRACTICE(t.hp && t.hp.n, 'Grammar questions are about rules, not about what "sounds right". After each one, say the rule out loud (for example: "a semicolon needs a full sentence on both sides").'),
  trn: t => PRACTICE(t.hp && t.hp.n, 'For transitions, first decide how the two sentences relate (adds on, contrasts, gives a result, gives an example). Then find the word that says that.'),
  wic: t => PRACTICE(t.hp && t.hp.n, 'For words in context, cover the choices, find the clue in the passage, and say your own simple word for the blank first. Then pick the choice closest to it.'),
  mix: t => PRACTICE(t.hp && t.hp.n),
  basicm: t => PRACTICE(t.hp && t.hp.n, 'These are basic skills the SAT builds on. If you miss more than half, open the Basics page again and reread that section, then try again tomorrow.'),
  weak: t => ['Press <b>Start</b>. This set is timed like the real test: you see the clock, and the answers and explanations come at the end.', 'Don\'t get stuck: if a question takes more than about 1 minute 30 seconds, pick your best guess, flag it, and move on. You can come back if you have time.', 'At the end, read the explanation for every question you missed <b>and</b> every one you guessed.', 'This task ticks itself when you finish.'],
  m: t => ['Press <b>Start</b>. Timed, like the real test: about a minute and a half per question.', 'Use Desmos for graphs and to check answers. When you finish a question, check it once (plug your answer back in).', 'At the end, read the explanation for every miss and every guess.', 'This task ticks itself when you finish.'],
  modrw: t => t.launch && t.launch.startsWith('module') ? ['Find 40 quiet minutes. Phone in another room.', 'Press <b>Start</b>: 27 questions in 32 minutes, exactly like one module of the real test. The clock doesn\'t pause.', 'Go in order. If one question takes over 1 minute 30, guess, flag it and move on.', 'When it ends, read the explanation for every miss and every guess. That review is where the points come from.'] : STEPS.weak(t),
  modm: t => t.launch && t.launch.startsWith('module') ? ['Find 45 quiet minutes. Phone in another room.', 'Press <b>Start</b>: 22 questions in 35 minutes, like one math module of the real test. Desmos is built in.', 'Questions get harder as you go. Don\'t spend more than 2 minutes 30 on one early on.', 'When it ends, read the explanation for every miss and every guess.'] : STEPS.m(t),
  cb: t => ['Press <b>Start</b>. These are new questions that test the same skill as questions you missed before (your "twins"), including misses from official tests you logged.', 'Answer and check each one like normal practice.', 'Each miss is fixed after you get two of its twins right, at least 3 days apart. Then it stops coming back.', 'This task ticks itself when you finish.'],
  qb: t => { const h = t.hp || {}; return [QB_INTRO, h.sk ? `Choose: <b>Assessment: SAT</b> → <b>Test: Reading and Writing</b> → <b>Domain: ${RW_DOM(h.sk)}</b> → <b>Skill: ${QB_SKILL(h.sk)}</b>.` : 'Choose: <b>Assessment: SAT</b> → <b>Test: Reading and Writing</b> → then the domain and skill named in this task.', QB_LEVEL(h.lv || 'Medium'), QB_DO(h.n), QB_BACK]; },
  qbm: t => { const h = t.hp || {}; return [QB_INTRO, `Choose: <b>Assessment: SAT</b> → <b>Test: Math</b> → <b>Domain: ${h.dom || 'the area named in this task'}</b> (leave all its skills ticked).`, QB_LEVEL(h.lv || 'Medium'), QB_DO(h.n) + ' Use Desmos (desmos.com/calculator) if you want: the real test has it.', QB_BACK]; },
  qbg: t => { const h = t.hp || {}; return [QB_INTRO, 'Choose: <b>Assessment: SAT</b> → <b>Test: Reading and Writing</b> → <b>Domain: Standard English Conventions</b> (both skills: Boundaries, and Form, Structure, and Sense).', QB_LEVEL(h.lv || 'Medium'), QB_DO(h.n), QB_BACK]; },
  khan: t => { const h = t.hp || {}; return h.gr ? [
      '<b>Open</b> takes you to Khan Academy\'s free course <b>Get Ready for SAT Prep: Math</b>. It\'s made for students who find the basics hard (Khan Academy suggests it if you scored below 500 in math). Signing in (free) saves your progress.',
      'Start with the first unit you haven\'t finished. Pick the first lesson in it that isn\'t done yet.',
      'Watch the video. Pause before each example is solved and try it yourself first, then press play to check.',
      'Then do that lesson\'s practice questions. If you get fewer than half right, watch the video once more and try the practice again.',
      'At the end of a unit, take its quiz. If you pass, move to the next unit. Stop when the time is up, even in the middle of a lesson.']
    : [
      '<b>Open</b> takes you to Khan Academy\'s free Digital SAT page. Choose the <b>SAT Math</b> course. Signing in is free and saves your progress.',
      `Find the <b>${h.dom || 'algebra'}</b> lessons (or the area named in this task). They come in three levels: Foundations, Medium and Advanced. Use <b>${h.lvl || 'Foundations'}</b> and pick the first lesson you haven\'t finished. (Khan Academy\'s own advice: start with the areas you miss most.)`,
      'Watch the video and pause before each example is solved: try it yourself first.',
      'Do the lesson\'s practice questions. Fewer than half right? Rewatch and try again. Most right? Move to the next lesson.',
      'Stop when the time is up, even in the middle of a lesson.']; },
  khan2: t => { const h = t.hp || {}; return [
      `<b>Open</b> takes you to Khan Academy\'s free Digital SAT page. Choose <b>${h.gr ? 'Get Ready for SAT Prep: Reading and Writing' : 'SAT Reading and Writing'}</b>.`,
      `Go to the lesson for <b>${h.sk ? SH(h.sk) : 'the first skill you haven\'t finished'}</b>${h.gr ? '' : ' at the Foundations level (or the next level up if you\'ve finished it)'}.`,
      'Start with the lesson\'s article or video: it shows the method with an example.',
      'Then do the practice questions. After each one, read the explanation, especially for the ones you missed.',
      'Stop when the time is up.']; },
  khanch: t => ['<b>Open</b> takes you to Khan Academy\'s free Digital SAT page. Choose <b>SAT Reading and Writing</b>, then scroll to the <b>Challenge</b> units near the end: they hold some of the hardest practice questions in the course. (Don\'t see them? Use the Advanced lessons for your weakest area instead.)', `Do ${(t.hp && t.hp.n) || 10} questions from the unit for your weakest area (Information and Ideas, Craft and Structure, Expression of Ideas, or Standard English Conventions).`, 'Time yourself: aim for about a minute each. Then read every explanation, including for the ones you got right but weren\'t sure about.', 'Come back and tick this task.'],
  lesson: t => ['Press <b>Start</b>. The lesson opens one step at a time.', 'Tap your answer at each step. Wrong taps are fine: each one tells you why it\'s wrong, and that\'s where the learning is.', 'At the end, press the practice button and use the idea on real questions while it\'s fresh.', 'This task ticks itself when you finish the lesson.'],
  learn: t => ['Press <b>Start</b>. The Learn page opens at the right card.', 'Read the steps slowly. Look at the example and the traps.', 'Say the steps to yourself in your own words. The next practice task uses them.'],
  learn2: t => ['Press <b>Start</b> and pick a Learn page you haven\'t read yet (start from the top of the list).', 'Read it all the way through. Tap any example you don\'t understand.', 'If the page ends with a practice button, do that too.'],
  bas: t => ['Press <b>Start</b>. The Basics page opens at today\'s section.', 'Read the short explanation and the worked example. Cover the answer and try the example yourself.', 'Then press the practice button at the end of the section (or do the next task, which is the same practice).', 'Rule for moving on: when you get 8 of 10 right in a section\'s practice two days in a row, you\'re ready for the next section.'],
  gl: t => ['Press <b>Start</b>. The Grammar Lab opens at today\'s rule.', 'Read the rule and tap each example to see why it\'s right or wrong.', 'Do the drill (a few quick questions). Redo it until you get every one right.'],
  vocab: t => [`Press <b>Start</b>. A round of ${(t.hp && t.hp.n) || 15} words begins.`, 'Read the definition and pick the matching word. Guess if you\'re not sure: misses come back later, which is how you learn them.', 'At the end, read the list of the ones you missed. No need to memorize lists.', 'This task ticks itself when you finish the round.'],
  log: t => ['Press <b>Start</b>. Your mistake log opens.', 'For each miss without a reason: write one short sentence about why the wrong answer looked right to you.', 'Then tap the cause that fits best (for example "Didn\'t know a word" or "Careless or misread").', 'This is what makes the site\'s advice fit you: the causes decide what you practice next.'],
  read: t => { const h = t.hp || {}; return [
      `<b>Open</b> takes you to ${h.site || 'a free reading site'}. ${h.what || 'Pick any article that looks interesting.'}`,
      'Read for about 10 minutes. At the end of each paragraph, ask yourself: what is this paragraph doing? (Giving an example? Disagreeing? Explaining a cause?)',
      'When you finish, write the main idea in 8 words or fewer, on paper or in your phone\'s notes. Example: "Bees see ultraviolet; flowers use it to guide them."',
      'Write down one word you didn\'t know and look it up.',
      'This is the habit that grows Reading and Writing scores the most over months. SAT passages come from the same kinds of writing: science, history, social studies and older fiction.']; },
  chk: t => ['Press <b>Start</b>. The Math page opens at the checking routine.', 'Read the 4 checks once. You\'ll use them in today\'s math: after each answer, do the check that fits.'],
  light: t => ['Light day. Press <b>Start</b> and reread your rules and the timing checkpoints.', 'Look through your mistake log for 5 minutes. No new hard practice today.'],
  test: t => ['Use the checklist on the Test day page (press <b>Start</b>): what to bring and when to leave.', 'Eat breakfast and leave early. Read your rules once. No practice questions today.', 'In the test: never leave a question blank (there\'s no penalty for guessing), flag and move on when stuck, and use the break to eat and drink something.'],
  pack: t => ['Press <b>Start</b> for the Test day page and go through its night-before list.', 'Pack your bag tonight. Make sure your device is charged and Bluebook says your exam is set up.', 'Go to bed early. No studying tonight: rest helps more.'],
  rules: t => ['Press <b>Start</b> and read the page once, calmly. Nothing new to learn today.', 'Then look through your mistake log for 5 minutes: the causes you tagged most are the ones to watch for on test day.'],
  kit: t => ['Press <b>Start</b> for the Test day page.', 'Do the "week before" items: check your admission ticket and test center, set up the exam in Bluebook, and plan how you\'ll get there.'],
  catch: t => ['This is the one most useful task you missed on your last study day. Do it the same way you would have then.', 'Only one task ever carries over, so nothing piles up.'],
  full: t => /Princeton/.test(t.text) ? ['<b>Open</b> takes you to The Princeton Review\'s free practice test page. You\'ll make a free account to take it.', 'Plan about 2 hours 30 minutes in one sitting, phone in another room. It\'s an extra test, not official, so its score is only a rough guide.', 'Afterwards, read the explanation for every miss and add your misses on <b>Log a test → Other full test</b> so they come back here as practice.']
    : /Question Bank/.test(t.text) ? [QB_INTRO, 'Reading and Writing: choose <b>Test: Reading and Writing</b>, all domains, <b>Hard</b>. Do 27 questions with a 32-minute timer (your phone\'s timer is fine). Then 27 more, another 32 minutes.', 'Take a 10-minute break.', 'Math: choose <b>Test: Math</b>, all domains, <b>Hard</b>. Do 22 questions in 35 minutes, then 22 more in 35 minutes. Use desmos.com/calculator.', 'Count your misses, review each one, and add them on <b>Log a test → Question Bank set</b>.']
    : t.launch && /^(mock|module)/.test(t.launch) ? ['Plan about 2 hours 30 minutes, phone in another room.', 'Press <b>Start</b> and take it in one sitting, with the break between sections, like test day.', 'At the end, read the explanation for every miss and every guess the same day.'] : t.ext ? ['Plan about 2 hours 30 minutes at the same time of day as your real test (usually the morning).', 'Open the <b>Bluebook</b> app (download it from College Board if you don\'t have it; it\'s free) and sign in with your College Board account.', `Choose <b>Practice and Prepare → Full-Length Practice</b> and pick the test named in this task. Phone in another room. Take the 10-minute break between the sections, like on test day.`, 'When you finish, your score appears in Bluebook and on My Practice.', 'Then do the next tasks: review it, and log it here.'] : ['Plan about 2 hours 30 minutes, phone in another room.', 'Press <b>Start</b> and take it in one sitting with the break between sections, like test day.', 'When you finish, review every miss the same day.'],
  dress: t => STEPS.full(t),
  review: t => t.ext ? ['<b>Open</b> takes you to My Practice. Sign in with the same College Board account you used in Bluebook.', 'Open this test and press <b>Score Details</b>. It lists every question: your answer, the right answer, and a <b>Review</b> button.', 'For every question you missed, press Review and read the explanation. Ask: why did the wrong answer look right?', 'Write down the question numbers you missed. The next task logs them here (it takes 2 minutes).'] : ['Open your mistake log and go through every miss from the test.', 'For each, write one sentence: why the wrong answer looked right. Tag a cause.'],
  dressrev: t => STEPS.review(t),
  score: t => t.launch && t.launch.startsWith('log') ? ['Press <b>Start</b>. The Log a test page opens with this test picked.', 'Type your two section scores (from Bluebook or My Practice).', 'Tap the numbers of the questions you missed, module by module, exactly as Score Details shows them. The site fills in the skill for you.', 'Press <b>Save</b>. Every miss now comes back as new practice, and your plan adjusts.'] : ['Press <b>Start</b> to see the score on the Scores page.'],
  oth: t => { const h = t.hp || {}; const nm = h.name || ({ bookm: 'your math book', bookr: 'your Reading and Writing book', bookb: 'your prep book', class: 'your class', tutor: 'your tutor', app: 'your other app or site', other: 'your other material' })[h.type] || 'your other material';
    if (h.type === 'tutor') return ['Use this time for your tutor session or the homework your tutor gave you.', 'Before each session, send your tutor a fresh progress link: <a href="#/share">Share with your tutor</a>. They\'ll see your misses and your plan.', 'Tick this when you\'re done.'];
    if (h.type === 'class') return [`Use this time for ${nm}: do what it assigns.`, 'No homework today? Spend the time on the site\'s practice instead (Practice → your weakest skill).', 'Tick this when you\'re done.'];
    if (h.type === 'app') return [`Spend the time in ${nm}, on ${h.focus ? SH(h.focus).toLowerCase() : 'your weakest skill'} if it lets you choose.`, 'If it has official-style questions you miss, add them on <b>Log a test → Question Bank set</b> (tap + per skill) so they come back here as practice.', 'Tick this when you\'re done.'];
    return [`Open ${nm} to the chapter on <b>${h.focus ? SH(h.focus) : 'your weakest area'}</b> (look it up in the table of contents). That\'s your weakest area right now, from your results here.`,
      'Read the lesson part. Try each worked example yourself before reading its solution.', 'Do the chapter\'s practice questions. Check your answers and, for each miss, write one line about why in the margin.',
      'Save the book\'s full-length practice tests for later: use your free Bluebook tests first, since they match the real test best.', 'Tick this when you\'re done.']; }
};
/* tasks with no known type (a tutor's assignment, an older saved day): go by where the button leads */
function byTarget(t){
  const L = (window.Content && window.Content.LINKS) || {}, l = String(t.launch || ''), x = String(t.ext || '');
  if (x && x === L.qb) return [QB_INTRO, 'Choose <b>Assessment: SAT</b>, then the test, domain, skill and difficulty named in this task.', QB_DO(), QB_BACK];
  if (/khanacademy/.test(x)) return ['<b>Open</b> takes you to Khan Academy (free). Find the course and lesson named in this task.', 'Watch the video or read the article first, pausing to try examples yourself. Then do the practice questions and read every explanation.', 'Stop when the time is up.'];
  if (/^module/.test(l)) return STEPS.modrw(t);
  if (/^comebacks/.test(l)) return STEPS.cb(t);
  if (/^words/.test(l)) return STEPS.vocab(t);
  if (/^(gym|gen|twins)/.test(l)) return PRACTICE();
  if (/^learn|^grammar/.test(l)) return ['Press <b>Start</b> to open the page.', 'Read it slowly, and try each example before reading its answer.'];
  if (/^log/.test(l)) return STEPS.score(t);
  return null;
}
function steps(t){
  if (t.how) return t.how;
  const ty = typeOf(t), f = STEPS[ty];
  return (f ? f(t) : null) || byTarget(t);
}
window.HowTo = { steps, typeOf };
})();
