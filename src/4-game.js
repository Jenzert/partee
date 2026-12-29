/* ---------- game shell ---------- */
const TAB_ICONS = {
  team: '<path d="M7 21V3.5M7 4h10.5l-2.8 4 2.8 4H7" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  ref: '<path d="M12 3v3M5 7h14M7 7l-3 7a3 3 0 006 0zM17 7l-3 7a3 3 0 006 0zM12 6v14M8 21h8" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  board: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  route: '<path d="M12 21.5s-6.5-6.2-6.5-11.2a6.5 6.5 0 0113 0c0 5-6.5 11.2-6.5 11.2z" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linejoin="round"/><circle cx="12" cy="10.3" r="2.4" stroke="currentColor" stroke-width="2.4" fill="none"/>',
  people: '<circle cx="9" cy="8" r="3.5" stroke="currentColor" stroke-width="2.5" fill="none"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.8c1.8.8 3 2.5 3.5 5.2" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
};
// Button label first, then what actually lands on the other phones: picked at random so the same button never gets stale.
const CHEERS = [
  ["🍻", "Skål til alle!", ["Skål til alle!", "Skål for en fin kveld!", "Løft glasset, vi skåler for dere!"]],
  ["🔥", "Vi er on fire", ["Vi er on fire!", "Ingen kan stoppe oss nå", "Formen er på topp her borte"]],
  ["😈", "Vi tar dere!", ["Vi tar dere!", "Pass ryggen, vi kommer", "Nyt ledelsen mens den varer"]],
  ["🐢", "Venter på dere", ["Venter på dere …", "Har dere gått dere vill?", "Vi holder plass til dere"]],
  ["🎺", "Bra spilt!", ["Bra spilt, respekt!", "Den satt! Godt jobba", "Vi tar av oss hatten"]],
  ["🙈", "Oi sann", ["Det gikk ikke helt etter planen her", "Ikke spør om forrige hull", "Vi skylder på bartenderen"]],
];
// In Christmas mode the first shout becomes a Christmas toast.
const JUL_CHEER = ["🎅", "God jul!", ["God jul fra oss!", "Skål og god jul!", "Nisser i form her borte. God jul!"]];
const cheers = () => JUL ? [JUL_CHEER, ...CHEERS.slice(1)] : CHEERS;
const TEAM_TABS = [["team", "Vårt lag", "team"], ["board", "Tavle", "board"], ["route", "Rute", "route"], ["teams", "Lagene", "people"]];
const REF_TABS = [["ref", "Dommer", "ref"], ["board", "Tavle", "board"], ["route", "Rute", "route"], ["players", "Spillere", "people"]];

function onGameData() {
  const G = data.G = model(view.gid, data.raw);
  let anim = G && !data.lastStatus; // the round's first frame rises in, instead of popping over "Henter runden …"
  if (G) {
    const b = gameBadge(G), me = G.byId[myTeamId(G.gid)];
    if (b.st === "live") b.hole = G.mode === "teams" ? (me ? (me.done ? "mål" : me.hole + 1) : "") : (G.meta.current || 0) + 1;
    // v548: the live place too, so the «Fortsett» bar on the home screen can say «Dere leder» while the round is on.
    if (b.st === "live" && me) { const t = standings(G).teamRows.filter(r => r.started || r.bonus), r = t.find(x => x.tm.id === me.id); if (r && t.length > 1) { b.lp = r.rank; b.lof = t.length; b.ltie = t.filter(x => x.rank === r.rank).length > 1 ? 1 : 0; } }
    if (me && b.st !== "done") { b.emo = me.emoji; b.tn = me.name; } // v591: the «Fortsett» bar shows which team this phone is on
    const rk = b.st + ":" + (b.emo || "") + (b.tn || "") + ":" + (b.hole || "") + ":" + (b.win || "") + ":" + (b.pl || "") + ":" + (b.lp || "") + (b.ltie ? "d" : "");
    if (data.remembered !== rk) { remember(view.gid, G.meta, b); data.remembered = rk; }
    // Another phone swapped a bar: flip its sign here too, on the hole card and on the map.
    const names = G.holes.map(h => h.name);
    if (data.holeNames?.length === names.length && G.gid === data.holeGid) { const k = names.findIndex((n, j) => n !== data.holeNames[j]); if (k >= 0 && !(view.swapAt?.i === k && Date.now() - view.swapAt.at < 2000)) view.swapAt = { i: k, at: Date.now() }; }
    data.holeNames = names; data.holeGid = G.gid;
    if (!data.seen) data.seen = new Set(G.feed.map(f => f.id));
    const fresh = G.feed.filter(f => !data.seen.has(f.id));
    fresh.forEach(f => data.seen.add(f.id));
    const news = fresh.filter(f => f.dev !== DEV && (f.at || 0) > data.since - 5000);
    // Someone passed us on the board: that beats any other news.
    let passed = null;
    if (me && G.mode === "teams" && G.status === "live") {
      const tr = standings(G).teamRows, mr = tr.find(r => r.tm.id === me.id), rk = mr && (mr.started || mr.bonus) ? mr.rank : 0;
      if (rk && data.myRank && rk > data.myRank) { const by = tr.find(r => r.tm.id !== me.id && r.rank === rk - 1 && (data.ranks?.[r.tm.id] || 99) > (data.myRank)); if (by) passed = by.tm; }
      data.myRank = rk; data.ranks = Object.fromEntries(tr.map(r => [r.tm.id, r.rank]));
    }
    // With many teams the news never stops; keep toasts to cheers, and to one ordinary item every 12 s.
    const ch = news.find(f => f.kind === "cheer"), quiet = Date.now() - (data.lastNewsToast || 0) < 12000;
    if (passed) { toast(`${passed.name} gikk forbi dere på tavla!`, passed.emoji); buzz([20, 60, 20]); data.lastNewsToast = Date.now(); }
    // v414: when the news page itself is on screen the item lands there with its own animation; a toast on top only covers it.
    const fe = view.tab === "board" && app.querySelector(".feed"), fr = fe && fe.getBoundingClientRect(), feedSeen = fr && fr.top < innerHeight - 140 && fr.top > -fr.height + 120;
    if (feedSeen && !passed && !ch) { /* the board shows it */ }
    else if (ch || (news.length && !quiet)) { const f = ch || news[0]; toast(f.text, f.emo, f === ch ? "cheer" : ""); buzz(15); data.lastNewsToast = Date.now(); }
    if (ch) floatEmoji(ch.emo, 14);
    // v609: the moment a duel this team is in gets settled, the phone says so: confetti for the winners, a nod to the losers.
    if (me && G.mode === "teams") { const first = data.duelGid !== G.gid; data.duelGid = G.gid; const was = data.duelDone ||= new Set(); if (first) was.clear();
      (G.duels || []).filter(d => d.from === me.id || d.to === me.id).forEach(d => { const k = d.from + ">" + d.to, r = duelResult(G, d); if (!r.settled || was.has(k)) return; was.add(k); if (first) return;
        const foe = G.byId[d.from === me.id ? d.to : d.from]; if (!foe) return;
        if (r.winner === me.id) { setTimeout(() => { confetti(110); buzz([30, 50, 30, 50, 120]); toast(`Dere vant duellen mot ${foe.name}! −${DUEL_BONUS} på tavla`, "🏆"); }, 900); }
        else if (r.winner) setTimeout(() => toast(`${foe.name} vant duellen. Ta dem på neste bar!`, "⚔️"), 900);
        else setTimeout(() => toast(`Duellen mot ${foe.name} endte likt`, "🤝"), 900); }); }
    // v603: a team that gets challenged hears about it loud and clear, once per duel and phone, while the duel is still open.
    if (me && G.mode === "teams" && G.status === "live") { const dk = "pubgolf.duelin." + G.gid, seen = ls.get(dk, []);
      const d = (G.duels || []).find(d => d.to === me.id && !seen.includes(d.from) && !duelResult(G, d).settled);
      if (d) { ls.set(dk, [...seen, d.from]); if (Date.now() - (d.at || 0) < 30 * 60000) setTimeout(() => duelAlert(data.G || G, d), 300); } }
    if (data.lastStatus === "lobby" && G.status === "live") { countdown(); anim = true; }
    // Two teams finishing at the same second can both miss the end; whoever sees it first closes the round.
    if (G.mode === "teams" && G.status === "live" && playing(G).length && playing(G).every(t => t.done) && !data.closing) {
      data.closing = true; setTimeout(() => { const g = data.G; if (g && g.status === "live" && playing(g).every(t => t.done)) put(g.gid, "", { ...g.meta, status: "done", endedAt: Date.now() }); refresh(); }, G.meta.host === DEV ? 300 : 2500);
    }
    if (data.lastStatus === "live" && G.status === "done") { view.tab = "board"; view.cheered = true; anim = true; }
    // v634: a round that ended long ago (opened days later from the list) goes straight to the board; «Se premieutdelingen igjen» is there.
    if (G.status === "done" && !ls.get("pubgolf.cer." + G.gid, false) && (+G.meta.endedAt > 0 ? Date.now() - G.meta.endedAt > 12 * 3600e3 : Date.now() - (+G.meta.createdAt || Date.now()) > 36 * 3600e3)) ls.set("pubgolf.cer." + G.gid, true);
    if (G.status === "done" && !ls.get("pubgolf.cer." + G.gid, false)) {
      if (!cerHold(G)) setTimeout(() => ceremony(data.G || G), data.lastStatus ? 600 : 300);
      else if (data.cerTimer !== G.gid) { data.cerTimer = G.gid; setTimeout(() => { if (data.G?.gid === G.gid) refresh(); }, Math.max(1000, CER_WAIT - (Date.now() - G.meta.endedAt) + 500)); }
    }
    data.lastStatus = G.status;
  }
  rerender(); if (anim) animateIn();
}
const refresh = () => onGameData();
function gameBar(G, sub) {
  setBar({ title: G.meta.name, sub: sub ?? ["kode " + G.gid.toUpperCase(), G.holes.length + " hull", G.meta.area].filter(Boolean).join(" · "), back: () => go({ name: "home" }),
    right: `<button class="iconbtn" id="barshare" aria-label="Del runden">${ICON.share}</button>` });
  document.getElementById("barshare").onclick = () => shareGame(G.gid, G.meta.name, G.meta);
}
function renderGame() {
  JUL = !!data.G?.meta?.jul;
  document.body.classList.toggle("jul", JUL);
  if (!data.loaded) { tabsEl.hidden = true; setBar({ title: "Henter runden …", back: () => go({ name: "home" }) }); app.innerHTML = `<section class="emptycard busycard">${MASCOT}<div><h3>Henter runden …</h3><p class="small">Kode ${esc(view.gid.toUpperCase())}</p></div></section>`;
    // Slow bar wifi: after a while, say that we are still trying, so nobody thinks the app froze.
    const d = data; setTimeout(() => { if (data === d && !d.loaded && !app.querySelector(".slowhint")) app.querySelector(".busycard div")?.insertAdjacentHTML("beforeend", `<p class="small muted slowhint">Tregt nett? Vi prøver fortsatt. Det hjelper ofte å gå litt nærmere døra.</p>`); }, 6000);
    return; }
  const G = data.G;
  if (!G && data.lastStatus) {
    // We were inside this round a moment ago and it is gone: the host deleted it. Say so, and drop it from the home list.
    closeSheet(); tabsEl.hidden = true; setCta(`<button class="primary full" id="tohome">Til forsiden</button>`);
    setBar({ title: "Runden er borte", back: () => go({ name: "home" }) });
    ls.set(MINE, mineList().filter(x => x.id !== view.gid));
    app.innerHTML = `<section class="emptycard">${MASCOT}<div><h3>Runden finnes ikke lenger</h3>
      <p class="small">Verten har slettet runden ${esc(view.gid.toUpperCase())}. Start en ny, eller be verten om den nye koden.</p></div></section>`;
    document.getElementById("tohome").onclick = () => go({ name: "home" });
    return;
  }
  if (!G) {
    tabsEl.hidden = true; setCta(`<button class="primary full" id="tohome">Til forsiden</button>`);
    setBar({ title: "Fant ikke runden", back: () => go({ name: "home" }) });
    app.innerHTML = `<section class="emptycard">${MASCOT}<div><h3>Ingen runde med koden ${esc(view.gid.toUpperCase())}</h3>
      <p class="small">${backend.live ? codeHint(view.gid) : "Denne siden er ikke koblet til nett-synk, så bare runder laget på denne mobilen finnes her."}</p></div></section>
      ${backend.live ? codeTiles(view.gid) : ""}${missRecent(view.gid)}
      ${backend.live ? `<form class="joinbox" id="retry"><div><span class="label">Skrev du feil?</span><strong>Prøv en annen kode</strong></div>
        <div class="joinrow"><input id="in-code" placeholder="KODE" value="${esc(view.gid.toUpperCase().slice(0, 5))}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" aria-label="Koden til runden"><button type="submit" class="primary">Prøv igjen</button></div></form>` : ""}`;
    document.getElementById("tohome").onclick = () => go({ name: "home" });
    app.querySelectorAll("[data-mine]").forEach(b => b.onclick = () => { buzz(); go({ name: "game", gid: b.dataset.mine }); });
    document.getElementById("retry")?.addEventListener("submit", e => {
      e.preventDefault();
      const c = document.getElementById("in-code").value.trim().toLowerCase().replace(/^.*#g-/, "").replace(/[^a-z0-9]/g, "");
      if (c.length < 4) { toast("Koden har fem bokstaver", "🤔"); return; }
      if (c === view.gid) { toast("Fortsatt ingen runde med den koden", "🤔"); buzz(30); return; }
      go({ name: "game", gid: c });
    });
    const inp = document.getElementById("in-code"); if (inp) { inp.focus({ preventScroll: true }); inp.select(); }
    return;
  }
  if (G.mode === "teams" && G.status === "lobby") return renderLobby(G);
  const tabs = G.mode === "teams" ? TEAM_TABS : REF_TABS;
  if (!tabs.some(t => t[0] === view.tab)) view.tab = G.status === "done" ? "board" : tabs[0][0];
  tabsEl.hidden = false;
  tabsEl.style.setProperty("--n", tabs.length);
  // News since you last looked at the board: a small gold dot on «Tavle», so the tab bar tells you something happened.
  const fseen = (view.feedSeen ||= {}), fk = G.gid;
  if (view.tab === "board" || !(fk in fseen)) fseen[fk] = G.feed[0]?.id || "";
  // Your own posts don't count, but they don't hide someone else's news underneath them either.
  const newer = (k => k < 0 ? G.feed.slice(0, 5) : G.feed.slice(0, k))(G.feed.findIndex(f => f.id === fseen[fk]));
  const unread = view.tab !== "board" && G.status === "live" && newer.some(f => f.dev !== DEV);
  tabsEl.innerHTML = tabs.map(([k, l, ic]) => `<button data-tab="${k}" ${view.tab === k ? 'aria-current="page"' : ""}${k === "board" && unread ? ` class="news${view.newsDot !== G.feed[0]?.id ? " newsin" : ""}" aria-label="${l}, nytt i Klubbavisa"` : ""}><span class="ti"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[ic]}</svg></span>${l}</button>`).join("");
  view.newsDot = unread ? G.feed[0]?.id : "";
  // Switching tabs: the gold pill slides over from the old tab and the page comes in from that side.
  // Each tab keeps its scroll position (the board is long); tapping the tab you're on goes back to the top.
  tabsEl.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { if (view.tab === b.dataset.tab) { window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
    (view.tabY ||= {})[view.tab] = scrollY; (view.tabA ||= {})[view.tab] = tabAnchor(); view.flipPos = null; // rows don't slide in from a stale visit
    const from = tabs.findIndex(t => t[0] === view.tab), to = tabs.findIndex(t => t[0] === b.dataset.tab);
    view.tab = b.dataset.tab; buzz(); tabsEl.style.setProperty("--d", from < 0 ? 0 : from - to); tabsEl.classList.add("sliding"); clearTimeout(tabsEl._d); tabsEl._d = setTimeout(() => { tabsEl.style.setProperty("--d", 0); tabsEl.classList.remove("sliding"); }, 400);
    rerender(); window.scrollTo(0, view.tab === "team" ? 0 : Math.min(anchorY(view.tabA?.[view.tab]) ?? (view.tabY?.[view.tab] || 0), document.documentElement.scrollHeight - innerHeight)); if (from < 0) animateIn(); else slideIn(to - from); });
  gameBar(G);
  setCta("");
  requestAnimationFrame(() => document.documentElement.style.setProperty("--tabs-h", (tabsEl.offsetHeight + 18) + "px"));
  const T = { team: [tabTeam, bindTeam], ref: [tabRef, bindRef], board: [tabBoard, bindBoard], route: [tabRoute, bindRoute], teams: [tabTeams, bindTeams], players: [tabPlayers, bindPlayers] }[view.tab];
  app.innerHTML = (readOnly ? modeBanner() : "") + T[0](G);
  document.body.dataset.screen = view.tab;
  T[1](G);
}

/* ---------- invite ticket ---------- */
function ticket(G, { qrOpen }) {
  const link = shareLink(G.gid), qr = qrOpen ? qrSvg(link, 6) : "";
  return `<section class="ticket">
    <span class="label">Koden til runden</span>
    <div class="codetiles${G.gid.length > 5 ? " long" : ""}" role="img" aria-label="Kode ${esc(G.gid.toUpperCase().split("").join(" "))}">${[...G.gid.toUpperCase()].map((c, k) => `<span style="--d:${k * .06}s">${esc(c)}</span>`).join("")}</div>
    ${qr ? `<div class="qr" role="img" aria-label="QR-kode til runden">${qr}</div><p class="small qrhint">Skann med kameraet, så åpnes runden</p>` : ""}
    <div class="ticketrow"><button class="soft" id="sharebtn">${ICON.share} Del lenken</button>${window.qrcode ? `<button class="soft" id="qrbtn" aria-expanded="${!!qr}">${qrOpen ? "Skjul QR" : "Vis QR"}</button>` : ""}</div>
  </section>`;
}
function bindTicket(G) {
  document.getElementById("sharebtn")?.addEventListener("click", () => shareGame(G.gid, G.meta.name, G.meta));
  document.getElementById("qrbtn")?.addEventListener("click", () => { view.qr = !isQrOpen(G); buzz(); rerender(); });
}
const isQrOpen = G => view.qr ?? (G.meta.host === DEV && G.status === "lobby" && !!G.byId[myTeamId(G.gid)]);

/* ---------- join a team (lobby and late joiners) ---------- */
function joinCard(G) {
  const used = new Set(G.teams.map(t => t.emoji));
  const j = view.jd ||= { name: "", emo: pick(TEAM_EMOJI.filter(e => !used.has(e))), names: [] };
  // Brought over from the last round: keep the mascot unless someone already took it here.
  if (j.pre && used.has(j.emo)) j.emo = pick(TEAM_EMOJI.filter(e => !used.has(e)));
  return `<form class="sheet joincard" id="joinform" autocomplete="off">
    ${view.jd.pre ? `<p class="prenote">🔁 Samme lag som sist? Vi har fylt inn navn, maskot og spillere. Endre det dere vil.</p>` : ""}
    ${G.meta.host === DEV ? `<div><span class="label">Spiller du selv?</span><h2>Lag ditt lag</h2></div>` : `<div><span class="label">${G.status === "live" ? `<i class="livedot" aria-hidden="true"></i>Runden er i gang` : "Du er invitert til"}</span><h2>${esc(G.meta.name)}</h2><p class="small invsub">${G.holes.length} hull${G.meta.area ? " på " + esc(G.meta.area) : ""} · ${G.teams.length ? G.teams.length + (G.status === "live" ? " lag er ute nå" : " lag er med") : "dere er først"}</p>${G.teams.length ? `<button type="button" class="toclaim" id="toclaim"><span class="temos" aria-hidden="true">${G.teams.slice(0, 4).map(t => esc(t.emoji)).join("")}</span><span>${G.status === "live" ? "Er laget ditt allerede ute?" : "Har laget ditt meldt seg på?"} <b>Velg det</b></span><span aria-hidden="true">↓</span></button>` : ""}${mineList().some(x => x.id !== G.gid) ? "" : `<p class="small firstnote">⛳ Pubgolf: én drink på hver bar, færrest slurker vinner. ${G.status === "live" ? "Nytt lag? Fyll inn under, så starter dere på hull 1." : "Fyll inn laget under, så er dere i gang på et minutt."}</p>`}${IN_APP ? `<p class="small inappnote">📱 Du er i appens egen nettleser. Velg «Åpne i nettleser» i menyen, så husker mobilen laget ditt hele kvelden.</p>` : ""}</div>`}
    <div class="field"><span class="flabel">Lagnavn</span>
      <div class="row nowrap"><input id="in-tname" maxlength="24" placeholder="Lagnavn" aria-label="Lagnavn" value="${esc(j.name)}" enterkeyhint="${j.names.length ? "go" : "next"}" autocapitalize="words">
      <button type="button" class="soft dicebtn" id="dice" aria-label="Foreslå lagnavn"><span class="bico" aria-hidden="true">${ICON.dice}</span></button></div></div>
    <div class="field"><span class="flabel">Maskot</span>
      <div class="emopick" role="radiogroup" aria-label="Maskot">${(rov => TEAM_EMOJI.map(e => `<button type="button" role="radio" data-emo="${e}" aria-checked="${j.emo === e}" tabindex="${e === rov ? 0 : -1}" aria-label="${EMOJI_NAME[e] || e}${used.has(e) && j.emo !== e ? ", tatt av et annet lag" : ""}" ${used.has(e) && j.emo !== e ? 'class="taken"' : ""}>${e}</button>`).join(""))(TEAM_EMOJI.includes(j.emo) ? j.emo : TEAM_EMOJI.find(e => !used.has(e)) || TEAM_EMOJI[0])}</div></div>
    <div class="field"><span class="flabel">Hvem er på laget? <em>${j.names.length ? j.names.length + " stk" : ""}</em></span>
      ${j.names.length ? `<div class="namechips">${j.names.map((n, k) => `<button type="button" class="pen" data-rmn="${k}" aria-label="Fjern ${esc(n)}">${esc(n)} <span aria-hidden="true">✕</span></button>`).join("")}</div>` : ""}
      <div class="row nowrap"><input id="in-pn" maxlength="30" placeholder="${j.names.length ? "Én til?" : "Ditt navn"}" aria-label="Navn på spiller" enterkeyhint="next" autocapitalize="words">
      <button type="button" class="soft" id="addpn">Legg til</button></div></div>
    <button type="submit" class="primary joinbtn"><span class="jemo">${j.emo}</span> Bli med${G.status === "live" ? " nå" : ""}</button>
    ${G.status === "live" ? `<p class="small muted latenote">${lateNote(G)}</p>` : (pa => pa ? `<p class="small joinpic"><span class="bico" aria-hidden="true">${ICON.camera}</span>Neste steg: ta lagbilde. Det beste gir −${pa.bonus} slag.</p>` : "")((G.meta.awards || []).find(a => /bilde/i.test(a.title)))}
    <button type="button" class="ghost tiny rulesbtn" data-rules>Første gang? Se reglene</button>
  </form>`;
}
// v541: a guest arriving mid-round sees how far each team has come, one tick per hole, so «det er oss» is easy to spot.
function claimTrack(G, t, pop = false) { // v544: also on «Lagene»; pop marks the hole a team just finished
  const n = G.holes.length, at = t.done ? n : Math.min(t.hole, n - 1);
  if (n < 2 || n > 18) return "";
  return `<span class="clmtrack" aria-hidden="true">${G.holes.map((_, k) => `<i class="${k < at ? "on" : k === at && !t.done ? "now" : ""}${pop && k === at - 1 ? " pop" : ""}" style="--k:${k}"></i>`).join("")}</span>`;
}
// Where the others are, in plain words, so a late team knows what «starter på hull 1» means tonight.
function lateNote(G) {
  const n = G.holes.length, hs = G.teams.filter(t => !t.done).map(t => Math.min(t.hole, n - 1) + 1), fin = G.teams.filter(t => t.done).length;
  const lo = Math.min(...hs), hi = Math.max(...hs);
  const where = !hs.length ? (fin ? "Alle lagene er i mål." : "") : lo === hi ? `De andre er på hull ${lo} av ${n}${fin ? `, og ${fin} er i mål` : ""}.` : `De andre er på hull ${lo}–${hi} av ${n}${fin ? `, og ${fin} er i mål` : ""}.`;
  return `${where} Dere starter på hull 1 og tar dem igjen.`.trim();
}
// How many holes a player has a score on; removing someone with scores changes the team's average.
const scoredCount = p => Object.values(p.scores || {}).filter(Number.isFinite).length;
function bindJoin(G) {
  // With teams pouring in, a host who only runs the evening shouldn't scroll past a whole form to see them; it folds away.
  document.getElementById("hostjoin")?.addEventListener("click", () => { view.hostJoin = true; rerender(); const f = document.getElementById("joinform"); f?.classList.add("unfold"); document.getElementById("in-tname")?.focus({ preventScroll: true }); });
  const f = document.getElementById("joinform"); if (!f) return;
  f.querySelector("[data-rules]")?.addEventListener("click", rulesSheet);
  // Most people who open the link mid-evening belong to a team a friend already made; the list sits below the form.
  document.getElementById("toclaim")?.addEventListener("click", () => { const el = document.getElementById("claimlist"); if (!el) return; el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    const st = el.nextElementSibling; st?.classList.remove("nudge"); void st?.offsetWidth; st?.classList.add("nudge"); });
  const j = view.jd, $ = id => document.getElementById(id);
  $("in-tname").oninput = e => j.name = e.target.value;
  // Enter after the team name goes on to the players while the team has none yet, instead of a half-filled submit.
  $("in-tname").onkeydown = e => { if (e.key === "Enter" && !j.names.length && !$("in-pn").value.trim()) { e.preventDefault(); $("in-pn").focus(); } };
  $("dice").onclick = () => { const used = new Set(G.teams.map(t => t.name.toLowerCase())); j.name = pick(TEAM_NAMES.filter(t => !used.has(t.toLowerCase()))); $("in-tname").value = j.name; buzz(); $("dice").classList.remove("roll"); void $("dice").offsetWidth; $("dice").classList.add("roll"); };
  f.querySelectorAll("[data-emo]").forEach(b => b.onclick = () => { j.emo = b.dataset.emo; j.pre = false; buzz(); rerender(); });
  // One tab stop for the whole mascot row; arrow keys move and pick, skipping mascots another team has.
  f.querySelector(".emopick")?.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
    e.preventDefault();
    const bs = [...f.querySelectorAll("[data-emo]")], free = bs.filter(b => !b.classList.contains("taken") || b.getAttribute("aria-checked") === "true");
    const at = free.indexOf(document.activeElement), nx = free[(at + step + free.length) % free.length];
    nx?.focus(); nx?.click();
  });
  const addName = () => { const n = $("in-pn").value.trim().slice(0, 30); if (!n) return false; j.names.push(n); $("in-pn").value = ""; rerender(); $("in-pn")?.focus(); return true; };
  $("addpn").onclick = addName;
  $("in-pn").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); addName(); } };
  f.querySelectorAll("[data-rmn]").forEach(b => b.onclick = () => { j.names.splice(+b.dataset.rmn, 1); rerender(); });
  f.onsubmit = e => {
    e.preventDefault();
    const typed = $("in-pn").value.trim().slice(0, 30); if (typed) { j.names.push(typed); $("in-pn").value = ""; }
    let name = $("in-tname").value.trim().slice(0, 24);
    if (!j.names.length) { toast("Skriv inn minst ett navn på laget", "✍️"); rerender(); $("in-pn")?.focus(); return; }
    if (!name) name = pick(TEAM_NAMES.filter(t => !G.teams.some(x => x.name.toLowerCase() === t.toLowerCase())));
    if (G.teams.some(t => t.name.toLowerCase() === name.toLowerCase())) { toast("Det lagnavnet er tatt. Prøv terningen for et nytt.", "🙅"); return; }
    const tid = uid(6), now = Date.now();
    // v626: the host's own team is ready from the start. The host has no «Vi er klare!» button, so it used to sit at «ikke klare» all evening,
    // and the start button always asked twice and counted the host among the teams that weren't ready.
    if (!put(G.gid, "teams/" + tid, { name, emoji: j.emo, joinedAt: now, ready: G.meta.host === DEV, hole: 0, done: false, dev: DEV })) return;
    track("lag_laget");
    j.names.forEach((n, k) => put(G.gid, "players/" + uid(8), { name: n, tid, team: name, scores: {}, pen: {}, ch: {}, joinedAt: now + k })); track("spillere", j.names.length);
    ls.set(myTeamKey(G.gid), tid);
    const late = G.status === "live";
    feedPost(G.gid, late ? `${name} kom inn sent og starter på hull 1` : `${name} er med!`, j.emo);
    view.jd = null; delete view.qr; confetti(60); buzz(30);
    view.freshTeam = { id: tid, at: Date.now() }; // the new team card unfolds on this phone
    // A late team lands on its first hole, where the photo reminder sits at the top: the welcome goes into that card instead of a toast over it.
    if (!(late && (G.meta.awards || []).some(a => /bilde/i.test(a.title)))) toast(late ? `Velkommen, ${name}! Første stopp: ${G.holes[0]?.name || "hull 1"}` : `Velkommen, ${name}!`, j.emo);
    if (late) view.tab = "team";
    refresh(); window.scrollTo(0, 0);
  };
}

