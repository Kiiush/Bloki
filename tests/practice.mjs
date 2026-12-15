import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("reports", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    locale: "pt-BR",
    viewport: { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(11000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("websocket", () => errors.push("practice opened a socket"));
  const snap = async (n) => {
    await p.waitForTimeout(800);
    await p.screenshot({ path: "reports/" + n + ".jpg" });
  };
  await p.goto((process.env.URL || "http://127.0.0.1:8787") + "/?host");
  await p.waitForSelector("#solo");
  await snap("wide");
  await p.setViewportSize({ width: 960, height: 720 });
  await snap("classic");
  await p.click("#solo");
  await snap("picker");
  await p.selectOption("#opponents", "1");
  await p.click("#votegold");
  await p.waitForSelector(".intro");
  await p.keyboard.down("ArrowRight");
  await p.waitForSelector(".scores");
  await p.keyboard.up("ArrowRight");
  assert.equal(await p.locator(".scores .pill").count(), 2);
  await p.keyboard.press("m");
  assert(await p.evaluate(() => JSON.parse(localStorage.options).muted));
  await p.keyboard.press("Escape");
  await p.click("#retry");
  await p.waitForSelector(".intro");
  await p.keyboard.press("Escape");
  await p.click("#end");
  await p.waitForSelector("#solo");
  assert.deepEqual(errors, []);
  console.log("PASS solo");
} finally {
  await b.close();
}
