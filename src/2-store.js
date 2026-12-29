/* ---------- storage ----------
 A game is a small tree: { meta, teams:{}, players:{}, feed:{}, votes:{} }.
 Docs are addressed relative to the game: "" is meta, "teams/abc" is one team.
 Each backend implements watch(gid, cb), put(gid, rel, obj), remove(gid, rel). */
const COLLS = ["teams", "players", "feed", "votes", "photos", "reports"];

function dbBackend(db) { // claude.ai artifact database
  const docPath = (gid, rel) => rel ? `games/${gid}/${rel}` : `games/${gid}`;
  return {
    live: true, kind: "db",
    watch(gid, cb) {
      const tree = { meta: undefined, teams: {}, players: {}, feed: {}, votes: {} };
      const emit = () => { if (tree.meta !== undefined) cb(tree.meta ? { ...tree } : null); };
      const subs = [db.doc("games/" + gid).onSnapshot(s => { tree.meta = s.exists ? s.data() : null; emit(); }, () => { tree.meta = null; emit(); })];
      COLLS.forEach(c => subs.push(db.collection(`games/${gid}/${c}`).onSnapshot(q => {
        tree[c] = Object.fromEntries(q.docs.map(d => [d.id, d.data()])); emit();
      }, () => {})));
      return () => subs.forEach(u => { try { u(); } catch {} });
    },
    put: (gid, rel, obj) => db.doc(docPath(gid, rel)).set(obj),
    remove: (gid, rel) => db.doc(docPath(gid, rel)).delete(),
    boardAdd: (key, id, e) => db.doc(`boards/${key}/e/${id}`).set(e),
    boardGet: key => new Promise((ok, no) => { let u = () => {}; u = db.collection(`boards/${key}/e`).orderBy("avg").limit(30).onSnapshot(q => { ok(q.docs.map(d => ({ id: d.id, ...d.data() }))); setTimeout(() => { try { u(); } catch {} }); }, no); }),
    recent(cb) { return db.collection("games").orderBy("createdAt", "desc").limit(12).onSnapshot(q => cb(q.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([])); },
  };
}

const FIRST_WAIT = 5 * 60000;
function rtdbBackend(base) { // Firebase Realtime Database over REST + server-sent events, no SDK
  base = base.replace(/\/+$/, "");
  const url = (gid, rel) => `${base}/games/${gid}/${rel || "meta"}.json`;
  const req = async (method, u, body) => {
    // v625: on one bar of signal a request can hang without ever failing. Give up after 12 s so the queue retries
    // and the phone says «Uten nett», instead of waiting on a write that is gone. A PUT sent twice lands the same.
    // A photo gets longer: about one more second per 20 kB.
    const data = body === undefined ? undefined : JSON.stringify(body), ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000 + (data ? data.length / 20 : 0));
    let r; try { r = await fetch(u, { method, body: data, signal: ac.signal }); } finally { clearTimeout(t); }
    if (!r.ok) { const e = new Error("http " + r.status); e.code = r.status === 401 || r.status === 403 ? "denied" : r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 ? "rejected" : "http";
      // A write the database refuses is a bug on our side (or rules out of step with the app): report which kind of write, never the round.
      if (e.code !== "http") TRACK.report("db", `${method} ${r.status} ${u.slice(base.length).replace(/^\/games\/[^/]+/, "").replace(/\/[^/]+\.json.*$/, "").replace(/\.json.*$/, "") || "/meta"}`);
      throw e; }
  };
  const applyAt = (root, path, val, merge) => {
    const segs = path.split("/").filter(Boolean);
    if (merge) { let t = root; Object.entries(val || {}).forEach(([k, v]) => { t = applyAt(t, path + "/" + k, v, false); }); return t; }
    if (!segs.length) return val;
    const out = root && typeof root === "object" ? { ...root } : {};
    let cur = out;
    segs.slice(0, -1).forEach(s => { cur[s] = cur[s] && typeof cur[s] === "object" ? { ...cur[s] } : {}; cur = cur[s]; });
    if (val === null) delete cur[segs[segs.length - 1]]; else cur[segs[segs.length - 1]] = val;
    return out;
  };
  return {
    live: true, kind: "rtdb",
    watch(gid, cb) {
      let tree, closed = false, es, heard = Date.now(), first = false;
      const open = () => {
        es = new EventSource(`${base}/games/${gid}.json`);
        heard = Date.now(); first = false;
        es.addEventListener("keep-alive", () => { heard = Date.now(); });
        const on = merge => e => { heard = Date.now(); first = true; try { const { path, data } = JSON.parse(e.data); tree = applyAt(tree, path, data, merge); net(true); cb(tree && tree.meta ? tree : null); } catch {} };
        es.addEventListener("put", on(false));
        es.addEventListener("patch", on(true));
        es.addEventListener("cancel", () => { net(false); toast("Databasen nektet tilgang. Sjekk reglene i Firebase.", "🔒"); });
        es.onerror = () => { net(false); if (es.readyState === 2 && !closed) setTimeout(() => !closed && open(), 3000); };
        es.onopen = () => net(true);
      };
      open();
      // Phones kill streams in the background; start a fresh one when the app comes back.
      // A reopen downloads the whole round again, photos included, so short app switches keep the stream they have.
      let hiddenAt = 0;
      const wake = () => {
        if (closed) return;
        if (document.visibilityState !== "visible") { hiddenAt = hiddenAt || Date.now(); return; }
        const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
        // v625: the database speaks at least every 30 s (a keep-alive). A stream silent for longer than that died while
        // the phone was locked, even if it still looks open.
        if (es && es.readyState === 1 && away < 60000 && Date.now() - heard < (first ? 40000 : FIRST_WAIT)) return;
        es?.close(); open();
      };
      // v625: and while the app is open: a stream quiet for over a minute (wifi to 4G, a tunnel) is replaced.
      // v636: but not while the first download is still on its way. A big night (many teams, many photos) arrives as one
      // event of several megabytes, and on a slow pub connection that can take minutes: restarting it would start over forever.
      const dog = setInterval(() => { if (!closed && document.visibilityState === "visible" && Date.now() - heard > (first || es?.readyState !== 1 ? 70000 : FIRST_WAIT)) { es?.close(); open(); } }, 10000);
      // The phone says the net is gone: show it at once instead of waiting for the stream to time out.
      // When it comes back the old stream may look open but be dead, so start a fresh one; onopen clears the pill.
      const lost = () => { if (!closed) net(false); };
      const back = () => { if (closed || document.visibilityState !== "visible") return; es?.close(); open(); };
      document.addEventListener("visibilitychange", wake);
      addEventListener("online", back); addEventListener("offline", lost);
      return () => { closed = true; clearInterval(dog); es?.close(); document.removeEventListener("visibilitychange", wake); removeEventListener("online", back); removeEventListener("offline", lost); };
    },
    put: (gid, rel, obj) => req("PUT", url(gid, rel), obj),
    async get(gid, rel) { const r = await fetch(url(gid, rel)); if (!r.ok) { const e = new Error("http " + r.status); e.code = "http"; throw e; } return r.json(); },
    remove: (gid, rel) => req("DELETE", url(gid, rel)),
    // v612: the public leaderboard of a route lives outside the games, one entry per team that played the whole route
    boardAdd: (key, id, e) => req("PUT", `${base}/boards/${key}/${id}.json`, e),
    async boardGet(key) { const r = await fetch(`${base}/boards/${key}.json?orderBy=${encodeURIComponent('"avg"')}&limitToFirst=30`); if (!r.ok) throw new Error("http " + r.status); return Object.entries((await r.json()) || {}).map(([id, e]) => ({ id, ...e })); },
    async exists(gid) { try { const r = await fetch(url(gid, "") + "?shallow=true"); return r.ok && (await r.json()) !== null; } catch { return false; } },
  };
}

