# Prompts

## Astra: the solo game

Sent on 2026-12-15 in a new chat on chatgpt.com, in **Work** mode (the Chat/Work switch at the top),
model picker on **GPT-6.3 Astra** with the effort slider on Light, the default. Astra is offered in
Work mode; Chat mode uses another model.

The architecture part is the one from the Grok and Gemini samples (empty `createWorld()`, a start
spot per `addPlayer()`, `setInput()` for every player, bots driven inside `step()`), adapted to a
3D game: Three.js through an import map, rules on the flat (x, z) plane only, and the test hook
OpenAI's own game guide recommends (`window.__LANTERN_DRIFT__`).

The markers are in backticks because the ChatGPT composer turns `/* ... */` typed as plain text
into italics and drops the asterisks.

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

Astra worked for 3 min 49 s: it wrote the file, ran the rules on their own in Node, and checked the
page in a headless browser, then answered with a `Lantern Drift.html` output that plays in the side
panel (Start race, W/S thrust, A/D steer).

## Getting the file out

The output's preview runs in a sandboxed frame, so the code can't be copied from it. One more
message got the file as text:

> Paste the complete Lantern Drift.html file, unchanged, in one code block.

**Copy code** on that block put the file on the clipboard (295 lines); it is kept unchanged as
`artifact/lantern-drift.html` (git tag `before`).

No fix prompt was needed: `createWorld()` returns no players, `addPlayer()` gives each boat the first
free slot (which is also its color), `setInput()` accepts every player and `step()` drives the bots
and ends the race with a `win` event after 90 s, as asked.
