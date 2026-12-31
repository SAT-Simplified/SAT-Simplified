/* Site settings. Change these, not the code.
   SITE_NAME: shown in the header, tab title and app icon label.
   GOATCOUNTER: your GoatCounter code (the part before .goatcounter.com). Leave '' to turn counting off.
   FEEDBACK_URL: a Google Form (or any link) where people report a wrong answer. Leave '' to hide the link.
   FEEDBACK_QID_FIELD: the form's pre-fill field for the question id (entry.NNN from Get pre-filled link), so
            each question's report link opens the form with its id filled in. Leave '' if you don't use one.
   CREDIT: the line in the footer and on the About page.
   VERSION: raise it (1.1.0 → 1.1.1) every time you upload changed files, so phones and installed apps
            fetch the new version. People's saved progress is never touched by an update. */
self.SITE = {
  SITE_NAME: 'The SAT: Simplified',
  TAGLINE: 'Free Digital SAT prep: learn it, practice it, track it.',
  GOATCOUNTER: 'sat-simplified',
  FEEDBACK_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSdZzhLaOmbTT9MDcjiPwXB6CH3_jjluyG8mxDnBK7YL-ahXXQ/viewform',
  FEEDBACK_QID_FIELD: 'entry.1895735019',
  CREDIT: 'Made by Aboud, a student who took the Digital SAT and turned what worked into a free site. Built with help from Claude, an AI model.',
  // Optional "Share your result" form (leave '' to hide it). Fields are the form's pre-fill entry ids.
  RESULT_URL: 'https://docs.google.com/forms/d/e/1FAIpQLSfQNE8snWwWCJQvWN9wBu1ExUh8RB2ExrvYAd3Kiv0jvmIKwA/viewform',
  RESULT_FIELDS: { start: 'entry.2074085952', latest: 'entry.887099448', latestKind: 'entry.764616499', weeks: 'entry.1793764978', tests: 'entry.1699460537' },
  // If the site ever moves: the new address (e.g. 'https://example.com/'). Shows a "Move my progress" banner here.
  MOVE_TO: '',
  VERSION: '1.11.0',
  /* every script, in loading order. index.html and sw.js both read this list, so a page always loads one matching set, even in the minutes after an update */
  FILES: ['js/core.js', 'js/store.js', 'js/content.js', 'js/plan.js', 'js/howto.js', 'js/desmos.js', 'js/desmos-hand.js', 'js/explain.js', 'js/session.js', 'js/coach.js', 'js/adapt.js', 'js/search.js', 'js/app.js', 'js/saved.js', 'js/app2.js', 'js/access.js', 'js/lessons.js', 'js/app3.js', 'js/tests.js', 'js/decide.js']
};