/* ---------- team photo ---------- */
const teamBadge = (t, cls = "") => t.photo ? `<span class="badge photo ${cls}" data-tpic="${esc(t.id)}" role="button" tabindex="0" aria-label="Se lagbildet til ${esc(t.name)}"><img src="${t.photo}" alt="" decoding="async"><i>${esc(t.emoji)}</i></span>` : `<span class="badge ${cls}" aria-hidden="true">${esc(t.emoji)}</span>`;
function takePhoto(G, tm, hole) { // no hole: the team photo; a hole number: a snapshot for the evening's album
  const album = Number.isInteger(hole), side = album ? 560 : 640;
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*"; inp.setAttribute("capture", "environment");
  inp.onchange = async () => {
    const f = inp.files?.[0]; if (!f) return; // cancelled: nothing to say
    if (f.type && !/^image\//.test(f.type)) return toast("Det der er ikke et bilde. Velg et bilde.", "📸");
    const heic = /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || "");
    // A 12-megapixel photo takes a moment to shrink on an older phone: say so, so the tap doesn't feel lost.
    const slow = setTimeout(() => toast("Gjør bildet klart …", "📸"), 250);
    try {
      // v474: no createImageBitmap (older Safari) falls back to a plain <img>, which iOS already turns the right way up
      const viaImg = () => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error("img")); }; im.src = u; });
      const img = typeof createImageBitmap === "function" ? await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => createImageBitmap(f)).catch(viaImg) : await viaImg();
      // v466: a panorama is cut to at most 2:1 around the middle, so it still fills the round badge and the medallion.
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (sw > sh * 2) { sx = (sw - sh * 2) / 2; sw = sh * 2; } else if (sh > sw * 2) { sy = (sh - sw * 2) / 2; sh = sw * 2; }
      // A busy picture that stays too heavy is made smaller instead of refused.
      // v639: album snapshots aim for about 110 kB instead of 190: everyone downloads every one of them, and on a big
      // night that is dozens. A dark, grainy bar photo first drops to quality .6 and .5, then a size, before anything is refused.
      const aim = album ? 110000 : 190000;
      let url = "";
      for (const s of [side, side * .75, side * .55]) {
        const k = Math.min(1, s / Math.max(sw, sh)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
        c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
        let v = c.toDataURL("image/jpeg", .72);
        for (const q of album ? [.6, .5] : [.5]) if (v.length > (album ? aim : 140000)) v = c.toDataURL("image/jpeg", q);
        if (!url || v.length < url.length) url = v;
        if (url.length <= aim) break;
      }
      if (url.length > 190000) return toast("Bildet ble for stort. Prøv et annet.", "📸");
      if (album) {
        const bar = G.holes[hole]?.name || "baren";
        if (put(G.gid, "photos/" + tm.id + "~" + hole, { img: url, at: Date.now(), tid: tm.id, hole })) { track("bilde_album"); feedPost(G.gid, `${tm.name} la ut et bilde fra ${bar}`, "📸", { team: tm.id }); confetti(30); toast("Bildet er med i kveldens album" + offNote(), "📸"); }
      } else return previewPhoto(G, tm, url);
      refresh();
    } catch { toast(heic ? "Mobilen har lagret bildet som HEIC, og det kan ikke leses her. Ta bildet med kameraet i stedet." : "Fikk ikke lest bildet. Ta det på nytt, eller velg et annet.", "📸"); }
    finally { clearTimeout(slow); if (/Gjør bildet klart/.test(document.getElementById("toast")?.textContent || "")) toastHide(); }
  };
  inp.click();
}

