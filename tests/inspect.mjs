import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
mkdirSync("reports", { recursive: true });
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
  ],
});
try {
  const h = await b.newPage({
    locale: "pt-BR",
    viewport: { width: 1120, height: 660 },
  });
  h.on("console", (m) => console.log(m.text().slice(0, 260)));
  h.on("pageerror", (m) => console.log("error", m.message));
  h.on("websocket", (s) => {
    s.on("socketerror", console.log);
    s.on("framereceived", (f) => console.log(JSON.parse(f.payload).t));
  });
  const snap = async (name) => {
    await h.waitForTimeout(700);
    await h.screenshot({ path: "reports/" + name + ".jpg", quality: 87 });
  };
  h.setDefaultTimeout(5000);
  await h.goto((process.env.URL || "http://127.0.0.1:8787") + "/?dev");
  await snap("title");
  await h.click("#create");
  await snap("empty");
  await h.click("#key");
  await h.click("#bot");
  await snap("room");
  for (let g of ["king", "floor", "gold", "spin", "color"]) {
    await h.locator("summary").click();
    await h.selectOption("#pick", g);
    await h.fill("#bots", "3");
    await h.click("#restart");
    await snap(g);
  }
} finally {
  await b.close();
}
