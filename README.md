# How to make a multiplayer game with OpenAI Astra

A worked example you can follow step by step: **OpenAI Astra** (GPT-6.3 Astra in ChatGPT) writes a
single-player 3D browser game as one HTML file that plays right in ChatGPT, then **Edgegap** takes
it online with one authoritative server per race, plus a matchmaker if you want a Find match button.
Lantern Drift, a night-time race where 4 hover boats collect glowing lanterns on a lake and ram each
other to scatter half of a rival's haul, is the game built here.

This repo is a recipe, not a live demo. Nothing in it runs on its own: you create your own Edgegap
app version (and matchmaker), play, and remove them when you're done. Each server stops itself when
its race ends, so you only pay while people play.

```
Astra (ChatGPT, Work mode) ──writes──> artifact/lantern-drift.html  (one HTML file, 3D with Three.js,
                                  │  rules between                    solo race vs bots, plays in ChatGPT)
                                  │  /* RULES:BEGIN */ ... /* RULES:END */
                                  │
     tools/split-artifact.mjs ──copies the block──> client/rules.js (ES module, generated)
                                                       │
your page ──Find match──> Edgegap matchmaker ──starts──> one Node.js server per race
     <──────────── wss://<id>.pr.edgegap.net:<port> ──  runs rules.js at 60 Hz,
                                                        fills seats with bots,
                                                        stops itself after the race
```

Verified on Edgegap on 2026-12-15: two browser tabs joined one server in Toronto directly
(`?server=`) and raced with two bots for the full 90 seconds; the server ended the race on Astra's
own win event, showed the standings and stopped itself. Through the matchmaker, two headless players were matched onto one server in 15 seconds, raced the
full 90 seconds, and the server stopped itself 11 seconds after the race; then two browser tabs
clicked **Find match** and landed in the same race with two bots, and the server stopped itself after
both left. Cost of a race: one 0.25 vCPU
server for about two minutes.

## What you need

- A ChatGPT account with GPT-6.3 Astra in the model picker. Astra is offered in **Work** mode (the
  Chat/Work switch at the top of chatgpt.com); the game here was made with the effort slider on
  Light, the default.
- An Edgegap account (app.edgegap.com). The free tier is enough: one matchmaker that stops about
  3 hours after each start, one server at a time.
- A GitHub repo. GitHub Actions builds the server image, so you don't need Docker on your computer.
- Node.js 22 to run the split script and the local tests.
- Optional but recommended: an AI coding agent with the Edgegap MCP server connected
  (`https://mcp.edgegap.com/mcp`). Its `edgegap-openai-astra` skill holds the prompts, the split
  script, the server and page templates, the matchmaker config and the tests used here.

## Values you will fill in

| Placeholder | Where it comes from | Where it goes |
|---|---|---|
| `<registry-project>` | Edgegap dashboard > Container Registry (looks like `edgegap-xxxxxxxx`) | GitHub variable `EDGEGAP_REGISTRY_PROJECT` |
| registry username / token | Container Registry > Credentials | GitHub secrets `EDGEGAP_REGISTRY_USERNAME`, `EDGEGAP_REGISTRY_TOKEN` (never in the code) |
| `<image-tag>` | The build summary of the Server image workflow (`YYYYMMDD-HHMM`) | App version tag and name, `matchmaker/lantern-drift.json` |
| `<server-url>` | Deployments > your deployment: `wss://<fqdn>:<external port>` | `?server=` on the page URL (step 6) |
| `<page-origin>` | Where you serve `client/` (`http://localhost:8080`, `https://<org>.github.io`...) | `allowed_cors_origins` in `matchmaker/lantern-drift.json` |
| `<matchmaker-url>`, `<matchmaker-token>` | Matchmaker page > API URL and Auth Token | `client/config.js` |

The matchmaker Auth Token is a client token: it can only ask for matches and is made to ship in
game pages. Never put your Edgegap API token in the page, the repo or the image.

## Step 1: Ask Astra for a game that can go online

On chatgpt.com, switch to **Work**, check the model picker says GPT-6.3 Astra, and send the prompt.
Astra works on its own for a few minutes (it wrote the file, ran the rules in Node and checked the
page in a headless browser) and answers with a `Lantern Drift.html` output that plays in a side
panel. The server needs the rules on their own, so the prompt asks Astra to keep every rule between
two exact marker lines, with nothing from the browser or Three.js inside. The file stays one file
that plays in ChatGPT, and a script copies the block out for the server (step 2).

