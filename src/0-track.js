// v622: anonymous activity counts and error reports, so we can see how Partee is used once it is out.
// Nothing here identifies a person or a phone: no device number, no names, no round codes, no position.
// Activity is only counters per day (stats/d/{dag}/{nøkkel}), unique users are counted with a «seen today/this week/this month»
// mark that stays on the phone. Errors go to errors/{key} with the message, where in the code, app version and platform.
// Off in local development and in claude.ai. Read it all on statistikk.html.
const APP_V = "v622";
const TRACK = (() => {
  const cfg = window.PARTEE_CONFIG || {}, base = (cfg.firebaseUrl || "").replace(/\/+$/, "");
  let forced = null; try { forced = localStorage.getItem("partee.track"); } catch {}
  const local = /^https?:$/.test(location.protocol) && /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
  const on = !!base && forced !== "0" && (!local || forced === "1");
  const isNew = (() => { try { return !localStorage.getItem("pubgolf.dev"); } catch { return false; } })();
  const pad = n => String(n).padStart(2, "0");
  const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const week = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), wd = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - wd); const y = t.getUTCFullYear(); return `${y}-W${pad(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7))}`; };
  const plat = () => location.protocol === "capacitor:" || window.Capacitor?.isNativePlatform?.() ? "ios" : matchMedia?.("(display-mode: standalone)").matches || navigator.standalone ? "pwa" : "web";
  const os = () => { const u = navigator.userAgent, m = u.match(/OS (\d+)[_.](\d+)/); return /iPhone|iPad|iPod/.test(u) && m ? `iOS ${m[1]}.${m[2]}` : /Android (\d+)/.test(u) ? `Android ${u.match(/Android (\d+)/)[1]}` : /Mac OS X/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "annet"; };
  const browser = () => { const u = navigator.userAgent; return plat() === "ios" ? "app" : /CriOS|Chrome\//.test(u) && !/Edg/.test(u) ? "Chrome" : /FBAN|FBAV|Instagram|Snapchat/.test(u) ? "innebygd" : /Safari\//.test(u) ? "Safari" : /Firefox|FxiOS/.test(u) ? "Firefox" : "annet"; };
  const keyOf = s => String(s).toLowerCase().replace(/æ/g, "ae").replace(/[øö]/g, "o").replace(/[åä]/g, "a").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  // Counts wait a moment and go together in one request; a counter can only grow by up to 50 at a time (the rules say so).
  let q = {}, timer = 0;
  const inc = (path, n = 1) => { if (!on) return; q[path] = Math.min(50, (q[path] || 0) + n); clearTimeout(timer); timer = setTimeout(flush, 4000); };
  function flush(leaving) {
    clearTimeout(timer); const body = {};
    Object.entries(q).forEach(([k, n]) => { body[k] = { ".sv": { increment: n } }; }); q = {};
    if (!on || !Object.keys(body).length) return;
    try { fetch(`${base}/stats.json`, { method: "PATCH", body: JSON.stringify(body), keepalive: !!leaving }).catch(() => {}); } catch {}
  }
  function track(ev, n = 1) { const k = keyOf(ev); if (k && n > 0) inc(`d/${day()}/${k}`, n); }
  // Unique users without knowing who: the phone remembers the last day, week and month it was counted.
  function seen() {
    let m = {}; try { m = JSON.parse(localStorage.getItem("partee.seen") || "{}") || {}; } catch {}
    const d = day(), w = week(), mo = d.slice(0, 7), p = plat();
    if (m.d !== d) { inc(`d/${d}/brukere`); inc(`d/${d}/brukere_${p}`); if (m.d) inc(`d/${d}/tilbake`); }
    if (m.w !== w) inc(`w/${w}/brukere`);
    if (m.m !== mo) inc(`m/${mo}/brukere`);
    if (isNew) inc(`d/${d}/nye`);
    try { localStorage.setItem("partee.seen", JSON.stringify({ d, w, m: mo })); } catch {}
  }
  // Time with the app open, in whole minutes, counted when it goes to the background.
  let shown = document.visibilityState === "visible" ? Date.now() : 0, carry = 0;
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { if (!shown) { shown = Date.now(); track("apnet"); inc(`d/${day()}/t${pad(new Date().getHours())}`); seen(); } return; }
    if (shown) { carry += Date.now() - shown; shown = 0; const mins = Math.floor(carry / 60000); if (mins > 0) { carry -= mins * 60000; inc(`d/${day()}/minutter`, Math.min(50, mins)); } }
    flush(true);
  });
  addEventListener("pagehide", () => flush(true));
  // Errors: each distinct one once per session, at most 15, without round codes or names.
  const sent = new Set(); let errN = 0;
  const scrub = s => String(s || "").replace(/#g-[a-z0-9]+/gi, "#g-…").replace(/games\/[a-z0-9]{4,12}/gi, "games/…").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "…@…");
  const where = () => { try { return typeof view === "object" && view ? [view.name, view.tab].filter(Boolean).join("/") : "start"; } catch { return "start"; } };
  function report(kind, msg, extra = {}) {
    if (!on) return; msg = scrub(msg).slice(0, 300); if (!msg) return;
    if (/^Script error\.?$/i.test(msg) || /ResizeObserver loop|AbortError|The operation was aborted|Load failed$|Failed to fetch$|NetworkError/i.test(msg)) return;
    const sig = kind + "|" + msg + "|" + (extra.line || ""); if (sent.has(sig) || errN >= 15) return; sent.add(sig); errN++;
    const e = { at: Date.now(), kind, msg, v: APP_V, plat: plat(), os: os(), br: browser(), view: where() };
    if (extra.stack) e.stack = scrub(extra.stack).slice(0, 1500);
    if (extra.src) e.src = scrub(String(extra.src).replace(/^.*\//, "")).slice(0, 80);
    if (extra.line) e.line = +extra.line || 0;
    if (extra.col) e.col = +extra.col || 0;
    inc(`d/${day()}/feil`);
    try { fetch(`${base}/errors.json`, { method: "POST", body: JSON.stringify(e), keepalive: true }).catch(() => {}); } catch {}
  }
  addEventListener("error", ev => { if (ev.target && ev.target !== window) return; const er = ev.error; report("js", ev.message || er?.message || String(er), { stack: er?.stack, src: ev.filename, line: ev.lineno, col: ev.colno }); });
  addEventListener("unhandledrejection", ev => { const r = ev.reason; report("promise", r?.message || String(r), { stack: r?.stack }); });
  if (on) { if (document.visibilityState === "visible") { track("apnet"); inc(`d/${day()}/t${pad(new Date().getHours())}`); seen(); } else shown = 0; }
  return { track, report, flush, on, area: a => { const k = keyOf(a); if (k) inc(`a/${day().slice(0, 7)}/${k}`); } };
})();
const track = TRACK.track;
