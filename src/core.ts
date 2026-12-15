import { zero, type User, type Input } from "./shared";
export const rules = {
  step: 1 / 60,
  speed: 5.2,
  jump: 8.4,
  gravity: 23,
  accel: 12,
  air: 4.2,
  dash: 15,
  dashTime: 0.21,
  cooldown: 3,
  impact: 12.8,
  hitTime: 0.25,
  grace: 5,
  points: [10, 6, 3, 1],
  reaction: [0.41, 0.22, 0.095],
  error: [0.24, 0.105, 0.025],
};
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
export const shuffle = <T>(xs: T[]) => {
  let a = xs.slice();
  for (let i = a.length - 1; i; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export type Pos = { x: number; z: number };
export const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z);
export function aim(p: Pos, t: Pos, slow = 1): Input {
  let x = t.x - p.x,
    z = t.z - p.z,
    d = Math.max(Math.hypot(x, z), slow);
  return { x: x / d, z: z / d, a: false, b: false };
}
export const center = { x: 0, z: 0 };
export class Player {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  angle = 0;
  ground = true;
  jumpQueue = 0;
  edgeGrace = 0;
  land = 0;
  hit = 0;
  dash = 0;
  cd = 0;
  dead = 0;
  gx = 0.5;
  gy = 0.5;
  score = 0;
  total = 0;
  place = 1;
  gain = 0;
  input = zero();
  decision = 0;
  away = 0;
  silent = false;
  target?: Pos;
  spawn = 0;
  stride = 0;
  constructor(
    public user: User,
    public slot: number,
  ) {}
  get id() {
    return this.user.id;
  }
  reset(x: number, z: number, y = 0) {
    Object.assign(this, new Player(this.user, this.slot), {
      x,
      y,
      z,
      total: this.total,
      angle: Math.atan2(-x, -z),
      spawn: 0.45,
    });
  }
}
export type Tile = Pos & { y: number; c: number; until: number; off: boolean };
export type Coin = Pos & { y: number; value: number };
export type Block = Pos & { w: number; d: number; h: number; ramp?: boolean };
export const blocks: Block[] = [
  { x: -4, z: -2, w: 2.4, d: 2.4, h: 1.2 },
  { x: 4, z: 2, w: 2.4, d: 2.4, h: 1.2 },
  { x: -4, z: 0.2, w: 2.4, d: 2, h: 1.2, ramp: true },
  { x: 4, z: 4.2, w: 2.4, d: 2, h: 1.2, ramp: true },
  { x: 0, z: -3.8, w: 4.9, d: 1.15, h: 0.85 },
  { x: 0, z: 2.8, w: 1.45, d: 1.45, h: 1.14 },
  { x: 4, z: -2.8, w: 1.5, d: 1.5, h: 1 },
  { x: -4, z: 3.7, w: 1.35, d: 1.35, h: 0.82 },
];
export const bodyRadius = 0.36;
const surfaces = blocks.map((b) => ({
  ...b,
  joinsRamp: blocks.some(
    (r) =>
      r.ramp && r.x === b.x && Math.abs(r.z - r.d / 2 - b.z - b.d / 2) < 0.001,
  ),
}));
export function ground({ x, z }: Pos, radius = 0) {
  let y = 0;
  for (const b of surfaces) {
    // Keep the seam flush so the lip of the platform never blocks the ramp.
    const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2);
    const dz = Math.max(0, Math.abs(z - b.z) - b.d / 2);
    if (
      dx * dx + dz * dz > radius * radius ||
      (b.joinsRamp && z > b.z + b.d / 2)
    )
      continue;
    y = Math.max(y, b.ramp ? b.h * clamp(0.5 - (z - b.z) / b.d, 0, 1) : b.h);
  }
  return y;
}
function moveOnIsland(p: Player, dt: number) {
  const steps = Math.max(
    1,
    Math.ceil((Math.max(Math.abs(p.vx), Math.abs(p.vz)) * dt) / 0.08),
  );
  const dx = (p.vx * dt) / steps,
    dz = (p.vz * dt) / steps;
  for (let i = 0; i < steps; i++) {
    const x = p.x,
      z = p.z;
    const ceiling = p.y + (p.ground ? 0.16 : 0.005);
    p.x = clamp(x + dx, -6.75, 6.75);
    if (ground(p, bodyRadius) > ceiling) p.x = x;
    p.z = clamp(z + dz, -5.56, 5.56);
    if (ground(p, bodyRadius) > ceiling) p.z = z;
    if (p.x === x && p.z === z) {
      p.dash = p.vx = p.vz = 0;
      break;
    }
  }
}
export const tileSize = 1.62;
export function grid(n: number) {
  return Array.from({ length: n * n }, (_, i): Tile => ({
    x: ((i % n) - (n - 1) / 2) * tileSize,
    z: (Math.floor(i / n) - (n - 1) / 2) * tileSize,
    y: 0,
    c: 0,
    off: false,
    until: 0,
  }));
}
export function below(p: Pos, t: Tile) {
  return (
    !t.off &&
    Math.max(Math.abs(p.x - t.x), Math.abs(p.z - t.z)) <= tileSize * 0.501
  );
}
export type Game = {
  decorate?: (
    stage: import("./stage").Stage,
    w: World,
  ) => (seconds: number) => void;
  id: string;
  time: number;
  action?: "charge" | "dash";
  speed?: number;
  theme: string;
  angle: number;
  width: number;
  track: number;
  setup: (w: World) => void;
  step?: (w: World, dt: number) => void;
  floor: (w: World, p: Player) => number;
  after?: (w: World, p: Player) => void;
  bot: (w: World, p: Player) => Input;
  finish?: (w: World) => boolean;
  metric?: (p: Player) => number;
  cleanup?: (w: World) => void;
};
export class World {
  time = 0;
  tiles: Tile[] = [];
  coins: Coin[] = [];
  radius = 7;
  warn = false;
  low = 0;
  high = 0;
  omega = 0;
  next = 0;
  cycle = 0;
  safe = 0;
  drop = false;
  rain = false;
  zone = 0;
  size = 0;
  event: (name: string, p?: Player, value?: number) => void = () => {};
  constructor(
    public game: Game,
    public players: Player[],
    public level = 1,
  ) {
    players.forEach((p, i) => {
      let a = ((i + 0.25) * 2 * Math.PI) / players.length;
      p.reset(3.7 * Math.sin(a), 3.7 * Math.cos(a));
    });
    game.setup(this);
    if (game.floor === island)
      for (let p of players) p.y = ground(p, bodyRadius);
  }
  get alive() {
    return this.players.filter((p) => !p.dead);
  }
  kill(p: Player) {
    if (p.dead) return;
    p.dead = this.time || 0.001;
    p.gx = clamp(0.5 + p.x / 18, 0.06, 0.94);
    p.gy = clamp(0.5 + p.z / 17, 0.1, 0.9);
    p.input = zero();
    this.event("out", p);
  }
  hit(p: Player, x: number, z: number, power = rules.impact) {
    p.vx = x * power;
    p.vz = z * power;
    p.vy = 3.5;
    p.jumpQueue = p.edgeGrace = 0;
    p.ground = false;
    p.hit = rules.hitTime;
    p.dash = 0;
    this.event("hit", p);
  }
  tick(dt = rules.step) {
    this.time += dt;
    let g = this.game;
    g.step?.(this, dt);
    for (let p of this.players) {
      if (!p.user.online || p.silent) p.away += dt;
      else p.away = 0;
      let bot = p.user.kind === "bot" || p.away >= rules.grace;
      if (bot && this.time >= p.decision) {
        p.decision =
          this.time + rules.reaction[this.level] * (0.7 + Math.random() * 0.6);
        p.input = p.dead
          ? aim({ x: p.gx, z: p.gy }, { x: Math.random(), z: Math.random() })
          : g.bot(this, p);
        if (Math.random() < rules.error[this.level])
          p.input = {
            x: Math.random() * 2 - 1,
            z: Math.random() * 2 - 1,
            a: false,
            b: false,
          };
      }
      const i = p.input;
      if (p.dead) {
        p.gx = clamp(p.gx + i.x * dt * 0.38, 0.04, 0.96);
        p.gy = clamp(p.gy + i.z * dt * 0.57, 0.08, 0.92);
        continue;
      }
      for (const k of ["cd", "hit", "dash", "land", "spawn"] as const)
        p[k] = Math.max(0, p[k] - dt);
      const len = Math.hypot(i.x, i.z),
        spd = (g.speed ?? rules.speed) / Math.max(1, len);
      // A short grace period keeps jumps responsive at edges and on landing.
      p.jumpQueue = i.a && !p.hit ? 0.1 : Math.max(0, p.jumpQueue - dt);
      p.edgeGrace = p.ground ? 0.085 : Math.max(0, p.edgeGrace - dt);
      if (!p.hit && !p.dash) {
        if (len > 0.08) p.angle = Math.atan2(i.x, i.z);
        if (p.jumpQueue && p.edgeGrace) {
          p.jumpQueue = p.edgeGrace = 0;
          p.vy = rules.jump;
          p.ground = false;
          this.event("jump", p);
        }
        if (i.b && g.action && !p.cd) {
          p.dash = rules.dashTime;
          p.cd = rules.cooldown;
          p.vx = Math.sin(p.angle) * rules.dash;
          p.vz = Math.cos(p.angle) * rules.dash;
          this.event("dash", p);
        } else {
          let k = 1 - Math.exp(-dt * (p.ground ? rules.accel : rules.air));
          p.vx += (spd * i.x - p.vx) * k;
          p.vz += (spd * i.z - p.vz) * k;
        }
      }
      i.a = i.b = false;
      const ox = p.x,
        oz = p.z,
        oy = p.y;
      if (g.floor === island) moveOnIsland(p, dt);
      else {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
      }
      let h = g.floor(this, p);
      p.vy -= rules.gravity * dt;
      p.y += p.vy * dt;
      if (
        (g.floor === island || oy >= h - 0.16) &&
        (p.y <= h || (g.floor === island && p.ground && oy - h < 0.16)) &&
        p.vy <= 0
      ) {
        if (!p.ground && p.vy < -4) {
          p.land = 0.16;
          this.event("land", p);
        }
        p.y = h;
        p.vy = 0;
        p.ground = true;
      } else p.ground = false;
      p.stride += Math.hypot(p.x - ox, p.z - oz) * 2.85;
      g.after?.(this, p);
    }
    return (
      this.time >= g.time ||
      (g.finish ? g.finish(this) : this.alive.length <= 1)
    );
  }
  dispose() {
    this.game.cleanup?.(this);
    this.tiles = [];
    this.coins = [];
    this.event = () => {};
  }
}
export const island = (_: World, p: Player) => ground(p, bodyRadius);
export const disc = (w: World, p: Player) =>
  dist(p, center) <= w.radius ? 0 : -100;
export const fall = (w: World, p: Player) => {
  if (p.y < -0.6) w.kill(p);
};
export function rank(ps: Player[], metric: (p: Player) => number) {
  return [...ps]
    .sort((a, b) => metric(b) - metric(a))
    .map((p) => {
      p.place = 1 + ps.filter((o) => metric(o) > metric(p)).length;
      return p;
    });
}
export function award(w: World) {
  return rank(w.players, w.game.metric ?? ((p) => p.dead || Infinity)).map(
    (p) => {
      p.gain = rules.points[p.place - 1];
      p.total += p.gain;
      return p;
    },
  );
}
export function ballot(enabled: string[], history: string[]) {
  return enabled
    .filter((id) => enabled.length < 4 || id !== history.at(-1))
    .map((id) => ({
      id,
      key: Math.random() ** (1 + history.filter((x) => x === id).length),
    }))
    .sort((a, b) => b.key - a.key)
    .slice(0, 3)
    .map((x) => x.id);
}
export function winner(options: string[], votes: string[]) {
  let counts = options.map((o) => votes.filter((v) => v === o).length);
  return pick(options.filter((_, i) => counts[i] === Math.max(...counts)));
}
