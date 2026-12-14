import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/nunito/latin-800.css";
import "./style.css";
import { setLang, lang } from "./i18n";
setLang(lang);
const params = new URLSearchParams(location.search);
if (
  params.has("join") ||
  (!params.has("host") &&
    !params.has("dev") &&
    matchMedia("(pointer:coarse)").matches &&
    Math.min(innerWidth, innerHeight) < 850)
)
  import("./phone").then((m) => m.phone(params.get("join") ?? ""));
else import("./host").then((m) => m.host(params.has("dev")));
