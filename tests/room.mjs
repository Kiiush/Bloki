// Own ephemeral local room only. Exercise protocol boundaries and reconnect using the deployed runtime.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:8787/?join");
  const result = await page.evaluate(async () => {
    function open(code) {
      const socket = new WebSocket("ws://" + location.host + "/ws/" + code);
      let pending = [],
        mail = [];
      function tell(m) {
        const next = pending.shift();
        if (next) next(m);
        else mail.push(m);
      }
      socket.onmessage = (e) => tell(JSON.parse(e.data));
      socket.onclose = (e) => tell({ t: "closed", reason: e.reason });
      return {
        socket,
        send: (m) => socket.send(JSON.stringify(m)),
        next: async () => {
          if (mail.length) return mail.shift();
          return new Promise((resolve, reject) => {
            const timer = setTimeout(
              () => reject(Error("Protocol timeout")),
              3500,
            );
            pending.push((m) => {
              clearTimeout(timer);
              resolve(m);
            });
          });
        },
      };
    }
    let h = open("new"),
      host = await h.next(),
      code = host.code;
    let look = Object.fromEntries(
      [
        "skin",
        "face",
        "hair",
        "hat",
        "shirt",
        "pants",
        "shoes",
        "extra",
        "win",
        "dye",
        "cloth",
        "tint",
        "legs",
      ].map((k) => [k, 0]),
    );
    async function auth(key, name = "Ana") {
      const p = open(code);
      if ((await p.next()).t !== "auth") throw Error("auth missing");
      p.send({ t: "auth", key, p: { look, name } });
      return p;
    }
    const bad = await auth("", "<x>"),
      invalid = (await bad.next()).reason;
    const p = await auth(""),
      u = await p.next();
    await h.next();
    p.send({ t: "add", kind: "bot", p: { look, name: "Bot" } });
    p.send({ t: "lock", value: true });
    p.send({ t: "i", v: [999, 0, 1, 0] });
    p.send({ t: "i", v: [10, 0, 1, 4] });
    let input = await h.next();
    p.send({ t: "i", v: [20, 0, 1, 3] });
    p.send({ t: "i", v: [21, 0, 1, 5] });
    let subsequent = await h.next();
    const duplicate = await auth(u.key);
    let same = (await duplicate.next()).id === u.id,
      closed = (await p.next()).reason,
      slots = (await h.next()).users.length;
    h.send({ t: "lock", value: true });
    await h.next();
    const locked = await auth("", "Tom"),
      refused = (await locked.next()).reason;
    h.socket.close();
    let wait = (await duplicate.next()).t;
    const restored = await auth(host.key);
    const handoff = (await restored.next()).id;
    await restored.next();
    restored.send({ t: "end" });
    const ended = (await duplicate.next()).reason;
    return {
      invalid,
      input: input.v,
      subsequent: subsequent.v,
      identity: input.id === u.id,
      same,
      closed,
      slots,
      refused,
      wait,
      handoff,
      ended,
    };
  });
  assert.deepEqual(result, {
    invalid: "invalid",
    input: [10, 0, 1, 4],
    subsequent: [21, 0, 1, 5],
    identity: true,
    same: true,
    closed: "duplicate",
    slots: 1,
    refused: "locked",
    wait: "wait",
    handoff: "host",
    ended: "ended",
  });
  console.log("PASS room", result);
} finally {
  await browser.close();
}
