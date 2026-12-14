export const skin = [
  "#ffca89",
  "#ffe2be",
  "#f8b678",
  "#e59656",
  "#cb7944",
  "#ae633d",
  "#87442e",
  "#673526",
  "#ffde4a",
  "#87ecce",
  "#c598ff",
  "#ffa0b7",
];
export const dyes = [
  "#166aff",
  "#ff4059",
  "#10bf91",
  "#ffc424",
  "#8e51ee",
  "#ff72bc",
  "#ff7a25",
  "#34cef9",
  "#f7f7ff",
  "#283454",
  "#773923",
  "#103746",
];
const faces = [
  "● ● ◡",
  "⌒ ⌒ D",
  "♥ ♥ ω",
  "╲ ╱ ⌢",
  "★ ★ D",
  "─ ─ ─",
  "◉ ◉ ○",
  "× × ~",
  "● ＜ ◡",
  "◕ ◕ ω",
  "◔ ◔ ◞",
  "T T ⌢",
  "≧ ≦ D",
  "✦ ✦ ○",
  "⌒ ⌒ 3",
  "⊙ ⊙ ﹏",
  "╹ ╹ □",
  "◠ ◠ ◡",
  "◉ ◉ D",
  "∪ ∪ ◌",
  "◐ ◑ ─",
  "◕ ◕ ◡",
  "＞ ＜ ω",
  "◆ ◆ ◇",
  "⌐ ¬ ◡",
  "● ◉ ?",
  "ᵕ ᵕ ◡",
  "＋ ＋ D",
  "╥ ╥ ○",
  "✿ ✿ ω",
  "◖ ◗ ∆",
  "@ @ ◡",
];
const cache = new Map<number, HTMLCanvasElement>();
export function face(n: number) {
  if (cache.has(n)) return cache.get(n)!;
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 210;
  const g = c.getContext("2d")!,
    ink = "#241c3d";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineCap = "round";
  const ellipse = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
  ) => {
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, 7);
    g.fillStyle = color;
    g.fill();
  };
  let [l, r, m] = faces[n].split(" ");
  for (let j = 0; j < 2; j++) {
    let x = 79 + j * 162,
      v = j ? r : l;
    if ([0, 1, 2, 4, 8, 9, 12, 14, 17, 21, 22, 26, 29].includes(n))
      ellipse(x, 146, 29, 12, "#ff555891");
    if (v === "●" || n === 3 || n === 21) {
      ellipse(x, 95, n === 21 ? 31 : 19, n === 21 ? 37 : 29, ink);
      ellipse(x + 6, 82, n === 21 ? 10 : 6, n === 21 ? 10 : 6, "#fff");
      if (n !== 3) continue;
    }
    g.fillStyle = v === "♥" ? "#ff215c" : v === "★" ? "#fff229" : ink;
    g.font = 'bold 80px "Segoe UI Symbol",sans-serif';
    g.fillText(v, x, n === 3 ? 40 : 92, 93);
    if (n === 11 || n === 28) ellipse(x, 149, 10, 34, "#4bbfff");
    if (n === 18 || n === 6) {
      g.lineWidth = 9;
      g.strokeStyle = ink;
      g.beginPath();
      g.arc(x, 45, 24, 3.65, 5.7);
      g.stroke();
    }
  }
  g.fillStyle = g.strokeStyle = ink;
  g.lineWidth = 11;
  if (m === "D" || m === "◡" || m === "⌢") {
    g.beginPath();
    let sign = m === "⌢" ? -1 : 1;
    g.moveTo(122, 132);
    g.quadraticCurveTo(160, 132 + (m === "D" ? 76 : 42) * sign, 198, 132);
    if (m === "D") {
      g.closePath();
      g.fill();
      g.save();
      g.clip();
      ellipse(161, 174, 30, 19, "#ff617d");
      g.restore();
    }
    g.stroke();
  } else {
    g.font = 'bold 67px "Segoe UI Symbol",sans-serif';
    g.fillText(m, 160, 145, 82);
  }
  cache.set(n, c);
  return c;
}
