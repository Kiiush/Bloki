import {
  aim,
  below,
  clamp,
  dist,
  fall,
  grid,
  pick,
  shuffle,
  type World,
  type Game,
} from "../core";
export const paints = [
    "#ff4b67",
    "#287bff",
    "#ffcf1c",
    "#16c88a",
    "#b853fc",
    "#ff832c",
  ],
  symbols = ["♥", "●", "★", "▲", "◆", "✚"];
function change(w: World) {
  const count = Math.min(6, 4 + (w.cycle >= 5 ? 2 : w.cycle >= 3 ? 1 : 0));
  w.safe = Math.floor(Math.random() * count);
  let order = shuffle(w.tiles);
  order.forEach((t, i) => {
    t.off = false;
    t.c = i % count;
  });
  let limit = [5, 4.5, 4, 3.5, 3][w.cycle] ?? 2.15;
  for (let p of w.alive) {
    let nearest = w.tiles
      .filter((t) => t.c === w.safe)
      .sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (dist(p, nearest) > limit * 2.2)
      w.tiles.slice().sort((a, b) => dist(p, a) - dist(p, b))[0].c = w.safe;
    p.target = undefined;
  }
  w.next = w.time + limit;
  w.drop = false;
  w.cycle++;
}
export const color: Game = {
  id: "color",
  theme: "dance",
  time: 60,
  angle: 0.93,
  width: 19,
  track: 7,
  decorate(stage, w) {
    const k = stage.kit;
    const bars = Array.from({ length: 28 }, (_, i) =>
      k.box(
        stage.root,
        paints[i % paints.length],
        i % 2 ? 8.3 : -8.3,
        -1,
        Math.floor(i / 2) - 6.5,
        0.66,
        1,
        0.68,
        0.12,
      ),
    );
    return (t) =>
      bars.forEach((o, i) => {
        o.scale.y =
          0.74 +
          1.44 * (1 + Math.sin(i * 0.68 + t * 7.23)) * (w.drop ? 1 : 0.58);
        o.position.y = -1.65 + o.scale.y / 2;
        if (w.drop) o.material = k.mat(paints[w.safe]);
        else o.material = k.mat(paints[i % paints.length]);
      });
  },
  setup(w) {
    w.tiles = grid(8);
    change(w);
  },
  floor(w, p) {
    return w.tiles.some((t) => below(p, t)) ? 0 : -100;
  },
  after: fall,
  step(w) {
    if (w.time < w.next) return;
    if (w.drop) change(w);
    else {
      w.drop = true;
      w.next = w.time + 1.32;
      for (let t of w.tiles) t.off = t.c !== w.safe;
      w.event("fall");
    }
  },
  bot(w, p) {
    let opts = w.tiles
      .filter((t) => t.c === w.safe)
      .sort((a, b) => dist(p, a) - dist(p, b));
    p.target ??= pick(opts.slice(0, 3 - w.level));
    let i = aim(p, p.target!, 1.3 + w.level * 0.12);
    if (
      !w.drop &&
      w.next - w.time > 1.1 &&
      dist(p, p.target!) < 0.46 &&
      Math.random() < 0.1
    )
      i.a = true;
    return i;
  },
};
