import { aim, dist, ground, island, type Game, type World } from "../core";
export const goldRules = { bronze: 0.7, silver: 0.25, max: 22, interval: 0.44 };
function spawn(w: World, rain = false) {
  if (w.coins.length >= goldRules.max + (rain ? 10 : 0)) return;
  for (let n = 0; n < 15; n++) {
    let x = rain
        ? w.zone + (Math.random() - 0.5) * 4
        : (Math.random() - 0.5) * 12.8,
      z = (Math.random() - 0.5) * (rain ? 5 : 10.4),
      r = Math.random();
    if (w.coins.some((c) => dist(c, { x, z }) < 0.65)) continue;
    // Keep the rotating rim clear of nearby ledges.
    const height = ground({ x, z });
    if (ground({ x, z }, r < 0.95 && !rain ? 0.36 : 0.44) > height + 0.15)
      continue;
    w.coins.push({
      x,
      z,
      y: height + 0.66,
      value: rain
        ? 5
        : r < goldRules.bronze
          ? 1
          : r < goldRules.bronze + goldRules.silver
            ? 3
            : 5,
    });
    break;
  }
}
export const gold: Game = {
  id: "gold",
  theme: "mine",
  time: 45,
  angle: 0.77,
  width: 19,
  action: "dash",
  track: 5,
  decorate(stage, w) {
    const k = stage.kit;
    const rain = Array.from({ length: 22 }, (_, i) =>
      k.disc(
        stage.root,
        i % 2 ? "#ffe63f" : "#fff1ad",
        0,
        0,
        0,
        0.142,
        0.062,
        9,
      ),
    );
    return (t) =>
      rain.forEach((o, i) => {
        o.visible = w.rain;
        if (!w.rain) return;
        let q = (t * 0.93 + i * 0.417) % 1;
        o.position.set(
          w.zone + 1.97 * Math.cos(i * 2.4),
          5 - 4.68 * q,
          2.24 * Math.sin(i * 4),
        );
        o.rotation.x = t * 6 + i;
        o.scale.setScalar(Math.sin(q * Math.PI));
      });
  },
  floor: island,
  finish: () => false,
  metric: (p) => p.score,
  setup(w) {
    for (let i = 0; i < 16; i++) spawn(w);
    w.zone = Math.random() < 0.5 ? -3.5 : 3.5;
  },
  step(w) {
    if (w.time >= 35 && !w.rain) {
      w.rain = true;
      w.event("rain");
      for (let i = 0; i < 8; i++) spawn(w, true);
    }
    if (w.time > w.next) {
      spawn(w, w.rain);
      w.next = w.time + (w.rain ? 0.2 : goldRules.interval);
    }
    for (let c of [...w.coins]) {
      let p = w.players
        .filter(
          (p) =>
            !p.dead && Math.abs(p.y + 0.66 - c.y) < 0.97 && dist(p, c) < 0.85,
        )
        .sort((a, b) => dist(a, c) - dist(b, c))[0];
      if (p) {
        p.score += c.value;
        w.coins.splice(w.coins.indexOf(c), 1);
        w.event("coin", p);
      }
    }
  },
  bot(w, p) {
    const cost = (c: World["coins"][number]) =>
      (dist(c, p) + 0.2 + Math.max(0, c.y - p.y - 0.7) * 0.4) /
      c.value ** (0.34 * w.level);
    let c = [...w.coins].sort((a, b) => cost(a) - cost(b))[0] || {
        x: 0,
        z: 0,
        y: 0,
      },
      i = aim(p, c);
    i.a = c.y > p.y + 1 || ground({ x: p.x + i.x, z: p.z + i.z }) > p.y + 0.15;
    i.b = dist(p, c) > 3.7 && !i.a;
    return i;
  },
};
