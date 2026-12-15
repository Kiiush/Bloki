import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome" });
try {
  let h = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await h.addInitScript(() => {
    let frames = 0,
      draws = 0,
      tris = 0;
    const proto = WebGL2RenderingContext.prototype;
    const clear = proto.clear;
    proto.clear = function (mask) {
      if (!this.getParameter(this.FRAMEBUFFER_BINDING)) frames++;
      return clear.call(this, mask);
    };
    for (let key of [
      "drawElements",
      "drawArrays",
      "drawElementsInstanced",
      "drawArraysInstanced",
    ]) {
      let proto = WebGL2RenderingContext.prototype,
        fn = proto[key];
      proto[key] = function (...args) {
        draws++;
        tris +=
          (args[key.includes("Elements") ? 1 : 2] *
            (key.includes("Instanced") ? args.at(-1) : 1)) /
          3;
        return fn.apply(this, args);
      };
    }
    window.sample = async () => {
      frames = draws = tris = 0;
      let now = performance.now();
      for (let i = 0; i < 90; i++) await new Promise(requestAnimationFrame);
      return [
        (frames * 1000) / (performance.now() - now),
        draws / frames,
        tris / frames,
      ].map(Math.round);
    };
  });
  await h.goto((process.env.URL || "http://127.0.0.1:8787") + "/?dev");
  await h.waitForSelector("summary");
  console.log("scene [fps, draws/frame, triangles/frame]");
  for (let id of ["menu", "floor", "color", "gold", "spin", "king"]) {
    if (id !== "menu") {
      await h.click("summary");
      await h.selectOption("#pick", id);
      await h.fill("#bots", "3");
      await h.click("#restart");
    }
    await h.waitForTimeout(380);
    console.log(id, await h.evaluate(() => window.sample()));
  }
} finally {
  await b.close();
}
