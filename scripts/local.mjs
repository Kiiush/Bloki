import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import { networkInterfaces } from "node:os";
const port = Number(process.env.PORT || 8787);
const weight = (name) =>
  /wi-?fi|wlan|wireless/i.test(name)
    ? 0
    : /virtual|zerotier|vpn|wsl|vmware|tailscale/i.test(name)
      ? 2
      : 1;
const ip =
  process.env.BLOKI_IP ||
  Object.entries(networkInterfaces())
    .sort(([a], [b]) => weight(a) - weight(b))
    .flatMap(([, list]) => list)
    .find(
      (x) =>
        x.family === "IPv4" &&
        !x.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address),
    )?.address ||
  "127.0.0.1";
const mf = new Miniflare({
  host: "0.0.0.0",
  port,
  workers: [
    {
      config: {
        name: "bloki",
        compatibilityDate: "2026-11-01",
        manifest: {
          mainModule: "room.mjs",
          modules: {
            "room.mjs": {
              type: "esm",
              contents: readFileSync(".build/room.mjs", "utf8"),
            },
          },
        },
        exports: { Room: { type: "durable-object", storage: "sqlite" } },
        assets: { directory: "dist", hasUserWorker: true },
        env: {
          ASSETS: { type: "assets" },
          ROOMS: {
            type: "durable-object",
            worker: "bloki",
            exportName: "Room",
          },
          LAN: { type: "text", value: "http://" + ip + ":" + port },
        },
      },
    },
  ],
});
await mf.ready;
console.log(
  "Bloki • Rede Wi-Fi / LAN http://" +
    ip +
    ":" +
    port +
    " • Local http://localhost:" +
    port +
    " • Dev http://localhost:" +
    port +
    "/?dev",
);
process.on("SIGINT", async () => {
  await mf.dispose();
  process.exit();
});
