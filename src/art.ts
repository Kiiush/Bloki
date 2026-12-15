import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { skin, dyes, face } from "./faces";
import type { Look } from "./shared";
import type { Player } from "./core";
export const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
export class Kit {
  geos = new Map<string, T.BufferGeometry>();
  mats = new Map<string, T.Material>();
  textures: T.Texture[] = [];
  geo(key: string, fn: () => T.BufferGeometry) {
    if (!this.geos.has(key)) this.geos.set(key, fn());
    return this.geos.get(key)!;
  }
  mat(c: string) {
    if (!this.mats.has(c))
      this.mats.set(
        c,
        new T.MeshStandardMaterial({ color: c, roughness: 0.75 }),
      );
    return this.mats.get(c)!;
  }
  stamp(id: string, canvas: HTMLCanvasElement) {
    if (!this.mats.has(id)) {
      let map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      this.textures.push(map);
      this.mats.set(
        id,
        new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      );
    }
    return this.mats.get(id)!;
  }
  mesh(
    p: T.Object3D,
    g: T.BufferGeometry,
    c: string | T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const o = new T.Mesh(g, typeof c === "string" ? this.mat(c) : c);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  }
  box(
    p: T.Object3D,
    c: string | T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.08,
  ) {
    return this.mesh(
      p,
      this.geo([w, h, d, r].join("/"), () =>
        r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      ),
      c,
      x,
      y,
      z,
    );
  }
  disc(
    p: T.Object3D,
    c: string | T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    n = 48,
    r2 = r,
  ) {
    return this.mesh(
      p,
      this.geo(
        "c" + [r, h, n, r2].join("/"),
        () => new T.CylinderGeometry(r, r2, h, n),
      ),
      c,
      x,
      y,
      z,
    );
  }
  ball(p: T.Object3D, c: string, x: number, y: number, z: number, r: number) {
    let o = this.mesh(
      p,
      this.geo("ball", () => new T.SphereGeometry(1, 14, 10)),
      c,
      x,
      y,
      z,
    );
    o.scale.setScalar(r);
    return o;
  }
  plane(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    let o = this.mesh(
      p,
      this.geo("p" + w + "/" + h, () => new T.PlaneGeometry(w, h)),
      m,
      x,
      y,
      z,
    );
    o.castShadow = o.receiveShadow = false;
    return o;
  }
  dispose() {
    for (let g of this.geos.values()) g.dispose();
    for (let m of this.mats.values()) m.dispose();
    this.textures.forEach((t) => t.dispose());
    this.geos.clear();
    this.mats.clear();
    this.textures = [];
  }
}
export class Doll {
  root: T.Group;
  body: T.Group;
  head: T.Group;
  arms: T.Group[] = [];
  feet: T.Group[] = [];
  constructor(
    k: Kit,
    scene: T.Object3D,
    public look: Look,
  ) {
    let { skin: s, hair, hat, shirt, pants, shoes, extra } = look,
      c = skin[s],
      cloth = dyes[look.cloth],
      hairC = dyes[look.dye],
      accent = dyes[look.tint],
      jean = dyes[look.legs],
      milk = "#fff9e9",
      dark = "#242041";
    let b = k.box.bind(k),
      f = k.ball.bind(k),
      d = k.disc.bind(k);
    this.root = group(scene);
    let torso = (this.body = group(this.root)),
      head = (this.head = group(torso, 0, 1.49, 0));
    b(head, c, 0, 0, 0, 1.17, 0.97, 0.99, 0.18);
    k.plane(
      head,
      k.stamp("face" + look.face, face(look.face)),
      0,
      -0.035,
      0.499,
      1.04,
      0.69,
    );
    for (let sign of [-1, 1]) {
      b(head, c, 0.58 * sign, -0.06, 0, 0.12, 0.24, 0.2);
      let arm = group(torso, sign * 0.461, 0.928, 0),
        leg = group(torso, 0.188 * sign, 0.55, 0);
      this.arms.push(arm);
      this.feet.push(leg);
      b(
        arm,
        shirt === 4 ? milk : cloth,
        0,
        -0.135,
        0,
        0.235,
        shirt % 3 === 0 ? 0.28 : 0.42,
        0.335,
      );
      b(arm, c, 0, -0.38, 0, 0.25, 0.246, 0.31);
      if (shirt === 7 || shirt === 9)
        b(arm, accent, 0, -0.27, 0, 0.254, 0.09, 0.35);
      b(
        leg,
        pants === 1 || pants === 4 ? c : jean,
        0,
        -0.235,
        0,
        0.293,
        0.42,
        0.36,
      );
      b(leg, jean, 0, -0.11, 0, 0.33, pants % 3 === 1 ? 0.22 : 0.39, 0.39);
      if (pants > 1)
        b(
          leg,
          pants % 2 ? milk : accent,
          sign * 0.151,
          -0.142,
          0,
          0.055,
          pants < 5 ? 0.14 : 0.31,
          pants === 6 ? 0.28 : 0.12,
        );
      if (pants >= 6) b(leg, accent, 0, -0.29, 0, 0.34, 0.07, 0.4);
      b(
        leg,
        [milk, accent, dark, cloth, "#b95531", accent][shoes],
        0,
        -0.416,
        0.048,
        0.345,
        shoes === 4 ? 0.34 : 0.24,
        0.51,
      );
      b(
        leg,
        shoes === 2 ? accent : milk,
        0,
        -0.51,
        0.048,
        0.356,
        0.08,
        0.52,
        0.035,
      );
      if (shoes === 1 || shoes === 5)
        b(leg, dark, 0, -0.37, 0.249, 0.26, 0.04, 0.11);
      if (hair && hair !== 3 && hair !== 8)
        b(
          head,
          hairC,
          sign * 0.525,
          0.15,
          -0.06,
          0.2,
          hair > 5 ? 0.82 : 0.42,
          0.67,
        );
    }
    b(torso, cloth, 0, 0.755, 0, 0.76, 0.63, 0.52, 0.105);
    if (shirt === 1 || shirt === 5 || shirt === 7)
      for (let j = 0; j < 3; j++)
        b(
          torso,
          shirt === 1 ? milk : accent,
          0,
          0.55 + j * 0.15,
          0,
          0.767,
          0.073,
          0.53,
          0.02,
        );
    if ([2, 3, 8, 11].includes(shirt)) {
      b(
        torso,
        shirt === 8 ? accent : milk,
        0,
        0.77,
        0.26,
        shirt === 2 ? 0.12 : 0.32,
        0.56,
        0.025,
        0.005,
      );
      for (let j = 0; j < 3; j++)
        f(torso, dark, 0, 0.59 + j * 0.115, 0.279, 0.029);
    }
    if ([4, 6, 9, 10].includes(shirt)) {
      b(
        torso,
        shirt === 6 ? accent : milk,
        0,
        0.76,
        0.267,
        0.238,
        0.238,
        0.026,
        0.026,
      ).rotation.z = shirt === 10 ? 0 : 0.78;
      if (shirt === 9)
        for (let t of [-1, 1])
          b(torso, accent, t * 0.23, 0.816, 0.26, 0.047, 0.32, 0.04);
    }
    if (shirt === 3 || shirt === 5 || shirt === 10)
      b(torso, cloth, 0, 0.91, -0.29, 0.84, 0.36, 0.41, 0.15);
    if (hair) {
      b(head, hairC, 0, 0.408, -0.034, 1.223, 0.265, 1.045, 0.132);
      b(head, hairC, 0, 0.08, -0.438, 1.2, hair === 6 ? 0.99 : 0.66, 0.25);
      if (hair % 3 === 0)
        for (let i = 0; i < 5; i++)
          b(
            head,
            hairC,
            (i - 2) * 0.21,
            0.363 + Math.sin(i * 4) * 0.044,
            0.437,
            0.268,
            0.26,
            0.2,
          );
      else if (hair !== 8)
        b(
          head,
          hairC,
          hair % 2 ? -0.24 : 0.21,
          0.357,
          0.418,
          0.69,
          0.23,
          0.25,
        ).rotation.z = hair % 2 ? 0.21 : -0.21;
      if (!hat) {
        if ([1, 4, 7].includes(hair))
          for (let i = -2; i <= 2; i++)
            f(head, hairC, i * 0.227, 0.49 + 0.068 * Math.cos(i), 0.14, 0.196);
        if (hair === 2 || hair === 8)
          for (let i = -1; i <= 1; i++)
            b(
              head,
              hairC,
              i * 0.19,
              0.567,
              0,
              0.195,
              0.37 - 0.1 * Math.abs(i),
              0.88,
            );
        if (hair === 5 || hair === 10)
          for (let t of [-1, 1]) f(head, hairC, t * 0.57, 0.48, -0.16, 0.29);
        if (hair === 7 || hair === 9) f(head, hairC, 0, 0.68, -0.18, 0.31);
      }
    }
    let cap = group(head, 0, hair ? 0.54 : 0.46, 0);
    if (hat === 1 || hat === 8) {
      b(cap, accent, 0, 0.073, 0, 1.31, 0.39, 1.08, 0.18);
      b(cap, accent, 0, -0.052, hat === 1 ? 0.49 : -0.49, 1.16, 0.106, 0.61);
      f(cap, milk, 0, 0.274, 0, 0.074);
      b(cap, milk, 0, 0.102, 0.538, 0.156, 0.156, 0.036).rotation.z = 0.78;
    }
    if ([2, 3, 9].includes(hat)) {
      let hue = hat === 9 ? "#ffc451" : accent;
      d(cap, hue, 0, 0, 0, 0.91, 0.093);
      d(cap, hue, 0, 0.22, 0, 0.51, hat === 3 ? 0.68 : 0.44, 12, 0.58);
      d(cap, hat === 9 ? "#ff5542" : milk, 0, 0.103, 0, 0.591, 0.106, 12);
    }
    if (hat === 4) {
      d(cap, "#ffbe18", 0, 0.1, 0, 0.64, 0.23, 10);
      for (let i = 0; i < 7; i++) {
        let a = (i * 6.283) / 7;
        d(
          cap,
          "#ffce26",
          0.52 * Math.sin(a),
          0.29,
          0.52 * Math.cos(a),
          0.046,
          0.36,
          4,
          0.216,
        );
        f(
          cap,
          i % 2 ? "#fff1a1" : accent,
          0.52 * Math.sin(a),
          0.476,
          0.52 * Math.cos(a),
          0.07,
        );
      }
    }
    if (hat === 5 || hat === 6) {
      b(cap, accent, 0, 0.05, 0, 1.34, 0.45, 1.19, 0.22);
      b(cap, hat === 5 ? milk : accent, 0, -0.056, 0.05, 1.399, 0.166, 1.25);
      if (hat === 6) f(cap, milk, 0, 0.328, 0, 0.163);
      else b(cap, accent, 0, 0.18, 0, 0.173, 0.31, 1.22);
    }
    if (hat === 7 || hat === 12) {
      d(cap, accent, 0, 0.281, 0, 0.03, 0.85, 16, 0.5);
      f(cap, milk, 0, 0.703, 0, 0.095);
      if (hat === 12) d(cap, accent, 0, 0, 0, 0.94, 0.084);
      else d(cap, milk, 0, 0.238, 0, 0.31, 0.09, 16, 0.376);
    }
    if (hat === 10 || hat === 11) {
      b(cap, accent, 0, 0.031, 0, 1.31, 0.28, 1.07);
      for (let s of [-1, 1]) {
        let e = group(cap, s * 0.44, 0.26, 0);
        e.rotation.z = -s * 0.23;
        b(e, accent, 0, 0, 0, 0.271, hat === 10 ? 0.715 : 0.34, 0.29);
        b(e, "#ffacbd", 0, 0, 0.148, 0.127, hat === 10 ? 0.48 : 0.184, 0.026);
      }
    }
    if (extra > 0 && extra <= 4) {
      for (let s of [-1, 1]) {
        let x = 0.266 * s;
        if (extra % 2 === 0)
          b(
            head,
            extra === 2 ? dark : accent,
            x,
            0.013,
            0.525,
            0.477,
            0.266,
            0.063,
          );
        else {
          let ring = k.mesh(
            head,
            k.geo("ring", () => new T.TorusGeometry(0.19, 0.035, 6, 22)),
            extra === 1 ? dark : accent,
            x,
            0,
            0.523,
          );
        }
      }
      b(head, dark, 0, 0.02, 0.525, 0.17, 0.05, 0.049);
    }
    if (extra === 5) b(head, accent, 0, -0.218, 0.518, 0.78, 0.29, 0.056);
    if (extra === 6)
      for (let s of [-1, 1])
        b(head, dark, s * 0.14, -0.121, 0.523, 0.32, 0.096, 0.053).rotation.z =
          s * 0.24;
    if (extra === 7) f(head, "#ff2c45", 0, -0.08, 0.54, 0.125);
    if (extra === 8)
      for (let s of [-1, 1])
        b(head, accent, s * 0.658, 0.01, 0, 0.222, 0.473, 0.436);
  }
  // Each joint still animates independently. Only rigid, untextured parts share a draw.
  batch(k: Kit, slot: number) {
    const id = "dollParts";
    if (!k.mats.has(id))
      k.mats.set(
        id,
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
      );
    [this.body, this.head, ...this.arms, ...this.feet].forEach(
      (joint, index) => {
        const pieces = joint.children.filter(
          (m): m is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
            m instanceof T.Mesh &&
            m.material instanceof T.MeshStandardMaterial &&
            !m.children.length,
        );
        if (pieces.length < 2) return;
        const chunks = pieces.map((piece) => {
          piece.updateMatrix();
          const g = piece.geometry.index
            ? piece.geometry.toNonIndexed()
            : piece.geometry.clone();
          g.applyMatrix4(piece.matrix);
          const colors = new Float32Array(g.getAttribute("position").count * 3);
          for (let i = 0; i < colors.length; i += 3)
            piece.material.color.toArray(colors, i);
          g.setAttribute("color", new T.BufferAttribute(colors, 3));
          return g;
        });
        const merged = mergeGeometries(chunks);
        if (!merged) return;
        const key = id + slot + "/" + index;
        k.geos.get(key)?.dispose();
        k.geos.set(key, merged);
        for (const piece of pieces) piece.removeFromParent();
        k.mesh(joint, merged, k.mats.get(id)!, 0, 0, 0);
      },
    );
  }
  pose(t: number, p?: Player, mode = "idle") {
    let s = p ? Math.min(1, Math.hypot(p.vx, p.vz) / 4) : 0,
      walk = Math.sin(p?.stride || 0) * s;
    let up = p && !p.ground,
      pop = p?.spawn ?? 0,
      landing = (p?.land ?? 0) * 1.1;
    let happy = mode === "win",
      bad = mode === "lose",
      i = this.look.win,
      v = t * 5 + i;
    this.body.position.y =
      0.022 +
      0.018 * Math.sin(t * 3) +
      (p?.dash ? 0.105 : 0) +
      Math.abs(walk) * 0.085 +
      pop * pop * 6 +
      (happy ? Math.abs(Math.sin(v)) * (i % 2 ? 0.26 : 0.51) : 0);
    this.body.scale.set(1 + landing * 0.42, 1 - landing, 1 + landing * 0.42);
    this.body.rotation.set(
      p?.dash ? 0.38 : p?.hit ? -0.46 : bad ? 0.36 : s * 0.099,
      happy && i === 3 ? t * 4 : 0,
      p?.hit
        ? 0.42 * Math.sin(t * 24)
        : bad
          ? 0.19 * Math.sin(t * 6)
          : happy
            ? 0.17 * Math.sin(v)
            : walk * 0.084,
    );
    this.head.rotation.set(
      bad ? 0.32 : up ? -0.1 : Math.sin(t * 2) * 0.036,
      Math.sin(t * 1.67) * 0.09,
      Math.sin(t * 2.8) * 0.037,
    );
    this.arms.forEach((o, j) => {
      let sign = j ? 1 : -1;
      o.rotation.set(
        p?.dash ? -1.5 : walk * sign * 0.9,
        0,
        sign *
          (happy
            ? [
                2.65,
                1.5 + Math.sin(v),
                j ? 2.7 : 0.2,
                1.74,
                2 + Math.sin(v + sign),
              ][i]
            : up
              ? p!.vy > 0
                ? 2.5
                : 1.44
              : p?.hit
                ? 2
                : 0.135 + 0.057 * Math.cos(t * 3)),
      );
      this.feet[j].rotation.x = happy
        ? 0.41 * Math.sin(v) * sign
        : up
          ? sign * 0.52
          : -walk * 0.83 * sign;
    });
  }
}