/* ---------- lobby ---------- */
// The host sees readiness on the button itself, without scrolling past the join form to the team list.
const startLabel = G => { const n = G.teams.length, r = G.teams.filter(t => t.ready).length; return n > 1 && r === n ? "Start runden ⛳" : `<span class="stl">Start runden<span class="stc"><i> · </i>${n === 1 ? (r ? "laget er klart" : "1 lag") : `${r} av ${n} klare`}</span></span>`; }; // the count drops to its own small line on a narrow phone
function renderLobby(G) {
  tabsEl.hidden = true; data.sawLobby = true;
  const me = G.byId[myTeamId(G.gid)], host = G.meta.host === DEV;
  gameBar(G, `Lobby · kode ${G.gid.toUpperCase()} · ${G.holes.length} hull${G.meta.area ? " · " + G.meta.area : ""}`);
  const ready = G.teams.filter(t => t.ready).length;
  const teeTime = +G.meta.startAt && +G.meta.startAt <= Date.now() && G.teams.length;
  // Every team ready: the lobby turns into a moment of its own, once, with a bit of confetti and a glowing start button.
  const allReady = G.teams.length > 1 && ready === G.teams.length;
  const freshAll = allReady && data.allReadyAt !== G.teams.length; data.allReadyAt = allReady ? G.teams.length : 0;
  if (freshAll) setTimeout(() => { confetti(70); buzz([20, 40, 20]); }, 250);
  if (host) setCta(`<button class="primary full ${teeTime || allReady ? "teenow" : ""}" id="startgame" ${G.teams.length ? "" : "disabled"}>${teeTime ? "Tid for første tee! Start runden" : G.teams.length ? startLabel(G) : "Venter på første lag …"}</button>`);
  else if (me) setCta(`<button class="primary full ${me.ready ? "isready" : ""}" id="ready">${me.ready ? "Klare ✓ · venter på start" : "Vi er klare!"}</button>`);
  else setCta("");
  const guestFirst = !host && !me;
  app.innerHTML = `
    ${guestFirst ? "" : ticket(G, { qrOpen: isQrOpen(G) })}
    ${me ? myTeamCard(G, me) : host && G.teams.length >= 2 && !view.jd?.pre && !view.hostJoin ? `<button class="hostjoin" id="hostjoin"><span class="hjico" aria-hidden="true">🏌️</span><span class="grow"><b>Spiller du selv?</b><small>Lag ditt eget lag</small></span><span class="hjplus" aria-hidden="true">+</span></button>` : joinCard(G)}
    ${me ? stakesCard(G) : ""}${routeBoard(G, false)}
    <div class="lbl-row"><strong>Lagene</strong><span>${G.teams.length ? `${ready} av ${G.teams.length} klare${(G.meta.awards || []).some(a => /bilde/i.test(a.title)) && G.teams.length > 1 ? ` · ${G.teams.filter(t => t.photo).length} med bilde` : ""}` : ""}</span></div>
    ${allReady ? `<section class="allready ${freshAll ? "fresh" : ""}" role="status"><span class="arflags" aria-hidden="true">${G.teams.map((t, k) => `<i style="--k:${k}">${esc(t.emoji)}</i>`).join("")}</span><strong>Alle ${G.teams.length} lag er klare!</strong><span>${host ? "Trykk start når dere vil gå til første bar." : "Nå venter vi bare på at verten trykker start."}</span></section>` : ""}
    ${G.teams.length && !allReady ? `<div class="readymeter" role="progressbar" aria-label="Lag som er klare" aria-valuemin="0" aria-valuemax="${G.teams.length}" aria-valuenow="${ready}" aria-valuetext="${ready} av ${G.teams.length} lag er klare">${G.teams.map(t => `<i class="${t.ready ? "on" : ""}${t.photo ? " pic" : ""}" title="${esc(t.name)}${t.photo ? ", har lagbilde" : ""}">${esc(t.emoji)}</i>`).join("")}${G.teams.length === 1 ? `<i class="seatseg" aria-hidden="true">+</i>` : ""}</div>` : ""}
    ${hostLine(G, host)}
    ${G.teams.length ? `<div class="lteams" role="list">${G.teams.map(t => lobbyTeam(G, t, me, host)).join("")}</div>${(data.lobbyInit = true, "")}${seatCard(G)}`
      : `<section class="emptycard waiting"><span class="big" aria-hidden="true"></span><div><h3>Ingen lag ennå</h3><p class="small">Vis koden til de andre, eller del lenken i gruppechatten.</p></div></section>`}
    ${!host && me ? `<section class="emptycard busycard">${MASCOT}<div><h3>${allReady ? "Alle er klare! Nå er det opp til verten" : me.ready ? "Klare! Venter på verten" : "Trykk «Vi er klare!» når laget er samlet"}</h3><p class="small">Runden starter på alle mobilene samtidig.</p>
      ${!me.ready && me.players.length === 1 ? `<button class="addmore" id="addmore"><span class="amup" aria-hidden="true">↑</span><span class="grow"><b>Er dere flere på laget?</b><small>Skriv inn navnene, så får alle sine egne slurker. Nå er bare ${esc(me.players[0].name)} med.</small></span></button>` : ""}
      ${me.ready && G.holes[0] ? (h0 => { const ra = view.readyAt?.id === me.id ? Date.now() - view.readyAt.at : 1e9;
        return `<div class="firsttee${ra < 900 ? " in" : ""}"${ra < 900 ? ` style="--ti:-${ra}ms"` : ""}><span class="label">Første hull</span><strong>${esc(h0.name)}</strong><span class="small">${esc(h0.drink)} · par ${h0.par}</span><a class="btn soft tiny" target="_blank" rel="noopener" href="${esc(mapsSearch(h0))}" aria-label="Finn veien til ${esc(h0.name)}">Finn veien ↗</a></div>`; })(G.holes[0]) : ""}
      <button class="ghost tiny" id="forcestart">Verten borte? Start herfra</button></div></section>` : ""}
    ${guestFirst ? `<div class="lbl-row"><strong>Flere som skal være med?</strong><span></span></div>${ticket(G, { qrOpen: isQrOpen(G) })}` : ""}`;
  bindTicket(G); bindJoin(G); bindMyTeam(G, me); bindTeamRemove(G);
  // v572: a team of one is often a team that forgot to add the others: the nudge takes you to the name field.
  document.getElementById("addmore")?.addEventListener("click", () => { const f = document.getElementById("in-mate"); if (!f) return; f.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); f.focus({ preventScroll: true }); const form = f.closest("form"); form?.classList.remove("matehi"); void form?.offsetWidth; form?.classList.add("matehi"); buzz(10); });
  document.getElementById("seatshare")?.addEventListener("click", () => shareGame(G.gid, G.meta.name, G.meta));
  app.querySelectorAll("[data-startin]").forEach(b => b.onclick = () => {
    const at = Math.ceil((Date.now() + +b.dataset.startin * 60000) / 300000) * 300000; // round to the next five minutes
    if (put(G.gid, "", { ...G.meta, startAt: at })) feedPost(G.gid, `Første tee klokka ${hhmm(at)}`, "⏰");
    buzz(20); refresh();
  });
  document.getElementById("clearstart")?.addEventListener("click", () => { const m = { ...G.meta }; delete m.startAt; put(G.gid, "", m); refresh(); });
  const start = (take) => {
    if (!G.teams.length) return;
    // v469: a team that starts for a missing host becomes the host, so someone can still end the round and settle ties
    if (put(G.gid, "", { ...G.meta, status: "live", startedAt: Date.now(), ...(take && me ? { host: DEV } : {}) })) { if (take && me) feedPost(G.gid, `${me.name} tok over som vert`, "🎩"); feedPost(G.gid, "Runden er i gang. Lykke til!", "⛳"); track("runde_startet"); }
    refresh();
  };
  // Teams that are not ready yet: one more tap to be sure, so nobody starts the round by accident.
  document.getElementById("startgame")?.addEventListener("click", e => {
    const wt = G.teams.filter(t => !t.ready), waiting = wt.length, btn = e.currentTarget;
    if (!waiting || btn.dataset.armed) return start();
    btn.dataset.armed = 1; buzz(30);
    // v552: name the team that isn't ready (one), and make its card below wave, so the host knows who to shout at.
    btn.textContent = waiting === 1 ? `${shortName(wt[0].name, 18)} er ikke klare. Trykk igjen for å starte` : `${waiting} lag er ikke klare. Trykk igjen for å starte`;
    wt.forEach(t => { const c = app.querySelector(`.lteam[data-lt="${CSS.escape(t.id)}"]`); if (!c) return; c.classList.remove("notready"); void c.offsetWidth; c.classList.add("notready"); setTimeout(() => c.isConnected && c.classList.remove("notready"), 5000); });
    announce(waiting === 1 ? `${wt[0].name} er ikke klare.` : `${listNames(wt.map(t => t.name))} er ikke klare.`);
    setTimeout(() => { if (btn.isConnected && btn.dataset.armed) { delete btn.dataset.armed; btn.innerHTML = startLabel(G); } }, 5000);
  });
  document.getElementById("forcestart")?.addEventListener("click", e => {
    if (e.target.dataset.armed) return start(true);
    e.target.dataset.armed = 1; e.target.textContent = "Sikker? Trykk igjen for å starte for alle";
  });
  document.getElementById("ready")?.addEventListener("click", () => { put(G.gid, "teams/" + me.id, { ...teamDoc(me), ready: !me.ready }); if (!me.ready) { view.readyAt = { id: me.id, at: Date.now() }; feedPost(G.gid, `${me.name} er klare!`, me.emoji); confetti(40); } buzz(20); refresh(); });
}
// v471: a tab remembers what you were looking at, not just how far down you were. News that lands above it while
// you're on another tab would otherwise push the rows you left out of view.
const anchorKey = el => el.dataset.fk ? "fk:" + el.dataset.fk : el.id ? "id:" + el.id : el.matches(".lbl-row") ? "lbl:" + (el.querySelector("strong")?.textContent || "") : "";
function tabAnchor() {
  if (scrollY < 40) return null;
  const els = app.querySelectorAll("[data-fk], .lbl-row, [id]");
  for (const el of els) { const r = el.getBoundingClientRect(), k = anchorKey(el); if (k && r.height && r.top >= 0) return { k, top: r.top }; }
  return null;
}
function anchorY(a) {
  if (!a) return null;
  const el = [...app.querySelectorAll("[data-fk], .lbl-row, [id]")].find(e => anchorKey(e) === a.k);
  return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - a.top)) : null;
}
// Who runs the round: the host's own team if they play, otherwise just "the host".
function hostLine(G, host) {
  const ht = G.teams.find(t => t.dev && t.dev === G.meta.host);
  const who = host ? "Det er deg" : ht ? `${esc(ht.emoji)} ${esc(ht.name)}` : "Den som laget runden";
  const at = +G.meta.startAt || 0, future = at > Date.now() - 5 * 60000;
  return `<p class="hostline"><span class="hat" aria-hidden="true">🎩</span><span><b>Vert</b>${who}</span><span class="hl2">${host ? "Du starter runden" : "Starter runden for alle"}</span></p>
    ${at && future ? `<div class="teetime"><span class="label">Første tee</span><strong>${hhmm(at)}</strong><span class="cdown ${at <= Date.now() ? "now" : ""}" data-at="${at}">${untilText(at)}</span>${host ? `<button class="ghost tiny" id="clearstart">Fjern</button>` : ""}</div>` : ""}
    ${host && !(at && future) ? `<div class="setstart"><span class="small muted">Sett starttid for alle:</span>${[15, 30, 45, 60].map(m => `<button class="chip" data-startin="${m}">om ${m} min</button>`).join("")}</div>` : ""}`;
}
const hhmm = t => nbDate(t, NB_HM);
function untilText(at) {
  const m = Math.ceil((at - Date.now()) / 60000);
  return m > 1 ? `om ${m} min` : m === 1 ? "om ett minutt" : "Tid for tee!";
}
const teamDoc = t => ({ name: t.name, emoji: t.emoji, joinedAt: t.joinedAt || Date.now(), ready: !!t.ready, hole: t.hole || 0, done: !!t.done, dev: t.dev || "", ...(t.holeAt ? { holeAt: t.holeAt } : {}), ...(t.times && Object.keys(t.times).length ? { times: t.times } : {}), ...(t.duel ? { duel: t.duel } : {}) });
// When did this team start its current hole? Falls back to the start of the round.
const holeStart = (G, tm) => tm.holeAt || G.meta.startedAt || 0;
const SLOW_MIN = 40;
function clockText(since, walk) {
  const m = Math.max(0, Math.floor((Date.now() - since) / 60000));
  if (walk) return m < 1 ? "Akkurat ferdig med forrige" : `${m} min siden forrige hull`;
  return m < 1 ? "Nettopp kommet" : m >= SLOW_MIN ? `${m} min. Videre?` : `${m} min her`;
}
// v562: the host's «10 minutes to the next bar» becomes a countdown chip on every team that hasn't moved on since, instead of a toast that is gone in three seconds.
const CALL_TXT = "Verten: 10 minutter til neste bar!", CALL_MS = 10 * 60000;
const lastCall = G => (G.feed || []).find(f => f.kind === "cheer" && f.text === CALL_TXT && Date.now() - f.at < CALL_MS + 5 * 60000);
const callText = at => { const m = Math.ceil((at + CALL_MS - Date.now()) / 60000); return m > 1 ? `Videre om ${m} min` : m === 1 ? "Videre om ett minutt" : "Tid for neste bar!"; };
function callChip(G, tm) {
  const f = G.status === "live" && !tm.done && lastCall(G); if (!f || (tm.holeAt && tm.holeAt > f.at)) return "";
  const seen = (view.callSeen ||= {}), k = f.id || f.at; seen[k] ??= Date.now() - f.at < 3000 ? Date.now() : 0; const age = Date.now() - seen[k];
  const due = Date.now() >= f.at + CALL_MS;
  return `<span class="hcall${due ? " due" : ""}${age < 900 ? ` in" style="--ha:-${age}ms` : ""}" data-callat="${f.at}" role="timer" aria-live="off"><i aria-hidden="true">⏰</i> <span>${callText(f.at)}</span></span>`;
}
const clockChip = (since, walk) => since ? `<span class="clock ${!walk && Date.now() - since >= SLOW_MIN * 60000 ? "slow" : ""}" data-since="${since}"${walk ? " data-walk" : ""} role="timer" aria-live="off">${clockText(since, walk)}</span>` : "";
function tickClocks() {
  let flipped = false;
  document.querySelectorAll(".cdown[data-at]").forEach(el => { const now = +el.dataset.at <= Date.now(); if (now && !el.classList.contains("now")) flipped = true; el.textContent = untilText(+el.dataset.at); el.classList.toggle("now", now); });
  if (flipped && view.name === "game") { buzz(80); rerender(); }
  document.querySelectorAll(".hcall[data-callat]").forEach(el => { const at = +el.dataset.callat; el.querySelector("span").textContent = callText(at); el.classList.toggle("due", Date.now() >= at + CALL_MS); });
  document.querySelectorAll(".clock[data-since]").forEach(el => { const s = +el.dataset.since; const w = el.hasAttribute("data-walk"); el.textContent = clockText(s, w); el.classList.toggle("slow", !w && Date.now() - s >= SLOW_MIN * 60000); });
}
setInterval(tickClocks, 20000);
const playerDoc = p => ({ name: p.name, team: p.team || "", tid: p.tid, scores: p.scores || {}, pen: p.pen || {}, ch: p.ch || {}, ...(p.pw && Object.keys(p.pw).length ? { pw: p.pw } : {}), joinedAt: p.joinedAt || Date.now() });
// The team's challenge card: a count while some have done it, an ink stamp once the whole team has.
// v606: in the lobby, what the night is played for, in one card: the challenges, the duel, and the awards with what each is worth.
function stakesCard(G) {
  const aw = [...(G.meta.awards || [])].sort((x, y) => /bilde/i.test(y.title) - /bilde/i.test(x.title)), ch = G.holes.some(h => h.challenge);
  const it = [ch && ["ic-ch", "Utfordring på hvert hull", "Klarer dere den, får dere −1 hver"], G.mode === "teams" && G.teams.length > 1 && ["ic-duel", "Én duell per lag", `Utfordre et lag på et hull. Færrest slurker i snitt får −${DUEL_BONUS}`],
    ...aw.map(a => [/bilde/i.test(a.title) ? "ic-cam" : /lagnavn/i.test(a.title) ? "ic-tag" : "ic-star", a.title, /bilde/i.test(a.title) ? `Ta lagbildet i appen. Vinneren får −${+a.bonus || 0}` : `Lagene stemmer. Vinneren får −${+a.bonus || 0}`])].filter(Boolean);
  if (it.length < 2) return "";
  return `<section class="stakes"><span class="label">Dette spiller dere om i kveld</span>${it.map(([e, t, x], k) => `<div class="stk1" style="--k:${k}">${e.startsWith("ic-") ? `<span class="ske ${e}" aria-hidden="true"></span>` : `<span class="ske" aria-hidden="true">${e}</span>`}<span class="grow"><b>${esc(t)}</b><small>${esc(x)}</small></span></div>`).join("")}</section>`;
}
function chCard(tm, i, h) {
  if (!h.challenge) return "";
  const n = tm.players.length, got = tm.players.filter(p => p.ch?.[i]).length, key = `${tm.id}:${i}`;
  if (n && got === n) {
    view.chSeen ||= new Set(); const fresh = !view.chSeen.has(key); view.chSeen.add(key);
    return challengeBlock(h, `<span class="chstamp ${fresh ? "fresh" : ""}" aria-label="Hele laget klarte den">Klart<i>−1</i></span>`, "cleared");
  }
  (view.chSeen ||= new Set()).delete(key);
  return challengeBlock(h, `<p class="small muted" style="margin:4px 0 0">${got ? `${got} av ${n} har klart den. Trykk ★ ved navnet for resten.` : "Klarte dere den? Trykk ★ ved navnet, eller «Hele laget» under."}</p>`);
}
// v600: team duels. On its current hole a team can challenge one other team that hasn't finished the same hole yet;
// whichever team ends the hole with fewer sips per player gets −1 on the board. One challenge per team per night.
const fmtSips = v => (Math.round(v * 10) / 10).toString().replace(".", ",");
const duelPair = (G, a, b) => (G.duels || []).some(d => (d.from === a && d.to === b) || (d.from === b && d.to === a));
function duelTargets(G, tm, i) {
  if (G.mode !== "teams" || G.status === "done" || tm.done || tm.duel || Math.min(tm.hole, G.holes.length - 1) !== i) return [];
  if (tm.players.length && tm.players.every(p => Number.isFinite(p.scores[i]))) return [];
  return G.teams.filter(t => t.id !== tm.id && t.players.length && !t.done && t.hole <= i && !t.players.every(p => Number.isFinite(p.scores[i])) && !duelPair(G, tm.id, t.id));
}
// v607: from the second bar on, a team that still has its duel gets one quiet suggestion per hole: the team on the same bar
// (or the one right behind), with a button that opens the challenge. «Ikke nå» hides it for that hole.
function duelNudge(G, tm, i) {
  if (i < 1 || (view.duelNo ||= {})[G.gid + ":" + i]) return "";
  const ts = duelTargets(G, tm, i); if (!ts.length) return "";
  const t = ts.find(t => t.hole === i) || ts.sort((a, b) => b.hole - a.hole)[0], same = t.hole === i;
  return `<section class="duelnudge"><span class="dnico" aria-hidden="true"></span><div class="grow"><strong>${same ? `${esc(t.name)} er på samme bar` : `${esc(t.name)} er like bak`}</strong><span class="small">Utfordre dem til duell. Færrest slurker i snitt her får −${DUEL_BONUS}.</span></div><div class="dnbtns"><button class="soft" id="dnyes">Utfordre</button><button class="ghost tiny" id="dnno">Ikke nå</button></div></section>`;
}
function duelSheet(G, tm, i) {
  const ts = duelTargets(G, tm, i), h = G.holes[i]; if (!ts.length) return;
  openSheet(`<div class="duelbox"><span class="label">Lagduell på ${esc(h.name)}</span><h3>Hvem vil dere slå?</h3>
      <p class="small muted">Laget med færrest slurker i snitt på dette hullet får −1. Uavgjort gir ingen noe. Dere har én utfordring i kveld, så velg med omhu.</p>
      <div class="stack">${ts.map(t => `<button class="list-btn duelpick" data-duelto="${esc(t.id)}"><span class="pemo" aria-hidden="true">${esc(t.emoji)}</span><span class="grow"><strong>${esc(t.name)}</strong><span class="muted small">${t.hole < i ? `På hull ${t.hole + 1}, kommer etter` : "På samme hull nå"}</span></span><span class="chip">Utfordre</span></button>`).join("")}</div></div>`, el => {
    el.querySelectorAll("[data-duelto]").forEach(b => b.onclick = () => {
      const g = data.G || G, me = g.byId[tm.id], t = g.byId[b.dataset.duelto];
      if (!me || !t || me.duel) { closeSheet(); return toast("Dere har allerede en duell i kveld", "⚔️"); }
      if (put(g.gid, "teams/" + me.id, teamDoc({ ...me, duel: { to: t.id, hole: i, at: Date.now() } }))) { track("duell"); feedPost(g.gid, `${me.name} utfordret ${t.name} til duell på ${h.name}`, "⚔️", { team: me.id, kind: "duel" }); }
      view.duelAt = { k: me.id, at: Date.now() };
      closeSheet(); buzz(50); toast(`Duellen er i gang! Færrest slurker vinner −${DUEL_BONUS}.`, "⚔️"); refresh();
    });
  });
}
function duelAlert(G, d) {
  const a = G.byId[d.from], me = G.byId[d.to], h = G.holes[d.hole]; if (!a || !me || !h || document.querySelector(".duelalert")) return;
  buzz([30, 60, 30, 60, 80]);
  openSheet(`<div class="duelalert"><div class="dafoes" aria-hidden="true"><span>${esc(a.emoji)}</span><b>⚔️</b><span>${esc(me.emoji)}</span></div>
      <span class="label">Dere er utfordret</span><h3>${esc(a.name)} utfordrer dere til duell!</h3>
      <p>På hull ${d.hole + 1}, ${esc(h.name)}, vinner laget med færrest slurker i snitt. Vinneren får −${DUEL_BONUS} på tavla.</p>
      <button class="primary full" id="daok">Vi tar den! ⚔️</button></div>`, el => { el.querySelector("#daok").onclick = () => { buzz(); closeSheet(); }; });
}
// v611: a tug-of-war under the open duel: each side's average so far (from the players already scored), and a marker
// that leans toward whoever is ahead. It slides from where it was when a new score comes in.
function duelTug(G, d, tm, foe) {
  const part = t => { const ps = t.players.filter(p => Number.isFinite(p.scores[d.hole])); return { n: ps.length, of: t.players.length, v: ps.length ? ps.reduce((s, p) => s + holeTotal(p, d.hole), 0) / ps.length : null }; };
  const a = part(tm), b = part(foe); if (!a.n && !b.n) return "";
  const p = a.v != null && b.v != null ? Math.max(10, Math.min(90, 50 + (b.v - a.v) * 14)) : 50, k = d.from + ">" + d.to, o = (view.tug ||= {})[k];
  if (!o || o.p !== p) view.tug[k] = { p, from: o ? o.p : 50, at: Date.now() };
  const t = view.tug[k], age = Math.min(Date.now() - t.at, 700), lead = a.v != null && b.v != null && Math.abs(a.v - b.v) > 1e-9 ? (a.v < b.v ? "us" : "them") : "";
  const side = (x, who) => `${who} ${x.v == null ? "–" : fmtSips(x.v)}<small>${x.n} av ${x.of} ført</small>`;
  return `<div class="dltug${lead ? " l" + lead : ""}" style="--p:${p}%;--p0:${t.from}%;--td:-${age}ms" role="img" aria-label="Så langt: dere ${a.v == null ? "har ikke ført" : fmtSips(a.v) + " i snitt"}, ${esc(foe.name)} ${b.v == null ? "har ikke ført" : fmtSips(b.v) + " i snitt"}"><span class="tgus" aria-hidden="true">${side(a, "Dere")}</span><span class="tgbar" aria-hidden="true"><i></i></span><span class="tgthem" aria-hidden="true">${side(b, esc(foe.name))}</span></div>`;
}
// The duel card: shown on the duel's hole, and as a short reminder on the team's current hole while it is open.
function duelCards(G, tm, i) {
  const at = Math.min(tm.hole, G.holes.length - 1);
  return (G.duels || []).filter(d => d.from === tm.id || d.to === tm.id).map(d => {
    const r = duelResult(G, d), mine = d.from === tm.id, foe = G.byId[mine ? d.to : d.from], h = G.holes[d.hole];
    if (!foe || !h) return "";
    const us = mine ? r.a : r.b, them = mine ? r.b : r.a, k = d.from + ">" + d.to;
    if (r.settled) { // tell the group chat once; any phone involved may be the one that sees it first
      if (!(view.duelPosted ||= {})[k] && !(G.feed || []).some(f => f.once === "duel:" + k)) { view.duelPosted[k] = 1; const wf = r.winner === d.from, w = G.byId[r.winner], l = G.byId[wf ? d.to : d.from];
        feedPost(G.gid, w ? `${w.name} vant duellen mot ${l.name} på ${h.name}, ${fmtSips(wf ? r.a : r.b)} mot ${fmtSips(wf ? r.b : r.a)} slurker` : `Duellen mellom ${G.byId[d.from].name} og ${G.byId[d.to].name} på ${h.name} endte uavgjort`, "⚔️", { team: r.winner || d.from, kind: "duel", once: "duel:" + k }); }
      const seen = (view.duelSeen ||= {})[k] ??= Date.now();
      if (d.hole !== i && !(i === at && Date.now() - seen < 90000)) return "";
      const won = r.winner === tm.id, tie = !r.winner;
      return `<section class="duelcard done ${won ? "won" : tie ? "tie" : "lost"}"><span class="dlico" aria-hidden="true">${won ? "🏆" : tie ? "🤝" : "⚔️"}</span><div class="grow"><span class="label">Duell mot ${esc(foe.name)} · ${esc(h.name)}</span><strong>${won ? `Dere vant duellen! <b class="dlb">−${DUEL_BONUS}</b>` : tie ? "Uavgjort. Ingen får noe" : `${esc(foe.name)} vant duellen`}</strong><span class="small">Dere ${fmtSips(us)} · ${esc(foe.name)} ${fmtSips(them)} slurker i snitt</span></div></section>`;
    }
    if (d.hole !== i && i !== at) return "";
    const fresh = view.duelAt?.k === d.from && Date.now() - view.duelAt.at < 1200, other = d.hole !== i;
    const st = other ? (d.hole > i ? `Duellen er på hull ${d.hole + 1}, ${esc(h.name)}` : us == null ? `Dere har ikke ført alle på hull ${d.hole + 1} ennå` : `Dere tok ${fmtSips(us)} i snitt. Venter på ${esc(foe.name)}`)
      : them != null ? `${esc(foe.name)} tok ${fmtSips(them)} i snitt. Slå det!` : us != null ? `Dere tok ${fmtSips(us)} i snitt. Venter på ${esc(foe.name)}` : mine ? `Færrest slurker i snitt vinner −${DUEL_BONUS}` : `${esc(foe.name)} utfordret dere. Færrest slurker i snitt vinner −${DUEL_BONUS}`;
    return `<section class="duelcard${fresh ? " in" : ""}"><span class="dlico" aria-hidden="true">⚔️</span><div class="grow"><span class="label">Duell${other ? "" : " på dette hullet"}</span><strong><span aria-hidden="true">${esc(tm.emoji)}</span> ${esc(tm.name)} <i>mot</i> <span aria-hidden="true">${esc(foe.emoji)}</span> ${esc(foe.name)}</strong><span class="small">${st}</span>${other ? "" : duelTug(G, d, tm, foe)}</div></section>`;
  }).join("");
}
// A team that just joined slides into the list, and a team that just said "klare" gets its stamp; both only once.
// Redraws inside the animation window (live echoes) carry on from where it was instead of restarting.
// "Kari, Per og Lise" for a small team; "Kari, Per og 3 til" for a big one, so a card never ends in "…".
function nameList(ps) {
  const n = ps.map(p => esc(p.name));
  if (n.length <= 3) return n.length > 1 ? n.slice(0, -1).join(", ") + " og " + n[n.length - 1] : n[0] || "";
  return `${n.slice(0, 2).join(", ")} og ${n.length - 2} til`;
}
function lobbyFresh(G, t) {
  const seen = data.lobbySeen ||= {}, at = Date.now(), first = !data.lobbyInit;
  const prev = seen[t.id];
  if (!prev) seen[t.id] = { joined: first ? 0 : at, ready: t.ready ? (first ? 0 : at) : null };
  else if (t.ready && prev.ready == null) prev.ready = at;
  else if (!t.ready) prev.ready = null;
  const e = seen[t.id], el = k => e[k] && at - e[k] < 600 ? at - e[k] : -1;
  return { join: el("joined"), ready: el("ready") };
}
// live: the same card on the «Lagene» tab during the round, with place and hole instead of readiness.
// v530: an open seat under the teams, so a lobby with one team doesn't look finished. Tapping it shares the link.
function seatCard(G) {
  const n = G.teams.length, one = n === 1;
  return `<button class="seatcard${one ? " lone" : ""}" id="seatshare"><span class="seatbadge" aria-hidden="true">+</span><span class="grow"><span class="mno" aria-hidden="true">Medlem nr. ${String(n + 1).padStart(2, "0")}</span><b>${one ? "Plass til flere lag" : "Ledig plass"}</b><small>${one ? "Pubgolf er morsommere med noen å slå. Del lenken i gruppechatten." : "Del lenken, så kan flere lag bli med."}</small></span><span class="seatgo" aria-hidden="true">${ICON.share}</span></button>`;
}
// v532: the walk card says who else is heading to the same bar, or that you're first out, so the walk feels like part of the race.
function walkCompany(G, tm, i, here = false) { // v555: once they have arrived the line speaks from the bar
  const others = G.teams.filter(t => t.id !== tm.id && !t.done && t.players?.length);
  if (!others.length) return "";
  const same = others.filter(t => (t.hole | 0) === i), there = same.filter(t => t.players.some(p => Number.isFinite(p.scores[i]))), way = same.filter(t => !there.includes(t));
  const behind = others.every(t => (t.hole | 0) < i);
  const face = ts => `<span class="wcf" aria-hidden="true">${ts.slice(0, 3).map((t, k) => `<i style="--k:${k}">${esc(t.emoji)}</i>`).join("")}</span>`;
  const names = ts => ts.length > 2 ? `${ts.length} lag` : esc(listNames(ts.map(t => t.name)));
  const line = there.length ? [there, here ? `${names(there)} er her også` : `${names(there)} er allerede der`, "there"] : way.length ? [way, here ? `${names(way)} er på vei hit` : `${names(way)} skal også dit`, "way"] : behind ? [[], here ? "Dere kom først hit" : "Dere er først ute hit", "first"] : null;
  if (!line) return "";
  return `<p class="wkco ${line[2]}">${line[0].length ? face(line[0]) : `<span class="wcf" aria-hidden="true"><i>🥇</i></span>`}<span>${line[1]}</span></p>`;
}
// v592: in the lobby too, each team card says whether the team has its photo for «Beste lagbilde» yet
const picAwardOn = G => (G.meta.awards || []).some(a => /bilde/i.test(a.title));
function lobbyTeam(G, t, me, host, live = false) {
  const mine = me && me.id === t.id, f = lobbyFresh(G, t);
  // v477: a team that moves on to the next bar gets its hole chip bumped, so the Lag tab shows who just moved
  const hk = G.gid + ":" + t.id, hs = (view.lagHole ||= {}), now = (t.done ? 99 : t.hole) | 0;
  if (live && hk in hs && hs[hk].h !== now) hs[hk] = { h: now, at: Date.now() }; else if (!(hk in hs)) hs[hk] = { h: now, at: 0 };
  const mv = live && hs[hk].at ? Date.now() - hs[hk].at : 1e9;
  return `<div class="lteam ${t.ready ? "ready" : ""} ${mine ? "mine" : ""} ${f.join >= 0 ? "fresh" : ""} ${f.ready >= 0 ? "justready" : ""}${live && t.photo ? " haspic" : ""}${live && t.players.length ? " tap" : ""}" style="--nc:${tint(t.k)};--ej:${Math.max(0, f.join)}ms;--er:${Math.max(0, f.ready)}ms" data-lt="${esc(t.id)}" role="listitem">
    ${teamBadge(t, "big")}
    <div class="grow"><span class="mno">${live ? teamTag(G, t, me) : `Medlem nr. ${String(t.k + 1).padStart(2, "0")}${mine ? " · dere" : ""}`}</span><strong class="tnm${longWord(t.name) >= 10 ? " lw" : ""}" title="${esc(t.name)}">${live && t.players.length ? `<button class="tnw tnbtn" data-tsheet="${esc(t.id)}" style="--lw:${longWord(t.name)}" aria-label="${esc(t.name)}: se spillerne">${esc(t.name)}</button>` : `<span class="tnw" style="--lw:${longWord(t.name)}">${esc(t.name)}</span>`}</strong><span class="small">${nameList(t.players) || "Ingen spillere ennå"}</span>${live && G.status === "live" && !t.photo && t.players.length ? `<span class="nopictag">📷 ${mine ? "Dere mangler lagbilde" : "Mangler lagbilde"}</span>` : ""}${!live && G.status === "lobby" && picAwardOn(G) ? (t.photo ? `<span class="picoktag">📸 Lagbilde tatt</span>` : `<span class="nopictag">📷 ${mine ? "Dere mangler lagbilde" : "Mangler lagbilde"}</span>`) : ""}${live && G.status === "live" ? claimTrack(G, t, mv < 1400) : ""}</div>
    ${live ? `<span class="tstat"><span class="chip${mv < 1400 ? ` moved" style="--mv:-${mv}ms` : ""}">${t.done ? "🏁 I mål" : "Hull " + (Math.min(t.hole, G.holes.length - 1) + 1)}</span>${teamAvgChip(G, t)}</span>` : t.ready ? `<span class="readytag" aria-label="Klare">Klare<i>✓</i></span>` : `<span class="waitklar"><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span><small>ikke klare</small></span>`}
    ${host && !mine ? `<button class="ghost xbtn" data-rmteam="${esc(t.id)}" aria-label="Fjern ${esc(t.name)}">✕</button>` : ""}
  </div>`;
}
function bindTeamRemove(G) {
  app.querySelectorAll("[data-rmteam]").forEach(b => {
    b.onclick = () => {
      if (!b.dataset.armed) { b.dataset.armed = 1; buzz(20); b.textContent = G.status === "lobby" ? "Fjern laget?" : "Fjern laget og slurkene?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "✕"; } }, 3000); return; }
      const t = G.byId[b.dataset.rmteam]; if (!t) return;
      t.players.forEach(p => remove(G.gid, "players/" + p.id)); remove(G.gid, "teams/" + t.id);
      if (G.status !== "lobby") feedPost(G.gid, `${t.name} ble tatt ut av runden`, "👋");
      toast(`${t.name} er fjernet`, "👋"); refresh();
    };
  });
}
// The team photo is shown once before it goes out: it replaces the old one and is what the others vote on.
function previewPhoto(G, tm, url) {
  const aw = (G.meta.awards || []).find(a => /bilde/i.test(a.title));
  openSheet(`<div class="picprev"><span class="label">${tm.photo ? "Nytt lagbilde" : "Lagbildet"}</span>
      <figure class="ppol"><img src="${url}" alt="Forhåndsvisning av lagbildet"><figcaption>${esc(tm.emoji)} ${esc(tm.name)}</figcaption><span class="ppstamp" aria-hidden="true">${aw ? "Med!" : "Lagt ut"}</span></figure>
      ${aw ? `<p class="small">Er med i «${esc(aw.title)}». De andre lagene stemmer, og vinneren får −${aw.bonus} slag.</p>` : ""}
      ${tm.photo ? `<p class="small muted">Det gamle bildet blir byttet ut.</p>` : ""}
    </div>
    <div class="row nowrap"><button class="soft grow" id="picagain">Ta et nytt</button><button class="primary grow" id="picuse">Bruk bildet ✓</button></div>`, el => {
    el.querySelector("#picagain").onclick = () => { closeSheet(); takePhoto(data.G || G, tm); };
    el.querySelector("#picuse").onclick = async e => {
      const g = data.G || G, t = g.byId?.[tm.id] || tm, btn = e.currentTarget;
      if (btn.disabled) return; btn.disabled = true; el.querySelector("#picagain").disabled = true;
      if (!put(g.gid, "photos/" + t.id, { img: url, at: Date.now() })) { btn.disabled = false; el.querySelector("#picagain").disabled = false; return; }
      track("lagbilde");
      // The print gets a stamp and tips into the pile before the sheet goes, so «sent» is something you see.
      buzz(30); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { el.querySelector(".ppol")?.classList.add("sent"); btn.textContent = "Lagt ut ✓"; await new Promise(r => setTimeout(r, 520)); }
      closeSheet(); view.picIn = { tid: t.id, at: Date.now() };
      feedPost(g.gid, `${t.name} tok lagbilde!`, "📸", { team: t.id }); confetti(50); toast((aw ? "Lagbildet er med i kåringen" : "Lagbildet er lagt ut") + offNote(), "📸"); refresh();
    };
  });
}
function myTeamCard(G, me) {
  const fresh = view.freshTeam?.id === me.id && Date.now() - view.freshTeam.at < 900;
  const since = o => o ? Date.now() - o.at : 1e9, dv = me.photo && view.picIn?.tid === me.id ? since(view.picIn) : 1e9, mi = since(view.mateIn);
  return `<section class="teamcard mycard${fresh ? " fresh" : ""}" style="--nc:${tint(me.k)}${dv < 1400 ? `;--dv:-${dv}ms` : ""}${mi < 600 ? `;--mi:-${mi}ms` : ""}">
    <div class="teamhead">${teamBadge(me, "big wob" + (dv < 1400 ? " develop" : ""))}<div class="grow"><span class="label">Dere er</span><strong${longWord(me.name) >= 9 ? ` class="lw" style="--lw:${longWord(me.name)}"` : ""}>${esc(me.name)}</strong></div></div>
    <button class="soft photobtn${!me.photo && view.freshTeam?.id === me.id && Date.now() - view.freshTeam.at < 3200 ? " shine" : ""}" id="teamphoto"${!me.photo && view.freshTeam?.id === me.id && Date.now() - view.freshTeam.at < 3200 ? ` style="--sh:-${Date.now() - view.freshTeam.at}ms"` : ""}><span><span class="pcam" aria-hidden="true"></span> ${me.photo ? "Ta nytt lagbilde" : "Ta lagbilde"}</span><small>${me.photo ? "" : (pa => pa ? `Kan gi −${pa.bonus} slag i «${esc(pa.title)}»` : "Havner på tavla og i resultatet")((G.meta.awards || []).find(a => /bilde/i.test(a.title)))}</small></button>
    ${me.photo && (G.meta.awards || []).some(a => /bilde/i.test(a.title)) ? `<span class="picin">✓ Med i kåringen av beste lagbilde</span>` : ""}
    <div class="namechips">${me.players.map(p => `<button class="pen${mi < 600 && view.mateIn.id === p.id ? " matein" : ""}" data-rmp="${esc(p.id)}" aria-label="Fjern ${esc(p.name)}">${esc(p.name)} <span aria-hidden="true">✕</span></button>`).join("")}</div>
    <form class="row nowrap" id="addmate"><input id="in-mate" maxlength="30" placeholder="Ny spiller" aria-label="Navn" enterkeyhint="done"><button class="soft" type="submit">Legg til</button></form>
    <button class="ghost tiny" id="leaveteam">Feil lag? Bytt lag på denne mobilen</button>
  </section>`;
}
function bindMyTeam(G, me) {
  if (!me) return;
  document.getElementById("addmate")?.addEventListener("submit", e => {
    e.preventDefault(); const inp = document.getElementById("in-mate"), n = inp.value.trim().slice(0, 30); if (!n) return;
    const pid = uid(8); view.mateIn = { id: pid, at: Date.now() };
    put(G.gid, "players/" + pid, { name: n, tid: me.id, team: me.name, scores: {}, pen: {}, ch: {}, joinedAt: Date.now() });
    inp.value = ""; buzz(); refresh(); document.getElementById("in-mate")?.focus();
  });
  app.querySelectorAll(".mycard [data-rmp]").forEach(b => b.onclick = () => {
    if (me.players.length <= 1) return toast("Laget trenger minst én spiller", "🙃");
    const pl = me.players.find(p => p.id === b.dataset.rmp);
    if (!b.dataset.armed) { const was = b.firstChild.textContent; b.dataset.armed = 1; b.classList.add("on"); b.firstChild.textContent = "Fjerne? ";
      if (pl && scoredCount(pl)) toast(`${pl.name} har slurker på ${scoredCount(pl)} hull. De teller ikke lenger om ${pl.name} fjernes.`, "⚠️");
      setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.classList.remove("on"); b.firstChild.textContent = was; } }, 4000); return; }
    remove(G.gid, "players/" + b.dataset.rmp); if (pl) toast(`${pl.name} er tatt av laget`, "👋"); refresh();
  });
  document.getElementById("teamphoto")?.addEventListener("click", () => takePhoto(G, me));
  document.getElementById("leaveteam")?.addEventListener("click", e => {
    if (!e.target.dataset.armed) { e.target.dataset.armed = 1; e.target.textContent = "Sikker? Laget blir liggende igjen. Trykk igjen"; return; }
    ls.set(myTeamKey(G.gid), null); refresh();
  });
}
function countdown() {
  document.querySelector(".countdown")?.remove();
  const el = document.createElement("div"); el.className = "countdown"; el.setAttribute("role", "status"); document.body.appendChild(el);
  const steps = ["3", "2", "1", "TEE OFF!"]; let k = 0, timer;
  // A tap skips straight to «TEE OFF!» and the round, for those already standing at the bar.
  el.addEventListener("click", () => { if (k < 3) { clearTimeout(timer); k = 3; tick(); } else if (k === 4) { clearTimeout(timer); k = 5; tick(); } });
  const tick = () => {
    if (k >= steps.length) { el.classList.add("out"); setTimeout(() => el.remove(), 380); return; }
    const h0 = data.G?.holes?.[0]; // the tee-off frame says where to walk
    el.innerHTML = `<span class="${k === 3 ? "go" : ""}">${steps[k]}</span>${k === 3 ? MASCOT + (h0 ? `<p class="cdfirst">Første hull<b>${esc(h0.name)}</b><i>${esc(h0.drink)} · par ${h0.par}</i></p>` : "") : ""}`;
    buzz(k === 3 ? 80 : 25); if (k === 3) confetti(150);
    k++; timer = setTimeout(tick, k === 4 ? 1900 : 800);
  };
  tick();
}

