// Deploy a built release to the existing Bloki Worker via Workers Direct Upload.
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { extname } from "node:path";
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } =
  process.env;
if (!account || !token) throw Error("Missing Cloudflare environment");
const api =
  "https://api.cloudflare.com/client/v4/accounts/" + account + "/workers/";
const script = "scripts/bloki";
async function request(path, body, method = "POST", auth = token) {
  const form = body instanceof FormData;
  let response = await fetch(api + path, {
    method,
    headers: {
      Authorization: "Bearer " + auth,
      ...(form ? {} : { "Content-Type": "application/json" }),
    },
    body: form ? body : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.success)
    throw Error(
      path + " " + response.status + " " + JSON.stringify(data.errors),
    );
  return data.result;
}
const manifest = {},
  files = new Map();
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
};
for (let item of readdirSync("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!item.isFile() || item.name === "_headers") continue;
  let path = (item.parentPath + "/" + item.name).replaceAll("\\", "/"),
    raw = readFileSync(path),
    ext = extname(item.name);
  if (!mime[ext]) throw Error("Unsupported format " + ext);
  let hash = createHash("sha256")
    .update(ext)
    .update(raw)
    .digest("hex")
    .slice(0, 32);
  manifest[path.slice(4)] = { hash, size: raw.length };
  files.set(hash, new Blob([raw.toString("base64")], { type: mime[ext] }));
}
if (!manifest["/index.html"]) throw Error("Missing HTML");
const session = await request(script + "/assets-upload-session", { manifest });
let jwt = session.jwt;
for (let batch of session.buckets || []) {
  const form = new FormData();
  for (const hash of batch) form.append(hash, files.get(hash), hash);
  const result = await request(
    "assets/upload?base64=true",
    form,
    "POST",
    session.jwt,
  );
  if (result?.jwt) jwt = result.jwt;
}
const metadata = {
  main_module: "room.mjs",
  compatibility_date: "2026-11-01",
  bindings: [
    { type: "assets", name: "ASSETS" },
    { type: "durable_object_namespace", name: "ROOMS", class_name: "Room" },
    {
      type: "ratelimit",
      name: "GATE",
      namespace_id: "835791",
      simple: { limit: 60, period: 60 },
    },
  ],
  assets: {
    jwt,
    config: { _headers: readFileSync("public/_headers", "utf8") },
  },
};
const form = new FormData();
form.append(
  "metadata",
  new Blob([JSON.stringify(metadata)], { type: "application/json" }),
);
form.append(
  "room.mjs",
  new Blob([readFileSync(".build/room.mjs")], {
    type: "application/javascript+module",
  }),
  "room.mjs",
);
const result = await request(script, form, "PUT");
console.log("Published", result.id, "with", files.size, "assets");
