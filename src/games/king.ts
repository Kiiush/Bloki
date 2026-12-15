import { batchTrim, motionBatch } from "../effects";
import * as T from "three";
import { aim, center, disc, dist, fall, type Game } from "../core";
export const king: Game = {
  id: "king",
  theme: "volcano",
  time: 60,
  angle: 0.81,
  width: 19,
  track: 3,
  decorate(stage, w) {
    batchTrim(stage.ring!);
    const k = stage.kit;
    const o = k.box(stage.root, "#fff", 0, 0, 0, 0.11, 0.23, 0.11, 0);
    const sparks = motionBatch(o, 38);
    const tint = new T.Color();
    for (let i = 0; i < sparks.count; i++)
      sparks.setColorAt(i, tint.set(i % 3 ? "#ffaf1b" : "#fff7aa"));
    // Mark the future edge while players still have time to move inward.
    const edge = k.mesh(
      stage.root,
      k.geo("safeEdge", () =>
        new T.RingGeometry(0.98, 1, 64).rotateX(-Math.PI / 2),
      ),
      "#fff9d2",
      0,
      0.055,
      0,
    );
    edge.castShadow = edge.receiveShadow = false;
    return (t) => {
      edge.visible = w.warn;
      if (w.warn) edge.scale.setScalar(w.radius - (w.time < 15 ? 0.6 : 0.64));
      for (let i = 0; i < sparks.count; i++) {
        const a = i * 2.4 + t * 0.14,
          r = w.radius + 1.2 + (i % 7) * 0.63,
          q = (t * 0.53 + i * 0.381) % 1;
        o.position.set(Math.sin(a) * r, q * 4.5 - 3, Math.cos(a) * r);
        o.scale.setScalar(Math.sin(q * Math.PI) * (w.warn ? 1.9 : 1));
        o.rotation.z = a + t * 4;
        o.updateMatrix();
        sparks.setMatrixAt(i, o.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    };
  },
  action: "charge",
  setup() {},
  floor: disc,
  after: fall,
  step(w) {
    const stages = Math.max(0, (w.time - 15) / 5);
    let r = 7 - Math.floor(stages) * 0.64;
    w.warn = w.time >= 13.5 && (w.time < 15 || stages % 1 > 0.7);
    if (w.time >= 15) r -= 0.6;
    if (r < w.radius) w.event("fall");
    w.radius = r;
    for (let [i, p] of w.players.entries())
      for (let o of w.players.slice(i + 1)) {
        if (p.dead || o.dead || Math.abs(o.y - p.y) > 0.96 || p.hit || o.hit)
          continue;
        let d = dist(p, o);
        if (d > 1.07) continue;
        let x = d ? (o.x - p.x) / d : 1,
          z = d ? (o.z - p.z) / d : 0;
        if (p.dash || o.dash) {
          let both = p.dash && o.dash;
          if (p.dash) w.hit(o, x, z);
          if (o.dash || both) w.hit(p, -x, -z);
          p.dash = o.dash = 0;
        } else {
          let f = (1.08 - d) / 2;
          p.x -= x * f;
          o.x += x * f;
          p.z -= z * f;
          o.z += z * f;
          p.vx -= x;
          p.vz -= z;
          o.vx += x;
          o.vz += z;
        }
      }
  },
  bot(w, p) {
    let other = w.alive
      .filter((o) => o !== p)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!other || dist(p, center) > w.radius - 0.95 || p.cd > 1.8)
      return aim(p, center);
    let d = dist(p, other),
      i = aim(p, {
        x: other.x + other.vx * 0.06 * w.level,
        z: other.z + other.vz * 0.06 * w.level,
      });
    i.b =
      d < 3.9 &&
      d > 1 &&
      other.y < 0.7 &&
      Math.hypot(p.x + i.x * 3.5, p.z + i.z * 3.5) < w.radius + 0.35;
    i.a =
      (!!other.dash && w.level > 0) ||
      (p.cd > 0 && d < 2 && Math.random() < 0.14);
    return i;
  },
};
