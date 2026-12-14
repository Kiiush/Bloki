import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aim,
  award,
  ballot,
  dist,
  Player,
  rank,
  World,
  winner,
  rules,
} from "../src/core";
import { games } from "../src/games";
import { blank, clean, ids, randomLook } from "../src/shared";
function players(n: number) {
  return Array.from(
    { length: n },
    (_, i) =>
      new Player(
        {
          name: "P" + i,
          id: String(i),
          kind: "bot",
          online: true,
          look: randomLook(),
        },
        i,
      ),
  );
}
test("Profiles and bounds", () => {
  const p = { look: blank(), name: "Lu" };
  assert(clean(p));
  assert(!clean({ ...p, name: "<script>" }));
  assert(!clean({ ...p, look: { ...p.look, face: -1 } }));
});
test("Tie ranking, survival, currency isolation and vote rotation", () => {
  let ps = players(4),
    w = new World(games.gold, ps);
  ps[0].score = ps[1].score = 400;
  ps[2].score = 1;
  assert.deepEqual(
    award(w).map((p) => p.total),
    [10, 10, 3, 1],
  );
  w = new World(games.king, ps);
  w.time = 1;
  w.kill(ps[3]);
  w.time = 2;
  w.kill(ps[2]);
  assert.deepEqual(
    award(w).map((p) => p.place),
    [1, 1, 3, 4],
  );
  assert.equal(rank(ps, (p) => p.total)[2].place, 3);
  for (let i = 0; i < 40; i++) {
    let opts = ballot(ids, ["spin"]);
    assert(!opts.includes("spin"));
    assert.equal(new Set(opts).size, 3);
    assert(opts.includes(winner(opts, [])));
    assert.equal(winner(opts, [opts[0]]), opts[0]);
    assert(opts.slice(0, 2).includes(winner(opts, opts.slice(0, 2))));
  }
  assert.deepEqual(ballot(["color"], ["color"]), ["color"]);
});
test("Ghost cannot collect, 2D bounds and reset", () => {
  let ps = players(3),
    w = new World(games.gold, ps),
    p = ps[0];
  p.user.kind = "phone";
  w.kill(p);
  p.input = aim(p, { x: 100, z: 0 });
  for (let i = 0; i < 600; i++) w.tick();
  assert(p.gx <= 1 && p.score === 0);
  new World(games.spin, ps);
  assert.equal(p.dead, 0);
});
test("Tile delay and all color targets reachable", () => {
  let w = new World(games.floor, players(4));
  w.tick();
  let tile = w.tiles.find((t) => t.until)!;
  for (let i = 0; i < 40; i++) w.tick();
  assert(!tile.off);
  for (let i = 0; i < 4; i++) w.tick();
  assert(tile.off);
  w = new World(games.color, players(4));
  for (let i = 0; i < 15; i++) {
    for (const p of w.alive)
      assert(
        w.tiles.some(
          (t) => t.c === w.safe && dist(t, p) < rules.speed * (w.next - w.time),
        ),
      );
    w.time = w.next;
    w.game.step!(w, 0);
    w.time = w.next;
    w.game.step!(w, 0);
  }
});
for (let n = 2; n <= 4; n++)
  for (let level = 0; level < 3; level++)
    test("15 rounds • " + n + " players • difficulty " + level, () => {
      let ps = players(n),
        times: Record<string, number[]> = {};
      for (let i = 0; i < 15; i++) {
        let id = ids[i % 5],
          w = new World(games[id], ps, level);
        for (let k = 0; k < 3620; k++) if (w.tick()) break;
        assert(w.time <= w.game.time + 0.02 && w.time > 0);
        if (id === "gold") {
          assert(w.rain);
          assert(ps.every((p) => p.y >= 0));
          assert(ps.some((p) => p.score > 0));
        }
        assert(ps.every((p) => Number.isFinite(p.x + p.y + p.z)));
        (times[id] ??= []).push(Math.round(w.time));
        award(w);
        w.dispose();
        assert(!w.tiles.length && !w.coins.length);
      }
      assert(ps.every((p) => p.total >= 15 && p.total <= 150));
      console.log(times);
    });