The prompt used for Lantern Drift, verbatim, in a new Work chat:

> Build a small 3D browser game as a single HTML file called "Lantern Drift", using Three.js loaded
> from a CDN with an import map (no build step, no other libraries), and let me play it here.
> Gameplay: 4 hover boats on a round night-time lake (radius 40 units) steer with WASD/arrow keys
> with drift (velocity + friction). 12 glowing lanterns float on the water; touching one collects it
> and a new one appears at a random spot 3 s later. Ramming another boat at speed makes it drop half
> of its lanterns (rounded down), which reappear on the water nearby; a boat that was just rammed
> can't be rammed again for 1 s. Boats bounce off the lake edge. After 90 seconds the boat with the
> most lanterns wins, then a results screen and restart. The human plays against 3 simple bots.
> Chase camera behind the player's boat, score board for all 4 boats, timer. VERY IMPORTANT
> architecture: put ALL game rules in one block between the exact lines `/* RULES:BEGIN */` and
> `/* RULES:END */`, with NO window, document, THREE, canvas, audio, requestAnimationFrame or timers
> inside, and no import or export keyword. The rules work on the flat lake plane (x, z) only. The
> world is plain data (objects, arrays, numbers, strings; no classes or Maps). The block defines
> createWorld() that returns a world with no players, addPlayer(world, id, name, isBot) that places
> each new player at its own free start spot (up to 4 players, any ids), removePlayer(world, id),
> setInput(world, id, {up,down,left,right}) that works for every player, step(world, dt) that moves
> bot players itself with botInput() and returns an array of events ({type:'collect', id},
> {type:'ram', by, target, dropped} and {type:'win', winner}), and botInput(world, id) using only
> positions and lanterns. Everything else (Three.js rendering, keyboard input, calling step() at
> 60 Hz) stays outside the block. Also expose `window.__LANTERN_DRIFT__` with the current world for
> testing. Give me the complete HTML file.

For your own game, change the gameplay sentences and keep the architecture part as it is.

> **Pitfall:** type the marker lines inside backticks, as above. Typed as plain text, the ChatGPT
> composer turns `/* RULES:BEGIN */ and /* RULES:END */` into italics and drops the asterisks, so
> Astra never sees the exact lines.

Why the prompt is shaped this way:

| Prompt detail | Why it matters online |
|---|---|
| Rules between the markers, no `window`/`document`/`THREE`/canvas/timers, no `import`/`export` | The file still plays in ChatGPT, and the block runs unchanged in Node.js on the server. No port, no drift between solo and online. |
| The rules work on the flat (x, z) plane | The game looks 3D, but the server needs no Three.js: bobbing, camera and lights stay in the page. |
| The world is plain data | The server sends its world over the network as JSON, and the page draws it with Astra's own Three.js scene. |
| `createWorld()` with no players, a start spot per `addPlayer()`, `setInput()` for every player, bots moved inside `step()` | The server seats its own players with its own ids and fills the empty seats with bots. Asking up front means no fix prompt. |
| `step(world, dt)` returns events, including `win` | The server forwards collects and rams for effects, and ends the race on Astra's win event. |
| `window.__LANTERN_DRIFT__` | The test hook OpenAI's own game guide recommends: browser tests can read the world without screenshots. |
| Drifting, bumping, collecting | The game still feels right with 50 to 100 ms of network delay. Pick slippery movement, pushing, slow shots or turn-based play; avoid precise platforming, rhythm or instant-hit aiming. |

**Play it before you save it.** Click **Start race** in the output panel and check that the bots go
for lanterns. Astra's Lantern Drift was right on the first answer; no fix prompt was needed.

**Get the file out.** The output panel is a sandboxed frame, so the code can't be copied from it.
Send one more message, "Paste the complete Lantern Drift.html file, unchanged, in one code block.",
click **Copy code** on that block and save the clipboard unchanged as `artifact/lantern-drift.html`.
That commit is tag `before` here. `PROMPTS.md` has both prompts.

**Done when:** the file plays solo with moving bots, and it contains both marker lines.

