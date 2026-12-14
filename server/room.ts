import { DurableObject } from "cloudflare:workers";
import { clean, ids, codePattern, type User } from "../src/shared";
interface Env {
  GATE?: RateLimit;
  ROOMS: DurableObjectNamespace<Room>;
  LAN?: string;
  ASSETS: Fetcher;
}
type Data = {
  host: string;
  users: User[];
  keys: Record<string, string>;
  locked: boolean;
  created: number;
};
type Link = {
  id: string;
  at: number;
  n: number;
  last: number;
  seq: number;
  active: number;
  profiles?: number;
};
const now = () => Date.now(),
  minute = 60000;
export default {
  async fetch(r: Request, env: Env) {
    const u = new URL(r.url);
    if (!u.pathname.startsWith("/ws/")) return env.ASSETS.fetch(r);
    if (
      r.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
      r.headers.get("Origin") !== u.origin
    )
      return new Response("Forbidden", { status: 403 });
    if (
      env.GATE &&
      !(
        await env.GATE.limit({
          key: r.headers.get("CF-Connecting-IP") || "local",
        })
      ).success
    )
      return new Response("Busy", { status: 429 });
    let code = u.pathname.slice(4);
    const create = code === "new";
    if (create)
      code = Array.from(
        crypto.getRandomValues(new Uint8Array(5)),
        (i) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[i % 32],
      ).join("");
    if (!codePattern.test(code))
      return new Response("Bad code", { status: 400 });
    return env.ROOMS.getByName(
      code,
      create && r.cf?.continent === "SA" ? { locationHint: "sam" } : undefined,
    ).fetch(new Request(u.origin + "/" + code + (create ? "?create" : ""), r));
  },
};
export class Room extends DurableObject<Env> {
  get data() {
    return this.ctx.storage.kv.get<Data>("d");
  }
  save(d: Data) {
    this.ctx.storage.kv.put("d", d);
  }
  sockets() {
    return this.ctx.getWebSockets().filter((s) => s.readyState === 1);
  }
  meta(s: WebSocket): Link {
    return s.deserializeAttachment();
  }
  send(s: WebSocket, m: unknown) {
    if (s.readyState === 1) s.send(JSON.stringify(m));
  }
  to(id: string, m: unknown) {
    for (const s of this.sockets())
      if (this.meta(s)?.id === id) this.send(s, m);
  }
  roster(d: Data) {
    this.to("host", { t: "users", users: d.users });
  }
  async fetch(req: Request) {
    let { search, pathname } = new URL(req.url),
      d = this.data;
    const pair = new WebSocketPair(),
      s = pair[1],
      res = new Response(null, { status: 101, webSocket: pair[0] });
    const create = search === "?create";
    let err =
      create && d
        ? "busy"
        : !create && !d
          ? "missing"
          : this.sockets().length >= 10
            ? "busy"
            : "";
    if (err) {
      s.accept();
      s.close(4000, err);
      return res;
    }
    this.ctx.acceptWebSocket(s);
    s.serializeAttachment({
      id: create ? "host" : "",
      at: now(),
      active: now(),
      last: now(),
      n: 0,
      seq: -1,
    });
    if (create) {
      let key = crypto.randomUUID();
      this.save({
        host: key,
        users: [],
        keys: {},
        locked: false,
        created: now(),
      });
      await this.ctx.storage.setAlarm(now() + minute);
      this.send(s, {
        t: "hello",
        id: "host",
        key,
        code: pathname.slice(1),
        lan: this.env.LAN,
      });
    } else this.send(s, { t: "auth" });
    return res;
  }
  webSocketMessage(s: WebSocket, raw: string | ArrayBuffer) {
    let a = this.meta(s);
    if (typeof raw !== "string" || raw.length > 2400 || s.readyState !== 1)
      return s.close(4000, "invalid");
    if (now() - a.at >= 1000) {
      a.n = 0;
      a.profiles = 0;
      a.at = now();
    }
    if (++a.n > 60) return s.close(4000, "limit");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return s.close(4000, "invalid");
    }
    if (!m || typeof m.t !== "string") return;
    a.last = now();
    if (m.t !== "ping" && m.t !== "echo") a.active = a.last;
    if (m.t === "profile") {
      a.profiles = (a.profiles || 0) + 1;
      if (a.profiles > 12) return;
    }
    s.serializeAttachment(a);
    if (m.t === "ping" && a.id) return this.send(s, { t: "pong" });
    if (!a.id) {
      const d = this.data;
      if (!d || m.t !== "auth") return s.close(4000, "missing");
      let id =
        m.key === d.host
          ? "host"
          : d.users.find((u) => u.kind === "phone" && d.keys[u.id] === m.key)
              ?.id;
      if (!id) {
        if (m.key) return s.close(4000, "expired");
        if (d.locked || d.users.length >= 4)
          return s.close(4000, d.locked ? "locked" : "full");
        let p = clean(m.p);
        if (!p) return s.close(4000, "invalid");
        id = crypto.randomUUID();
        d.users.push({ ...p, id, kind: "phone", online: true });
        d.keys[id] = crypto.randomUUID();
      }
      for (const old of this.sockets())
        if (this.meta(old)?.id === id) {
          old.serializeAttachment({ ...this.meta(old), id: "" });
          old.close(4000, "duplicate");
        }
      a.id = id;
      s.serializeAttachment(a);
      let u = d.users.find((u) => u.id === id);
      if (u) {
        u.online = true;
        u.nonce = crypto.randomUUID();
      }
      this.save(d);
      this.send(s, {
        t: "hello",
        id,
        key: id === "host" ? d.host : d.keys[id],
        lan: this.env.LAN,
      });
      this.roster(d);
      return;
    }
    if (m.t === "rtc") {
      if (
        typeof m.sdp !== "string" ||
        m.sdp.length > 1850 ||
        typeof m.nonce !== "string" ||
        m.nonce.length !== 36 ||
        typeof m.id !== "string" ||
        m.id.length !== 36
      )
        return;
      if (a.id === "host" && m.type === "offer")
        this.to(m.id, {
          t: "rtc",
          id: m.id,
          nonce: m.nonce,
          sdp: m.sdp,
          type: "offer",
        });
      else if (a.id !== "host" && m.type === "answer")
        this.to("host", {
          t: "rtc",
          id: a.id,
          nonce: m.nonce,
          sdp: m.sdp,
          type: "answer",
        });
      return;
    }
    if (a.id !== "host") {
      if (
        m.t === "i" &&
        Array.isArray(m.v) &&
        m.v.length === 4 &&
        m.v.every(Number.isInteger)
      ) {
        const [x, z, b, q] = m.v;
        if (
          Math.abs(x) > 100 ||
          Math.abs(z) > 100 ||
          b < 0 ||
          b > 3 ||
          q <= a.seq ||
          !Number.isSafeInteger(q)
        )
          return;
        a.seq = q;
        s.serializeAttachment(a);
        this.to("host", { t: "i", id: a.id, v: m.v });
        return;
      }
      if (m.t === "echo" && Number.isSafeInteger(m.at))
        this.to("host", { t: "echo", id: a.id, at: m.at });
      if (m.t === "vote" && ids.includes(m.game))
        this.to("host", { t: "vote", id: a.id, game: m.game });
      if (m.t === "again") this.to("host", { t: "again", id: a.id });
      if (m.t === "profile") {
        let d = this.data,
          p = clean(m.p),
          u = d?.users.find((x) => x.id === a.id);
        if (d && !d.locked && p && u) {
          Object.assign(u, p);
          this.save(d);
          this.roster(d);
        }
      }
      return;
    }
    if (m.t === "echo") {
      if (Number.isSafeInteger(m.at)) this.to(m.id, { t: "echo", at: m.at });
      return;
    }
    if (m.t === "state") {
      for (const other of this.sockets())
        if (other !== s && this.meta(other)?.id) this.send(other, m);
      return;
    }
    const d = this.data;
    if (!d) return;
    if (m.t === "lock") d.locked = !!m.value;
    else if (m.t === "add" && !d.locked && d.users.length < 4) {
      const p = clean(m.p),
        kind = m.kind === "key" ? "key" : "bot";
      if (!p || (kind === "key" && d.users.some((u) => u.kind === "key")))
        return;
      d.users.push({ ...p, id: crypto.randomUUID(), kind, online: true });
    } else if (m.t === "remove" && d.users.some((x) => x.id === m.id)) {
      d.users = d.users.filter((x) => x.id !== m.id);
      delete d.keys[m.id];
      for (const sock of this.sockets())
        if (this.meta(sock)?.id === m.id) sock.close(4000, "removed");
    } else if (m.t === "end") {
      this.finish();
      return;
    } else return;
    this.save(d);
    this.roster(d);
  }
  webSocketClose(s: WebSocket) {
    this.lost(s);
  }
  webSocketError(s: WebSocket) {
    this.lost(s);
  }
  lost(s: WebSocket) {
    const id = this.meta(s)?.id,
      d = this.data;
    if (
      !id ||
      !d ||
      this.sockets().some((o) => o !== s && this.meta(o)?.id === id)
    )
      return;
    if (id === "host") {
      this.ctx.storage.kv.put("lost", now());
      for (const o of this.sockets()) if (o !== s) this.send(o, { t: "wait" });
    } else {
      const u = d.users.find((u) => u.id === id);
      if (u) {
        u.online = false;
        this.save(d);
        this.roster(d);
      }
    }
  }
  finish() {
    for (const s of this.sockets()) s.close(4000, "ended");
    this.ctx.storage.kv.delete("d");
    this.ctx.storage.kv.delete("lost");
    void this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const d = this.data;
    if (!d) return;
    for (const s of this.sockets())
      if (now() - this.meta(s).last > minute) s.close(4010, "timeout");
    if (
      now() - d.created > 4 * 60 * minute ||
      this.sockets().some(
        (s) =>
          this.meta(s).id === "host" &&
          now() - this.meta(s).active > 30 * minute,
      ) ||
      (!this.sockets().some((s) => this.meta(s).id === "host") &&
        now() - (this.ctx.storage.kv.get<number>("lost") ?? d.created) > minute)
    ) {
      this.finish();
      return;
    }
    await this.ctx.storage.setAlarm(now() + minute);
  }
}