// The big reveal when the last team is in: drumroll, then the winner.
function ceremony(G) {
  if (document.querySelector(".ceremony")) return;
  ls.set("pubgolf.cer." + G.gid, true);
  const { teamRows, rows } = standings(G);
  let top = teamRows.filter(r => r.started || r.bonus);
  // A referee night without teams: each player gets the podium, the medals and the spoon instead.
  const solo = !top.length;
  if (solo) top = rows.filter(r => r.thru).map(r => ({ rank: 1 + rows.filter(x => x.thru && x.toPar < r.toPar).length, total: r.toPar, won: [], tm: { name: r.p.name, emoji: soloEmoji(G, r.p.name) } }));
  const win = top[0], tie = top[1] && Math.abs(top[1].total - top[0].total) < 1e-9;
  const who = win ? (tie ? top.filter(r => r.rank === 1).map(r => r.tm.emoji).join(" ") : win.tm.emoji) : "🏆";
  const name = win ? (tie ? "Delt seier!" : win.tm.name) : (rows[0]?.p.name || "Alle");
  const vsPar = r => fmtAvg(r.total) === "E" ? "Akkurat på par" : fmtAvg(r.total) + " mot par";
  const medal = r => r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : "🥉";
  // Third, then second, get their own moment before the winner. Skipped when the top is shared.
  const below = win && !tie ? top.filter(r => r.rank > 1 && r.rank <= 3).slice(0, 4) : []; // a shared bronze is revealed together (v440)
  const pre = [...new Set(below.map(r => r.rank))].sort((a, b) => b - a).map(k => below.filter(r => r.rank === k));
  const titles = computeTitles(G, rows).slice(0, 3);
  // Four teams or more: the last one gets the wooden spoon first, before the medals.
  const lastRank = top.length ? top[top.length - 1].rank : 0;
  const spoon = win && !tie && top.length >= 4 && lastRank > 3 ? top.filter(r => r.rank === lastRank) : [];
  const el = document.createElement("div"); el.className = "ceremony"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Premieutdeling"); el.setAttribute("aria-live", "polite");
  if (G.meta.jul) el.classList.add("jul"); // snow falls behind the prize-giving
  el.innerHTML = `<div class="drum"><span class="drumemo">${G.meta.jul ? "🔔" : "🥁"}</span><h2>${pre.length ? "Premieutdeling!" : "Og vinneren er …"}</h2><p class="small">Trykk for å hoppe rett til vinneren</p></div>`;
  document.body.appendChild(el); buzz(20);
  let timers = [], final = false;
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  const showPlace = rs => {
    const r = rs[0], one = rs.length === 1, me = !solo && rs.some(x => x.tm.id === myTeamId(G.gid)); // v553: your own podium moment says so
    el.innerHTML = `<div class="reveal place${me ? " mine" : ""}" data-rank="${r.rank}"><span class="pmed">${medal(r)}</span><span class="tag">${one ? "" : "DELT "}${r.rank}. PLASS</span>
      ${one && r.tm.photo ? `<img class="pphoto" src="${r.tm.photo}" alt="">` : `<span class="pemo">${rs.map(x => esc(x.tm.emoji)).join(" ")}</span>`}<h2>${esc(listNames(rs.map(x => x.tm.name)))}</h2><p class="wsub">${vsPar(r)}</p>${one && (r.won?.length || r.duels) ? `<p class="wawards medaw">${[...(r.won || [])].sort((a, b) => /bilde/i.test(b) - /bilde/i.test(a)).map((w, j) => `<span style="--j:${j}">${AWARD_EMO[w] || "⭐"} ${esc(w)}</span>`).join("")}${r.duels ? `<span style="--j:${(r.won || []).length}">⚔️ ${r.duels === 1 ? "Vant duellen" : `Vant ${r.duels} dueller`}</span>` : ""}</p>` : ""}${me ? `<p class="cerdere">Det er dere! <span aria-hidden="true">🎉</span></p>` : ""}</div>`;
    buzz(me ? 80 : 40); confetti(me ? 90 : 30);
  };
  let awSeen = false;
  const showWinner = () => {
    if (final) return; final = true; timers.forEach(clearTimeout);
    const rest = win && !tie ? top.filter(r => r.rank > 1 && r.rank <= 3).slice(0, 4) : []; // shared bronze: both get their chip
    // Everyone below the podium still hears where they ended up.
    // The best-photo winner's picture gets its moment too, unless it already fills the top as the overall winner's.
    const picI = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title)), pw = picI >= 0 ? awardResult(G, picI).winner : "";
    const picWin = pw && G.byId[pw]?.photo && !(win && !tie && win.tm.id === pw) && !awSeen ? G.byId[pw] : null;
    const mine = !solo && top.find(r => r.tm.id === myTeamId(G.gid));
    const mineLine = mine && mine.rank > 3 ? `<p class="cermine">${esc(mine.tm.emoji)} Dere ble nr. ${mine.rank} av ${top.length}${spoon.includes(mine) ? " og tar med Treskjeen hjem 🥄" : ` · ${esc(vsPar(mine).replace("Akkurat", "akkurat"))}`}</p>` : "";
    el.innerHTML = `<div class="reveal"><span class="tag">${G.meta.jul ? "Julemester" : "Vinner"}</span>${win && !tie && win.tm.photo ? `<img class="wphoto" src="${win.tm.photo}" alt="Lagbildet til ${esc(win.tm.name)}">` : ""}<span class="wemo ${win && !tie && win.tm.photo ? "small" : ""}">${esc(who)}</span><h1>${esc(name)}</h1>
      ${win && tie ? `<p class="wnames">${esc(listNames(top.filter(r => r.rank === 1).map(r => r.tm.name)))}</p>` : ""}${win ? `<p class="wsub">${vsPar(win)}</p>${tie ? `<p class="tiebreak"><span class="rps" aria-hidden="true"><i>✊</i><i>✋</i><i>✌️</i></span><span>Vil dere ha én vinner? Ta stein, saks, papir om pokalen.</span></p>` : ""}${win.won.length || win.duels ? `<p class="wawards">${[...win.won].sort((a, b) => /bilde/i.test(b) - /bilde/i.test(a)).map((w, j) => `<span style="--j:${j}">${AWARD_EMO[w] || "⭐"} ${esc(w)}</span>`).join("")}${win.duels ? `<span style="--j:${win.won.length}">⚔️ ${win.duels === 1 ? "Vant duellen" : `Vant ${win.duels} dueller`}</span>` : ""}</p>` : ""}` : ""}
      ${rest.length ? `<div class="cerpod">${rest.map(r => `<span${r.tm.id === myTeamId(G.gid) && !solo ? ` class="me"` : ""}><b>${medal(r)}</b><em class="cpn">${esc(r.tm.emoji)} ${esc(r.tm.name)}</em><i>${esc(fmtAvg(r.total))}</i>${r.tm.id === myTeamId(G.gid) && !solo ? `<small class="cpme">dere</small>` : ""}</span>`).join("")}</div>` : ""}
      ${mineLine}
      ${picWin ? `<div class="cerpic"><img src="${picWin.photo}" alt="Lagbildet til ${esc(picWin.name)}"><span><small>${esc(G.meta.awards[picI].title)}</small><b>${esc(picWin.emoji)} ${esc(picWin.name)}</b></span></div>` : ""}
      ${titles.length ? `<div class="certitles"><span class="ctl">Kveldens titler</span>${titles.map(x => `<span class="ct"><b>${x.e}</b><strong>${esc(x.t)}</strong>${esc(listNames(x.who.map(p => p.name)))}</span>`).join("")}</div>` : ""}
      <button class="primary" id="cerclose">Se hele tavla</button>${storySlides(G).length > 2 ? `<button class="ghost cerstory" id="cerstory"><span aria-hidden="true">▶</span> Se kveldens historie</button>` : ""}<button class="ghost cershare" id="cershare">📸 Del resultatet som bilde</button></div>`;
    confetti(200); buzz(120); setTimeout(() => confetti(140), 900);
    el.querySelector("#cerclose").onclick = close;
    // v468: a keyboard or screen reader user lands on «Se hele tavla» once the winner is out
    setTimeout(() => { const b = el.isConnected && el.querySelector("#cerclose"); if (b && !el.contains(document.activeElement)) b.focus({ preventScroll: true }); }, 400);
    el.querySelector("#cerstory")?.addEventListener("click", e => { e.stopPropagation(); close(); setTimeout(() => storyOpen(data.G || G), 500); }); // v604
    el.querySelector("#cershare").onclick = () => { close(); setTimeout(() => { toast("Lager bildet …", "📸"); shareResult(data.G || G); }, 400); };
  };
  let at = 1900;
  if (spoon.length) {
    later(at, () => { el.innerHTML = `<div class="reveal place spoon"><span class="pmed">🥄</span><span class="tag">TRESKJEEN</span><span class="pemo">${spoon.map(x => esc(x.tm.emoji)).join(" ")}</span><h2>${esc(listNames(spoon.map(x => x.tm.name)))}</h2><p class="wsub">Sist, men ikke glemt. ${solo && spoon.length === 1 ? "Du spanderer" : "Dere spanderer"} neste runde?</p></div>`; buzz(30); bar("spoon"); });
    at += 2300;
  }
  // The awards get their own moment before the medals: they decide strokes, and the best photo deserves to be seen big.
  // The photo comes last of the awards: it is the one people played for, so it closes the round of awards as the big reveal.
  const awWins = solo ? [] : (G.meta.awards || []).map((a, i) => ({ a, t: G.byId[awardResult(G, i).winner] })).filter(x => x.t).sort((x, y) => /bilde/i.test(x.a.title) - /bilde/i.test(y.a.title));
  if (awWins.length) {
    later(at, () => { awSeen = true; el.innerHTML = `<div class="reveal place awstep"><span class="tag">KÅRINGENE</span><div class="awlist">${awWins.map(({ a, t }, k) => {
      const pic = /bilde/i.test(a.title) && t.photo;
      return `<div class="awrow${pic ? " pic" : ""}" style="--k:${k}">${pic ? `<figure class="awpol"><img src="${t.photo}" alt="Lagbildet til ${esc(t.name)}"><figcaption>${esc(t.emoji)} ${esc(t.name)}</figcaption><i class="awstamp" aria-hidden="true">Vinner<em>−${a.bonus}</em></i></figure><span><b class="awpt">📸 ${esc(a.title)}</b><small>${G.mode === "teams" ? "Lagene stemte" : "Kåret"} <i class="nw">· −${a.bonus} slag</i></small></span>` : `<span class="awe">${AWARD_EMO[a.title] || "⭐"}</span><span><small>${esc(a.title)}</small><b class="lw" style="--lw:${Math.max(9, longWord(t.name))}">${esc(t.emoji)} ${esc(t.name)}</b></span><em class="awbon" title="${a.bonus} slag i trekk">−${a.bonus}</em>`}</div>`; }).join("")}</div></div>`; buzz(30); confetti(40); bar("aw"); });
    at += 1600 + awWins.length * 700 + (awWins.some(({ a, t }) => /bilde/i.test(a.title) && t.photo) ? (matchMedia("(prefers-reduced-motion: reduce)").matches ? 1200 : 2200) : 0); // the winning photo gets a beat to be looked at, longer while it develops (v475)
  }
  // v578: a row of steps at the bottom shows how far the prize-giving has come and what is left, with the skip hint kept in view.
  const steps = [...(spoon.length ? [["spoon", "🥄", "Treskjeen"]] : []), ...(awWins.length ? [["aw", "⭐", "Kåringene"]] : []), ...pre.map(r => ["p" + r[0].rank, medal(r[0]), r[0].rank + ". plass"]), ["win", "🏆", "Vinneren"]];
  const bar = key => {
    if (steps.length < 2 || final) return;
    const i = steps.findIndex(s => s[0] === key);
    el.querySelector(".cersteps")?.remove();
    el.insertAdjacentHTML("beforeend", `<div class="cersteps" aria-hidden="true"><ol>${steps.map((s, j) => `<li class="${j < i ? "past" : j === i ? "on" : ""}"><span>${s[1]}</span>${j === i ? `<b>${s[2]}</b>` : ""}</li>`).join("")}</ol><small>${i < 0 ? `${steps.length} steg til vinneren` : key === "win" ? "&nbsp;" : "Trykk for å hoppe til vinneren"}</small></div>`);
  };
  bar("");
  pre.forEach(r => { later(at, () => { showPlace(r); bar("p" + r[0].rank); }); at += 1900; });
  if (pre.length) later(at, () => { el.innerHTML = `<div class="drum"><span class="drumemo">🥁</span><h2>Og vinneren er …</h2></div>`; buzz(20); bar("win"); }), at += 1500;
  later(at, showWinner);
  // Leaving: the ceremony lifts like a curtain while the board rises in underneath, instead of a fade the old screen shows through.
  const close = () => { timers.forEach(clearTimeout); el.classList.add("out"); setTimeout(() => el.remove(), 480); view.tab = "board"; rerender(); window.scrollTo(0, 0); app.classList.remove("fromcer"); void app.offsetWidth; app.classList.add("fromcer"); setTimeout(() => app.classList.remove("fromcer"), 1900); };
  el.addEventListener("click", e => { if (!final) return showWinner(); if (e.target === el) close(); });
  el.onback = () => final ? close() : showWinner(); // the phone's back button: first jump to the winner, then leave to the board
}

