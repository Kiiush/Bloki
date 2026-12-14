// Original 16-step scores. Each line has tempo, root, bass progression and a lead phrase.
const scores: [number, number, number[], number[]][] = [
  [
    115,
    60,
    [0, 5, 9, 7],
    [4, 7, 12, -1, 11, 7, 4, -1, 2, 4, 7, 9, -1, 7, 4, -1],
  ],
  [
    102,
    62,
    [0, 7, 5, 0],
    [7, -1, 9, 7, 4, -1, 0, -1, 2, 4, 7, -1, 4, 2, 0, -1],
  ],
  [
    132,
    60,
    [5, 7, 9, 0],
    [12, 11, 9, 7, -1, 4, 7, -1, 12, 14, -1, 12, 11, 7, 9, -1],
  ],
  [
    146,
    57,
    [0, 3, 5, 7],
    [0, 12, 0, 7, 3, -1, 5, 3, 0, 10, 12, -1, 7, 5, 3, 5],
  ],
  [
    142,
    64,
    [0, 5, 7, 9],
    [12, 11, 7, 9, 7, 4, 2, -1, 0, 4, 7, 12, 14, -1, 12, 7],
  ],
  [136, 62, [0, 5, 0, 7], [4, 7, 9, 12, -1, 9, 7, 4, 2, 4, 7, 9, 7, 4, 0, -1]],
  [154, 59, [0, 7, 3, 5], [0, 3, 7, 10, 12, 7, 3, 7, 0, 2, 7, 9, 10, 9, 7, 2]],
  [
    138,
    60,
    [9, 5, 0, 7],
    [9, -1, 12, 16, 14, 12, 9, -1, 7, 9, 12, 14, -1, 11, 7, 4],
  ],
  [
    110,
    60,
    [0, 9, 5, 7],
    [12, -1, 9, 7, 4, -1, 7, 9, 4, -1, 2, 0, 2, 4, 7, -1],
  ],
  [
    128,
    62,
    [0, 5, 7, 0],
    [0, 4, 7, 12, -1, 12, 14, 16, 19, -1, 16, 14, 12, 11, 12, -1],
  ],
];
export class Sound {
  ctx?: AudioContext;
  music = 0.27;
  fx = 0.46;
  track = 0;
  beat = 0;
  next = 0;
  paused = false;
  nodes = new Set<OscillatorNode>();
  unlock() {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }
  play(track: number) {
    this.track = track;
    this.next = this.beat = 0;
    for (let n of this.nodes)
      try {
        n.stop();
      } catch {}
    this.nodes.clear();
  }
  tone(
    f: number,
    to: number,
    d: number,
    vol: number,
    type: OscillatorType = "sine",
    delay = 0,
  ) {
    let ctx = this.ctx;
    if (!ctx || !vol) return;
    let o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + d + 0.01);
    this.nodes.add(o);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
      this.nodes.delete(o);
    };
  }
  tick() {
    if (!this.ctx || this.paused || !this.music) return;
    let [bpm, key, bass, melody] = scores[this.track],
      now = this.ctx.currentTime,
      step = 30 / bpm;
    if (this.next < now) this.next = now;
    while (this.next < now + 0.12) {
      let j = this.beat++,
        n = melody[j % 16],
        v = this.music,
        at = this.next - now,
        f = (s: number) => 440 * 2 ** ((key + s - 69) / 12),
        root = bass[Math.floor(j / 8) % 4];
      if (n >= 0) {
        let h = f(n + (Math.floor(j / 16) % 2 ? 12 : 0));
        this.tone(h, h, 0.29, 0.24 * v, "triangle", at);
        this.tone(h * 2, h * 2, 0.14, 0.039 * v, "sine", at);
      }
      if (j % 2 === 0) {
        let h = f(root - 24 + (j % 8 === 6 ? 7 : 0));
        this.tone(h, h, step * 2.3, 0.36 * v, "triangle", at);
      }
      if (j % 4 === 2)
        for (let a of [0, 7, 12])
          this.tone(f(root + a), f(root + a), 0.16, 0.064 * v, "sine", at);
      if (j % 4 === 0) this.tone(150, 42, 0.2, 0.34 * v, "sine", at);
      if (j % 2)
        this.tone(
          j % 4 === 3 ? 5600 : 4200,
          1600,
          0.052,
          0.024 * v,
          "square",
          at,
        );
      this.next += step;
    }
  }
  effect(name: string) {
    let sounds: Record<string, number[]> = {
      jump: [240, 712, 0.22],
      hit: [180, 39, 0.28],
      land: [86, 49, 0.09],
      coin: [830, 1250, 0.23],
      out: [590, 80, 0.52],
      dash: [110, 440, 0.18],
      fall: [230, 32, 0.4],
      crack: [352, 145, 0.094],
      count: [490, 490, 0.21],
      go: [680, 1360, 0.48],
      rain: [527, 2100, 0.5],
      win: [393, 785, 0.49],
      click: [490, 790, 0.085],
    };
    let [a, b, d] = sounds[name] || sounds.click;
    this.tone(
      a,
      b,
      d,
      this.fx * (name === "land" ? 0.1 : 0.26),
      ["hit", "dash", "crack"].includes(name) ? "sawtooth" : "sine",
    );
    if (["win", "go", "coin", "rain"].includes(name))
      for (let j = 1; j <= 3; j++)
        this.tone(
          b * (1 + j * 0.25),
          b * (1 + j * 0.25),
          0.26,
          0.12 * this.fx,
          "triangle",
          j * 0.084,
        );
  }
}