function localBackend() { // this phone only; other tabs on the same phone stay in sync
  const KEY = "pubgolf.local.v2", subs = new Set();
  const load = () => {
    let s = ls.get(KEY, null);
    if (!s || typeof s !== "object" || !s.games || typeof s.games !== "object") { // carry over games from the earlier one-phone version
      s = { games: {} };
      const old = ls.get("pubgolf.local.v1", null);
      Object.entries(old?.games || {}).forEach(([gid, g]) => { if (g.game) s.games[gid] = { meta: g.game, players: g.players || {} }; });
    }
    return s;
  };
  const save = s => { ls.set(KEY, s); subs.forEach(f => f()); };
  addEventListener("storage", e => { if (e.key === KEY) subs.forEach(f => f()); });
  const split = rel => rel ? rel.split("/") : [];
  return {
    live: false, kind: "local",
    watch(gid, cb) {
      const f = () => { const g = load().games[gid]; cb(g?.meta ? JSON.parse(JSON.stringify(g)) : null); };
      subs.add(f); queueMicrotask(f); return () => subs.delete(f);
    },
    async put(gid, rel, obj) {
      const s = load(), g = s.games[gid] ||= {}, [c, id] = split(rel);
      if (!c) g.meta = obj; else (g[c] ||= {})[id] = obj;
      save(s);
    },
    async remove(gid, rel) {
      const s = load(), g = s.games[gid], [c, id] = split(rel);
      if (!g) return;
      if (!c) delete s.games[gid]; else delete g[c]?.[id];
      save(s);
    },
    async boardAdd(key, id, e) { const s = load(); ((s.boards ||= {})[key] ||= {})[id] ||= e; save(s); },
    async boardGet(key) { return Object.entries(load().boards?.[key] || {}).map(([id, e]) => ({ id, ...e })); },
  };
}

