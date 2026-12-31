# The SAT: Simplified

A free, public Digital SAT study site: a full guide, original practice questions on a
Bluebook-style screen, endlessly generated math with every key checked by code, timed
modules, a 15-minute starting check, interactive lessons, three full practice tests with score reports, a study plan, a mistake log, scores, progress,
words and tutor tools. Plain HTML, CSS and JavaScript. No framework, no build step, no server.

**Live site:** https://sat-simplified.github.io/SAT-Simplified/
**Repo:** https://github.com/SAT-Simplified/SAT-Simplified (public, branch `main`, GitHub Pages deploys from `main` / root)

The person asking for changes is the site's maker, not a professional developer. They
describe what they want in plain words and expect you to do everything: find the
right file, make the change, check it, look at it, publish it, confirm it's live, and
tell them in a few lines.

## The one rule that matters most: never lose anyone's progress

Every visitor's progress is saved in their own browser (localStorage), not in this repo.
Updating the site never touches it, as long as you keep these rules:

1. **Never change the storage key** `KEY = 'satsimplified.v1'` in `js/store.js`.
2. **Never change or reuse a question id** in `data/bank.json`. The mistake log, saved
   questions, comebacks and stats point at questions by id. Fix a question in place;
   add new questions with new ids. Generated math ids are `template:seed`, so never
   rename a template in `js/core.js` or change what a seed produces for an existing template.
3. **Never move the site to a new address** (renaming the repo or the organization, or a
   custom domain). Browsers keep data per address; a new one starts everyone from zero.
   If it ever must move, tell visitors to copy a backup code first.
4. **New saved fields go through `migrate()`** in `js/store.js`, which only adds missing
   pieces to old data and never removes anything.
6. **Daily lists are frozen once shown.** `state.days[ymd]` keeps each day's list as first shown (today and past), so
   ticks always line up; future days are a live preview from `Plan.tasksFor`. Study days are built by `buildDay()`
   in `js/plan.js` from blocks sized to the student's minutes (`budgetFor`: plan minutes, other-day minutes, or the
   day's override in `state.dayMins`). Keep block keys stable (`weakrw`, `qb`, `cb`, `bas`, `basicm`, `read`, `khanch`,
   `oth0`–`oth2`, …): ticks are keyed by them. Other materials (`plan.others`: a prep book, class, tutor or app) take
   their minutes first; a math or R&W book drops the site's blocks for that section that day (`MATH_BLOCKS`/`RW_BLOCKS`).
   **Every task needs "How to do this" steps:** add a function for any new block key to `STEPS` in `js/howto.js`, a reason to `WHY_THIS`,
   and pass what it needs in the task's `hp` (e.g. `{ ty: 'qb', sk, lv, n }`). run10.py fails if a task has no steps.
   **Skipping and moving** (`js/plan.js`, "skipping and moving"): `state.skip[key]` = one task skipped on purpose, `state.skip['YYYY-MM-DD:*']` = the whole
   day off, `state.moves[key]` = one task on another day (with a copy of the task), `plan.testMoves[scheduled day] = {to, at}` = a full test or the dress
   rehearsal moved (its review and logging follow, the old day becomes a normal day). Keys never change when a task moves. Everything reads the day through
   `Plan.tasksFor` (moves applied) and `Plan.isSkipped`; `baseFor` is the raw list. Skipped tasks and days off never count as missed, never return as catch-up
   and never break the streak (`App.countDay`, `Store.streak`). `Plan.tookTest` ticks a logged Bluebook test on the plan, whatever day it was really taken.
   Tick and untick only through `App.setDone` / `unDone` (they clear skips and keep a catch-up and its original in step).
7. **Work in progress is saved too, and each unfinished thing has its own place.** Every set, module, test module, check, lesson and Word Match round
   that's been started lives under its own key, `satsimplified.live.<id>` (`St.live` in `js/store.js`: `all/get/put/drop`, newest 60 kept), saved after
   every answer, so starting one thing never touches another. Never go back to one shared slot: that was the bug where "Save and exit" lost people's work.
   The old single key `satsimplified.live` is still read (id `'old'`) and moved to its own key when opened; don't remove that. Half-filled forms are kept
   under `satsimplified.draft.<name>` (`St.draft`). Backups must use `St.full()` (progress + unfinished work), never `St.state` alone.
   **Anything that starts practice must pass its launch code as `spec`** (`Ss.start({ …, spec })`), or "Start over with new questions" can't work.
   Special sessions (a mock module, the starting check) register how to rebuild themselves in `Session.resumers`. `js/saved.js` draws all of it:
   the Continue / Start over strip on the task a set came from, the **Unfinished** list on Today and Practice, and the one-line bar on other pages.
   Any screen that covers the page must call `Session.cover(true)` when it opens and `cover(false)` when it closes (it makes the page behind `inert`):
   without it the Start button keeps the keyboard and Enter starts another set. When testing, open things with a real click, not `App.launch()`.
   Questions waiting in an unfinished set are held back from new sets (`holdNow` in `js/session.js`). A task is ticked only if at least 60% was answered.
