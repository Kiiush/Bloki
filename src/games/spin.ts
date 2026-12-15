import { batchTrim } from "../effects";
import { aim, center, dist, disc, fall, type Game } from "../core";
export const spin: Game = {
  id: "spin",
  theme: "gear",
  time: 60,
  angle: 0.8,
  width: 19,
  track: 6,
  decorate(stage, w) {
    const k = stage.kit;
    batchTrim(stage.ring!);
    stage.bars.forEach(batchTrim);
    const gears = [-1, 1].map((sign) => {
      let gear = k.disc(
        stage.root,
        "#514db5",
        sign * 9.35,
        -1.15,
        -1.6,
        1.71,
        0.46,
        32,
      );
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        k.box(
          gear,
          "#5550c4",
          1.75 * Math.sin(a),
          0,
          1.75 * Math.cos(a),
          0.52,
          0.45,
          0.68,
          0.04,
        ).rotation.y = a;
      }
      k.disc(gear, "#88b7ff", 0, 0.29, 0, 1.35, 0.17);
      k.disc(gear, "#ffad2d", 0, 0.52, 0, 0.65, 0.4, 6);
      k.box(gear, "#56376c", 0, 0.73, 0, 0.75, 0.04, 0.13);
      batchTrim(gear);
      gear.traverse((part) => {
        part.castShadow = false;
        part.receiveShadow = false;
      });
      return gear;
    });
    return () =>
      gears.forEach((o, i) => (o.rotation.y = w.low * (i ? 0.56 : -0.56)));
  },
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