// Inside claude.ai the database arrives a moment after load; wait for it instead of flashing "not found".
const waitingBackend = () => ({ live: false, kind: "wait", watch: () => () => {}, put: async () => {}, remove: async () => {} });
let backend = CFG.firebaseUrl ? rtdbBackend(CFG.firebaseUrl) : IN_CLAUDE ? waitingBackend() : localBackend();
let online = true;
// While offline the pill names whose scores are waiting on this phone, so nobody types them in twice.
function netNote() {
  const sp = document.querySelector("#netpill span"); if (!sp) return;
  const who = [...new Set(Object.values(outbox.all()).filter(e => /^players\//.test(e.rel || "") && e.v?.name).map(e => e.v.name))];
  // v427: a cheer, a vote or a photo waiting too gets named, so nobody taps it again
  const rest = Object.values(outbox.all()).map(e => e.v?.kind === "cheer" ? "cheer" : e.rel.split("/")[0]), extra = [rest.includes("cheer") && "ropet", rest.includes("votes") && "stemmen", rest.includes("photos") && "bildet"].filter(Boolean);
  const also = extra.length ? ` Det samme gjelder ${extra.join(extra.length > 2 ? ", " : " og ").replace(/, ([^,]*)$/, " og $1")}.` : "";
  sp.textContent = (who.length ? `Slurkene til ${who.length > 3 ? who.slice(0, 2).join(", ") + ` og ${who.length - 2} til` : who.join(who.length === 2 ? " og " : ", ").replace(/, ([^,]*)$/, " og $1")} er lagret her og sendes når nettet er tilbake.` : "Det dere fører, huskes og sendes når nettet er tilbake.") + also;
}
// v428: what a toast adds when the thing just saved is still waiting for the network.
const offNote = () => online && navigator.onLine !== false ? "" : ". Sendes når nettet er tilbake";
function net(ok) {
  if (ok === online) return; online = ok; document.body.classList.toggle("netoff", !ok); if (ok) setTimeout(() => kickWriters(), 0); // v625: the database answered, so what waits can go now // v597: «Live» on the board says «Uten nett» while the phone is offline
  const el = document.getElementById("netpill"); if (!el) return;
  const outFor = el.hidden ? 0 : Date.now() - (net.since || Date.now()); clearTimeout(net.t); clearInterval(net.poll);
  const b = el.querySelector("b"), sp = el.querySelector("span");
  if (!ok) { el.classList.remove("back", "sent", "leaving"); if (b) b.textContent = "Mistet nettet"; el.hidden = false; net.since = Date.now(); netNote(); return; }
  // v539: back after a real outage (not a reconnect blip): the same pill turns green, says it is sending, then «Alt er sendt» and slips away.
  // So nobody wonders whether the scores made it, and the warning doesn't just vanish.
  if (outFor <= 4000) { el.hidden = true; return; }
  el.classList.add("back"); if (b) b.textContent = "Tilbake på nett"; if (sp) sp.textContent = "Sender det dere førte …";
  const done = () => { clearInterval(net.poll); el.classList.add("sent"); if (sp) sp.textContent = "Alt er sendt ✓";
    net.t = setTimeout(() => { el.classList.add("leaving"); net.t = setTimeout(() => { el.hidden = true; el.classList.remove("back", "sent", "leaving"); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320); }, 1800); };
  const left = () => Object.keys(outbox.all()).length, t0 = Date.now();
  if (!left()) { net.t = setTimeout(done, 500); return; }
  net.poll = setInterval(() => { if (!left() || Date.now() - t0 > 20000) done(); }, 400);
}

// Writes: one at a time per doc, latest wins, shown at once through a pending overlay.
const writers = {}, pending = {};
let readOnly = false;
// Unsent writes also live in localStorage, so a score survives a dead battery, a killed tab or a long basement.
const OUTBOX = "pubgolf.outbox";
const outbox = {
  all: () => Object.fromEntries(Object.entries(ls.obj(OUTBOX)).filter(([, e]) => e && typeof e === "object" && typeof e.gid === "string" && typeof e.rel === "string")),
  add(k, e) { if (backend.kind !== "rtdb") return 0; const o = outbox.all(); const seq = (o[k]?.seq || 0) + 1; o[k] = { ...e, seq, at: Date.now() }; ls.set(OUTBOX, o); netNote(); return seq; },
  done(k, seq) { const o = outbox.all(); if (o[k] && o[k].seq === seq) { delete o[k]; ls.set(OUTBOX, Object.keys(o).length ? o : null); netNote(); } },
};
// Another phone may have moved on while this one was offline or dead: never pull a team back, and keep slurks,
// penalties and challenges we did not know about. Used for writes that wait out a bad network (v625) and on start.
async function putFresh(gid, rel, v) {
  const cur = await backend.get(gid, rel), [c] = rel.split("/");
  if (cur && c === "teams" && ((cur.hole || 0) > (v.hole || 0) || (cur.done && !v.done))) return;
  if (cur && c === "players") v = { ...cur, ...v, scores: { ...asObj(cur.scores), ...asObj(v.scores) }, pen: { ...asObj(cur.pen), ...asObj(v.pen) }, ch: { ...asObj(cur.ch), ...asObj(v.ch) }, pw: { ...asObj(cur.pw), ...asObj(v.pw) } };
  return backend.put(gid, rel, clean(v));
}
function replayOutbox() {
  const o = outbox.all();
  Object.entries(o).forEach(([k, e]) => {
    if (Date.now() - (e.at || 0) > 3 * 3600e3 || backend.kind !== "rtdb") { outbox.done(k, e.seq); return; }
    if (writers[k]?.busy) return;
    pending[k] = { v: e.op === "rm" ? null : e.v };
    queueWrite(k, async () => {
      if (e.op === "rm") return backend.remove(e.gid, e.rel);
      return putFresh(e.gid, e.rel, e.v);
    }, e.seq);
  });
}
function queueWrite(key, fn, seq = 0) {
  const w = writers[key] ||= { busy: false, next: null };
  w.next = fn; w.nextSeq = seq;
  if (!w.busy) (async () => {
    w.busy = true;
    let tries = 0;
    while (w.next) {
      const f = w.next, sq = w.nextSeq; w.next = null;
      try { await f(tries > 0); tries = 0; if (sq) outbox.done(key, sq); if (!online && backend.kind !== "db") net(true); }
      catch (e) {
        if (isNetErr(e)) { // bad signal in a basement bar: keep the score and keep trying, however long it takes
          tries++; net(false);
          if (!w.next) { w.next = f; w.nextSeq = sq; }
          await new Promise(r => { const t = setTimeout(r, Math.min(15000, 1000 * 2 ** Math.min(tries, 4))); w.kick = () => { clearTimeout(t); r(); }; });
          w.kick = null;
        } else { if (sq) outbox.done(key, sq); onWriteError(e); }
      }
    }
    w.busy = false; setTimeout(() => { if (!writers[key]?.busy) dropPending(key); }, 1500);
  })();
}
// The server hands back {0:3,1:2} as [3,2] drops empty {} and may order keys its own way: compare what the data says, not how it is spelled.
// v422: without this every referee tap drew the whole page a second time 1.5 s later.
const canon = v => JSON.stringify((function c(x) {
  if (Array.isArray(x)) x = Object.fromEntries(x.map((y, i) => [i, y]).filter(([, y]) => y != null));
  if (!x || typeof x !== "object") return x ?? null;
  const o = Object.fromEntries(Object.keys(x).sort().map(k => [k, c(x[k])]).filter(([, y]) => y != null));
  return Object.keys(o).length ? o : null; // the server keeps no empty {}
})(v));
// When our own write settles, show what the server holds: someone else may have written the same doc after us.
function dropPending(key) {
  const p = pending[key]; if (!p) return;
  delete pending[key];
  if (typeof view === "undefined" || view.name !== "game" || !data.raw) return;
  const [g, rel] = key.split("|"); if (g !== view.gid) return;
  const [c, id] = rel ? rel.split("/") : [];
  const srv = rel ? data.raw[c]?.[id] : data.raw.meta;
  if (canon(srv) !== canon(p.v)) { data.G = model(view.gid, data.raw); rerender(); }
}
const isNetErr = e => e?.name === "AbortError" || !e?.code || e.code === "http" || e.code === "unavailable" || e.name === "TypeError";
function onWriteError(e) {
  if (e?.code === "invalid_argument" || e?.code === "denied" || e?.code === "permission_denied") {
    readOnly = true; toast(IN_CLAUDE ? "Du har bare lesetilgang. Be eieren invitere deg som redigerer." : "Fikk ikke lagret. Last siden på nytt og prøv igjen.", "🔒"); rerender();
  } else if (e?.code === "rejected") toast("Det ble ikke lagret. Prøv igjen.", "⚠️");
  else if (e?.code === "quota_exceeded") toast("Lagringen er full. Slett gamle runder for å lage nye.");
  else { net(false); toast("Kunne ikke lagre. Sjekk nettet, så prøver vi igjen.", "📶"); }
}
const clean = o => JSON.parse(JSON.stringify(o)); // drops undefined, which Firebase and db both refuse
function put(gid, rel, obj) {
  if (readOnly) { toast("Du har bare lesetilgang.", "🔒"); return false; }
  const k = gid + "|" + rel, v = clean(obj);
  pending[k] = { v }; queueWrite(k, again => again && backend.kind === "rtdb" && /^(players|teams)\//.test(rel) ? putFresh(gid, rel, v) : backend.put(gid, rel, v), outbox.add(k, { gid, rel, v, op: "put" })); return true;
}
function remove(gid, rel) {
  if (readOnly) { toast("Du har bare lesetilgang.", "🔒"); return false; }
  const k = gid + "|" + rel;
  pending[k] = { v: null }; queueWrite(k, () => backend.remove(gid, rel), outbox.add(k, { gid, rel, op: "rm" })); return true;
}

// Teams without players (everyone left, or never joined) do not hold the round back.
const playing = G => G.teams.filter(t => t.players.length);
// Firebase turns {0:3,1:4} into arrays and drops empty objects; make every shape predictable.
const asObj = v => Array.isArray(v) ? Object.fromEntries(v.map((x, i) => [i, x]).filter(([, x]) => x !== null && x !== undefined)) : (v && typeof v === "object" ? v : {});
const asArr = v => Array.isArray(v) ? v.filter(x => x != null) : (v && typeof v === "object" ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);

// Build the model every view renders from: raw tree + pending writes, normalised.
// Photos come down as ~100 kB data URLs on every sync. Pasted into the markup on each render, eight teams with an album
// meant several megabytes of HTML per update. Each photo is turned into a short blob: URL once and reused. Until a
// probe shows blob: images load here (a strict page policy could block them), the data URL is used as before.
const PICS = new Map(); let blobPics = null;
try { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), c => c.charCodeAt(0))], { type: "image/gif" })), im = new Image();
  im.onload = () => { blobPics = true; }; im.onerror = () => { blobPics = false; }; im.src = u; } catch { blobPics = false; }
