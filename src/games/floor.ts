import { aim, below, dist, grid, pick, tileSize, type Game } from "../core";
export const floor: Game = {
  id: "floor",
  theme: "sky",
  angle: 0.97,
  width: 20,
  time: 60,
  track: 4,
  speed: 4.3,
  setup(w) {
    w.size = w.players.length + 5;
    w.tiles = [0, 1, 2, 3].flatMap((l) => grid(w.size, l));
  },
  floor(w, p) {
    return w.tiles.find((t) => t.y <= p.y + 0.12 && below(p, t))?.y ?? -100;
  },
  step(w) {
    for (let t of w.tiles)
      if (!t.off && t.until && w.time >= t.until) t.off = true;
  },
  after(w, p) {
    if (p.y < -11) w.kill(p);
    if (p.ground) {
      let t = w.tiles.find((t) => t.y === p.y && below(p, t));
      if (t && !t.until) {
        t.until = w.time + 0.7;
        w.event("crack", p);
      }
    }
  },
  bot(w, p) {
    let y = Math.min(0, Math.floor((p.y + 0.12) / 3.4) * 3.4);
    let options = w.tiles
      .filter((t) => t.y === y && !t.until && dist(t, p) > 0.35)
      .sort((a, b) => dist(a, p) - dist(b, p));
    if (
      !p.target ||
      !options.includes(p.target as any) ||
      dist(p, p.target) < 0.55
    ) {
      const near = options.slice(0, w.level + 1);
      p.target =
        w.level === 2
          ? near.sort(
              (a, b) =>
                options.filter((t) => dist(t, b) < 2).length -
                options.filter((t) => dist(t, a) < 2).length,
            )[0]
          : pick(near);
    }
    let i = aim(p, p.target || { x: 0, z: 0 }, 1.9);
    i.a =
      !!p.target &&
      (dist(p, p.target) > tileSize * 1.3 || Math.random() < 0.1 * w.level);
    return i;
  },
};
