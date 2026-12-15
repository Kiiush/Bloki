import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
const url = process.env.URL || "http://127.0.0.1:8787";
const output = "reports/" + (process.env.URL ? "web" : "local");
mkdirSync(output, { recursive: true });
const b = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function page(phone = false) {
  let p = await b.newPage({
    locale: "pt-BR",
    viewport: phone
      ? { width: 844, height: 390 }
      : { width: 1280, height: 720 },
    isMobile: phone,
    hasTouch: phone,
  });
  p.setDefaultTimeout(16000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.warn(m.text().slice(0, 110));
  });
  return p;
}
async function snap(p, n) {
  await wait(340);
  await p.screenshot({ path: output + "/" + n + ".jpg", quality: 88 });
}
try {
  let h = await page(),
    get = () => h.evaluate(() => window.inspectBloki());
  await h.goto(url + "/?dev");
  await h.waitForSelector("#create");
  await snap(h, "menu");
  await h.click("#language");
  assert.equal(await h.innerText("#create"), "Create room");
  await h.click("#language");
  await h.click("#create");
  await h.waitForSelector("#qr");
  let img = PNG.sync.read(
    Buffer.from((await h.getAttribute("#qr", "src")).split(",")[1], "base64"),
  );
  let invite = jsQR(
    new Uint8ClampedArray(img.data),
    img.width,
    img.height,
  ).data;
  let code = await h.innerText(".invite h1");
  assert.equal(new URL(invite).searchParams.get("join"), code);
  if (process.env.URL) assert.equal(new URL(invite).origin, url);
  console.log("QR ok");
  async function join(name, byCode = false) {
    const p = await page(true);
    await p.goto(byCode ? url + "/?join" : invite);
    if (byCode) await p.fill("#code", code);
    await p.fill("#name", name);
    await p.click("#enter");
    return p;
  }
  let p = await join("Caio");
  await p.waitForSelector("#stick");
  await p.waitForFunction(() =>
    document.querySelector("#lat")?.textContent.includes(" ms"),
  );
  console.log("RTT", await p.innerText("#lat"));
  await snap(p, "pad");
  await p.click("#look");
  await p.waitForSelector("#preview canvas");
  await p.click("#facenext");
  await p.click("#hatnext");
  await snap(p, "look");
  await p.click("#done");
  await h.waitForFunction(() => window.inspectBloki().users[0].look.face === 1);
  await p.reload();
  await p.waitForSelector("#stick");
  await p.click("#controls");
  await p.check("#left");
  await p.click("#done");
  await p.waitForSelector(".left #stick");
  await p.click("#controls");
  await p.uncheck("#left");
  await p.click("#done");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.isVisible("#stick"));
  assert(await p.isVisible("#a"));
  await p.setViewportSize({ width: 844, height: 390 });
  let cdp = await p.context().newCDPSession(p),
    box = await p.locator("#stick").boundingBox(),
    a = await p.locator("#a").boundingBox();
  let touch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const stick = {
    x: box.x + box.width * 0.9,
    y: box.y + box.height * 0.5,
    id: 1,
  };
  let old = (await get()).users[0].x;
  await touch("touchStart", [stick, { x: a.x + 30, y: a.y + 60, id: 2 }]);
  await h.waitForFunction(
    (v) => {
      let p = window.inspectBloki().users[0];
      return p.x > v + 0.15 && p.y > 0.2;
    },
    old,
    { timeout: 4000 },
  );
  await touch("touchCancel", []);
  await wait(850);
  await touch("touchStart", [stick]);
  await wait(100);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await touch("touchEnd", []);
  await wait(750);
  old = (await get()).users[0].x;
  await wait(350);
  assert(Math.abs((await get()).users[0].x - old) < 0.1);
  console.log("profile / multitouch / blur ok", (await get()).direct, "direct");
  let q = await join("Lia", true);
  await q.waitForSelector("#stick");
  await h.click("#key");
  await h.click("#bot");
  await h.waitForFunction(() => window.inspectBloki().users.length === 4);
  let extra = await join("Extra", true);
  await extra.waitForFunction(
    () => document.querySelector("#status").textContent === "Sala lotada",
  );
  await extra.close();
  await snap(h, "lobby");
  await h.click("#settings");
  await h.selectOption("#rounds", process.env.LONG ? "15" : "3");
  await h.selectOption("#voteTime", "10");
  await snap(h, "settings");
  await h.click("#done");
  assert.equal((await get()).audio, "running");
  if (process.env.LONG)
    await h.evaluate(() => {
      const raf = requestAnimationFrame.bind(window);
      let sim = performance.now();
      window.requestAnimationFrame = (fn) => raf(() => fn((sim += 178)));
    });
  await h.click("#start");
  await h.waitForSelector(".card");
  await snap(h, "vote");
  const first = (await h.locator("#votegold").count())
    ? "#votegold"
    : (await h.locator("#voteking").count())
      ? "#voteking"
      : ".card";
  for (let page of [p, q, h]) await page.locator(first).first().click();
  await h.waitForSelector(".intro");
  if (!process.env.LONG) {
    await snap(h, "intro");
    await p.waitForSelector("#cue");
    await p.setViewportSize({ width: 390, height: 844 });
    let origin = (await get()).users[0];
    const stickBox = await p.locator("#stick").boundingBox();
    const jumpBox = await p.locator("#a").boundingBox();
    const held = {
      x: stickBox.x + stickBox.width * 0.9,
      y: stickBox.y + stickBox.height * 0.5,
      id: 1,
    };
    await touch("touchStart", [
      held,
      {
        x: jumpBox.x + jumpBox.width / 2,
        y: jumpBox.y + jumpBox.height / 2,
        id: 2,
      },
    ]);
    await p.waitForSelector("#a.held");
    await snap(p, "portrait");
    await h.waitForSelector(".count");
    await wait(500);
    const frozen = (await get()).users[0];
    assert.deepEqual(
      [frozen.x, frozen.y, frozen.z],
      [origin.x, origin.y, origin.z],
    );
    await h.waitForSelector(".scores");
    await h.waitForFunction(
      (x) => window.inspectBloki().users[0].x > x + 0.05,
      origin.x,
      { timeout: 1000 },
    );
    const moved = (await get()).users[0];
    assert(moved.y <= origin.y + 0.01);
    await touch("touchEnd", []);
    await p.setViewportSize({ width: 844, height: 390 });
    console.log("portrait / countdown / held direction ok");
  }
  await h.waitForSelector(".scores");
  await h.keyboard.press("Escape");
  await h.waitForSelector("#resume");
  let age = (await get()).age;
  await wait(200);
  assert.equal((await get()).age, age);
  await h.click("#resume");
  await snap(h, "play");
  if (!process.env.LONG) {
    await p.waitForSelector("#stick");
    await touch("touchStart", [stick]);
    await wait(130);
    await p.goto("about:blank");
    await h.waitForFunction(() => !window.inspectBloki().users[0].online);
    await h.waitForFunction(() => window.inspectBloki().users[0].bot, null, {
      timeout: 10500,
    });
    await p.goto(invite);
    await h.waitForFunction(() => window.inspectBloki().users[0].online);
    console.log("5s substitution and reconnect ok");
    if ((await get()).phase === "play") {
      await p.waitForSelector("#stick");
      await h.click("summary");
      await h.click("#out");
      await h.waitForSelector(".ghost");
      await p.waitForSelector("#pad:not(:has(#a)) #stick");
      assert(!(await p.isVisible("#a")));
      await snap(h, "ghost");
      await h.click("summary");
    }
  }
  if (process.env.SHORT) {
    await h.keyboard.press("Escape");
    await h.click("#end");
    await h.click("#exit");
  } else {
    let seen = new Set(),
      start = Date.now(),
      frames = [],
      rtts = [],
      memory = [];
    while (Date.now() - start < 420000) {
      let s = await get();
      let key = s.round + " " + s.phase;
      if (!seen.has(key)) {
        console.log(key, s.fps, s.objects, "direct", s.direct);
        seen.add(key);
        if (s.phase === "result") {
          await snap(h, "result");
          memory.push(
            await h.evaluate(() => performance.memory?.usedJSHeapSize),
          );
        }
        if (s.phase === "vote") {
          for (const el of [p, q, h])
            await el
              .locator(".card")
              .first()
              .click({ timeout: 500 })
              .catch(() => {});
        }
        if (s.phase === "podium") break;
      }
      if (s.phase === "play" && !process.env.LONG) {
        frames.push(s.fps);
        let ms = await p
          .locator("#lat")
          .textContent({ timeout: 150 })
          .catch(() => null);
        if (ms?.includes("ms")) rtts.push(parseInt(ms));
      }
      await wait(process.env.LONG ? 90 : 600);
    }
    await h.waitForSelector("#again");
    await wait(2000);
    await snap(h, "podium");
    let final = await get();
    assert.equal(final.round, process.env.LONG ? 15 : 3);
    assert(
      final.users.every(
        (p) => p.score >= final.round && p.score <= 10 * final.round,
      ),
    );
    await p.click("#again");
    await h.waitForFunction(() =>
      document.querySelector("#again").textContent.includes("1"),
    );
    await h.click("#again");
    await h.waitForSelector(".card");
    await h.keyboard.press("Escape");
    await h.click("#end");
    await h.click("#exit");
    let med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
    if (frames.length)
      console.log("RTT range", Math.min(...rtts), Math.max(...rtts));
    console.log(
      "FPS median",
      med(frames),
      "RTT median",
      med(rtts),
      "heap MB",
      memory.map((x) => Math.round(x / 1e6)),
    );
  }
  await p.waitForSelector("#enter");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