/* ---------- bottom sheet ---------- */
function openSheet(html, bind) {
  const opener = document.getElementById("sheetbg") ? sheetOpener : document.activeElement;
  closeSheet(true); sheetOpener = opener;
  const bg = document.createElement("div"); bg.className = "sheetbg"; bg.id = "sheetbg";
  bg.innerHTML = `<div class="bsheet" role="dialog" aria-modal="true" tabindex="-1"><span class="grab" aria-hidden="true"></span>${html}<button class="ghost" id="sheetclose">Lukk</button></div>`;
  document.body.appendChild(bg);
  const sh = bg.querySelector(".bsheet"), head = sh.querySelector("h2,h3,.label");
  if (head) { head.id ||= "sheethead"; sh.setAttribute("aria-labelledby", head.id); }
  bg.onclick = e => { if (e.target === bg) closeSheet(); };
  bg.querySelector("#sheetclose").onclick = () => closeSheet();
  // Keyboard: Escape closes, Tab stays inside the sheet.
  bg.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
    if (e.key !== "Tab") return;
    const f = [...sh.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === sh)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  // Touch: pull the sheet down to put it away.
  // The backdrop lightens as it goes, and a quick flick is enough even when it's short.
  let y0 = null, dy = 0, t0 = 0;
  sh.addEventListener("touchstart", e => { y0 = sh.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; dy = 0; t0 = Date.now(); }, { passive: true });
  sh.addEventListener("touchmove", e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 8) { sh.style.transition = "none"; sh.style.transform = `translateY(${dy}px)`; bg.style.setProperty("--dim", Math.max(0, 1 - dy / (sh.offsetHeight || 400)).toFixed(3)); } }, { passive: true });
  sh.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; sh.style.transition = ""; const flick = dy > 40 && dy / Math.max(1, Date.now() - t0) > .6;
    if (dy > 110 || flick) closeSheet(); else { sh.style.transform = ""; bg.style.removeProperty("--dim"); } });
  bind(bg);
  if (!sh.contains(document.activeElement)) sh.focus({ preventScroll: true });
}
let sheetOpener = null;
function closeSheet(instant) {
  const bg = document.getElementById("sheetbg"); if (!bg) return;
  bg.removeAttribute("id"); bg.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
  const back = sheetOpener; sheetOpener = null;
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) bg.remove();
  else { bg.classList.add("closing"); setTimeout(() => bg.remove(), 200); }
  if (!instant && back?.isConnected && back !== document.body) back.focus({ preventScroll: true });
}

/* ---------- scoring rows (shared by team phones and the referee) ---------- */
function savePlayers(G, ids, mut) {
  const changed = [];
  G.players.forEach(p => {
    if (!ids.includes(p.id)) return;
    const np = { ...p, scores: { ...p.scores }, pen: { ...p.pen }, ch: { ...p.ch }, pw: { ...p.pw } };
    mut(np); changed.push(np);
  });
  let ok = true;
  changed.forEach(np => { ok = put(G.gid, "players/" + np.id, playerDoc(np)) && ok; });
  if (ok) buzz();
  // v399: the tapped row stays under the thumb; the first sip at a bar folds the walk card away above it
  const sel = `.refrow[data-pid="${CSS.escape(ids[0] || "")}"]`, y0 = app.querySelector(sel)?.getBoundingClientRect().top;
  refresh();
  const nr = y0 != null && app.querySelector(sel); if (nr) { const dy = nr.getBoundingClientRect().top - y0; if (Math.abs(dy) > 2) window.scrollBy(0, dy); }
  return ok;
}
function teamAvgChip(G, tm, lbl) {
  const rs = tm.players.map(p => stats(p, G.holes)).filter(r => r.thru);
  if (!rs.length) return "";
  const v = rs.reduce((a, r) => a + r.toPar, 0) / rs.length;
  return `<span class="tscore ${parClass(v)}${lbl ? " tslab" : ""}" title="Lagets snitt mot par">${lbl ? `<small aria-hidden="true">snitt</small>` : ""}<span aria-hidden="true">${fmtAvg(v)}</span><span class="sr-only">, snitt ${parWords(v)}</span></span>`;
}
// v549: the row says what the penalty was for (💦 søl, 🚽 do-tur …), not only that there is one; the newest one pops in.
function penWhy(p, i) {
  const n = p.pen[i] || 0; if (n <= 0) return "";
  const es = Array.from(String(p.pw?.[i] || "")).filter(c => PENALTIES.some(([e]) => e === c)).slice(-n);
  while (es.length < n) es.unshift("⚑");
  const name = e => (PENALTIES.find(([x]) => x === e)?.[1] || "noe").toLowerCase(), pa = view.penAt, fresh = pa && pa.id === p.id && pa.i === i && pa.up && Date.now() - pa.at < 900;
  return ` <span class="penwhy"><span aria-hidden="true">${es.map((e, k) => `<i${fresh && k === es.length - 1 ? ` class="pnew" style="--pa:-${Date.now() - pa.at}ms"` : ""}>${e}</i>`).join("")}</span><span class="sr-only">, straff for ${listNames(es.map(name))}</span></span>`;
}
// v563: with three or more to score and some already in, the first one still missing is marked «Neste», so the one holding the phone works down the list without hunting.
const nextUp = (ps, i) => { if (ps.length < 3) return ""; const got = ps.filter(p => Number.isFinite(p.scores[i])).length; return got && got < ps.length ? ps.find(p => !Number.isFinite(p.scores[i])).id : ""; };
function nextAge(gk, id) { const nm = (view.nextMark ||= {}); if (nm[gk]?.id !== id) nm[gk] = { id, at: gk in nm ? Date.now() : 0 }; return Date.now() - nm[gk].at; }
function scoreRow(G, p, i, h, nextIn = -1) {
  const s = p.scores[i], done = Number.isFinite(s), pen = p.pen[i] || 0, ch = !!p.ch[i];
  const t = done ? holeTotal(p, i) : 0, nx = nextIn >= 0;
  return `<div class="refrow ${done ? "done" : ""}${nx ? ` next${nextIn < 900 ? ` nextin" style="--nx:-${nextIn}ms` : ""}` : ""}" data-pid="${esc(p.id)}">
    <div class="rname"><strong${p.name.length > 9 ? (/[\s-]/.test(p.name.trim()) ? ` class="long"` : ` class="longw"`) : ""}>${esc(p.name)}${p.id === G.meta.ref ? ` <span title="Dommer">🧑‍⚖️</span>` : ""}</strong><span class="small ${done ? parClass(t - h.par) : "muted"}">${done ? `${t} · ${esc(golfTerm(t - h.par, s)[0])}` : nx ? `<b class="nexttag">Neste</b> ikke ført` : "ikke ført"}${penWhy(p, i)}</span></div>
    <div class="rbtns">
      ${h.challenge ? `<button class="rt ${ch ? "won" : ""}" data-rch="${esc(p.id)}" aria-label="Utfordring klart for ${esc(p.name)}" aria-pressed="${ch}">${ch ? "✓" : "★"}${ch && view.chAt?.id === p.id && view.chAt.i === i && Date.now() - view.chAt.at < 900 ? `<i class="chfly" aria-hidden="true" style="--ca:-${Date.now() - view.chAt.at}ms">−1</i>` : ""}</button>` : ""}
      <button class="rt ${pen ? "on" : ""}${(a => a < 700 ? ` ${view.penAt.up ? "penhit" : "penoff"}" style="animation-delay:-${a}ms` : "")(view.penAt?.id === p.id && view.penAt.i === i ? Date.now() - view.penAt.at : 1e9)}" data-rpen="${esc(p.id)}" aria-label="Straff for ${esc(p.name)}${pen ? ` (har +${pen} på dette hullet)` : ""}">${pen ? "+" + pen : "⚑"}</button>
      <div class="stepper sm"><button data-rs="${esc(p.id)}" data-d="-1" aria-label="Én slurk mindre for ${esc(p.name)}">−</button>
        <span class="val ${done ? parClass(t - h.par) : "muted"} ${popNow(p.id) ? "pop " + (view.rdir > 0 ? "up" : "dn") : ""}"${popNow(p.id) ? ` style="--el:${Date.now() - view.rpopAt}ms"` : ""}${done ? ` data-m="${Math.max(-2, Math.min(2, t - h.par))}"` : ""}><span aria-hidden="true">${done ? s : "–"}</span><span class="sr-only">${esc(p.name)}: ${done ? s + (s === 1 ? " slurk" : " slurker") : "ikke ført"}</span></span>
        <button data-rs="${esc(p.id)}" data-d="1" aria-label="Én slurk mer for ${esc(p.name)}">+</button></div>
    </div></div>`;
}
// A score tap animates for a moment; redraws in that window (our own write echoing back) carry on from where it was.
const popNow = id => id === view.rpop && Date.now() - (view.rpopAt || 0) < 400;
// v537: with many players on one phone, a row of team chips above the list says how far each team has come on this hole, and jumps to it.
function refJump(G, i, players) {
  const ts = G.teams.filter(t => t.players.length); if (ts.length < 2 || players.length < 6) return "";
  return `<div class="refjump" role="group" aria-label="Hopp til lag">${ts.map(t => { const n = t.players.filter(p => Number.isFinite(p.scores[i])).length, m = t.players.length, ok = n === m;
    return `<button class="rjchip${ok ? " done" : n ? " part" : ""}" data-jump="${esc(t.id)}" style="--nc:${tint(t.k)};--rp:${Math.round(n / m * 100)}%" aria-label="${esc(t.name)}: ${ok ? "alle ført" : `${n} av ${m} ført`}"><span aria-hidden="true">${esc(t.emoji)}</span><b>${esc(t.name)}</b><em aria-hidden="true">${ok ? "✓" : `${n}/${m}`}</em></button>`; }).join("")}</div>`;
}
function scoreGroup(G, tm, i, h, bare = false) {
  const all = tm.players.length && tm.players.every(p => p.ch[i]);
  // When the last player on a team is scored, the team gets a «Ført» stamp; it lands once, and a sync echo carries the landing on.
  const full = tm.players.length > 0 && tm.players.every(p => Number.isFinite(p.scores[i])), gk = G.gid + ":" + i + ":" + tm.id, gd = (view.grpDone ||= {});
  if (gk in gd && !gd[gk] && full) (view.grpAt ||= {})[gk] = Date.now(); gd[gk] = full;
  const ga = full && view.grpAt?.[gk] ? Date.now() - view.grpAt[gk] : 1e9, land = ga < 900;
  return `<section class="teamcard refteam ${bare ? "bare" : ""}${full ? " allscored" : ""}" data-tgrp="${esc(tm.id)}" style="--nc:${tint(tm.k)}${land ? `;--gl:-${ga}ms` : ""}">
    ${bare ? "" : `<div class="teamhead"><span class="badge">${esc(tm.emoji)}</span><strong style="--lw:${Math.max(6, longWord(tm.name))}">${esc(tm.name)}</strong>${full ? `<span class="gstamp${land ? " land" : ""}" aria-label="Alle på laget er ført">✓ Ført</span>` : ""}${tm.players.length > 1 || h.challenge ? "" : teamAvgChip(G, tm, true)}</div>`}
    ${tm.players.length > 1 || h.challenge ? `<span class="row refacts" style="gap:6px">${tm.players.length > 1 ? `<button class="pen" data-rpar="${esc(tm.id)}" title="Sett par for dem som mangler">Alle par</button>` : ""}${h.challenge && tm.players.length ? `<button class="pen ${all ? "won" : ""}" data-rteamch="${esc(tm.id)}">${(w => all ? `✓ ${w} klarte den` : `★ ${w} klarte den`)(tm.id === "" ? "Alle" : "Hele laget")}</button>` : ""}${bare ? "" : teamAvgChip(G, tm, true)}</span>` : ""}
    ${(nx => tm.players.map(p => scoreRow(G, p, i, h, p.id === nx ? nextAge(gk, nx) : -1)).join(""))(nextUp(tm.players, i)) || `<p class="small muted">Ingen spillere på laget.</p>`}
  </section>`;
}
function bindScoring(G, i) {
  const h = G.holes[i]; if (!h) return;
  app.querySelectorAll("[data-jump]").forEach(b => b.onclick = () => { const g = app.querySelector(`[data-tgrp="${CSS.escape(b.dataset.jump)}"]`); if (!g) return; buzz();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, top = g.getBoundingClientRect().top + scrollY - (document.getElementById("bar")?.offsetHeight || 0) - 10;
    window.scrollTo({ top, behavior: calm ? "auto" : "smooth" }); if (!calm) { g.classList.remove("jumped"); void g.offsetWidth; g.classList.add("jumped"); setTimeout(() => g.classList.remove("jumped"), 1300); } });
  const byId = id => G.players.find(p => p.id === id);
  app.querySelectorAll("[data-rs]").forEach(b => b.onclick = () => { view.rpop = b.dataset.rs; view.rdir = +b.dataset.d; view.rpopAt = Date.now(); let said = "";
    const ok = savePlayers(G, [b.dataset.rs], np => {
      const cur = np.scores[i], d = +b.dataset.d;
      const v = Number.isFinite(cur) ? cur + d : (d > 0 ? h.par : h.par - 1);
      if (v < 1) { delete np.scores[i]; said = `${np.name}: ikke ført`; }
      else { np.scores[i] = Math.min(v, 15); const t = holeTotal(np, i); said = `${np.name}: ${np.scores[i]} ${np.scores[i] === 1 ? "slurk" : "slurker"}, ${golfTerm(t - h.par, np.scores[i])[0].replace("!", "").toLowerCase()}`; }
    });
    if (ok && said) announce(said);
  });
  app.querySelectorAll("[data-rch]").forEach(b => b.onclick = () => { let said = ""; // a screen reader hears the star land, like it hears the sips
    // v561: a star that lands floats a −1 off the button; the last star of a team says so out loud, since the card with the stamp is usually scrolled away by then.
    const pid = b.dataset.rch, me0 = byId(pid), tm0 = me0?.tid && G.byId?.[me0.tid], adding = me0 && !me0.ch[i];
    if (adding) { view.chAt = { id: pid, i, at: Date.now() }; setTimeout(() => app.querySelectorAll(".rt .chfly").forEach(e => e.remove()), 950); }
    if (savePlayers(G, [pid], np => { if (np.ch[i]) { delete np.ch[i]; said = `${np.name}: utfordringen er tatt bort`; } else { np.ch[i] = 1; said = `${np.name} klarte utfordringen, minus én`; } }) && said) {
      const whole = adding && tm0 && tm0.players.length > 1 && tm0.players.every(q => q.id === pid || q.ch[i]);
      if (whole) { toast(`Hele ${tm0.name} klarte utfordringen! −1 hver`, "🎯"); buzz(40); announce(`${said}. Hele laget klarte den`); } else announce(said); } });
  app.querySelectorAll("[data-rpen]").forEach(b => b.onclick = () => penaltySheet(G, i, byId(b.dataset.rpen)));
  const teamIds = tid => (G.byId[tid]?.players || []).map(p => p.id);
  // One tap for the whole gang: everyone not yet logged on this hole gets par, the referee then fixes the few who didn't.
  document.getElementById("allpar")?.addEventListener("click", () => { if (savePlayers(G, G.players.map(p => p.id), np => { if (!Number.isFinite(np.scores[i])) np.scores[i] = h.par; })) announce(`Par satt for alle som ikke var ført, ${h.par} slurker`); });
  app.querySelectorAll("[data-rpar]").forEach(b => b.onclick = () => { if (savePlayers(G, teamIds(b.dataset.rpar), np => { if (!Number.isFinite(np.scores[i])) np.scores[i] = h.par; })) announce(`Par for ${G.byId[b.dataset.rpar]?.name || "laget"}, ${h.par} slurker`); });
  app.querySelectorAll("[data-rteamch]").forEach(b => b.onclick = () => {
    const tm = G.byId[b.dataset.rteamch], all = tm.players.every(p => p.ch[i]);
    if (savePlayers(G, teamIds(tm.id), np => { if (all) delete np.ch[i]; else np.ch[i] = 1; }) && !all) {
      confetti(70); const who = tm.id === "" ? "Alle" : tm.name; feedPost(G.gid, oneOf([`${who} klarte utfordringen på ${G.holes[i].name}`, `${who} fikk til utfordringen på hull ${i + 1}`]), "🎯");
    }
  });
}
// The news feed gets a line with a bit of character for each kind of penalty.
const PEN_LINES = {
  "Søl": ["Søl! X trenger en serviett.", "X sølte. Bordet takker.", "Søl! X tester tyngdekraften."],
  "Do-tur": ["X tok en tur på do.", "X forsvant på do. Laget ventet."],
  "Regelbrudd": ["X brøt reglene, og laget sladret.", "Regelbrudd av X."],
  "Mobilen fram": ["X tok fram mobilen. Skam!", "Mobilen fram? X glemte reglene."],
  "Sa «øl»": ["X sa det forbudte ordet.", "X sa «øl». Selvfølgelig."],
};
function penaltySheet(G, i, p) {
  if (!p) return;
  const pen = p.pen[i] || 0;
  openSheet(`<div class="shead"><span class="aemo">⚑</span><div><h3>Straff til ${esc(p.name)}</h3><p class="small muted">Hull ${i + 1} · hver straff er +1 slurk${pen ? ` <b class="penhas">Har +${pen} nå</b>` : ""}</p></div></div>
    <div class="pengrid">${PENALTIES.map(([e, t], k) => `<button data-pk="${k}"><span>${e}</span>${esc(t)}<i class="penplus" aria-hidden="true">+1</i></button>`).join("")}</div>
    ${pen ? `<button class="soft" id="penundo">Angre én straff</button>` : ""}`, el => {
    el.querySelectorAll("[data-pk]").forEach(b => b.onclick = () => {
      if (b.classList.contains("hit")) return;
      const [e, t] = PENALTIES[+b.dataset.pk];
      // The tapped card thumps first, so it is clear which one went in; then the sheet steps aside.
      b.classList.add("hit"); buzz(15);
      setTimeout(() => { closeSheet(); view.penAt = { id: p.id, i, at: Date.now(), up: true }; G = data.G || G;
      if (savePlayers(G, [p.id], np => { np.pen[i] = Math.min((np.pen[i] || 0) + 1, 6); np.pw[i] = Array.from((np.pw[i] || "") + e).slice(-6).join(""); })) {
        const line = (PEN_LINES[t] || [])[Math.floor(Math.random() * (PEN_LINES[t]?.length || 1))];
        feedPost(G.gid, line ? line.replace(/X/g, p.name) + ` +1 på hull ${i + 1}` : `${t}! ${p.name} får +1 på hull ${i + 1}`, e);
        buzz(40); toast(`${t}: ${p.name} +1`, e); floatEmoji(e, 6);
      } }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
    });
    el.querySelector("#penundo")?.addEventListener("click", () => { closeSheet(); view.penAt = { id: p.id, i, at: Date.now(), up: false }; savePlayers(G, [p.id], np => { np.pen[i] = (np.pen[i] || 0) - 1; if (np.pen[i] <= 0) { delete np.pen[i]; delete np.pw[i]; } else np.pw[i] = Array.from(np.pw[i] || "").slice(0, -1).join(""); }); });
  });
}
// One long word (Schouskjelleren) cannot wrap, so it shrinks to fit beside the map button instead of running under it.
const longWord = n => Math.max(0, ...String(n || "").split(/\s+/).map(w => w.length));
const swapNote = (h, cls = "") => h.was && h.was !== h.name ? `<span class="swapnote${cls}"><i aria-hidden="true">🔁</i> Byttet fra <s>${esc(h.was)}</s></span>` : "";
const swapAge = i => view.swapAt?.i === i ? Date.now() - view.swapAt.at : 1e9;
function holeHead(G, i, { dotsDone, nowAt, extra = "", chips = "" }) {
  // v488: right after «Vi er fremme» the finished hole's dot fills with a pop and the next one rings once, so the move along the route is visible.
  // A re-render mid-way keeps the timing (negative delay) instead of replaying it.
  const fa = view.finAt, fe = fa ? Date.now() - fa.at : 1e9, jd = k => fe < 1100 && fa && (k === fa.i || k === fa.i + 1) ? `${k === fa.i ? " justdone" : " arrive"}" style="--jd:-${fe}ms` : "";
  const h = G.holes[i];
  // v540: the last hole says so on its tile, with a ribbon that swings in the first time it shows.
  const lastHole = G.holes.length > 1 && i === G.holes.length - 1, lk = G.gid + ":" + i, ls0 = (view.lastRib ||= {});
  if (lastHole && !(lk in ls0)) ls0[lk] = Date.now(); const lr = lastHole ? Date.now() - ls0[lk] : 1e9;
  return `<div class="refmini" id="refmini" aria-hidden="true"><span class="no">${i + 1}</span><strong>${esc(h.name)}</strong><span><i class="mdr">${esc(h.drink)} · </i>par ${h.par}</span></div>
    <section class="refhead${swapAge(i) < 1200 ? " swapped" : ""}" id="refhead" style="--nc:${tint(i)}${swapAge(i) < 1200 ? `;--sw:-${swapAge(i)}ms` : ""}">
      <div class="holeno${lastHole ? " last" : ""}" aria-label="Hull ${i + 1} av ${G.holes.length}${lastHole ? ", siste hull" : ""}"><small>Hull</small><b>${i + 1}</b><small>av ${G.holes.length}</small>${lastHole ? `<span class="lastrib${lr < 1400 ? " fresh" : ""}"${lr < 1400 ? ` style="--lr:-${lr}ms"` : ""} aria-hidden="true">Siste hull</span>` : ""}</div>
      <div class="hinfo"><h2${longWord(h.name) >= 11 ? ` class="longname" style="--hl:${longWord(h.name)}"` : ""}>${esc(h.name)}</h2><span class="drink">${PINT}${esc(h.drink)}<i>par ${h.par}</i></span>${h.ute ? uteChip("hute") : ""}${swapNote(h)}${extra}</div>
      <a class="btn soft" target="_blank" rel="noopener" href="${esc(mapsSearch(h))}" aria-label="Vis ${esc(h.name)} på kartet">Kart ↗</a>
      ${chips ? `<div class="hchips wide">${chips}</div>` : ""}
      <div class="dots" id="rdots">${G.holes.map((_, k) => `<button class="dot ${dotsDone(k) ? "done" : ""} ${k === nowAt ? "now" : ""} ${k === i ? "on" : ""}${jd(k)}" data-rgoto="${k}" aria-label="Hull ${k + 1}${dotsDone(k) ? ", ført" : ""}${k === nowAt && k !== i ? ", runden er her" : ""}"${k === i ? ` aria-current="step"` : ""}>${k + 1}</button>`).join("")}</div>
    </section>`;
}
let refIO = null;
function bindHoleHead(i, onGoto) {
  const mini = document.getElementById("refmini"), headEl = document.getElementById("refhead");
  if (mini && headEl && "IntersectionObserver" in window) {
    refIO?.disconnect();
    refIO = new IntersectionObserver(([e]) => mini.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-70px 0px 0px 0px" });
    refIO.observe(headEl);
  }
  const dots = document.getElementById("rdots"), on = dots?.children[i];
  // Centre the current hole after the frame's own layout, not by forcing an extra one in the middle of a score tap.
  if (on) requestAnimationFrame(() => { if (on.isConnected) dots.scrollLeft = on.offsetLeft - dots.clientWidth / 2 + on.clientWidth / 2; });
  dots?.querySelectorAll("[data-rgoto]").forEach(b => b.onclick = () => { const k = +b.dataset.rgoto; if (k === i) return; buzz(); onGoto(k); slideIn(k - i); });
}

/* ---------- team phone: "Vårt lag" ---------- */
// v403: one way to say a place everywhere; two teams on the same score share it («Delt 2. plass»).
const placeText = (rows, r) => `${rows.filter(x => x.rank === r.rank && (x.started || x.bonus)).length > 1 ? "Delt " : ""}${r.rank}. plass`;
// A long team name is cut at a word, so the score after it still shows on a narrow phone.
const shortName = (nm, max = 16) => { if (nm.length <= max) return nm; let out = ""; for (const w of nm.split(" ")) { if ((out + " " + w).trim().length > max) break; out = (out + " " + w).trim(); } return (out || nm.slice(0, max)) + "…"; };
// v546: where the other teams are on the route, in words that stand on their own («1 lag bak dere», not «På ruta: 1 bak»).
function routeWords(ahead, same, behind) {
  const all = ahead + same + behind;
  if (ahead === all) return `${ahead} lag foran dere på ruta`;
  if (behind === all) return `${behind} lag bak dere på ruta`;
  if (same === all) return same === 1 ? "Det andre laget er på samme bar" : "Alle lagene er på samme bar";
  const ps = [ahead ? `${ahead} foran` : "", same ? `${same} på samme bar` : "", behind ? `${behind} bak dere` : ""].filter(Boolean);
  return ps[0].replace(/^(\d+)/, "$1 lag") + (ps.length > 2 ? ", " + ps[1] + " og " + ps[2] : " og " + ps[1]);
}
// The route line flashes once when it changes (someone passed you, or you caught up with a team at the same bar).
function whereChg(id, w) {
  const m = (view.rivWhere ||= {})[id];
  if (!m || m.w !== w) view.rivWhere[id] = { w, at: m ? Date.now() : 0 };
  return Date.now() - view.rivWhere[id].at < 1400;
}
function rivalLine(G, tm) {
  const { teamRows } = standings(G);
  const live = teamRows.filter(r => r.started || r.bonus);
  const mine = live.find(r => r.tm.id === tm.id);
  if (!mine || live.length < 2) return "";
  const lead = live[0];
  const medal = ["🥇", "🥈", "🥉"][mine.rank - 1] || "🏌️";
  // Where the other teams are right now: further along the route, at the same bar, or behind.
  const others = G.teams.filter(t => t.id !== tm.id), n = G.holes.length;
  const pos = t => t.done ? n : t.hole;
  const ahead = others.filter(t => pos(t) > pos(tm)).length, same = others.filter(t => pos(t) === pos(tm)).length, behind = others.length - ahead - same;
  // Leading on score while others are further along reads like a contradiction, so say what the lead is on.
  // The route line stays short ("På ruta: 1 foran · 1 her · 1 bak") so it fits one line at 360 px.
  const txt = mine.rank === 1 ? (live.filter(r => r.rank === 1).length > 1 ? "Delt ledelse!" : ahead ? "Dere leder på snitt!" : "Dere leder!") : `${placeText(live, mine)} · ${lead.tm.emoji} ${shortName(lead.tm.name)} leder på ${fmtAvg(lead.total)}`;
  // v405: once everyone is home the line tells the final story: the gap to the team just ahead (or behind, for the winner).
  const allIn = G.teams.length && G.teams.every(t => t.done), num = v => String(Math.round(Math.abs(v) * 10) / 10).replace(".", ",");
  const nb = allIn ? (mine.rank === 1 ? live.find(r => r.rank > 1) : [...live].reverse().find(r => r.rank < mine.rank)) : null;
  const fin = !allIn ? "" : mine.rank === 1 ? (live.filter(r => r.rank === 1).length > 1 ? "Delt seier!" : "Dere vant!") : `${placeText(live, mine)} av ${live.length}`;
  const gap = nb && Math.abs(nb.total - mine.total) >= 0.05 ? `${num(nb.total - mine.total)} slag ${mine.rank === 1 ? "foran" : "bak"} ${live.filter(r => r.rank === nb.rank).length > 1 ? `nr. ${nb.rank}` : `${nb.tm.emoji} ${shortName(nb.tm.name)}`}` : "";
  const where = allIn ? gap : tm.done ? `${G.teams.filter(t => t.done).length} av ${G.teams.length} lag i mål` : others.length ? routeWords(ahead, same, behind) : "";
  // v486: the team in last place gets a target instead of a route count: the gap up to the team just ahead and the holes left to take it back.
  const last = !allIn && !tm.done && mine.rank > 1 && !live.some(r => r.rank > mine.rank), up = last ? [...live].reverse().find(r => r.rank < mine.rank) : null, left = n - tm.hole;
  const hunt = up && left > 0 && up.total < mine.total - .04 ? `<span class="hleft">${left} hull igjen · </span>${esc(`${num(mine.total - up.total)} slag til ${up.tm.emoji} ${shortName(up.tm.name)}`)}` : "";
  // Pace: average time per finished hole and a rough finish time.
  const spent = Object.values(tm.times || {}).filter(v => v > 0);
  let pace = "";
  if (!tm.done && spent.length >= 2) {
    const avg = spent.reduce((a, v) => a + v, 0) / spent.length;
    const inHole = Math.max(0, Date.now() - holeStart(G, tm));
    const eta = Date.now() + Math.max(0, (n - tm.hole) * avg - inHole);
    if (avg >= 60000) pace = `${Math.round(avg / 60000)} min/hull · i mål ca. ${hhmm(eta)}`;
  }
  // A new place gets a short moment: the medal flips in and the line glows (up) or settles (down).
  const pr = view.rivalRank?.[tm.id], moved = pr && pr !== mine.rank ? (mine.rank < pr ? "up" : "down") : "";
  (view.rivalRank ||= {})[tm.id] = mine.rank;
  const say = [fin || txt, hunt ? `${left} hull igjen, ${num(mine.total - up.total)} slag opp til ${shortName(up.tm.name)}` : allIn ? gap : tm.done ? where : others.length ? [ahead ? `${ahead} lag foran dere` : "", same ? `${same} på samme bar` : "", behind ? `${behind} bak` : ""].filter(Boolean).join(", ") : "", `Laget står ${parWords(mine.total)}`, pace].filter(Boolean).concat("Åpner tavla").reduce((a, x) => a ? a + (/[.!?]$/.test(a) ? " " : ". ") + x : x, "") + ".";
  return `<button class="rival${moved ? " rmove " + moved : ""}" data-go="board" aria-label="${esc(say)}"><span class="medal">${medal}</span><span class="grow"><span class="rtxt">${esc(fin || txt)}</span>${hunt || where ? `<small class="rwhere${hunt ? " rhunt" : ""}${!hunt && whereChg(tm.id, where) ? " chg" : ""}">${hunt || esc(where)}</small>` : ""}${pace ? `<small class="rwhere rpace">${esc(pace)}</small>` : ""}</span><span class="tscore ${parClass(mine.total)}" data-nk="n:rival">${fmtAvg(mine.total)}</span></button>`;
}
function tabTeam(G) {
  const tm = G.byId[myTeamId(G.gid)];
  if (!tm) {
    const lost = myTeamId(G.gid);
    return `${lost ? `<div class="lostteam" role="status"><span aria-hidden="true">🤷</span><p><b>Laget deres er ikke med lenger.</b> Kanskje verten fjernet det. Velg laget under hvis det er der, eller lag det på nytt.</p></div>` : ""}${joinCard(G)}
      ${G.teams.length ? `<div class="lbl-row" id="claimlist"><strong>Er laget ditt allerede med?</strong><span></span></div>
      <div class="stack">${G.teams.map(t => `<button class="list-btn" data-claim="${esc(t.id)}" style="--nc:${tint(t.k)}"><span><strong>${esc(t.emoji)} ${esc(t.name)}</strong><span class="muted small">${nameList(t.players)}${G.status === "live" ? ` · <b class="claimwhere">${t.done ? "i mål" : "hull " + (Math.min(t.hole, G.holes.length - 1) + 1)}</b>` : ""}</span>${G.status === "live" ? claimTrack(G, t) : ""}</span><span class="chip">Det er oss</span></button>`).join("")}</div>` : ""}
      <button class="ghost" data-go="board" style="align-self:center">Bare se på tavla</button>`;
  }
  const holes = G.holes, n = holes.length;
  const at = Math.min(tm.hole, n - 1);
  // Another phone on the team moved on: follow along, unless this phone is busy fixing an older hole.
  if (view.lastAt !== at) { if (view.lastAt === undefined || !view.reviewing || view.thole === view.lastAt) { if (view.lastAt !== undefined && Number.isInteger(view.thole) && view.thole !== at) view.followed = at - view.thole; view.thole = at; view.reviewing = false; } view.lastAt = at; }
  if (!Number.isInteger(view.thole) || view.thole >= n) view.thole = at;
  const i = view.thole, h = holes[i];
  if (!h) return `<section class="sheet"><p class="muted">Ruta har ingen hull ennå.</p></section>`;
  const scored = k => tm.players.length && tm.players.every(p => Number.isFinite(p.scores[k]));
  const doneN = tm.players.filter(p => Number.isFinite(p.scores[i])).length;
  if (tm.done && i === at && !view.reviewing) {
    const { teamRows, finished } = standings(G);
    const mine = teamRows.find(r => r.tm.id === tm.id);
    setCta(`<button class="primary full" data-go="board">${finished ? "Se hvem som vant" : "Følg tavla"}</button>`, true);
    return `<section class="winner done-card${Date.now() - (view.justDone || 0) < 1500 ? " fresh" : ""}">${MASCOT}<span class="tag">I MÅL</span><h1>${esc(tm.emoji)} ${esc(tm.name)}</h1>
        <p><span>${mine ? `${placeText(teamRows, mine)}${finished ? "," : " akkurat nå,"} <span class="nw">${fmtAvg(mine.total) === "E" ? (finished ? "akkurat på par" : "på par") : fmtAvg(mine.total) + " mot par"}</span>` : ""}</span><span>${finished ? "Alle lag er ferdige!" : `Venter på ${playing(G).filter(t => !t.done).length} lag til`}</span></p></section>
      ${rivalLine(G, tm)}
      ${finished ? voteCall(G, tm) : waitingFor(G, tm)}
      ${!finished && G.meta.host === DEV ? `<button class="ghost tiny endlink" data-go="board" data-to="endgame">Har noen lag gitt opp? Du kan avslutte runden fra tavla</button>` : ""}
      ${finished ? "" : cheersBlock(G)}
      <button class="soft" id="review">✏️ Rett opp et hull</button>`;
  }
  const last = i >= n - 1, isNow = i === at && !tm.done;
  let cta;
  if (!isNow) cta = `<button class="primary full back2now" id="tonow">Tilbake til hull ${at + 1}</button>`;
  else if (isNow && i > 0 && doneN === 0 && view.arrived !== `${tm.id}:${i}`) cta = `<button class="primary full" id="arrived">Vi er fremme</button>`; // on the way: nothing to finish yet
  else { // the moment the last player is in, the button gets one nudge so the team knows it can move on
    const all = tm.players.length && doneN === tm.players.length, key = `${tm.id}:${i}`, fresh = all && view.allIn !== key && view.allInWas === key;
    if (fresh) view.allInAt = Date.now(); view.allInWas = all ? null : key; if (all) { view.allIn = key; dropMissingToast(); }
    const pop = all && Date.now() - (view.allInAt || 0) < 1000; // a redraw right after (sync echo) keeps the nudge going
    // v529: the button fills up as players are scored, so «2/4» is something you can see at a glance; the new share slides in.
    const fk = tm.id + ":" + i, pct = tm.players.length ? Math.round(doneN / tm.players.length * 100) : 0, fpo = (view.fp ||= {})[fk];
    if (!fpo || fpo.v !== pct) view.fp[fk] = { v: pct, from: fpo ? fpo.v : pct, at: Date.now() };
    const fr = view.fp[fk], prog = !all && !(view.armed === i) && doneN > 0;
    const fst = [pop ? `--ap:-${Date.now() - view.allInAt}ms` : "", prog ? `--fp:${pct}%;--fp0:${fr.from}%;--fpd:-${Math.min(Date.now() - fr.at, 700)}ms` : ""].filter(Boolean).join(";");
    cta = `<button class="primary full${all ? " allin" : ""}${view.armed === i && !all ? " armed" : ""}${pop ? " pop" : ""}${prog ? " prog" : ""}"${fst ? ` style="${fst}"` : ""} id="finish">${last ? (view.armed === i && doneN < tm.players.length ? `I mål likevel (${tm.players.length - doneN} mangler)` : "Vi er i mål! 🏁") : doneN < tm.players.length ? (view.armed === i ? `Videre likevel (${tm.players.length - doneN} mangler)` : `Ferdig med hull ${i + 1} (${doneN}/${tm.players.length})`) : `Ferdig, videre til hull ${i + 2}`}</button>`; }
  setCta(cta, true);
  const prev = holes[i - 1];
  const walking = isNow && prev && doneN === 0;
  const prevAll = prev && tm.players.length && tm.players.every(p => p.ch[i - 1]);
  const dist = prev && hasPos(prev) && hasPos(h) ? km(prev, h) : 0;
  const here = view.arrived === `${tm.id}:${i}`; // tapped «Vi er fremme»: the walker sits down with a glass
  const walk = walking ? `<section class="walkcard${here ? " here" : ""}">
      <span class="wk" aria-hidden="true">${here ? ICON.pint : ICON.walk}</span>
      <div class="grow"><span class="label">${here ? "Fremme på" : "På vei til"} hull ${i + 1}</span><strong${longWord(h.name) >= 13 ? ` class="longname"` : ""}>${esc(h.name)}</strong><span class="small">${here ? `<span class="wkdo">Bestill ${esc(h.drink)} og skål!</span>` : dist ? `${fmtKm(dist)} · ca. ${walkMin(dist)} min å gå` : esc(h.address && h.address !== G.meta.area ? h.address : `Bar ${i + 1} av ${n}`)}</span></div>
      ${here ? `<button class="soft wkdown" id="wkdown" aria-label="Gå ned til slurkene">Slurker <span aria-hidden="true">↓</span></button>` : `<a class="btn soft" target="_blank" rel="noopener" href="${esc(mapsRoute([prev, h]))}">Vis vei</a>`}
      ${walkCompany(G, tm, i, here)}
      ${prev.challenge?.type === "vei" ? `<div class="wkch${prevAll ? " cleared" : ""}">${prevAll ? (() => { const wa = view.wkAt?.k === tm.id + ":" + i ? Date.now() - view.wkAt.at : 1e9; return `<span class="chstamp wkstamp${wa < 600 ? " fresh" : ""}"${wa < 600 ? ` style="animation-delay:-${wa}ms"` : ""} aria-hidden="true">Klart<i>−1</i></span>`; })() : ""}<span>🎯 På veien: ${esc(prev.challenge.text)}</span><button class="pen ${prevAll ? "won" : ""}" id="walkch">${prevAll ? "✓ Klart! −1 hver" : "★ Vi klarte den"}</button></div>` : ""}
    </section>` : "";
  // Early in the evening, a team without a photo is reminded once per hole that it is out of the photo award.
  const picAward = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title));
  // v487: later in the round (or once the big card is dismissed) the reminder shrinks to one quiet chip by the bar's other chips.
  const picChip = picAward >= 0 && !tm.photo && !G.meta.awards[picAward].winner && !tm.done ? `<button class="camchip lbchip" id="lbchip">🏆 Lagbilde <b>−${G.meta.awards[picAward].bonus}</b></button>` : "";
  const picNudge = picAward >= 0 && !tm.photo && isNow && i <= 1 && view.picNudgeOff !== tm.id && (ls.get("pubgolf.tip", false) || tm.hole > 0) /* one card at a time: «Slik fører dere» first */ ? `<section class="picremind"><span class="prico" aria-hidden="true">${ICON.camera}</span><div class="grow"><strong>${view.freshTeam?.id === tm.id && Date.now() - view.freshTeam.at < 60000 ? `Velkommen, ${esc(tm.name)}!` : "Ingen lagbilde ennå"}</strong><span class="small">${view.freshTeam?.id === tm.id && Date.now() - view.freshTeam.at < 60000 ? `Ta lagbildet først. Det kan gi −${G.meta.awards[picAward].bonus} i «${esc(G.meta.awards[picAward].title)}»` : (n => n ? `${n} av ${G.teams.length - 1} andre lag har tatt sitt. Vinneren får −${G.meta.awards[picAward].bonus}` : `Kan gi −${G.meta.awards[picAward].bonus} i «${esc(G.meta.awards[picAward].title)}»`)(G.teams.filter(t => t.id !== tm.id && t.photo).length)}</span></div><button class="soft" id="picnow">Ta lagbilde</button><button class="ghost xbtn" id="picoff" aria-label="Skjul">✕</button></section>` : "";
  // Right after the photo is in, the reminder turns into a small thank-you with the picture, then folds away.
  const pd = tm.photo && picAward >= 0 && view.picIn?.tid === tm.id ? Date.now() - view.picIn.at : 1e9;
  const picDone = pd < 3200 ? `<section class="picremind picdone" style="--pd:-${pd}ms"><img class="prthumb" src="${tm.photo}" alt=""><div class="grow"><strong>Lagbildet er med!</strong><span class="small">De andre lagene kan stemme på det nå</span></div><span class="prok" aria-hidden="true">✓</span></section>` : "";
  if (pd < 3200) setTimeout(() => { if (view.name === "game" && document.querySelector(".picdone")) rerender(); }, 3250 - pd);
  const tip = !ls.get("pubgolf.tip", false) && !(tm.hole > 0) ? /* after the first bar they know how it works */ `<section class="tipcard">
      <div class="spread"><strong>Slik fører dere</strong><button class="soft" id="gotit">Skjønner!</button></div>
      <div class="tips"><span><b>+</b>Én slurk mer. Første trykk gir par</span><span><b>★</b>Klarte utfordringen: −1</span><span><b>⚑</b>Straff: søl, do-tur og mer</span></div>
    </section>` : "";
  // v626: the sips come straight after the hole card. With the tip and the challenge above them, a first-timer on a normal phone saw
  // only «Ferdig med hull 1 (0/1)» and no + button without scrolling, and some pressed it. The tip now sits under the buttons it explains.
  return `${rivalLine(G, tm)}
    ${picNudge || picDone}
    ${walk}
    ${holeHead(G, i, { dotsDone: scored, nowAt: tm.done ? -1 : at, extra: !isNow ? `<span class="peek${i < at ? " fixing" : ""}">${i < at ? "Retter et ferdig hull" : "Kikker framover"}</span>` : "", chips: !isNow ? "" : `${callChip(G, tm)}${clockChip(holeStart(G, tm), walking)}<button class="camchip ${G.album.some(a => a.tid === tm.id && a.hole === i) ? "has" : ""}" id="holecam">${G.album.some(a => a.tid === tm.id && a.hole === i) ? "Nytt bilde" : "Ta bilde"}</button>${picNudge ? "" : picChip}${tm.players.length > 1 ? `<button class="camchip" id="whoorders">Hvem bestiller?</button>` : ""}${duelTargets(G, tm, i).length ? `<button class="camchip duelchip" id="duelbtn">Utfordre et lag</button>` : ""}${!holeTouched(G, i) ? `<button class="camchip" id="swapbar">Stengt? Bytt bar</button>` : ""}` })}
    <div class="lbl-row"><strong>${esc(tm.emoji)} Slurker</strong><span>+ starter på par</span></div>
    ${scoreGroup(G, tm, i, h, true)}
    ${tip || `<p class="small muted legend">★ klarte utfordringen (−1) · ⚑ straff (+1)</p>`}
    ${duelCards(G, tm, i)}${duelNudge(G, tm, i)}
    ${chCard(tm, i, h)}
    ${teamNight(G, tm)}
    ${cheersBlock(G)}
    ${others(G, tm)}`;
}
// The shout buttons: on the hole card, and for a team that finished first and has time to rub it in.
const cheersBlock = G => G.teams.length > 1 ? `<div class="lbl-row"><strong>Rop til de andre</strong><span>Til alle lagene</span></div>
    ${lastShout(G)}${(cd => `<div class="cheers${cd < 4000 ? ` cool" style="--cd:-${cd}ms` : ""}">`)(Date.now() - (view.lastCheer || 0))}${cheers().map(([e, t], k) => `<button data-cheer="${k}"><span aria-hidden="true">${e}</span>${esc(t)}</button>`).join("")}</div>
    ${G.meta.host === DEV ? (f => f && Date.now() - f.at < CALL_MS ? `<button class="soft hostcall sent" id="hostcall" style="--hc:${((Date.now() - f.at) / CALL_MS).toFixed(3)}">✓ Sendt · lagene ser nedtellingen</button>` : `<button class="soft hostcall" id="hostcall">Si fra: 10 min til neste bar</button>`)(lastCall(G)) : ""}` : "";
