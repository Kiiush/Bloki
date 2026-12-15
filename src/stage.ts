import * as T from "three";
import { Kit, Doll, group } from "./art";
import { blocks, ground, tileSize, type Player, type World } from "./core";
import { colors } from "./shared";
import { face, skin } from "./faces";
import { paints, symbols } from "./games/color";
const sky: Record<string, string[]> = {
  park: ["#36b7ff", "#bef9ff"],
  volcano: ["#822ca5", "#ff795a"],
  sky: ["#5587f9", "#f9daff"],
  mine: ["#009ed7", "#8effdf"],
  gear: ["#5a43ca", "#55dfff"],
  dance: ["#361886", "#ed60c9"],
  podium: ["#5573fc", "#ffb7ef"],
};
const TAU = 2 * Math.PI;
export class Stage {
  renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 160);
  sun = new T.DirectionalLight("#fff5d7", 2.15);
  kit = new Kit();
  actors = new Map<string, { d: Doll; shadow: T.Mesh; tag: HTMLDivElement }>();
  tiles?: T.InstancedMesh;
  marks: T.InstancedMesh[] = [];
  boardVersion = -1;
  coins: T.InstancedMesh[] = [];
  coinShape = new T.Group();
  coinTransform = new T.Object3D();
  matrix = new T.Matrix4();
  tint = new T.Color();
  ring?: T.Group;
  bars: T.Group[] = [];
  disco: T.Group[] = [];
  labels = document.createElement("div");
  t = 0;
  mode = "menu";
  level = 1;
  world!: World;
  decorate?: (seconds: number) => void;
  private confetti?: T.InstancedMesh;
  private particleCount = 0;
  private pool = Array.from({ length: 110 }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    tint: new T.Color(),
    life: 0,
    spin: 0,
  }));
  private labelsUsed = 0;
  private positions = Array.from({ length: 4 }, () => ({
    x: 0,
    y: 0,
    width: 0,
  }));
  private projection = new T.Vector3();
  private scale = 1;
  private sampleTime = 0;
  private frames = 0;
  private fast = 0;
  private shadowTime = 0;
  // Leave manual quality levels alone. Require sustained headroom before scaling up.
  adapt(dt: number) {
    if (this.level !== 3 || dt <= 0 || dt > 0.12) return;
    this.sampleTime += dt;
    this.frames++;
    if (this.sampleTime < 1.5) return;
    const fps = this.frames / this.sampleTime;
    this.frames = this.sampleTime = 0;
    this.fast = fps > 57 ? this.fast + 1 : 0;
    const next =
      fps < 48
        ? Math.max(0.6, this.scale - 0.12)
        : this.fast >= 4
          ? Math.min(1, this.scale + 0.06)
          : this.scale;
    if (next !== this.scale) {
      this.scale = next;
      this.fast = 0;
      this.resize();
    }
  }
  constructor() {
    this.labels.className = "labels";
    document.body.prepend(this.renderer.domElement, this.labels);
    this.renderer.domElement.className = "world";
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.sun.position.set(-6, 14, 7);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      left: -13,
      right: 13,
      bottom: -14,
      top: 14,
      near: 0.2,
      far: 50,
    });
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.bias = -0.0002;
    this.scene.add(new T.HemisphereLight("#fffaff", "#d5c5f9", 1.94), this.sun);
    this.resize();
    window.addEventListener("resize", this.resize);
  }
  resize = () => {
    this.renderer.setPixelRatio(
      this.level === 3
        ? Math.min(
            devicePixelRatio,
            1.4,
            Math.sqrt(2304000 / (innerWidth * innerHeight)),
          ) * this.scale
        : Math.min(devicePixelRatio, [0.77, 1.25, 2][this.level]),
    );
    this.renderer.setSize(innerWidth, innerHeight);
    this.sun.castShadow = !!this.level;
  };
  root = group(this.scene);
  mount(w: World, mode: string) {
    this.mode = mode;
    this.world = w;
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.tiles = undefined;
    this.kit.dispose();
    this.kit = new Kit();
    this.root = group(this.scene);
    this.confetti = undefined;
    this.particleCount = 0;
    this.shadowTime = 1;
    this.bars = [];
    this.disco = [];
    this.coins = [];
    this.coinShape = new T.Group();
    this.boardVersion = -1;
    this.marks = [];
    this.ring = undefined;
    this.actors.clear();
    this.labels.replaceChildren();
    let theme = mode === "podium" ? "podium" : w.game.theme;
    let [a, b] = sky[theme] || sky.park;
    document.body.style.setProperty("--top", a);
    document.body.style.setProperty("--base", b);
    this.clouds(theme);
    this.batchScenery(false);
    if (mode === "menu") this.mini();
    else if (mode === "podium") this.podium();
    else if (w.tiles.length) this.board();
    else if (["volcano", "gear"].includes(theme)) this.arena();
    else {
      this.park(theme === "mine");
      this.batchScenery(true);
    }
    this.decorate = mode === "arena" ? w.game.decorate?.(this, w) : undefined;
    for (let p of w.players) this.add(p);
  }
  // Batch rigid scenery before adding animated objects and players.
  batchScenery(shadows: boolean) {
    const groups = new Map<T.BufferGeometry, T.Mesh[]>();
    this.root.updateMatrixWorld(true);
    this.root.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        o instanceof T.InstancedMesh ||
        !(o.material instanceof T.MeshStandardMaterial)
      )
        return;
      if (!shadows) o.castShadow = o.receiveShadow = false;
      if (!groups.has(o.geometry)) groups.set(o.geometry, []);
      groups.get(o.geometry)!.push(o);
    });
    for (const [geo, meshes] of groups) {
      if (meshes.length < 2) continue;
      const batch = new T.InstancedMesh(
        geo,
        this.kit.mat("#fff"),
        meshes.length,
      );
      batch.castShadow = batch.receiveShadow = shadows;
      meshes.forEach((o, i) => {
        batch.setMatrixAt(i, o.matrixWorld);
        batch.setColorAt(i, (o.material as T.MeshStandardMaterial).color);
        o.removeFromParent();
      });
      this.root.add(batch);
    }
  }
  gain(p: Player, value: number) {
    const actor = this.actors.get(p.id);
    if (!actor) return;
    const point = document.createElement("b");
    point.className = "coin-pop";
    point.textContent = "+" + value;
    point.style.translate = actor.tag.style.translate;
    this.labels.append(point);
    setTimeout(() => point.remove(), 620);
  }
  redress(p: Player) {
    let a = this.actors.get(p.id)!;
    a.d.root.removeFromParent();
    a.d = new Doll(this.kit, this.root, p.user.look);
    a.d.batch(this.kit, p.slot);
    a.tag.firstChild!.textContent = p.user.name;
    let image = a.tag.querySelector("img")!;
    image.src = face(p.user.look.face).toDataURL();
    image.style.background = skin[p.user.look.skin];
  }
  add(p: Player) {
    let k = this.kit,
      d = new Doll(k, this.root, p.user.look);
    d.batch(k, p.slot);
    let m = new T.MeshBasicMaterial({
      color: 0x222355,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    });
    k.mats.set("shadow" + p.id, m);
    let shadow = k.disc(this.root, m, 0, 0.018, 0, 0.61, 0.008, 22);
    shadow.castShadow = false;
    let tag = document.createElement("div");
    tag.className = "name";
    tag.style.setProperty("--p", colors[p.slot]);
    tag.textContent = p.user.name;
    let ghost = document.createElement("img");
    ghost.src = face(p.user.look.face).toDataURL();
    ghost.style.background = skin[p.user.look.skin];
    tag.append(ghost);
    this.labels.append(tag);
    this.actors.set(p.id, { d, shadow, tag });
  }
  tree(x: number, y: number, z: number, s: number, c: string) {
    let k = this.kit,
      t = group(this.root, x, y, z);
    t.scale.setScalar(s);
    k.box(t, "#a85643", 0, 0.79, 0, 0.37, 1.64, 0.37);
    k.box(t, c, 0, 1.89, 0, 1.62, 1.83, 1.53, 0.49);
    k.box(t, c, 0.63, 1.48, 0, 0.86, 1.08, 1.03, 0.34);
    for (let i = 0; i < 3; i++)
      k.ball(
        t,
        i === 2 ? "#ffbd2a" : "#fff596",
        Math.sin(i * 3.7) * 0.58,
        1.55 + i * 0.34,
        0.735,
        0.114,
      );
  }
  clouds(theme: string) {
    let k = this.kit;
    for (let i = 0; i < 20; i++) {
      let a = i * 2.4,
        x = Math.cos(a) * (11 + (i % 6) * 2),
        z = Math.sin(a) * (11 + (i % 5) * 2),
        y = -4 - (i % 6) * 1.5;
      if (theme === "volcano" || theme === "dance" || theme === "gear") {
        let c =
          theme === "volcano"
            ? "#ff7841"
            : theme === "dance"
              ? "#9350ee"
              : "#66b1fe";
        k.disc(this.root, c, x, y, z, 1.23, 2.1, 8, 1.49);
        k.disc(this.root, "#ffe39c", x, y + 1.1, z, 1, 0.13, 8);
        continue;
      }
      let t = group(this.root, x, y, z);
      for (let j = -1; j < 2; j++) {
        let o = k.box(
          t,
          "#ffffff",
          j * 1.37,
          j === 0 ? 0.4 : 0,
          0,
          2.4,
          1.39 + Number(!j) * 0.74,
          1.65,
          0.69,
        );
        o.castShadow = false;
      }
    }
  }
  mini() {
    let k = this.kit,
      r = this.root;
    k.box(r, "#a85746", 0, -1.03, 0, 9.7, 1.96, 6, 0.74);
    k.box(r, "#ffb649", 0, -0.62, 0, 10, 1.06, 6.19, 0.47);
    k.box(r, "#21ad78", 0, -0.3, 0, 10.2, 0.8, 6.35, 0.37);
    k.box(r, "#8ce548", 0, 0.01, 0, 10.28, 0.49, 6.38, 0.24);
    for (let j = 0; j < 7; j++)
      k.box(r, "#e78837", -4.09 + j * 1.34, -1.37, 2.978, 0.96, 0.36, 0.19);
    this.tree(3.72, 0.18, -1.9, 1.42, "#ff647f");
    this.tree(-3.97, 0.18, -1.77, 1.08, "#16c891");
    for (let j = 0; j < 14; j++) {
      let x = -4.4 + ((j * 7) % 15) * 0.61,
        z = j % 2 ? 2.47 : -2.26;
      k.ball(r, j % 3 ? "#33c76e" : "#fff47d", x, 0.286, z, 0.137);
      if (j % 3 === 0)
        for (let a = 0; a < 5; a++)
          k.ball(
            r,
            j % 2 ? "#fffaf2" : "#ff739b",
            x + 0.17 * Math.sin(a * 1.257),
            0.301,
            z + 0.17 * Math.cos(a * 1.257),
            0.107,
          );
    }
    this.batchScenery(true);
    for (let i = 0; i < 3; i++) {
      let t = group(r, 3.76 - i * 0.68, 3.64 + i * 0.4, -1.74);
      k.ball(t, ["#ffbd22", "#ff4382", "#4482ff"][i], 0, 0, 0, 0.49).scale.y =
        0.63;
      k.disc(t, "#fff", 0, -1.45, 0, 0.022, 2.03, 6);
      this.disco.push(t);
    }
    for (let i = 0; i < 4; i++) this.world.players[i].angle = 0;
  }
  park(mine: boolean) {
    let k = this.kit,
      r = this.root;
    k.box(r, "#b06444", 0, -1.13, 0, 14.19, 2.2, 11.92, 0.77);
    k.box(
      r,
      mine ? "#efa542" : "#17ba88",
      0,
      -0.52,
      0,
      14.44,
      0.95,
      12.2,
      0.39,
    );
    k.box(
      r,
      mine ? "#ffdf86" : "#8ae663",
      0,
      -0.21,
      0,
      14.46,
      0.42,
      12.23,
      0.21,
    );
    for (let i = -6; i <= 6; i += 2)
      for (let j = -5; j <= 5; j += 2)
        if ((i + j + 11) % 4 === 0)
          k.box(
            r,
            mine ? "#ffda78" : "#80df5e",
            i,
            0.001,
            j,
            1.99,
            0.006,
            1.99,
            0,
          );
    for (let v of blocks) {
      let { x, z, w, d, h } = v;
      if (v.ramp) {
        let ramp = k.box(
          r,
          "#ffb03a",
          x,
          h / 2 - 0.075,
          z,
          w,
          0.16,
          Math.hypot(d, h),
        );
        ramp.rotation.x = Math.atan(h / d);
      } else {
        k.box(
          r,
          mine ? "#a55732" : "#2682dd",
          x,
          h / 2 - 0.05,
          z,
          w,
          h - 0.1,
          d,
          0.1,
        );
        k.box(
          r,
          mine ? "#f69b41" : "#4fc7ff",
          x,
          h - 0.1,
          z,
          w + 0.03,
          0.2,
          d + 0.04,
        );
        if (w > 3)
          for (let j = -4; j <= 4; j++)
            k.box(r, "#ffd493", j * 0.535, h, z, 0.49, 0.045, d, 0.022);
        else
          for (let s of [-1, 1])
            k.box(
              r,
              "#fff3ba",
              x + s * w * 0.36,
              h / 2,
              z,
              0.093,
              h + 0.02,
              d + 0.04,
            );
      }
    }
    for (let t of [-1, 1]) {
      this.tree(t * 6.34, 0, -5.29, 1.1, mine ? "#19cda2" : "#ff769e");
      this.tree(t * 5.2, 0, -5.45, 0.67, "#3edab1");
      for (let i = 0; i < 4; i++)
        k.box(r, "#fff8ea", t * (1 + i), 0.33, -5.83, 0.22, 0.81, 0.26);
      k.box(r, "#ffeac9", t * 2.64, 0.51, -5.83, 4.3, 0.195, 0.21);
    }
    if (mine) {
      const t = this.coinShape;
      k.disc(t, "#ffdf45", 0, 0, 0, 0.349, 0.119, 16).rotation.x = Math.PI / 2;
      k.disc(t, "#fff1b0", 0, 0, 0.066, 0.241, 0.024, 16).rotation.x =
        Math.PI / 2;
      k.box(t, "#ffac16", 0, 0, 0.09, 0.16, 0.26, 0.052, 0.02).rotation.z =
        0.46;
      t.updateMatrixWorld();
      t.children.forEach((piece, i) => {
        const mesh = piece as T.Mesh;
        const batch = new T.InstancedMesh(
          mesh.geometry,
          i === 0 ? k.mat("#fff") : mesh.material,
          32,
        );
        batch.frustumCulled = false;
        batch.castShadow = i === 0;
        this.coins.push(batch);
        r.add(batch);
      });
    }
  }
  board() {
    let k = this.kit,
      w = this.world,
      colors = w.game.theme === "dance" ? paints : ["#36e6ca", "#23c5dc"];
    let geo = k.geo(
      "tile",
      () =>
        k.box(
          new T.Group(),
          "#fff",
          0,
          0,
          0,
          tileSize - 0.055,
          0.41,
          tileSize - 0.055,
          0.098,
        ).geometry,
    );
    this.tiles = new T.InstancedMesh(geo, k.mat("#fff"), w.tiles.length);
    this.tiles.frustumCulled = false;
    this.tiles.receiveShadow = true;
    this.root.add(this.tiles);
    w.tiles.forEach((t, i) => {
      this.tiles!.setColorAt(
        i,
        new T.Color(
          colors[
            w.game.theme === "dance"
              ? t.c
              : ((i % w.size) + Math.floor(i / w.size)) % 2
          ],
        ),
      );
    });
    if (w.game.theme === "dance") {
      const plane = k.geo("symbols", () =>
        new T.PlaneGeometry(0.89, 0.89).rotateX(-Math.PI / 2),
      );
      this.marks = symbols.map((_, i) => {
        const batch = new T.InstancedMesh(plane, this.mark(i), w.tiles.length);
        batch.frustumCulled = false;
        this.root.add(batch);
        return batch;
      });
    }
  }
  mark(i: number) {
    let k = this.kit,
      id = "mark" + i;
    if (k.mats.has(id)) return k.mats.get(id)!;
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    let ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.font = 'bold 80px "Segoe UI Symbol",sans-serif';
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(symbols[i], 48, 48);
    return k.stamp(id, c);
  }
  arena() {
    let k = this.kit,
      r = (this.ring = group(this.root)),
      blue = this.world.game.theme === "gear";
    k.disc(r, "#45337d", 0, -0.66, 0, 6.87, 1.06, 64, 6.32);
    k.disc(r, "#ff6a37", 0, -0.24, 0, 7.06, 0.41, 64);
    k.disc(r, blue ? "#32ccf4" : "#ffbc33", 0, -0.105, 0, 7, 0.21, 64);
    k.disc(r, blue ? "#2283ee" : "#e75a32", 0, -0.051, 0, 6.36, 0.106, 64);
    k.disc(r, blue ? "#77e3fb" : "#ffe19c", 0, -0.032, 0, 6.14, 0.078, 64);
    for (let i = 0; i < 24; i++) {
      let a = (i * TAU) / 24;
      let stripe = k.box(
        r,
        "#fff7da",
        6.68 * Math.sin(a),
        0.014,
        6.68 * Math.cos(a),
        0.69,
        0.027,
        0.53,
        0.012,
      );
      stripe.rotation.y = a + 0.32;
    }
    if (blue) {
      k.disc(r, "#3d397d", 0, 1.33, 0, 0.81, 2.66, 16);
      for (let i = 0; i < 2; i++) {
        let bar = group(r, 0, i ? 2.79 : 0.43, 0);
        this.bars.push(bar);
        k.disc(bar, "#ffe248", 0, 0, 0, 0.97, 0.58, 16);
        k.box(
          bar,
          i ? "#7c42ff" : "#ff2857",
          3.67,
          0,
          0,
          6.78,
          0.38,
          0.48,
          0.15,
        );
        for (let j = 1; j <= 6; j++)
          k.box(bar, "#fff7ee", j + 0.31, 0, 0, 0.32, 0.393, 0.491);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        let a = (TAU * i) / 5;
        k.box(
          r,
          "#ffb73b",
          Math.sin(a) * 0.74,
          0.016,
          Math.cos(a) * 0.74,
          0.71,
          0.032,
          1.6,
        ).rotation.y = a;
      }
    }
  }
  podium() {
    let k = this.kit,
      ps = this.world.players,
      n = ps.length;
    k.box(this.root, "#513fbd", 0, -0.51, 0, 13, 1, 5, 0.44);
    ps.forEach((p, i) => {
      let x = ([0, -1, 1, 2][i] - (n % 2 ? 0.0 : 0.5)) * 2.73,
        h = 3.51 - 0.66 * p.place;
      if (n === 2) x = (0.5 - i) * 2.85;
      p.x = x;
      p.y = h;
      p.z = 0;
      p.angle = 0;
      p.hit = p.dead = p.land = p.dash = p.vx = p.vz = p.stride = 0;
      p.ground = true;
      k.box(
        this.root,
        ["#ffbd22", "#adcefa", "#ff8848", "#8472cf"][p.place - 1],
        x,
        h / 2,
        0,
        2.61,
        h,
        2.63,
        0.17,
      );
      k.box(this.root, "#fff5cc", x, h - 0.088, 0, 2.65, 0.2, 2.67);
      let c = document.createElement("canvas");
      c.width = c.height = 128;
      let g = c.getContext("2d")!;
      g.font = '98px "Lilita One"';
      g.textAlign = "center";
      g.fillStyle = "#fff";
      g.fillText(String(p.place), 64, 99);
      k.plane(
        this.root,
        k.stamp("rank" + p.place, c),
        x,
        h - Math.min(0.65, h * 0.58),
        1.34,
        Math.min(0.99, h * 0.8),
        Math.min(0.99, h * 0.8),
      );
    });
  }
  burst(p: Player, count = 11, party = false) {
    if (!this.confetti) {
      const geo = this.kit.geo(
        "confetti",
        () => new T.BoxGeometry(0.142, 0.194, 0.055),
      );
      const pieces = (this.confetti = new T.InstancedMesh(
        geo,
        this.kit.mat("#fff"),
        this.pool.length,
      ));
      pieces.count = 0;
      pieces.frustumCulled = false;
      pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.root.add(pieces);
    }
    for (let i = 0; i < count && this.particleCount < this.pool.length; i++) {
      const part = this.pool[this.particleCount++];
      part.pos.set(
        party ? (Math.random() - 0.5) * 16 : p.x,
        party ? 7 : p.y + 0.32,
        party ? (Math.random() - 0.5) * 8 : p.z,
      );
      part.tint.set(
        party ? paints[i % 6] : i % 3 === 0 ? colors[p.slot] : "#fff5a8",
      );
      part.vel.set(
        Math.random() * 5 - 2.5,
        party ? 0 : Math.random() * 6,
        Math.random() * 5 - 2.5,
      );
      part.spin = Math.random() * TAU;
      part.life = party ? 2.4 : 0.45;
    }
  }
  private updateParticles(dt: number, pod: boolean) {
    const batch = this.confetti;
    if (!batch || !this.particleCount) return;
    for (let i = 0; i < this.particleCount;) {
      const part = this.pool[i];
      part.life -= dt;
      if (part.life <= 0) {
        this.pool[i] = this.pool[--this.particleCount];
        this.pool[this.particleCount] = part;
        continue;
      }
      part.vel.y -= dt * (pod ? 3 : 14);
      part.pos.addScaledVector(part.vel, dt);
      part.spin += dt * 7;
      this.matrix
        .makeRotationZ(part.spin)
        .scale(this.projection.setScalar(Math.min(1, part.life * 6)))
        .setPosition(part.pos);
      batch.setMatrixAt(i, this.matrix);
      batch.setColorAt(i++, part.tint);
    }
    batch.count = this.particleCount;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  }
  render(dt: number, age: number, phase: string) {
    this.t += dt;
    let t = this.t,
      w = this.world,
      g = w.game,
      ps = w.players,
      menu = this.mode === "menu",
      pod = this.mode === "podium",
      lobby = this.mode === "lobby";
    let ratio = innerWidth / innerHeight,
      narrow = ratio < 1.15;
    let width = menu
      ? narrow
        ? Math.max(13, 12 * ratio)
        : Math.max(20, 10 * ratio)
      : pod
        ? Math.max(15, 10.95 * ratio)
        : lobby
          ? Math.max(27, 16 * ratio)
          : Math.max(
              g.width,
              ratio *
                (g.theme === "sky" ? 17.5 : g.theme === "dance" ? 14.3 : 13.7),
            );
    let tilt = menu ? 0.36 : pod ? 0.28 : g.angle;
    let cx = menu && !narrow ? -width * 0.215 : lobby ? width * 0.018 : 0,
      cy = menu
        ? narrow
          ? 1 + (width / ratio) * 0.179
          : 1.27
        : pod
          ? 2.66
          : 0.72;
    if (phase === "intro" || pod) width *= 1 + 0.17 * Math.max(0, 1 - age / 2);
    let cam = this.camera;
    cam.left = -width / 2;
    cam.right = width / 2;
    cam.top = width / ratio / 2;
    cam.bottom = -cam.top;
    cam.position.set(cx, cy + Math.sin(tilt) * 44, Math.cos(tilt) * 44);
    cam.lookAt(cx, cy, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    if (menu) {
      this.root.rotation.y = -0.24 + Math.sin(t * 0.44) * 0.049;
      this.root.rotation.z = 0.037;
      this.root.position.y = Math.sin(t * 1.4) * 0.088;
      this.disco.forEach((o, i) => (o.rotation.z = Math.sin(t + i) * 0.13));
    }
    if (this.ring) {
      this.ring.scale.set(w.radius / 7, 1, w.radius / 7);
      (this.ring.children[2] as T.Mesh).material = this.kit.mat(
        w.warn && Math.sin(t * 23) > 0
          ? "#ff143b"
          : this.bars.length
            ? "#32ccf4"
            : "#ffbc33",
      );
    }
    if (this.bars.length) {
      this.bars[0].rotation.y = -w.low;
      this.bars[1].rotation.y = -w.high;
      this.bars[1].visible = w.time >= 30;
    }
    const version = 2 * w.cycle + Number(w.drop);
    if (
      this.tiles &&
      (this.marks.length
        ? this.boardVersion !== version
        : this.boardVersion !== w.time)
    ) {
      this.boardVersion = this.marks.length ? version : w.time;
      for (const batch of this.marks) batch.count = 0;
      let mat = this.matrix,
        c = this.tint,
        tiles = this.tiles;
      w.tiles.forEach((tile, i) => {
        let { x, y, z, off, until } = tile;
        if (this.marks.length) {
          if (!off) {
            const batch = this.marks[tile.c];
            batch.setMatrixAt(batch.count++, mat.makeTranslation(x, 0.013, z));
          }
          tiles.setColorAt(i, c.set(paints[tile.c]));
        } else if (until && !off) {
          const remaining = until - w.time;
          tiles.setColorAt(
            i,
            c.set(
              remaining > 0.35
                ? "#ffb02e"
                : remaining > 0.16
                  ? "#ff5165"
                  : "#ae2351",
            ),
          );
        }
        mat.makeTranslation(
          x + (until && !off ? 0.056 * Math.sin(t * 56) : 0),
          off ? -120 : y - 0.205,
          z,
        );
        tiles.setMatrixAt(i, mat);
      });
      for (const batch of this.marks) batch.instanceMatrix.needsUpdate = true;
      tiles.instanceMatrix.needsUpdate = true;
      if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    }
    if (this.coins.length) {
      const o = this.coinTransform;
      w.coins.forEach((c, i) => {
        o.position.set(c.x, c.y + 0.12 * Math.sin(i + t * 4), c.z);
        o.rotation.set(-0.46, t * 2 + i, 0);
        o.scale.setScalar(c.value === 5 ? 1.24 : 1);
        o.updateMatrix();
        this.coins.forEach((batch, j) =>
          batch.setMatrixAt(
            i,
            this.matrix.multiplyMatrices(
              o.matrix,
              this.coinShape.children[j].matrix,
            ),
          ),
        );
        this.coins[0].setColorAt(
          i,
          this.tint.set(
            c.value === 1 ? "#cf6829" : c.value === 3 ? "#a5bedc" : "#ffc400",
          ),
        );
      });
      for (const batch of this.coins) {
        batch.count = w.coins.length;
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    }
    this.labelsUsed = 0;
    ps.forEach((p, i) => {
      let { d, tag, shadow } = this.actors.get(p.id)!,
        active = pod ? age > (ps.length - i) * 0.27 : !p.dead;
      d.root.visible = shadow.visible = !!active;
      tag.hidden = menu || (pod && !active);
      if (!active && !pod) {
        tag.style.translate = "";
        tag.classList.add("ghost");
        tag.style.left = "clamp(8vw, " + p.gx * 100 + "%, 92vw)";
        tag.style.top = p.gy * 100 + "%";
        return;
      }
      tag.classList.remove("ghost");
      let x = menu ? [-3.48, -1.04, 1.23, 3.48][i] : p.x,
        z = menu ? [0.48, 1.13, 0.91, -0.09][i] : p.z,
        y = menu ? 0.262 : p.y;
      d.root.position.set(x, y, z);
      d.root.scale.setScalar(menu ? 1.54 : pod ? 1.15 : 1);
      d.root.rotation.y = menu
        ? [0.61, 0.41, 0.12, -0.23][i]
        : d.root.rotation.y +
          Math.atan2(
            Math.sin(p.angle - d.root.rotation.y),
            Math.cos(p.angle - d.root.rotation.y),
          ) *
            Math.min(1, dt * 19);
      let mode =
        menu || (pod && p.place < 4) || (phase === "result" && p.place === 1)
          ? "win"
          : pod || phase === "result"
            ? "lose"
            : "idle";
      if (phase === "intro" || phase === "count")
        p.spawn = Math.max(0, p.spawn - dt);
      d.pose(t + i * 1.8, menu ? undefined : p, mode);
      let h = menu || pod ? y : g.floor(w, p);
      shadow.position.set(x, h + 0.028, z);
      shadow.visible = active && h > -50;
      shadow.scale.setScalar(
        menu ? 1.57 : Math.max(0.54, 1 - Math.max(0, y - h) * 0.25),
      );
      if (menu) return;
      const v = this.projection.set(x, y + (pod ? 3.67 : 2.62), z).project(cam);
      // Avoid a layout read for each name on every frame.
      const px = Math.round(((v.x + 1) * innerWidth) / 2);
      const size = Math.max(12, Math.min(24, innerWidth * 0.0103));
      const width = Math.min(
        innerWidth * 0.16,
        26 + size * 0.67 * p.user.name.length,
      );
      const gap = Math.ceil(size * 1.55 + 10);
      let py = Math.round(Math.max(0.04, (1 - v.y) / 2) * innerHeight);
      for (let j = 0; j < this.labelsUsed; j++) {
        const other = this.positions[j];
        if (
          Math.abs(other.x - px) < (width + other.width) / 2 &&
          Math.abs(other.y - py) < gap
        ) {
          py = other.y - gap;
          j = -1;
        }
      }
      const pos = this.positions[this.labelsUsed++];
      pos.x = px;
      pos.y = py;
      pos.width = width;
      tag.style.translate = px + "px " + Math.max(gap, py) + "px";
    });
    if (pod && age > 1.1 && Math.random() < dt * 7) this.burst(ps[0], 7, true);
    this.updateParticles(dt, pod);
    this.decorate?.(t);
    this.shadowTime += dt;
    this.renderer.shadowMap.autoUpdate = false;
    if (this.shadowTime >= 1 / 60) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowTime %= 1 / 60;
    }
    this.renderer.render(this.scene, cam);
  }
}