function picUrl(s) {
  let u = PICS.get(s); if (u !== undefined) return u;
  if (typeof s !== "string" || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s)) return "";
  u = s;
  if (blobPics) try { const bin = atob(s.slice(s.indexOf(",") + 1)), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    u = URL.createObjectURL(new Blob([a], { type: s.slice(5, s.indexOf(";")) })); } catch { u = s; }
  if (blobPics !== null) PICS.set(s, u);
  return u;
}
function model(gid, raw) {
  if (!raw) return null;
  const t = { meta: raw.meta, ...Object.fromEntries(COLLS.map(c => [c, { ...(raw[c] || {}) }])) };
  Object.entries(pending).forEach(([k, { v }]) => {
    const [g, rel] = k.split("|"); if (g !== gid) return;
    if (!rel) { t.meta = v; return; }
    const [c, id] = rel.split("/");
    if (v === null) delete t[c][id]; else t[c][id] = v;
  });
  if (!t.meta) return null;
  // v410: whatever lands in the database (an old version, a half-written edit, a hand change in the console),
  // every record is shaped here once, so the views can trust names, drinks and titles to be text.
  const isO = v => v && typeof v === "object" && !Array.isArray(v), txt = (v, d = "") => typeof v === "string" ? v : typeof v === "number" ? String(v) : d;
  COLLS.forEach(c => { t[c] = Object.fromEntries(Object.entries(t[c]).filter(([, v]) => isO(v) || (c === "votes" && v))); });
  if (!isO(t.meta)) return null;
  const meta = { ...t.meta, name: txt(t.meta.name, t.meta?.jul ? "Julepubgolf" : "Pubgolf"), area: txt(t.meta.area),
    holes: asArr(t.meta.holes).map(h => isO(h) ? h : {}).map((h, k) => ({ ...h, name: txt(h.name, `Bar ${k + 1}`), drink: txt(h.drink, "Valgfri"), par: Math.min(9, Math.max(1, Math.round(+h.par) || 3)) })),
    awards: asArr(t.meta.awards).map(a => isO(a) ? a : {}).map(a => ({ ...a, title: txt(a.title).trim() || "Kåring", bonus: Math.max(0, Math.round(+a.bonus) || 0) })) };
  const mode = meta.mode === "teams" ? "teams" : "ref";
  const players = Object.entries(t.players).map(([id, p]) => ({ ...p, id, name: txt(p.name).trim() || "Ukjent", team: txt(p.team), tid: txt(p.tid), scores: asObj(p.scores), pen: asObj(p.pen), ch: asObj(p.ch), pw: asObj(p.pw) }))
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || a.name.localeCompare(b.name));
  let teams;
  if (mode === "teams") {
    teams = Object.entries(t.teams).map(([id, x]) => ({ ...x, id, name: txt(x.name).trim() || "Lag uten navn", emoji: txt(x.emoji), hole: Math.max(0, Math.floor(+x.hole) || 0), done: !!x.done, ready: !!x.ready, holeAt: +x.holeAt || 0, times: asObj(x.times), duel: isO(x.duel) && typeof x.duel.to === "string" && Number.isFinite(+x.duel.hole) ? { to: x.duel.to, hole: Math.max(0, Math.floor(+x.duel.hole)), at: +x.duel.at || 0 } : null })).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    players.forEach(p => { p.tkey = p.tid; });
  } else { // one-referee games: teams are just names typed on players
    players.forEach(p => { p.tkey = p.team || ""; });
    const names = [...new Set(players.map(p => p.tkey))].sort((a, b) => (a === "") - (b === ""));
    const emos = teamEmojis(names);
    teams = names.map((n, k) => ({ id: n, name: n || (names.length === 1 ? "Spillerne" : "Uten lag"), emoji: emos[k], hole: meta.current || 0 }));
  }
  teams.forEach((tm, k) => { tm.k = k; tm.emoji ||= teamEmoji(tm.name); tm.players = players.filter(p => p.tkey === tm.id); });
  const byId = Object.fromEntries(teams.map(tm => [tm.id, tm]));
  players.forEach(p => { p.teamObj = byId[p.tkey]; });
  const feed = Object.entries(t.feed).filter(([, f]) => txt(f.text)).map(([id, f]) => ({ ...f, id, text: txt(f.text), emo: txt(f.emo), at: +f.at || 0 })).sort((a, b) => (a.id < b.id ? 1 : -1))
    // v454: two phones on one team can tap «Ferdig» in the same second; both post, but the paper shows the first one only.
    .reverse().filter(function (f) { return !f.once || (this.has(f.once) ? false : this.add(f.once)); }, new Set()).reverse();
  const votes = Object.fromEntries(Object.entries(t.votes).map(([tid, v]) => [tid, asObj(v)]));
  // v620: content a player has reported or hidden stays hidden on that phone (App Store 1.2): a hidden team shows as
  // «Skjult lag» with no photo and no player names, a hidden photo is left out.
  const hid = new Set(ls.get("pubgolf.hide." + gid, []) || []);
  teams.forEach(tm => { const ph = picUrl(t.photos[tm.id]?.img); if (ph && !hid.has("photo:" + tm.id)) tm.photo = ph; });
  teams.forEach(tm => { if (!hid.has("team:" + tm.id)) return; const was = tm.name; tm.hidden = true; tm.name = "Skjult lag"; delete tm.photo; tm.players.forEach((p, k) => { p.name = `Spiller ${k + 1}`; }); feed.forEach(f => { if (was && f.text.includes(was)) f.text = f.text.split(was).join("Skjult lag"); }); });
  // Snapshots from the bars live next to the team photos, keyed "<team>~<hole>".
  const album = Object.entries(t.photos).filter(([k, v]) => k.includes("~") && picUrl(v?.img) && byId[v.tid] && meta.holes[+v.hole] && !hid.has("photo:" + k) && !hid.has("team:" + v.tid))
    .map(([k, v]) => ({ id: k, img: picUrl(v.img), at: +v.at || 0, tid: v.tid, hole: +v.hole, tm: byId[v.tid] })).sort((a, b) => a.hole - b.hole || a.at - b.at);
  // v600: team duels. A team may challenge one other team once a night, on one hole; the duel lives on the challenger's team record.
  const duels = mode === "teams" ? teams.filter(tm => tm.duel && byId[tm.duel.to] && tm.duel.to !== tm.id && meta.holes[tm.duel.hole]).map(tm => ({ from: tm.id, to: tm.duel.to, hole: tm.duel.hole, at: tm.duel.at })) : [];
  return { gid, meta, mode, status: meta.status || "live", holes: meta.holes, players, teams, byId, feed, votes, album, duels };
}
function feedPost(gid, text, emo = "", extra = {}) {
  put(gid, "feed/" + sortKey(), { at: Date.now(), text: String(text).slice(0, 140), emo, dev: DEV, ...extra });
}

