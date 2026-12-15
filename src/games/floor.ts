import { motionBatch } from "../effects";
import { aim, below, dist, grid, pick, tileSize, type Game } from "../core";
export const floor: Game = {
  id: "floor",
  theme: "sky",
  angle: 0.97,
  width: 20,
  time: 60,
  track: 4,
  speed: 4.3,
  decorate(stage, w) {
    // The growing fissure also signals collapse when colors are hard to tell apart.
    const line = stage.kit.box(
      stage.root,
      "#732344",
      0,
      0,
      0,
      0.086,
      0.026,
      1,
      0,
    );
    const cracks = motionBatch(line, w.tiles.length * 3);
    const cuts = [
      [-0.09, -0.39, 0.64, 0.57],
      [-0.08, 0, -0.94, 0.41],
      [-0.07, 0.38, 0.66, 0.59],
    ];
    let last = -1;
    return () => {
      if (last === w.time) return;
      last = w.time;
      cracks.count = 0;
      for (const tile of w.tiles) {
        if (tile.off || !tile.until) continue;
        const progress = 1 - (tile.until - w.time) / 0.7;
        for (let i = 0; i < cuts.length; i++) {
          const size = Math.min(1, progress * 4 - i);
          if (size <= 0) break;
          const [x, z, a, length] = cuts[i];
          line.position.set(tile.x + x, 0.025, tile.z + z);
          line.rotation.y = a;
          line.scale.set(0.7 + progress, 1, length * size);
          line.updateMatrix();
          cracks.setMatrixAt(cracks.count++, line.matrix);
        }
      }
      cracks.visible = cracks.count > 0;
      if (cracks.visible) cracks.instanceMatrix.needsUpdate = true;
    };
  },
  setup(w) {
    w.size = w.players.length + 6;
    w.tiles = grid(w.size);
  },
  floor(w, p) {
    return w.tiles.find((t) => below(p, t))?.y ?? -100;
  },
  step(w) {
    for (let t of w.tiles)
      if (!t.off && t.until && w.time >= t.until) t.off = true;
  },
  after(w, p) {
    if (p.y < -0.65) w.kill(p);
    if (p.ground) {
      let t = w.tiles.find((t) => t.y === p.y && below(p, t));
      if (t && !t.until) {
        t.until = w.time + 0.7;
        w.event("crack", p);
      }
    }
  },
  bot(w, p) {
    let options = w.tiles
      .filter((t) => !t.until && !t.off && dist(t, p) > 0.35)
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
