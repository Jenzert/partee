/* ---------- state & routing ---------- */
let view = { name: "home" }, unsubs = [], data = {};
// The dedupe signature walks the whole round on every update: keep the megabytes of photo data out of it.
const sigRepl = (k, v) => k === "img" && typeof v === "string" ? v.length : v;
// What the screen would show for this snapshot: the server tree with our own unsent writes laid on top.
function effSig(gid, raw) {
  if (!raw) return "";
  const t = { ...raw };
  for (const [k, { v }] of Object.entries(pending)) {
    const [g, rel] = k.split("|"); if (g !== gid) continue;
    if (!rel) { t.meta = v; continue; }
    const [c, id] = rel.split("/"); t[c] = { ...(t[c] || {}) };
    if (v === null) delete t[c][id]; else t[c][id] = v;
  }
  try { return JSON.stringify(t, sigRepl); } catch { return ""; }
}
function clearSubs() { unsubs.forEach(u => { try { u(); } catch {} }); unsubs = []; }
const MINE = "pubgolf.mine";
// v408: a damaged list in storage (an old version, a hand edit) must never take the home screen down.
const mineList = () => { const v = ls.get(MINE, []); return Array.isArray(v) ? v.filter(g => g && typeof g.id === "string" && g.id) : []; };
function remember(gid, meta, badge = {}) {
  const list = mineList().filter(x => x.id !== gid);
  list.unshift({ id: gid, name: meta.name, area: meta.area || "", n: (meta.holes || []).length, createdAt: meta.createdAt || Date.now(), mode: meta.mode || "ref", ...badge });
  ls.set(MINE, list.slice(0, 15));
}
// What the home list shows about a round: is it on, and who won.
function gameBadge(G) {
  const st = G.status === "done" || standings(G).finished ? "done" : G.status === "lobby" ? "lobby" : "live";
  if (st !== "done") return { st };
  const { rows, teamRows } = standings(G), t = teamRows.filter(r => r.started || r.bonus);
  const w = G.mode === "teams" ? (t[0] && !(t[1] && Math.abs(t[1].total - t[0].total) < 1e-9) ? `${t[0].tm.emoji} ${t[0].tm.name}` : "Delt seier")
    : (rows[0]?.thru ? (rows[1]?.thru && rows[1].toPar === rows[0].toPar ? "Uavgjort" : rows[0].p.name) : "");
  // v534: where this phone's team ended, so the list can say «Dere vant!» or «Nr. 2 av 4» later.
  const mt = G.mode === "teams" ? t.find(r => r.tm.id === myTeamId(G.gid)) : null;
  return { st, win: String(w).slice(0, 60), ...(mt && t.length > 1 ? { pl: mt.rank, of: t.length } : {}) };
}
// v534: the home list remembers how your team did: a medal for the podium, and the winner after it when it wasn't you.
function myPlace(g) {
  const pl = Math.round(g.pl), of = Math.round(g.of) || pl, shared = g.win === "Delt seier" && pl === 1;
  const med = pl === 1 ? "🏆" : pl === 2 ? "🥈" : pl === 3 ? "🥉" : "";
  const txt = pl === 1 ? (shared ? "Dere delte seieren" : "Dere vant!") : `Dere ble nr. ${pl} av ${of}`;
  return `<span class="gwin gme${pl === 1 ? " gold" : ""}${med ? "" : " plain"}">${med ? `<i aria-hidden="true">${med}</i>` : ""}${txt}${pl > 1 && g.win && g.win !== "Delt seier" ? `<small>Vinner: ${esc(g.win)}</small>` : ""}</span>`;
}
// v583: back the day after, the hero remembers how the last round went: «I går: Dere vant «Julebordgolf»», one tap from its board.
function lastNight(mine, fresh) {
  const g = mine[0]; if (!g || g.st !== "done" || fresh(g) || !g.createdAt) return "";
  const day = d => new Date(new Date(d).getFullYear(), new Date(d).getMonth(), new Date(d).getDate()).getTime();
  const ago = Math.round((day(Date.now()) - day(g.createdAt)) / 864e5); if (ago < 0 || ago > 6) return "";
  const when = ago <= 1 ? "I går" : (w => w[0].toUpperCase() + w.slice(1))(new Date(g.createdAt).toLocaleDateString("nb-NO", { weekday: "long" }));
  const pl = Math.round(g.pl), of = Math.round(g.of), nm = `«${esc(g.name)}»`;
  const [med, txt] = pl === 1 ? ["🏆", g.win === "Delt seier" ? `Dere delte seieren i ${nm}` : `Dere vant ${nm}`] : pl >= 2 ? [pl === 2 ? "🥈" : pl === 3 ? "🥉" : "⛳", `Dere ble nr. ${pl}${of >= pl ? ` av ${of}` : ""} i ${nm}`] : g.win ? ["🏆", `${esc(g.win)} vant ${nm}`] : ["⛳", `Dere spilte ${nm}`];
  return `<button class="lastnight" data-open="${esc(g.id)}"><i aria-hidden="true">${med}</i><span><small>${when}</small>${txt}</span><b aria-hidden="true">→</b></button>`;
}
// v548: the «Fortsett» bar on the home screen: where your team stands tonight, and a strip of the holes with the one you're on lit.
const livePlace = g => { const p = Math.round(g.lp), of = Math.round(g.lof); if (!(p >= 1 && of > 1)) return ""; return " · " + (p === 1 ? (g.ltie ? "delt ledelse" : "dere leder") : `nr. ${p} av ${of}`); };
function resumeTrack(g) {
  const n = Math.round(g.n), h = Math.round(g.hole); if (!(n >= 2 && n <= 18 && h >= 1)) return "";
  return `<span class="rstrack" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < h - 1 ? "on" : k === h - 1 ? "now" : ""}" style="--k:${k}"></i>`).join("")}</span>`;
}
// v565: a round that is on says where you are in the list too, not just «3 hull», with a thin hole track under it.
function rowWhere(g) {
  if (g.st === "lobby") return "venter i lobbyen";
  if (g.st !== "live") return "";
  const n = Math.round(g.n), h = Math.round(g.hole);
  return g.hole === "mål" ? "dere er i mål" : n >= 1 && h >= 1 && h <= n ? `hull\u00a0${h}\u00a0av\u00a0${n}` : "";
}
function rowTrack(g) {
  if (g.st !== "live") return "";
  const n = Math.round(g.n), h = g.hole === "mål" ? n + 1 : Math.round(g.hole); if (!(n >= 2 && n <= 18 && h >= 1)) return "";
  return `<span class="gtrack" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < h - 1 ? "on" : k === h - 1 ? "now" : ""}" style="--k:${k}"></i>`).join("")}</span>`;
}
// v573: what an empty name becomes, said out loud, and a few names to tap instead of typing.
const defaultName = d => PACKS[d.pack] ? PACKS[d.pack].name((d.who || "").trim()) : (d.jul ? "Julepubgolf " : "Pubgolf ") + new Date().toLocaleDateString("nb-NO", { day: "numeric", month: "long" });
function nameIdeas(d) {
  const day = ["Søndags", "Mandags", "Tirsdags", "Onsdags", "Torsdags", "Fredags", "Lørdags"][new Date().getDay()] + "golf";
  if (PACKS[d.pack]) return [...new Set([PACKS[d.pack].name((d.who || "").trim()), day, "Vennegolf"])];
  return d.jul ? [day, "Julebordgolf", "Nissegolf"] : [day, "Vennegolf", "Kontorgolf"];
}
// v550: what a number of holes means for the evening, so a first-timer can pick 9 or 12 without guessing (about 20 minutes a bar, walk included).
function roundTime(n) {
  const h = Math.round(n * 20 / 30) / 2, t = `${Math.floor(h) || ""}${h % 1 ? "½" : ""}`;
  const kind = n <= 5 ? "En kort runde" : n <= 9 ? "En god kveld" : n <= 13 ? "En lang kveld" : "Hele natta";
  return `${kind} · ca. ${t} ${h > 1 ? "timer" : "time"}, rundt 20 min per bar`;
}
// v536: step 2 of a new round shows the plan from step 1 as slots: each bar you add fills the next one, so you can see how far you've come.
function planRow(d) {
  const c = Math.round(d.count) || 0, n = d.holes.length; if (!c) return "";
  const fresh = d.addedAt && Date.now() - d.addedAt < 700 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const txt = n >= c ? `Alle ${c} er med${n > c ? ` (+${n - c})` : ""}` : `${n} av ${c} barer`;
  return `<div class="planrow${n >= c ? " full" : ""}" role="img" aria-label="${n >= c ? txt : `${n} av ${c} barer lagt inn`}"><span class="plslots${Math.max(c, n) > 12 ? " dense" : ""}" aria-hidden="true">${Array.from({ length: Math.max(c, n) }, (_, k) => `<i class="${k < n ? "on" : ""}${k >= c ? " extra" : ""}${fresh && k === n - 1 ? " pop" : ""}">${k < n ? k + 1 : ""}</i>`).join("")}</span><small aria-hidden="true">${txt}</small></div>`;
}
// Screens sit in a row: home, then a new round, then the round itself. Going deeper slides in from the right, back from the left.
const DEPTH = { home: 0, create: 1, game: 2 };
function go(v) {
  const dir = Math.sign((DEPTH[v.name] ?? 1) - (DEPTH[view?.name] ?? 0)), first = !app.firstElementChild;
  clearSubs(); closeSheet(); stopConfetti(); document.querySelectorAll(".ceremony").forEach(e => e.remove()); view = v; data = {}; setCta("");
  if (v.name === "game") {
    try { history.replaceState(null, "", "#g-" + v.gid); } catch {}
    data.since = Date.now();
    // Streams resend the same tree on reconnects and echoes of our own writes: skip those, a full redraw costs on old phones.
    unsubs.push(backend.watch(v.gid, raw => { let sig = ""; try { sig = JSON.stringify(raw, sigRepl); } catch {} if (data.loaded && sig && sig === data.sig) return;
      // The echo of our own write: the screen already shows it through the pending overlay, so skip a full redraw.
      const same = data.loaded && !data.fromSnap && Object.keys(pending).length && effSig(v.gid, data.raw) === effSig(v.gid, raw);
      data.sig = sig; data.raw = raw; data.loaded = true; if (data.fromSnap) { data.fromSnap = false; net(true); } if (!same) onGameData(); saveSnap(v.gid, raw); }));
    // No signal in the basement: show the last known state of the round instead of a spinner. Live data replaces it the moment it arrives.
    const d = data, snap = backend.kind === "rtdb" && ls.obj(SNAP)[v.gid];
    if (snap) setTimeout(() => { if (data === d && !d.loaded) { d.raw = snap.raw; d.loaded = true; d.fromSnap = true; net(false); onGameData(); } }, navigator.onLine === false ? 0 : 2500);
  } else {
    try { history.replaceState(null, "", location.pathname + location.search); } catch {}
    if (v.name === "home" && backend.recent) unsubs.push(backend.recent(gs => { data.recent = gs; rerender(); }));
  }
  rerender(); window.scrollTo(0, 0); if (first || !dir) animateIn(); else slideIn(dir);
  if (typeof backGuard === "function") backGuard();
}
// The entrance class comes off once it has played, or every live update would replay it on the whole page.
// Once it has played, the page is "calm": live redraws no longer replay one-shot entrances (walk card, news line, code tiles).
function playIn(cls) { app.classList.remove("enter", "slr", "sll"); delete app.dataset.calm; void app.offsetWidth; app.classList.add(cls); clearTimeout(playIn.t); playIn.t = setTimeout(() => { app.classList.remove(cls); app.dataset.calm = "1"; }, 650); }
function slideIn(dir) { playIn(dir > 0 ? "slr" : "sll"); }
// A new wizard step replaces the button that had focus; land on the step's heading so keyboard and screen reader users hear where they are.
function stepFocus() { const h = app.querySelector(".hero h1"); if (!h) return; h.tabIndex = -1; h.focus({ preventScroll: true }); }
function animateIn() { playIn("enter"); }
// The last state of the rounds this phone has open, without photos, so a reload with no signal still shows something useful.
const SNAP = "pubgolf.snap";
let snapTimer = 0;
function saveSnap(gid, raw) {
  if (!raw || backend.kind !== "rtdb") return;
  clearTimeout(snapTimer); snapTimer = setTimeout(() => {
    try {
      const teams = Object.fromEntries(Object.entries(raw.teams || {}).map(([k, t]) => [k, { ...t, photo: undefined }]));
      const feed = Object.fromEntries(Object.entries(raw.feed || {}).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0)).slice(0, 30));
      const all = ls.obj(SNAP); all[gid] = { at: Date.now(), raw: clean({ ...raw, teams, feed, photos: null }) };
      ls.set(SNAP, Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 3)));
    } catch {}
  }, 2000);
}
function rerender() {
  document.body.dataset.screen = ""; // the game view sets its tab again; the big-screen board layout keys off it
  // Live snapshots re-render often; keep what someone is typing in free-text fields.
  const active = document.activeElement?.id, kept = {};
  const sel = active && document.activeElement.selectionStart;
  // Score buttons are redrawn on every tap: remember which one had focus so keyboard and switch users keep their place.
  const ae = document.activeElement, fkey = ae && app.contains(ae) && !active ? ["data-rs", "data-rch", "data-rpen", "data-rpar", "data-rteamch", "data-emo"].filter(a => ae.hasAttribute(a)).map(a => `[${a}="${CSS.escape(ae.getAttribute(a))}"]`).join("") + (ae.dataset.d ? `[data-d="${CSS.escape(ae.dataset.d)}"]` : "") : "";
  app.querySelectorAll('input[id^="in-"]:not([data-f]):not([readonly])').forEach(el => kept[el.id] = el.type === "checkbox" ? el.checked : el.value);
  ({ home: renderHome, create: renderCreate, game: renderGame })[view.name]();
  Object.entries(kept).forEach(([id, v]) => { const el = document.getElementById(id); if (!el || el.type === "range") return; el.type === "checkbox" ? el.checked = v : el.value = v; });
  if (fkey) app.querySelector(fkey)?.focus({ preventScroll: true });
  if (active && document.getElementById(active) && active.startsWith("in-")) { const el = document.getElementById(active); el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch {} }
}
// One quiet live region for screen readers: what just changed, in a few words.
function announce(text) {
  let el = document.getElementById("srlive");
  if (!el) { el = document.createElement("div"); el.id = "srlive"; el.className = "sr-only"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.appendChild(el); }
  el.textContent = ""; setTimeout(() => { el.textContent = text; }, 30);
}
const myTeamKey = gid => "pubgolf.team." + gid;
const myTeamId = gid => ls.str(myTeamKey(gid));

