# The SAT: Simplified

A free, public Digital SAT study site: a full guide, original practice questions on a
Bluebook-style screen, endlessly generated math with every key checked by code, timed
modules, two adaptive practice tests, a study plan, a mistake log, scores, progress,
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
   day's override in `state.dayMins`). Keep block keys stable (`weakrw`, `qb`, `cb`, …): ticks are keyed by them.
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
5. Look at it: `python3 -m http.server 8000` in the repo, open
   `http://localhost:8000/#/` at desktop width and at 390 px, and click through what you
   changed (a practice session, Today, My data). No console errors, no sideways scrolling.
6. Commit with a plain message, push to `main`, wait about a minute for the
   "pages build and deployment" run in the Actions tab, then confirm the live site shows
   the change (fetch `config.js` and check the new VERSION).
7. Tell them in a few lines what changed and that it's live.

## Content rules

- **All practice questions are original.** Never add College Board, Bluebook, Question
  Bank, Khan Academy or prep-book questions.
- **Nothing personal about the maker** anywhere on the site: no name beyond the credit
  line in `config.js`, no scores, no story.
- Every answer key must be checked: brute-force or plug numbers into every math key.
  Balance answer letters across a set; the key shouldn't usually be the longest choice;
  explanations refer to choices by content, not by letter.
- Explanations should be detailed and easy to follow: the reasoning step by step, why the
  tempting wrong choices are wrong, and a quick check.
- Math markup is a `$...$` TeX subset (`\frac`, `\sqrt`, `^{}`, `\le`, `\pi`, `\theta`...);
  charts are `<chart>{json}</chart>` and figures `<fig>{json}</fig>` (see `js/core.js`).

## What's where

| Path | What it is |
|---|---|
| `index.html` | Page shell; loads every file with `?v=VERSION` |
| `config.js` | Name, tagline, credit, GoatCounter code, feedback link, **VERSION** |
| `css/style.css` | All styles |
| `js/core.js` | Text/math rendering, charts, figures, the math generator (85 templates: tiers 1–2 easier, 3–4 hard) |
| `js/store.js` | Saving, migration, combine/replace/delete, stats, backup and share codes |
| `js/explain.js` | The full explanation block and the plain-English glossary |
| `js/coach.js` | "Your next best step" suggestions from the visitor's own history |
| `js/adapt.js` | The plan's math: skill weakness model, difficulty bands (question tiers), on-track forecast, where the points are |
| `js/search.js` | The site search (pages, Learn sections, cards, rules, FAQ, official links, word list) |
| `js/content.js` | Learn pages, FAQ, test dates, resources |
| `js/plan.js` | Study plan builder (and why each task is on the list) |
| `js/session.js` | Bluebook-style practice screen and question picking |
| `js/app.js`, `js/app2.js` | All other pages |
| `js/app3.js` | Log a test (tap missed question numbers), Am I on track?, share with a tutor, tutor dashboard, local-time deadlines, .ics export, `#/move` import, result form card |
| `data/bank.json` | Reading and Writing questions, hand-written math, two practice tests |
| `data/content.json` | Strategy cards, grammar rules, core word deck |
| `data/words.json` | 1,117-word list with definitions written for this site, word parts |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline use and install-as-app |

Test dates in `js/content.js` (`DATES`) need checking against College Board each year, and so does
`BLUEBOOK_TESTS` (the official practice test numbers, 4–11 as of Dec 2026) and the `OFFICIAL` link list.
If you add a page, add it to the header or Menu page and to `PAGES` in `js/search.js`.

Optional settings in `config.js`: `MOVE_TO` (a new address: shows a "Move my progress" banner that carries the data in
the link to `#/move`), `RESULT_URL` + `RESULT_FIELDS` (the optional "Share your result" Google Form and its pre-fill
entry ids: `start`, `latest`, `latestKind`, `weeks`, `tests`).