// v556: the latest shout of the last ten minutes sits above the buttons as a speech bubble, so the senders see the words that went out
// (the line is picked at random) and the others see what they can answer. A new one pops in once.
function lastShout(G) {
  const known = view.shoutInit === G.gid; view.shoutInit = G.gid;
  const me = myTeamId(G.gid), f = (G.feed || []).find(f => f.kind === "cheer" && Date.now() - f.at < 600000), m = f && /^(.{1,40}?): (.+)$/.exec(f.text || "");
  if (!m) return "";
  const ours = f.team === me, t = G.byId?.[f.team], host = m[1] === "Verten"; // the host's «10 min» call goes out under the host's team but speaks as «Verten»
  const loc = view.shoutLocal, same = loc && loc.text === f.text && Math.abs(loc.at - f.at) < 5000; // our own shout already popped in when it was sent
  const fresh = (view.shoutSeen ||= {})[f.id] ??= (same ? loc.at : known ? Date.now() : 0), age = Date.now() - fresh;
  const who = ours ? "Dere ropte" : `${esc(host || !t ? m[1] : t.name)} ropte`;
  return `<div class="lastrop${ours ? " ours" : ""}${age < 900 ? " in" : ""}"${age < 900 ? ` style="--la:-${age}ms"` : ""}><span class="lremo" aria-hidden="true">${esc(f.emo || "📣")}</span><p><small>${who} · ${ago(f.at)}</small><q>${esc(m[2])}</q>${!ours && !host ? `<span class="lrhint">Svar med et rop under</span>` : ""}</p></div>`;
}
// A team in the clubhouse early: who is still out on the course, and where, plus the photo vote while there is time.
// Everyone is in, the host has not ended it yet: the gap where teams should vote, so say it loud.
function voteCall(G, tm) {
  const aw = G.meta.awards || [], rivals = playing(G).filter(t => t.id !== tm.id);
  if (!aw.length || !rivals.length || G.status === "done") return "";
  const mv = G.votes?.[tm.id] || {}, left = aw.filter((a, i) => mv[i] == null).length;
  const vk = G.gid + ":" + tm.id, va = Date.now() - ((view.vcAt ||= {})[vk] ??= Date.now()), fresh = va < 1200;
  return `<section class="sheet votecall${left ? "" : " allin"}${fresh ? " in" : ""}"${fresh ? ` style="--va:-${va}ms"` : ""}>
    <span class="label">${left ? "Før premieutdelingen" : "Stemmene er inne"}</span>
    <h3>${left ? `Dere har ${left === 1 ? "én kåring" : left + " kåringer"} igjen å stemme på` : "Dere har stemt på alt ✓"}</h3>
    <div class="vchips">${aw.map((a, i) => `<span class="vchip${mv[i] != null ? " done" : ""}${/bilde/i.test(a.title) ? " pic" : ""}" style="--k:${i}">${AWARD_EMO[a.title] || "⭐"} ${esc(a.title)}${mv[i] != null ? " ✓" : ""}</span>`).join("")}</div>
    ${left ? `<button class="primary tiny" data-go="board" data-to="awardsec">🗳️ Stem nå</button>` : `<p class="small">Nå venter vi bare på at dommeren deler ut premiene.</p>`}
  </section>`;
}
// v444: a button that opens another tab can point at a section there, so «Stem på beste lagbilde» lands on the vote.
function goTo(id) { if (!id) return; const go = () => { const el = document.getElementById(id); el?.scrollIntoView({ block: el.tagName === "BUTTON" ? "center" : "start" }); }; requestAnimationFrame(go); setTimeout(go, 450); } // again once the tab has settled
// v577: each team still out says roughly when it will be in, from its own pace, so the wait has an end.
function waitingFor(G, tm) {
  const out = playing(G).filter(t => !t.done && t.id !== tm.id); if (!out.length) return "";
  const n = G.holes.length, pic = G.meta.awards.some(a => /bilde/i.test(a.title));
  return `<div class="lbl-row"><strong>Mens dere venter</strong><span>${out.length} lag på banen</span></div>
    <section class="sheet waitlist">${out.map((t, k) => { const at = Math.min(t.hole, n - 1);
      return `<div class="wrow" style="--nc:${tint(t.k)};--k:${k}"><span class="wemo" aria-hidden="true">${esc(t.emoji)}</span><span class="wname"><strong>${esc(t.name)}</strong><span>${whereLine(G, t, at)}</span></span><span class="wright"><span class="wleft">${n - at === 1 ? "Siste hull" : `${n - at} hull igjen`}</span>${(e => e ? `<small class="weta">i mål ca. ${hhmm(e.at(n))}</small>` : "")(mapEta(G, t))}</span></div>`; }).join("")}
    ${pic ? (tm.photo ? (G.teams.some(t => t.id !== tm.id && t.photo) ? `<button class="soft tiny" data-go="board" data-to="awardsec">Stem på beste lagbilde</button>` : `<p class="small muted waitpicok">Lagbildet deres er med. De andre har ikke tatt sitt ennå.</p>`) : `<button class="soft tiny waitpic" id="waitpic"><span class="pcam" aria-hidden="true"></span> Ta lagbildet nå <small>Dere har ikke tatt det ennå. Kan gi −${+G.meta.awards.find(a => /bilde/i.test(a.title)).bonus || 0} slag.</small></button>`) : ""}</section>`;
}
function others(G, tm) {
  const rest = G.teams.filter(t => t.id !== tm.id && t.players.length);
  if (!rest.length) return "";
  return `<div class="lbl-row"><strong>De andre lagene</strong><span>Live</span></div>
    <section class="sheet otherlist">${rest.map(t => `<div class="other"><span class="pemo">${esc(t.emoji)}</span><span class="grow"><strong style="--lw:${Math.max(6, longWord(t.name))}">${esc(t.name)}</strong><span class="small muted">${t.done ? "I mål 🏁" : `På hull ${Math.min(t.hole, G.holes.length - 1) + 1}: ${esc(G.holes[Math.min(t.hole, G.holes.length - 1)]?.name || "")}`}</span></span>${teamAvgChip(G, t)}</div>`).join("")}</section>`;
}
function bindTeam(G) {
  tickNums(); pressEcho();
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { view.tab = b.dataset.go; buzz(); rerender(); window.scrollTo(0, 0); animateIn(); goTo(b.dataset.to); });
  ctaEl.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { view.tab = b.dataset.go; buzz(); rerender(); window.scrollTo(0, 0); animateIn(); goTo(b.dataset.to); });
  const tm = G.byId[myTeamId(G.gid)];
  if (!tm) {
    bindJoin(G);
    // The picked team lights up for a beat before the hole card takes over, so the tap clearly landed on the right one.
    app.querySelectorAll("[data-claim]").forEach(b => b.onclick = () => { if (b.classList.contains("claimed")) return;
      b.classList.add("claimed"); const c = b.querySelector(".chip"); if (c) c.textContent = "✓ Velkommen"; buzz();
      setTimeout(() => { ls.set(myTeamKey(G.gid), b.dataset.claim); toast("Denne mobilen fører nå for laget", G.byId[b.dataset.claim]?.emoji); refresh(); scrollTo({ top: 0 }); animateIn(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320); });
    return;
  }
  document.getElementById("review")?.addEventListener("click", () => { view.reviewing = true; view.thole = G.holes.length - 1; rerender(); });
  const i = view.thole, n = G.holes.length, at = Math.min(tm.hole, n - 1);
  // A teammate's phone moved the team on: slide over to the new hole instead of swapping it under this phone's thumb.
  if (view.followed) { const d = view.followed; view.followed = 0; slideIn(d); }
  if (!G.holes[i]) return;
  bindHoleHead(i, k => { view.thole = k; view.reviewing = true; view.armed = null; rerender(); });
  bindScoring(G, i);
  document.getElementById("tonow")?.addEventListener("click", () => { view.thole = at; view.reviewing = false; buzz(); rerender(); window.scrollTo(0, 0); slideIn(at - i); });
  // v470: a double tap (or a second tap while a slow net catches up) must not carry the team past the next hole too
  document.getElementById("finish")?.addEventListener("click", () => { if (view.finAt && Date.now() - view.finAt.at < 1200 && view.finAt.i !== i) return; finishHole(G, tm, i); });
  // v528: arriving at the bar lands with a little bounce: the hole tile stamps down and the walk card warms up.
  { const aa = view.arriveAt, age = aa && aa.k === view.arrived ? Date.now() - aa.at : 1e9;
    if (age < 900 && !matchMedia("(prefers-reduced-motion: reduce)").matches) app.querySelectorAll(".refhead .holeno, .walkcard.here").forEach(el => { el.classList.add("arrive"); el.style.animationDelay = `-${age}ms`; }); }
  document.getElementById("wkdown")?.addEventListener("click", () => { const sl = app.querySelector(".refhead ~ .lbl-row"); if (!sl) return; window.scrollTo({ top: scrollY + sl.getBoundingClientRect().top - 128, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); sl.classList.remove("wkglow"); void sl.offsetWidth; sl.classList.add("wkglow"); setTimeout(() => sl.classList.remove("wkglow"), 1300); });
  document.getElementById("arrived")?.addEventListener("click", () => { view.arrived = `${tm.id}:${i}`; view.arriveAt = { k: view.arrived, at: Date.now() }; buzz(); rerender(); { const bh = G.holes[i]; toast(`${bh.name}: ${bh.drink}, par ${bh.par}`, "🍻"); } const sl = app.querySelector(".refhead ~ .lbl-row"); if (sl) window.scrollTo({ top: scrollY + sl.getBoundingClientRect().top - 128, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }); // land on the score list, below the sticky header
  document.getElementById("holecam")?.addEventListener("click", () => takePhoto(G, tm, i));
  document.getElementById("picnow")?.addEventListener("click", () => takePhoto(G, tm));
  document.getElementById("waitpic")?.addEventListener("click", () => takePhoto(G, tm)); // v594
  document.getElementById("lbchip")?.addEventListener("click", () => takePhoto(G, tm));
  document.getElementById("picoff")?.addEventListener("click", () => { view.picNudgeOff = tm.id; rerender(); });
  document.getElementById("gotit")?.addEventListener("click", () => { ls.set("pubgolf.tip", true); buzz(); rerender(); });
  document.getElementById("walkch")?.addEventListener("click", () => {
    const k = i - 1, all = tm.players.every(p => p.ch[k]); if (!all) view.wkAt = { k: tm.id + ":" + i, at: Date.now() };
    if (savePlayers(G, tm.players.map(p => p.id), np => { if (all) delete np.ch[k]; else np.ch[k] = 1; }) && !all) { confetti(70); feedPost(G.gid, oneOf([`${tm.name} klarte utfordringen på veien`, `${tm.name} fikk til veiutfordringen`, `${tm.name} tok veiutfordringen på strak arm`]), "🎯", { team: tm.id }); }
  });
  document.getElementById("whoorders")?.addEventListener("click", () => whoOrders(G, tm, i));
  document.getElementById("swapbar")?.addEventListener("click", () => swapBar(G, i));
  document.getElementById("duelbtn")?.addEventListener("click", () => duelSheet(G, tm, i));
  document.getElementById("dnyes")?.addEventListener("click", () => duelSheet(G, tm, i));
  document.getElementById("dnno")?.addEventListener("click", () => { (view.duelNo ||= {})[G.gid + ":" + i] = 1; buzz(); rerender(); });
  document.getElementById("hostcall")?.addEventListener("click", e => {
    if (Date.now() - (view.lastCall || 0) < 60000) return toast("Du sa nettopp fra. Gi dem et minutt.", "⏰");
    if (e.currentTarget.classList.contains("sent") && !e.currentTarget.dataset.armed) { e.currentTarget.dataset.armed = 1; e.currentTarget.textContent = "Nedtellingen går. Trykk igjen for å starte den på nytt"; buzz(15); return; }
    view.lastCall = Date.now();
    feedPost(G.gid, "Verten: 10 minutter til neste bar!", "⏰", { team: tm.id, kind: "cheer" }); buzz(25); toast("Alle lagene har fått beskjed", "⏰");
    const hb = e.currentTarget; delete hb.dataset.armed; hb.classList.add("sent"); hb.style.setProperty("--hc", "0"); hb.textContent = "✓ Sendt · lagene ser nedtellingen";
  });
  app.querySelectorAll("[data-cheer]").forEach(b => b.onclick = () => {
    if (Date.now() - (view.lastCheer || 0) < 4000) { b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope"); buzz(8); return toast("Rolig nå, vent litt før neste rop", "🙊"); }
    view.lastCheer = Date.now();
    const [e, , lines] = cheers()[+b.dataset.cheer], t = lines[Math.floor(Math.random() * lines.length)];
    feedPost(G.gid, `${tm.name}: ${t}`, e, { team: tm.id, kind: "cheer" }); floatEmoji(e, 8);
    { const now = Date.now(), f = { id: "local" + now, kind: "cheer", text: `${tm.name}: ${t}`, emo: e, at: now, team: tm.id }; view.shoutLocal = f; (view.shoutSeen ||= {})[f.id] = now;
      const box = b.parentElement, html = lastShout({ ...G, feed: [f] }), old = box.previousElementSibling?.classList.contains("lastrop") ? box.previousElementSibling : null;
      if (old) old.outerHTML = html; else box.insertAdjacentHTML("beforebegin", html); }
    b.parentElement.querySelectorAll(".sent").forEach(x => x.classList.remove("sent")); void b.offsetWidth; b.classList.add("sent"); buzz(25);
    const box = b.parentElement; box.classList.remove("cool"); box.style.removeProperty("--cd"); void box.offsetWidth; box.classList.add("cool");
    setTimeout(() => app.querySelector(".cheers.cool")?.classList.remove("cool"), 4000); toast(offNote() ? "Ropet sendes når nettet er tilbake" : "Sendt til de andre lagene", e);
  });
}
function finishHole(G, tm, i) {
  const h = G.holes[i], n = G.holes.length, last = i >= n - 1;
  const missing = tm.players.filter(p => !Number.isFinite(p.scores[i]));
  if (missing.length && view.armed !== i) {
    view.armed = i; buzz(30);
    toast(`${missing.map(p => p.name).slice(0, 3).join(", ")}${missing.length > 3 ? " m.fl." : ""} mangler. Trykk igjen for å gå videre likevel.`, "✋");
    // Same as the referee's button: it turns red and says what the second tap does, and the missing rows blink.
    const nb = document.getElementById("finish"); if (nb) { nb.textContent = `${last ? "I mål likevel" : "Videre likevel"} (${missing.length} mangler)`; nb.classList.add("armed"); }
    const ids = new Set(missing.map(p => p.id)); app.querySelectorAll(".refrow[data-pid]").forEach(r => { if (ids.has(r.dataset.pid)) { r.classList.remove("missing"); void r.offsetWidth; r.classList.add("missing"); } });
    return;
  }
  view.armed = null;
  const res = tm.players.filter(p => Number.isFinite(p.scores[i])).map(p => ({ p, d: holeTotal(p, i) - h.par })).sort((a, b) => a.d - b.d);
  const best = res[0];
  const now = Date.now(), began = holeStart(G, tm), times = { ...tm.times };
  if (began && !times[i]) times[i] = Math.max(0, now - began);
  if (!put(G.gid, "teams/" + tm.id, { ...teamDoc(tm), hole: last ? i : i + 1, done: last, holeAt: now, times })) return;
  track("hull_ferdig"); if (last) track("lag_i_maal");
  view.finAt = { i, at: now };
  toastHide(); // the "… mangler, trykk igjen" warning has been answered; don't let it sit over the next tee
  const word = best ? golfTerm(best.d, best.p.scores[i])[0] : "";
  if (best && best.d < 0) feedPost(G.gid, oneOf([`${best.p.name} fikk ${word.replace("!", "").toLowerCase()} på ${h.name}!`, `${word.replace("!", "")} til ${best.p.name} på hull ${i + 1}`, `${best.p.name} slo til med ${word.replace("!", "").toLowerCase()} på ${h.name}`]), best.d <= -2 ? "🦅" : "🐦", { team: tm.id, once: `${tm.id}:${i}` });
  else if (!last) feedPost(G.gid, oneOf([`${tm.name} er ferdige på ${h.name}`, `${tm.name} tømte glassene på ${h.name}`, `${tm.name} forlater ${h.name}`, `${tm.name} har spilt hull ${i + 1}`]), tm.emoji, { team: tm.id, once: `${tm.id}:${i}` });
  if (last) {
    feedPost(G.gid, oneOf([`${tm.name} er i mål!`, `${tm.name} er i mål og venter på applaus`, `${tm.name} spilte siste hull og er i mål`]), "🏁", { team: tm.id, once: `${tm.id}:end` });
    const allDone = playing(G).every(t => t.id === tm.id || t.done);
    if (allDone && put(G.gid, "", { ...G.meta, status: "done", endedAt: Date.now() })) track("runde_ferdig");
    confetti(160); buzz(80); view.justDone = Date.now();
    view.thole = null; view.reviewing = false;
    refresh(); window.scrollTo(0, 0); animateIn();
    return;
  }
  if (best) { // a shared best score names everyone who got it, not just whoever sorted first
    const tied = res.filter(r => r.d === best.d);
    const who = res.length === 1 ? best.p.name : tied.length === res.length ? "Hele laget" : tied.length === 2 ? tied.map(r => r.p.name).join(" og ") : tied.length > 2 ? `${tied.length} på laget` : "Beste: " + best.p.name;
    showTerm(best.d, best.p.scores[i], who);
  }
  view.thole = i + 1; view.reviewing = false;
  refresh(); window.scrollTo(0, 0); slideIn(1);
  { const nx = G.holes[i + 1]; if (nx) setTimeout(() => announce(`Videre til hull ${i + 2}: ${nx.name}. ${nx.drink}, par ${nx.par}.`), best ? 1600 : 300); }
  setTimeout(() => { if (view.name === "game" && view.gid === G.gid && view.thole === i + 1 && !document.getElementById("sheetbg")) nextTee(G.gid, tm.id, i + 1); }, best ? 1500 : 250);
}
// The walk to the next bar is its own little moment: where, what to drink, and the challenge on the way.
// How the hole you just left went: each player's card, and where the team landed among those who have played it.
function holeRecap(G, tm, i) {
  const h = G.holes[i]; if (!h || !tm) return "";
  const avgOn = t => { const v = t.players.filter(p => Number.isFinite(p.scores[i])).map(p => holeTotal(p, i) - h.par); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const mine = avgOn(tm); if (mine === null) return "";
  const others = G.teams.filter(t => t.id !== tm.id && (t.done || t.hole > i)).map(avgOn).filter(v => v !== null);
  const place = 1 + others.filter(v => v < mine - 1e-9).length, n = others.length + 1;
  const verdict = n < 2 ? "Dere er først gjennom denne baren" : place === 1 ? `Beste lag på ${esc(h.name)} så langt` : `${place}. av ${n} lag på ${esc(h.name)} så langt`;
  const top = place === 1 && n > 1, birdie = tm.players.some(p => Number.isFinite(p.scores[i]) && holeTotal(p, i) < h.par);
  return `<div class="recap${top ? " top" : ""}${birdie ? " bird" : ""}"><div class="rchead"><span class="label">Hull ${i + 1} ferdig</span><span class="ravg ${parClass(mine)}" style="--rn:${tm.players.filter(p => Number.isFinite(p.scores[i])).length}"><span aria-hidden="true"><small>${tm.players.length > 1 ? "Lagets snitt" : "Mot par"}</small> <b>${fmtAvg(mine)}</b></span><span class="sr-only">${tm.players.length > 1 ? "Lagets snitt: " : ""}${parWords(mine)}</span></span></div>
    <div class="rcards">${tm.players.filter(p => Number.isFinite(p.scores[i])).map((p, k) => { const t = holeTotal(p, i); return `<span class="rc" style="--k:${k}"><span class="mk ${parClass(t - h.par)}" data-m="${Math.max(-2, Math.min(2, t - h.par))}">${t}</span><small>${esc(p.name)}</small></span>`; }).join("")}</div>
    <p class="rverdict">${top ? `<span class="rmedal" aria-hidden="true">🏅</span> ` : ""}${verdict}</p></div>`;
}
// Someone has to go to the bar. Let the phone pick, slot-machine style, and tell the paper.
function whoOrders(G, tm, i) {
  const ps = tm.players.map(p => p.name); if (ps.length < 2) return;
  // Whoever went to the bar last time sits this one out, so the same person isn't stuck with every round.
  const okey = "pubgolf.ord." + G.gid + "." + (tm.id || "ref"), prev = ls.get(okey, null);
  const pool = ps.map((_, k) => k).filter(k => ps.length < 3 || ps[k] !== prev);
  const h = G.holes[i], win = pool[Math.floor(Math.random() * pool.length)]; ls.set(okey, ps[win]);
  const skipped = ps.length >= 3 && prev && ps.includes(prev) ? prev : "";
  openSheet(`<div class="orderbox"><span class="label">Hvem bestiller på ${esc(h.name)}?</span>
      <div class="slot" aria-live="polite"><span id="slotname">${esc(ps[0])}</span></div>
      <p class="small muted" id="slotsub">${esc(h.drink)} til ${ps.length} stk</p></div>`, el => {
    const nameEl = el.querySelector("#slotname"), sub = el.querySelector("#slotsub");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let k = 0, delay = 60; const steps = calm ? 0 : ps.length * 3 + win + 1;
    const land = () => {
      nameEl.textContent = ps[win]; nameEl.parentElement.classList.add("won"); buzz(60); confetti(40);
      // The order prints out like a bar slip: what to ask for, and who it is for.
      sub.insertAdjacentHTML("beforebegin", `<div class="orderslip" aria-label="Bestilling"><span class="osh">Bestilling · ${esc(h.name)}</span><b>${ps.length} × ${esc(h.drink)}</b><span class="osfor">Til ${esc(ps.filter((_, k) => k !== win).join(", "))} og ${esc(ps[win])} selv</span></div>`);
      sub.innerHTML = `${esc(ps[win])} går i baren og bestiller.<br><span class="slotcheer">Resten heier når ${esc(ps[win])} kommer&nbsp;tilbake&nbsp;🍻</span>${skipped ? `<br><span class="slotskip">${esc(skipped)} bestilte sist og slapp unna denne gangen.</span>` : ""}`;
      feedPost(G.gid, `${ps[win]} bestiller for ${tm.name} på ${h.name}`, "🎲", tm.id ? { team: tm.id } : {});
    };
    const tick = () => {
      if (!document.body.contains(nameEl)) return;
      if (k >= steps) return land();
      nameEl.textContent = ps[k % ps.length]; k++; buzz(5);
      // Each name drops in like a reel on a fruit machine, slower as it nears the end.
      nameEl.style.setProperty("--t", Math.round(delay * .85) + "ms"); nameEl.classList.remove("reel"); void nameEl.offsetWidth; nameEl.classList.add("reel");
      delay = Math.min(260, delay * 1.12); setTimeout(tick, delay);
    };
    tick();
  });
}
// The bar is full or closed: swap it for another one nearby. Only while nobody has a score there yet.
const holeTouched = (G, i) => G.players.some(p => Number.isFinite(p.scores[i]));
async function nearbyBars(h, skip) {
  if (IN_CLAUDE || !hasPos(h)) return [];
  const res = { elements: await barsAround(h, 700, 8000, 1) };
  const seen = new Set(skip.map(n => n.toLowerCase()));
  return (res?.elements || []).map(e => ({ t: e.tags || {}, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon }))
    .filter(e => e.t.name && Number.isFinite(e.lat) && !seen.has(e.t.name.toLowerCase()) && seen.add(e.t.name.toLowerCase()))
    .map(e => ({ name: String(e.t.name).slice(0, 80), address: [e.t["addr:street"], e.t["addr:housenumber"]].filter(Boolean).join(" ").slice(0, 120), lat: +e.lat.toFixed(5), lon: +e.lon.toFixed(5), d: km(h, e), ...(osmUte(e.t) ? { ute: true } : {}) }))
    .sort((a, b) => a.d - b.d).slice(0, 5);
}
// v559: a code that finds nothing says what looks wrong with it. Codes are five letters from CODE_ALPHA, so a digit, I, L, O or Q
// can never be right: those tiles turn red. A code that looks fine gets the other likely reason, and rounds on this phone are a tap away.
const codeBad = c => [...new Set([...c].filter(ch => !CODE_ALPHA.includes(ch)))];
function codeHint(c) {
  const bad = codeBad(c), up = x => x.toUpperCase();
  if (bad.length) return `${esc(listNames(bad.map(up)))} kan ikke være riktig. Kodene har aldri I, L, O, Q eller tall.`;
  if (c.length !== 5) return `Du skrev ${c.length} tegn, men koden har fem bokstaver.`;
  return "Koden ser riktig ut, men runden finnes ikke. Kanskje verten har slettet den og laget en ny?";
}
function codeTiles(c) {
  if (c.length > 8) return "";
  return `<div class="misstiles" aria-hidden="true">${[...c].map((ch, k) => `<span class="${CODE_ALPHA.includes(ch) ? "" : "bad"}" style="--k:${k}">${esc(ch.toUpperCase())}</span>`).join("")}${c.length < 5 ? Array.from({ length: 5 - c.length }, (_, k) => `<span class="gap" style="--k:${c.length + k}"></span>`).join("") : ""}</div>`;
}
function missRecent(c) {
  const list = (typeof mineList === "function" ? mineList() : []).filter(g => g.id !== c).slice(0, 3);
  return list.length ? `<div class="missmine"><span class="label">Rundene på denne mobilen</span>${list.map((g, k) => `<button class="list-btn" data-mine="${esc(g.id)}" style="--k:${k}"><span><strong>${esc(g.name || "Runde")}</strong><span class="muted small">Kode ${esc(g.id.toUpperCase())}${g.n ? ` · ${g.n} hull` : ""}</span></span><span class="chip">Åpne</span></button>`).join("")}</div>` : "";
}
function swapBar(G, i) {
  const h = G.holes[i]; if (!h) return;
  if (holeTouched(G, i)) return toast("Noen har allerede ført slurker her, så baren kan ikke byttes", "🔒");
  openSheet(`<div class="swapbox"><span class="label">Stengt eller fullt?</span><h3>Bytt ut ${esc(h.name)}</h3>
      <p class="small muted">Drikken, paren og utfordringen blir med til den nye baren. Alle lagene får beskjed${G.holes.length >= 3 && typeof backend.boardGet === "function" ? ", og runden teller fortsatt på rutas toppliste" : ""}.</p>
      <div class="stack" id="swaplist">${IN_CLAUDE || !hasPos(h) ? "" : `<p class="small muted">Leter etter barer i nærheten …</p>`}</div>
      <form class="inputcard" id="swapform">${ICON.pin}<input id="in-swap" placeholder="${IN_CLAUDE || !hasPos(h) ? "Navnet på den nye baren" : "Eller skriv navnet på baren"}" aria-label="Navn på ny bar" enterkeyhint="done" maxlength="80"><button type="submit" class="ghost">Bytt</button></form></div>`, el => {
    const apply = nb => {
      const g = data.G || G; if (holeTouched(g, i)) { closeSheet(); return toast("Noen rakk å føre slurker her. Baren beholdes.", "🔒"); }
      // v558: the hole remembers the bar it was planned at, so every phone can say «Byttet fra …» (swapping back clears it)
      const hs = g.holes.map((x, k) => { if (k !== i) return x; const was = x.was || x.name; return { ...x, name: nb.name, address: nb.address || "", ...(Number.isFinite(nb.lat) ? { lat: nb.lat, lon: nb.lon } : { lat: null, lon: null }), was: was.toLowerCase() === String(nb.name).toLowerCase() ? null : was, ute: nb.ute ? true : null, swappedAt: Date.now() }; });
      if (put(g.gid, "", { ...g.meta, holes: hs })) feedPost(g.gid, `${h.name} var stengt eller full. Hull ${i + 1} er nå ${nb.name}`, "🔁");
      closeSheet(); buzz(40); view.swapAt = { i, at: Date.now() }; refresh();
    };
    el.querySelector("#swapform").onsubmit = e => { e.preventDefault(); const v = el.querySelector("#in-swap").value.trim(); if (v) apply({ name: v }); };
    if (IN_CLAUDE || !hasPos(h)) return;
    nearbyBars(h, (data.G || G).holes.map(x => x.name)).then(list => {
      const box = el.querySelector("#swaplist"); if (!box) return;
      box.innerHTML = list.length ? list.map((b, k) => `<button class="list-btn" data-nb="${k}"><span><strong>${esc(b.name)}</strong><span class="muted small">${b.ute ? `<span class="nbute">☀️ Uteservering</span> · ` : ""}${fmtKm(b.d)} unna${b.address ? " · " + esc(b.address) : ""}</span></span><span class="chip">Velg</span></button>`).join("") : `<p class="small muted">Fant ingen flere barer i nærheten. Skriv inn en bar selv.</p>`;
      box.querySelectorAll("[data-nb]").forEach(b => b.onclick = () => {
        // The swap changes the route for every team: first tap picks, second tap confirms.
        if (!b.dataset.armed) {
          box.querySelectorAll("[data-nb][data-armed]").forEach(o => { delete o.dataset.armed; o.classList.remove("armed"); o.querySelector(".chip").textContent = "Velg"; });
          b.dataset.armed = 1; b.classList.add("armed"); b.querySelector(".chip").textContent = "Bytt hit for alle"; buzz(20); return;
        }
        apply(list[+b.dataset.nb]);
      });
    }).catch(() => { const box = el.querySelector("#swaplist"); if (box) box.innerHTML = `<p class="small muted">Fikk ikke hentet barer i nærheten. Skriv inn en bar selv.</p>`; });
  });
}
// The team's night so far, in four numbers.
function teamNight(G, tm) {
  let sips = 0, birdies = 0, pens = 0, chs = 0, any = false, toPar = 0; const holesDone = new Set();
  tm.players.forEach(p => G.holes.forEach((h, i) => { if (!Number.isFinite(p.scores[i])) return; any = true; sips += p.scores[i]; toPar += holeTotal(p, i) - (+h.par || 0); holesDone.add(i); if (holeTotal(p, i) < h.par) birdies++; }));
  tm.players.forEach(p => { pens += Object.values(p.pen).reduce((a, v) => a + (+v || 0), 0); chs += Object.keys(p.ch).length; });
  if (!any) return "";
  return `<div class="tnight" aria-label="Lagets kveld så langt"><span><b data-nk="n:sips">${sips}</b>slurker</span><span><b data-nk="n:bird">${birdies}</b>${birdies === 1 ? "birdie" : "birdies"}</span><span><b>${chs}</b><i class="tnl" aria-hidden="true"><em class="tfull">${chs === 1 ? "utfordring" : "utfordringer"}</em><em class="tshort">utfordr.</em></i><i class="sr-only">${chs === 1 ? "utfordring" : "utfordringer"}</i></span><span${pens ? "" : ' class="none"'}><b>${pens}</b>${pens === 1 ? "straff" : "straffer"}</span></div>${nightPar(toPar, holesDone.size)}`;
}
// v566: the four numbers say what happened; this line says what it means. Strokes, penalties and challenges against par, for the whole team.
function nightPar(d, n) {
  d = Math.round(d); const after = `Etter ${n} hull ligger laget`;
  const [cls, txt] = d === 0 ? ["even", `${after} <b>på par</b>.`] : d < 0 ? ["under", `${after} <b>${-d} under par</b>. Godt jobba!`] : ["over", `${after} <b>${d} over par</b>.${d >= 3 ? " Neste bar er en ny sjanse." : ""}`];
  return `<p class="tnpar ${cls}"><i class="tnpd" aria-hidden="true">${d === 0 ? "E" : d < 0 ? "−" + -d : "+" + d}</i><span>${txt}</span></p>`;
}
// A team that tapped «Ferdig» too early can step back, as long as nobody has scored the new hole yet.
const canUndo = (tm, k) => !!tm && !tm.done && tm.hole === k && k > 0 && tm.players.every(p => !Number.isFinite(p.scores[k]));
// tid is null on the referee phone: then the sheet speaks to the whole gang.
function nextTee(gid, tid, k) {
  const G = data.G, tm = tid ? G?.byId[tid] : null, h = G?.holes[k], prev = G?.holes[k - 1]; if (!h || (tid && !tm)) return;
  const dist = hasPos(prev) && hasPos(h) ? km(prev, h) : 0;
  const mine = tm && standings(G).teamRows.find(r => r.tm.id === tid);
  const lead = !tm && standings(G).rows.find(r => r.thru);
  const road = prev.challenge?.type === "vei" ? prev.challenge.text : "";
  openSheet(`<div class="teecard">
      ${tm ? holeRecap(G, tm, k - 1) : ""}
      <span class="label">Neste tee</span>
      <div class="teehead"><div class="holeno"><small>Hull</small><b>${k + 1}</b><small>av ${G.holes.length}</small></div>
        <div><h2>${esc(h.name)}</h2><span class="drink">${PINT}${esc(h.drink)}<i>par ${h.par}</i></span>${h.ute ? uteChip("hute") : ""}</div></div>
      <p class="teemeta">${dist ? `${fmtKm(dist)} · ca. ${walkMin(dist)} min å gå` : "Bar " + (k + 1) + " av " + G.holes.length}${mine && (mine.started || mine.bonus) ? ` · ${mine.rank === 1 ? (standings(G).teamRows.filter(r => r.rank === 1).length > 1 ? "dere deler ledelsen" : "<b>dere leder</b>") : `dere er nr. <b>${mine.rank}</b>`} (${fmtAvg(mine.total)})` : ""}${lead ? (ls1 => ls1.length > 1 ? ` · ${ls1.length > 3 ? `${ls1.length} deler ledelsen` : `<b>${esc(listNames(ls1))}</b> deler ledelsen`} (${fmtPar(lead.toPar)})` : ` · <b>${esc(lead.p.name)}</b> leder (${fmtPar(lead.toPar)})`)(standings(G).rows.filter(r => r.thru && r.toPar === lead.toPar).map(r => r.p.name)) : ""}</p>
      ${road ? (() => { const won = (tm ? tm.players : G.players).every(p => p.ch[k - 1]); return `<div class="challenge teeroadch${won ? " cleared" : ""}">${won ? `<span class="chstamp" aria-hidden="true">Klart<i>−1</i></span>` : ""}<span class="label">Utfordring på veien</span><p>${esc(road)}</p><button class="pen${won ? " won" : ""}" id="teeroad">${won ? "✓ Klart! −1 hver" : "★ Vi klarte den"}</button></div>`; })() : ""}
      ${h.challenge?.type === "bar" ? `<p class="teenext"><span>Venter ved baren: <b>${esc(h.challenge.text)}</b></span></p>` : ""}
    </div>
    ${!holeTouched(G, k) ? `<button class="ghost tiny" id="teeswap">Stengt eller fullt der? Bytt bar</button>` : ""}
    <div class="row nowrap"><a class="btn soft grow" target="_blank" rel="noopener" href="${esc(mapsRoute([prev, h]))}">Vis vei ↗</a><button class="primary grow" id="teego">Vi går!</button></div>
    ${canUndo(tm, k) ? `<button class="linkbtn undo" id="teeundo">↩ Trykket for tidlig? Tilbake til hull ${k}</button>` : ""}`, el => {
    el.querySelector("#teego").onclick = () => { closeSheet(); buzz(15);
      // Hand over to the walk card: it is where the next bar and the walk challenge live now.
      const wk = app.querySelector(".walkcard"); if (wk) { window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); wk.classList.remove("go"); void wk.offsetWidth; wk.classList.add("go"); setTimeout(() => wk.classList.remove("go"), 1200); } };
    el.querySelector("#teeundo")?.addEventListener("click", () => {
      const g = data.G, t = g?.byId[tid]; if (!t || !canUndo(t, k)) { closeSheet(); return; }
      const times = { ...t.times }, spent = times[k - 1]; delete times[k - 1];
      const back = { ...teamDoc(t), hole: k - 1, done: false, holeAt: spent && t.holeAt ? t.holeAt - spent : Date.now() };
      if (times && Object.keys(times).length) back.times = times; else delete back.times;
      if (!put(g.gid, "teams/" + t.id, back)) return;
      feedPost(g.gid, `${t.name} gikk tilbake til hull ${k} for å rette opp`, "↩", { team: t.id });
      closeSheet(); view.thole = k - 1; view.reviewing = false; buzz(20); toast(`Tilbake på hull ${k}`, "↩");
      refresh(); window.scrollTo(0, 0); slideIn(-1);
    });
    el.querySelector("#teeswap")?.addEventListener("click", () => { closeSheet(); swapBar(data.G || G, k); });
    el.querySelector("#teeroad")?.addEventListener("click", e => {
      const g = data.G, t = tid ? g?.byId[tid] : null; if (!g || (tid && !t)) return;
      const ps = t ? t.players : g.players;
      if (ps.every(p => p.ch[k - 1])) { e.target.textContent = "✓ Klart! −1 hver"; return; }
      if (savePlayers(g, ps.map(p => p.id), np => { np.ch[k - 1] = 1; })) { confetti(70); feedPost(g.gid, `${t ? t.name : "Gjengen"} klarte utfordringen på veien`, "🎯", t ? { team: t.id } : {}); e.target.textContent = "✓ Klart! −1 hver"; e.target.classList.add("won"); buzz([12, 40, 18]);
        const card = e.target.closest(".challenge"); if (card && !card.querySelector(".chstamp")) { card.classList.add("cleared"); card.insertAdjacentHTML("afterbegin", `<span class="chstamp fresh" aria-hidden="true">Klart<i>−1</i></span>`); } }
    });
  });
}

/* ---------- referee: one phone logs everyone ---------- */
function tabRef(G) {
  const holes = G.holes, players = G.players;
  if (!players.length) return `<section class="hero"><h1>Én mobil, <span class="hl">alle slurker.</span></h1>
    <p class="muted">Dommeren fører slurker, straffer og utfordringer for hele gjengen.</p></section>
    <section class="sheet"><p class="muted">Legg til spillerne først.</p><button class="primary" data-go="players">Legg til spillere</button></section>`;
  if (!Number.isInteger(view.rhole) || view.rhole >= holes.length) view.rhole = Math.min(G.meta.current || 0, Math.max(0, holes.length - 1));
  const i = view.rhole, h = holes[i];
  if (!h) return `<section class="sheet"><p class="muted">Ruta har ingen hull ennå.</p></section>`;
  const doneN = players.filter(p => Number.isFinite(p.scores[i])).length;
  const last = i >= holes.length - 1;
  if (doneN >= players.length) dropMissingToast();
  setCta(`<button class="primary full${view.refArmed === i && !last ? " armed" : ""}" id="refnext">${last ? "Se resultatet 🏁" : doneN < players.length ? (view.refArmed === i ? `Videre likevel (${players.length - doneN} mangler)` : `Neste hull (${doneN}/${players.length} ført)`) : `Ferdig, til hull ${i + 2}`}</button>`, true);
  const since = (i === (G.meta.current || 0)) ? (G.meta.holeAt || G.meta.startedAt || 0) : 0;
  return `${holeHead(G, i, { dotsDone: k => players.every(p => Number.isFinite(p.scores[k])), nowAt: G.meta.current, chips: since ? clockChip(since) + (players.length > 1 ? `<button class="camchip" id="whoorders">Hvem bestiller?</button>` : "") + (!holeTouched(G, i) ? `<button class="camchip" id="swapbar">Stengt? Bytt bar</button>` : "") : "" })}
    ${challengeBlock(h, `<p class="small muted" style="margin:4px 0 0">Klarte de den? Trykk ★ ved navnet for −1.</p>`)}
    <div class="lbl-row"><strong>Slurker</strong>${G.teams.length > 1 && doneN < players.length ? `<button class="pen" id="allpar" title="Sett par for alle som ikke er ført">Par for resten</button>` : `<span>+ starter på par</span>`}</div>
    ${doneN === 0 && i === 0 ? `<p class="refhint"><b>+</b> setter par (${G.holes[0].par}), neste trykk er én over. <b>★</b> klarte utfordringen, <b>⚑</b> straff.</p>` : ""}
    ${refJump(G, i, players)}
    ${G.teams.map(tm => scoreGroup(G, tm, i, h)).join("")}
    <p class="small muted legend">★ klarte utfordringen (−1) · ⚑ straff (+1)</p>
    ${(aws => { if (!aws.length) return ""; if (!G.teams.some(t => t.id !== "" && t.players.length)) return i >= G.holes.length - 1 ? `<p class="small muted refawnone"><span aria-hidden="true">🏆</span> Kåringene deles ut til lag. Kvelden er uten lag, så de står over denne gangen.</p>` : ""; // the referee hands out the awards on the board; a shortcut so they aren't forgotten. v596: no teams, no awards section on the board, so no shortcut to nowhere
      const set = aws.filter((a, k) => awardResult(G, k).winner).length, last = i >= G.holes.length - 1;
      return `<button class="refaw${last && set < aws.length ? " due" : ""}" id="refaw"><span class="raemo" aria-hidden="true">🏆</span><span class="grow"><b>${last && set < aws.length ? "Del ut kåringene" : "Kveldens kåringer"}</b><small>${aws.map(a => `<span class="nw">${AWARD_EMO[a.title] || "⭐"} ${esc(a.title)}</span>`).join(" · ")}</small></span><span class="rachip">${set} av ${aws.length}</span></button>`; })(G.meta.awards || [])}
    <section class="refwho${G.meta.ref ? "" : " unset"}"><span class="aemo" aria-hidden="true">🧑‍⚖️</span>
      <label class="grow"><span class="label">Dommer i kveld</span>
      <select id="in-ref" aria-label="Hvem er dommer" aria-describedby="refwhohint">${G.meta.ref ? "" : `<option value="">Velg hvem som fører</option>`}${players.map(p => `<option value="${esc(p.id)}" ${p.id === G.meta.ref ? "selected" : ""}>${esc(p.name)}${p.team ? " · " + esc(p.team) : ""}</option>`).join("")}</select>
      <small class="refwhohint" id="refwhohint">${G.meta.ref ? "Står med 🧑‍⚖️ ved navnet på tavla." : "Den som fører får 🧑‍⚖️ ved navnet sitt på tavla."}</small></label></section>`;
}
function bindRef(G) {
  pressEcho();
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { view.tab = b.dataset.go; buzz(); rerender(); window.scrollTo(0, 0); animateIn(); goTo(b.dataset.to); });
  document.getElementById("refaw")?.addEventListener("click", () => { view.tab = "board"; buzz(); rerender(); animateIn();
    requestAnimationFrame(() => { const f = [...app.querySelectorAll(".lbl-row strong")].find(x => x.textContent === "Kåringer")?.parentElement; f ? f.scrollIntoView({ block: "start" }) : window.scrollTo(0, 0); }); });
  const holes = G.holes, players = G.players, i = view.rhole, h = holes[i];
  if (!h || !players.length) return;
  bindHoleHead(i, k => { view.rhole = k; rerender(); });
  bindScoring(G, i);
  document.getElementById("swapbar")?.addEventListener("click", () => swapBar(G, i));
  document.getElementById("whoorders")?.addEventListener("click", () => whoOrders(G, { id: "", name: "gjengen", players: G.players }, i));
  document.getElementById("in-ref")?.addEventListener("change", e => { put(G.gid, "", { ...G.meta, ref: e.target.value }); toast(players.find(p => p.id === e.target.value)?.name + " er dommer", "🧑‍⚖️"); refresh(); });
  document.getElementById("refnext")?.addEventListener("click", () => {
    if (view.finAt && Date.now() - view.finAt.at < 1200 && view.finAt.i !== i) return; // v470: a double tap moves one hole, not two
    const missing = players.filter(p => !Number.isFinite(p.scores[i]));
    if (missing.length && view.refArmed !== i) { view.refArmed = i; buzz(30); toast(missing.length > 3 ? `${missing.length} spillere mangler slurker. Trykk igjen for å gå videre likevel.` : `${missing.map(p => p.name).join(", ")} mangler. Trykk igjen for å gå videre.`, "✋");
      // Show where they are: scroll to the first one and make every missing row blink once.
      const ids = new Set(missing.map(p => p.id)), rows = [...app.querySelectorAll(".refrow[data-pid]")].filter(r => ids.has(r.dataset.pid));
      rows[0]?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      rows.forEach(r => { r.classList.remove("missing"); void r.offsetWidth; r.classList.add("missing"); });
      // The button itself says what a second tap does, not just the toast that fades.
      const nb = document.getElementById("refnext"); if (nb) { nb.textContent = `${i >= holes.length - 1 ? "I mål likevel" : "Videre likevel"} (${missing.length} mangler)`; nb.classList.add("armed"); }
      return; }
    view.refArmed = null; toastHide();
    // Last hole with everyone scored: the round is over, so the home list, the spectators and the paper stop calling it live.
    if (i >= holes.length - 1) { const over = !missing.length && G.status === "live"; if (G.meta.current !== i || over) put(G.gid, "", { ...G.meta, current: i, ...(over ? { status: "done", endedAt: Date.now() } : {}) }); if (over) { track("hull_ferdig_dommer"); track("runde_ferdig"); } confetti(); view.tab = "board"; refresh(); window.scrollTo(0, 0); animateIn(); return; }
    const res = players.filter(p => Number.isFinite(p.scores[i])).map(p => ({ p, d: holeTotal(p, i) - h.par })).sort((a, b) => a.d - b.d), best = res[0];
    if (best) { const tied = res.filter(r => r.d === best.d); // a shared best names everyone, not whoever sorted first
      showTerm(best.d, best.p.scores[i], res.length === 1 ? best.p.name : tied.length === res.length ? "Alle sammen" : tied.length === 2 ? tied.map(r => r.p.name).join(" og ") : tied.length > 2 ? `${tied.length} spillere` : "Beste: " + best.p.name); }
    if (best && best.d < 0) feedPost(G.gid, `${best.p.name} fikk ${golfTerm(best.d, best.p.scores[i])[0].replace("!", "").toLowerCase()} på hull ${i + 1}!`, "🐦");
    if (i >= (G.meta.current || 0)) { put(G.gid, "", { ...G.meta, current: i + 1, holeAt: Date.now() }); track("hull_ferdig_dommer"); }
    view.finAt = { i, at: Date.now() }; view.rhole = i + 1; buzz(); refresh(); window.scrollTo(0, 0); slideIn(1);
    { const nx = holes[i + 1]; if (nx) setTimeout(() => announce(`Videre til hull ${i + 2}: ${nx.name}. ${nx.drink}, par ${nx.par}.`), best ? 1600 : 300); }
    setTimeout(() => { if (view.name === "game" && view.gid === G.gid && view.rhole === i + 1 && !document.getElementById("sheetbg")) nextTee(G.gid, null, i + 1); }, best ? 1500 : 250);
  });
}
