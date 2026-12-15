// Lantern Drift on the server. The rules are client/rules.js, generated from Astra's HTML file by
// tools/split-artifact.mjs: the same code the page runs for solo play. Here the server owns the
// world and players only send their four buttons.
// Implements the room.js game contract from the edgegap-threejs skill (assets/server/game.js).

import * as R from "../client/rules.js";
import { ranking } from "./util.js";

const r2 = (v) => Math.round(v * 100) / 100;

export function createGame() {
  let world = R.createWorld();
  let events = []; // collects, rams and the win since the last snapshot, for client effects

  return {
    name: "lantern-drift",
    // Bots fill every empty seat, so 1 to 4 humans always race 4 boats. Astra's rules end the race
    // after 90 s themselves; matchSeconds is only a backstop.
    config: { tickHz: 60, sendHz: 20, maxPlayers: 4, botFill: 4, matchSeconds: 120 },
    info: () => ({ radius: world.radius, seconds: 90 }),

    addPlayer(p) {
      R.addPlayer(world, p.id, p.name, p.bot);
    },
    removePlayer(p) {
      R.removePlayer(world, p.id);
    },
    // Never trust the wire: four booleans, nothing else. step() drives the bots itself.
    input(p, msg) {
      R.setInput(world, p.id, { up: msg.up === true, down: msg.down === true, left: msg.left === true, right: msg.right === true });
    },
    // A fresh world for each race, seated in join order (Astra's addPlayer() gives each boat the
    // first free slot, which is also its color).
    start(room) {
      world = R.createWorld();
      for (const p of room.players.values()) R.addPlayer(world, p.id, p.name, p.bot);
      events = [];
    },
    reset() {
      world = R.createWorld();
    },

    // Score = lanterns held, read from the world.
    update(dt, room) {
      for (const e of R.step(world, dt)) events.push(e);
      for (const rp of room.players.values()) rp.score = world.players.find((p) => p.id === rp.id)?.score ?? 0;
    },

    result(room) {
      if (!world.over) return null;
      const w = room.players.get(world.winner);
      return { winner: w ? `${w.name} wins!` : "Shared win!", ranking: ranking(room) };
    },
    timeUp(room) {
      const best = [...room.players.values()].sort((a, b) => b.score - a.score)[0];
      return { winner: `Time! ${best ? best.name : "Nobody"} wins`, ranking: ranking(room) };
    },

    // The world is plain data, so the snapshot is the world itself, rounded. The page draws it with
    // Astra's own Three.js scene, and the test players feed it to botInput().
    snapshot() {
      const s = {
        radius: world.radius,
        time: r2(world.time),
        over: world.over,
        winner: world.winner,
        lanterns: world.lanterns.map((l) => ({ x: r2(l.x), z: r2(l.z) })),
        players: world.players.map((p) => ({
          id: p.id, name: p.name, isBot: p.isBot, slot: p.slot, score: p.score, immune: r2(p.immune),
          x: r2(p.x), z: r2(p.z), vx: r2(p.vx), vz: r2(p.vz), angle: r2(p.angle), input: p.input,
        })),
        ev: events,
      };
      events = [];
      return s;
    },
  };
}