/* ---------- scoring ---------- */
const holeTotal = (p, i) => p.scores[i] + (p.pen?.[i] || 0) - (p.ch?.[i] ? 1 : 0);
function stats(p, holes) {
  let strokes = 0, par = 0, thru = 0;
  holes.forEach((h, i) => { if (Number.isFinite(p.scores?.[i])) { strokes += holeTotal(p, i); par += +h.par || 0; thru++; } });
  return { strokes, toPar: strokes - par, thru };
}
// Award winners: one-referee games pick by hand; team games vote (one vote per team, never yourself).
function awardResult(G, i) {
  const a = G.meta.awards[i] || {};
  const counts = {};
  if (G.mode === "teams") Object.entries(G.votes).forEach(([voter, v]) => { const to = v[i]; if (to && to !== voter && G.byId[to]) counts[to] = (counts[to] || 0) + 1; });
  let winner = a.winner && G.byId[a.winner] ? a.winner : "";
  if (!winner && G.mode === "teams") {
    const top = Object.entries(counts).sort((x, y) => y[1] - x[1]);
    if (top.length && (!top[1] || top[1][1] < top[0][1])) winner = top[0][0];
  }
  return { winner, counts };
}
// v627: who still owes a vote when the night is over. A team owes one on each award nobody has picked a winner for yet,
// as long as there is another team it can vote for (on the photo award: another team with a photo).
function votesPending(G) {
  if (G.mode !== "teams") return [];
  const teams = G.teams.filter(t => t.players.length), aw = G.meta.awards || [];
  if (teams.length < 2) return [];
  return teams.filter(t => aw.some((a, i) => !a.winner && G.votes?.[t.id]?.[i] == null && teams.some(o => o.id !== t.id && (!/bilde/i.test(a.title) || o.photo))));
}
// The prize-giving waits for the votes, so the winner it names is the one that stands. Up to 15 minutes after the end, or until this phone
// chooses to see it now. A round that ended long ago (opened the morning after) never waits.
const CER_WAIT = 15 * 60000;
const cerGo = {}, cerHold = G => G.status === "done" && !cerGo[G.gid] && !ls.get("pubgolf.cer." + G.gid, false) && +G.meta.endedAt > 0 && Date.now() - G.meta.endedAt < CER_WAIT && votesPending(G).length > 0;
// v600: a duel is settled once both teams have every player scored on the hole; fewest sips in average wins, a tie gives nobody the stroke.
function duelResult(G, d) {
  const avg = tid => { const tm = G.byId[tid], ps = tm?.players || []; return ps.length && ps.every(p => Number.isFinite(p.scores[d.hole])) ? ps.reduce((s, p) => s + holeTotal(p, d.hole), 0) / ps.length : null; };
  const a = avg(d.from), b = avg(d.to), settled = a != null && b != null;
  return { a, b, settled, winner: settled && Math.abs(a - b) > 1e-9 ? (a < b ? d.from : d.to) : "" };
}
const DUEL_BONUS = 1;
function standings(G) {
  const rows = G.players.map(p => ({ p, ...stats(p, G.holes) }))
    .sort((a, b) => (b.thru > 0) - (a.thru > 0) || a.toPar - b.toPar || b.thru - a.thru);
  const bonus = {}, won = {};
  G.meta.awards.forEach((a, i) => { const { winner } = awardResult(G, i); if (winner) { bonus[winner] = (bonus[winner] || 0) + (+a.bonus || 0); (won[winner] ||= []).push(a.title); } });
  const dw = {}; (G.duels || []).forEach(d => { const { winner } = duelResult(G, d); if (winner) { bonus[winner] = (bonus[winner] || 0) + DUEL_BONUS; dw[winner] = (dw[winner] || 0) + 1; } });
  const teamRows = G.teams.map(tm => {
    const rs = rows.filter(r => r.p.tkey === tm.id && r.thru);
    const avg = rs.length ? rs.reduce((s, r) => s + r.toPar, 0) / rs.length : 0;
    const thru = Math.max(0, ...rs.map(r => r.thru));
    return { tm, n: tm.players.length, started: rs.length > 0, avg, bonus: bonus[tm.id] || 0, total: avg - (bonus[tm.id] || 0), won: won[tm.id] || [], duels: dw[tm.id] || 0, thru };
  }).filter(r => r.n > 0 && (G.mode === "teams" || r.tm.id !== ""))
    .sort((a, b) => (b.started || b.bonus > 0) - (a.started || a.bonus > 0) || a.total - b.total || b.thru - a.thru);
  teamRows.forEach(r => { r.rank = 1 + teamRows.filter(x => (x.started || x.bonus) && x.total < r.total - 1e-9).length; });
  const finished = G.holes.length > 0 && (G.mode === "teams" ? G.status === "done" || (playing(G).length > 0 && playing(G).every(t => t.done)) : rows.length > 0 && rows.every(r => r.thru === G.holes.length));
  return { rows, teamRows, finished };
}

// Back online or back in the app: send what is waiting at once instead of waiting out the backoff.
const kickWriters = () => Object.values(writers).forEach(w => w.kick?.());
addEventListener("online", kickWriters);
document.addEventListener("visibilitychange", () => { if (!document.hidden) kickWriters(); });
replayOutbox();
