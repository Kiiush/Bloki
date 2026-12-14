import { king } from "./king";
import { floor } from "./floor";
import { gold } from "./gold";
import { spin } from "./spin";
import { color } from "./color";
import { aim, island, type Game } from "../core";
export const games: Record<string, Game> = { king, floor, gold, spin, color };
export const lobby: Game = {
  id: "lobby",
  theme: "park",
  time: Infinity,
  track: 1,
  width: 19,
  angle: 0.69,
  setup(w) {
    w.players.forEach((p, i) => {
      p.reset((i - (w.players.length - 1) / 2) * 1.75, 1);
      p.angle = 0;
    });
  },
  floor: island,
  finish: () => false,
  bot(w, p) {
    let a = w.time * 0.56 + p.slot * 2,
      i = aim(p, { x: 3.2 * Math.cos(a), z: 2.3 * Math.sin(a) });
    i.a = Math.random() < 0.055;
    return i;
  },
};