/* ---------- home ---------- */
// Rounds that have left the list leave nothing behind on the phone: team choice, ceremony flag and offline copy go too.
function sweepRounds() {
  try {
    const keep = new Set(mineList().map(g => g.id));
    Object.keys(localStorage).forEach(k => { const m = k.match(/^pubgolf\.(team|cer)\.(.+)$/); if (m && !keep.has(m[2])) localStorage.removeItem(k); });
    const snap = ls.obj(SNAP); if (Object.keys(snap).length) ls.set(SNAP, Object.fromEntries(Object.entries(snap).filter(([g]) => keep.has(g))));
  } catch {}
}
let swept = false;
function renderHome() {
  JUL = false; PACK = null; PACK_WHO = "";
  document.body.classList.toggle("jul", JUL);
  if (!swept) { swept = true; sweepRounds(); }
  tabsEl.hidden = true; setBar({}); setCta(`<button class="primary full" id="new">Start en ny runde</button>`);
  const mine = mineList();
  const ids = new Set(mine.map(g => g.id));
  const all = [...mine, ...(data.recent || []).filter(g => !ids.has(g.id)).map(g => ({ id: g.id, name: g.name, area: g.area, n: (g.holes || []).length, createdAt: g.createdAt, mode: g.mode }))].slice(0, 20);
  // Tonight's rounds first; older ones fold away after a few so the list stays short.
  const fresh = g => Date.now() - (g.createdAt || 0) < 16 * 3600e3;
  // Within tonight, a round that is on comes before one waiting in the lobby, and both before finished ones.
  const stOrder = g => ({ live: 0, lobby: 1 })[g.st] ?? 2;
  const tonight = all.filter(fresh).map((g, i) => [g, i]).sort((a, b) => stOrder(a[0]) - stOrder(b[0]) || a[1] - b[1]).map(x => x[0]), older = all.filter(g => !fresh(g));
  const shownOld = view.allGames || view.tidy ? older : older.slice(0, Math.max(0, 5 - tonight.length) || 2);
  const games = [...tonight, ...shownOld];
  // Back on the home screen mid-round: the round that is on tonight sits on top, one tap away.
  const recentOn = mine.filter(g => (g.st === "live" || g.st === "lobby") && Date.now() - (g.createdAt || 0) < 14 * 3600e3);
  const on = recentOn.find(g => g.st === "live" && g.hole !== "mål") || recentOn.find(g => g.st === "live") || recentOn[0]; // a round being played beats one waiting in the lobby
  app.innerHTML = `
  ${on ? `<button class="resume${typeof on.emo === "string" && on.emo ? " hasemo" : ""}" data-open="${esc(on.id)}">${typeof on.emo === "string" && on.emo ? `<span class="rsemo" aria-hidden="true">${esc(on.emo)}<span class="rsdot"></span></span>` : `<span class="rsdot" aria-hidden="true"></span>`}<span class="rstxt"><small>${on.st === "live" ? (on.hole === "mål" ? "Dere er i mål" : on.hole ? `Hull ${esc(on.hole)} av ${on.n}${livePlace(on)}` : "Runden pågår") : "Lobbyen venter"}</small><strong>${esc(on.name)}</strong>${typeof on.tn === "string" && on.tn ? `<span class="sr-only">, dere er ${esc(on.tn)}</span>` : ""}${resumeTrack(on)}</span><span class="rsgo">Fortsett <span aria-hidden="true">→</span></span></button>` : ""}
  <section class="homehero ${mine.length ? "back" : ""}">${MASCOT}
    <span class="est">${mine.length ? "Velkommen tilbake" : "Medlemmer siden i kveld"}</span>
    <h1>Pubgolf med <em>gjengen.</em></h1>
    ${lastNight(mine, fresh)}
    ${mine.length ? "" : `<p class="howline">Én bar er ett hull, hvert lag fører på sin mobil, og <b>færrest slurker vinner.</b></p>`}
  </section>
  <form class="joinbox" id="join">
    <div><span class="label">Har dere fått en kode?</span><strong>Bli med i en runde</strong></div>
    <div class="joinrow"><span class="codewrap"><input id="in-code" placeholder="KODE" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="120" aria-label="Koden til runden" aria-describedby="joinerr" autocorrect="off" enterkeyhint="go"><span class="codeticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></span><button type="submit" class="primary" aria-label="Bli med">Bli med</button></div>
    <span class="sr-only" id="joinerr"></span>
  </form>
  ${modeBanner()}
  ${(g => g ? `<button class="againcard" data-again="${esc(g.id)}"><span class="agemo" aria-hidden="true">🔁</span><span class="grow"><b>${fresh(g) ? "Én runde til?" : `Spill «${esc(g.name)}» igjen`}</b><small>${fresh(g) ? `Samme barer som «${esc(g.name)}», nye utfordringer og ny kode.` : "Samme barer, nye utfordringer og ny kode. Slå det dere fikk sist."}</small></span><span class="aggo" aria-hidden="true">→</span></button>` : "")(!on && (tonight.find(g => g.st === "done") || mine.find(g => g.st === "done" && (g.n || 0) >= 3 && Date.now() - (g.createdAt || 0) < 45 * 864e5)))}
  ${games.length ? `<div class="lbl-row"><strong>Rundene deres</strong><button class="ghost tiny" id="tidy">${view.tidy ? "Ferdig" : "Rydd i lista"}</button></div>
    <div class="stack">${games.map((g, k) => `${k === tonight.length && k > 0 ? `<span class="gsep">Tidligere</span>` : ""}
      <div class="gamerow">${view.tidy ? `<button class="xround" data-forget="${esc(g.id)}" aria-label="Fjern ${esc(g.name)} fra lista">✕</button>` : ""}<button class="list-btn" data-open="${esc(g.id)}" style="--nc:${tint(k)}">
        <span><strong>${esc(g.name)}</strong><span class="muted small">${[g.area, rowWhere(g) || (g.n || 0) + "\u00a0hull", g.mode === "teams" ? "" : "med\u00a0dommer", g.createdAt ? (fresh(g) ? "i\u00a0kveld" : nbDate(g.createdAt, NB_DM).replace(/ /g, "\u00a0")) : ""].filter(Boolean).map(esc).join(" · ").replace(/^./, c => c.toUpperCase())}</span>${rowTrack(g)}${g.st === "done" && g.pl >= 1 ? myPlace(g) : g.win ? `<span class="gwin">🏆 ${esc(g.win)}</span>` : ""}</span>
        <span class="gstat">${g.st === "live" ? `<span class="chip livechip">Pågår</span>` : g.st === "lobby" ? `<span class="chip">Lobby</span>` : g.st === "done" ? `<span class="chip donechip">Ferdig</span>` : ""}<span class="chip num codechip">${esc(g.id.toUpperCase())}</span></span>
      </button></div>`).join("")}${older.length > shownOld.length ? `<button class="ghost tiny moregames" id="moregames">Vis alle ${all.length} rundene</button>` : ""}</div>` : ""}
  <details class="sheet"><summary>Første gang? Slik spiller dere</summary>${RULES_FILM}${RULES}</details>
  ${IN_CLAUDE ? "" : `<p class="homelegal"><a href="${WEB_URL}personvern.html" target="_blank" rel="noopener">Personvern og hjelp</a> · Drikk med vett</p>`}`;
  document.getElementById("new").onclick = () => go({ name: "create" });
  // «Én runde til?» opens the finished round on the board, with the rematch button in view.
  app.querySelector("[data-again]")?.addEventListener("click", e => { buzz(); go({ name: "game", gid: e.currentTarget.dataset.again, tab: "board", again: true }); });
  document.getElementById("join").onsubmit = e => {
    e.preventDefault();
    const raw = document.getElementById("in-code").value.trim().toLowerCase();
    // v630: a pasted «Spill samme rute» link starts that route here, in the app (links on the phone open the web page)
    const rl = raw.match(/#rute-([a-z0-9]{4,12})/); if (rl) return playRoute(rl[1]);
    const c = raw.replace(/^.*#g-/, "").replace(/[^a-z0-9]/g, "");
    if (c.length < 4) { // the field itself says no: a small shake, and the empty ticks blink red
      const f = document.getElementById("join"), inp = document.getElementById("in-code"); f.classList.remove("short"); void f.offsetWidth; f.classList.add("short"); buzz(30);
      const msg = c.length ? `Mangler ${5 - c.length} ${5 - c.length === 1 ? "bokstav" : "bokstaver"}. Koden har fem.` : "Skriv inn koden dere fikk, fem bokstaver";
      toast(msg, "🤔"); inp.setAttribute("aria-invalid", "true"); document.getElementById("joinerr").textContent = msg; inp.focus(); return; }
    go({ name: "game", gid: c });
  };
  // Five small ticks under the code fill as you type, and «Bli med» nods once the code is whole.
  document.getElementById("in-code").addEventListener("input", e => {
    const v = e.target.value, n = /[#/]/.test(v) ? 0 : v.replace(/[^a-z0-9]/gi, "").length, f = e.target.closest("form");
    if (e.target.hasAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); document.getElementById("joinerr").textContent = ""; }
    f.dataset.cn = Math.min(n, 5); f.classList.toggle("typing", n > 0 && n <= 5);
    const full = n === 5; if (full && !f.classList.contains("full")) buzz(10); f.classList.toggle("full", full);
  });
  // A pasted invite link or message: pull out the code and go straight in
  document.getElementById("in-code").addEventListener("paste", e => {
    const t = (e.clipboardData || window.clipboardData)?.getData("text") || "";
    const m = t.match(/#g-([a-z0-9]{4,})/i) || t.match(/\bkode(?:n)?:?\s*([a-z0-9]{5})\b/i);
    if (!m) return;
    e.preventDefault();
    e.target.value = m[1].toUpperCase();
    buzz();
    document.getElementById("join").requestSubmit();
  });
  // Opening a round: the card lifts for a beat so the tap reads before the screen changes.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // v491: the iOS app is often closed by the phone mid-round. A cold start with a round on tonight goes straight back to it.
  if (NATIVE && !coldStart.done && on && on.st === "live" && on.hole !== "mål") { coldStart.done = true; return go({ name: "game", gid: on.id }); }
  coldStart.done = true;
  app.querySelectorAll("[data-open]").forEach(b => b.onclick = () => { if (b.classList.contains("opening")) return; b.classList.add("opening"); buzz(); setTimeout(() => go({ name: "game", gid: b.dataset.open }), calm ? 0 : 160); });
  document.getElementById("moregames")?.addEventListener("click", () => { view.allGames = true; buzz(); rerender(); });
  document.getElementById("tidy")?.addEventListener("click", () => { view.tidy = !view.tidy; rerender(); });
  // A forgotten round folds away instead of vanishing, so the list below doesn't jump.
  app.querySelectorAll("[data-forget]").forEach(b => b.onclick = () => {
    const row = b.closest(".gamerow"), id = b.dataset.forget; if (row.classList.contains("gone")) return;
    row.style.setProperty("--h", row.offsetHeight + "px"); row.classList.add("gone"); buzz();
    setTimeout(() => { ls.set(MINE, mineList().filter(x => x.id !== id)); sweepRounds(); data.recent = (data.recent || []).filter(x => x.id !== id); rerender(); }, calm ? 0 : 280);
  });
}
const RULES = `<ol class="rules emo">
      <li>Hver bar er et hull, og drikken har et par: antall slurker den skal drikkes på. Færre slurker er bedre, akkurat som i golf.</li>
      <li>Hvert lag fører slurkene sine på egen mobil, eller én dommer fører for alle.</li>
      <li>Søl, do-tur, mobilen fram eller brudd på en husregel dere har funnet på: +1.</li>
      <li>Hvert hull har en utfordring. Alle som klarer den, får −1.</li>
      <li>Lagene stemmer på kåringer, som beste lagbilde og beste lagnavn. Ta lagbildet i appen, så er dere med. Eget lag teller ikke, og vinneren får slag i trekk.</li>
      <li>Lagduell: én gang i løpet av kvelden kan laget utfordre et annet lag på et hull. Laget med færrest slurker i snitt der får −1.</li>
      <li>Laget teller snittet per spiller, så små og store lag kan spille mot hverandre. Lavest snitt mot par vinner. Er dere fire lag eller flere, får sistemann Treskjeen&nbsp;🥄.</li>
      <li>Vil noen gi seg tidlig, kan verten avslutte runden nederst på tavla.</li>
      <li>Revansj? Trykk «Revansj» på tavla: samme barer, nye utfordringer.</li>
    </ol>
    <div class="gloss" aria-label="Golfordene"><span class="label">Golfordene</span>
      <span><b>Birdie</b>1 under par</span><span><b>Eagle</b>2 under</span><span><b>Bogey</b>1 over</span><span><b>Hole in one</b>alt i én slurk</span></div>`;
// The rules as a 45-second film where the golf ball from the icon plays a round, for everyone who won't read a list.
// It lives beside index.html (made by dev/regelvideo.js), so it is left out inside claude.ai, where only the page itself is served.
const RULES_FILM = IN_CLAUDE ? "" : `<button type="button" class="rfilm" data-rfilm><img src="regler-liten.jpg" alt="" width="54" height="72"><span><strong>Se reglene som film</strong><small>45 sekunder med golfballen</small></span><i aria-hidden="true"></i></button>`;
function playRulesFilm() {
  track("regelfilm");
  const back = document.activeElement, o = document.createElement("div");
  o.className = "rfplayer"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Reglene som film");
  o.innerHTML = `<video src="regler.mp4" poster="regler.jpg" playsinline controls preload="auto"></video><button type="button" class="rfclose">Lukk</button><button type="button" class="rfagain" hidden>Se igjen</button>`;
  document.body.appendChild(o);
  const v = o.querySelector("video"), again = o.querySelector(".rfagain");
  const close = () => { v.pause(); o.remove(); document.removeEventListener("keydown", key, true); back?.focus?.(); };
  const key = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", key, true);
  o.querySelector(".rfclose").onclick = close;
  o.onclick = e => { if (e.target === o) close(); };
  v.onended = () => { again.hidden = false; again.focus(); };
  again.onclick = () => { again.hidden = true; v.currentTime = 0; v.play().catch(() => {}); };
  v.onerror = () => { close(); toast("Fikk ikke spilt av filmen nå. Reglene står under.", "📜"); };
  v.play().catch(() => {}); // the tap that opened it counts as the gesture, so it starts with sound
  o.querySelector(".rfclose").focus();
}
document.addEventListener("click", e => { if (e.target.closest?.("[data-rfilm]")) { e.preventDefault(); playRulesFilm(); } });
// Inside a round the sheet also lists tonight's awards and what each is worth, so nobody has to guess what they vote on.
function rulesSheet() {
  const aw = view.name === "game" && data.G?.meta?.awards?.length ? [...data.G.meta.awards].sort((x, y) => /bilde/i.test(y.title) - /bilde/i.test(x.title)) : []; // the team photo leads, as on the board
  openSheet(`<div class="shead"><span class="aemo">📜</span><div><h3>Reglene</h3><p class="small muted">Lest på et halvt minutt</p></div></div>${RULES_FILM}${(aws => { const [r, g] = RULES.split('<div class="gloss"'); return r + aws + '<div class="gloss"' + g; })(aw.length ? `<div class="tonightaw"><span class="label">Kåringer i kveld</span>${aw.map((a, k) => /bilde/i.test(a.title) ? `<span class="taw pic" style="--k:${k}"><i aria-hidden="true">${AWARD_EMO[a.title] || "📸"}</i><span>${esc(a.title)}<small>Ta bildet i appen. Alle stemmer, men ikke på seg selv.</small></span><b>−${+a.bonus || 0}</b></span>` : `<span class="taw" style="--k:${k}"><i aria-hidden="true">${AWARD_EMO[a.title] || "⭐"}</i>${esc(a.title)}<b>−${+a.bonus || 0}</b></span>`).join("")}</div>` : "")}`, () => {});
}
function modeBanner() {
  if (backend.kind === "wait") return "";
  if (backend.live) return readOnly ? `<p class="banner">🔒 Du kan se tavla, men ikke føre slurker. Be den som delte lenken om å invitere deg som redigerer.</p>` : "";
  return `<p class="banner">📱 Denne siden er ikke koblet til nett-synk ennå, så én mobil fører for alle (dommermodus).</p>`;
}

/* ---------- create ---------- */
let draft = null;
const PRICE_CARDS = { billig: [ICON.pint, "Billig pils", "snilt mot lommeboka"], blandet: [ICON.cocktail, "Blandet", "litt av alt"], egal: [ICON.bubbly, "Egal", "uansett pris"] };
// v585: the last step shows the route once more before it is locked in a lobby: the bars in order, how far, and a way back to change it.
function routeRecap(d) {
  const hs = d.holes || []; if (!hs.length) return "";
  const km_ = hs.filter(hasPos).length >= 2 ? routeKm(hs) : 0, ute = hs.filter(h => h.ute).length;
  const facts = [`${hs.length} ${hs.length === 1 ? "bar" : "barer"}`, km_ ? `ca. ${fmtKm(km_)} å gå` : "", ute ? `☀️ ${ute} med uteservering` : ""].filter(Boolean);
  return `<section class="recap3" aria-label="Ruta deres"><div class="lbl-row"><strong>Ruta deres</strong><button type="button" class="ghost tiny" id="recapedit">Endre ruta</button></div>
    <ol class="rcbars">${hs.map((h, k) => `<li style="--k:${k}"><b>${k + 1}</b><span>${esc(h.name)}</span>${h.ute ? `<i aria-label=", uteservering">☀️</i>` : ""}</li>`).join("")}<li class="rcend" style="--k:${hs.length}" aria-hidden="true"><b>${ICON.hole}</b><span>Mål</span></li></ol>
    <p class="small muted rcfacts">${facts.join(" · ")}</p></section>`;
}
// v584: places with outdoor seating are easy to spot: a sun chip on the bar, and a line saying how many on the route.
const uteChip = (small = "") => `<span class="chip utechip${small ? " " + small : ""}"><span aria-hidden="true">☀️</span> Uteservering</span>`;
const uteLine = holes => { const n = holes.filter(h => h.ute).length; return n ? `<p class="uteline"><span aria-hidden="true">☀️</span> ${n === holes.length ? `Alle ${n} barene har uteservering` : `${n} av ${holes.length} barer har uteservering`}. Godt for en utepils.</p>` : ""; };
const statRow = (holes, maps = true) => {
  const d = routeKm(holes), par = holes.reduce((s, h) => s + (+h.par || 0), 0);
  const known = holes.filter(hasPos).length >= 2;
  return `<div class="statrow"><div class="stat"><b>${holes.length}</b><span>barer</span></div>${known
    ? `<div class="stat"><b>${fmtKm(d)}</b><span>gåtur</span></div><div class="stat"><b>${walkMin(d)}</b><span>min å gå</span></div>`
    : `<div class="stat"><b>${par}</b><span>par totalt</span></div><div class="stat"><b>${holes.filter(h => h.challenge).length}</b><span>utfordringer</span></div>`}</div>
  ${uteLine(holes)}
  ${maps ? `<a class="btn soft" target="_blank" rel="noopener" href="${esc(mapsRoute(holes))}"><span class="bico" aria-hidden="true">${ICON.map}</span>Åpne ruta i Google Maps</a>` : ""}`;
};
// v618: theme packs. The iPhone app sells them through a small StoreKit plugin (app/partee-store); the purchase stays on the phone
// (StoreKit knows it, and «Gjenopprett kjøp» brings it back). On the website and in claude.ai they are only shown.
const PACK_KEY = "pubgolf.packs";
const packStore = () => NATIVE ? window.Capacitor?.Plugins?.ParteeStore : null;
const ownedPacks = () => { const v = ls.get(PACK_KEY, []); return Array.isArray(v) ? v.filter(k => PACKS[k]) : []; };
const owns = k => ownedPacks().includes(k);
const setOwned = ids => ls.set(PACK_KEY, Object.keys(PACKS).filter(k => ids.includes(PACKS[k].product)));
const packPrice = {};
let packsSynced = false;
async function syncPacks(force) {
  const st = packStore(); if (!st || (packsSynced && !force)) return;
  packsSynced = true;
  try { const r = await st.owned(); if (Array.isArray(r?.ids)) setOwned(r.ids); } catch {}
  try { const r = await st.products({ ids: Object.values(PACKS).map(p => p.product) }); (r?.products || []).forEach(x => { const k = Object.keys(PACKS).find(k => PACKS[k].product === x.id); if (k && x.price) packPrice[k] = x.price; }); } catch {}
  if (view.name === "create") rerender();
}
async function buyPack(k) {
  const st = packStore();
  if (!st) { toast("Pakkene kjøpes i Partee-appen på iPhone.", "📱"); return false; }
  try {
    const r = await st.buy({ id: PACKS[k].product });
    if (r?.ok) { setOwned([...ownedPacks().map(x => PACKS[x].product), PACKS[k].product]); confetti(50); toast(`${PACKS[k].title} er din. God kveld!`, PACKS[k].emo); return true; }
    if (r?.pending) toast("Kjøpet venter på godkjenning.", "⏳");
  } catch { toast("Kjøpet gikk ikke gjennom. Prøv igjen om litt.", "⚠️"); }
  return false;
}
const baseAwards = d => packAwards(d.pack, (d.who || "").trim()) || (d.jul ? DEFAULT_AWARDS.map(a => a.title === "Beste antrekk" ? { ...a, title: "Beste julegenser" } : a) : DEFAULT_AWARDS);
const packCard = (k, p, d) => { const own = owns(k), on = d.pack === k;
  return `<button class="modecard packbtn" data-pack="${k}" aria-pressed="${on}"><span class="memo" aria-hidden="true">${ICON[p.icon] || ""}</span><span class="mtxt"><strong>${esc(p.title)}${own ? "" : ` <span class="packtag">${esc(packPrice[k] || p.price)}</span>`}</strong><small>${esc(p.blurb)}</small></span></button>`; };
const packSection = d => `<div class="lbl-row"><strong>Temapakker</strong><span>${packStore() ? "Kjøpes én gang, brukes hver gang" : "Kjøpes i iPhone-appen"}</span></div>
  <div class="packs">${Object.entries(PACKS).map(([k, p]) => packCard(k, p, d)).join("")}</div>
  ${PACKS[d.pack]?.ask ? `<label class="lbl-row" for="in-who"><strong>${esc(PACKS[d.pack].ask)}</strong><span></span></label><label class="inputcard"><input id="in-who" value="${esc(d.who || "")}" placeholder="${esc(PACKS[d.pack].ph)}" maxlength="40" enterkeyhint="done"></label>` : ""}
  ${packStore() ? `<button class="ghost" id="restore" style="align-self:center">Gjenopprett kjøp</button>` : ""}`;
function bindPacks(d) {
  const $ = id => document.getElementById(id);
  const redraw = () => { d.holes = withChallenges(d.holes.map(h => h.challenge?.custom ? h : { ...h, challenge: undefined })); };
  app.querySelectorAll("[data-pack]").forEach(b => b.addEventListener("click", async () => {
    const k = b.dataset.pack;
    if (d.pack !== k && !owns(k) && !(await buyPack(k))) return;
    d.pack = d.pack === k ? null : k; PACK = d.pack;
    if (d.pack && d.jul) { d.jul = false; JUL = false; document.body.classList.remove("jul"); }
    buzz(); redraw();
    if (d.pack) toast(`${PACKS[k].title} er valgt. Utfordringene er byttet ut.`, PACKS[k].emo);
    rerender(); app.querySelector(`[data-pack="${k}"]`)?.focus({ preventScroll: true });
  }));
  $("in-who")?.addEventListener("input", e => { d.who = e.target.value; });
  $("in-who")?.addEventListener("change", e => { d.who = e.target.value; PACK_WHO = d.who.trim(); redraw(); rerender(); });
  $("restore")?.addEventListener("click", async () => {
    const st = packStore(); if (!st) return;
    try { const r = await st.restore(); if (Array.isArray(r?.ids)) setOwned(r.ids); toast(ownedPacks().length ? "Kjøpene dine er hentet." : "Fant ingen kjøp på denne Apple-ID-en.", "🧾"); } catch { toast("Fikk ikke kontakt med App Store.", "⚠️"); }
    rerender();
  });
  syncPacks();
}
function renderCreate() {
  JUL = !!draft?.jul; PACK = PACKS[draft?.pack] ? draft.pack : null; PACK_WHO = (draft?.who || "").trim();
  document.body.classList.toggle("jul", JUL);
  tabsEl.hidden = true;
  draft ||= { step: 1, name: "", area: "", count: 9, price: "blandet", ute: false, holes: [], busy: false, note: "", players: [], mode: backend.live ? "teams" : "ref" };
  const d = draft, $ = id => document.getElementById(id);
  if (!backend.live) d.mode = "ref";
  setBar({ back: () => { if (d.step > 1 && !d.busy) { d.step--; rerender(); window.scrollTo(0, 0); slideIn(-1); stepFocus(); } else { draft = d.busy ? draft : null; go({ name: "home" }); } }, title: ["Ny runde", "Ruta", "Spillemåte"][d.step - 1], step: d.step });

  if (d.step === 1) {
    setCta(`<button class="primary full" id="suggest" ${d.busy ? "disabled" : ""}>${d.busy ? `Finner barer … <span class="spinner"></span>` : "Finn ruta mi"}</button>`);
    app.innerHTML = `
    <section class="hero"><h1>Hvor skal dere <span class="hl">spille?</span></h1></section>
    <label class="inputcard">${ICON.pin}<input id="in-area" value="${esc(d.area)}" placeholder="F.eks. Løkka eller en pub" aria-label="Område" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false"></label>
    <button class="nearbtn" id="nearme" ${d.locating || d.busy ? "disabled" : ""} aria-pressed="${nearOn(d)}"><span class="nbic" aria-hidden="true"></span><span class="grow"><strong>${d.locating ? "Finner ut hvor du er …" : "Barer i nærheten"}</strong><small>${nearOn(d) ? "Ruta lages rundt der du står" : "Lag ruta ut fra der du står nå"}</small></span>${d.locating ? `<span class="spinner" aria-hidden="true"></span>` : ""}</button>
    ${(() => { // Places this phone has played before, one tap away (only while the field is empty).
      const seen = [...new Set(mineList().map(g => (g.area || "").trim()).filter(a => a && a !== HERE))].slice(0, 3);
      return seen.length && !d.area.trim() ? `<div class="areachips"><span class="small muted">Sist:</span>${seen.map(a => `<button class="camchip" data-area="${esc(a)}">📍 ${esc(a)}</button>`).join("")}</div>` : ""; })()}
    <div class="lbl-row"><strong>Antall hull</strong><span>3 til 18</span></div>
    <section class="sheet counter">
      <button id="cminus" aria-label="Færre hull" ${d.count <= 3 ? "disabled" : ""}><svg class="pm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
      <div class="mid"><div class="big num ${d.bump ? (d.bump === "dn" ? "tickdn" : "tickup") : ""}" id="countv">${d.count}</div><div class="label">hull</div></div>
      <button id="cplus" aria-label="Flere hull" ${d.count >= 18 ? "disabled" : ""}><svg class="pm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
      <div class="dash" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i class="${i < d.count ? "on" : ""}${d.bump && i === (d.bump === "dn" ? d.count : d.count - 1) ? " dpop" : ""}"></i>`).join("")}</div>
    </section>
    <p class="cntest${d.bump ? " chg" : ""}" id="cntest">${roundTime(d.count)}</p>
    <div class="lbl-row"><strong>Hvor dyrt?</strong><span></span></div>
    <div class="prices" role="group" aria-label="Hvor dyrt?">${Object.entries(PRICE_CARDS).map(([k, [e, t, sub]]) => `<button class="price" data-price="${k}" aria-pressed="${d.price === k}"><span class="emo" aria-hidden="true">${e}</span><strong>${t}</strong><small>${sub}</small></button>`).join("")}</div>
    <button class="uteopt${d.uteBump ? " bump" : ""}" id="uteopt" aria-pressed="${!!d.ute}"><span class="ueemo" aria-hidden="true">${ICON.sun}</span><span class="grow"><strong>Gjerne med uteservering</strong><small>${d.ute ? "Vi leter først etter steder der dere kan ta utepils" : "Trykk hvis dere vil sitte ute når det går"}</small></span><span class="uetog" aria-hidden="true"><i></i></span></button>
    ${d.busy ? `<section class="emptycard busycard">${MASCOT}<div><h3>Leter etter barer …</h3><p class="small busyline" id="busytxt">Teller barkrakker …</p></div></section>` : ""}
    ${d.note ? `<p class="small muted">${esc(d.note)}</p>` : ""}
    <button class="ghost" id="manual" style="align-self:center">Jeg vil legge inn barene selv</button>`;
    $("in-area").oninput = e => { d.area = e.target.value; const nb = $("nearme"), on = String(nearOn(d));
      // Only when it changes, and after the keystroke has landed, so typing is never disturbed.
      if (nb && nb.getAttribute("aria-pressed") !== on) requestAnimationFrame(() => { nb.setAttribute("aria-pressed", on); nb.querySelector("small").textContent = on === "true" ? "Ruta lages rundt der du står" : "Lag ruta ut fra der du står nå"; }); const lc = e.target.closest(".inputcard"); lc.classList.remove("nudge"); if (lc.nextElementSibling?.classList.contains("fieldhint")) lc.nextElementSibling.remove(); };
    app.querySelectorAll("[data-area]").forEach(b => b.onclick = () => { d.area = b.dataset.area; buzz(8); const ia = $("in-area"); ia.value = d.area; ia.dispatchEvent(new Event("input")); });
    $("nearme").onclick = () => nearMe();
    $("in-area").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); suggest(); } };
    d.bump = false;
    $("cminus").onclick = () => { d.count = Math.max(3, d.count - 1); d.bump = "dn"; buzz(); rerender(); announce(d.count + " hull. " + roundTime(d.count)); };
    $("cplus").onclick = () => { d.count = Math.min(18, d.count + 1); d.bump = "up"; buzz(); rerender(); announce(d.count + " hull. " + roundTime(d.count)); };
    app.querySelectorAll("[data-price]").forEach(b => b.onclick = () => { d.price = b.dataset.price; buzz(); rerender(); app.querySelector(`[data-price="${d.price}"]`)?.focus({ preventScroll: true }); });
    d.uteBump = false;
    $("uteopt").onclick = () => { d.ute = !d.ute; d.uteBump = true; buzz(); rerender(); $("uteopt")?.focus({ preventScroll: true }); announce(d.ute ? "Uteservering først" : "Uteservering er ikke et krav"); };
    $("suggest").onclick = suggest;
    $("manual").onclick = () => { d.step = 2; rerender(); slideIn(1); stepFocus(); };
    return;
  }

  if (d.step === 2) {
    // v564: the button says what «next» means. Short of the number they picked, it is «Videre med 3 av 9 barer», so nobody is surprised by a shorter night;
    // the moment the last planned bar is in, it turns into «Ser bra ut» with a small pop.
    const nH = d.holes.length, cH = d.count || 0, full = nH && (!cH || nH >= cH);
    if (full && d.fullSeen === false) d.fullAt = Date.now(); d.fullSeen = !!full; const fa = Date.now() - (d.fullAt || 0);
    setCta(`<button class="primary full${full && fa < 900 ? ` ctafull" style="--fa:-${fa}ms` : ""}" id="tonext" ${nH ? "" : "disabled"}>${!nH ? "Legg til minst én bar" : full ? "Ser bra ut" : `Videre med ${nH} av ${cH} barer`}</button>`);
    app.innerHTML = `
    <section class="hero"><h1>Ruta <span class="hl lime">deres.</span></h1><p class="muted">${d.holes.length ? "Bytt drikke, flytt eller fjern barer." : "Legg inn barene i den rekkefølgen dere går."}</p></section>
    ${planRow(d)}
    ${d.holes.length > 1 ? statRow(d.holes) : ""}
    ${d.note ? `<p class="small muted">${esc(d.note)}</p>` : ""}
    ${d.holes.length ? holeEditor(d.holes, "d") : `<section class="emptycard"><span class="big" aria-hidden="true">🍻</span><div><h3>Ingen barer ennå</h3><p class="small">${d.count ? `Dere valgte ${d.count} hull. ` : ""}Skriv inn den første baren nedenfor.</p></div></section>`}
    <form class="inputcard" id="addhole">${ICON.pin}<input id="in-newhole" placeholder="${d.count && d.holes.length < d.count ? `Bar nr. ${d.holes.length + 1}` : "Legg til en bar"}" aria-label="Navn på bar" enterkeyhint="done"><button type="submit" class="ghost">Legg til</button></form>
    ${d.holes.length > 2 ? `<button class="ghost" id="reorder" style="align-self:center">Sorter for kortest gåtur</button>` : ""}`;
    $("addhole").onsubmit = e => {
      e.preventDefault(); const n = $("in-newhole").value.trim(); if (!n) return;
      const [drink, par] = d.price === "billig" ? ["Billigste pils", 3] : DRINKS[d.holes.length % DRINKS.length];
      d.holes = withChallenges([...d.holes, { name: n.slice(0, 80), address: d.area, drink, par }]);
      d.addedAt = Date.now(); $("in-newhole").value = ""; rerender(); $("in-newhole")?.focus();
    };
    $("reorder") && ($("reorder").onclick = () => { d.holes = withChallenges(orderRoute(d.holes)); rerender(); });
    bindHoleEditor(d.holes, "d", hs => { d.holes = hs; rerender(); });
    $("tonext").onclick = () => { d.step = 3; d.awSeen = false; rerender(); window.scrollTo(0, 0); slideIn(1); stepFocus(); };
    return;
  }

  const teams = [...new Set(d.players.map(p => p.team).filter(Boolean))];
  const ref = d.mode === "ref";
  setCta(`<button class="primary full" id="start">${ref ? "Start runden" : "Åpne lobbyen"}</button>`);
  app.innerHTML = `
  <section class="hero"><h1>Hvem <span class="hl coral">fører?</span></h1></section>
  <div class="modes" role="group" aria-label="Hvem fører?">
    <button class="modecard" data-mode="teams" aria-pressed="${!ref}" ${backend.live ? "" : "disabled"}>
      <span class="memo" aria-hidden="true">${ICON.phone}</span><span class="mtxt"><strong>Hvert lag på sin mobil</strong><small>${backend.live ? "Lagene blir med via kode og fører selv. Alle ser tavla live." : "Trenger nett-synk. Se veiledningen for å skru den på."}</small></span>
      ${backend.live ? `<span class="rec">Anbefalt</span>` : ""}
    </button>
    <button class="modecard" data-mode="ref" aria-pressed="${ref}">
      <span class="memo" aria-hidden="true">${ICON.clipboard}</span><span class="mtxt"><strong>Én dommer fører alt</strong><small>Én mobil holder styr på alle. Ingen andre trenger appen.</small></span>
    </button>
  </div>
  <div class="lbl-row"><strong>Navn på kvelden</strong><span>Valgfritt</span></div>
  <label class="inputcard"><input id="in-name" value="${esc(d.name)}" placeholder="${esc(defaultName(d))}" aria-label="Navn på kvelden" aria-describedby="nameideas"></label>
  <div class="nameideas${d.name.trim() ? " gone" : ""}" id="nameideas"><span class="small muted">Står det tomt, heter den «${esc(defaultName(d))}». Eller ta en:</span><span class="nichips">${nameIdeas(d).map((n, k) => `<button class="camchip" data-nidea="${esc(n)}" style="--k:${k}">${esc(n)}</button>`).join("")}</span></div>
  <button class="modecard julbtn" id="jul" aria-pressed="${!!d.jul}"><span class="memo" aria-hidden="true">${ICON.tree}</span><span class="mtxt"><strong>Julemodus</strong><small>Juleutfordringer og konfetti i rødt og grønt.</small></span><span class="sw" aria-hidden="true"><i></i></span></button>
  ${packSection(d)}
  ${(aws => `<div class="lbl-row"><strong>Kveldens kåringer</strong><span>${ref ? "Dommeren kårer" : "Lagene stemmer"}</span></div>
  <section class="sheet awprev${d.awSeen ? "" : " in"}"><div class="awpchips">${[...aws].sort((x, y) => /bilde/i.test(y.title) - /bilde/i.test(x.title)).map((a, k) => /bilde/i.test(a.title) ? `<span class="awp pic" style="--k:${k}"><b aria-hidden="true">${AWARD_EMO[a.title] || "⭐"}</b><span>${esc(a.title)}<small class="awfix">Alltid med</small></span><i>−${a.bonus}</i></span>`
      : (off => `<button type="button" class="awp${off ? " off" : ""}" data-awt="${esc(a.title)}" aria-pressed="${!off}" style="--k:${k}"><em class="awck" aria-hidden="true">${off ? "" : "✓"}</em><b aria-hidden="true">${AWARD_EMO[a.title] || "⭐"}</b><span>${esc(a.title)}</span><i>${off ? "av" : "−" + a.bonus}</i></button>`)((d.awOff || []).includes(a.title))).join("")}</div>
    <p class="small muted">${ref ? "Lagbildet er alltid med. Vinnerne får slag i trekk." : "Lagbildet er alltid med. Lagene stemmer på de andres bilder."} Resten slår du av og på. Flere kan legges til underveis.</p></section>`)(baseAwards(d))}
  ${ref ? `
  <div class="lbl-row"><strong>Spillere og lag</strong><span>${d.players.length ? d.players.length + " med" : "Kan legges til senere"}</span></div>
  ${d.players.length ? `<div class="teams">${(tl => (emos => tl.map((t, k) => `
    <section class="teamcard" style="--nc:${tint(k)}">
      <div class="teamhead"><span class="badge">${emos[k]}</span><strong>${t ? esc(t) : "Uten lag"}</strong><span class="muted small">${(c => c + (c === 1 ? " spiller" : " spillere"))(d.players.filter(p => p.team === t).length)}</span></div>
      <div class="row" style="gap:6px">${d.players.map((p, i) => p.team === t ? `<button class="pen" data-rmp="${i}" aria-label="Fjern ${esc(p.name)}">${esc(p.name)} <span aria-hidden="true">✕</span></button>` : "").join("")}</div></section>`).join(""))(teamEmojis(tl)))(teams.concat(d.players.some(p => !p.team) ? [""] : []))}</div>` : ""}
  <form class="sheet" id="addp" style="gap:10px">
    <input id="in-pname" value="${esc(d.pnameDraft || "")}" placeholder="Navn" aria-label="Navn" enterkeyhint="done">
    <div class="row" style="flex-wrap:nowrap;gap:8px"><input id="in-pteam" placeholder="Lagnavn" aria-label="Lagnavn" list="teamlist" value="${esc(d.teamDraft ?? teams[teams.length - 1] ?? "")}">
      <button type="button" class="soft" id="dice" aria-label="Foreslå lagnavn" style="flex:0 0 52px;padding:0"><span class="bico" aria-hidden="true">${ICON.dice}</span></button></div>
    <datalist id="teamlist">${teams.map(t => `<option value="${esc(t)}">`).join("")}</datalist>
    ${teams.length ? `<div class="row" style="gap:6px"><span class="small muted">Velg lag:</span>${teams.map(t => `<button type="button" class="pen" data-team="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}
    <button type="submit" class="soft">Legg til spiller</button>
  </form>` : `
  <p class="howlobby small muted">I lobbyen får du en kode å vise fram. Lagene blir med på hver sin mobil, og du starter når alle er klare.</p>`}
  ${routeRecap(d)}`;
  $("recapedit") && ($("recapedit").onclick = () => { d.step = 2; buzz(); rerender(); window.scrollTo(0, 0); slideIn(-1); stepFocus(); });
  d.awSeen = true;
  app.querySelectorAll("[data-awt]").forEach(b => b.onclick = () => { const t = b.dataset.awt, off = new Set(d.awOff || []); off.has(t) ? off.delete(t) : off.add(t); d.awOff = [...off]; buzz(8);
    const on = !off.has(t); b.classList.toggle("off", !on); b.setAttribute("aria-pressed", on); b.querySelector("i").textContent = on ? "−" + (baseAwards(d).find(a => a.title === t)?.bonus || 1) : "av"; b.classList.remove("flip"); void b.offsetWidth; b.classList.add("flip"); });
  $("in-name").oninput = e => { d.name = e.target.value; $("nameideas")?.classList.toggle("gone", !!d.name.trim()); };
  app.querySelectorAll("[data-nidea]").forEach(b => b.onclick = () => { d.name = b.dataset.nidea; const i = $("in-name"); i.value = d.name; i.classList.remove("namein"); void i.offsetWidth; i.classList.add("namein"); $("nameideas")?.classList.add("gone"); buzz(10); });
  app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { if (b.disabled) return; d.mode = b.dataset.mode; d.modeTouched = true; buzz(); rerender(); app.querySelector(`[data-mode="${d.mode}"]`)?.focus({ preventScroll: true }); });
  if (ref) {
    $("in-pteam").oninput = e => d.teamDraft = e.target.value;
    $("in-pname").oninput = e => d.pnameDraft = e.target.value;
    $("dice").onclick = () => { const used = new Set(teams); d.teamDraft = pick(TEAM_NAMES.filter(t => !used.has(t))); $("in-pteam").value = d.teamDraft; buzz(); };
    app.querySelectorAll("[data-team]").forEach(b => b.onclick = () => { d.teamDraft = b.dataset.team; $("in-pteam").value = d.teamDraft; });
    $("addp").onsubmit = e => {
      e.preventDefault(); const name = $("in-pname").value.trim().slice(0, 30); if (!name) return;
      d.players = [...d.players, { name, team: $("in-pteam").value.trim().slice(0, 24) }];
      $("in-pname").value = ""; d.pnameDraft = ""; rerender(); $("in-pname")?.focus();
    };
    app.querySelectorAll("[data-rmp]").forEach(b => b.onclick = () => { d.players = d.players.filter((_, i) => i !== +b.dataset.rmp); rerender(); });
  }
  bindPacks(d);
  $("jul")?.addEventListener("click", () => {
    d.jul = !d.jul; JUL = d.jul; document.body.classList.toggle("jul", JUL); buzz();
    if (d.jul && d.pack) { d.pack = null; PACK = null; }
    // Redraw the drawn challenges in the new spirit; ones the host wrote stay.
    d.holes = withChallenges(d.holes.map(h => h.challenge?.custom ? h : { ...h, challenge: undefined }));
    if (d.jul) { confetti(60); toast("Julemodus er på. Utfordringene er byttet ut.", "🎄"); }
    rerender(); $("jul")?.focus({ preventScroll: true });
  });
  $("start").onclick = async () => {
    if (readOnly) return toast("Du har bare lesetilgang.", "🔒");
    if (!d.holes.length) { d.step = 2; return rerender(); }
    let gid = gameCode();
    for (let k = 0; k < 3 && backend.exists && await backend.exists(gid); k++) gid = gameCode();
    const meta = { name: d.name.trim() || defaultName(d), area: d.area.trim(), price: d.price, holes: withChallenges(d.holes), current: 0, createdAt: Date.now(), awards: baseAwards(d).filter(a => /bilde/i.test(a.title) || !(d.awOff || []).includes(a.title)).map(a => ({ ...a, winner: "" })), mode: d.mode, status: d.mode === "teams" ? "lobby" : "live", ...(d.jul ? { jul: true } : {}), ...(d.pack && PACKS[d.pack] ? { pack: d.pack, ...((d.who || "").trim() ? { packWho: d.who.trim().slice(0, 40) } : {}) } : {}), ...(d.mode === "teams" ? {} : { startedAt: Date.now() }), host: DEV, ...(d.prev ? { prev: d.prev } : {}) };
    put(gid, "", meta); remember(gid, meta); track("runde_laget"); track("runde_laget_" + (meta.mode || "ref")); if (d.from) track("revansj"); TRACK.area(meta.area); track(`hull_${meta.holes.length}`); if (meta.pack) track("pakke_" + meta.pack);
    // A rematch leaves a signpost in the old round, so everyone on the finished board can follow.
    if (d.from) feedPost(d.from, `Revansj! Ny runde med samme barer, kode ${gid.toUpperCase()}`, "🔁", { kind: "rematch", next: gid });
    if (ref) d.players.forEach((p, k) => put(gid, "players/" + uid(8), { name: p.name, team: p.team, scores: {}, pen: {}, ch: {}, joinedAt: Date.now() + k }));
    draft = null; go({ name: "game", gid, tab: ref ? (d.players.length ? "ref" : "players") : undefined, jd: ref ? undefined : d.jd });
  };
}

// v623: «Barer i nærheten». The phone's position replaces the typed area; editing the field turns it off again.
const HERE = "Der jeg står";
const nearOn = d => !!d?.near && d.area.trim() === d.near.label;
function areaHint(msg) {
  const ia = document.getElementById("in-area"); if (!ia) return; ia.focus({ preventScroll: true }); const lc = ia.closest(".inputcard");
  // The toast would sit on top of the very field it points at, so the hint goes right under it.
  const old = lc.parentElement.querySelector(".fieldhint"); if (old) old.remove();
  lc.insertAdjacentHTML("afterend", `<p class="fieldhint" role="alert">${esc(msg)}</p>`); lc.classList.remove("nudge"); void lc.offsetWidth; lc.classList.add("nudge");
}
async function nearMe() {
  const d = draft; if (!d || d.locating || d.busy) return;
  // In the iOS app the native plugin asks, so people get iOS's own question once, not a second one from the web view
  // that names «localhost». On the web the browser asks.
  const geo = NATIVE && window.Capacitor?.Plugins?.Geolocation;
  if (!geo && !navigator.geolocation) return areaHint("Mobilen deler ikke posisjonen her. Skriv inn området i stedet.");
  d.locating = true; d.note = ""; rerender();
  const opts = { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 };
  let pos;
  try {
    pos = await Promise.race([
      geo ? geo.getCurrentPosition(opts).catch(e => { throw { code: /0003|0008|denied|restricted/i.test((e?.code || "") + " " + (e?.message || "")) ? 1 : 2 }; })
        : new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, opts)),
      new Promise((_, no) => setTimeout(() => no({ code: 3 }), 30000)),
    ]);
  } catch (e) {
    d.locating = false; rerender();
    return areaHint(e?.code === 1 ? "Partee får ikke se hvor du er. Slå på posisjon under Innstillinger › Partee, eller skriv inn området." : "Fant ikke ut hvor du er akkurat nå. Prøv igjen, eller skriv inn området.");
  }
  // Rounded to about 100 m before it leaves the phone: enough to find the bars around you, not your doorstep.
  const c = { lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3) };
  const name = await placeName(c);
  if (draft !== d) return;
  d.near = { ...c, label: name || HERE }; d.area = d.near.label; d.locating = false;
  const ia = document.getElementById("in-area"); if (ia) ia.value = d.area;
  track("naerheten");
  suggest();
}
async function suggest() {
  const d = draft;
  if (!d.area.trim()) return areaHint("Skriv inn en bydel eller en startpub, eller trykk «Barer i nærheten».");
  const sample = IN_CLAUDE ? await window.claude.use("sample").catch(() => null) : null;
  d.busy = true; d.note = ""; rerender(); document.querySelector(".busycard")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  const lines = ["Teller barkrakker …", "Sjekker pilsprisen …", "Måler gåavstand …", "Finner beste skummet …", "Spør bartenderen …"];
  let li = 0; const ticker = setInterval(() => { const el = document.getElementById("busytxt"); if (el) el.textContent = lines[++li % lines.length]; }, 1400);
  try {
    // Near you: real bars around the phone's position. Claude is only the stand-in where the map servers can't be reached.
    const res = sample && !nearOn(d) ? await claudeSuggest(sample, d)
      : await osmSuggest(d).catch(e => { if (sample && nearOn(d)) return claudeSuggest(sample, { ...d, area: `${d.near.label === HERE ? "" : d.near.label + ", "}near latitude ${d.near.lat}, longitude ${d.near.lon}` }); throw e; });
    if (!res.pubs.length) d.note = res.empty || "Fant ingen barer der. Prøv et mer kjent område, eller legg inn barene selv.";
    else { d.holes = withDrinks(orderRoute(res.pubs), d.price); d.step = 2; window.scrollTo(0, 0); d.note = res.note; }
  } catch (e) {
    d.note = e?.code === "rate_limited" ? "For mange forespørsler nå. Vent litt og prøv igjen." : e?.code === "not_granted" ? "Forslag er slått av for denne siden. Legg til barer selv." : e?.code === "noplace" ? "Fant ikke det stedet. Prøv f.eks. «Grünerløkka, Oslo», eller trykk «Barer i nærheten»." : "Fikk ikke kontakt med kartet akkurat nå. Sjekk nettet og prøv igjen, eller legg inn barene selv.";
  }
  clearInterval(ticker); d.busy = false; rerender(); if (d.step === 2) { slideIn(1); stepFocus(); }
}
async function claudeSuggest(sample, d) {
  const priceRule = {
    billig: "Every place MUST be known for cheap beer: a 0.5 l pilsner at the low end of local prices (in Norway roughly under 90 NOK). Prefer brune puber, student bars and budget pubs.",
    blandet: "Mix price levels: about half should be cheap-pint pubs, the rest nicer bars, cocktail bars or craft beer places.",
    egal: "Price does not matter; choose the places that make the best, most walkable route.",
  }[d.price];
  const prompt = `You plan pub golf routes. List exactly ${d.count} real pubs or bars in or right next to "${d.area}".
Rules:
- Only places you are confident exist and are open in the evening. Never invent a place. If you know fewer, return fewer.
- Keep them walkable: all within roughly 1.5 km of each other, ideally on a natural walking loop or line.
- ${priceRule}
- lat/lon: your best coordinates for the venue (5 decimals).
- pils: your rough estimate of the price of a 0.5 l pilsner in local currency as a number, or null if unknown.
- drink: what the players should order at THIS venue, in Norwegian bokmål, max 4 words. Pick what makes sense there: its cheapest beer if it is known for cheap pints, its signature drink, house shot, cider or craft beer if that is what the place is known for. No alcohol-free drinks. ${d.price === "billig" ? "With the cheap-beer rule, this is the cheapest beer at the venue." : "Vary the drinks across the route."}
- why: max 8 words in Norwegian bokmål on why that drink here (e.g. "Billigste pilsen på Løkka").
- par: sips needed for that drink: 0.5 l beer or cider 3, 0.4 l beer 2, glass of wine or cocktail 2, shot 1.
- note: max 8 words in Norwegian bokmål about the place.
- ute: true only if you are confident the place has outdoor seating (a terrace, sidewalk tables or a beer garden), otherwise false.${d.ute ? "\n- The group wants outdoor seating: prefer places with a terrace or beer garden, and let at least half have one if the area allows." : ""}
Return only JSON: {"pubs":[{"name":"","address":"","lat":0,"lon":0,"pils":null,"drink":"","why":"","par":3,"note":"","ute":false}],"comment":"one short Norwegian sentence about the route"}`;
  const res = await sample.json(prompt, { modelTier: "default" });
  const num = v => v !== null && v !== "" && Number.isFinite(+v) ? +v : undefined;
  const pubs = (res?.pubs || []).filter(p => p && p.name).map(p => ({
    name: String(p.name).slice(0, 80), address: String(p.address || "").slice(0, 120),
    lat: num(p.lat), lon: num(p.lon), pils: num(p.pils) && Math.round(+p.pils), note: String(p.note || "").slice(0, 80),
    drink: String(p.drink || "").slice(0, 40), why: String(p.why || "").slice(0, 80),
    par: num(p.par) && Math.min(6, Math.max(1, Math.round(+p.par))),
    ...(p.ute === true ? { ute: true } : {}),
  }));
  return { pubs, note: (res?.comment ? res.comment + " " : "") + "Forslagene kommer fra Claude. Sjekk i kartet at stedene finnes og er åpne.", empty: "Fant ingen barer med sikre treff der. Prøv et mer kjent område, eller legg inn barene selv." };
}
// v584: OpenStreetMap says outright when a place has outdoor seating; a beer garden always does.
const osmUte = t => t.outdoor_seating === "yes" || t.amenity === "biergarten" || t.beer_garden === "yes";
// v623: every map call gives up in time and tries the next server, so «Finn ruta» can never spin forever. Overpass-api.de
// is often busy or slow; two public mirrors serve the same data. Nominatim finds the place, Photon is its stand-in.
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
async function getJson(url, opt = {}, ms = 9000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: ac.signal }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
// The servers are asked one after another, a second and a half apart, and the first proper answer wins: a busy main
// server (on a bad evening it answers «at capacity» after 20 s) costs a moment, not the evening.
function overpass(q, ms = 6000) {
  const opt = { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } };
  return new Promise((ok, no) => {
    let next = 0, failed = 0, done = false, timer, empty = null;
    const launch = () => {
      clearTimeout(timer);
      if (done || next >= OVERPASS.length) return;
      const u = OVERPASS[next++];
      timer = setTimeout(launch, 1500);
      getJson(u, opt, ms).then(res => {
        if (!Array.isArray(res?.elements)) throw new Error("bad");
        // An empty answer may be a mirror that lags behind; it only counts when nobody else has more.
        if (!res.elements.length) { empty ||= res; throw new Error("empty"); }
        if (!done) { done = true; clearTimeout(timer); ok(res); }
      })
        // a server that fails at once hands over to the next without waiting
        .catch(e => { if (done) return; if (++failed === OVERPASS.length) { done = true; empty ? ok(empty) : no(e); } else launch(); });
    };
    launch();
  });
}
// Last resort when every Overpass server is down: Nominatim also knows the pubs and bars, one kind per call, inside a box.
async function nominatimBars(c, r) {
  const dLat = r / 111320, dLon = r / (111320 * Math.cos(c.lat * Math.PI / 180));
  const box = [c.lon - dLon, c.lat + dLat, c.lon + dLon, c.lat - dLat].map(v => v.toFixed(5)).join(",");
  const els = [];
  for (const kind of ["pub", "bar", "biergarten"]) {
    if (kind !== "pub") await new Promise(r => setTimeout(r, 1000)); // Nominatim allows one call a second
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&addressdetails=1&extratags=1&bounded=1&viewbox=${box}&amenity=${kind}`;
    try {
      const l = await getJson(url, {}, 7000).catch(async () => { await new Promise(r => setTimeout(r, 1500)); return getJson(url, {}, 7000); }); // one more try: a busy Nominatim often answers the second time
      for (const e of Array.isArray(l) ? l : []) if (e.name) els.push({ lat: +e.lat, lon: +e.lon, tags: { ...(e.extratags || {}), name: e.name, amenity: e.type === "biergarten" || e.type === "bar" || e.type === "pub" ? e.type : kind, "addr:street": e.address?.road, "addr:housenumber": e.address?.house_number } });
    } catch {}
  }
  return els;
}
// Named pubs, bars and beer gardens within r metres of c, from whichever server answers.
async function barsAround(c, r, ms, min = 3) {
  const q = `[out:json][timeout:12];nwr["amenity"~"^(pub|bar|biergarten)$"]["name"](around:${r},${c.lat},${c.lon});out center tags 400;`;
  const op = overpass(q, ms).then(res => res.elements, () => null);
  // A healthy Overpass answers in a second or two. If it hasn't after 2,5 s, Nominatim is asked too, and whichever
  // has enough bars first wins; with too few from both, both lists are used.
  const quick = await Promise.race([op, new Promise(ok => setTimeout(() => ok(undefined), 2500))]);
  if (quick && quick.length >= min) return quick;
  const nb = nominatimBars(c, r);
  const good = await Promise.race([op.then(e => e && e.length >= min ? e : nb.then(() => null)), nb.then(e => e.length >= min ? e : op.then(() => null))]);
  if (good) return good;
  const [a, more] = await Promise.all([op, nb]);
  // Nothing from anyone, with no server answering, is a network problem.
  if (!a && !more.length) { const e = new Error("net"); e.code = "net"; throw e; }
  return [...(a || []), ...more];
}
// What people call a place is not always what the map calls it: «Løkka» on its own is a farm in Kristiansund.
const AREA_ALIAS = { "løkka": "Grünerløkka, Oslo", "grünern": "Grünerløkka, Oslo", "grunerlokka": "Grünerløkka, Oslo", "majo": "Majorstuen, Oslo", "frogner": "Frogner, Oslo", "tøyen": "Tøyen, Oslo", "grønland": "Grønland, Oslo", "sentrum": "Oslo", "byen": "Oslo", "solsiden": "Solsiden, Trondheim", "bakklandet": "Bakklandet, Trondheim" };
// A town's name finds the town itself, not the municipality around it (Drammen municipality's middle is 5 km from the
// bars), and «X sentrum» means the middle of X, not a shopping centre called Sentrum.
const PLACE_TYPES = ["city", "town", "suburb", "quarter", "neighbourhood", "borough", "village", "square"];
function bestHit(list, cat, type, imp) {
  const places = list.filter(x => cat(x) === "place" && PLACE_TYPES.includes(type(x)));
  if (places.length) return places.sort((a, b) => imp(b) - imp(a))[0];
  return list.find(x => cat(x) !== "boundary") || list[0];
}
async function geocode(area) {
  area = AREA_ALIAS[area.toLowerCase().replace(/\s+/g, " ").trim()] || area;
  area = area.replace(/\s+(sentrum|centrum|center|city)$/i, "").trim() || area;
  let none = false;
  try {
    const g = await getJson("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=nb&q=" + encodeURIComponent(area), {}, 7000);
    if (g?.length) { const h = bestHit(g, x => x.category, x => x.type, x => +x.importance || 0); return { lat: +h.lat, lon: +h.lon }; }
    none = Array.isArray(g);
  } catch {}
  try {
    const p = await getJson("https://photon.komoot.io/api/?limit=6&lat=59.91&lon=10.75&q=" + encodeURIComponent(area), {}, 7000);
    const l = p?.features || [];
    if (l.length) { const h = bestHit(l, f => f.properties?.osm_key, f => f.properties?.osm_value, (f, k) => -l.indexOf(f)); const [lon, lat] = h.geometry.coordinates; return { lat: +lat, lon: +lon }; }
    none = true;
  } catch {}
  const e = new Error(none ? "noplace" : "net"); e.code = none ? "noplace" : "net"; throw e;
}
// v623: the name of the part of town you stand in, for the round's title. Nothing if the server does not answer quickly.
async function placeName(c) {
  try { const r = await getJson(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=nb&lat=${c.lat}&lon=${c.lon}`, {}, 5000); const a = r?.address || {}, city = a.city || a.town || a.village || "", part = a.neighbourhood || a.quarter || a.suburb || a.city_district || "";
    return /^(sentrum|centrum|city)$/i.test(part) && city ? city + " sentrum" : part || city; } catch { return ""; }
}
// Outside claude.ai: real bars from OpenStreetMap, nearest first, drinks that fit the kind of place.
async function osmSuggest(d) {
  const c = nearOn(d) ? { lat: d.near.lat, lon: d.near.lon } : await geocode(d.area.trim());
  let els = [];
  for (const r of [1000, 2200]) {
    try { els = await barsAround(c, r); } catch (e) { if (!els.length) throw e; break; } // the wider search failing keeps what the first found
    if (els.length >= d.count) break;
  }
  const seen = new Set();
  const all = els.map(e => ({ t: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }))
    .filter(e => e.t.name && !/:\/\/|^www\./i.test(e.t.name) && Number.isFinite(e.lat) && !seen.has(e.t.name.toLowerCase()) && seen.add(e.t.name.toLowerCase()))
    .map(e => ({ ...e, ute: osmUte(e.t) }))
    .map(e => ({ ...e, dist: km(c, e) * (d.price === "billig" && e.t.amenity === "bar" ? 1.7 : d.price === "egal" && e.t.amenity === "bar" ? .9 : 1) * (d.ute && e.ute ? .55 : 1) }))
    .sort((a, b) => a.dist - b.dist).slice(0, d.count);
  let bi = 0;
  const pubs = all.map(e => {
    const kind = e.t.amenity === "bar" ? "bar" : "pub";
    let drink, par, why;
    if (d.price === "billig") [drink, par, why] = ["Billigste pils", 3, "Spør etter husets billigste"];
    else if (kind === "pub") [drink, par, why] = e.t.microbrewery === "yes" || e.t.craft_beer === "yes" ? ["Husets IPA", 3, "Stedet brygger selv"] : ["Pils 0,5", 3, "Klassisk pubstopp"];
    else [drink, par, why] = [["Husets drink", 2, "Barer er best på drinker"], ["Shot", 1, "En rask en på baren"], ["Vin, glass", 2, "Litt finere stopp"]][bi++ % 3];
    return { name: String(e.t.name).slice(0, 80), address: [e.t["addr:street"], e.t["addr:housenumber"]].filter(Boolean).join(" ").slice(0, 120), lat: +e.lat.toFixed(5), lon: +e.lon.toFixed(5), drink, par, why, note: { pub: "Pub", bar: "Bar", biergarten: "Ølhage" }[e.t.amenity] || "", ...(e.ute ? { ute: true } : {}) };
  });
  return { pubs, note: "Barene er hentet fra OpenStreetMap. Drikken er et forslag, bytt fritt." };
}

/* ---------- hole list (shared by create + route tab) ---------- */
const PINT = `<svg class="pint" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 4.5h8l-1 9.5h-6z" fill="#ffcf3a" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M3 5c-.6-2 1.4-3 2.6-2.2C6.4 1.4 9 1.4 9.8 2.8c1.4-.7 3 .3 2.4 2.2z" fill="#fff" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const orderBlock = h => `<div class="order"><span class="label">${PINT}Drikk her</span><strong>${esc(h.drink)} · par ${h.par}</strong>${h.why ? `<span>${esc(h.why)}</span>` : ""}</div>`;
const challengeBlock = (h, extra = "", cls = "") => h.challenge ? `<div class="challenge ${cls}"><span class="label">${h.challenge.custom ? "Egen utfordring" : "Utfordring"} ${h.challenge.type === "vei" ? "på veien videre" : "på baren"}</span><span>${esc(h.challenge.text)}</span>${extra}</div>` : "";
function holeEditor(holes, ns, current = -1) {
  return `<div class="notes">${holes.map((h, i) => `
    ${i > 0 && hasPos(h) && hasPos(holes[i - 1]) ? `<div class="walk">${fmtKm(km(holes[i - 1], h))} · ${walkMin(km(holes[i - 1], h))} min å gå</div>` : ""}
    <div class="note hole ${i === current ? "current" : ""} ${i < current ? "done" : ""}" style="${pinStyle(i)}">
      ${i < current ? checkMark(ns + view.gid + i) : ""}
      <span class="no">${i + 1}</span>
      <div class="body">
        <span class="name"><span class="nm${longWord(h.name) >= 13 ? " longname" : ""}">${esc(h.name)}</span><a class="btn ghost namemap" target="_blank" rel="noopener" href="${esc(mapsSearch(h))}" aria-label="Vis ${esc(h.name)} på kartet">Kart ↗</a></span>
        ${h.pils || h.note || h.ute ? `<div class="row small muted" style="gap:6px">
          ${h.ute ? uteChip() : ""}${h.pils ? `<span class="chip">Pils ca. ${h.pils} kr</span>` : ""}${h.note ? `<span>${esc(h.note)}</span>` : ""}
        </div>` : ""}
        ${orderBlock(h)}
        ${challengeBlock(h)}
        ${view.editing?.has(ns + i) ? `<div class="edit">
          <label class="field small">Drikke<input id="in-${ns}-drink-${i}" data-f="drink" data-i="${i}" value="${esc(h.drink)}"></label>
          <label class="field small">Par<select id="in-${ns}-par-${i}" data-f="par" data-i="${i}">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === +h.par ? "selected" : ""}>${n}</option>`).join("")}</select></label>
          <label class="field small chfield">Egen utfordring<textarea id="in-${ns}-chtext-${i}" data-f="chtext" data-i="${i}" rows="2" maxlength="140" placeholder="Skriv deres egen, f.eks. «Skål med bartenderen»">${h.challenge?.custom ? esc(h.challenge.text) : ""}</textarea></label>
          ${i < holes.length - 1 ? `<label class="field small chfield">Når<select id="in-${ns}-chtype-${i}" data-f="chtype" data-i="${i}"><option value="bar" ${h.challenge?.type !== "vei" ? "selected" : ""}>På baren</option><option value="vei" ${h.challenge?.type === "vei" ? "selected" : ""}>På veien videre</option></select></label>` : ""}
          <label class="utefield"><input type="checkbox" id="in-${ns}-ute-${i}" data-f="ute" data-i="${i}" ${h.ute ? "checked" : ""}> <span>☀️ Har uteservering</span></label>
          <button class="ghost wide" data-rm="${i}" style="color:var(--over)">Fjern denne baren</button>
        </div>` : ""}
        <div class="tools">
          <button class="ghost" data-mv="-1" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Flytt ${esc(h.name)} opp">↑</button>
          <button class="ghost" data-mv="1" data-i="${i}" ${i === holes.length - 1 ? "disabled" : ""} aria-label="Flytt ${esc(h.name)} ned">↓</button>
          <button class="ghost${view.editing?.has(ns + i) ? " editdone" : ""}" data-edit="${ns + i}" aria-label="${view.editing?.has(ns + i) ? "Ferdig med" : "Endre"} ${esc(h.name)}">${view.editing?.has(ns + i) ? "✓ Ferdig" : "Endre"}</button>
          <button class="ghost" data-reroll="${i}" aria-label="Ny utfordring på ${esc(h.name)}"><span class="bico" aria-hidden="true">${ICON.dice}</span>Ny</button>
          ${view.editing?.has(ns + i) ? "" : `<button class="ghost" data-own="${ns + i}" data-i="${i}" aria-label="Skriv egen utfordring på ${esc(h.name)}"><span class="bico" aria-hidden="true">${ICON.pen}</span>Egen</button>`}
        </div>
      </div>
    </div>`).join("")}</div>`;
}
// A challenge they wrote themselves gets written onto the card, with a small stamp, so it's clear it stuck.
function inkChallenge(i) { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; requestAnimationFrame(() => { const el = app.querySelectorAll(".note.hole")[i]?.querySelector(".challenge"); if (!el) return; el.classList.remove("inked"); void el.offsetWidth; el.classList.add("inked"); buzz(20); setTimeout(() => el.classList.remove("inked"), 1400); }); }
// After a reroll or a move, point at the card that changed so the eye can follow it.
function flashHole(i, cls) { requestAnimationFrame(() => { const el = app.querySelectorAll(".note.hole")[i]; if (!el) return; el.classList.remove("flash", "dealt"); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 700); }); }
function bindHoleEditor(holes, ns, commit) {
  app.querySelectorAll(`[id^="in-${ns}-"]`).forEach(el => el.onchange = () => {
    const hs = holes.map(h => ({ ...h })); const i = +el.dataset.i;
    const f = el.dataset.f;
    if (f === "chtext") {
      const text = el.value.replace(/\s+/g, " ").trim().slice(0, 140);
      if (text) { hs[i].challenge = { type: i === hs.length - 1 ? "bar" : hs[i].challenge?.type || "bar", text, custom: true }; commit(hs); return inkChallenge(i); }
      else if (hs[i].challenge?.custom) { delete hs[i].challenge; return commit(withChallenges(hs)); }
      else return;
    } else if (f === "chtype") hs[i].challenge = { ...(hs[i].challenge || { text: "" }), type: el.value };
    else if (f === "ute") { if (el.checked) hs[i].ute = true; else delete hs[i].ute; }
    else { hs[i][f] = f === "par" ? +el.value : el.value.slice(0, 40); if (f === "name") delete hs[i].was; } // v630: a bar renamed by hand is a new route
    commit(f === "chtype" && !hs[i].challenge.custom ? withChallenges(hs, i) : hs);
  });
  app.querySelectorAll("[data-own]").forEach(b => b.onclick = () => {
    view.editing ||= new Set(); view.editing.add(b.dataset.own); rerender();
    const t = document.getElementById(`in-${ns}-chtext-${b.dataset.i}`); if (t) { t.focus(); t.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
  app.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => {
    const i = +b.dataset.i, j = i + +b.dataset.mv, hs = [...holes];[hs[i], hs[j]] = [hs[j], hs[i]]; commit(withChallenges(hs)); flashHole(j, "flash");
  });
  app.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => commit(withChallenges(holes.filter((_, i) => i !== +b.dataset.rm))));
  app.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { view.editing ||= new Set(); const k = b.dataset.edit; view.editing.has(k) ? view.editing.delete(k) : view.editing.add(k); rerender(); });
  app.querySelectorAll("[data-reroll]").forEach(b => b.onclick = () => {
    const k = +b.dataset.reroll;
    // A challenge they wrote themselves is worth a second tap before the dealer throws it away.
    if (holes[k]?.challenge?.custom && !b.dataset.armed) {
      b.dataset.armed = 1; b.classList.add("armed"); b.textContent = "Bytte ut deres egen? Trykk igjen"; buzz(20);
      setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.classList.remove("armed"); b.textContent = "Ny utfordring"; } }, 4000);
      return;
    }
    commit(withChallenges(holes, k)); flashHole(k, "dealt");
  });
}
// The QR library loads after first paint; once it lands, draw the QR button and code on any ticket already on screen.
document.querySelector('script[src*="qrcode"]')?.addEventListener("load", () => { if (document.getElementById("sharebtn")) rerender(); });