## Step 2: Split out the rules

```
node tools/split-artifact.mjs artifact/lantern-drift.html --page
```

- Copies the block into `client/rules.js`, adds `export { createWorld, addPlayer, ... }` for every
  top-level name, and marks the file as generated.
- Refuses a block that uses `window`, `document`, `canvas`, timers, `console`, `import`/`export` and
  other browser-only or module code, with the line, and refuses one that lacks any of the six
  functions.
- `--page` (first time only) writes `client/index.html`: Astra's page with the block removed and an
  import of the rules as the first line of its `<script type="module">`. Astra's import map for
  Three.js stays as it is. This is the page you make online in step 3.

When you change the game later with Astra, save the new file over `artifact/lantern-drift.html` and
run `npm run split`. CI runs `npm run check:rules`, which fails when `client/rules.js` no longer
matches the file, so the server can never run old rules.

**Done when:** `npm run check:rules` prints `client/rules.js matches artifact/lantern-drift.html`.

## Step 3: Add online play

The prompt for an AI coding agent with the Edgegap MCP:

> Make this game OpenAI Astra wrote online multiplayer on Edgegap. Use the Edgegap MCP and its
> edgegap-openai-astra skill. Keep the solo mode, add a Find match button, 2 to 4 players per
> match, bots fill empty seats. Ask me before you create anything in my Edgegap account.

What gets added (all of it is in this repo, ready to copy):