5. **Editing a plan must never reset progress.** Ticked tasks are keyed `YYYY-MM-DD:taskkey`
   and the schedule is built from `plan.start`, so "Edit plan" goes through `Plan.edit()`,
   which keeps `id`, `start` and `created`, keeps full tests already taken (`pastFull`) and
   re-spaces the rest from the edit day (`resched`). Only "Make a new plan" (`#/start?new=1`)
   starts from today, and it moves the old plan into `plans` (past plans). Ticked tasks are
   stored as `{at, t, m}` (time, task text, minutes); older saves hold a bare ISO time, so
   always read them with `v.at || v`.

## How a change runs

1. `git pull --rebase origin main` first.
2. Make the change.
3. **Raise `VERSION` in `config.js`** (1.1.0 → 1.1.1). Every file is loaded as
   `file?v=VERSION` and the service worker's cache is keyed to it, so this is what makes
   phones and installed apps pick up the update. Forgetting it = some people keep the old site.
4. Check: `for f in js/*.js config.js sw.js; do node --check $f; done`.
5. Look at it on short and small windows too (390×844, 320×568, 1280×420): every menu, panel and question must be
   reachable by scrolling. Never center a column that can be taller than the screen (`justify-content:center` cuts off
   its top with no way to scroll there); use `safe center` or start from the top.
6. Look at the whole thing: `python3 -m http.server 8000` in the repo, open
   `http://localhost:8000/#/` at desktop width and at 390 px, and click through what you
   changed (a practice session, Today, My data). No console errors, no sideways scrolling.
7. Commit with a plain message, push to `main`, wait about a minute for the
   "pages build and deployment" run in the Actions tab, then confirm the live site shows
   the change (fetch `config.js` and check the new VERSION).
8. Tell them in a few lines what changed and that it's live.

## Content rules

- **All practice questions are original.** Never add College Board, Bluebook, Question
  Bank, Khan Academy or prep-book questions.
- **Nothing personal about the maker** anywhere on the site: no name beyond the credit
  line in `config.js`, no scores, no story.
- Every answer key must be checked: brute-force or plug numbers into every math key.
  Balance answer letters across a set; the key shouldn't usually be the longest choice;
  explanations refer to choices by content, not by letter.
- **Desmos first.** Every math explanation opens with the fastest way to do the question, which is Desmos for almost all of them, and the by-hand math sits under it
  ("The math behind it"). The maker's rule: learn the method, then the shortcut, and on test day use the shortcut. So a new generator template needs an entry in
  `js/desmos.js` (`GEN`), and a new hand-written math question one in `js/desmos-hand.js` (by id). Say so honestly when Desmos doesn't help (`head`, `no`).
  Then run `node tools/check-desmos.js 200`, and try any new kind of trick in the real thing: https://www.desmos.com/testing/cb-digital-sat/graphing
  (fractions need → to get out of, `~` finds only one solution, implicit curves can have no clickable crossing, a slider never lands exactly).
- Explanations should be detailed and easy to follow: the reasoning step by step, why the
  tempting wrong choices are wrong, and a quick check.
- Math markup is a `$...$` TeX subset (`\frac`, `\sqrt`, `^{}`, `\le`, `\pi`, `\theta`...);
  charts are `<chart>{json}</chart>` and figures `<fig>{json}</fig>` (see `js/core.js`).

- **Use College Board's exact names** for skills and topics (`St.SHORT`, e.g. "Problem-Solving and Data Analysis", never "data and statistics"), so the
  site matches Bluebook, My Practice and the Question Bank. `St.COVERS` has the plain-English line for each. No "RW", "R&W" or "QB" on screen.
- **Nobody should need to ask how something works.** New feature = a line in the FAQ (`FAQ_GROUPS` in `js/content.js`), search words in `PAGES`
  (`js/search.js`), and wording on the page itself that says what a button will do.

