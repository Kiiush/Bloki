import * as T from "three";
import { Kit, Doll } from "./art";
import type { Look } from "./shared";
export function show(el: HTMLElement, get: () => Look) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true }),
    s = new T.Scene(),
    cam = new T.OrthographicCamera(-1.8, 1.8, 2, -2, 0.1, 20);
  cam.position.set(0, 2.3, 8);
  cam.lookAt(0, 1.36, 0);
  let l = new T.DirectionalLight("#fff5de", 2);
  l.position.set(2, 6, 4);
  s.add(l, new T.HemisphereLight("#fff", "#c3c3f9", 1.9));
  let doll: Doll,
    k = new Kit(),
    id = 0;
  r.setSize(300, 330, false);
  el.replaceChildren(r.domElement);
  el.style.background = "";
  function refresh() {
    if (doll) doll.root.removeFromParent();
    k.dispose();
    doll = new Doll(k, s, get());
  }
  function loop(t: number) {
    doll.root.rotation.y = 0.3 * Math.sin(t * 0.001);
    doll.pose(t * 0.001, undefined, "win");
    r.render(s, cam);
    id = requestAnimationFrame(loop);
  }
  refresh();
  loop(0);
  return {
    refresh,
    stop() {
      cancelAnimationFrame(id);
      k.dispose();
      r.dispose();
      r.forceContextLoss();
    },
  };
}
