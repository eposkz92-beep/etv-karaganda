---
name: run-posle-titrov
description: Build, run, screenshot and drive the Киноклуб eTV site (repo posle-titrov) in headless Chromium, including the member cabinet against the Firebase emulator. Use when asked to start or serve the site, take a screenshot of a page (home, catalog, stats, photos, contacts, profile, presentation), check a UI change in the real page, sign up / rate a film in the cabinet, build members.js, or run the Firestore rules tests.
---

Киноклуб eTV is a static site in `public/` (no dev server, no bundler for the main pages) plus a
cabinet bundle `members.js` → esbuild → `public/members.js` that talks to Firebase. Drive it with
`.claude/skills/run-posle-titrov/driver.mjs`: it serves `public/` (or `dist-etv/`) on a random
localhost port, opens headless Chromium via Playwright, and runs either a canned tour (`smoke`)
or commands from stdin (`repl`). All paths are relative to the repo root.

## Prerequisites

Node 22 and the container's preinstalled global `playwright` are enough for the public site.
The cabinet additionally needs Java 21 (already in the container) and firebase-tools:

```bash
npm i -g firebase-tools@latest     # ~20 s, gives `firebase` 15.x
```

## Setup and build

```bash
npm ci --ignore-scripts
npm run build                      # rebuilds public/members.js; commit it after editing members.js
node build-members.mjs --demo      # members.demo.js (gitignored), emulator-wired cabinet
node publish.mjs                   # optional: dist-etv/ with ?v= cache-busting, what Pages/Firebase deploy
```

## Run (agent path)

Canned tour, ~10 s, exits non-zero and saves `NN-failure.png` if any step fails:

```bash
node .claude/skills/run-posle-titrov/driver.mjs smoke
```

It visits home → catalog (searches «Интерстеллар», opens the film dialog) → stats (clicks the
first year bar, which drills into the catalog) → photos → contacts → profile, then prints errors.
Screenshots → `/tmp/kinoclub-shots/01-home.png …` (change with `--out DIR`). **Open them and look.**

Your own script, one command per line on stdin (`help` lists them):

```bash
printf 'width 375\nnav home\nwait #featured .film\nshot phone-home\ngoto show.html\nsleep 2000\nshot show\nerrors\n' \
  | node .claude/skills/run-posle-titrov/driver.mjs repl --dist --out /tmp/k5
```

| command | does |
|---|---|
| `nav <hash>` | open `#hash`, wait until `#hash` is visible (`home films stats photos profile contacts`) |
| `goto <path>` | open a file, e.g. `show.html` (the 70-slide presentation) |
| `click/fill/press/select/wait <selector> …` | Playwright actions; `fill #query Интерстеллар` |
| `width <px>` | resize viewport (height 900); 375 for phone |
| `text <sel>` / `eval <js>` | print innerText / JSON of an expression |
| `shot [name] [full]` | screenshot (`full` = whole page) |
| `verify <email>` | `--demo` only: confirm a sign-up via the Auth emulator |
| `errors` | page errors + console errors, then failed/blocked requests |

Flags: `--dist` serves `dist-etv/` (run `node publish.mjs` first), `--demo` serves
`members.demo.js` as `/members.js`, `--width N`, `--out DIR`, `--port N`.
`{rand}` in a line becomes a per-run number. For iterating, run `repl` under tmux and `send-keys`;
every command prints `ok` or `ERR …` when done.

### Cabinet (sign-up, rating) against the emulator

```bash
firebase emulators:start --only "auth,firestore" --project demo-kinoclub > /tmp/emu.log 2>&1 &
timeout 120 bash -c 'until curl -sf http://127.0.0.1:8197 >/dev/null && curl -sf http://127.0.0.1:9197 >/dev/null; do sleep 1; done'
node build-members.mjs --demo
node .claude/skills/run-posle-titrov/driver.mjs repl --demo --out /tmp/k4 < .claude/skills/run-posle-titrov/demo-signup.txt
```

`demo-signup.txt` signs up `agent{rand}@example.test`, verifies the e-mail, sets nick «Агент»,
opens «Интерстеллар» and rates it 9 (4.5 stars). Shots: `01-cabinet.png`, `02-rated.png`.

## Test

With the emulator running (above):

```bash
npm test          # rules-test.mjs → "Access tests passed" (~3 s)
```

`membercheck.py` (the big two-browser cabinet check) needs Python Playwright with branded
Chrome (`channel='chrome'`); it was not run in this container. The driver's `--demo` mode covers
the same sign-up path.

Stop the emulator: `kill $(lsof -ti:9197 -sTCP:LISTEN) $(lsof -ti:8197 -sTCP:LISTEN)`.

## Run (human path)

`python -m http.server 8080 --directory public` and open http://localhost:8080 — same files the driver serves.

## Gotchas

- **The cabinet is gated by hostname.** A normal build shows «Войти на основном сайте» everywhere
  except `kinoclub-etv.web.app` (`members.js`, `init()`), and real config comes from
  `/__/firebase/init.json`, which only Firebase Hosting serves. Locally the only working cabinet is
  `--demo` + emulator. Never point tests at the real project `cinema-awards-quiz` (shared with the quiz).
- **Contacts is not a page.** `#contacts` is a footer `<section>`; `route()` only scrolls to it and
  leaves the previous `<main>` visible. Wait on `#contacts`, not `main#contacts`.
- **Charts are HTML buttons, not SVG**: `#charts .bars button` (each has `data-site=drill`;
  clicking one switches to `#films` filtered by that year).
- **Journal source race.** `journal.js` fetches `journal.json` from the live GitHub Pages site and
  locally, keeps whichever has the newer `checked` (and ≥1100 rows), and loads `app.js` only after.
  Here the github.io request is blocked (the driver aborts all non-localhost hosts), so local data
  always wins. On a machine with internet, a local `public/journal.json` edit is ignored unless
  its `checked` is newer than the live one. The blocked github.io line in `errors` is expected.
- **`app.js`, `gallery.js`, `members.js` are injected at runtime**, so `goto` returning does not
  mean the catalog exists: always `wait` for `#cards .film` / `#featured .film`.
- **Lazy album photos show as grey boxes** in a shot taken right after `nav contacts`/scrolling
  (see `06-contacts.png`); add `sleep 800` before `shot` when the photos matter.
- **Emulator accounts persist until it restarts**: reusing an e-mail fails at sign-up. Use `{rand}`.
- **`import 'playwright'` fails in ESM** (`ERR_MODULE_NOT_FOUND`) because Node ignores `NODE_PATH`
  for `import`; the driver resolves it with `createRequire` from cwd, `NODE_PATH`, then `npm root -g`.
- **`npm run build` is deterministic**: if `git status` shows no change to `public/members.js`
  after building, the committed bundle already matches `members.js`.

## Troubleshooting

- `waitForSelector: Timeout … main#contacts:not([hidden])` — see contacts gotcha (fixed in `nav`).
- `waitForSelector: Timeout … #charts svg` — there is no SVG; use `#charts .bars button`.
- `firebase-public.firebaseio.com … HTTP 403` in emulator output — update check blocked by the
  proxy; harmless, emulators still start.
- `no verification code for …` from `verify` — emulator not on :9197, or driver started without `--demo`.