| File | What it does |
|---|---|
| `tools/split-artifact.mjs` | Step 2: the rules block becomes `client/rules.js`; `--check` keeps them in sync. |
| `server/main.js`, `room.js`, `edgegap.js`, `util.js` | Edgegap templates: connections, phases (waiting, countdown, playing, over), bots, the self-stop when the race ends. |
| `server/game.js` | About 80 lines that wrap `client/rules.js`: take the four buttons from players, seat them in join order (Astra's `addPlayer()` gives each boat the next free slot, which is also its color), run `step()` (it moves the bots), score each player by the lanterns they hold, end on Astra's win event, send the world 20 times a second. The only server file you adapt to your game. |
| `client/online.js`, `client/net.js` | Find match through the Edgegap JS SDK, then the WebSocket to the race server, with retries while the server boots. |
| `client/index.html` | Astra's page, plus about 70 lines: the Edgegap SDK next to Three.js in the import map, Find match / Local server / Cancel buttons on the start panel, drawing the server's world with Astra's scene, easing boats between updates, waiting, countdown and standings on Astra's panel, your boat marked "(you)" on the board, the chase camera on your boat instead of player 0, closing the socket when the tab closes. Start race and Enter still start a solo race only. |
| `client/config.js` | `<matchmaker-url>` and `<matchmaker-token>`, empty until step 7. |
| `server/Dockerfile` | Node 22 image with `server/` and `client/rules.js`. |
| `tests/local-match.mjs` | Two headless players race against a local server. Runs in CI on every build. |
| `tests/e2e.mjs` | The same through the real matchmaker and a real Edgegap server, then checks the server stopped itself. |

The server never trusts the browser: it only accepts four booleans, and decides movement, rams,
dropped lanterns and the clock itself. Astra's page used player id `0` for the human and pointed the
camera at `world.players[0]`: solo play keeps that, and online the page uses the server's player id
for the camera and the "(you)" label. Between online races the server's world can have no boats
yet, so the camera falls back to the lake centre.

**Done when:** `npm install && npm run test:local` prints `PASS`, and two tabs on the local page
(**Local server :7777**) see the same race.

## Step 4: Build the server image with GitHub Actions

`.github/workflows/server-image.yml` builds the server on every push to `main` (and on demand),
checks the rules match Astra's file, runs the local match test, and pushes the image to the
Edgegap Container Registry as `registry.edgegap.com/<registry-project>/lantern-drift:<image-tag>`.

One-time setup in the GitHub repo (Settings > Secrets and variables > Actions):

1. Variable `EDGEGAP_REGISTRY_PROJECT` = `<registry-project>`.
2. Secrets `EDGEGAP_REGISTRY_USERNAME` and `EDGEGAP_REGISTRY_TOKEN` from the Credentials box. Don't
   click Regenerate Token if other projects already push to that registry.

> **Pitfall:** with its default settings, `docker/build-push-action` adds provenance attestations,
> which wrap the image in a multi-manifest index. Edgegap then fails with "Unable to pull image from
> registry". Keep `provenance: false` and `sbom: false` in the workflow, as this repo does.

**Done when:** the workflow's summary shows `Pushed registry.edgegap.com/...:<image-tag>`.

## Step 5: Create the app version in the Edgegap dashboard

Applications > Create application (`lantern-drift`), then the version form:

| Setting | Value | Why |
|---|---|---|
| Version name | `<image-tag>` | Easy to match builds to versions. |
| vCPU | 0.25 (512 MB RAM) | Plenty for a 4-boat Node.js race. |
| Registry | Edgegap (registry.edgegap.com), repository `<registry-project>/lantern-drift`, tag `<image-tag>` | The dashboard fills the pull credentials. |
| Max duration | 30 minutes | A backstop: the server normally stops itself much earlier. |
| Restart policy | Never | A crashed match should end, not restart half-played. |
| Port | 7777, protocol **WS**, name `gameport`, **TLS Upgrade on** | Pages on https can only open `wss://`. Edgegap adds TLS in front, so the server stays plain `ws`. |
| Env `EMPTY_TIMEOUT_S` | 15 | Stop 15 s after the last player leaves. |
| Env `FIRST_JOIN_TIMEOUT_S` | 60 | Stop if nobody connects. |
| Env `RESULTS_SECONDS` | 8 | Results screen length before the server stops. |

To ship a new server build later, change the tag on the version and save. Running matches are not
affected.

**Done when:** the version shows the port `7777 WS gameport` with TLS Upgrade `true` and the three
env vars.

## Step 6: Play online without a matchmaker

The quickest way online, and enough for playing with friends: start one server and share its
address.

1. Deployments > Create deployment, pick `lantern-drift` and `<image-tag>`, and place it near the
   players (or let your coding agent call `edgegap_deploy` through the Edgegap MCP).
2. When it is Ready, copy the `gameport` address: `wss://<fqdn>:<external port>` is `<server-url>`.
3. Everyone opens `<page>?server=<server-url>`. The page joins that server straight away. Bots fill
   the empty seats, and the race starts 15 seconds after the first player joins.

**Done when:** two windows on that URL play the same match, and the deployment disappears from the
list by itself once the match is over and everyone has left.

## Step 7: Add the matchmaker (optional)

For a **Find match** button that groups strangers and starts a server for each match:

1. In `matchmaker/lantern-drift.json`, set `application.version` to `<image-tag>` and list every
   `<page-origin>` in `allowed_cors_origins` (scheme + host + port; the file starts with
   `http://localhost:8080`).
2. Matchmakers > Create Matchmaker, upload the file, **Create and Start**. The dashboard may warn
   that the image "is not cached" or "not valid" when it can't check a private registry: continue,
   the end-to-end test proves it.
3. Copy the **API URL** and **Auth Token** into `client/config.js` (or a git-ignored
   `client/config.local.js` with the same shape, or `?mm=<url>&token=<token>` on the page URL).

The profile `lantern-drift` matches 2 to 4 players. After 20 seconds in the queue, a lone player gets a
race on their own and bots fill the other seats, so nobody waits forever.

**Done when:** the matchmaker shows ONLINE and **Find match** on the page says "Searching for
players...".

## Step 8: Prove it end to end

1. Serve the page: `npm run client`, then http://localhost:8080 (or publish `client/` with
   `.github/workflows/pages.yml`, and add `https://<org>.github.io` to the CORS list).
2. Actions > **Matchmaker e2e** > Run workflow (it reads `client/config.js`). Two headless players
   queue, land on the same server, play a match, and the test checks that the server stopped
   itself. The passing run for this example:

   ```
   e2e-1: SEARCHING after 3s
   e2e-1: MATCH_FOUND after 13s
   e2e-1: HOST_ASSIGNED after 15s
   server: wss://<id>.pr.edgegap.net:<port>
   result: e2e-1 wins!; scores: e2e-1 67, e2e-2 41, Rusty (bot) 41, Zed (bot) 21
   deployment stopped itself 11s after the match
   PASS
   ```
   The same two headless players can also play on a server you started yourself in step 6:
   `SERVER_URL=wss://<fqdn>:<external port> node tests/local-match.mjs`.

