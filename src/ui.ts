import { tr as t, lang, setLang } from "./i18n";
import { ids } from "./shared";
export const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
export const app = $("#app"),
  modal = $("#modal"),
  status = $("#status");
export const btn = (id: string, key: string, style = "", icon = "") =>
  `<button id="${id}" class="${style}">${icon}${t(key)}</button>`;
export const language = () =>
  `<button id="language" aria-label="${t("language")}" class="small">◎ &nbsp; ${lang.toUpperCase()}</button>`;
export function click(id: string, f: () => void) {
  let el = document.getElementById(id);
  if (el) el.onclick = f;
}
export function bindLang(fn: () => void) {
  click("language", () => {
    setLang(lang === "pt" ? "en" : "pt");
    fn();
  });
}
export function cards(opts: string[], chosen?: string, enabled = true) {
  return `<div class="cards">${opts.map((id, i) => `<button class="card ${id === chosen ? "picked" : ""}" id="vote${id}" ${enabled ? "" : "disabled"}><img src="/${id}.svg"><span>${chosen === id ? "✓ " : ""}${i + 1} · ${t(id)}</span></button>`).join("")}</div>`;
}
export type State = {
  phase: string;
  game: string;
  opts: string[];
  votes: Record<string, string>;
  round: number;
  rounds: number;
  paused: boolean;
  dead: string[];
  board: {
    id: string;
    name: string;
    total: number;
    place: number;
    gain: number;
    slot: number;
    score: number;
    overall: number;
  }[];
  action?: string;
  rematch: string[];
};
export function board(s: State, me = "") {
  return `<div class="board">${s.board.map((p) => `<div class="row ${me === p.id ? "self" : ""}"><strong>${p.place}º</strong><span>${p.name}${s.phase === "result" && s.game === "gold" ? ` <small>◉ ${p.score}</small>` : ""}</span>${s.phase === "result" ? `<em>+${p.gain}</em>` : ""}<b>${p.total} pts</b>${s.phase === "result" ? `<small>${t("total")} ${p.overall}º</small>` : ""}</div>`).join("")}</div>`;
}
export function sendStatus(key = "") {
  status.textContent = key ? t(key) : "";
}
export class Link {
  socket?: WebSocket;
  id = "";
  key = "";
  code = "";
  stopped = false;
  last = 0;
  ping: number;
  failures = 0;
  constructor(
    public message: (m: any) => void,
    public end: (why: string) => void,
    public auth: () => any,
    public lost: () => void,
  ) {
    this.ping = window.setInterval(() => {
      if (this.socket?.readyState === 1) {
        if (Date.now() - this.last > 32000) this.socket.close(4010);
        else this.send({ t: "ping" });
      }
    }, 12000);
  }
  send(m: any) {
    if (
      this.socket?.readyState === 1 &&
      (m.t !== "i" || this.socket.bufferedAmount < 12000)
    )
      this.socket.send(JSON.stringify(m));
  }
  open(code: string, key = "") {
    this.code = code;
    this.key = key;
    this.last = Date.now();
    let ws = (this.socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/ws/" +
        code,
    ));
    ws.onmessage = (e) => {
      this.last = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === "auth") {
        this.send({ t: "auth", key: this.key, p: this.auth() });
        return;
      }
      if (m.t === "hello") {
        this.id = m.id;
        this.key = m.key;
        this.code = m.code || this.code;
        this.failures = 0;
        sendStatus();
      }
      this.message(m);
    };
    ws.onclose = (e) => {
      if (this.stopped || ws !== this.socket) return;
      if (e.code === 4000 || ++this.failures >= 12) {
        this.stop();
        this.end(e.reason || "missing");
        return;
      }
      this.lost();
      sendStatus("reconnect");
      setTimeout(
        () => {
          if (!this.stopped) this.open(this.code, this.key);
        },
        Math.min(6000, 400 * this.failures),
      );
    };
  }
  stop() {
    this.stopped = true;
    clearInterval(this.ping);
    this.socket?.close();
  }
}
