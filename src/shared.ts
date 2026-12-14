export const sizes = {
  skin: 12,
  face: 32,
  hair: 11,
  hat: 13,
  shirt: 12,
  pants: 8,
  shoes: 6,
  extra: 9,
  win: 5,
  dye: 12,
  cloth: 12,
  tint: 12,
  legs: 12,
};
export type Look = Record<keyof typeof sizes, number>;
export type Profile = { name: string; look: Look };
export type User = Profile & {
  id: string;
  kind: "bot" | "key" | "phone";
  online: boolean;
  nonce?: string;
};
export const blank = () =>
  Object.fromEntries(Object.keys(sizes).map((k) => [k, 0])) as Look;
export const randomLook = () =>
  Object.fromEntries(
    Object.entries(sizes).map(([k, n]) => [k, Math.floor(Math.random() * n)]),
  ) as Look;
export function clean(p: any): Profile | null {
  if (
    typeof p?.name !== "string" ||
    !p.look ||
    !p.name.trim() ||
    p.name.length > 16 ||
    /[<>&"'\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(p.name)
  )
    return null;
  const look = blank();
  for (const k of Object.keys(sizes) as (keyof Look)[]) {
    let v = p.look[k];
    if (!Number.isInteger(v) || v < 0 || v >= sizes[k]) return null;
    look[k] = v;
  }
  return { name: p.name.trim(), look };
}
export const zero = () => ({ x: 0, z: 0, a: false, b: false });
export type Input = ReturnType<typeof zero>;
export const colors = ["#ff5477", "#37afff", "#ffbd24", "#45d69f"];
export const ids = ["king", "floor", "gold", "spin", "color"];
export const codePattern = /^[A-HJ-NP-Z2-9]{5}$/;