3. Open the page in two browser windows and click **Find match** in both within 20 seconds. Both
   land in the same match with two bots, on a server near you. `?autoplay=1` on the URL starts
   Find match on page load.
4. In the dashboard's Deployments list, nothing stays running after the match.

**Done when:** the e2e workflow prints `PASS` and the two windows played one match together.

## Step 9: Clean up

Nothing here should run non-stop:

- Each match server stops itself when the match ends (or 15 s after everyone leaves, or 60 s if
  nobody joins; 30 minutes at most). Stop a direct deployment from step 6 yourself if nobody joined
  it.
- **Stop or delete the matchmaker** when you're done testing. On the free tier it stops by itself
  about 3 hours after each start; Start or Quick Restart brings it back for the next session.
- If you published the page, players only get "Could not find a match" while the matchmaker is
  off; **Start race** (solo vs bots) keeps working. Unpublish it (Settings > Pages) if you don't want it up.
- The app version, registry images and GitHub secrets cost nothing while idle.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `split-artifact: markers not found` | The file lost the marker lines. Ask Astra to put back the exact lines `/* RULES:BEGIN */` and `/* RULES:END */`, typed in backticks (the composer turns them into italics otherwise). |
| `split-artifact: the rules block uses browser-only or module code` | It names the line. Ask Astra to move that code outside the block (Three.js, drawing, sounds and timers belong to the page). |
| CI fails at "client/rules.js matches the artifact's rules block" | You saved a new file without running `npm run split`. Run it and commit `client/rules.js`. |
| Deployment log: "Unable to pull image from registry" | `provenance: false` / `sbom: false` in the build, check the registry secrets, then put the new tag on the version. |
| Find match fails immediately in the browser | The page's origin is missing from `allowed_cors_origins`, the matchmaker is stopped, or `client/config.js` has the wrong URL or token. |
| "Server starting, connecting (n/10)" | Normal for a few seconds after a server is assigned. If it never connects, check the port is WS with TLS Upgrade on. |
| Matched but the page shows nobody else | Both players must queue within 20 seconds of each other, or each gets their own match with bots. |
| Servers keep running | Check the env vars in step 5 and that restart policy is Never. The 30-minute max duration stops them anyway. |

## Make your own

1. Run the step 1 prompt with your own game idea, keeping the architecture part. Play it, then save
   the file as `artifact/<game>.html`.
2. Copy `tools/`, `server/`, `client/online.js`, `client/net.js`, `client/config.js`, `tests/`,
   `matchmaker/` and `.github/workflows/` from this repo, run the split with `--page`, then adapt
   `server/game.js` to your rules (mostly the snapshot fields), `playLikeABot()` in
   `tests/headless-player.mjs`, and the online part of `client/index.html`.
3. Follow steps 4 to 9 with your own placeholders.

## Repo layout

- `artifact/lantern-drift.html`: Astra's file, unchanged. The source of the rules.
- `PROMPTS.md`: the prompts, and what Astra did.
- `tools/split-artifact.mjs`: copies the rules block into `client/rules.js`, checks it, keeps it in sync.
- `client/rules.js`: generated from the artifact. Imported by the page and by the server.
- `client/index.html`: Astra's page with online play added; `client/online.js`, `net.js`, `config.js`: Edgegap JS SDK matchmaking, the WebSocket client, the matchmaker settings.
- `server/`: room, phases, bots, self-stop (Edgegap templates); `game.js` wraps the rules.
- `matchmaker/lantern-drift.json`: matchmaker config to upload in the Edgegap dashboard.
- `tests/`: local match test and matchmaker end-to-end test.
- `.github/workflows/`: server image build, matchmaker e2e, optional GitHub Pages.

## Run locally

```
npm install
npm run server        # ws://localhost:7777
npm run client        # http://localhost:8080 -> "Local server :7777" (open two tabs)
npm run test:local    # rules in sync + two headless players play a full match
```

Credits: game design, rules and Three.js scene by OpenAI Astra (GPT-6.3 Astra in ChatGPT); Edgegap
integration from the Edgegap MCP skills (`edgegap-openai-astra`, `edgegap-threejs`).

License: MIT (see `LICENSE`).
