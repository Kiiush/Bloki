import { Direct } from "./direct";
import "./pad.css";
import {
  ids,
  blank,
  clean,
  codePattern,
  randomLook,
  sizes,
  type Profile,
  type Look,
} from "./shared";
import { tr as t } from "./i18n";
import {
  app,
  modal,
  click,
  $,
  btn,
  language,
  bindLang,
  cards,
  board,
  Link,
  sendStatus,
  type State,
} from "./ui";
import { skin, dyes, face } from "./faces";
export function phone(initial: string) {
  let code = initial.toUpperCase(),
    profile: Profile = clean(
      JSON.parse(localStorage.getItem("profile") || "null"),
    ) || {
      name: "",
      look: {
        ...blank(),
        skin: 1,
        hair: 1 + Math.floor(Math.random() * 7),
        shirt: Math.floor(Math.random() * 12),
        cloth: Math.floor(Math.random() * 8),
        dye: 10,
        legs: 9,
        hat: [1, 2, 4, 6, 8, 10][Math.floor(Math.random() * 6)],
        tint: Math.floor(Math.random() * 8),
      },
    };
  let pref = {
    stick: 100,
    size: 100,
    sens: 100,
    left: false,
    vib: true,
    ...JSON.parse(localStorage.getItem("pad") || "{}"),
  };
  let link: Link,
    state: State,
    clear = () => {},
    preview = () => {},
    refresh = () => {},
    view = "",
    seq = 0,
    rtt = 0,
    checking = false;
  const direct = new Direct(
    false,
    (s) => link.send(s),
    (_, m) => receive(m),
  );
  function receive(m: any) {
    if (m.t === "echo") {
      rtt = Math.max(0, Math.round(performance.now() - m.at));
      const latency = $("#lat");
      if (latency) {
        latency.textContent = rtt + " ms";
        latency.classList.toggle("slow", rtt > 160);
      }
      checking = false;
    }
  }
  const save = () => {
    localStorage.setItem("profile", JSON.stringify(profile));
    localStorage.setItem("pad", JSON.stringify(pref));
    link?.send({ t: "profile", p: profile });
  };
  const buzz = () => {
    if (pref.vib) navigator.vibrate?.(18);
  };
  function auth() {
    clear();
    preview();
    view = "";
    modal.innerHTML = "";
    app.innerHTML = `<div class="tools">${language()}</div><form class="panel stack entry"><b class="word">BLOKI</b><h2>${t("join")}</h2><input aria-label="${t("code")}" id="code" maxlength="5" placeholder="${t("code")}" autocomplete="off" required><input aria-label="${t("name")}" id="name" maxlength="16" placeholder="${t("name")}" required>${btn("enter", "enter", "yellow")}<a href="/?host">${t("create")}</a></form>`;
    $<HTMLInputElement>("#code").value = code;
    $<HTMLInputElement>("#name").value = profile.name;
    bindLang(auth);
    $("form").onsubmit = (e) => {
      e.preventDefault();
      code = $<HTMLInputElement>("#code").value.trim().toUpperCase();
      profile.name = $<HTMLInputElement>("#name").value.trim();
      if (!codePattern.test(code) || !clean(profile))
        return sendStatus("invalid");
      localStorage.setItem("profile", JSON.stringify(profile));
      history.replaceState(null, "", "/?join=" + code);
      join();
    };
  }
  function join() {
    sendStatus("connecting");
    $("#enter")?.setAttribute("disabled", "");
    link = new Link(
      (m) => {
        if (m.t === "rtc" && m.id === link.id) void direct.accept(m);
        if (m.t === "hello") {
          direct.clear();
          localStorage.setItem("ticket" + code, link.key);
          view = "";
          checking = false;
          link.send({ t: "profile", p: profile });
          sendStatus("wait");
        }
        if (m.t === "state" && valid(m)) {
          sendStatus();
          state = m;
          display();
        }
        if (m.t === "wait") {
          direct.clear();
          clear();
          view = "";
          sendStatus("wait");
        }
        receive(m);
      },
      (why) => {
        direct.clear();
        if (why !== "duplicate") localStorage.removeItem("ticket" + code);
        auth();
        sendStatus(why);
      },
      () => profile,
      () => {
        direct.clear();
        clear();
        view = "";
      },
    );
    link.open(code, localStorage.getItem("ticket" + code) || "");
  }
  function valid(m: State) {
    return (
      [...ids, "lobby"].includes(m.game) &&
      [
        "pause",
        "play",
        "intro",
        "result",
        "podium",
        "vote",
        "lobby",
        "count",
      ].includes(m.phase) &&
      Array.isArray(m.opts) &&
      m.opts.every((id) => ids.includes(id)) &&
      (!m.action || ["charge", "dash"].includes(m.action)) &&
      Array.isArray(m.board) &&
      m.board.every(
        (p) =>
          clean({ name: p.name, look: blank() }) &&
          [p.total, p.place, p.gain, p.score, p.overall].every(
            Number.isSafeInteger,
          ),
      ) &&
      Array.isArray(m.dead) &&
      Array.isArray(m.rematch) &&
      !!m.votes
    );
  }
  function display() {
    let ghost = state.dead.includes(link.id) && state.phase === "play",
      page = state.paused
        ? "pause"
        : ghost
          ? "ghost"
          : ["intro", "count"].includes(state.phase)
            ? "play"
            : state.phase;
    let next =
      page +
      state.game +
      (state.votes[link.id] || "") +
      state.rematch.includes(link.id);
    if (view === next) {
      const cue = document.getElementById("cue");
      if (cue && cue.dataset.phase !== state.phase) {
        cue.dataset.phase = state.phase;
        if (state.phase === "play") {
          cue.textContent = t("go");
          buzz();
        }
      }
      return;
    }
    clear();
    preview();
    view = next;
    modal.innerHTML = "";
    if (["lobby", "play", "ghost"].includes(page)) pad(page);
    else if (page === "vote") {
      let chosen = state.votes[link.id];
      app.innerHTML = `<div class="center votes phone"><h2>${t(chosen ? "voted" : "vote")}</h2>${cards(state.opts, chosen, !chosen)}</div>`;
      for (let id of state.opts)
        click("vote" + id, () => {
          buzz();
          link.send({ t: "vote", game: id });
        });
    } else if (page === "result" || page === "podium") {
      let asked = state.rematch.includes(link.id);
      app.innerHTML = `<section class="center panel results"><h2>${t(page === "result" ? "result" : "final")}</h2>${board(state, link.id)}${page === "podium" ? btn("again", asked ? "requested" : "request", "yellow") : ""}</section>`;
      click("again", () => link.send({ t: "again" }));
    } else
      app.innerHTML = `<div class="center panel"><h2>${t(page === "pause" ? "pause" : state.game)}</h2>${t(page === "pause" ? "wait" : "ready")}</div>`;
  }
  function pad(page: string) {
    let ghost = page === "ghost",
      lobby = page === "lobby";
    document.documentElement.style.setProperty(
      "--stick",
      pref.stick / 100 + "",
    );
    document.documentElement.style.setProperty(
      "--button",
      pref.size / 100 + "",
    );
    const header = lobby
      ? btn("look", "look", "small") + btn("controls", "controls", "small")
      : ghost
        ? `<b>${t("ghost")}</b>`
        : `<div class="pad-game">${t(state.game)}${state.phase === "play" ? "" : `<b role="status" id="cue" data-phase="${state.phase}">${t("ready")}</b>`}</div>`;
    app.innerHTML = `<div id="pad" class="${pref.left ? "left" : ""}"><div class="padtop"><span class="pill"><span class="pad-avatar"></span><span class="pad-name">${profile.name}</span><small id="lat" class="${rtt > 160 ? "slow" : ""}">${rtt ? rtt + " ms" : code}</small></span>${header}<button id="wide" aria-label="${t("fullscreen")}" class="square">⛶</button></div><div class="grip"><div id="stick"><i></i></div></div>
${ghost ? "" : `<div class="grip buttons">${state.action ? `<button id="b">B<small>${t(state.action)}</small></button>` : ""}<button id="a">A<small>${t("jump")}</small></button></div>`}
</div>`;
    const avatar = $(".pad-avatar");
    avatar.style.backgroundColor = skin[profile.look.skin];
    const portrait = face(profile.look.face);
    const icon = document.createElement("canvas");
    icon.width = 72;
    icon.height = 48;
    icon.getContext("2d")?.drawImage(portrait, 0, 0, 72, 48);
    avatar.append(icon);
    $("#pad").oncontextmenu = (e) => e.preventDefault();
    if (!document.fullscreenEnabled) $("#wide").remove();
    click("wide", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {}
    });
    click("look", () => edit(true));
    click("controls", () => edit(false));
    let x = 0,
      z = 0,
      stick = $("#stick"),
      knob = $("#stick i"),
      active = -1,
      last = 0,
      changed = false;
    function send(b = 0) {
      let m = { t: "i" as const, v: [x, z, b, ++seq] };
      if (!direct.send(link.id, m)) link.send(m);
      last = performance.now();
      changed = false;
    }
    let interval: number | undefined, bounds: DOMRect;
    function stopStick() {
      clearInterval(interval);
      active = -1;
      x = z = 0;
      knob.style.transform = "";
      send();
    }
    function stop() {
      stopStick();
      document
        .querySelectorAll(".held")
        .forEach((el) => el.classList.remove("held"));
    }
    function move(e: PointerEvent) {
      if (active !== e.pointerId) return;
      let r = bounds,
        dx = e.clientX - r.left - r.width / 2,
        dz = e.clientY - r.top - r.height / 2,
        scale = Math.max(
          Math.hypot(dx, dz),
          (r.width * 0.36 * 100) / pref.sens,
        );
      let nx = Math.round((100 * dx) / scale),
        nz = Math.round((100 * dz) / scale);
      if (nx === x && nz === z) return;
      x = nx;
      z = nz;
      changed = true;
      knob.style.transform = `translate(${x * 0.58}%,${z * 0.58}%)`;
      if (performance.now() - last >= 40) send();
    }
    stick.onpointerdown = (e) => {
      if (active >= 0) return;
      active = e.pointerId;
      bounds = stick.getBoundingClientRect();
      stick.setPointerCapture(active);
      move(e);
      interval = window.setInterval(() => {
        if (changed || ((x || z) && performance.now() - last > 150)) send();
      }, 40);
    };
    stick.onpointermove = move;
    stick.onpointerup =
      stick.onpointercancel =
      stick.onlostpointercapture =
        (e) => {
          if (active === e.pointerId) stopStick();
        };
    for (let id of ["a", "b"]) {
      let el = $("#" + id);
      if (!el) continue;
      el.onpointerdown = (e) => {
        el.setPointerCapture(e.pointerId);
        el.classList.add("held");
        buzz();
        if (lobby || state.phase === "play") send(id === "a" ? 1 : 2);
      };
      el.onpointerup =
        el.onpointercancel =
        el.onlostpointercapture =
          () => el.classList.remove("held");
    }
    const probe = () => {
      if (!checking) {
        checking = true;
        let m = { t: "echo" as const, at: Math.round(performance.now()) };
        if (!direct.send(link.id, m)) link.send(m);
      }
    };
    probe();
    const resize = () => {
      if (active >= 0) bounds = stick.getBoundingClientRect();
    };
    window.addEventListener("resize", resize);
    let ping = setInterval(() => {
      checking = false;
      probe();
    }, 2000);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    clear = () => {
      stop();
      window.removeEventListener("resize", resize);
      clearInterval(ping);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      clear = () => {};
    };
  }
  function edit(looks: boolean) {
    clear();
    let keys = Object.keys(sizes) as (keyof Look)[];
    modal.innerHTML = `<div class="panel editor"><div class="flex"><h2>${t(looks ? "look" : "controls")}</h2>${looks ? btn("random", "random", "small") : language()}${btn("done", "done", "yellow small")}</div>${looks ? `<div class="wardrobe"><div id="preview"></div><div class="pieces">${keys.map((k) => `<div class="piece"><span>${t(k)}</span>${btn(k + "prev", "‹", "tiny")}<b id="v${k}"></b>${btn(k + "next", "›", "tiny")}</div>`).join("")}</div></div>` : `<div class="settings">${["stick", "size", "sens", "vib", "left"].map((k) => `<label>${t(k)} <input id="${k}" type="${typeof pref[k] === "boolean" ? "checkbox" : "range"}" min="70" max="115" value="${pref[k]}" ${pref[k] === true ? "checked" : ""}></label>`).join("")}</div>`}</div>`;
    click("done", () => {
      save();
      view = "";
      display();
    });
    bindLang(() => edit(false));
    if (!looks) {
      modal.querySelectorAll("input").forEach((el) => {
        const output = document.createElement("output");
        if (el.type === "range") {
          output.textContent = el.value + "%";
          el.before(output);
        }
        el.oninput = () => {
          pref[el.id] = el.type === "checkbox" ? el.checked : +el.value;
          output.textContent = el.value + "%";
        };
        el.onchange = () => localStorage.setItem("pad", JSON.stringify(pref));
      });
      return;
    }
    function update() {
      for (let k of keys) {
        let el = $("#v" + k),
          v = profile.look[k];
        el.textContent = String(v + 1);
        if (["hair", "extra", "hat"].includes(k))
          el.textContent = v ? String(v) : "—";
        if (["skin", "cloth", "tint", "legs", "dye"].includes(k)) {
          el.style.background = (k === "skin" ? skin : dyes)[v];
          el.textContent = "";
        }
      }
      refresh();
      save();
    }
    for (const k of keys)
      for (const way of ["prev", "next"])
        click(k + way, () => {
          profile.look[k] =
            (profile.look[k] + (way === "prev" ? -1 : 1) + sizes[k]) % sizes[k];
          update();
        });
    click("random", () => {
      profile.look = randomLook();
      update();
    });
    let el = $("#preview");
    refresh = () => {
      el.replaceChildren(face(profile.look.face));
      el.style.background = skin[profile.look.skin];
    };
    update();
    import("./preview")
      .then(({ show }) => {
        if (el.isConnected) {
          const ui = show(el, () => profile.look);
          refresh = ui.refresh;
          preview = ui.stop;
        }
      })
      .catch(() => {});
  }
  auth();
  if (
    codePattern.test(code) &&
    localStorage.getItem("ticket" + code) &&
    clean(profile)
  )
    join();
}
