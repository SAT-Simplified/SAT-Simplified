# The SAT: Simplified

A free study site for the Digital SAT: a full guide, original practice questions on a Bluebook-style screen, endlessly generated math with every answer checked by code, a Desmos method on every math question, timed modules, three full practice tests with score reports, a 15-minute starting check, interactive lessons, a day-by-day plan, a mistake log, score tracking and tutor tools.

**Live site:** https://sat-simplified.github.io/SAT-Simplified/ · **Repo:** https://github.com/SAT-Simplified/SAT-Simplified (GitHub Pages, deploys from `main`).

No accounts and no server. Everything a student does is saved in their own browser (localStorage). It works on phones and laptops, offline after the first visit, and can be installed like an app.

Students with accommodations can practice with their own extended time and breaks (College Board's exact times), read aloud, a line reader, larger text and color themes. Those tools and Bluebook's keyboard shortcuts are on the practice screen for everyone.

## Put it online with GitHub Pages (about 10 minutes, all in the browser)

1. Sign in to GitHub and click **New repository** (the **+** at the top right). Name it something short, like `sat-simplified` (the name becomes part of the link). Make it **Public**. Leave "Add a README" unticked. Click **Create repository**.
2. On the new, empty repository page, click the link **uploading an existing file**.
3. Unzip the site on your computer and open the unzipped folder. Select **everything inside it** (`index.html`, `config.js`, `sw.js`, `manifest.webmanifest`, `README.md`, `.nojekyll` and the `css`, `js`, `data`, `icons` folders) and drag it all into the upload box. Drag the contents, not the folder itself, so `index.html` ends up at the top level. Wait for every file to finish, then click **Commit changes**.
4. Go to **Settings → Pages** (left sidebar). Under **Build and deployment**, set Source to **Deploy from a branch**, Branch to **main** and folder to **/ (root)**. Click **Save**.
5. Wait one or two minutes and refresh the Pages settings. GitHub shows your link: `https://YOUR-USERNAME.github.io/sat-simplified/`. Open it on your phone and laptop to check.

`.nojekyll` is a hidden file on Mac and Linux (its name starts with a dot). If it doesn't upload, that's fine: the site works without it.

## Updating the site later (without touching anyone's progress)

1. Change the files you need to, on your computer.
2. In `config.js`, raise `VERSION` (for example `1.1.0` → `1.1.1`). This is what tells phones and installed apps to fetch the new files.
3. In the repository, click **Add file → Upload files**, drag in the changed files (keep the same folders: a changed `js/app.js` goes in the `js` folder) and **Commit changes**. GitHub replaces files with the same name.

Visitors' progress is saved in their own browsers, separately from the site's files, so updates never delete it. To keep it that way:

- **Never change the storage key** (`KEY = 'satsimplified.v1'` in `js/store.js`). A new key means everyone starts from zero.
- **Never change or reuse question ids** in `data/bank.json`. The mistake log, saved questions and stats point to questions by id. Add new questions with new ids; fix a question by editing it in place.
- **Keep the same address.** Browsers keep data per site address. Renaming the repository or the GitHub account, or moving to a custom domain, gives the site a new address, and visitors would need to move their data with a backup code. If you ever must move, tell people to copy a backup first (My data → Copy a backup code).
- New kinds of saved data are added through `migrate()` in `js/store.js`, which only adds missing pieces to old data and never removes anything.

## Settings you can change (`config.js`)

- `SITE_NAME`, `TAGLINE`: the name and the line under it.
- `CREDIT`: the footer line.
- `FEEDBACK_URL`: the Google Form where people report a problem (linked in the footer and under every checked question).
- `FEEDBACK_QID_FIELD`: the form's pre-fill field (`entry.NNN`, from the form's ⋮ → Get pre-filled link). With it, each question's report link opens the form with that question's id already filled in.
- `GOATCOUNTER`: visit counting (see below). Leave it empty for none.
- `VERSION`: raise it on every update.

If you rename the site, also change the name in `manifest.webmanifest` (the app name on phones) and the `<title>` in `index.html`.

## Counting visitors (optional)

1. Make a free account at goatcounter.com. Pick a code, like `sat-simplified`, so your dashboard is `sat-simplified.goatcounter.com`.
2. Put that code in `config.js`: `GOATCOUNTER: 'sat-simplified'`, raise `VERSION`, and upload `config.js` again.

GoatCounter uses no cookies and collects no personal data. The About page tells visitors the site counts visits.

## What's where

| Path | What it is |
|---|---|
| `index.html` | The page shell |
| `config.js` | Settings and the version number |
| `css/style.css` | All styles |
| `js/core.js` | Math and text rendering, charts, figures, and the math question generator (114 question types) |
| `js/store.js` | Saving and loading progress, migrations, combine/replace/delete, stats, backup and share codes |
| `js/explain.js` | The full explanation shown after each question (answer, why, trap, method, key terms) |
| `js/coach.js` | "Your next best step": suggestions worked out from the student's own history |
| `js/search.js` | Site search: pages, Learn sections, strategy cards, grammar rules, FAQ, official links, words |
| `js/content.js` | The guide pages (Learn) |
| `js/plan.js` | The study plan builder |
| `js/session.js` | The practice screen and how questions are picked |
| `js/app.js`, `js/app2.js` | Pages: home, today, practice, practice tests, results, words, mistake log, scores, progress, tutor, my data |
| `data/bank.json` | 855 Reading and Writing questions, 65 hand-written math questions, 3 full practice tests |
| `data/content.json` | Strategy cards, 18 grammar rules, a 156-word core deck |
| `data/words.json` | A 1,117-word list with definitions written for this site, plus word parts |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline use and install-as-app |

## Notes

- All practice questions are original. Don't add College Board questions or questions from books.
- Opening `index.html` straight from your computer won't load the questions (browsers block that). Use GitHub Pages, or run `python3 -m http.server` in the folder and open `http://localhost:8000`.
- Not affiliated with College Board. SAT, PSAT/NMSQT and Bluebook are trademarks of College Board.
