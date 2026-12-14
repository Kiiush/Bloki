import { aim, center, dist, disc, fall, type Game } from "../core";
export const spin: Game = {
  id: "spin",
  theme: "gear",
  time: 60,
  angle: 0.8,
  width: 19,
  track: 6,
  floor: disc,
  setup(w) {
    w.high = Math.PI;
  },
  step(w, dt) {
    w.omega = 1.05 + Math.max(0, w.time - 15) * 0.042;
    w.low += w.omega * dt;
    if (w.time >= 30) w.high -= (1.2 + Math.max(w.time - 45, 0) * 0.085) * dt;
  },
  after(w, p) {
    fall(w, p);
    if (p.dead || p.hit) return;
    let d = dist(p, center);
    if (d < 1.22) {
      let a = Math.atan2(p.z, p.x);
      p.x = 1.22 * Math.cos(a);
      p.z = 1.22 * Math.sin(a);
    }
    for (let [a, k] of [
      [w.low, 1],
      [w.high, -1],
    ]) {
      let x = Math.cos(a),
        z = Math.sin(a);
      if ((k < 0 && (w.time < 30 || p.y < 0.92)) || (k > 0 && p.y > 0.69))
        continue;
      if (p.x * x + p.z * z > 0 && Math.abs(p.x * z - p.z * x) < 0.54)
        w.hit(p, -k * z, x * k, 10.8 + w.time * 0.073);
    }
  },
  bot(w, p) {
    let a = Math.atan2(p.z, p.x),
      lead = (((a - w.low) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
      r = 3.7 + 0.5 * Math.sin(w.time + p.slot);
    let i = aim(p, { x: r * Math.cos(a + 0.12), z: r * Math.sin(a + 0.12) });
    let danger =
      Math.cos(w.high - a - (0.48 + w.level * 0.06)) > 0.8 && w.time >= 30;
    i.a = lead / w.omega < 0.52 + (2 - w.level) * 0.09 && !danger;
    if (danger) {
      i.x = -Math.sin(a);
      i.z = Math.cos(a);
    }
    return i;
  },
};
