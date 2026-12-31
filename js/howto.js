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
/* full tests: 2.5 hours to set aside, or longer with the extra time and breaks set on the Accommodations page */
const planTime = () => 'Plan ' + (St.customTime() ? St.testLen() : 'about 2 hours 30 minutes');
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
  weak: t => ['Press <b>Start</b>. This set is timed at real-test speed: you see the clock, and the answers and explanations come at the end.', 'Don\'t get stuck: if a question takes more than about 1 minute 30 seconds, pick your best guess, flag it, and move on. You can come back if you have time.', 'At the end, read the explanation for every question you missed <b>and</b> every one you guessed.', 'This task ticks itself when you finish.'],
  m: t => ['Press <b>Start</b>. Timed, like the real test: about a minute and a half per question.', 'For each question, ask two things: what do they want, and can <a href="#/learn/desmos">Desmos</a> do it? If it can, type it. Then reread the last line of the question before you answer.', 'At the end, read the explanation for every miss and every guess.', 'This task ticks itself when you finish.'],
  modrw: t => t.launch && t.launch.startsWith('module') ? [`Find ${St.modMin('RW') + 8} quiet minutes. Phone in another room.`, `Press <b>Start</b>: 27 questions in ${St.modMin('RW')} minutes, exactly like one module of the real test. If something comes up, press <b>Pause</b>, but try to do it in one go.`, 'Go in order. If one question takes over 1 minute 30, guess, flag it and move on.', 'When it ends, read the explanation for every miss and every guess. That review is where the points come from.'] : STEPS.weak(t),
  modm: t => t.launch && t.launch.startsWith('module') ? [`Find ${St.modMin('Math') + 10} quiet minutes. Phone in another room.`, `Press <b>Start</b>: 22 questions in ${St.modMin('Math')} minutes, like one math module of the real test. Desmos is built in.`, 'Questions get harder as you go. Don\'t spend more than 2 minutes 30 on one early on.', 'When it ends, read the explanation for every miss and every guess.'] : STEPS.m(t),
  cb: t => ['Press <b>Start</b>. These are new questions that test the same skill as questions you missed before (your "twins"), including misses from official tests you logged.', 'Answer and check each one like normal practice.', 'Each miss is fixed after you get two of its twins right, at least 3 days apart. Then it stops coming back.', 'This task ticks itself when you finish.'],
  qb: t => { const h = t.hp || {}; return [QB_INTRO, h.sk ? `Choose: <b>Assessment: SAT</b> → <b>Test: Reading and Writing</b> → <b>Domain: ${RW_DOM(h.sk)}</b> → <b>Skill: ${QB_SKILL(h.sk)}</b>.` : 'Choose: <b>Assessment: SAT</b> → <b>Test: Reading and Writing</b> → then the domain and skill named in this task.', QB_LEVEL(h.lv || 'Medium'), QB_DO(h.n), QB_BACK]; },
  qbm: t => { const h = t.hp || {}; return [QB_INTRO, `Choose: <b>Assessment: SAT</b> → <b>Test: Math</b> → <b>Domain: ${h.dom || 'the area named in this task'}</b> (leave all its skills ticked).`, QB_LEVEL(h.lv || 'Medium'), QB_DO(h.n) + ' Use Desmos whenever it can do the question: the real test has it.', QB_BACK]; },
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
  read: t => { const h = t.hp || {}; const more = ((window.Plan && window.Plan.READS) || []).filter(r => r[0] !== h.site).map(r => `<a href="${r[1]}" target="_blank" rel="noopener">${r[0]}</a> (${r[3]})`).join(', '); return [
      `<b>Open</b> takes you to ${h.site || 'a free reading site'}. ${h.what || 'Pick any article that looks interesting.'}`,
      `Read for about ${h.n || 10} minutes. At the end of each paragraph, ask yourself: what is this paragraph doing? (Giving an example? Disagreeing? Explaining a cause?)`,
      'When you finish, write the main idea in 8 words or fewer, on paper or in your phone\'s notes. <br><b>Example.</b> An article spends ten paragraphs on how flowers look to insects. <br>Too vague: "Bees and flowers." (That\'s a topic, not an idea.) <br>Just a detail: "Some petals have dark lines near the center." <br>Good: "Flowers use ultraviolet patterns to guide bees in."',
      'Write down one word you didn\'t know and look it up.',
      more ? `Don't like this one? These are free too, no account needed: ${more}.` : 'Any free article you enjoy works too.']; },
  chk: t => t.hp && t.hp.ty === 'chk' ? [`Press <b>Start</b>. The Desmos page opens at trick ${t.hp.n}.`, 'Open the calculator (the link is at the top of that page) and type the example yourself. Don\'t paste it: you can\'t paste on test day.', `Do the same with trick ${t.hp.n + 1}.`, 'In today\'s math, look for a question where one of them works.'] : ['Press <b>Start</b>. The Math page opens at the checking routine.', 'Read the 4 checks once. You\'ll use them in today\'s math: after each answer, do the check that fits.'],
  light: t => ['Light day. Press <b>Start</b> and reread your rules and the timing checkpoints.', 'Look through your mistake log for 5 minutes. No new hard practice today.'],
  test: t => ['Use the checklist on the Test day page (press <b>Start</b>): what to bring and when to leave.', 'Eat breakfast and leave early. Read your rules once. No practice questions today.', 'In the test: never leave a question blank (there\'s no penalty for guessing), flag and move on when stuck, and use the break to eat and drink something.'],
  pack: t => ['Press <b>Start</b> for the Test day page and go through its night-before list.', 'Pack your bag tonight. Make sure your device is charged and Bluebook says your exam is set up.', 'Go to bed early. No studying tonight: rest helps more.'],
  rules: t => ['Press <b>Start</b> and read the page once, calmly. Nothing new to learn today.', 'Then look through your mistake log for 5 minutes: the causes you tagged most are the ones to watch for on test day.'],
  kit: t => ['Press <b>Start</b> for the Test day page.', 'Do the "week before" items: check your admission ticket and test center, set up the exam in Bluebook, and plan how you\'ll get there.'],
  catch: t => ['This is the most useful task you didn\'t get to on your last study day. Do it the same way you would have then.', 'Ticking it also ticks the original on your calendar.', 'Don\'t want it back? Press <b>Skip or move</b>.'],
  dressm: t => STEPS.modm(t),
  full: t => /Princeton/.test(t.text) ? ['<b>Open</b> takes you to The Princeton Review\'s free practice test page. You\'ll make a free account to take it.', planTime() + ' in one sitting, phone in another room. It\'s an extra test, not official, so its score is only a rough guide.', 'Afterwards, read the explanation for every miss and add your misses on <b>Log a test → Other full test</b> so they come back here as practice.']
    : /Question Bank/.test(t.text) ? [QB_INTRO, `Reading and Writing: choose <b>Test: Reading and Writing</b>, all domains, <b>Hard</b>. Do 27 questions with a ${St.modMin('RW')}-minute timer (your phone's timer is fine). Then 27 more, another ${St.modMin('RW')} minutes.`, `Take a ${St.breaks().mid}-minute break.`, `Math: choose <b>Test: Math</b>, all domains, <b>Hard</b>. Do 22 questions in ${St.modMin('Math')} minutes, then 22 more in ${St.modMin('Math')} minutes. Use desmos.com/calculator.`, 'Count your misses, review each one, and add them on <b>Log a test → Question Bank set</b>.']
    : t.launch && /^(mock|module)/.test(t.launch) ? [planTime() + ', phone in another room.', 'Press <b>Start</b> and take it in one sitting, with the break between sections, like test day.', 'At the end, read the explanation for every miss and every guess the same day.'] : t.ext ? [planTime() + ' at the same time of day as your real test (usually the morning).', 'Open the <b>Bluebook</b> app (download it from College Board if you don\'t have it; it\'s free) and sign in with your College Board account.', `Choose <b>Practice and Prepare → Full-Length Practice</b> and pick the test named in this task. Phone in another room. Take the ${St.breaks().mid}-minute break between the sections, like on test day.`, 'When you finish, your score appears in Bluebook and on My Practice.', 'Then do the next tasks: review it, and log it here.'] : [planTime() + ', phone in another room.', 'Press <b>Start</b> and take it in one sitting with the break between sections, like test day.', 'When you finish, review every miss the same day.'],
  dress: t => STEPS.full(t),
  review: t => t.ext ? ['<b>Open</b> takes you to My Practice. Sign in with the same College Board account you used in Bluebook.', 'Open this test and press <b>Score Details</b>. It lists every question: your answer, the right answer, and a <b>Review</b> button.', 'For every question you missed, press Review and read the explanation. Ask: why did the wrong answer look right?', 'Write down the question numbers you missed. The next task logs them here (it takes 2 minutes).'] : ['Open your mistake log and go through every miss from the test.', 'For each, write one sentence: why the wrong answer looked right. Tag a cause.'],
  dressrev: t => STEPS.review(t),
  score: t => t.launch && t.launch.startsWith('log') ? ['Press <b>Start</b>. The Log a test page opens with this test picked.', 'Type your two section scores (from Bluebook or My Practice).', 'Tap the numbers of the questions you missed, module by module, exactly as Score Details shows them. For Reading and Writing, the site fills in the skill for you. For Math, pick the topic (My Practice shows it), or leave "Not sure which topic".', 'Press <b>Save</b>. Every miss now comes back as new practice, and your plan adjusts.'] : ['Press <b>Start</b> to see the score on the Scores page.'],
  oth: t => { const h = t.hp || {}; const nm = h.name || ({ bookm: 'your math book', bookr: 'your Reading and Writing book', bookb: 'your prep book', class: 'your class', tutor: 'your tutor', app: 'your other app or site', other: 'your other material' })[h.type] || 'your other material';
    if (h.type === 'tutor') return ['Use this time for your tutor session or the homework your tutor gave you.', 'Before each session, send your tutor a fresh progress link: <a href="#/share">Share with your tutor</a>. They\'ll see your misses and your plan.', 'Tick this when you\'re done.'];
    if (h.type === 'class') return [`Use this time for ${nm}: do what it assigns.`, 'No homework today? Spend the time on the site\'s practice instead (Practice → your weakest skill).', 'Tick this when you\'re done.'];
    if (h.type === 'app') return [`Spend the time in ${nm}, on ${h.focus ? SH(h.focus) : 'your weakest skill'} if it lets you choose.`, 'If it has official-style questions you miss, add them on <b>Log a test → Question Bank set</b> (tap + per skill) so they come back here as practice.', 'Tick this when you\'re done.'];
    return [`Open ${nm} to the chapter on <b>${h.focus ? SH(h.focus) : 'your weakest area'}</b> (look it up in the table of contents). That\'s your weakest area right now, from your results here.`,
      'Read the lesson part. Try each worked example yourself before reading its solution.', 'Do the chapter\'s practice questions. Check your answers and, for each miss, write one line about why in the margin.',
      'Save the book\'s full-length practice tests for later: use your free Bluebook tests first, since they match the real test best.', 'Tick this when you\'re done.']; }
};
/* Why each task is built the way it is: the questions a student would actually ask. Shown under the steps. [question, answer] */
const WHY_THIS = {
  read: [['Why only 8 words?', 'Because the SAT asks "what is the main idea?" and gives you four long answers. Three of them are details, or go a little too far. If you can say the point in 8 words, you already know the answer before you look, and the wrong ones stop being tempting. With a longer limit it\'s easy to retell the whole article without ever deciding what it\'s about.'],
    ['Why real articles, not SAT passages?', 'SAT passages come from the same kinds of writing: science, history, social studies, older fiction. Reading full pieces makes the short ones feel easy, and saves the real questions for practice.'],
    ['Why one new word?', 'One word a day that you met in a real sentence sticks. Ten from a list usually don\'t.']],
  weakrw: [['Why these skills?', 'The site looks at what you miss, how often each skill shows up on the real test, and what you practiced this week. Weak skills come up most, but every skill gets a turn.'], ['Why check after each question?', 'Your thinking is still fresh, so you can see exactly where it went wrong. After a whole set, you\'ve forgotten why you picked an answer.']],
  weakm: [['Why these topics?', 'Algebra and advanced math are about 70% of the real math section, so they come up most. Your weaker areas get extra turns.'], ['Why check after each question?', 'If you use the wrong method, you want to find out after one question, not after ten.']],
  skill: [['Why one question type at a time?', 'Each type has its own method. Doing several in a row turns the method into a habit. Mixed practice comes later, in the timed sets.']],
  sec: [['Why so much grammar?', 'It\'s about a quarter of Reading and Writing, and it comes from a short list of rules. No other part of the test improves this fast.'], ['Why not trust my ear?', 'The test picks sentences where the wrong answer sounds fine. The rule works even when it sounds strange.']],
  trn: [['Why pair transitions with notes questions?', 'They sit together at the end of every module, they\'re quick, and both come down to asking "what is this sentence supposed to do?"']],
  wic: [['Why say my own word first?', 'All four choices are real words that sound good in the sentence. If you look first, one of them talks you into it. Your own simple word keeps you honest.'], ['Why so many of these?', 'It\'s the most common question type in Reading and Writing, and the first few questions of every module.']],
  vocab: [['Why guess instead of reading a list?', 'Pulling a word out of memory, even when you get it wrong, makes it stick far better than rereading it.']],
  cb: [['Why a new question instead of the one I missed?', 'You\'d remember the answer, not the method. A new question that tests the same thing shows whether you really fixed it.'], ['Why wait 3 days for the second one?', 'Getting it right five minutes later proves nothing. Getting it right days later means you learned it.']],
  qb: [['Why leave this site?', 'The Question Bank holds real questions written by College Board, the people who make the SAT. Nothing here or anywhere else is closer to the real thing.'], ['Why this difficulty?', 'It matches your level for this skill today. Too easy teaches nothing, too hard is guessing. When your results go up, the plan asks for harder ones.']],
  qbm: [['Why leave this site?', 'The Question Bank holds real questions written by College Board, the people who make the SAT. Nothing here or anywhere else is closer to the real thing.'], ['Why this difficulty?', 'It matches your level for this topic today. When your results go up, the plan asks for harder ones.']],
  qbg: [['Why official grammar questions too?', 'You\'ll see that the same handful of rules comes back again and again. Once you notice that, these become free points.']],
  khan: [['Why a video before practice?', 'Practice only helps if you know a method to practice. If a topic is new, ten minutes of teaching saves an hour of guessing.'], ['Why pause and try it first?', 'Watching someone solve a problem feels like learning, but trying it yourself is what shows you what you don\'t know.']],
  khan2: [['Why a lesson before practice?', 'Each question type has a method. Practicing without it just repeats the same mistakes faster.']],
  khanch: [['Why the hardest ones?', 'Above 1400, your missing points are almost all on the hardest questions of module 2. Easier practice won\'t get them back.']],
  lesson: [['Why so short?', 'One idea at a time is easier to remember, and it leaves time to use it right away in the next task.'], ['Why tap instead of read?', 'You find out what you misunderstood on the spot. Reading lets you nod along.']],
  gl: [['Why one rule a day?', 'Rules get mixed up when you learn five at once. One rule plus its drill is enough for a day.']],
  log: [['Why write the reason myself?', 'The explanation tells you why the right answer is right. Only you know why the wrong one looked good, and that\'s the habit that will cost you again.'], ['Why tag a cause?', 'After a few weeks the tags show a pattern. "I misread" and "I don\'t know the rule" need completely different practice.']],
  modrw: [['Why 27 questions in 32 minutes?', 'That\'s exactly one module of the real test: about 71 seconds a question. Your sense of pace only builds at full length.'], ['Why skip after 1:30?', 'Every question is worth about the same. Two minutes lost on a hard one can cost you two easy ones at the end.']],
  modm: [['Why 22 questions in 35 minutes?', 'That\'s exactly one module of the real test: about 95 seconds a question.'], ['Why check answers if I\'m against the clock?', 'At higher scores, most lost math points are slips on questions you knew how to do. Ten seconds of checking is worth more than one more hard question.']],
  weak: [['Why timed?', 'Getting it right slowly is step one. This is step two: the same skills at test speed.'], ['Why no explanations until the end?', 'That\'s how test day feels. You need practice moving on without knowing whether you were right.']],
  m: [['Why timed and mixed?', 'On the real test nobody tells you which topic is coming. Spotting the type quickly is a skill of its own.']],
  basicm: [['Why such simple questions?', 'A lot of missed SAT math is really a missed fraction or minus sign inside a longer problem. When these are automatic, the harder steps get easier too.']],
  bas: [['Why go back to basics?', 'SAT questions stack several small skills. If one is shaky, the whole question falls. This is the fastest way up from a low score.']],
  chk: [['Why type a trick instead of just reading it?', 'Knowing a trick exists doesn\'t save time. Typing it without thinking does, and that only comes from doing it.'], ['Why reread the checking routine?', 'Checking only works if it\'s automatic. Seeing it right before math keeps it in your head while you work.']],
  full: [['Why a whole test in one sitting?', 'Your focus drops in the second hour. The only way to train that is to sit through it.'], ['Why not one every day?', 'There are only a few official tests, and a test measures you more than it teaches you. The days in between are where you improve.']],
  dress: [['Why the same time of day?', 'Your brain works differently at 8 am. You want test day to feel like something you\'ve already done.'], ['Why 4 days before?', 'Close enough to stay sharp, far enough to rest and fix one or two things.']],
  review: [['Why the same day?', 'You still remember what you were thinking when you picked each answer. By next week you won\'t.'], ['Why 40 minutes for this?', 'The test shows you where the points are. This is where you pick them up.']],
  score: [['Why tap question numbers?', 'In Reading and Writing, the number tells the site which skill it probably was. In Math you pick the topic. Either way, your next days can work on exactly those.']],
  read10: [],
  test: [['Why no practice this morning?', 'Nothing you learn today will change your score, but arriving tired or rattled can. Eat, leave early, and trust the work you\'ve done.']],
  rules: [['Why no new questions?', 'New practice this late mostly adds stress. Seeing your own rules once more is what you\'ll actually use.']],
  pack: [['Why tonight?', 'So the only thing you do tomorrow morning is eat, leave early and sit down calm.']],
  kit: [['Why a week early?', 'Ticket, device and exam setup problems are easy to fix this week and impossible to fix on the morning of the test.']],
  oth: [['Why is this on the list?', 'You told the plan you use it. Giving it its own time keeps it from doubling up with what you do here.']],
  catch: [['Why did this come back?', 'You left it unticked, and it was the task most worth your time. Everything else from that day is let go, so you never have a pile to clear.'], ['How do I stop tasks coming back?', 'Skip them on purpose with "Skip or move". A skipped task never returns.']],
  light: [['Why a light day?', 'You remember more when hard days are followed by easy ones.']]
};
WHY_THIS.dressm = WHY_THIS.dress; WHY_THIS.dressrev = WHY_THIS.review; delete WHY_THIS.read10;
function reasons(t){ const ty = typeOf(t), w = WHY_THIS[ty] || []; return ty === 'chk' ? [w[t.hp && t.hp.n ? 0 : 1]] : w; }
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
window.HowTo = { steps, typeOf, reasons, WHY_THIS };
})();
