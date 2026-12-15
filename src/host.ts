import "./polish.css";
import "./extras.css";
import { Direct } from "./direct";
import { Stage } from "./stage";
import { Sound } from "./audio";
import {
  World,
  Player,
  rules,
  rank,
  award,
  ballot,
  winner,
  clamp,
  pick,
  ground,
  bodyRadius,
} from "./core";
import { blank, ids, randomLook, zero, colors, type User } from "./shared";
import { games, lobby } from "./games";
import { paints, symbols } from "./games/color";
import { tr as t, lang, setLang } from "./i18n";
import {
  $,
  app,
  modal,
  click,
  btn,
  bindLang,
  language,
  cards,
  Link,
  board,
  sendStatus,
  type State,
} from "./ui";
export function host(dev: boolean) {
  let stage: Stage;
  try {
    stage = new Stage();
  } catch {
    app.innerHTML = `<div class="center panel">${t("unsupported")}<br>${btn("join", "join")}</div>`;
    click("join", () => (location.search = "?join"));
    return;
  }
  const sound = new Sound();
  let opts = {
    rounds: 5,
    level: 1,
    voteTime: 15,
    enabled: ids.slice(),
    music: 27,
    sfx: 46,
    quality: 3,
    muted: false,
    ...JSON.parse(localStorage.getItem("options") || "{}"),
  };
  function prefs() {
    localStorage.setItem("options", JSON.stringify(opts));
    sound.music = opts.muted ? 0 : opts.music / 100;
    sound.fx = opts.muted ? 0 : opts.sfx / 100;
    if (stage.level !== +opts.quality) {
      stage.level = +opts.quality;
      stage.resize();
    }
  }
  prefs();
  let ps: Player[] = [],
    w: World,
    link: Link,
    invite = "",
    qr = "",
    phase = "menu",
    age = 0,
    round = 0,
    history: string[] = [],
    options: string[] = [],
    votes: Record<string, string> = {},
    rematch: string[] = [],
    paused = false,
    offline = false,
    ranked: Player[] = [],
    dirty = true,
    frame = 0,
    fps = 0,
    fpsTime = 0,
    debug = false,
    practice = false,
    quick = false;
  const keys = new Set<string>();
  const local = () => ps.find((p) => p.user.kind === "key");
  const state = (): State => ({
    phase,
    game: w.game.id,
    round,
    rounds: opts.rounds,
    opts: options,
    votes,
    paused: paused || offline,
    dead: ps.filter((p) => p.dead).map((p) => p.id),
    action: w.game.action,
    rematch,
    board: ranked.map((p) => ({
      id: p.id,
      name: p.user.name,
      slot: p.slot,
      place: p.place,
      total: p.total,
      gain: p.gain,
      score: p.score,
      overall: 1 + ps.filter((o) => o.total > p.total).length,
    })),
  });
  function sync() {
    if (link?.id && !offline) link.send({ t: "state", ...state() });
  }
  function reset() {
    for (let p of ps) p.input = zero();
    keys.clear();
  }
  function change(next: string, track?: number) {
    phase = next;
    age = 0;
    if (next !== "count" && next !== "play") reset();
    if (phase === "play")
      for (const p of ps) lastSignal.set(p.id, performance.now());
    if (track !== undefined) sound.play(track);
    renderUI();
    sync();
  }
  function scene(id: string, mode: string) {
    w?.dispose();
    w = new World(id === "lobby" ? lobby : games[id], ps, opts.level);
    w.event = (key, p, value) => {
      if (p && key === "coin" && value) stage.gain(p, value);
      sound.effect(key);
      if (p && ["coin", "out", "hit", "dash", "land"].includes(key))
        stage.burst(p, key === "land" ? 3 : 10);
      if (key === "out") dirty = true;
    };
    stage.mount(w, mode);
  }
  function menu() {
    practice = quick = false;
    lastInput.clear();
    lastSignal.clear();
    sequences.clear();
    ps = Array.from(
      { length: 4 },
      (_, i) =>
        new Player(
          {
            name: "",
            id: String(i),
            kind: "bot",
            online: true,
            look: {
              ...blank(),
              skin: [4, 1, 3, 7][i],
              hair: [4, 3, 1, 9][i],
              dye: [9, 10, 9, 9][i],
              hat: [1, 10, 4, 0][i],
              face: [1, 0, 4, 14][i],
              shirt: [1, 4, 8, 5][i],
              tint: [0, 5, 1, 2][i],
              cloth: [0, 1, 4, 2][i],
              legs: [9, 4, 9, 10][i],
              win: [1, 2, 0, 4][i],
            },
          },
          i,
        ),
    );
    scene("lobby", "menu");
    change("menu", 0);
  }
  const sequences = new Map<string, number>();
  const direct = new Direct(
    true,
    (s) => link.send(s),
    (id, packet) => {
      if (offline) return;
      if (packet.t === "echo") {
        lastSignal.set(id, performance.now());
        direct.send(id, packet);
      } else receive(id, packet.v);
    },
  );
  function receive(id: string, v: number[]) {
    let p = ps.find((o) => o.id === id);
    if (
      !p ||
      p.user.kind !== "phone" ||
      !p.user.online ||
      paused ||
      !["lobby", "intro", "count", "play"].includes(phase)
    )
      return;
    const [x, z, buttons, q] = v;
    const b = phase === "lobby" || phase === "play" ? buttons : 0;
    if (q <= (sequences.get(id) ?? -1)) return;
    sequences.set(id, q);
    p.input = {
      x: x / 100,
      z: z / 100,
      a: p.input.a || !!(b & 1),
      b: p.input.b || !!(b & 2),
    };
    p.silent = false;
    p.away = 0;
    lastInput.set(id, performance.now());
    lastSignal.set(id, performance.now());
  }
  function connect() {
    sendStatus("connecting");
    $("#solo")?.setAttribute("disabled", "");
    $("#create")?.setAttribute("disabled", "");
    link = new Link(
      async (m) => {
        if (m.t === "hello") {
          offline = false;
          invite = (m.lan || location.origin) + "/?join=" + link.code;
          if (phase === "menu") {
            qr = "";
            ps = [];
            scene("lobby", "lobby");
            change("lobby", 1);
          } else {
            link.send({ t: "lock", value: phase !== "lobby" });
            sync();
          }
          // Local training never needs the QR encoder. A room can still use its code if it fails.
          const requested = invite;
          const image = await import("qrcode")
            .then(({ default: QR }) =>
              QR.toDataURL(requested, {
                width: 260,
                margin: 2,
                color: { dark: "#291e50" },
              }),
            )
            .catch(() => "");
          if (requested !== invite) return;
          qr = image;
          if (phase === "lobby") renderUI();
        }
        if (m.t === "rtc") void direct.accept(m);
        if (m.t === "users") {
          const users = m.users as User[];
          for (let id of direct.peers.keys())
            if (!users.some((u) => u.id === id && u.online)) direct.drop(id);
          for (let u of users)
            if (u.kind === "phone" && u.online && u.nonce) {
              if (ps.find((p) => p.id === u.id)?.user.nonce !== u.nonce)
                sequences.delete(u.id);
              direct.offer(u.id, u.nonce);
            }
          if (
            phase === "lobby" &&
            ps.length === users.length &&
            ps.every((p, i) => p.id === users[i].id)
          ) {
            for (let [i, p] of ps.entries()) {
              if (p.user.online !== users[i].online) {
                p.away = 0;
                p.input = zero();
              }
              if (
                JSON.stringify(p.user.look) !== JSON.stringify(users[i].look) ||
                p.user.name !== users[i].name
              ) {
                p.user = users[i];
                stage.redress(p);
              } else p.user = users[i];
            }
          } else if (phase === "lobby") {
            const prev = ps;
            ps = users.map((u, i) => {
              let p = new Player(u, i),
                old = prev.find((o) => o.id === u.id);
              if (old)
                Object.assign(p, {
                  x: old.x,
                  y: old.y,
                  z: old.z,
                  angle: old.angle,
                  spawn: 0,
                });
              return p;
            });
            let positions = ps.map((p) => ({ ...p }));
            scene("lobby", "lobby");
            ps.forEach((p, i) => {
              let o = positions[i];
              if (prev.some((a) => a.id === p.id))
                Object.assign(p, {
                  x: o.x,
                  y: o.y,
                  z: o.z,
                  angle: o.angle,
                  spawn: 0,
                });
              else {
                p.x = [-1.4, 1.4, -2.7, 2.7][i];
                p.y = ground(p, bodyRadius);
                sound.effect("go");
              }
            });
          } else {
            for (let p of ps) {
              let u = users.find((x) => x.id === p.id);
              if (!u) {
                p.user.kind = "bot";
                p.user.online = true;
                p.input = zero();
              } else {
                if (p.user.online !== u.online) {
                  p.input = zero();
                  p.away = p.decision = 0;
                }
                p.user = u;
              }
            }
          }
          if (!paused) renderUI();
          sync();
        }
        let p = ps.find((x) => x.id === m.id);
        if (!p) return;
        if (m.t === "echo") {
          link.send(m);
          lastSignal.set(p.id, performance.now());
        }
        if (
          m.t === "i" &&
          ["lobby", "intro", "count", "play"].includes(phase) &&
          !paused &&
          p.user.online &&
          p.user.kind === "phone"
        ) {
          receive(p.id, m.v);
        }
        if (m.t === "vote") vote(p, m.game);
        if (m.t === "again" && phase === "podium" && !rematch.includes(p.id)) {
          rematch.push(p.id);
          renderUI();
          sync();
        }
      },
      (why) => {
        direct.clear();
        modal.innerHTML = "";
        offline = paused = sound.paused = false;
        menu();
        sendStatus(why);
        setTimeout(() => sendStatus(), 3800);
      },
      () => null,
      () => {
        offline = true;
        direct.clear();
        reset();
      },
    );
    link.open("new");
  }
  const lastInput = new Map<string, number>(),
    lastSignal = new Map<string, number>();
  function add(kind: string) {
    const names = [
      "Pip",
      "Mochi",
      "Bento",
      "Kiwi",
      "Zuzu",
      "Luna",
      "Nico",
      "Lola",
    ];
    let name =
      kind === "key"
        ? t("player")
        : pick(names.filter((n) => !ps.some((p) => p.user.name === n)));
    link.send({ t: "add", kind, p: { name, look: randomLook() } });
  }
  function leave() {
    direct.clear();
    sendStatus();
    link.send({ t: "end" });
    link.stop();
    link.id = "";
    paused = offline = false;
    menu();
  }
  function toLobby() {
    paused = quick = sound.paused = false;
    modal.innerHTML = "";
    ranked = [];
    history = [];
    rematch = [];
    round = 0;
    ps.forEach((p) => (p.total = 0));
    if (link?.id) link.send({ t: "lock", value: false });
    else return menu();
    scene("lobby", "lobby");
    change("lobby", 1);
  }
  function start() {
    if (ps.length < 2) return;
    ps.forEach((p) => (p.total = 0));
    rematch = [];
    history = [];
    round = 0;
    if (link?.id) link.send({ t: "lock", value: true });
    next();
  }
  function next() {
    round++;
    ranked = [];
    options = ballot(opts.enabled, history);
    votes = {};
    if (options.length === 1) return begin(options[0]);
    change("vote", 2);
  }
  function vote(p: Player, id: string) {
    if (phase !== "vote" || paused || votes[p.id] || !options.includes(id))
      return;
    votes[p.id] = id;
    sound.effect("click");
    renderUI();
    sync();
  }
  function begin(id: string) {
    history.push(id);
    scene(id, "arena");
    change(quick ? "play" : "intro", games[id].track);
  }
  function finish() {
    ranked = award(w);
    change("result", 8);
    sound.effect("win");
  }
  function podium() {
    ranked = rank(ps, (p) => p.total);
    w.players = ranked;
    stage.mount(w, "podium");
    change("podium", 9);
    sound.effect("win");
  }
  function pause() {
    if (
      ["menu", "lobby", "podium"].includes(phase) ||
      (modal.innerHTML && !paused)
    )
      return;
    paused = !paused;
    sound.paused = paused;
    reset();
    sync();
    modal.innerHTML = paused
      ? `<div class="panel stack"><h2>${t("pause")}</h2>${
          practice
            ? ""
            : `<section class="ranking"><h3>${t("standings")}</h3>${[...ps]
                .sort((a, b) => b.total - a.total)
                .map(
                  (p) =>
                    `<div style="--slot:${colors[p.slot]}"><span>${p.user.name}</span><b>${p.total} pts</b></div>`,
                )
                .join("")}</section>`
        }${btn("resume", "resume", "yellow")}${btn("settings", "settings")}${practice ? btn("retry", "retry") : ""}${btn("end", practice ? "returnMenu" : "end")}<small class="keys">${t("hotkeys")}</small>${ps
          .filter((p) => p.user.kind === "phone")
          .map((p) =>
            btn("kick" + p.id, t("remove") + " · " + p.user.name, "small"),
          )
          .join("")}</div>`
      : "";
    click("retry", () => {
      paused = sound.paused = false;
      modal.innerHTML = "";
      train(w.game.id);
    });
    click("resume", pause);
    click("end", toLobby);
    click("settings", settings);
    ps.forEach((p) =>
      click("kick" + p.id, () => {
        link.send({ t: "remove", id: p.id });
        $("#kick" + p.id).remove();
      }),
    );
  }
  function settings() {
    let sel = (key: string, values: (number | string)[], labels?: string[]) =>
      `<label>${t(key)}<select id="${key}">${values.map((v, i) => `<option value="${v}" ${(key === "language" ? lang : opts[key]) == v ? "selected" : ""}>${labels ? t(labels[i]) : v}</option>`).join("")}</select></label>`;
    modal.innerHTML = `<div class="panel settings"><h2>${t("settings")}</h2>${paused ? "" : sel("rounds", [3, 5, 10, 15]) + sel("voteTime", [10, 15, 30]) + sel("level", [0, 1, 2], ["easy", "normal", "hard"])}${sel("quality", [3, 0, 1, 2], ["auto", "low", "mid", "high"])}${sel("language", ["pt", "en"], ["Português", "English"])}${["music", "sfx"].map((k) => `<label>${t(k)}<input id="${k}" type="range" value="${opts[k]}"></label>`).join("")}
${paused ? "" : `<h3>${t("games")}</h3><div class="checklist">${ids.map((id) => `<label><input type="checkbox" value="${id}" ${opts.enabled.includes(id) ? "checked" : ""}> ${t(id)}</label>`).join("")}</div>`}
<div class="flex">${btn("audioToggle", opts.muted ? "unmute" : "mute", "small")}${btn("settingsFull", "fullscreen", "small")}${btn("done", "done", "yellow")}</div></div>`;
    modal.querySelectorAll<HTMLInputElement>("input,select").forEach(
      (el) =>
        (el.oninput = () => {
          if (el.id === "language") {
            setLang(el.value);
            settings();
            renderUI();
            return;
          }
          if (el.type === "checkbox") {
            let ar = Array.from(
              modal.querySelectorAll<HTMLInputElement>("input:checked"),
            ).map((x) => x.value);
            if (!ar.length) el.checked = true;
            else opts.enabled = ar;
          } else opts[el.id] = +el.value;
          prefs();
          if (el.id === "sfx") sound.effect("click");
        }),
    );
    click("audioToggle", toggleSound);
    click("done", () => {
      modal.innerHTML = "";
      if (paused) {
        paused = false;
        pause();
      } else renderUI();
    });
    click("settingsFull", full);
  }
  function toggleSound() {
    opts.muted = !opts.muted;
    prefs();
    const btn = document.getElementById("audioToggle");
    if (btn) btn.textContent = t(opts.muted ? "unmute" : "mute");
    const note = document.createElement("div");
    note.className = "pill toast";
    note.textContent = opts.muted ? "♫ ×" : "♫ ✓";
    document.querySelector(".toast")?.remove();
    document.body.append(note);
    setTimeout(() => note.remove(), 1050);
  }
  function practiceMenu() {
    modal.innerHTML = `<section class="panel training"><h2>${t("solo")}</h2><p>${t("soloHint")}</p>${cards(ids)}<div class="flex"><label>${t("bots")} <select id="opponents"><option>1</option><option>2</option><option selected>3</option></select></label>${btn("done", "back", "small")}</div></section>`;
    click("done", () => (modal.innerHTML = ""));
    for (const id of ids)
      click("vote" + id, () =>
        train(id, +$<HTMLSelectElement>("#opponents").value),
      );
  }
  function train(id: string, count = ps.length - 1) {
    modal.innerHTML = "";
    practice = true;
    ranked = [];
    history = [];
    round = 1;
    ps = Array.from(
      { length: count + 1 },
      (_, i) =>
        new Player(
          {
            name: i ? "Bot " + i : t("player"),
            id: String(i),
            online: true,
            kind: i ? "bot" : "key",
            look: randomLook(),
          },
          i,
        ),
    );
    begin(id);
  }
  function full() {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function renderUI() {
    app.dataset.phase = phase;
    const tools = `<div class="tools">${language()}${btn("settings", "⚙", "square")}${btn("full", "⛶", "square")}</div>`;
    if (phase === "menu") {
      app.innerHTML = `${tools}<div class="hero"><div class="logo" aria-label="Bloki">${[..."BLOKI"].map((l, i) => `<span style="--i:${i}">${l}</span>`).join("")}</div><p class="tagline">${t("controller")}</p><div class="actions">${btn("create", "create", "yellow big", '<i class="play"></i>')}${btn("join", "join", "big", '<i class="mobile"></i>')}</div>${btn("solo", "solo", "small", "⌨ &nbsp;")}<div class="foot">${t("party")} &nbsp; ✦ &nbsp; 5 ${t("games")}</div></div>`;
      click("create", connect);
      click("solo", practiceMenu);
      click("join", () => (location.search = "?join"));
      bindLang(renderUI);
    } else if (phase === "lobby") {
      app.innerHTML = `<div class="top"><b class="word">BLOKI</b></div><div class="tools">${btn("settings", "⚙", "square")}${btn("full", "⛶", "square")}${btn("exit", "×", "square")}</div>
<div class="invite panel"><h3>${t("code")}</h3><h1>${link.code}</h1>${qr ? `<img id="qr" src="${qr}">` : ""}<div>${qr ? t("scan") : t("join")}</div>${btn("copy", "copy", "small blue")}<small>${invite.split("/?")[0].replace(/^https?:\/\//, "")}</small></div>
<div class="panel roster"><h3>${t("players")} · ${ps.length}/4</h3>${ps.map((p) => `<div class="member"><i style="background:${colors[p.slot]}"></i>${p.user.name}<small>${p.user.kind === "phone" ? (p.user.online ? "●" : "…") : p.user.kind === "bot" ? "BOT" : "WASD"}</small>${btn("remove" + p.id, "×", "tiny")}</div>`).join("") || t("empty")}
${ps.length < 4 ? `<div class="stack">${local() ? "" : btn("key", "key", "small blue", "⌨ &nbsp;")}${btn("bot", "bot", "small", "＋ ")}</div>` : ""}</div>
<div class="launch">${local() ? `<div class="pill">WASD · ${t("move")} &nbsp; ${t("space")} · ${t("jump")}</div>` : ""}${btn("start", ps.length >= 2 ? "start" : "need", "yellow big")}<div class="pill">${opts.rounds} ${t("rounds")} · ${opts.enabled.length} ${t("games")}</div></div>`;
      $("#start").toggleAttribute("disabled", ps.length < 2);
      click("key", () => add("key"));
      click("bot", () => add("bot"));
      click("start", start);
      click("exit", leave);
      click("copy", async () => {
        try {
          await navigator.clipboard.writeText(invite);
          $("#copy").textContent = t("copied");
        } catch {
          prompt(t("copy"), invite);
        }
      });
      ps.forEach((p) =>
        click("remove" + p.id, () => link.send({ t: "remove", id: p.id })),
      );
    } else if (phase === "vote") {
      app.innerHTML = `<div class="veil"><div class="center votes"><div class="pill">${t("round")} ${round} / ${opts.rounds} &nbsp; <b id="clock"></b></div><h1>${t("vote")}</h1>${cards(options, local() ? votes[local()!.id] : undefined, !!local())}<div class="flex">${ps.map((p) => `<span class="pill">${p.user.name} ${votes[p.id] ? "✓" : "…"}</span>`).join("")}</div></div></div>`;
      for (let id of options)
        click("vote" + id, () => {
          if (local()) vote(local()!, id);
        });
    } else if (phase === "intro") {
      app.innerHTML = `<div class="intro panel"><h2>${t(w.game.id)}</h2>${t(w.game.id + "Rule")}<div class="pill">WASD · ${t("move")} &nbsp; A / ${t("space")} · ${t("jump")} ${w.game.action ? " &nbsp; B / Shift · " + t(w.game.action) : ""}</div></div>`;
    } else if (phase === "count")
      app.innerHTML = '<h1 class="center count" id="clock"></h1>';
    else if (phase === "play") {
      app.innerHTML = `<div class="top"><div class="pill">${practice ? t("solo") : round + "/" + opts.rounds} · ${t(w.game.id)}</div></div><div class="clock" id="clock"></div><div id="hint"></div><div class="scores">${ps.map((p) => `<div class="pill" style="border-bottom:5px solid ${colors[p.slot]}">${p.user.name} <b id="stat${p.slot}"></b></div>`).join("")}</div>`;
    } else if (phase === "result")
      app.innerHTML = `<div class="veil"><section class="center panel results"><h2>${t("result")}</h2>${board(state())}${practice ? `<div class="flex">${btn("playAgain", "retry", "yellow")}${btn("choose", "back")}</div>` : `<div class="pill">${t(round === opts.rounds ? "final" : "next")} · <b id="clock"></b></div>`}</section></div>`;
    else if (phase === "podium")
      app.innerHTML = `<h1 class="final">${t("final")}</h1><div class="bottom">${ranked.map((p, i) => `<span class="pill reveal" style="animation-delay:${(ps.length - i) * 0.27}s">${p.place}º ${p.user.name} · ${p.total} pts</span>`).join("")}<div class="flex">${btn("again", t("again") + (rematch.length ? " · " + rematch.length : ""), "yellow")}${btn("end", "end")}</div></div>`;
    if (!["menu", "lobby", "podium"].includes(phase))
      app.insertAdjacentHTML(
        "beforeend",
        `<div class="tools">${btn("pause", "Ⅱ", "square")}</div>`,
      );
    if (practice && phase === "result") {
      click("playAgain", () => train(w.game.id));
      click("choose", () => {
        menu();
        practiceMenu();
      });
    }
    for (const [id, key] of Object.entries({
      pause: "pause",
      settings: "settings",
      full: "fullscreen",
      exit: "close",
    })) {
      const button = document.getElementById(id);
      if (button) {
        button.title = t(key);
        button.setAttribute("aria-label", t(key));
      }
    }
    click("pause", pause);
    click("settings", settings);
    click("full", full);
    click("again", start);
    click("end", toLobby);
    if (dev) {
      lab();
      Object.assign(window, {
        inspectBloki: () => ({
          phase,
          age,
          round,
          fps,
          direct: Array.from(direct.peers.values()).filter(
            (p) => p.channel.readyState === "open",
          ).length,
          audio: sound.ctx?.state,
          track: sound.track,
          objects: stage.renderer.info.memory,
          users: ps.map((p) => ({
            x: p.x,
            y: p.y,
            z: p.z,
            dead: p.dead,
            score: p.total,
            bot: p.away >= rules.grace,
            look: p.user.look,
            online: p.user.online,
            kind: p.user.kind,
          })),
        }),
      });
    }
  }
  function lab() {
    app.insertAdjacentHTML(
      "beforeend",
      `<details class="lab"><summary>${t("dev")} <span id="fps"></span></summary><select id="pick">${ids.map((id) => `<option ${w.game.id === id ? "selected" : ""} value="${id}">${t(id)}</option>`).join("")}</select><label>${t("bots")} <input id="bots" type="number" min="1" max="3" value="${phase === "menu" ? 3 : ps.length - 1}"></label><label>${t("speed")} <input type="range" min="2" max="12" value="${rules.speed}" id="speed"></label>${["restart", "out", "points", "skip", "debug"].map((n) => btn(n, n, "tiny")).join("")}<pre id="details"></pre></details>`,
    );
    click("restart", () => {
      let id = $<HTMLSelectElement>("#pick").value,
        n = clamp(+$<HTMLInputElement>("#bots").value, 1, 3);
      if (link?.id && !link.stopped) {
        direct.clear();
        link.send({ t: "end" });
        link.stop();
        link.id = "";
      }
      ps = Array.from(
        { length: n + 1 },
        (_, i) =>
          new Player(
            {
              name: i ? "Bot " + i : t("player"),
              id: String(i),
              online: true,
              kind: i ? "bot" : "key",
              look: randomLook(),
            },
            i,
          ),
      );
      ranked = [];
      practice = false;
      quick = true;
      round = 1;
      begin(id);
    });
    click("out", () => w.kill(ps[0]));
    click("points", () => {
      ps[0].total += 10;
      ps[0].score += 10;
    });
    click("debug", () => (debug = !debug));
    click("skip", () => {
      if (phase === "play") finish();
      else if (phase === "result") podium();
      else if (phase === "intro") change("count");
      else if (phase === "vote") begin(options[0]);
    });
    $<HTMLInputElement>("#speed").oninput = (e) =>
      (rules.speed = +(e.target as HTMLInputElement).value);
  }
  function step(dt: number) {
    let prev = age;
    age += dt;
    if (phase === "lobby" || phase === "play") {
      let p = local();
      if (p) {
        p.input.x =
          Number(keys.has("KeyD") || keys.has("ArrowRight")) -
          Number(keys.has("KeyA") || keys.has("ArrowLeft"));
        p.input.z =
          Number(keys.has("KeyS") || keys.has("ArrowDown")) -
          Number(keys.has("KeyW") || keys.has("ArrowUp"));
      }
      for (let o of ps)
        if (
          o.user.kind === "phone" &&
          o.user.online &&
          performance.now() - (lastInput.get(o.id) || 0) > 460
        )
          o.input = zero();
      for (let o of ps)
        if (o.user.kind === "phone" && o.user.online) {
          let stamp = lastSignal.get(o.id);
          if (stamp && performance.now() - stamp > 5400 && phase === "play") {
            o.away = rules.grace;
            o.silent = true;
          } else if (o.silent) {
            o.silent = false;
            o.away = 0;
            o.input = zero();
          }
        }
      if (w.tick(dt) && phase === "play") finish();
      if (dirty) {
        sync();
        dirty = false;
      }
    } else if (phase === "vote") {
      for (let p of ps)
        if (
          (p.user.kind === "bot" || (!p.user.online && age > 5)) &&
          age > 1.2 + p.slot * 0.64 &&
          !votes[p.id]
        )
          vote(p, pick(options));
      if (
        age >= opts.voteTime ||
        (Object.keys(votes).length === ps.length && age > 2.6)
      )
        begin(winner(options, Object.values(votes)));
    } else if (phase === "intro" && age >= 5) {
      change("count");
      sound.effect("count");
    } else if (phase === "count") {
      if (age >= 3) {
        change("play");
        sound.effect("go");
      } else if (Math.floor(age) !== Math.floor(prev)) sound.effect("count");
    } else if (phase === "result" && !practice && age >= 6) {
      if (round >= opts.rounds) podium();
      else next();
    }
  }
  function label(el: HTMLElement, value: string) {
    if (el.textContent === value) return;
    el.textContent = value;
    if (el.id === "clock") {
      if (
        phase === "count" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        el.animate(
          [
            { scale: "1.55", opacity: 0.1 },
            { scale: ".92", opacity: 1, offset: 0.45 },
            { scale: "1", opacity: 1 },
          ],
          { duration: 330, easing: "ease-out" },
        );
      el.classList.toggle(
        "lastSeconds",
        phase === "play" && Number(value) <= 5,
      );
    }
  }
  function hud() {
    let clock = $("#clock");
    if (clock)
      label(
        clock,
        String(
          Math.max(
            0,
            Math.ceil(
              (phase === "play"
                ? w.game.time
                : phase === "vote"
                  ? opts.voteTime
                  : phase === "result"
                    ? 6
                    : 3) - age,
            ),
          ),
        ),
      );
    if (phase === "play") {
      let hint = $("#hint"),
        txt =
          age < 0.65
            ? t("go")
            : w.warn
              ? t("danger")
              : w.rain
                ? (w.zone < 0 ? "◀ " : "") +
                  t("rain") +
                  (w.zone > 0 ? " ▶" : "")
                : w.game.id === "spin" && age > 27 && age < 31
                  ? t("upper")
                  : "";
      if (w.game.id === "color" && !w.drop) {
        if (!hint.classList.contains("target")) {
          hint.classList.add("target");
          hint.style.setProperty("--paint", paints[w.safe]);
          hint.innerHTML = "<span>" + symbols[w.safe] + "</span><b></b>";
        }
        const remaining = Math.max(0, w.next - w.time);
        label(hint.querySelector("b")!, remaining.toFixed(1));
        hint.classList.toggle("urgent", remaining <= 1);
      } else {
        hint.classList.remove("target", "urgent");
        label(hint, txt);
      }
      for (let p of ps)
        label(
          $("#stat" + p.slot),
          p.dead
            ? " ×"
            : w.game.id === "gold"
              ? " ◉ " + p.score
              : w.game.action
                ? p.cd > 0
                  ? " " + p.cd.toFixed(1) + "s"
                  : " B ✓"
                : "",
        );
    }
    if (dev) {
      label($("#fps"), fps + " FPS");
      $("#details").textContent = debug
        ? ps
            .map((p) =>
              [
                p.slot,
                p.x.toFixed(1),
                p.y.toFixed(1),
                p.z.toFixed(1),
                p.ground ? "■" : "○",
                p.total,
              ].join(" "),
            )
            .join("\n")
        : "";
    }
  }
  window.addEventListener("pointerdown", () => {
    sound.unlock();
    sound.effect("click");
  });
  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    sound.unlock();
    if (e.code === "Escape") {
      if (modal.innerHTML && $("#done")) $("#done").click();
      else pause();
      return;
    }
    if (
      phase === "menu" &&
      modal.querySelector(".training") &&
      /^[1-5]$/.test(e.key)
    ) {
      document
        .querySelectorAll<HTMLButtonElement>(".training .card")
        [+e.key - 1]?.click();
      return;
    }
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (e.code === "KeyF") return full();
    if (e.code === "KeyM") return toggleSound();
    if (modal.hasChildNodes()) return;
    if (phase === "vote" && local()) vote(local()!, options[+e.key - 1]);
    if (
      paused ||
      !local() ||
      !["play", "lobby", "intro", "count"].includes(phase)
    )
      return;
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    keys.add(e.code);
    if (phase === "intro" || phase === "count") return;
    if (e.code === "Space") {
      e.preventDefault();
      local()!.input.a = true;
    }
    if (e.key === "Shift") local()!.input.b = true;
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", reset);
  let last = performance.now(),
    acc = 0;
  let lastPhase = "",
    lastHud = 0,
    drawElapsed = 0,
    drawBudget = 0;
  function animate(now: number) {
    let dt = clamp((now - last) / 1000, 0, 0.18);
    last = now;
    fpsTime += dt;
    if (fpsTime >= 1) {
      fps = Math.round(frame / fpsTime);
      frame = fpsTime = 0;
    }
    if (!paused && !offline) {
      acc += dt;
      while (acc >= rules.step) {
        step(rules.step);
        acc -= rules.step;
      }
      if (phase === "play") stage.adapt(dt);
      if (phase !== lastPhase || age - lastHud >= 0.04 || age < lastHud) {
        hud();
        lastHud = age;
      }
      const changed = lastPhase !== phase;
      lastPhase = phase;
      drawElapsed += dt;
      drawBudget += dt;
      const interval = ["vote", "result"].includes(phase)
        ? 1 / 30
        : phase === "menu"
          ? 1 / 60
          : 0;
      if (changed || !interval || drawBudget >= interval - 0.0001) {
        frame++;
        drawBudget =
          changed || !interval
            ? 0
            : clamp(drawBudget - interval, 0, interval * 0.95);
        stage.render(drawElapsed, age, phase);
        drawElapsed = 0;
      }
    }
    sound.tick();
    requestAnimationFrame(animate);
  }
  menu();
  requestAnimationFrame(animate);
}
