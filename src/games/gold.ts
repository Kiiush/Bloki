import { motionBatch } from "../effects";
import * as T from "three";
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
    const o = k.disc(stage.root, "#fff", 0, 0, 0, 0.142, 0.062, 9);
    const rain = motionBatch(o, 22);
    const tint = new T.Color();
    for (let i = 0; i < rain.count; i++)
      rain.setColorAt(i, tint.set(i % 2 ? "#ffe63f" : "#fff1ad"));
    // A brief four-point glint distinguishes the five-point coins from bronze.
    const ray = k.box(stage.root, "#fff8ce", 0, 0, 0, 0.075, 0.035, 0.36, 0);
    const glints = motionBatch(ray, 2 * (goldRules.max + 10));
    return (t) => {
      glints.count = 0;
      for (let i = 0; i < w.coins.length; i++) {
        const c = w.coins[i];
        if (c.value !== 5) continue;
        const pulse = Math.max(0, Math.sin(4 * t + c.x + c.z));
        if (!pulse) continue;
        ray.scale.setScalar(pulse * pulse);
        ray.position.set(
          c.x + 0.26,
          c.y + 0.35 + 0.12 * Math.sin(i + t * 4),
          c.z - 0.1,
        );
        for (let j = 0; j < 2; j++) {
          ray.rotation.y = (j * Math.PI) / 2 + t * 1.1;
          ray.updateMatrix();
          glints.setMatrixAt(glints.count++, ray.matrix);
        }
      }
      glints.visible = glints.count > 0;
      if (glints.visible) glints.instanceMatrix.needsUpdate = true;
      rain.visible = w.rain;
      if (!w.rain) return;
      for (let i = 0; i < rain.count; i++) {
        const q = (t * 0.93 + i * 0.417) % 1;
        o.position.set(
          w.zone + 1.97 * Math.cos(i * 2.4),
          5 - 4.68 * q,
          2.24 * Math.sin(i * 4),
        );
        o.rotation.x = t * 6 + i;
        o.scale.setScalar(Math.sin(q * Math.PI));
        o.updateMatrix();
        rain.setMatrixAt(i, o.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    };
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
        w.event("coin", p, c.value);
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