## What's where

| Path | What it is |
|---|---|
| `index.html` | Page shell; loads every file with `?v=VERSION` |
| `config.js` | Name, tagline, credit, GoatCounter code, feedback link, **VERSION**, and `FILES`: every script in loading order (a new js file goes here and nowhere else; index.html and sw.js read it) |
| `css/style.css` | All styles |
| `js/core.js` | Text/math rendering, charts, figures, the math generator (114 templates, 30-odd of them with a graph, table or figure: tiers 1–2 easier, 3–4 hard, plus 6 `basic:true` ones: fractions, negatives, order of operations, percents, decimals, one-step equations. Basics are only served by the Basics page and plan through the `gen:<ids>:n` launcher, never in SAT sets (`batch` skips them) and never counted in the skill model. `batch` also keeps typed answers near the real test's 25% and figures near 28%) |
| `js/store.js` | Saving, migration, combine/replace/delete, stats, backup and share codes |
| `js/explain.js` | The full explanation block (the fast way, the by-hand math, traps, method, glossary), `RW_FAST` (one shortcut per Reading and Writing type). `settings.hand` = whether this student keeps the by-hand math open |
| `js/desmos.js` | The Desmos method for each generated question type, the line format (`tree`, `toLatex`, `val`) and the tricks themselves (`solve`, `cross`, `regress`, `tilde`, `isolate`, `match`…). `Desmos.method(q)` gives any math question's method, or null |
| `js/desmos-hand.js` | The same for each hand-written math question, by id |
| `tools/check-desmos.js` | Checks every Desmos method against the answer keys (not loaded by the site) |
| `js/coach.js` | "Your next best step" suggestions from the visitor's own history |
| `js/adapt.js` | The plan's math. One ability estimate (200–800) per section and per skill, from the plan's starting level (fades with time), the 15-minute check, logged tests and practice weighted by how hard each question was (recent work counts most, half-life 16 days). From it: `bandName`/`qbLevel(skill, weeksAhead)` (difficulty now, or forecast for a future day), `mathShare()` (50/50, up to 65% to the weaker section), `turn(section, day)` (which skill's turn it is), `path(section)` (forecast steps), `track()` (level changes, logged in `state.lv`) |
| `js/search.js` | The site search (pages, Learn sections, cards, rules, FAQ, official links, word list) |
| `js/content.js` | Learn pages (incl. Basics for students under 800, and "How your plan works" at `#/learn/plan`), FAQ, test dates, resources, and Desmos and shortcuts (`TRICKS`: every example is a generated question worked by `js/desmos.js`; the plan's `chk` task links to them by number, so keep it an even count and update `round < 9` in `js/plan.js`) |
| `js/plan.js` | Study plan builder. `DAYS` holds six kinds of day per phase; `buildDay` splits the minutes between the sections with `Adapt.mathShare()`, every task carries `sec: 'R'` or `'M'`, and no study day is one section only. Today uses the level from results; future days use the forecast. `READS` = the free article sites (check they are still free and open worldwide before adding one). Levels: `basics` (under 800), `new`, `base`, `mid`, `high`, `top` |
| `js/howto.js` | "Why and how" for every task: `WHY_THIS` (why the task exists and why it's shaped that way) and `STEPS` (numbered steps: exact Question Bank filters, which Khan Academy course and level, what to write down) |
| `js/saved.js` | Everything started and not finished: the strip on a task, the Unfinished list, the bar, Continue / Start over / End it / Delete |
| `js/decide.js` | The Decide page (`#/decide`, `state.decide`): keep this score or retake? Realistic odds (`odds()`: next section score ~ normal around the level, sd 30, or 33 with no practice average, rounded to 10s), the visitor's own colleges (they type the 25th/75th percentiles; no college data is stored in the site), dates that still fit a deadline, five questions, a verdict that is only advice, and their own decision. Never tell anyone what to do with certainty, and keep it private to the device |
| `js/session.js` | The practice screen (built to behave like the real test: review page in every mode, grid with "Go to Review Page", clock that keeps running when the tab is hidden in timed work, Desmos College Board calculator in a panel, highlighter), saving/resuming, question picking, comeback spacing (`St.twinInfo`: first twin next day, second right twin at least 3 days later), `stock()` |
| `js/access.js` | Accommodations and test tools: the More menu, Help, keyboard shortcuts (`KEYS`, Bluebook's own, Windows and Mac), line reader, read aloud (`sentences()` turns the page into spoken sentences, `speechSynthesis` reads them), text size and colors (`--z`, `data-theme` on `.ss`), the bar that pops up beside selected words (`openSel`), highlight colors and notes, and the `#/accommodations` page. `Session` calls it through `Access.hooks`, `Access.act`, `Access.key` |
| `js/tests.js` | The 15-minute check (`#/check`, saved in `state.diag`): one clock for 14 questions, free movement like a real module, still adaptive: `fill()` in `js/session.js` picks each question from the answers so far when it's first opened, and never-opened ones are left out of the result; and the full practice tests: module 2 comes from module 1's result (the harder one is the test's own, the easier one is built from unseen tier 1–3 questions and saved in `m.sets`; its score is capped like the real test's), no answers between modules, break screen, score report (`#/mock/A`…) |
| `js/lessons.js` | Interactive lessons (`#/lesson/<id>`, list inside Learn), and which lesson fits a skill |
| `js/app.js`, `js/app2.js` | All other pages. In `app.js`: `taskRow`/`taskMenu`/`dayMenu` (Skip or move, Can't study today?), `missedTestCard`, `taskBar` (the Done button on reading tasks), `refresh()` (redraw without losing your place; use it instead of `route()` after an action) |
| `js/app3.js` | Log a test (tap missed question numbers), Am I on track?, share with a tutor, tutor dashboard, local-time deadlines, .ics export, `#/move` import, result form card |
| `data/bank.json` | Reading and Writing questions (855: tier 1 80, tier 2 121, tier 3 323, tier 4 331; the newest have ids `n7-…`), hand-written math, three practice tests (`mocks.A/B/C`, 98 questions each) |
| `data/lessons.json` | The interactive lessons. Step types: `say`; `pick` (first choice is the right one, shown shuffled; `y` = why for each choice; `bd`/`then` = lines on the board); `tap` (`word{note}`, `word{!note}` = right answer, `_` joins words); `graph` (`line`, `parab`, `circle` with sliders, `to` = the goal) |
| `data/content.json` | Strategy cards, grammar rules, core word deck |
| `data/words.json` | 1,117-word list with definitions written for this site, word parts |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline use and install-as-app |

**Accommodations.** Everything is in `state.settings`: `xt` (time multiplier), `xtMath` (Math only), `brk` (`''`/`extra`/`extended`/`both`), `ban`, `tts`, `ttsRate`, `ttsVol`, `ttsVoice`, `zoom`,
`theme`, `lr`, `lrH`. `js/store.js` turns them into minutes: `St.modMin('RW'|'Math')`, `St.breaks()` → `{rw, mid, math}`, `St.testMin()`, `St.testLen()`, `St.testTask()`. Never write "32 minutes", "35 minutes"
or "10-minute break" by hand on anything a student follows: use those. The numbers match the Bluebook timing chart in College Board's SAT Suite Accommodations Guide (checked Dec 2026; check again each fall).
In a full test, an approved break between two modules is saved as `m.mb = {at, min}`. Math and figures carry a spoken version (`texSay`, `chartSay`, `figSay` in `js/core.js`) as their `aria-label`: read aloud and screen readers both use it,
so a new TeX command or figure type needs its words there too.

**FAQ.** `FAQ_GROUPS` is the only place answers live. `PAGE_FAQ` lists the questions shown at the bottom of each page and `FAQ_TOP` the "Asked most" list, both by the question's exact text, so change them together.

Test dates in `js/content.js` (`DATES`) need checking against College Board each year, and so does
`BLUEBOOK_TESTS` (the official practice test numbers, 4–11 as of Dec 2026) and the `OFFICIAL` link list.
**The plan rations this site's own Reading and Writing questions** (`rwCap` in `js/plan.js`) so new ones last until test day, and fills the rest with
official Question Bank and Khan tasks. When a topic runs out, repeats are served oldest first and the student is told.
If you add a page, add it to the header or Menu page and to `PAGES` in `js/search.js`.
Only link Khan Academy pages whose address you've checked (the Digital SAT hub and Get Ready for SAT Prep: Math are in `LINKS`); name other courses in words.

Optional settings in `config.js`: `MOVE_TO` (a new address: shows a "Move my progress" banner that carries the data in
the link to `#/move`), `RESULT_URL` + `RESULT_FIELDS` (the optional "Share your result" Google Form and its pre-fill
entry ids: `start`, `latest`, `latestKind`, `weeks`, `tests`).
