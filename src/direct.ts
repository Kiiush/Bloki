// Optional local-network fast path. No media, external STUN server or TURN service.
// Signaling stays on the authenticated room socket. One peer per current phone connection.
type Signal = {
  t: "rtc";
  id: string;
  nonce: string;
  type: "answer" | "offer";
  sdp: string;
};
type Packet = { t: "i"; v: number[] } | { t: "echo"; at: number };
type Peer = {
  pc: RTCPeerConnection;
  channel: RTCDataChannel;
  nonce: string;
  timer: number;
  since: number;
  n: number;
  last: number;
};
export class Direct {
  peers = new Map<string, Peer>();
  constructor(
    private host: boolean,
    private signal: (s: Signal) => void,
    private incoming: (id: string, p: Packet) => void,
  ) {}
  clear() {
    for (let id of this.peers.keys()) this.drop(id);
  }
  drop(id: string) {
    let peer = this.peers.get(id);
    if (!peer) return;
    this.peers.delete(id);
    clearTimeout(peer.timer);
    peer.channel.close();
    peer.pc.close();
  }
  prepare(id: string, nonce: string) {
    this.drop(id);
    const pc = new RTCPeerConnection({ iceServers: [] });
    const channel = pc.createDataChannel("input", {
      negotiated: true,
      id: 0,
      ordered: true,
    });
    const peer: Peer = {
      pc,
      channel,
      nonce,
      timer: 0,
      since: 0,
      n: 0,
      last: performance.now(),
    };
    this.peers.set(id, peer);
    peer.timer = window.setTimeout(() => {
      if (channel.readyState !== "open") this.drop(id);
    }, 9000);
    pc.onconnectionstatechange = () => {
      if (
        ["disconnected", "failed", "closed"].includes(pc.connectionState) &&
        this.peers.get(id) === peer
      )
        this.drop(id);
    };
    channel.onopen = () => (peer.last = performance.now());
    channel.onmessage = (e) => {
      if (
        this.peers.get(id) !== peer ||
        typeof e.data !== "string" ||
        e.data.length > 128
      )
        return;
      const now = performance.now();
      if (now - peer.since >= 1000) {
        peer.since = now;
        peer.n = 0;
      }
      if (++peer.n > 60) {
        this.drop(id);
        return;
      }
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m?.t === "echo" && Number.isSafeInteger(m.at)) {
        peer.last = now;
        this.incoming(id, { t: "echo", at: m.at });
      } else if (
        this.host &&
        m?.t === "i" &&
        Array.isArray(m.v) &&
        m.v.length === 4 &&
        m.v.every(Number.isSafeInteger) &&
        Math.abs(m.v[0]) <= 100 &&
        Math.abs(m.v[1]) <= 100 &&
        m.v[2] >= 0 &&
        m.v[2] <= 3 &&
        m.v[3] > 0
      )
        this.incoming(id, { t: "i", v: m.v });
    };
    return peer;
  }
  send(id: string, packet: Packet) {
    const p = this.peers.get(id);
    if (
      !p ||
      p.channel.readyState !== "open" ||
      p.channel.bufferedAmount > 4000
    )
      return false;
    if (!this.host && packet.t === "i" && performance.now() - p.last > 4500)
      return false;
    try {
      p.channel.send(JSON.stringify(packet));
      return true;
    } catch {
      return false;
    }
  }
  async describe(id: string, p: Peer) {
    const pc = p.pc;
    await pc.setLocalDescription();
    if (pc.iceGatheringState !== "complete")
      await new Promise<void>((done) => {
        let timer = window.setTimeout(done, 1600);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") {
            clearTimeout(timer);
            done();
          }
        };
      });
    if (this.peers.get(id) !== p || !pc.localDescription) return;
    const sdp = pc.localDescription.sdp;
    if (sdp.length > 1850) {
      this.drop(id);
      return;
    }
    this.signal({
      t: "rtc",
      type: this.host ? "offer" : "answer",
      sdp,
      id,
      nonce: p.nonce,
    });
  }
  offer(id: string, nonce: string) {
    if (!("RTCPeerConnection" in window) || this.peers.get(id)?.nonce === nonce)
      return;
    try {
      let p = this.prepare(id, nonce);
      this.describe(id, p).catch(() => {
        if (this.peers.get(id) === p) this.drop(id);
      });
    } catch {
      this.drop(id);
    }
  }
  async accept(s: Signal) {
    if (
      !("RTCPeerConnection" in window) ||
      s.type !== (this.host ? "answer" : "offer") ||
      typeof s.sdp !== "string" ||
      !/m=application /.test(s.sdp) ||
      /m=(audio|video) /.test(s.sdp)
    )
      return;
    let id = s.id;
    try {
      let p = this.host ? this.peers.get(id) : this.prepare(id, s.nonce);
      if (!p || p.nonce !== s.nonce) return;
      await p.pc.setRemoteDescription({ type: s.type, sdp: s.sdp });
      if (!this.host) await this.describe(id, p);
    } catch {
      if (this.peers.get(id)?.nonce === s.nonce) this.drop(id);
    }
  }
}
