# Later You

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

**Play:** https://patbing.github.io/later-you/

![later-you in a live round](screenshot.png)

Later You is a small tabletop app for one real worry. You write it down, and four voices of your later self answer in turn: tomorrow morning, one year, ten years, and age eighty. Each voice has to pick up words that were really said before it, so the underline shows where the table truly listened.

## Rules

- **Input.** Write 20 to 600 characters. Optionally add one thing you already know about it (up to 300 characters).
- **Four seats, in order.** You tomorrow morning (alloy), You in a year (nova), You in ten years (onyx), and You at eighty (fable). Each seat has its own concern: tonight and the next small step, what actually changed and what was annoying, people and habits, and what stayed in memory. Each seat has to take a side and answer a claim made before it.
- **One call per seat.** Every seat sees the concern and all earlier seats' words. It answers with JSON: `says` (60 to 110 words), `picks_up` (3 to 10 words copied from the earlier words), and `asks` (one question to you). The first call also returns an `urgent` true/false field.
- **No made-up future.** Prompts tell every seat not to say what happened or to invent events, names, dates, or numbers. The page says once that nobody at the table knows the future, and a reply that repeats that line is sent back.
- **Quotes are checked.** The engine verifies `picks_up` against the earlier words, ignoring case, punctuation, apostrophes, spacing, and line breaks. If the quote is missing, the app asks once more. If it is still missing and the rest of the reply is valid, the reply is shown without a quote mark. Verified quotes are underlined in the earlier words and named in the new reply.
- **Broken replies.** Every model reply is checked in `js/engine.js`. A bad reply gets one retry with a correction. If it is still bad, the page shows a readable error and a Try again button for that step.
- **One question back.** After the four seats, you can answer one of their four questions. Only that seat replies again, in 60 words or fewer. You can skip this step.
- **Closing card.** One call returns `agree` (where the voices overlap), `split` (where they differ), and `tonight` (one small thing to do tonight in 15 minutes or less). It does not declare a winner.
- **Sound on demand.** Each answer has a Listen button. Play all plays the answers in seat order. Speech is requested only after you press Listen or Play all. If sound fails, the text stays readable. Object URLs are revoked when you leave or start over.
- **Safety.** A short phrase list in `js/engine.js` checks for self-harm, abuse, and emergency language before any call. The first model reply can also flag `urgent: true`. If either one triggers, the seats stay closed and the page shows a short message asking you to contact someone you trust or your local emergency number now. Your answer to a seat's question gets the same phrase check. Words that also appear in ordinary questions, such as "abusive", keep the table open: a support note stays beside the answers and every prompt asks for care. Medical, legal, or money topics add a line asking you to check with a qualified professional.
- **Privacy.** `Your question goes to Pollinations and is not saved by this page.` Each new round starts clean.
- **Example.** The hand-written round in `js/demo.js` uses no model calls. The page labels it as: `Example, no sign-in needed. Written by hand, not live model output.`

## How it uses Pollinations

All network calls go through `js/api.js`. Sign in with the control at the top right; the page never asks for an API key.

- **Text model:** `openai/gpt-6-luna` with JSON output.
  - A normal round makes 4 seat calls, 0 or 1 follow-up call, and 1 closing-card call (6 calls if you answer a question, 5 if you skip).
  - Each step may make at most one extra retry call when the reply is malformed or the quote is missing.
  - Try again repeats only the failed step.
- **Speech model:** `openai/tts-1`, requested only after Listen or Play all is pressed. Voices by seat: alloy, nova, onyx, fable. A completed round keeps at most 5 clips (4 seats plus 1 follow-up) as object URLs and revokes them when you leave or start over.
- **Cost note:** `Runs on your own balance; quest credit works.`

## Run locally

Serve the folder with any static file server. There is no build step and nothing to install.

```sh
npx serve .
```

Open the address it prints. A browser with network access is needed for `<polli-connect>`, the footer badge, and live rounds. The hand-written example needs no sign-in.

## Tests

```sh
node --test
```

The tests make no network calls. They cover quote checking across case, punctuation, and line breaks; missing and short quotes; word counts; input lengths; broken model replies; safety phrases (including `"I'm dying to try it"`); prompt building; follow-up and closing-card checks; and the hand-written example.

Syntax check a file with `node --check`:

```sh
node --check js/engine.js
node --check js/app.js
node --check js/demo.js
node --check js/api.js
node --check tests/engine.test.js
```

## Files

- `index.html` — page shell, `<polli-connect>`, live region, footer badge.
- `css/style.css` — night background, top-down wooden table, paper seats, candles, responsive layout, focus states, reduced-motion rule.
- `js/engine.js` — pure rules, validators, prompts, safety lists, quote matching, underline ranges.
- `js/demo.js` — hand-written example round.
- `js/app.js` — screens, state, retry flow, audio, accessibility, and event handling.
- `js/api.js` — Pollinations calls and sign-in helpers (unchanged).
- `tests/engine.test.js` — `node --test` suite.

## Made with

Built with AI coding agents: DeepSeek V4.1 Flash wrote most of the code, Claude set the rules, ran live rounds and fixed what they showed.
