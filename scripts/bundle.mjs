import { build } from "esbuild";
await build({
  entryPoints: ["server/room.ts"],
  outfile: ".build/room.mjs",
  bundle: true,
  format: "esm",
  external: ["cloudflare:workers"],
  target: "es2022",
});
