/* explain.js — turns a question's explanation into a full, easy-to-follow breakdown:
   the correct answer spelled out, what you picked, the fast way (Desmos for math, a shortcut for Reading and Writing),
   the full reasoning, the trap, the method for this question type, and plain-English definitions of the terms it uses. */
(function(){
'use strict';
const S = window.SAT, St = window.Store;
const esc = S.esc;

/* [term shown, pattern, plain definition] — matched against the prompt, explanation and trap (not the passage) */
const GLOSSARY = [
  ['Independent clause', /\b(independent|main) clauses?\b|\bcomplete (sentence|thought)s?\b|\bfull sentences?\b/i, 'A group of words with its own subject and verb that could stand alone as a sentence. "The bus was late" is one.'],
  ['Dependent clause', /\b(dependent|subordinate) clauses?\b/i, 'A clause with a subject and verb that can\'t stand alone, usually starting with a word like because, although, which or when.'],
  ['Comma splice', /\bcomma splices?\b/i, 'The mistake of joining two complete sentences with only a comma. Fix it with a period, a semicolon, or a comma plus and/but/so.'],
  ['Semicolon', /\bsemicolons?\b/i, 'Joins two complete sentences that are closely related. Both sides must be able to stand alone. It also separates list items that already contain commas.'],
  ['Colon', /\bcolons?\b/i, 'Comes after a complete sentence and introduces what follows: an explanation, a list or an example.'],
  ['Dash', /\bdash(es)?\b/i, 'Sets off an interruption (use a matching pair, one on each side) or adds an emphatic ending.'],
  ['Appositive', /\bappositives?\b/i, 'A noun phrase that renames the noun next to it: "Ada Lovelace, a mathematician, …". Nonessential ones get a pair of commas.'],
  ['Prepositional phrase', /\bprepositional phrases?\b/i, 'A phrase that starts with a preposition (of, in, for, with, over…). The subject of a sentence is never inside one, so cross these out when you look for the subject.'],
  ['Subject–verb agreement', /\bagree(s|ment)?\b.*\bverb|\bverb\b.*\bagree|\bsingular\b|\bplural\b/i, 'A singular subject takes a singular verb (the series suggests); a plural subject takes a plural verb (the experiments suggest).'],
  ['Antecedent', /\bantecedents?\b/i, 'The noun a pronoun refers back to. "The city raised its taxes": "city" is the antecedent of "its."'],
  ['Pronoun', /\bpronouns?\b/i, 'A word that stands in for a noun: it, its, they, their, this, which. It must match its noun in number (singular or plural).'],
  ['Possessive', /\bpossessi(ve|on)\b|\bapostrophes?\b/i, 'Shows ownership, usually with an apostrophe: the city\'s plan (one city), the cities\' plans (several). "Its" with no apostrophe is the possessive; "it\'s" means "it is."'],
  ['Modifier', /\bmodifiers?\b|\bdangling\b/i, 'A describing phrase. It must sit right next to the thing it describes; if it seems to describe the wrong thing, it\'s "dangling."'],
  ['Gerund', /\bgerunds?\b|"-ing"|-ing phrase/i, 'A verb ending in -ing used as a noun: "Adding lanes helps traffic." A gerund phrase as a subject is singular.'],
  ['Transition', /\btransitions?\b/i, 'A word or phrase that shows how two ideas connect: contrast (however), result (therefore), example (for instance), addition (moreover), concession (granted).'],
  ['Concession', /\bconce(de|des|ssion)\b|\bgranted\b/i, 'Admitting a point that seems to go against you before making your main point. "Granted" and "admittedly" signal it.'],
  ['Context clue', /\bclues?\b|\bcontext\b|logical and precise word/i, 'Words near the blank that tell you what the missing word must mean: a definition, a contrast (but, yet), an example or a cause. Predict your own word from the clue before looking at the choices.'],
  ['Notes question', /\bnotes\b|\brhetorical synthesis\b/i, 'A question with a student\'s bullet-point notes and a goal. The answer is the sentence that does exactly what the goal asks, using the notes.'],
  ['Claim', /\bclaims?\b/i, 'The statement an author or researcher is arguing is true. Evidence questions ask what would support or weaken it.'],
  ['Hypothesis', /\bhypothes[ie]s\b/i, 'An idea a scientist proposes and then tests. To support it, a finding has to match what the hypothesis predicts.'],
  ['Evidence', /\bevidence\b|\bsupports?\b|\bweakens?\b|\bundermines?\b/i, 'Facts or data. "Supports" means the finding makes the claim more likely to be true; "weakens" means less likely.'],
  ['Inference', /\binferences?\b|\binfer\b|most logically completes/i, 'A conclusion that must follow from what the text says, even though the text doesn\'t say it outright. It can\'t go beyond the text.'],
  ['Main idea', /\bmain idea\b|\bcentral idea\b|\bmain purpose\b/i, 'What the whole passage is mostly about or trying to do, not one detail inside it.'],
  ['Function / purpose', /\bfunction\b|\bstructure\b/i, 'What a sentence or paragraph is doing in the text: introducing a problem, giving an example, contrasting a view, explaining a cause.'],
  ['Cross-text', /\bText 1\b|\bText 2\b|cross-text/i, 'Two short passages on the same topic. You usually predict how one author would respond to the other.'],
  ['Coefficient', /\bcoefficients?\b/i, 'The number multiplying a variable. In 5x, the coefficient is 5.'],
  ['Constant', /\bconstants?\b/i, 'A fixed number. In a question, "k is a constant" means k is some number you may need to find.'],
  ['Slope', /\bslopes?\b/i, 'How steep a line is: the change in y divided by the change in x. Positive slopes go up to the right; parallel lines have equal slopes.'],
  ['y-intercept', /\by-intercepts?\b|\$y\$-intercept/i, 'Where a graph crosses the y-axis: the value of y when x = 0. In y = mx + b, it\'s b.'],
  ['Linear', /\blinear\b/i, 'Makes a straight line. Each step in x changes y by the same amount.'],
  ['Quadratic', /\bquadratics?\b/i, 'An expression or equation with an x² term (and no higher powers). Its graph is a U-shaped parabola.'],
  ['Parabola', /\bparabolas?\b/i, 'The U-shaped graph of a quadratic. It opens up if the x² coefficient is positive, down if negative.'],
  ['Vertex', /\bvertex\b|\bvertices\b/i, 'The turning point of a parabola: its lowest point (opens up) or highest point (opens down). Its x-coordinate is −b ÷ 2a.'],
  ['Discriminant', /\bdiscriminants?\b/i, 'For ax² + bx + c, the number b² − 4ac. Positive: two real solutions. Zero: exactly one. Negative: no real solutions.'],
  ['Zero / root', /\bzeros?\b|\broots?\b|\bx-intercepts?\b|\$x\$-intercept/i, 'An x-value that makes a function equal 0. On a graph, it\'s where the curve crosses the x-axis.'],
  ['Factor', /\bfactors?\b|\bfactoring\b/i, 'Expressions that multiply to give another. (x − 3) is a factor of a polynomial exactly when x = 3 makes the polynomial equal 0.'],
  ['System of equations', /\bsystems?\b/i, 'Two or more equations that must all be true at once. The solution is where their graphs meet. No solution = parallel lines; infinitely many = the same line.'],
  ['Substitute', /\bsubstitut(e|ion|ing)\b|\bplug(ging)? in\b/i, 'Replace a variable with a number or expression and simplify.'],
  ['Distribute', /\bdistribut(e|ing|ion)\b/i, 'Multiply the number outside parentheses by every term inside: 4(x − 3) = 4x − 12.'],
  ['Exponent', /\bexponents?\b|\bpowers?\b/i, 'The small raised number that shows repeated multiplication: x³ = x · x · x. Multiplying same bases adds exponents; a power of a power multiplies them.'],
  ['Exponential', /\bexponential\b|\bgrowth factor\b|\bdecay\b/i, 'A quantity multiplied by the same factor every time period. 1.05 per year means 5% growth per year; 0.9 means 10% decay.'],
  ['Percent change', /\bpercent (increase|decrease|change)\b|\b% (increase|decrease)\b/i, '(new − original) ÷ original × 100. Always divide by where you started.'],
  ['Proportion / ratio', /\bproportion(al)?\b|\bratios?\b/i, 'A ratio compares two amounts (3 to 4). A proportion says two ratios are equal. "y is proportional to x" means y = kx.'],
  ['Mean', /\bmeans?\b|\baverage\b/i, 'The average: add up the values and divide by how many there are. Total = mean × count.'],
  ['Median', /\bmedians?\b/i, 'The middle value when the data are in order (or the average of the two middle values).'],
  ['Standard deviation', /\bstandard deviation\b|\bspread\b/i, 'How spread out the data are around the mean. Adding the same number to every value doesn\'t change it; multiplying does.'],
  ['Outlier', /\boutliers?\b/i, 'A value far from the rest. It pulls the mean toward it much more than the median.'],
  ['Margin of error', /\bmargin of error\b/i, 'How far a survey\'s estimate could reasonably be from the true value. An estimate of 40% ± 3% means roughly 37% to 43%.'],
  ['Random sample', /\brandom(ly)? (sample|selected|chosen)\b|\bsample\b/i, 'A group chosen by chance, so its results can be applied to the whole population it was drawn from, and only to that population.'],
  ['Probability', /\bprobabilit(y|ies)\b/i, 'Favorable outcomes ÷ total possible outcomes. "Given that" or "of those who" changes the total you divide by.'],
  ['Hypotenuse', /\bhypotenuse\b/i, 'The longest side of a right triangle, across from the right angle.'],
  ['Pythagorean theorem', /\bpythagorean\b|a\^2 \+ b\^2|c\^2/i, 'In a right triangle, a² + b² = c², where c is the hypotenuse.'],
  ['Similar figures', /\bsimilar (triangles?|figures?|solids?)\b|\bscale factor\b/i, 'Same shape, different size. If lengths scale by k, areas scale by k² and volumes by k³.'],
  ['Radian', /\bradians?\b/i, 'Another unit for angles: 180° = π radians, so a full circle is 2π radians.'],
  ['Circumference', /\bcircumference\b/i, 'The distance around a circle: 2πr (or π times the diameter).'],
  ['Radius / diameter', /\bradius\b|\bradii\b|\bdiameter\b/i, 'Radius: center to edge. Diameter: all the way across through the center, twice the radius.'],
  ['Tangent', /\btangent\b/i, 'A tangent line touches a circle or curve at exactly one point. A tangent to a circle is perpendicular to the radius there.'],
  ['Function notation', /\bf\(x\)|\bfunctions?\b/i, 'A function turns each input into one output. f(3) means "the output when the input is 3."'],
  ['Equivalent expressions', /\bequivalent\b/i, 'Expressions that look different but give the same value for every x. Test one by plugging in a number.'],
  ['Extraneous solution', /\bextraneous\b/i, 'An answer that appears while solving (often after squaring both sides) but doesn\'t work in the original equation. Always plug it back in.'],
  ['Integer', /\bintegers?\b/i, 'A whole number: … −2, −1, 0, 1, 2 … (no fractions or decimals).'],
  ['Perpendicular / parallel', /\bperpendicular\b|\bparallel\b/i, 'Parallel lines never meet and have equal slopes. Perpendicular lines meet at a right angle; their slopes multiply to −1.'],
  ['Inequality', /\binequalit(y|ies)\b/i, 'A statement using <, >, ≤ or ≥. Multiplying or dividing both sides by a negative number flips the sign.']
];
const RW_TERMS = new Set(['Context clue', 'Independent clause', 'Dependent clause', 'Comma splice', 'Semicolon', 'Colon', 'Dash', 'Appositive', 'Prepositional phrase', 'Subject–verb agreement', 'Antecedent', 'Pronoun', 'Possessive', 'Modifier', 'Gerund', 'Transition', 'Concession', 'Notes question', 'Claim', 'Hypothesis', 'Evidence', 'Inference', 'Main idea', 'Function / purpose', 'Cross-text']);
function termsFor(qq){
  const text = S.plain([qq.q, qq.e, qq.tr].join(' '));
  const rw = qq.s === 'RW', out = [];
  for (const [t, re, d] of GLOSSARY){ if (RW_TERMS.has(t) !== rw) continue; if (re.test(text)) out.push([t, d]); if (out.length >= 6) break; }
  return out;
}
const CARD = { 'Words in Context':'wic', 'Text Structure and Purpose':'tsp', 'Cross-Text Connections':'ctc', 'Central Ideas and Details':'cid', 'Command of Evidence':'coe-t', 'Command of Evidence (Quantitative)':'coe-q', 'Inferences':'inf', 'Boundaries':'bnd', 'Form, Structure, and Sense':'fss', 'Transitions':'trn', 'Rhetorical Synthesis':'rs', 'Algebra':'m2', 'Advanced Math':'m-adv', 'Problem-Solving and Data Analysis':'m-psda', 'Geometry and Trigonometry':'m-geo' };
function cardFor(qq){ const id = CARD[St.statKey(qq)]; return (St.DATA.content.playbook || []).find(c => c.id === id); }
const answerText = qq => qq.c ? `<b>${qq.a}.</b> ${S.rich(qq.c['ABCD'.indexOf(qq.a)])}` : `<b>${esc((Array.isArray(qq.a) ? qq.a : [qq.a])[0])}</b>${Array.isArray(qq.a) && qq.a.length > 1 ? ` <span class="muted">(also accepted: ${esc(qq.a.slice(1, 4).join(', '))})</span>` : ''}`;
/* Words in Context: what every answer choice means, so the explanation never just names the answer */
function wordMeanings(qq, choice){
  if (!qq.c || St.statKey(qq) !== 'Words in Context') return '';
  const defs = (St.DATA.content && St.DATA.content.wdefs) || {};
  const key = w => S.plain(w).toLowerCase().trim().replace(/\.$/, '').replace(/^(a|an|the|be)\s+/, '');
  const rows = qq.c.map((c, i) => {
    const L = 'ABCD'[i], d = defs[key(c)];
    if (!d) return '';
    const right = L === qq.a, picked = L === choice && !right;
    return `<li class="${right ? 'ok' : picked ? 'no' : ''}"><b>${S.rich(c)}</b> <span>${esc(d)}</span>${right ? ' <em>✓ the answer</em>' : picked ? ' <em>✗ your pick</em>' : ''}</li>`;
  }).filter(Boolean);
  if (!rows.length) return '';
  return `<div class="xp-words"><h4>What each choice means</h4><ul>${rows.join('')}</ul><p class="muted small">The right answer is the word whose meaning matches the clue in the passage. A word can be true or impressive and still not fit.</p></div>`;
}
/* ---- the fast way ---- */
/* Reading and Writing: one shortcut per question type */
const RW_FAST = {
  'Words in Context': 'Cover the choices. Find the clue in the text and say your own word for the blank. Then uncover and match. An unknown word can be right, but a word you know doesn\'t fit never is.',
  'Text Structure and Purpose': 'Check each choice piece by piece. One wrong word ("criticizes", "proves") kills the whole choice, even if the rest is perfect.',
  'Cross-Text Connections': 'Decide one thing first: would Text 2 agree or disagree with Text 1\'s claim? That usually cuts the choices in half before you compare details.',
  'Central Ideas and Details': 'Say the whole text in 8 words or fewer. Then cross out choices that are only one detail, or that go further than the text.',
  'Command of Evidence': 'Read only the claim first and turn it into a prediction with a direction ("more X, so less Y"). Then look for the choice that shows exactly that.',
  'Command of Evidence (Quantitative)': 'Read the claim before the graph. Several choices will be <b>true</b> about the graph. Only one is about the claim.',
  'Inferences': 'Pick the most boring choice. The right one only says what the text already forces. If you have to add a "maybe", it\'s wrong.',
  'Boundaries': 'Only look at both sides of the blank. Full sentence on each side: period or semicolon. If a period and a semicolon are both choices with the same words, they do the same job, so both are wrong.',
  'Form, Structure, and Sense': 'Compare the choices first to see what\'s being tested. Verbs? Find the subject and cross out everything between it and the blank. If three verbs are plural and one is singular, that one is very often right.',
  'Transitions': 'Ignore the choices. Read the sentence before and the sentence after, and name the link: same direction, opposite, result or example. If two choices mean the same thing, both are wrong.',
  'Rhetorical Synthesis': 'You don\'t need to read the notes. Read only the goal ("The student wants to…") and pick the choice that does exactly that. Go to the notes only if two are left.'
};
const TYPING = `<details class="ds-type"><summary>How do I type these?</summary><ul><li><b>Fraction:</b> type /, then press → to get out of the bottom. Forgetting the → is the most common typing mistake.</li><li><b>Power:</b> type ^, then → to get back down.</li><li><b>x₁:</b> type x1. Desmos makes the 1 small by itself.</li><li><b>~</b> is usually Shift and the key left of the 1 (next to the Z on some keyboards).</li><li><b>√</b> is sqrt, <b>| |</b> is abs, <b>π</b> is pi, <b>≤</b> is &lt;=.</li><li><b>Copy</b> puts the lines on your clipboard: click an empty line in Desmos and paste. You can't paste into Bluebook on test day, so practice typing them too.</li></ul></details>`;
const D = window.Desmos;
const mathLine = l => S.rich('$' + D.forSite(D.toLatex(l)) + '$');
function stepHTML(s){
  if (typeof s === 'string') return `<li>${S.rich(s)}</li>`;
  const copy = s.t && s.t.length ? s.t.map(l => D.toLatex(l)).join('\n') : '';
  return `<li>${S.rich(s.x || '')}${s.tb ? `<table class="ds-tb"><tr><th>x₁</th><th>y₁</th></tr>${s.tb.map(r => `<tr><td>${D.tools.num(r[0])}</td><td>${D.tools.num(r[1])}</td></tr>`).join('')}</table>` : ''}${copy ? `<div class="ds-in"><div class="ds-ls">${s.t.map(l => `<div class="ds-l">${mathLine(l)}</div>`).join('')}</div><button type="button" class="ds-cp" data-dscopy="${esc(copy)}" aria-label="Copy for Desmos">Copy</button></div>` : ''}</li>`;
}
const HEAD = { go: ['Desmos solves it', 'The fast way: Desmos'], calc: ['Desmos does the arithmetic', 'The fast way: set it up, let Desmos calculate'], head: ['Quicker without Desmos', 'The fast way'], no: ['Desmos can\'t do this one', 'The fast way'] };
function fastWay(qq, m){
  if (qq.s === 'RW'){ const t = RW_FAST[St.statKey(qq)]; return t ? `<section class="xp-ds rw"><h4>Shortcut for this type</h4><p>${t}</p></section>` : ''; }
  if (!m) return '';
  const lines = m.s.some(s => s.t && s.t.length);
  return `<section class="xp-ds k-${m.k}"><h4>${HEAD[m.k][1]} <span class="ds-tag">${HEAD[m.k][0]}</span></h4>${m.s.length === 1 && typeof m.s[0] === 'string' ? `<p>${S.rich(m.s[0])}</p>` : `<ol>${m.s.map(stepHTML).join('')}</ol>`}${m.tip ? `<p class="ds-tip">${S.rich(m.tip)}</p>` : ''}${lines ? TYPING : ''}</section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dscopy]');
  if (b){ const done = ok => { b.textContent = ok ? 'Copied ✓' : 'Couldn\'t copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); }; try { navigator.clipboard.writeText(b.dataset.dscopy).then(() => done(true), () => done(false)); } catch(x){ done(false); } return; }
  // remember whether this student likes the by-hand math open or closed
  const h = e.target.closest && e.target.closest('.xp-hand > summary'); if (h){ St.state.settings.hand = h.parentNode.open ? 'closed' : 'open'; St.save(); }
});
/* the by-hand math starts open when it's what the student needs: Desmos can't do the question, it's a basics question,
   or their math is still under about 500 (learn the method first, then the shortcut). After that it follows their own choice. */
function handOpen(qq, m){
  if (!m || m.k === 'no' || m.k === 'head') return true;
  const t = qq.gen && S.GEN.byId && S.GEN.byId[String(qq.id).split(':')[0]]; if (t && t.basic) return true;
  const own = St.state.settings.hand; if (own) return own === 'open';
  try { return window.Adapt.now().Math < 500; } catch(e){ return false; }
}
/* the reasoning and its "Traps:" part, so the traps stay in view when the by-hand math is folded */
function splitTraps(e){ const m = /^([\s\S]*?)(?:<br>\s*)*(<b>Traps?:<\/b>[\s\S]*)$/.exec(e || ''); return m && m[1].trim() ? [m[1], m[2]] : [e, '']; }
/* opts: {choice, ok, inSession} */
function block(qq, opts = {}){
  const { choice, ok, inSession } = opts;
  const card = cardFor(qq), terms = termsFor(qq);
  const wrong = choice != null && choice !== '' && ok === false;
  const yours = wrong ? (qq.c ? `<b>${esc(choice)}.</b> ${S.rich(qq.c['ABCD'.indexOf(choice)] || '')}` : `<b>${esc(choice)}</b>`) : '';
  const learnPage = qq.s === 'RW' ? 'rw' : 'math';
  const m = D && D.method ? D.method(qq) : null, [why, traps] = m ? splitTraps(qq.e) : [qq.e, ''];
  return `<div class="xp">
  <div class="xp-row xp-key"><span class="xp-lab">Correct answer</span><div>${answerText(qq)}</div></div>
  ${wrong ? `<div class="xp-row xp-you"><span class="xp-lab">Your answer</span><div>${yours}</div></div>` : ''}
  ${fastWay(qq, m)}
  ${m ? `<details class="xp-hand"${handOpen(qq, m) ? ' open' : ''}><summary>The math behind it</summary><div class="xp-why">${S.rich(why)}</div>${m.k === 'go' ? '<p class="muted small">Learn this too. On a question where the trick doesn\'t fit, this is what gets you the point.</p>' : ''}</details>` : `<div class="xp-why"><h4>Why</h4>${S.rich(why)}</div>`}
  ${traps ? `<div class="xp-trap">${S.rich(traps)}</div>` : ''}
  ${wordMeanings(qq, choice)}
  ${qq.tr && !qq.gen ? `<div class="xp-trap"><b>${S.plain(qq.tr).split(/\s+/).length <= 6 ? 'Trap type' : 'The trap to watch for'}:</b> ${S.rich(qq.tr)}</div>` : ''}
  ${card ? `<details class="xp-how"${wrong && !m ? ' open' : ''}><summary>How to approach this type of question</summary><p class="muted">${esc(card.title)}${card.time ? ' · ' + esc(card.time) : ''}</p><ol>${card.steps.slice(0, 6).map(s => `<li>${S.rich(s)}</li>`).join('')}</ol>${inSession ? '' : `<a href="#/learn/${learnPage}?open=pb-${card.id}">Open the full strategy card →</a>`}</details>` : ''}
  ${terms.length ? `<details class="xp-terms"><summary>Key terms, in plain English (${terms.length})</summary><dl>${terms.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></details>` : ''}
  </div>`;
}
window.Explain = { block, termsFor, GLOSSARY, RW_FAST, stepHTML, mathLine, TYPING };
})();
