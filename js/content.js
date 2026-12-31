/* content.js — the guide. Every page is a function that returns HTML.
   Written for anyone from a first-timer to someone chasing 1600. No personal data, no College Board questions. */
(function(){
'use strict';
const S = window.SAT;
const esc = S.esc;
const ext = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const LINKS = {
  bluebook: 'https://bluebook.collegeboard.org/',
  practiceTests: 'https://satsuite.collegeboard.org/practice/practice-tests',
  qb: 'https://satsuitequestionbank.collegeboard.org/',
  khanGRMath: 'https://www.khanacademy.org/test-prep/get-ready-for-sat-prep-math',
  khan: 'https://www.khanacademy.org/test-prep/digital-sat',
  khanAlg: 'https://www.khanacademy.org/math/algebra',
  dates: 'https://satsuite.collegeboard.org/sat/dates-deadlines',
  bring: 'https://satsuite.collegeboard.org/sat/what-to-bring-do',
  bluebookDownload: 'https://bluebook.collegeboard.org/students/download-bluebook',
  mypractice: 'https://mypractice.collegeboard.org/',
  mypractice101: 'https://satsuite.collegeboard.org/practice/my-practice-101',
  studentScores: 'https://studentscores.collegeboard.org/',
  paperTests: 'https://satsuite.collegeboard.org/practice/practice-tests/paper',
  scoreDates: 'https://satsuite.collegeboard.org/scores/score-release-dates',
  sendScores: 'https://satsuite.collegeboard.org/scores/sending-sat-scores',
  understandScores: 'https://satsuite.collegeboard.org/scores/what-scores-mean',
  feeWaivers: 'https://satsuite.collegeboard.org/sat/registration/fee-waivers',
  accommodations: 'https://satsuite.collegeboard.org/sat/accommodations',
  register: 'https://satsuite.collegeboard.org/sat/registration',
  scores: 'https://satsuite.collegeboard.org/scores',
  desmos: 'https://www.desmos.com/testing/cb-digital-sat/graphing',
  princeton: 'https://www.princetonreview.com/college/free-sat-practice-test',
  aniko: 'https://aniko.ai',
  ti: 'https://testinnovators.com/sat/',
  uworld: 'https://collegeprep.uworld.com/sat/',
  nm: 'https://www.nationalmerit.org/'
};

/* Bluebook's full-length SAT practice tests (checked on College Board's site, Dec 2026): Practice Tests 4–11.
   The same 8 tests are also offered as paper PDFs. If College Board adds or retires tests, change this list. */
const BLUEBOOK_TESTS = [4, 5, 6, 7, 8, 9, 10, 11];
const BLUEBOOK_CHECKED = 'December 2026';

/* Every official College Board page a student needs, in plain words. Shown on the Official links page and in search. */
const OFFICIAL = [
  ['Practice', [
    ['bluebookDownload', 'Download Bluebook', 'The free app for the real test and the official full-length practice tests (Practice Tests 4–11).'],
    ['mypractice', 'My Practice: your practice test scores', 'After a Bluebook practice test, sign in here (same account as Bluebook) to see your score, every question you missed with explanations, and Tailored Practice.'],
    ['mypractice101', 'How My Practice works', 'College Board\'s short guide to My Practice: score details, reviewing questions, Tailored Practice.'],
    ['qb', 'Student Question Bank', 'Thousands of official questions you can filter by skill and difficulty. Tick "Exclude active questions" to keep practice tests fresh.'],
    ['khan', 'Khan Academy Digital SAT', 'Free official lessons and practice, made with College Board.'],
    ['practiceTests', 'All official practice tests', 'College Board\'s page listing the Bluebook practice tests and test previews.'],
    ['paperTests', 'Paper (PDF) practice tests', 'The same Practice Tests 4–11 as printable PDFs. Not adaptive, so Bluebook is better when you can use it.']
  ]],
  ['Register and test day', [
    ['register', 'Register for the SAT', 'Sign up for a test date and test center with your College Board account.'],
    ['dates', 'Test dates and deadlines', 'Every official date, with the registration and late-registration deadlines.'],
    ['feeWaivers', 'Fee waivers', 'If you qualify, you can take the SAT for free (and get free score sends).'],
    ['accommodations', 'Accommodations', 'Extra time and other accommodations for students with a documented disability. Apply early.'],
    ['bring', 'What to bring on test day', 'Your admission ticket, photo ID, charged device with Bluebook set up, and the rules.']
  ]],
  ['Your real SAT scores', [
    ['studentScores', 'Student Score Reports: your official scores', 'Where your real SAT and PSAT scores appear. Sign in with your College Board account.'],
    ['scoreDates', 'Score release dates', 'When scores from each test date come out.'],
    ['understandScores', 'Understanding your score report', 'What your section scores, percentiles and score ranges mean.'],
    ['sendScores', 'Send scores to colleges', 'How to send your scores, and the free score sends you get when you register.']
  ]]
];
function officialPage(){
  return `<section class="page narrow"><h1>Official SAT links</h1>
  <p class="lede">Every College Board page you need, in one place: practice tests, your practice scores, registration, and your real scores. All free. This site isn't College Board; these links go to College Board's own sites.</p>
  <div class="callout"><b>Practice test score vs. real score.</b> Scores from Bluebook <i>practice</i> tests are in <b>My Practice</b>. Scores from the <i>real</i> SAT or PSAT are in <b>Student Score Reports</b>. Log both on this site's <a href="#/scores">Scores page</a> to see your trend.</div>
  ${OFFICIAL.map(([group, items]) => `<h2>${esc(group)}</h2><div class="olinks">${items.map(([k, t, d]) => `<a class="olink" href="${LINKS[k]}" target="_blank" rel="noopener"><b>${esc(t)} <span aria-hidden="true">↗</span></b><span>${esc(d)}</span><small>${esc(LINKS[k].replace(/^https?:\/\//, '').replace(/\/$/, ''))}</small></a>`).join('')}</div>`).join('')}
  <p class="muted small">Links checked ${BLUEBOOK_CHECKED}. If one moves, search College Board's site for its name.</p></section>`;
}

function basics(){
  const sec = (id, title, body, ex, tryq, tryA, launch, btn) => `<details class="pb bsec" id="b-${id}"><summary><b>${title}</b></summary>
${body}
<div class="callout"><b>Example.</b> ${ex}</div>
<details class="btry"><summary><b>Try one:</b> ${tryq} <span class="muted small">(tap to see the answer)</span></summary><p>${tryA}</p></details>
<p><button class="btn sm pri" data-launch="${launch}">${btn}</button></p></details>`;
  const M = h => h.replace(/\$([^$<]+)\$/g, (m, x) => '<span class="math">' + window.SAT.tex(x) + '</span>');   // this page's math, drawn like question math
  return wrap('basics', 'Basics', M(`
<p class="lede">This page is for anyone who finds the SAT hard right now, including students scoring under 800, students who haven't done math in a while, and anyone who just wants the basics explained slowly. Every SAT question is built on a few simple skills. Get these solid and the SAT questions start to make sense.</p>
<h2>How to use this page</h2>
<ol class="steps">
<li><b>Do one section a day,</b> in order. Each takes about 10 minutes to read, then about 10 minutes of practice. Your study plan (if you pick "Under 800" when you make it) gives you the right section each day.</li>
<li><b>Read the short lesson and the example.</b> Then cover the answer and try the "Try one" question yourself before you tap it.</li>
<li><b>Press the practice button.</b> The questions are easy on purpose. Read the explanation after each one, even when you get it right.</li>
<li><b>When to move on:</b> when you get 8 out of 10 right in a section's practice on two different days, go to the next section. Getting fewer? Reread the lesson tomorrow and practice again. That's normal, not a problem.</li>
</ol>
<div class="callout"><b>One rule that helps right away:</b> never leave a question blank on the SAT. There's no penalty for a wrong answer, so a guess can only help. On a multiple-choice question with no idea, pick any letter.</div>
<h2>Math basics</h2>
${sec('fractions', 'Fractions', `<p>A fraction is a division. $\\frac{3}{4}$ means 3 divided by 4. The top number is the <b>numerator</b>, the bottom is the <b>denominator</b>.</p>
<ul><li><b>Adding or subtracting:</b> the bottoms must match first. Rewrite both fractions with the same bottom, then add or subtract only the tops.</li>
<li><b>Multiplying:</b> top times top, bottom times bottom. No matching needed.</li>
<li><b>Dividing:</b> keep the first fraction, flip the second, then multiply.</li>
<li><b>Simplifying:</b> divide the top and bottom by the same number. $\\frac{6}{8} = \\frac{3}{4}$ (both divided by 2).</li></ul>`,
`$\\frac{1}{2} + \\frac{1}{3}$: both 2 and 3 go into 6, so $\\frac{1}{2} = \\frac{3}{6}$ and $\\frac{1}{3} = \\frac{2}{6}$. Add the tops: $\\frac{3 + 2}{6} = \\frac{5}{6}$. (Not $\\frac{2}{5}$: never add the bottoms.)`,
`$\\frac{2}{3} \\times \\frac{3}{4}$`, `$\\frac{2 \\times 3}{3 \\times 4} = \\frac{6}{12} = \\frac{1}{2}$.`, 'gen:fracop:10', '10 fraction questions')}
${sec('negatives', 'Negative numbers', `<p>Picture a number line: negative numbers are to the left of 0. Adding moves right, subtracting moves left.</p>
<ul><li>$-3 + 5 = 2$ (start at $-3$, move 5 right).</li>
<li>$-3 - 5 = -8$ (start at $-3$, move 5 more left).</li>
<li><b>Subtracting a negative is adding:</b> $4 - (-6) = 4 + 6 = 10$.</li>
<li><b>Multiplying and dividing:</b> two negatives make a positive; one negative makes a negative. $(-2)(-7) = 14$, $(-2)(7) = -14$, $-12 \\div 3 = -4$.</li></ul>`,
`$-9 - (-4)$: subtracting $-4$ is the same as adding 4, so it's $-9 + 4 = -5$.`,
`$(-6) \\times (-3)$`, `$18$. Two negatives make a positive.`, 'gen:negops:10', '10 negative-number questions')}
${sec('order', 'Order of operations', `<p>When an expression has several steps, do them in this order:</p>
<ol><li><b>Parentheses</b> first.</li><li><b>Exponents</b> (like $5^{2} = 25$).</li><li><b>Multiply and divide</b>, left to right.</li><li><b>Add and subtract</b>, left to right.</li></ol>
<p>Some students remember it as PEMDAS. Multiplying doesn't always come before dividing: they share a step, so go left to right.</p>`,
`$3 + 4 \\times 2$: multiply first, $4 \\times 2 = 8$, then $3 + 8 = 11$. (Going left to right would give 14, which is wrong.)`,
`$(6 - 2) \\times 3 + 1$`, `Parentheses: $6 - 2 = 4$. Multiply: $4 \\times 3 = 12$. Add: $12 + 1 = 13$.`, 'gen:orderops:10', '10 order-of-operations questions')}
${sec('percents', 'Decimals and percents', `<p><b>Percent means "out of 100".</b> 35% means 35 out of 100, which is $0.35$ as a decimal.</p>
<ul><li><b>Percent to decimal:</b> move the decimal point 2 places left. $7\\% = 0.07$.</li>
<li><b>Percent of a number:</b> change the percent to a decimal and multiply. 20% of 50 is $0.2 \\times 50 = 10$.</li>
<li><b>"What percent is A of B?":</b> divide A by B, then multiply by 100. 15 out of 60 is $15 \\div 60 = 0.25$, so 25%.</li>
<li><b>Fraction to decimal:</b> divide the top by the bottom. $\\frac{3}{8} = 3 \\div 8 = 0.375$. The calculator is allowed on all of SAT Math.</li>
<li><b>Multiplying decimals:</b> multiply without the points, then put the point back. Count the digits after the points in the question: that's how many go after the point in the answer. $0.3 \\times 0.2 = 0.06$.</li></ul>`,
`25% of 80: $0.25 \\times 80 = 20$. (Shortcut: 25% is a quarter, and a quarter of 80 is 20.)`,
`What is 10% of 350?`, `$35$. For 10%, move the decimal point one place left.`, 'gen:pctbasic,decfrac:10', '10 decimal and percent questions')}
${sec('equations', 'Solving equations', `<p>An equation is a balance: both sides are equal. To find $x$, undo whatever is being done to it, and do the same thing to <b>both sides</b>.</p>
<ul><li>$x + 7 = 12$: 7 is added, so subtract 7 from both sides. $x = 5$.</li>
<li>$4x = 28$: $x$ is multiplied by 4, so divide both sides by 4. $x = 7$.</li>
<li>$\\frac{x}{3} = 6$: $x$ is divided by 3, so multiply both sides by 3. $x = 18$.</li>
<li><b>Two steps,</b> like $2x + 3 = 11$: undo the adding first (subtract 3: $2x = 8$), then the multiplying (divide by 2: $x = 4$).</li></ul>
<p><b>Always check:</b> put your answer back in. $2(4) + 3 = 11$ ✓</p>`,
`$5x - 4 = 21$: add 4 to both sides, $5x = 25$; divide both sides by 5, $x = 5$. Check: $5(5) - 4 = 21$ ✓`,
`$3x + 2 = 20$`, `Subtract 2: $3x = 18$. Divide by 3: $x = 6$. Check: $3(6) + 2 = 20$ ✓`, 'gen:onestep,lin1:10', '10 equation questions')}
${sec('tables', 'Tables, averages and rates', `<p>Many SAT questions give you a table or a short story with numbers.</p>
<ul><li><b>Reading a table:</b> find the row and the column the question names, and put your finger where they meet. Read the titles and the units first.</li>
<li><b>Average (mean):</b> add all the numbers, then divide by how many numbers there are. The average of 4, 6 and 11 is $21 \\div 3 = 7$.</li>
<li><b>Rates:</b> "per" means divide. 120 miles in 3 hours is $120 \\div 3 = 40$ miles per hour.</li>
<li><b>Ratios:</b> 2 to 3 means for every 2 of one thing there are 3 of the other. If there are 10 of the first, there are 15 of the second (both multiplied by 5).</li></ul>`,
`A car uses 3 gallons of gas to go 90 miles. How far can it go on 5 gallons? $90 \\div 3 = 30$ miles per gallon, and $30 \\times 5 = 150$ miles.`,
`What is the average of 8, 10 and 15?`, `Add: $8 + 10 + 15 = 33$. Divide by 3: $11$.`, 'gen:mean1,ratio1,conv1:10', '10 table, average and rate questions')}
<h2>Reading and Writing basics</h2>
${sec('sentences', 'Sentences and punctuation', `<p>A <b>complete sentence</b> needs a subject (who or what) and a verb (what it does), and it makes sense on its own. "The museum opened in 1990." is complete. "When the museum opened." is not: it leaves you waiting.</p>
<ul><li><b>Period or semicolon (;)</b>: a complete sentence on <b>both</b> sides. "It rained; the game was canceled."</li>
<li><b>Comma alone</b> can't join two complete sentences. Add a joining word: "It rained, so the game was canceled."</li>
<li><b>Colon (:)</b>: a complete sentence before it, then a list or an explanation. "She packed one thing: a camera."</li>
<li><b>Verbs match their subject.</b> One thing takes "is/has/runs"; more than one takes "are/have/run". Find the real subject: "The <u>box</u> of old letters <b>is</b> heavy" (the box is, not the letters).</li></ul>
<p>The Grammar Lab has all 18 rules with examples when you're ready for more.</p>`,
`"The bridge was old___ engineers said it was still safe." A complete sentence is on both sides, so you need a period, a semicolon, or a comma plus a joining word like "but". A comma alone is wrong.`,
`Which is correct? "The list of names (is / are) on the door."`, `"is". The subject is "list" (one list), not "names".`, 'gym:RW:Standard English Conventions:10:check', '10 punctuation and grammar questions')}
${sec('reading', 'Finding the main idea', `<p>Most reading questions ask what a passage is mostly about, or what it shows. Here's a way to find the main idea of any short passage:</p>
<ol><li><b>Read the whole passage once</b>, without stopping to reread.</li>
<li><b>Ask: who or what is it about?</b> That's the topic.</li>
<li><b>Ask: what does it say about them?</b> Look for words like <i>but, however, actually, found that</i>: the important point often comes after them.</li>
<li><b>Say it in 8 words or fewer,</b> in your own words, before you look at the answer choices.</li>
<li><b>Pick the choice closest to what you said.</b> Wrong choices are often true details that are too small, or ideas the passage never says.</li></ol>`,
`Passage: "Many people think bats are blind. In fact, most bats can see, and some see colors. They use sound to hunt in the dark, but their eyes help them travel long distances." In 8 words: "Bats aren't blind; their eyes help them travel."`,
`A passage says: "Old maps show the river once ran a mile east of where it is today. Floods slowly moved it west." What's the main idea, in a few words?`, `Something like: "The river has moved west over time, because of floods."`, 'gym:RW:Central Ideas and Details:10:check', '10 main idea questions')}
<h2>Want more help with the basics?</h2>
<ul>
<li><a href="${LINKS.khanGRMath}" target="_blank" rel="noopener">Khan Academy: Get Ready for SAT Prep: Math ↗</a> is free and made for students who find SAT math too hard right now (Khan Academy suggests it for math scores below 500). Watch a video, try its practice, take the unit quiz.</li>
<li>On <a href="${LINKS.khan}" target="_blank" rel="noopener">Khan Academy's Digital SAT page ↗</a> there's also a <b>Get Ready for SAT Prep: Reading and Writing</b> course for the reading basics.</li>
<li><b>Read something every day,</b> even 10 minutes: a news or science article, or a short story. Then say the main idea in 8 words. Over a few months, this is what grows Reading and Writing scores the most.</li>
</ul>
<p class="muted">When the practice here feels easy (8 of 10 right in most sections), move on to the <a href="#/learn/rw">Reading and Writing</a> and <a href="#/learn/math">Math</a> pages.</p>`));
}

/* ---------- the hub ---------- */
const PAGES = [
  ['start', 'Start here', 'Pick your level and build a plan that fits your test date.', 'compass'],
  ['test', 'The Digital SAT in 5 minutes', 'Sections, timing, adaptive modules, scoring and the tools you get.', 'clock'],
  ['lessons', 'Interactive lessons', 'Tap through one idea at a time: find the verb, fix the comma, solve the equation, move the graph.', 'spark'],
  ['method', 'How to study', 'The loop that actually raises scores: test, review, rules, targeted practice.', 'loop'],
  ['plan', 'How your plan works', 'Why each task is there, how it picks the difficulty, how it splits math and reading, and where to read for free.', 'compass'],
  ['basics', 'Basics', 'Start here if the SAT feels hard: fractions, negatives, percents, equations, sentences and main ideas, slowly.', 'seed'],
  ['rw', 'Reading and Writing', 'Eight rules and a playbook for every question type, in test order.', 'book'],
  ['grammar', 'Grammar Lab', '18 rules with examples you can tap and quick drills.', 'pen'],
  ['math', 'Math', 'The checking routine, module strategy, and the topics to know cold.', 'sigma'],
  ['desmos', 'Desmos and shortcuts', 'The calculator solves most of the math section for you. What to type for each kind of question, plus the fast way through every reading question.', 'spark'],
  ['timing', 'Timing and pacing', 'The bail rule and where you should be at each point in a module.', 'timer'],
  ['vocab', 'Vocabulary', 'How to beat hard words without memorizing a dictionary.', 'abc'],
  ['testday', 'Test day', 'A checklist for the week before, the night before, the morning and during.', 'check'],
  ['psat', 'PSAT and National Merit', 'Why the junior-year PSAT matters and how the Selection Index works.', 'medal'],
  ['retake', 'Retakes and when to stop', 'Score ranges, superscoring, and good reasons to stop or try again.', 'repeat'],
  ['ai', 'Studying with AI', 'How to use AI as a tutor without letting it think for you. Copy-paste prompts.', 'spark'],
  ['resources', 'Resources, ranked', 'What to use first, what to pay for (if anything) and what to skip.', 'list'],
  ['dates', 'Test dates', 'Upcoming SAT dates and registration deadlines.', 'cal'],
  ['faq', 'FAQ', 'Answers about this site, your plan, moving tasks, your data and the SAT, plus what every word here means.', 'q']
];
function hub(){
  return `<section class="page"><h1>Learn</h1><p class="lede">Everything you need to know about the Digital SAT, in the order you'll need it. New here? Start with the first two. If the SAT feels hard right now, start with <a href="#/learn/basics">Basics</a>.</p>
  <div class="cards">${PAGES.map(([id, t, d, ic]) => `<a class="card link" href="#/learn/${id}"><span class="ic ic-${ic}" aria-hidden="true"></span><h3>${t}</h3><p>${d}</p></a>`).join('')}</div></section>`;
}
const nextLink = id => { const i = PAGES.findIndex(p => p[0] === id); const n = PAGES[i + 1]; return n ? `<a class="next" href="#/learn/${n[0]}">Next: ${n[1]} →</a>` : ''; };
const wrap = (id, title, html) => `<article class="page prose"><a class="crumb" href="#/learn">← Learn</a><h1>${title}</h1>${html}${nextLink(id)}</article>`;

/* ---------- pages ---------- */
function test(){
  return wrap('test', 'The Digital SAT in 5 minutes', `
<p class="lede">The SAT is taken on a laptop or tablet in College Board's Bluebook app. It's about 2 hours 14 minutes of testing, with one 10-minute break. (Approved for extra time or breaks? <a href="#/accommodations">See your exact times</a>.)</p>
<div class="table-wrap"><table class="t"><thead><tr><th>Section</th><th>Modules</th><th>Questions</th><th>Time</th></tr></thead><tbody>
<tr><td>Reading and Writing</td><td>2</td><td>27 per module</td><td>32 min per module</td></tr>
<tr><td colspan="4" class="muted">10-minute break</td></tr>
<tr><td>Math</td><td>2</td><td>22 per module</td><td>35 min per module</td></tr></tbody></table></div>
<h2>It's adaptive, by module</h2>
<p>Everyone gets a mixed-difficulty <b>module 1</b>. How you do on it decides whether <b>module 2</b> is the harder or the easier version. Only the harder module 2 can lead to the top scores, so a hard module 2 is good news: it usually means module 1 went well. You can move back and forth freely <i>inside</i> a module, but once a module ends you can't go back to it.</p>
<h2>Scoring</h2>
<ul><li>Each section is scored 200–800, so the total is 400–1600.</li>
<li>Harder questions are worth more than easier ones, and there's <b>no penalty for guessing</b>. Never leave a question blank.</li>
<li>Scores usually come out a couple of weeks after test day. Your report also shows a score range, because a single sitting isn't perfectly precise.</li></ul>
<h2>What's on Reading and Writing</h2>
<p>Every question is a short passage (sometimes two, or a table or graph) with one question. Questions come in the same order in every module:</p>
<ol><li><b>Craft and Structure:</b> words in context, text structure and purpose, cross-text connections.</li>
<li><b>Information and Ideas:</b> central ideas, command of evidence (text and data), inferences.</li>
<li><b>Standard English Conventions:</b> punctuation (boundaries) and grammar (form, structure and sense).</li>
<li><b>Expression of Ideas:</b> transitions and notes questions (rhetorical synthesis).</li></ol>
<p>Within each type, questions go from easier to harder.</p>
<h2>What's on Math</h2>
<p>About 35% algebra, 35% advanced math (quadratics, exponentials, functions), 15% problem-solving and data analysis, and 15% geometry and trigonometry. About a quarter of questions have no choices: you type the answer. You get a built-in <b>Desmos graphing calculator</b> and a <b>reference sheet</b> of formulas for the whole section.</p>
<h2>Tools in Bluebook</h2>
<p>A countdown clock you can hide, Mark for Review, an answer eliminator (strike out choices), a highlighter and notes for passages, and a question navigator. This site's practice screen copies that layout so test day feels familiar.</p>
<div class="callout"><b>Practice for real:</b> download ${ext(LINKS.bluebook, 'Bluebook')} and take its full practice tests. They're free, adaptive and scored exactly like the real test. They're the best predictor of your score you'll find anywhere.</div>`);
}
function method(){
  return wrap('method', 'How to study', `
<p class="lede">Most students study by taking test after test. Their score measures them, but it doesn't move. The score moves when you review your mistakes and fix the reasons behind them.</p>
<h2>The loop</h2>
<ol class="steps">
<li><b>Take a full practice test first,</b> timed, in one sitting, before you study anything. It shows where your points are going. Don't worry about the number.</li>
<li><b>Learn every question type once.</b> Read the Reading and Writing and Math pages here, and use Khan Academy's free official course for anything that's new to you.</li>
<li><b>Review every miss before you read the explanation.</b> For each question you missed or guessed, write <i>why you picked your answer</i>. Then read the explanation, then write the rule that would have saved you.</li>
<li><b>Tag the cause.</b> Every mistake gets one tag: didn't know the word, didn't get the text, picked something the text doesn't say, got the logic or direction backwards, grammar rule, math careless or misread, math method. Add a flag if you were pressed for time.</li>
<li><b>Practice your top cause, not everything.</b> Short timed sets on that one skill: the College Board Question Bank and this site's Practice tab.</li>
<li><b>Repeated mistakes become rules.</b> If the same trap gets you twice, write it as a rule and check it every time. (Example: "a semicolon needs a full sentence on both sides.")</li>
<li><b>Redo misses as new questions, not the same ones.</b> Redoing the same question mostly tests your memory. This site brings misses back as <i>twins</i>: a new question with the same skill and trap, the next day and again a few days later.</li>
<li><b>Ration your full tests.</b> Bluebook has a limited number of full SAT practice tests (eight as of late 2026). Take one every two weeks while learning and one a week in the last month. Save one unseen test for a dress rehearsal 3–4 days before the real thing.</li></ol>
<h2>How much, and for how long</h2>
<p>About an hour a day is enough for most people if it's consistent. Three months of reviewed practice is a comfortable runway. Short focused sessions beat long ones you can't keep up.</p>
<h2>When to take it</h2>
<p>If you can, take your first SAT in the fall or spring of junior year. That leaves backup dates without touching senior year. Avoid your busiest weeks (exams, AP season). Decide your "stop score" before you test, not after (see Retakes and when to stop).</p>
<div class="callout">This site does the bookkeeping for you: misses from Practice go into <a href="#/mistakes">your mistake log</a> automatically, with a box for your reason and a cause tag, and they come back as twins in Practice → Comebacks.</div>`);
}
/* how the plan decides everything, in plain words, with the reasons for every kind of task */
const TASK_GROUPS = [
  ['Practice on this site', [['weakrw', 'Reading and Writing practice'], ['weakm', 'Math practice'], ['skill', 'One question type at a time'], ['sec', 'Grammar set'], ['trn', 'Transitions and notes'], ['wic', 'Words in context'], ['weak', 'Timed Reading and Writing set'], ['m', 'Timed math set'], ['modrw', 'Timed Reading and Writing module'], ['modm', 'Timed math module']]],
  ['Fixing your mistakes', [['cb', 'Comebacks (twins of your misses)'], ['log', 'Mistake log']]],
  ['Official and outside practice', [['qb', 'Question Bank'], ['khan', 'Khan Academy: math'], ['khan2', 'Khan Academy: Reading and Writing'], ['khanch', 'Khan Academy: Challenge units']]],
  ['Learning the method', [['lesson', 'Interactive lessons'], ['gl', 'Grammar Lab'], ['bas', 'Basics page'], ['basicm', 'Basics practice'], ['chk', 'Desmos tricks and the checking routine']]],
  ['Slow builders', [['read', 'Reading habit (main idea in 8 words)'], ['vocab', 'Word Match']]],
  ['Full tests', [['full', 'Full practice test'], ['review', 'Reviewing the test'], ['score', 'Logging the test'], ['dress', 'Dress rehearsal']]]];
function planPage(){
  const W = window.HowTo ? window.HowTo.WHY_THIS : {}, A3 = window.App3, READS = (window.Plan && window.Plan.READS) || [], has = !!window.Store.state.plan;
  return wrap('plan', 'How your plan works', `
<p class="lede">You shouldn't have to wonder why something is on your list. Here's how the plan decides, and the reason behind every task.</p>
${has && A3 ? A3.pathCard(true) : '<div class="callout">You don\'t have a plan yet. <a href="#/check">Take the 15-minute check</a> or <a href="#/start">build one from your score</a>.</div>'}
<h2>How it picks the difficulty</h2>
<p>There are four levels: easy, easy to medium, medium to hard, and hard. Every topic has its own level, so you can be on hard punctuation and easy geometry at the same time.</p>
<ul><li><b>It starts</b> from the 15-minute check, or the level you picked.</li>
<li><b>It moves up</b> when you get most questions right at your level, or when you log a higher test score. Hard questions you get right count for more than easy ones.</li>
<li><b>It steps back</b> if a level turns out to be too much. That's normal, and it goes up again when you're ready.</li>
<li><b>Future days are a forecast.</b> The calendar shows harder questions later on because it assumes you'll improve. Each day's real list is made on that day, from your latest results.</li></ul>
<h2>How it splits your time</h2>
<p>Math and Reading and Writing are worth the same 800 points, so they get about the same time each week, and every study day has some of both. If one section is clearly weaker, it gets more, up to about 65%.</p>
<p>Inside each section, your weakest skills come up most, but every question type gets a regular turn.</p>
<h2>Why each task is there</h2>
<p>Tap one to see the reasons. On your Today page, the same answers are under <b>Why and how</b>.</p>
${TASK_GROUPS.map(([g, items]) => `<h3>${g}</h3>${items.filter(([k]) => W[k]).map(([k, t]) => `<details class="faq whyfaq" id="why-${k}"><summary>${t}</summary><dl class="whys">${W[k].map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl></details>`).join('')}`).join('')}
<h2 id="reads">Where to read for free</h2>
<p>These all publish the kind of writing the SAT uses, and all of them are free without a subscription (last checked December 2026). Some show ads or ask for donations; you can ignore those. If one ever asks you to pay, pick another.</p>
<div class="table-wrap"><table class="t"><thead><tr><th>Site</th><th>Good for</th><th>What to pick</th></tr></thead><tbody>${READS.map(r => `<tr><td class="nowrap"><a href="${r[1]}" target="_blank" rel="noopener">${esc(r[0])} ↗</a></td><td>${esc(r[3])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>
<p class="muted">Does your school or library pay for The New York Times or The Economist? Use them too, they're excellent. They're not on the list because most people would have to pay. Reuters now charges as well.</p>
<h2>When life gets in the way</h2>
<ul><li><b>Move a task:</b> press <b>Skip or move</b> under it and pick a day. Full practice tests move the same way, and take their review with them.</li>
<li><b>Skip a task on purpose:</b> same button. It doesn't count as missed, and it doesn't come back.</li>
<li><b>Can't study at all:</b> press <b>Can't study today?</b> on Today, or open any future day on <a href="#/calendar">your calendar</a>. Make the day shorter, move everything, or take it off.</li>
<li><b>Just didn't get to it:</b> leave it unticked. Only the most useful missed task comes back, on your next study day.</li>
<li><b>Took a test early, late, or a different one:</b> <a href="#/log">log it</a> with the real date, and the plan adjusts around it.</li></ul>
<h2>What it can't do</h2>
<p>It works from your answers here and the scores you log, so it can only be as good as those. It can't see your Bluebook tests by itself: <a href="#/log">log each one</a>, and the plan gets much sharper.</p>`);
}
function playbookCard(c){
  return `<details class="pb" id="pb-${c.id}"><summary><span class="pb-t">${esc(c.title)}</span>${c.where ? `<span class="pb-w">${esc(c.where)}</span>` : ''}</summary>
  <div class="pb-b">${c.tell ? `<p class="pb-tell"><b>How to spot it:</b> ${S.rich(c.tell)}</p>` : ''}${c.time ? `<p class="muted">Time: ${esc(c.time)}</p>` : ''}
  <h4>How to attack it</h4><ol>${c.steps.map(s => `<li>${S.rich(s)}</li>`).join('')}</ol>
  ${c.traps.length ? `<h4>Traps</h4><ul>${c.traps.map(s => `<li>${S.rich(s)}</li>`).join('')}</ul>` : ''}
  ${c.qb ? `<p class="muted"><b>Question Bank path:</b> ${S.rich(c.qb)}</p>` : ''}
  ${(() => { const l = window.Lessons && c.skills && c.skills[0] ? window.Lessons.forSkill(c.skills[0]) : null; return l ? `<a class="btn sm pri" href="#/lesson/${l.id}">Interactive lesson: ${esc(l.t)}</a> ` : ''; })()}${c.section === 'RW' && c.skills && c.skills[0] ? `<button class="btn sm" data-launch="gym:RW:${esc(c.skills[0])}:10:check">Practice 10 of these</button>` : ''}</div></details>`;
}
function rw(){
  const pb = window.Store.DATA.content.playbook.filter(c => c.section === 'RW');
  const main = pb.filter(c => !['whose', 'claim'].includes(c.id)), extra = pb.filter(c => ['whose', 'claim'].includes(c.id));
  return wrap('rw', 'Reading and Writing', `
<p class="lede">Two modules of 27 questions, 32 minutes each. Each question is a short passage and one question. Almost every wrong answer is wrong for a specific, learnable reason.</p>
<h2>Eight rules that save the most points</h2>
<ol class="rules">
<li><b>Predict before you peek.</b> Cover the choices. From the passage's logic and signal words (<i>but, yet, however, despite, so</i>), say your own answer in five words or fewer. Then find the match.</li>
<li><b>One bad word kills it.</b> Every part of the right answer is backed by the text. A choice that's 90% right is wrong.</li>
<li><b>Every clue counts.</b> On "most logically completes" questions, the answer has to fit every constraint, including small ones like <i>despite</i> or <i>leaves unexplained</i>.</li>
<li><b>Goal first.</b> On notes questions, underline the goal (compare, emphasize a difference, introduce to a new audience) and cut every choice that doesn't do exactly that.</li>
<li><b>Direction first.</b> On evidence questions, turn the claim into a prediction with a direction: "if this is true, X should go up." Then find the choice that matches. Picking the choice that would <i>weaken</i> the claim is a classic miss.</li>
<li><b>Grammar by rule, not by ear.</b> "Sounds right" isn't a reason. Find the main verbs, then apply the rule. (See the Grammar Lab.)</li>
<li><b>Never pick a word you know doesn't fit.</b> An unfamiliar word that might fit is a better bet than a familiar one that doesn't.</li>
<li><b>Bail at 1:30.</b> Best guess, Mark for Review, move on. One stuck question can wreck a whole module.</li></ol>
<h2>The playbook, in test order</h2>
<p>Tap a question type to open it.</p>
${main.map(playbookCard).join('')}
<h2>Two habits that fix a lot of misses</h2>
${extra.map(playbookCard).join('')}`);
}
function grammar(){
  const rules = window.Store.DATA.content.rules;
  const prog = window.Store.state.grammar;
  return wrap('grammar', 'Grammar Lab', `
<p class="lede">Grammar is the most learnable part of the test: the same few rules come up again and again. Learn each rule, tap the examples to see why they're right or wrong, then run the three-question drill.</p>
<div class="callout"><b>New to these rules?</b> Start with the <a href="#/learn/lessons">interactive grammar lessons</a>: you tap the subject, the verb and the right mark, one step at a time.</div>
<p class="muted">The example sentences are written for practice; they aren't from real tests.</p>
${rules.map((r, i) => { const p = prog[r.id]; return `<details class="gl" id="gl-${r.id}"><summary><span class="gl-n">${i + 1}</span><span class="gl-t">${S.rich(r.title)}</span><span class="gl-a">${esc(r.area || '')}</span>${p ? `<span class="pill ${p.best === r.drill.length ? 'good' : ''}">${p.best}/${r.drill.length}</span>` : ''}</summary>
<div class="gl-b"><div class="gl-rule">${S.rich(r.rule)}</div>
<h4>Examples <span class="muted">(tap one)</span></h4>
<div class="exs">${r.examples.map(x => `<button class="ex ${x.ok ? 'ok' : 'no'}" data-ex><span class="ex-s">${S.rich(x.s)}</span><span class="ex-why"><b>${x.ok ? 'Correct.' : 'Wrong.'}</b> ${S.rich(x.why)}</span></button>`).join('')}</div>
${r.trap ? `<p class="gl-trap"><b>The trap:</b> ${S.rich(r.trap)}</p>` : ''}
<h4>Drill</h4><div class="drill" data-rule="${esc(r.id)}">${r.drill.map((d, k) => `<div class="dq" data-k="${k}"><p>${S.rich(d.s)}</p><div class="dch">${d.c.map((c, j) => `<button data-dans="${'ABCD'[j]}">${S.rich(c)}</button>`).join('')}</div><p class="dwhy" hidden>${S.rich(d.why)}</p></div>`).join('')}</div></div></details>`; }).join('')}
<div class="callout">Then practice it for real: <button class="btn sm" data-launch="gym:RW:Boundaries:12:check">12 punctuation questions</button> <button class="btn sm" data-launch="gym:RW:Form, Structure, and Sense:12:check">12 grammar questions</button></div>`);
}
function math(){
  const pb = window.Store.DATA.content.playbook.filter(c => c.section === 'Math');
  return wrap('math', 'Math', `
<p class="lede">Two modules of 22 questions, 35 minutes each, with Desmos and a reference sheet built in. <b>Your first two questions, every time: what are they asking for, and can Desmos do it?</b> The <a href="#/learn/desmos">Desmos page</a> has what to type for each kind of question. For most students past the basics, the lost points aren't about not knowing the math. They come from answering a different question than the one asked, or trusting an answer without checking it.</p>
<h2>The checking routine</h2>
<ol class="rules">
<li><b>Reread the last sentence.</b> Say what the answer <i>is</i>: "the value of k", "the percent remaining", "the mass of the silicon in the second piece".</li>
<li><b>Circle condition words:</b> <i>no solution, infinitely many, exactly one, least possible, integer, positive</i>.</li>
<li><b>Check with a number other than 0 or 1.</b> Zero and one hide sign and exponent mistakes.</li>
<li><b>Test the boundary.</b> If the answer is "greater than 49", check 49 and 50.</li>
<li><b>Count unit conversions.</b> Squared units convert twice (seconds² → minutes² is ×3,600, not ×60).</li>
<li><b>A long Desmos decimal on a typed answer?</b> It's often a fraction, or a sign you read a slider instead of clicking a point. <a href="#/learn/desmos">When Desmos bites</a> shows what to do.</li>
<li><b>Clear Desmos between questions.</b> Old graphs cause wrong answers.</li></ol>
<h2>Module strategy</h2>
<ul><li><b>Module 1:</b> finish the first pass early, then re-solve every question from scratch. Extra time in module 1 doesn't carry over, so use all of it.</li>
<li><b>Module 2:</b> check each hard question right after you solve it. There's rarely time for a review pass at the end.</li>
<li><b>Bail at about 2:30</b> on a question you're stuck on, mark it, and come back.</li></ul>
<h2>Topics to know cold for the hard module</h2>
<ul>
<li><b>Discriminant:</b> b² − 4ac decides no, one or two real solutions. A line tangent to a parabola means it equals 0.</li>
<li><b>Systems:</b> no solution or infinitely many? Compare the ratios of the coefficients and constants.</li>
<li><b>Sum and product of roots:</b> for ax² + bx + c, the sum is −b/a and the product is c/a. No solving needed.</li>
<li><b>Exponential models:</b> know what the exponent's period means (t/2 means "every 2 years"), and that percent changes don't simply add (up 20% then down 20% isn't zero).</li>
<li><b>Statistics:</b> an extreme value moves the mean more than the median. Adding a constant doesn't change the standard deviation; multiplying does.</li>
<li><b>Probability:</b> "of those who…" sets the denominator.</li>
<li><b>Circles:</b> complete the square to find the center and radius. A tangent line is perpendicular to the radius.</li>
<li><b>Trig:</b> sin x° = cos(90 − x)°. Arc length is rθ and sector area is ½r²θ, with θ in radians.</li>
<li><b>Similar figures:</b> lengths scale by k, areas by k², volumes by k³.</li></ul>
<h2>Use Desmos on almost everything</h2>
<p>Learn how a question works first. Then learn to do it in Desmos, and do it that way on test day: it's faster, and it doesn't drop minus signs. Every math explanation on this site starts with the Desmos way and has the by-hand math under it. All the tricks are on <a href="#/learn/desmos">Desmos and shortcuts</a>.</p>
<h2>The math playbook</h2>
${pb.map(playbookCard).join('')}
<h2>Starting from the basics?</h2>
<p>If algebra still feels shaky, spend a few weeks on ${ext(LINKS.khanAlg, 'Khan Academy Algebra 1')} and the Easy and Medium questions in the ${ext(LINKS.qb, 'Question Bank')} alongside the practice here. If fractions, negatives or percents slow you down, start with <a href="#/learn/basics">Basics</a>. This site's math starts at your level and gets harder as you improve.</p>
<div class="callout"><button class="btn sm" data-launch="gym:Math:all:10:check">10 mixed math questions</button> <button class="btn sm" data-launch="module:Math">A timed math module (22 questions)</button></div>`);
}
/* ---- Desmos and shortcuts ----
   Every example is a real question from the generator, worked by js/desmos.js, so this page and the explanations can never disagree.
   [name, when to use it, generator id, seed, practice families] */
const TRICKS = [
  ['Type the equation as it is', 'One letter, one equals sign, "what is the solution".', 'factroots', 1, 'lin1,factroots,absval', 'Works for quadratics, exponents, fractions and absolute values too. Fake solutions never show up.'],
  ['Nothing on the screen? Let ~ solve it', 'You typed the equation and no line showed up, because the answer is a big number.', 'meanchange', 1, 'meanchange,ratio1,ineqbound,catchup', 'Desmos hands you <b>one</b> answer this way. If there could be two (anything squared), graph it instead.'],
  ['Two equations: click where they cross', 'A system, or a word problem with two facts ("36 items, 334 dollars").', 'askq', 3, 'sys1,askq,mixture', 'You never have to solve for y first. Type the equations as they are.'],
  ['One equation, two graphs', 'A square root, or anything messy on both sides.', 'extraneous', 1, 'extraneous,solcount', 'Graph the left side and the right side as two lines and click the crossing.'],
  ['Points or a table: the regression button', '"A line passes through…", a table of x and y, or a graph you can read points from.', 'slope2', 1, 'slope2,tablelin,linegraph2,parabgraph', 'Two points for a line, three for a parabola. The menu under the table has exponential too.'],
  ['Same graph = same expression', '"Which expression is equivalent to…" with one letter.', 'paramexp', 1, 'paramexp,expo1', 'No expanding, no factoring. Guess and check beats algebra here.'],
  ['Letters in the choices: make up numbers', '"Which equation gives p in terms of q and s?"', 'recip', 1, 'recip,paramline', 'Use small numbers, but not 0 or 1, and not the same number twice.'],
  ['Let Desmos be f(x)', 'f(−3), f(g(4)), g(x) = f(x + 5) − 9.', 'compfn', 1, 'evalfn,compfn,quadeval,vertexshift', 'Type the functions once, then ask for whatever the question asks for.'],
  ['Gray dots: highest, lowest, zeros', 'Vertex, minimum, maximum, x-intercepts, "which is a factor".', 'vertexshift', 4, 'vertexshift,factorcheck,parabgraph', 'Click the curve first. Then the dots show up, and clicking one gives its exact point.'],
  ['"For what value of k…": get k alone and graph it', 'No solution, exactly one solution, a line that touches a curve once.', 'nosolk', 1, 'nosolk,tangent,radparam', 'This turns some of the hardest questions in module 2 into one click. Every height on the graph is a value of k.'],
  ['"True for all x": give Desmos a list', '(ax + 3)(2x² − bx + 7) = …, find a and b.', 'polycoef', 5, 'polycoef', 'Typing three dots inside the brackets makes the list.'],
  ['Find a missing number with ~', 'f(3) = 19, find a. Or: the remainder is −41, find k.', 'remainder', 1, 'remainder,nosolparam', 'Write down what you know with ~ in place of =, and Desmos finds the letter.'],
  ['Circles: type it, click the top and bottom', 'x² + y² − 8x + 6y = 11, find the radius or the center.', 'circlecs', 3, 'circlecs,gridcircle', 'No completing the square.'],
  ['How many solutions?', '"How many solutions does the equation have?"', 'solcount', 1, 'solcount,nosolparam', 'One line on screen: infinitely many. Parallel: none. One crossing: one.'],
  ['Percent change in one line', 'Growth, decay, "increased by 30%, then decreased by 40%".', 'pctchain', 1, 'expgrow,pctchain,conescale,pctof', '100(new ÷ old − 1) works for every percent change there is.'],
  ['mean( ) and median( )', 'A list of numbers.', 'mean1', 3, 'mean1', 'Desmos puts the list in order for you.'],
  ['sin, cos and tan, both ways', 'You know one side or one ratio of a right triangle.', 'trigcomp', 2, 'trigcomp,specialtri', 'Set it to degrees first. arcsin, arccos and arctan turn a ratio back into an angle.'],
  ['The picture is given, the choices are equations', '"Which equation represents the graph?"', 'graphline', 1, 'graphline,expgraph,shiftgraph,scatterfit', 'Type the choices one at a time and look for the twin of the picture.']
];
function trickCard([name, when, tid, seed, fams, note], i){
  const E = window.Explain, D = window.Desmos, g = S.GEN.make(tid, seed), qq = { id: g.id, s: 'Math', q: g.prompt, p: g.passage || '', c: g.choices || null, a: g.answer, gen: true }, m = D.method(qq);
  return `<details class="pb trick" id="ds-${i + 1}"><summary><span class="gl-n">${i + 1}</span><span class="pb-t">${name}</span></summary><div class="pb-b"><p class="pb-tell"><b>Use it when:</b> ${S.rich(when)}</p>
  <div class="tr-q"><b>Example.</b> ${S.rich((qq.p ? qq.p + '<br>' : '') + qq.q)}</div>${m ? `<ol class="ds-ol">${m.s.map(E.stepHTML).join('')}</ol>${m.tip ? `<p class="ds-tip">${S.rich(m.tip)}</p>` : ''}` : ''}
  <p>${S.rich(note)}</p><button class="btn sm" data-launch="gen:${fams}:6:Desmos practice">Try 6 of these</button></div></details>`;
}
function desmos(){
  const E = window.Explain;
  return wrap('desmos', 'Desmos and shortcuts', `
<p class="lede">You get a graphing calculator, Desmos, on every math question. It can solve most of the section for you, and it doesn't make careless mistakes. This page is what to type, for which question, and when to leave it closed.</p>
<h2>What to ask yourself, every math question</h2>
<ol class="rules"><li><b>What are they asking for?</b> x, or 3x? The point, or just its height? The percent left, or the percent lost?</li>
<li><b>Can Desmos do it?</b> If yes, type it, read it, next question.</li>
<li><b>If it can't</b> (most geometry, reading a table), do the math, and let Desmos do only the arithmetic.</li></ol>
<div class="callout"><b>Learn the method first, then the shortcut.</b> Sooner or later a question won't fit any trick, and then you need the math. If algebra or fractions still feel shaky, start with <a href="#/learn/basics">Basics</a>, and use this page to go faster once a topic makes sense.</div>
<h2>Set up once</h2>
<ul><li><b>Practice on the right one:</b> ${ext(LINKS.desmos, 'Desmos, College Board version')}. It's also behind the <b>Calculator</b> button in every math set here.</li>
<li><b>Degrees or radians:</b> tap the wrench at the top right. That version starts in radians, so check it before any sin, cos or tan.</li>
<li><b>Click the curve, then the gray dots.</b> Dots mark crossings, zeros, and highest and lowest points, and clicking one gives the exact point.</li>
<li><b>Can't see it?</b> Zoom out with the − button.</li>
<li><b>Delete your lines</b> before the next question. Old graphs cause wrong answers.</li></ul>
${E.TYPING.replace('<details', '<details open')}
<h2>The ${TRICKS.length} tricks</h2>
<p>Each one has a worked example and practice. New to Desmos? Start with the first five.</p>
${TRICKS.map(trickCard).join('')}
<h2>When Desmos bites</h2>
<ul><li><b>A slider stops near the answer, not on it.</b> If you get 57.74 by sliding, don't type it. Click a gray dot instead (trick 10), or do the algebra.</li>
<li><b>Never copy a rounded decimal back in.</b> Name it instead: type a = and the whole expression, then use a. Desmos keeps every digit.</li>
<li><b>A decimal that goes on and on</b> is fine as an answer if you fill the box (.6667 or 0.667). If the choices have fractions or roots, type them in and see which one matches.</li>
<li><b>It answers what you typed, not what they asked.</b> Desmos gives x. If they want 5x or x + y, you still have one step left. This is the most common way to lose a point with Desmos.</li>
<li><b>Crossings off the screen.</b> A line and a curve often meet twice. Zoom out and look left before you decide.</li></ul>
<h2>When to leave it closed</h2>
<ul><li>You can see the answer in five seconds. Typing takes longer.</li><li>Reading a table, a graph or a "what does the 5 mean?" question. There's nothing to calculate.</li><li>Angles and figures. Set those up on paper, then use Desmos for the last step.</li></ul>
<h2>Reading and Writing: one shortcut per question type</h2>
<p>No calculator here, but every type has a fast way in.</p>
<dl class="coverlist wide">${window.Store.RW_ORDER.map(k => `<div><dt>${esc(window.Store.SHORT[k] || k)}</dt><dd>${E.RW_FAST[k]}</dd></div>`).join('')}</dl>
<div class="callout"><button class="btn sm" data-launch="gym:Math:all:10:check">10 mixed math questions</button> <button class="btn sm" data-launch="gym:RW:Rhetorical Synthesis:8:check">8 notes questions without reading the notes</button></div>`);
}
function timing(){
  return wrap('timing', 'Timing and pacing', `
<p class="lede">One stuck question can cost you a whole module: you fall behind, panic and rush the easy questions you should have gotten. Every question is worth points; a hard one isn't worth more of your time.</p>
<div class="callout big"><b>The bail rule.</b> Reading and Writing: 1 minute 30 seconds. Math: 2 minutes 30 seconds. When a question hits the limit, pick your best answer, Mark for Review, move on. Come back at the end with fresh eyes.</div>
<h2>Where to be in a Reading and Writing module (32:00)</h2>
<p>Not every question deserves the same time. The vocabulary questions at the start and the grammar questions after the middle are quick; the dense reading in the middle is where time goes.</p>
<div class="table-wrap"><table class="t"><thead><tr><th>Questions</th><th>What they are</th><th>About</th><th>Clock after</th></tr></thead><tbody>
<tr><td>1–7</td><td>Words in context, structure, cross-text</td><td>55–60 s each</td><td>≈ 25:00 left</td></tr>
<tr><td>8–14</td><td>Main idea, evidence, graphs, inferences</td><td>95–100 s each</td><td>≈ 13:30 left</td></tr>
<tr><td>15–21</td><td>Punctuation and grammar</td><td>35–40 s each</td><td>≈ 9:00 left</td></tr>
<tr><td>22–27</td><td>Transitions and notes</td><td>about 45 s each</td><td>≈ 4:30 left for marked</td></tr></tbody></table></div>
<p class="muted">The exact split shifts a little between modules. Use it as a guide, not a law.</p>
<h2>Where to be in a Math module (35:00)</h2>
<div class="table-wrap"><table class="t"><thead><tr><th>Questions</th><th>About</th><th>Clock after</th></tr></thead><tbody>
<tr><td>1–11</td><td>70–75 s each</td><td>≈ 21:00 left</td></tr><tr><td>12–22</td><td>90–100 s each</td><td>≈ 4:00 left to check</td></tr></tbody></table></div>
<h2>Habits that help</h2>
<ul><li><b>For dense passages,</b> read the question line first, then summarize the text in eight words or fewer before you look at the choices.</li>
<li><b>Slow down on the first few questions of Reading and Writing module 2.</b> The hardest vocabulary is there.</li>
<li><b>Going in order is fine.</b> Jumping around costs some people focus; the bail rule handles the stuck questions.</li>
<li><b>Practice with the real clock,</b> and practice once or twice somewhere noisy. Test rooms aren't always quiet.</li></ul>
<p>This site's practice screen shows a small timer for each question. It turns amber at the target time and red at the bail point.</p>`);
}
function vocab(){
  return wrap('vocab', 'Vocabulary', `
<p class="lede">Words in context questions open every Reading and Writing module, and the hard module uses hard words. You don't need to memorize a dictionary. You need a method for words you half-know and words you've never seen.</p>
<h2>The method</h2>
<ol class="steps">
<li><b>Find the clue.</b> The passage almost always tells you the meaning somewhere: a contrast (<i>but, although</i>), a restatement after a colon, or a cause. On hard questions the text often hands you the meaning in a clue word ("reluctant to speak" → reserved).</li>
<li><b>Predict the meaning,</b> not a fancy word. "Something like: not proven yet."</li>
<li><b>Sort the four choices into a 2×2:</b><div class="matrix"><div><b>I know it and it fits</b><span>Pick it.</span></div><div><b>It feels right</b><span>Next best.</span></div><div><b>No idea what it means</b><span>After that.</span></div><div><b>I know it and it doesn't fit</b><span>Never.</span></div></div></li>
<li><b>Split unknown words into parts.</b> <i>Notion-al</i> → about an idea → "existing only as an idea". A semi-guess beats a full guess.</li></ol>
<h2>The traps</h2>
<ul><li><b>Too strong.</b> <i>Spurious</i> means fake. If the text only says something isn't confirmed yet, "fake" goes too far.</li>
<li><b>Second meanings.</b> <i>Reserve</i> can mean restraint, <i>betray</i> can mean reveal ("his face betrayed his nerves"), <i>close</i> can mean secretive.</li>
<li><b>Right vibe, wrong detail.</b> Check the clue on every detail: active or passive, sudden or gradual, who's doing it.</li>
<li><b>A strange word followed by ", or …" is being defined,</b> not named. Treat it as known.</li></ul>
<h2>Building vocabulary</h2>
<p>Memorizing long lists is the least efficient way. Reading the clue and splitting words into parts helps more. If you do want to build vocabulary, retrieval beats rereading: see a definition, pick the word. The <a href="#/words">Words</a> tab does exactly that with a 156-word core deck of hard-module words and a 1,117-word list, plus word parts.</p>`);
}
const KIT = [
  ['week', 'The week before', ['Take a dress rehearsal 3–4 days out: an unseen full practice test at the same time of day as the real one. Then review it.', 'No full test the day before.', 'Finish exam setup in Bluebook on the device you\'ll test with. That\'s how you get your admission ticket.', 'Check College Board\'s What to Bring page and your admission ticket for your test center\'s rules.', 'Charge your device and let it update well before test day.']],
  ['night', 'The night before', ['Read your own rules and your mistake log one last time. No new practice.', 'Pack: device and charger, admission ticket, photo ID, pencils or pens, water, a snack for the break.', 'Know your test center address and arrival time.', 'Go to bed at a normal time. A rested brain is worth more than an extra hour of review.']],
  ['morning', 'The morning', ['Eat a real breakfast.', 'Leave early. Arrive before check-in time.', 'Skim your rules. No practice questions.']],
  ['during', 'During the test', ['Predict before you peek. One bad word kills an answer.', 'Slow down on the first few questions of Reading and Writing module 2.', 'Bail rule: 1:30 in reading, 2:30 in math. Guess, mark, move on.', 'Math: reread the last line of every question. What quantity, what units, what condition?', 'If module 2 feels hard, that\'s good news.', 'At the break: eat, drink, walk. Don\'t replay answers.', 'Expect a distraction. Keep working.']],
  ['after', 'After', ['Write a short debrief the same day: what felt hard, pacing, anything that went wrong.', 'Scores usually arrive in about two weeks. Decide your stop score before they do.']]
];
function testday(){
  const ck = window.Store.state.checklist;
  return wrap('testday', 'Test day', `
<p class="lede">Test day is a skill. Practice it like one. Tick things off as you go; it saves on this device.</p>
${KIT.map(([id, t, items]) => `<section class="kit"><h2>${t}</h2><ul class="checks">${items.map((it, k) => { const key = id + '-' + k; return `<li><label><input type="checkbox" data-ck="${key}" ${ck[key] ? 'checked' : ''}><span>${it}</span></label></li>`; }).join('')}</ul></section>`).join('')}
<p>Official details: ${ext(LINKS.bring, 'What to bring')} on College Board.</p>
<button class="btn ghost sm" data-act="clearkit">Clear the checklist</button>`);
}
function psat(){
  return wrap('psat', 'PSAT and National Merit', `
<p class="lede">The PSAT/NMSQT has the same format and timing as the SAT, with slightly easier content. Each section is scored out of 760 instead of 800.</p>
<h2>Why the junior-year PSAT matters</h2>
<p>The PSAT/NMSQT you take in 11th grade is the qualifying test for the ${ext(LINKS.nm, 'National Merit Scholarship Program')}. Earlier PSATs are good practice but don't count.</p>
<div class="callout big"><b>Selection Index = (2 × Reading and Writing + Math) ÷ 10.</b> The maximum is 228. Reading and Writing counts double: 10 points there are worth as much as 20 in math.</div>
<h2>Cutoffs</h2>
<ul><li><b>Commended</b> is one national cutoff. It has been around 207–210 in recent years.</li>
<li><b>Semifinalist</b> cutoffs are set by state and change every year, from around 207 in some states to the mid-220s in the most competitive. US citizens studying abroad are held to the highest state cutoff.</li>
<li>Cutoffs are announced months after the test, so treat any number you see as an estimate and check a current source.</li></ul>
<div class="calc"><h3>Selection Index calculator</h3><div class="row"><label>Reading and Writing <input type="number" min="160" max="760" step="10" id="siRW" value="700"></label><label>Math <input type="number" min="160" max="760" step="10" id="siM" value="700"></label><output id="siOut">Index: 210</output></div></div>
<h2>How to prepare</h2>
<ul><li>Prepare exactly as for the SAT. Bluebook has full PSAT practice tests.</li>
<li>If National Merit is your goal, give Reading and Writing extra time in the last few weeks.</li>
<li>Your best prediction is the <b>average</b> of your recent practice tests, not your best one.</li>
<li>It's one shot, so it can feel tenser than the SAT. Practice under pressure if you can.</li></ul>`);
}
function retake(){
  return wrap('retake', 'Retakes and when to stop', `
<p class="lede">On score day you'll be emotional. So decide, before you test, the score that would make you stop. After it, look at the facts below, then make the call on the <a href="#/decide">Decide</a> page.</p>
<div class="callout big"><b>The Decide page does the thinking with you.</b> Put in your score and it shows your realistic odds of a higher one, how you compare with your colleges, which dates still fit, and what it all adds up to. <br><a class="btn sm pri" href="#/decide">Open Decide</a></div>
<h2>Things worth knowing</h2>
<ul><li><b>Your score has a range.</b> College Board says a total can move about 40 points either way just from taking the test on another day. A 10–30 point difference between sittings is usually noise.</li>
<li><b>Superscoring:</b> many colleges combine your best section scores across dates. Some colleges want you to send every score. Check each college's own admissions page.</li>
<li><b>Most students do score higher the second time,</b> according to College Board. That's an average: it includes people who studied in between.</li>
<li><b>Compare with the middle 50%</b> of students at the colleges you care about (on their admissions site, or section C9 of their Common Data Set).</li>
<li><b>Is the score your real level?</b> Compare it with the average of your last few practice tests. If it matches, a retake will probably land near the same place unless you study differently.</li>
<li><b>Count the real cost:</b> time, money and stress, plus what else that time could do for your application.</li></ul>
<h2>Good reasons to take it again</h2>
<ul><li>You scored well below your practice average.</li><li>You're under the middle 50% at colleges you really want, and there's time to study.</li><li>You know exactly which skills cost you points, and you're ready to fix them.</li></ul>
<h2>Good reasons to stop</h2>
<ul><li>You reached the stop score you set beforehand.</li><li>You're at or above the top of the range at your colleges.</li><li>You've taken it two or three times and the score has settled.</li><li>The study time would come out of something that matters more.</li></ul>`);
}
const PROMPTS = [
  ['After a practice test', 'Here are the questions I missed on a practice test and, for each one, why I picked my answer: [paste your list]. Don\'t give me the right answers yet. Group my mistakes by cause, tell me which cause is costing me the most points, and give me a one-hour plan for tomorrow.'],
  ['Stuck on one question', 'Here\'s a question I got wrong, in my own words, and what I was thinking: [question + your reasoning]. Don\'t tell me the answer. Give me one hint, then wait for my next try.'],
  ['Explain the traps', 'For this question [paste it], explain why each wrong choice is wrong, one sentence each. Then tell me the general rule I should remember for this type of question.'],
  ['New practice like a miss', 'Write 5 new SAT-style [skill] questions with the same trap as this mistake: [describe it]. Make them as hard as the hardest Digital SAT module. Mix up the answer letters, don\'t make the right answer the longest choice, and explain why each wrong choice is wrong. Put the answers at the end.'],
  ['Vocabulary quiz', 'Quiz me on these words one at a time: give me a definition and four words, I pick, then tell me if I\'m right and use the word in a sentence: [list].'],
  ['Math method check', 'I solved this problem like this: [problem + your steps]. Is my method right? If there\'s a faster method that doesn\'t need a calculator, show it step by step, and tell me how to check my answer in under 20 seconds.'],
  ['Weekly plan', 'My SAT is on [date]. My last practice test was [total score] ([score] in Reading and Writing, [score] in Math). My weakest areas are [list]. I can study [minutes] a day. Build me a week-by-week plan that uses official Bluebook practice tests sparingly and saves one for a dress rehearsal.']
];
function ai(){
  return wrap('ai', 'Studying with AI', `
<p class="lede">Using AI to study isn't cheating. It's one of the best study tools there is: a tutor that never gets tired of your questions. Using it during the test is cheating. The line is simple: <b>you do the thinking first, then AI explains, quizzes and organizes.</b></p>
<h2>Where AI fits</h2>
<ol><li><b>Official practice comes first.</b> Bluebook tests and the College Board Question Bank are the real thing. They measure you, and they're what the test actually looks like.</li>
<li><b>AI is the best tool for everything around them:</b> understanding why you missed something, finding your patterns, getting more practice on your weak spots, building a plan, and quizzing you.</li></ol>
<h2>How to use it well</h2>
<ul><li><b>Try the question yourself first.</b> Always. Then ask.</li>
<li><b>Ask for hints, not answers,</b> when you're stuck. Struggling for a minute is what makes it stick.</li>
<li><b>Make it explain every wrong choice.</b> That's where the traps are.</li>
<li><b>Give it your real data:</b> your misses, your reasons, your scores. Generic questions get generic advice. The button below copies your progress from this site in a form any AI can use.</li></ul>
<h2>Check its work</h2>
<p>AI is good, but it isn't always right, so double-check anything that matters:</p>
<ul><li><b>Math answer keys can be wrong.</b> Plug the answer back in or ask it to verify step by step.</li>
<li><b>AI-written questions have giveaways.</b> Common ones: the right answer is often the longest choice, or answer letters fall into patterns. Real tests don't give you those hints, so ask for balanced letters and similar-length choices.</li>
<li><b>Questions are often easier than the real thing</b> unless you push for harder ones with tempting traps.</li>
<li><b>Predictions of your score aren't reliable.</b> The average of your recent official practice tests is a better predictor.</li>
<li><b>Never paste whole official tests into it to share or post.</b> Those belong to College Board.</li></ul>
<div class="callout"><b>Give AI your context.</b> <button class="btn sm pri" data-act="copyai">Copy my progress for AI</button><br><span class="muted">Copies your plan, recent scores, accuracy by skill and your recent mistakes (with your reasons) as text. Paste it at the start of a chat with any AI.</span></div>
<h2>Prompts you can copy</h2>
${PROMPTS.map(([t, p], i) => `<div class="prompt-card"><div class="pc-h"><b>${t}</b><button class="btn sm ghost" data-copy="${i}">Copy</button></div><p>${esc(p)}</p></div>`).join('')}
<p class="muted">The same prompts work in ChatGPT, Claude, Gemini or any other assistant. You can also load your own notes into a tool like NotebookLM and quiz yourself from them.</p>`);
}
function resources(){
  return wrap('resources', 'Resources, ranked', `
<p class="lede">Start with the official free resources. Add others only when you've run out or need something specific.</p>
<h2>1. Official and free (start here)</h2>
<ul class="res">
<li><b>${ext(LINKS.bluebook, 'Bluebook practice tests')}</b>: full-length, adaptive, scored like the real test. The best predictor of your score. Limited in number, so ration them (see How to study).</li>
<li><b>${ext(LINKS.qb, 'SAT Suite Question Bank')}</b>: thousands of real questions you can filter by section, skill and difficulty. Always tick <i>Exclude active questions</i> so you don't use up questions from the Bluebook tests.</li>
<li><b>My Practice in Bluebook</b>: after each practice test, review every question there.</li>
<li><b>${ext(LINKS.khan, 'Khan Academy Official Digital SAT Prep')}</b>: free lessons and practice for every skill, made with College Board.</li></ul>
<h2>2. This site</h2>
<ul class="res"><li><a href="#/practice">Practice</a>: ${window.Store.DATA.bank.rw.length} original Reading and Writing questions at every level, hand-written and generated math with every key checked by code, timed modules and three full practice tests with score reports (harder than the real thing).</li>
<li><a href="#/mistakes">Mistake log</a>, <a href="#/scores">scores</a>, <a href="#/today">a daily plan</a> and <a href="#/words">vocabulary</a>. Everything saves on your device.</li></ul>
<h2>3. Free extras</h2>
<ul class="res"><li><b>${ext(LINKS.princeton, 'Princeton Review free practice test')}</b>: one free full-length digital test. Good extra practice; less predictive than Bluebook.</li>
<li><b>${ext(LINKS.aniko, 'Aniko')}</b>: drills for grammar, vocabulary and reading, with a free version.</li>
<li><b>${ext(LINKS.khanAlg, 'Khan Academy Algebra 1')}</b>: if the math basics are shaky, start here.</li>
<li><b>YouTube</b>: strategy and Desmos walkthroughs. Search for ${ext('https://www.youtube.com/results?search_query=digital+sat+desmos+tricks', 'Digital SAT Desmos tricks')} or ${ext('https://www.youtube.com/results?search_query=digital+sat+grammar+rules', 'Digital SAT grammar rules')}. Pick creators you actually like listening to; a video you finish beats a better one you don't.</li>
<li><b>AI tutors</b>: see <a href="#/learn/ai">Studying with AI</a>.</li></ul>
<h2>4. Paid (only once you've used up Bluebook)</h2>
<ul class="res"><li><b>${ext(LINKS.ti, 'Test Innovators')}</b>: often-recommended full-length adaptive tests, sold one at a time or in packs.</li>
<li><b>${ext(LINKS.uworld, 'UWorld')}</b>: a large bank of hard questions with detailed explanations. Good for drilling, not for predicting a score.</li>
<li>Other test companies sell practice tests too. None predict your score as well as Bluebook. Check current prices on each site.</li></ul>
<h2>5. Books (as references, not cover to cover)</h2>
<ul class="res"><li>College Board's official Digital SAT study guide.</li><li>Erica Meltzer's grammar guide, if grammar mistakes keep coming back after you've learned the rules.</li><li>PrepPros' Digital SAT math guides, one chapter at a time, for a topic that keeps costing you.</li></ul>
<h2>What to skip</h2>
<ul><li>Paper (PDF) versions of the Bluebook tests: same questions, not adaptive. Use Bluebook.</li>
<li>Random "real SAT" PDFs from the internet. Many are copied or leaked; skip them.</li>
<li>Taking test after test without reviewing them.</li></ul>`);
}
const DATES = [
  ['2027-03-06', '2027-02-19', '2027-02-23'], ['2027-05-01', '2027-04-16', '2027-04-20'], ['2027-06-05', '2027-05-21', '2027-05-25']
];
const DATES_NEXT = ['2027-08-28', '2027-09-18', '2027-10-09', '2027-11-06', '2027-12-04', '2028-03-04', '2028-05-06', '2028-06-03'];
/* College Board deadlines are 11:59 pm US Eastern on the given date. This turns one into the exact moment,
   so it can be shown in the visitor's own time zone (for international students it's often the next morning). */
function etDeadline(ymd){
  const [y, m, d] = ymd.split('-').map(Number), guess = Date.UTC(y, m - 1, d, 23, 59);
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map(x => [x.type, x.value]));
    const asNY = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    return new Date(guess - (asNY - guess));
  } catch(e){ return new Date(guess + 5 * 3600e3); }
}
const localTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch(e){ return ''; } };
const inET = () => /^America\/(New_York|Detroit|Toronto|Montreal|Nassau|Indiana\/Indianapolis|Kentucky\/Louisville)$/.test(localTZ());
const fmtLocal = d => d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function upcomingDates(){
  const today = window.Store.ymd();
  return DATES.filter(d => d[0] >= today).map(d => d[0]).concat(DATES_NEXT.filter(d => d >= today));
}
function dates(){
  const St = window.Store, today = St.ymd();
  const loc = ymd => inET() ? '' : `<br><small class="muted">${esc(fmtLocal(etDeadline(ymd)))} your time</small>`;
  const rows = DATES.filter(d => d[0] >= today).map(([t, r, l]) => `<tr><td><b>${St.fmtDate(t, { weekday:'short', month:'long', day:'numeric', year:'numeric' })}</b></td><td>${St.fmtDate(r, { month:'short', day:'numeric' })}${loc(r)}</td><td>${St.fmtDate(l, { month:'short', day:'numeric' })}${loc(l)}</td><td>${St.daysBetween(new Date(), St.parseYmd(t))} days</td></tr>`).join('');
  return wrap('dates', 'Test dates', `
<p class="lede">These dates apply to students in the US and internationally. Deadlines are 11:59 pm US Eastern time${inET() ? '.' : `, which may be the next morning where you live. Under each deadline is the same moment in your time zone (${esc(localTZ() || 'your device\'s time zone')}).`}</p><p class="muted small">Test day itself runs on local time at your test center: check-in time is on your admission ticket.</p>
<div class="table-wrap"><table class="t"><thead><tr><th>SAT date</th><th>Register by</th><th>Late registration / changes by</th><th>From today</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No dates left in this list. Check College Board.</td></tr>'}</tbody></table></div>
<h2>Expected next year</h2>
<p>College Board has listed these as <i>anticipated</i> dates (deadlines not yet announced): ${DATES_NEXT.filter(d => d >= today).map(d => St.fmtDate(d, { month:'short', day:'numeric', year:'numeric' })).join(' · ')}.</p>
<p class="muted">Late registration costs extra. If you need to borrow a device from College Board, register at least 30 days ahead. Always confirm on ${ext(LINKS.dates, 'College Board\'s dates page')} before you plan around a date. Last checked December 2026.</p>
<h2>Picking a date</h2>
<ul><li>Leave yourself a backup date before your applications are due.</li><li>Avoid weeks with big exams or deadlines.</li><li>Many schools give the PSAT/NMSQT in October; an SAT a few days before or after lets the same preparation count twice.</li></ul>`);
}
/* questions in groups; FAQ is the flat list (used by search) */
const FAQ_GROUPS = [
['Your plan and daily tasks', [
  ['Where do I start?', 'Take the <a href="#/check">15-minute check</a>: 14 questions that show roughly where you\'d score and which three skills cost you the most points. Then pick your test date and how much time you have. After that, open <a href="#/today">Today</a> each day and do what\'s on the list. Already have a score? <a href="#/start">Build your plan from it</a>.'],
  ['Why do some tasks tick themselves and others don\'t?', 'Tasks with a <b>Start</b> button happen on this site, so they tick themselves once you\'ve answered most of the questions. Reading tasks have a <b>Done</b> button at the top of the page. Tasks with <b>Open ↗</b> happen somewhere else (Bluebook, the Question Bank, Khan Academy), and this site can\'t see what you did there. Come back and tick the box yourself.'],
  ['Can I move a task to another day?', 'Yes. Press <b>Skip or move</b> under the task, then pick a day. You can move it later, earlier, or back again, and open any day on <a href="#/calendar">your calendar</a> to rearrange it ahead of time.'],
  ['What\'s the difference between skipping a task and leaving it unticked?', '<b>Skipping</b> means you decided not to do it: it doesn\'t count as missed, and it won\'t come back. <b>Leaving it unticked</b> means you didn\'t get to it: it counts as not done, and the most useful one comes back on your next study day as a "Catch-up". Both are fine, and you can undo a skip at any time.'],
  ['I can\'t study today (or I\'m going away). What do I do?', 'On <a href="#/today">Today</a>, press <b>Can\'t study today?</b> You can make the list shorter, move everything to another day, or take the day off. For a trip, open those days on <a href="#/calendar">your calendar</a> and press <b>Can\'t study this day?</b> Days off don\'t count as missed and don\'t break your streak.'],
  ['I missed a few days. Am I behind?', 'No. Old tasks don\'t pile up. Your plan builds each day\'s list from your latest results, and at most one useful task carries over. Just open Today and do today\'s list. If you\'ve been away for weeks, <a href="#/start">edit your plan</a> and check that your test date and daily time still fit.'],
  ['I can\'t take a full practice test on the day my plan picked.', 'Open that day (on Today or on <a href="#/calendar">your calendar</a>), press <b>Skip or move</b> on the test, and pick another day. Its review and logging move with it, and your other tests stay where they are. Forgot to take one? Today asks you about it the next day, with a button to move it.'],
  ['I took a practice test on a different day than planned.', '<a href="#/log">Log it</a> with the day you really took it. The plan notices, counts it for that day, and won\'t give you the same test again.'],
  ['Do I have to do every task, in order?', 'No. Any order works, and the first few on the list matter most. If the list is always too long, <a href="#/start">edit your plan</a> and lower your minutes a day: a short list you finish beats a long one you don\'t.'],
  ['Can I do tomorrow\'s tasks today?', 'Yes. When today\'s list is done, press <b>Keep going</b> for one more task, or open tomorrow on <a href="#/calendar">your calendar</a> and start from there.'],
  ['How do I change my test date, study days or daily time?', '<a href="#/start">Edit your plan</a>. Everything you\'ve done stays. For one day only, use <b>Different time today?</b> on Today.'],
  ['What are twins and comebacks?', 'A <b>twin</b> is a new question that tests the same thing as one you missed. <b>Comebacks</b> are the twins that are due today. Get one right, then another at least 3 days later, and that miss is fixed. You never get the same question back, because you\'d remember the answer instead of the method.'],
  ['How do I log the questions I missed on a Bluebook test?', 'Go to <a href="#/log">Log a test</a> and pick the test. Then open My Practice, choose the test, and press <b>Score Details</b>: it marks every question you missed. Tap those same numbers here. It takes about two minutes, and each miss turns into new practice.'],
  ['Which math topic is my question?', 'My Practice shows it when you review the question. The four topics are <b>Algebra</b> (lines, linear equations and systems, inequalities), <b>Advanced Math</b> (quadratics, exponents, polynomials, functions), <b>Problem-Solving and Data Analysis</b> (percentages, ratios, rates and units, averages, probability, graphs of data), and <b>Geometry and Trigonometry</b> (angles, triangles, circles, area and volume, sine and cosine). Not sure? Leave it on "Not sure which topic".'],
  ['Will my questions get harder?', 'Yes, when your results show you\'re ready. Every topic has its own level. Get most questions right, or log a higher test score, and it steps up. If a level is too hard, it steps back. On the calendar, future days show the level the site <b>expects</b> you to be at by then. See <a href="#/learn/plan">How your plan works</a>.'],
  ['Why do I have to do a certain task a certain way?', 'Every task has a <b>Why and how</b> button with the steps and the reason for each one. They\'re all listed on <a href="#/learn/plan">How your plan works</a>.'],
  ['What does the day streak count?', 'Days in a row when you practiced or ticked a task. Your plan\'s rest days, and days you take off with <b>Can\'t study today?</b>, don\'t break it.']
]],
['Practice, tests and accommodations', [
  ['How do I pause a practice test?', 'Press <b>Pause</b>, under the clock. The clock stops and the question is hidden until you press Resume. It works in every kind of practice here, full tests included. On the real SAT, only students approved for breaks as needed can pause.'],
  ['Can I stop halfway and finish later?', 'Yes, with everything here: practice sets, timed modules, full tests, lessons and Word Match. Press <b>Exit</b>, then <b>Save and exit</b>. Your answers and your clock are saved on this device until you finish or delete them. If it was a task on <a href="#/today">Today</a>, that task now says <b>Continue</b>. Everything else waits under <b>Unfinished</b> on <a href="#/practice?open=unfinished">Practice</a> and Today. Closing the tab by accident is fine too: it saves after every answer. For a score you can trust, though, take a full test in one sitting.'],
  ['What\'s the difference between Continue and Start over?', '<b>Continue</b> opens the set where you left it, with your answers and the time you had left. <b>Start over</b> clears those answers and begins again: pick the <b>same questions</b> or <b>new ones</b> on the same topics. The answers you clear don\'t count anywhere. Want them to count? Press <b>End it and see results</b> under <a href="#/practice?open=unfinished">Unfinished</a> instead.'],
  ['Can I have more than one unfinished set?', 'Yes. Each one is saved separately, so starting something new never deletes something old. They\'re all listed under <b>Unfinished</b> on <a href="#/practice?open=unfinished">Practice</a>, newest first.'],
  ['I get extra time on the real SAT. Can I practice with it?', 'Yes. Set it on the <a href="#/accommodations">Accommodations</a> page: time and one-half, double time or more, for the whole test or Math only. Timed modules, timed sets and full practice tests all use it, and the extra breaks that come with it are added for you.'],
  ['Which accommodations can I practice with here?', 'Extended time, extra breaks, extended breaks, breaks as needed, read aloud (text-to-speech), larger text, color contrast, your own screen reader, and dictation. The <a href="#/accommodations">Accommodations</a> page has them all, with what each one means on test day.'],
  ['How do I get accommodations on the real SAT?', 'Ask your school\'s SSD coordinator (often a counselor). They send the request to College Board, at least seven weeks before your test date. Setting something on this site doesn\'t get you approved. The steps and official links are on the <a href="#/accommodations">Accommodations</a> page.'],
  ['Can the site read the questions to me?', 'Yes. During practice, press <b>More</b>, then <b>Read aloud</b>. Play all reads the passage, the question and the choices. Click mode reads from any sentence you tap. You can change the speed, volume and voice. To have it open every time, turn it on under <a href="#/accommodations">Accommodations</a>.'],
  ['How do I use the line reader?', 'During practice, press <b>More</b>, then <b>Line reader</b>. It keeps a few lines clear and dims the rest. Drag it down as you read, and press + or − to show more or fewer lines. Every student gets this on the real test.'],
  ['How do I make the text bigger or change the colors?', 'During practice, press <b>More</b>, then <b>Text size and colors</b>. It stays that way until you change it back. On the rest of the site, use your browser\'s zoom, or pinch on a phone.'],
  ['How do I highlight or write notes on a passage?', 'Select the words with your mouse or finger. A small bar pops up: pick a color or the underline, or press <b>Add a note</b>. Click anywhere else and it goes away. Tap a highlight later to change or remove it. If you\'d rather have everything you select highlighted right away, turn on <b>Highlights &amp; Notes</b> at the top (in Math, it\'s in <b>More</b>). Highlights and notes stay until you finish the set.'],
  ['Can I go back and change answers in the 15-minute check?', 'Yes. It works like a real module: one clock for all 14 questions, and you can skip, go back, change answers, mark questions for review, or jump to any number. Each new question is picked from your answers so far. If you change an earlier answer, the new one is what counts. Press <b>I don\'t know</b> instead of guessing, and your result is more accurate.'],
  ['Is the practice screen the same as Bluebook?', 'It works the same way: the same tools, keyboard shortcuts, review page, module times and breaks, and a second module that adapts to your first. The differences: you can pause, you can move on early, and the questions are this site\'s own. Take at least one official practice test in the Bluebook app before test day.'],
  ['What does the question menu at the bottom show?', 'Every question in the set. A dashed box is unanswered, a filled one is answered, and a red flag means you marked it for review. Tap any number to go there. It\'s the button that says "Question 3 of 27".'],
  ['What happens when time runs out?', 'The module ends and everything you answered counts, like on the real test. Blank questions count as wrong, so guess before the clock runs out: there\'s no penalty.']
]],
['Studying for the SAT', [
  ['How many practice tests should I take?', 'As many as you can review properly. A test you don\'t review mostly measures you; it doesn\'t raise your score. Bluebook\'s official tests are limited, so space them out and save one for a dress rehearsal.'],
  ['I\'m scoring under 800. Where do I start?', 'On the <a href="#/learn/basics">Basics</a> page: one section a day (fractions, negative numbers, percents, equations, sentences, main ideas), then easy practice. When you make your plan, pick "Under 800, or basic math and reading feel hard" and it will walk you through it day by day. Also: never leave a question blank on the real test. There\'s no penalty for guessing.'],
  ['Do I need a prep book (like a math prep book)?', 'Not to start. Bluebook, the Question Bank, Khan Academy and this site are free and cover everything. A book helps most if your misses are mostly <b>"I didn\'t know how to do it"</b> (often math scores below about 600): its lessons teach the topics step by step. If your misses are mostly careless mistakes or running out of time, a book won\'t fix that; reviewing your mistakes and timed practice will. If you do get one, add it under "Anything else you\'re using?" when you make your plan: the plan gives it its own time, points you to the chapter for your weakest area, and fills the rest of your time with what the book doesn\'t cover. Save the book\'s full-length tests for after your free Bluebook tests, which match the real test best.'],
  ['Do I need to pay for SAT prep?', 'No. Bluebook, the Question Bank and Khan Academy are free and official, and so is this site.'],
  ['How much should I study each day?', 'About an hour, consistently. Short, focused sessions beat long ones you can\'t keep up.'],
  ['Should I use Desmos on the math section?', 'On almost every question it can do, yes. It\'s faster than algebra and doesn\'t make careless mistakes. Learn how the question works first, because some questions don\'t fit any trick. <a href="#/learn/desmos">Desmos and shortcuts</a> shows what to type for each kind, and every math explanation here starts with the Desmos way.'],
  ['The explanation only shows Desmos. Where\'s the algebra?', 'Under it. Press <b>The math behind it</b>. Open it once and it stays open on the next questions too, until you close it.'],
  ['I\'m stuck at the same score. What now?', 'Stop taking full tests for a week. Go through your last two or three tests, tag every mistake by cause, and practice only the top cause. Most plateaus break when you change how you study, not how much.'],
  ['Should I keep my score or take the SAT again?', 'Open <a href="#/decide">Decide</a>. Put in your score, tap the score that would make another try worth it, and it shows your realistic odds, your colleges, the dates that still fit, and what it all adds up to. You make the final call, and it saves your reason.'],
  ['Should I jump around in a module?', 'You can move freely inside a module. Some people do better going in order and using the bail rule (1:30 in reading, 2:30 in math) so one question can\'t eat their time.'],
  ['Is the PSAT worth preparing for?', 'In junior year, yes, if you might qualify for National Merit. It\'s also good SAT practice: the format is the same.'],
  ['How do I get better at vocabulary?', 'Less memorizing, more reading the clue in the text, splitting unknown words into parts, and never picking a word you know doesn\'t fit. See the Vocabulary page.'],
  ['Is using AI to study cheating?', 'No, as long as you do the thinking first. Using it during the test is cheating. See Studying with AI.']
]],
['Your progress and devices', [
  ['Where is my data stored?', 'Only in this browser on this device. Nothing is sent to a server, and nobody else can see it. Each browser keeps its own copy, so Chrome and Safari (or your phone and laptop) don\'t share progress unless you move it with a backup.'],
  ['My progress is gone!', 'It\'s almost always still there, just in a different place. Each browser keeps its own copy, so check that you\'re using the same browser (and the same device) as before, and not a private window. On an iPhone or iPad, the Home Screen icon and Safari each keep their own copy too. Open the one you used before, go to <a href="#/me">My data</a>, copy a backup code, and paste it into the other one.'],
  ['How do I use the site on two devices?', 'On the first device, go to My data and copy a backup code (or download a backup file). On the second, open My data, paste the code and choose Combine. Combining keeps everything from both. Do it again whenever you switch.'],
  ['Can I put it on my phone like an app?', 'Yes. <b>iPhone or iPad:</b> open the site in Safari, tap Share, then Add to Home Screen. <b>Android:</b> open it in Chrome, tap the menu (⋮), then Add to Home screen or Install app. <b>Computer:</b> in Chrome or Edge, press the install icon in the address bar. <br><b>Already have progress on an iPhone or iPad?</b> The Home Screen version starts empty. Before you switch, copy a backup code from <a href="#/me">My data</a> in Safari, then paste it into My data in the Home Screen version.'],
  ['Does it work without internet?', 'Mostly. Once you\'ve opened the site, practice, lessons, words and your plan work offline. The calculator, Bluebook, the Question Bank and Khan Academy need a connection.'],
  ['Will an update delete my progress?', 'No. Updates change the site\'s questions and pages, never your saved progress. What does delete it: clearing your browser data, a private or incognito window, or Safari erasing site data after 7 days without a visit (using it from your Home Screen avoids that). Keep a backup.'],
  ['Can I edit or delete my data?', 'Yes. Edit scores on the Scores page, reasons and causes in the mistake log, and your plan under My plan. On My data you can delete one kind of data (like your scores or word progress) or everything.']
]],
['About the questions and the site', [
  ['Are this site\'s questions like the real test?', 'They follow the real format, question types, passage lengths and mix of graphs and tables. They come in four levels, and the site picks the one that fits you; the hardest are at least as hard as the hardest real module. They\'re original, not copied from the test. For a real score prediction, use Bluebook.'],
  ['I think a question or an answer is wrong.', 'Please report it: after you check a question, press <b>Report a problem with this question</b> under the explanation. The question\'s code is filled in for you. For anything else, use <b>Report a problem</b> at the bottom of any page.'],
  ['Something looks broken. What do I do?', 'Refresh the page first: that also loads the newest version. Your progress stays. Still broken? Press <b>Report a problem</b> at the bottom of any page and say what you tapped and what happened.'],
  ['Is this site affiliated with College Board?', 'No. SAT, PSAT/NMSQT and Bluebook are trademarks of College Board, which isn\'t involved with this site.']
]]
];
const FAQ = FAQ_GROUPS.flatMap(g => g[1]);
/* the words this site uses, in one place */
const WORDS_USED = [['Module', 'One timed part of the test. Each section has two: 27 questions in Reading and Writing, 22 in Math.'], ['Miss', 'A question you got wrong or left blank. It goes into your mistake log by itself.'], ['Twin', 'A new question that tests the same thing as one you missed.'], ['Comebacks', 'The twins that are due today.'], ['Catch-up', 'The one most useful task you didn\'t get to on your last study day.'], ['Cause', 'Why you missed a question: a word you didn\'t know, a misread, a grammar rule, and so on. You pick it.'], ['Unfinished', 'Anything you started and saved: a practice set, a test, a lesson or a Word Match round. Each has Continue and Start over.'], ['Stop score', 'The score where you\'re done with the SAT. Pick it before you test.'], ['Superscore', 'Your best Reading and Writing plus your best Math, even from different test dates. Many colleges use it.'], ['Bail rule', 'Stuck past 1:30 in reading or 2:30 in math? Guess, mark it, move on, and come back later.'], ['Bluebook', 'College Board\'s free app for the real test and the official practice tests.'], ['My Practice', 'College Board\'s website that shows your Bluebook practice scores and every question you missed.'], ['Question Bank', 'College Board\'s free website with thousands of official questions, sorted by topic and difficulty.'], ['Dress rehearsal', 'Your last full practice test, 4 days before the real one, at the same time of day.'], ['Desmos', 'The graphing calculator built into the real test, and into the practice screen here.']];
/* the questions people ask most, shown first */
const FAQ_TOP = ['Where do I start?', 'Can I stop halfway and finish later?', 'Can I move a task to another day?', 'My progress is gone!', 'How do I pause a practice test?', 'I get extra time on the real SAT. Can I practice with it?', 'How do I log the questions I missed on a Bluebook test?'];
const faqItem = ([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`;
const faqPick = list => list.map(q => FAQ.find(x => x[0] === q)).filter(Boolean);
/* the questions that belong to each page, shown at the bottom of it, so nobody has to go looking */
const PAGE_FAQ = {
  today: ['Why do some tasks tick themselves and others don\'t?', 'Can I stop halfway and finish later?', 'Can I move a task to another day?', 'What\'s the difference between skipping a task and leaving it unticked?', 'I can\'t study today (or I\'m going away). What do I do?', 'I missed a few days. Am I behind?'],
  calendar: ['Can I move a task to another day?', 'I can\'t take a full practice test on the day my plan picked.', 'Will my questions get harder?', 'How do I change my test date, study days or daily time?'],
  start: ['How do I change my test date, study days or daily time?', 'How many practice tests should I take?', 'How much should I study each day?', 'Do I need a prep book (like a math prep book)?', 'I get extra time on the real SAT. Can I practice with it?'],
  practice: ['Should I use Desmos on the math section?', 'Can I stop halfway and finish later?', 'What\'s the difference between Continue and Start over?', 'How do I pause a practice test?', 'I get extra time on the real SAT. Can I practice with it?', 'Are this site\'s questions like the real test?', 'What are twins and comebacks?'],
  mock: ['How do I pause a practice test?', 'Can I stop halfway and finish later?', 'I get extra time on the real SAT. Can I practice with it?', 'What happens when time runs out?', 'Is the practice screen the same as Bluebook?'],
  check: ['Can I go back and change answers in the 15-minute check?', 'How do I pause a practice test?', 'Will my questions get harder?'],
  accommodations: ['How do I get accommodations on the real SAT?', 'Can the site read the questions to me?', 'How do I use the line reader?', 'How do I make the text bigger or change the colors?', 'How do I pause a practice test?', 'Is the practice screen the same as Bluebook?'],
  log: ['How do I log the questions I missed on a Bluebook test?', 'Which math topic is my question?', 'I took a practice test on a different day than planned.'],
  mistakes: ['What are twins and comebacks?', 'Which math topic is my question?', 'I think a question or an answer is wrong.'],
  scores: ['How many practice tests should I take?', 'I\'m stuck at the same score. What now?', 'I took a practice test on a different day than planned.'],
  progress: ['Will my questions get harder?', 'What does the day streak count?', 'I\'m stuck at the same score. What now?'],
  words: ['How do I get better at vocabulary?', 'Can I stop halfway and finish later?'],
  decide: ['Should I keep my score or take the SAT again?', 'I\'m stuck at the same score. What now?', 'How many practice tests should I take?'],
  lesson: ['Can I stop halfway and finish later?'],
  me: ['My progress is gone!', 'How do I use the site on two devices?', 'Can I put it on my phone like an app?', 'Will an update delete my progress?']
};
const pageFaq = name => { const l = faqPick(PAGE_FAQ[name] || []); return l.length ? `<section class="page narrow pagefaq" aria-labelledby="pfqH"><h2 id="pfqH">Questions about this page</h2>${l.map(faqItem).join('')}<p><a href="#/learn/faq"><b>See every question in the FAQ</b></a></p></section>` : ''; };
function faq(){
  return wrap('faq', 'FAQ', `<p class="lede">Type your question, or pick a topic.</p>
<label class="faqfind"><span>What do you want to know?</span><input type="search" id="faqQ" autocomplete="off" placeholder="e.g. move a task, extra time"></label>
<p class="faqnone" id="faqNone" hidden>No answer matches that here. Try fewer words, or <button class="lnk" data-act="faqsearch">search the whole site</button>.${window.SITE.FEEDBACK_URL ? ` Still nothing? <a href="${window.SITE.FEEDBACK_URL}" target="_blank" rel="noopener">Ask by reporting it</a>.` : ''}</p>
<div class="faqjump">${FAQ_GROUPS.map(([g], i) => `<button class="tchip" data-act="faqjump" data-i="${i}">${g}</button>`).join('')}<button class="tchip" data-act="faqjump" data-i="w">Words this site uses</button></div>
<div class="faqg" data-top="1"><h2>Asked most</h2>${faqPick(FAQ_TOP).map(faqItem).join('')}</div>
${FAQ_GROUPS.map(([g, qs], i) => `<div class="faqg" id="faqg${i}"><h2>${g}</h2>${qs.map(faqItem).join('')}</div>`).join('')}
<div class="faqg" id="faqgw"><h2>Words this site uses</h2><dl class="coverlist wide">${WORDS_USED.map(([w, d]) => `<div><dt>${w}</dt><dd>${d}</dd></div>`).join('')}</dl></div>`);
}
/* the box at the top of the FAQ: shows only the answers that hold every word typed (small words are ignored) */
const FAQ_SAME = { delay: 'move', postpone: 'move', reschedule: 'move', lost: 'gone', disappeared: 'gone', accommodation: 'accommodations', font: 'text', zoom: 'bigger', tts: 'read', stop: 'pause', bug: 'broken', phone: 'phone', hard: 'harder', vocab: 'vocabulary', wrong: 'wrong' };
function faqFilter(v){
  const skip = /^(a|an|the|i|do|does|is|it|to|of|my|on|in|for|and|or|can|how|what|why|when|where|me|be|if|this|that|with|you|are)$/, ws = v.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(w => w && !skip.test(w));
  let n = 0; document.querySelectorAll('.faqg').forEach(g => { let k = 0;
    g.querySelectorAll('.faq,.coverlist > div').forEach(d => { const t = d.textContent.toLowerCase(), ok = !ws.length || (!g.dataset.top && ws.every(w => t.includes(w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w) || (FAQ_SAME[w] && t.includes(FAQ_SAME[w])))); d.hidden = !ok; if (ok) k++; if (d.tagName === 'DETAILS' && !ws.length) d.open = false; });
    g.hidden = !k; n += k; });
  const none = document.getElementById('faqNone'); if (none) none.hidden = !!n; const j = document.querySelector('.faqjump'); if (j) j.hidden = !!ws.length;
  const vis = [...document.querySelectorAll('.faqg .faq')].filter(d => !d.hidden); if (ws.length && vis.length === 1) vis[0].open = true;
}
function referenceSheet(){
  return `<div class="ref"><p class="muted">The same facts as the official reference sheet, written out.</p>
<ul><li>Circle: area <b>A = πr²</b>, circumference <b>C = 2πr</b></li><li>Rectangle: <b>A = ℓw</b></li><li>Triangle: <b>A = ½bh</b></li><li>Pythagorean theorem: <b>c² = a² + b²</b></li>
<li>Special right triangles: 30°-60°-90° sides <b>x, x√3, 2x</b>; 45°-45°-90° sides <b>s, s, s√2</b></li>
<li>Rectangular box: <b>V = ℓwh</b></li><li>Cylinder: <b>V = πr²h</b></li><li>Sphere: <b>V = (4/3)πr³</b></li><li>Cone: <b>V = (1/3)πr²h</b></li><li>Pyramid: <b>V = (1/3)ℓwh</b></li></ul>
<p>The number of degrees of arc in a circle is 360. The number of radians of arc in a circle is 2π. The sum of the angles in a triangle is 180°.</p></div>`;
}
function directions(section, mode){
  if (section === 'Math') return `<p>Each question has one correct answer. For questions with choices, pick one. For typed-answer questions:</p><ul><li>Enter one answer even if there are several correct ones.</li><li>Fractions (like 3/4) and decimals are both fine. If a decimal doesn't fit, fill every available spot (.6667 or 0.667 for 2/3).</li><li>Don't type symbols like %, $ or commas. Start negative answers with a minus sign.</li></ul><p>The calculator is Desmos's College Board version, the same kind you get on test day. ${mode === 'check' ? 'Tap Check to see if you\'re right; the clock stops while you read the explanation.' : 'Your answers are checked when you submit.'}</p>`;
  return `<p>Each question has one passage (or two, or a table or graph) and one best answer. Read the passage, then pick the choice that the passage supports best.</p><p>Tools: Mark for Review, the answer eliminator (the ABC button with a line through it), and Highlights &amp; Notes (turn it on, then select words). <b>More</b> has the line reader, read aloud, text size and colors, and Help. ${mode === 'check' ? 'Tap Check to see if you\'re right; the clock stops while you read.' : 'Your answers are checked when you submit.'}</p>`;
}

window.Content = { pageFaq, PAGE_FAQ, FAQ_TOP, faqFilter, FAQ_GROUPS, DATES, etDeadline, fmtLocal, localTZ, inET, BLUEBOOK_TESTS, BLUEBOOK_CHECKED, OFFICIAL, officialPage, FAQ, PAGES, hub, pages: { lessons: () => window.Lessons ? window.Lessons.page() : '', plan: planPage, basics, test, method, rw, grammar, math, desmos, timing, vocab, testday, psat, retake, ai, resources, dates, faq }, PROMPTS, KIT, upcomingDates, referenceSheet, directions, LINKS };
})();
